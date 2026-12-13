# YU7 Light & Drift

**V2.0.0** adds three selectable cars, five weather presets, digital-twin driving assist, cockpit steering animation and reactive nitrous audio. The public links below point to the deployed V2 online demo. See the [V2 handoff](HANDOFF.md) for local setup and validation.

[中文说明](README.md) · [Contributing](CONTRIBUTING.md) · [Asset notices](CREDITS.md)

![Jiaozi Racing V2 showroom and city driving](docs/images/v2-homepage.jpg)

An unofficial, browser-native Three.js experience featuring a Xiaomi YU7 launch-style showroom and a night driving / drifting game around a stylized Chengdu Financial City loop. Both modes are interactive real-time 3D, not prerecorded video.

![All three selectable cars at the same rainy-night starting grid on Jiaozi Avenue](docs/images/three-car-entry.jpg)

## Play online

- [Open the YU7 showroom](https://sssvip2025.github.io/yu7-3d-web-experience/)
- [Play Chengdu Night Drift](https://sssvip2025.github.io/yu7-3d-web-experience/drift.html)

No Node.js installation, account or client download is required. The first visit loads approximately 30–40 MiB of models and textures. Use a modern WebGL 2 capable browser with hardware acceleration enabled. The Pages workflow fetches runtime models during the build and publishes a static site; third-party asset terms remain unchanged.

## Highlights

- Scroll-driven car-cover reveal and cinematic cameras.
- Five paint finishes with independent glass, lamps, tyres and interior materials.
- Exploded structure view, smooth reassembly, orbit and zoom.
- Closed city circuit, three rivals, three-lap races and drift scoring.
- Handbrake slides, grip recovery, nitro, drafting, near misses and collisions.
- Animated pedestrians, cyclists, ambient traffic and three camera modes.
- Synthesized Web Audio effects with persistent mute.

## Run locally

Requires Node.js `^20.19.0` or `>=22.12.0` and a WebGL 2 capable browser.

```bash
git clone https://github.com/SSSVIP2025/yu7-3d-web-experience.git
cd yu7-3d-web-experience
npm ci
npm run setup
npm run dev
```

The showroom is served at `/`; the game is at `/drift.html`.

`npm run setup` fetches third-party vehicle and character GLBs from their original publishers and creates optimized game variants. These assets are not redistributed in this repository. Existing files are left untouched.

## Build

```bash
npm run build
npm run preview
```

Deploy `dist/` on any static HTTP server. No backend, account or database is required. Assets must be deployed together with the HTML and JavaScript.

## Controls

`W/S` accelerate and brake/reverse; `A/D` steer; `Space` handbrake; `Shift` nitro; `C` camera; `R` reset; `Esc` pause; `M` mute. Touch controls are available on mobile layouts.

## Contribute

Issues, pull requests, performance profiling, visual refinements and driving-feel improvements are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before submitting.

## License and trademarks

Original source code is MIT licensed. Third-party models, animations, textures and trademarks retain their original terms; see [CREDITS.md](CREDITS.md). Vehicle assets must be treated as personal, non-commercial assets until separate permission is confirmed. The project does not include the demo video or its background music.

This is an unofficial fan project and is not affiliated with or endorsed by Xiaomi. Street geometry is an artistic reconstruction, not a surveyed map.
