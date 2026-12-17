"""Turn a continuous forward walk into a local point scene using DA3-BASE."""

import argparse
import json
from pathlib import Path
import struct
import tempfile

import cv2
import numpy as np


def frames(video, count, folder):
    cap = cv2.VideoCapture(str(video))
    try:
        n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        if not cap.isOpened() or n < count:
            raise ValueError("Choose a seekable video with enough frames.")
        paths = []
        for i, index in enumerate(np.linspace(0, n - 1, count, dtype=int)):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(index))
            ok, image = cap.read()
            if not ok:
                raise ValueError(f"Cannot read frame {index}. Try H.264 MP4.")
            path = folder / f"{i:03}.png"
            if not cv2.imwrite(str(path), image):
                raise OSError("Could not save a temporary frame.")
            paths.append(str(path))
        return paths
    finally:
        cap.release()


def camera_frames(extrinsics):
    # DA3 returns world-to-camera matrices. Express the walk in camera 0's axes.
    matrices = np.asarray(extrinsics, dtype=float)
    if matrices.ndim != 3 or matrices.shape[1:] not in ((3, 4), (4, 4)):
        raise ValueError("Missing or invalid camera poses.")
    world = np.tile(np.eye(4), (len(matrices), 1, 1))
    world[:, :3] = matrices[:, :3]
    poses = world[0] @ np.linalg.inv(world)
    delta = poses[-1, :3, 3]
    if not np.isfinite(poses).all() or delta[2] <= 1e-6 or abs(delta[0]) > delta[2]:
        raise ValueError("Use a continuous forward walk with no cuts or sharp turns.")
    # Rotate yaw only, preserving the vertical axis.
    x, z = delta[[0, 2]] / np.linalg.norm(delta[[0, 2]])
    return np.array([[z, 0, -x], [0, 1, 0], [x, 0, z]]) @ poses[:, :3, :]


def reconstruct(prediction):
    depth = np.asarray(prediction.depth)
    images = np.asarray(prediction.processed_images)
    intrinsics = np.asarray(prediction.intrinsics)
    poses = camera_frames(prediction.extrinsics)
    if (
        depth.ndim != 3
        or images.shape != depth.shape + (3,)
        or images.dtype != np.uint8
    ):
        raise ValueError("Expected DA3 RGB images and matching depth maps.")
    if len(poses) != len(depth) or intrinsics.shape != (len(depth), 3, 3):
        raise ValueError("Missing camera calibration.")
    # Fix scale once for the whole batch. Never normalise individual photos separately.
    good = depth[np.isfinite(depth) & (depth > 0)]
    if not len(good):
        raise ValueError("No valid depth estimates.")
    scale = 8.0 / np.median(good)
    if poses[-1, 2, 3] * scale < 0.5:
        raise ValueError("Too little forward motion. Use a longer walk.")
    h, w = depth.shape[1:]
    yy, xx = np.indices((h, w))
    rays = np.stack([xx + 0.5, yy + 0.5, np.ones_like(xx)], -1)
    groups = {}
    rng = np.random.default_rng(42)
    for d, rgb, k, pose in zip(depth, images, intrinsics, poses, strict=True):
        z = d * scale
        mask = (z > 0.3) & (z < 12)
        cam = (rays[mask] @ np.linalg.inv(k).T) * z[mask, None]
        xyz = cam @ pose[:, :3].T + pose[:, 3] * scale
        colors = rgb[mask]
        local = (
            (np.abs(xyz[:, 0]) < 10)
            & (np.abs(xyz[:, 1]) < 7)
            & (xyz[:, 2] >= 2)
            & (xyz[:, 2] < 66)
        )
        xyz, colors = xyz[local], colors[local]
        ids = np.floor((xyz[:, 2] - 2) / 4).astype(int)
        for i in np.unique(ids):
            sel = ids == i
            groups.setdefault(int(i), []).append((xyz[sel], colors[sel]))
    sections = []
    for i, group in sorted(groups.items()):
        p, c = (np.concatenate(parts) for parts in zip(*group))
        if len(p) < 5000:
            continue
        idx = rng.choice(len(p), min(len(p), 140000), replace=False)
        p = p[idx].copy()
        p[:, 2] += 4 * len(sections) - (2 + 4 * i)
        rec = np.zeros(len(idx), dtype=[("xyz", "<f4", 3), ("rgb", "u1", 4)])
        rec["xyz"] = p
        rec["rgb"][:, :3] = c[idx]
        sections.append(rec)
    if len(sections) < 2:
        raise ValueError(
            "Not enough populated sections. Try a longer, textured street."
        )
    return sections


def save(sections, path):
    slabs = []
    start = 0
    for i, section in enumerate(sections):
        slabs.append(dict(start=start, count=len(section), z=4 * i, axis=[0, 0]))
        start += len(section)
    header = json.dumps(dict(length=4, stride=16, slabs=slabs)).encode()
    with path.open("xb") as out:
        out.write(b"EST1" + struct.pack("<I", len(header)) + header)
        for section in sections:
            out.write(section.tobytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--views", type=int, choices=range(4, 25), default=12)
    args = parser.parse_args()
    if (
        not args.video.is_file()
        or args.output.exists()
        or args.output.suffix != ".street"
    ):
        parser.error(
            "Choose an existing video and a new output file ending in .street."
        )
    import torch
    from depth_anything_3.api import DepthAnything3

    if not torch.cuda.is_available():
        parser.error(
            "CUDA is unavailable. Use the browser projection or a CUDA computer."
        )
    with tempfile.TemporaryDirectory() as tmp, torch.inference_mode():
        paths = frames(args.video, args.views, Path(tmp))
        model = DepthAnything3.from_pretrained("depth-anything/DA3-BASE").cuda().eval()
        prediction = model.inference(paths, process_res=504)
        sections = reconstruct(prediction)
        save(sections, args.output)
        print(f"Saved {len(sections)} sections. Open the .street file in Controls.")


if __name__ == "__main__":
    main()
