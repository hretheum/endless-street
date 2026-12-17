import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest

import numpy as np
from reconstruct import reconstruct, save


def example():
    extr = np.tile(np.eye(4), (4, 1, 1))
    extr[:, 2, 3] = [0, -4, -8, -12]
    return SimpleNamespace(
        depth=np.full((4, 80, 120), 8.0, dtype=np.float32),
        processed_images=np.full((4, 80, 120, 3), [7, 43, 123], dtype=np.uint8),
        intrinsics=np.tile([[100, 0, 60], [0, 100, 40], [0, 0, 1]], (4, 1, 1)),
        extrinsics=extr[:, :3],
    )


class Reconstruction(unittest.TestCase):
    def test_scale_and_layout(self):
        scene = example()
        sections = reconstruct(scene)
        self.assertEqual(len(sections), 4)
        scene.depth *= 7
        scene.extrinsics[:, :, 3] *= 7
        for a, b in zip(sections, reconstruct(scene), strict=True):
            np.testing.assert_allclose(a["xyz"], b["xyz"], atol=1e-5)
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "demo.street"
            save(sections, p)
            buf = p.read_bytes()
            self.assertEqual(buf[:4], b"EST1")
            stop = 8 + int.from_bytes(buf[4:8], "little")
            self.assertEqual(json.loads(buf[8:stop])["slabs"][3]["start"], 28800)
            self.assertEqual(len(buf) - stop, 4 * 9600 * 16)
            self.assertEqual(buf[stop + 12 : stop + 16], bytes([7, 43, 123, 0]))
            with self.assertRaises(FileExistsError):
                save(sections, p)

    def test_bad_motion(self):
        scene = example()
        scene.extrinsics[:, :, 3] = 0
        with self.assertRaises(ValueError):
            reconstruct(scene)

    def test_invalid_depth(self):
        scene = example()
        scene.depth[:] = np.nan
        with self.assertRaises(ValueError):
            reconstruct(scene)
