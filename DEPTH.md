# From a walk to a depth scene

[Polski](DEPTH.pl.md) · [Back to the player](README.md)

This optional experimental path estimates depth from a short video. It runs locally on a CUDA-capable NVIDIA GPU. The player and quick projection need none of these packages.

## Prepare

Choose a continuous 5–10 second clip facing down a textured street. Walk forward, keep the horizon level and avoid zooming. The script samples 12 views by default. They must overlap. Try a short section before committing to a longer clip.

Use Python 3.12 in a separate environment with Git and a compatible NVIDIA driver. The following example targets Linux and CUDA 12.8. The first run downloads software and [DA3-BASE weights](https://huggingface.co/depth-anything/DA3-BASE). Allow several GB of space. No API key or video upload is required.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -U pip
python -m pip install torch==2.8.0 torchvision==0.23.0 xformers==0.0.32.post2
python -m pip install addict "git+https://github.com/ByteDance-Seed/Depth-Anything-3.git@3d835ec1a5802d64a8b8b15f817a1ab54809bfe4"
python -m pip check
python reconstruct.py input.mp4 walk.street
```

Open **Endless-Street.html → Controls → Open video or .street scene** and select **walk.street**. The status shows **LOCAL SCENE** and a section count. A new run needs a fresh output name. Source frames are temporary. Keep the scene private if your video contains identifying details.

## What changes compared with a quick projection?

1. OpenCV samples evenly spaced frames. DA3 processes them together at processing resolution 504. We use its matched RGB, depth, camera intrinsics and world-to-camera poses.
2. The script back-projects pixels into 3D, moves them into the first camera’s frame and aligns the horizontal direction of travel with positive Z. One shared multiplier places median depth at eight scene units. These units are relative. There is no metric calibration.
3. It keeps nearby points with local depth between 0.3 and 12, crops to a straight corridor, then slices the route into four-unit sections starting at Z = 2. Sparse sections below 5,000 points drop out. Each retained section contributes at most 140,000 points. At least two must survive.
4. The player shuffles these sections and occasionally mirrors them. Signs can repeat. The original lighting timeline is lost.

This uses a single batch and model poses instead of the multi-batch tracking in the research film. Results will differ. For memory errors try `--views 6`. For too little motion, film a longer forward path. For gaps or sideways drift, shorten the clip to a straight stretch. For unsupported codecs convert to H.264 MP4.

## File contract and checks

A scene starts with ASCII `EST1`, a little-endian uint32 specifying the UTF-8 JSON byte length, then JSON and packed records. Header fields are `length: 4`, `stride: 16` and `slabs`. Each section has `z`, `start` (point index), `count` and `axis: [0,0]`. Each point occupies 16 bytes, three little-endian float32 coordinates (X right, Y down, Z forward), three RGB bytes and one padding byte. The player accepts 2–64 sections up to 64 MiB total.

For CPU tests in a separate clean environment, run `python -m pip install -r requirements.txt` then `python -m unittest -v`. They exercise synthetic camera poses, scale, bad input and binary layout. They do not download or validate the model. Check [upstream requirements](https://github.com/ByteDance-Seed/Depth-Anything-3) for other GPU setups.
