# Endless Street

[Po polsku](README.pl.md) · [Depth reconstruction](DEPTH.md) · [Rekonstrukcja po polsku](DEPTH.pl.md)

Walk through a street of coloured points. Shops take shape in a cloud of dust ahead of you and dissolve behind you. The second camera shows how a short street can last forever.

[![Street-level view on the left and the same street forming and dissolving on the right](split.jpg)](https://github.com/hretheum/endless-street/raw/refs/heads/main/street-split.mp4)

[▶ Watch the split-screen experiment · 20 s · 1080p](https://github.com/hretheum/endless-street/raw/refs/heads/main/street-split.mp4)

The demo generates its own shops. The video and still are outside the code and guide licences. Source footage — [Efrem Efre · Pexels](https://www.pexels.com/video/silent-night-walk-through-illuminated-city-36462240/).

## Start here

1. On GitHub choose **Code → Download ZIP** and unzip it. Or download just [Endless-Street.html](Endless-Street.html) using **Download raw file**.
2. Double-click **Endless-Street.html**. Use a recent desktop browser with WebGL 2 and hardware acceleration. The scene starts immediately, even offline. No install, account, API key or local server.
3. Open **Controls** in the lower right. Try **Pause**, turn off **Overhead view**, then **Resume**. Change **Route seed** to 73 to reshuffle the shops.

The nine demo sections are drawn from scratch. No footage, model weights or calibration files from the original experiment are included. The player runs locally. It makes no network requests and contains no analytics.

## Try your own walk

**Quick preview.** Choose **Controls → Open video or .street scene** and select a local video. Start with a short, steady landscape MP4 shot facing forward. After nine samples the status changes to **VIDEO PROJECTION**. This mode stretches the sides of each frame over two walls and projects the bottom onto the pavement. An excellent way to try colours and motion, but the road stays straight and depth is artificial.

**Depth from footage.** For real variations in distance, follow the [optional DA3 guide](DEPTH.md) on a CUDA computer. Open the resulting `.street` file with the same button. Depth is estimated. Moving objects, turns and cuts can leave gaps.

**Save scene** downloads geometry and colours, without audio, filenames or the original video. A scene can reveal people and places from the source. Treat it as private footage. Open it again with the same file picker. Controls are separate from scene data. **Demo** restores the generated street. **Reset** resets the route and controls while keeping your current scene.

| Control | Try this |
|---|---|
| Speed | 1.5 scene units per second gives you about 18 seconds to reach the forming shops. |
| Dust density, Grain size, Dust colour | Lower density for mist, increase size for sparks. |
| Route seed | Whole number from 0 to 999999. The same seed and source repeat the route. |
| Overhead view | Two cameras side by side in wide windows, stacked in tall windows. |
| Show labels | Hide the camera marker and counters for a clean recording. |

To start with specific settings, append `?seed=73&speed=1.2&density=0.04&size=1.5&color=76eedb&single&clean` to the file URL. Omit `single` for two cameras or `clean` for labels. Loading a new scene starts its route from the beginning.

## Record a clip

**Record 20 s · MP4** records the current walk at 1920 × 1080 with H.264 and no audio in supported browsers. Keep the tab visible and let the download finish. The browser targets 30 fps. Slow hardware may drop frames. If the codec is unavailable or you need exactly 600 frames, use the optional offline renderer below.

## Build and export from source

The bundled HTML is ready to run. To change it, install Node.js 22 or newer and run these commands from the extracted project folder.

```sh
npm ci
npm run build
npm test
```

For browser checks and fixed-frame export, install FFmpeg with libx264 on your PATH, then run:

```sh
npx playwright install chromium
npm run smoke
npm run export -- walk.mp4
npm run export -- custom.mp4 walk.street "seed=73&single&clean"
```

The second export assumes you already saved `walk.street`. Pick new output names. The renderer writes 600 temporary JPEGs and deletes them after encoding. Allow a few GB of free space. You can point `STREET_BROWSER` at a compatible Chromium executable. Prefer a saved scene if the bundled browser cannot decode your video.

## How it works

- [sources.mjs](sources.mjs) samples the demo or a local video. [scene.mjs](scene.mjs) packs and validates sections.
- [street.ts](street.ts) keeps only nearby sections in the scene. The next section is chosen by seed, sometimes mirrored. Its shader moves each grain from a shared swirl towards its final position. In the overhead camera the process reverses behind you.
- [player.html](player.html) contains the interface. [build.mjs](build.mjs) bundles the scripts and the Three.js licence into the standalone file. Edit the sources and rebuild.
- [reconstruct.py](reconstruct.py) runs the optional depth pipeline. It uses DA3’s own poses and one shared scale. The earlier SHARP experiment is not a dependency.

## Troubleshooting

If you see a blank page, open **Endless-Street.html**, not the template or a GitHub preview. Check WebGL 2 and hardware acceleration. For stutter, disable the overhead camera or shrink the window. If decoding fails, try H.264 MP4. If a scene fails to load, try a freshly saved file under 64 MiB. Keep original footage elsewhere.

Inspired by [Philipp Henkel’s Splat & Pointcloud](https://www.instagram.com/p/Dg7m4HCo9g4/). Three.js is bundled under its MIT licence. Optional software and model weights have separate terms. Only use footage you have permission to process and share.

## Licensing

[MIT](LICENSE) covers the project code, including examples. The [guides are CC BY 4.0](LICENSE-DOCS.md). See [third-party notices](THIRD-PARTY.md) for Three.js and optional tools.
