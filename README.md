# Apex Racing 3D

A realistic single-player browser motorsport racing simulator built with **Three.js**, **WebGL2**, **Rapier3D**, and **Vite**, running directly in Google Chrome.

---

## Architecture & Features

- **Real GLTF/GLB Sports Car Fleet (`src/vehicles/carBuilder.js`, `src/vehicles/carSpecs.js`)**:
  - Loads compact (~215 KB) binary `.glb` sports car models from `public/models/` (`apex-gtr.glb`, `veloce-v8.glb`, `solaris-spyder.glb`, `kuro-rs.glb`, `aerox-lmp.glb`, `titan-cup.glb`) generated via `tools/generate_sports_car_glbs.py`.
  - Metallic clearcoat PBR paint with micro-flake normal mapping, live 7-swatch color switching, tinted glass canopies, full interiors with responsive steering wheel, LED headlights, reactive brake lights, rotating tires/forged rims, and stationary brake calipers/discs.
- **Equirectangular HDRI & Realistic Circuit (`src/core/engine.js`, `src/tracks/circuit.js`, `src/tracks/pbrTextures.js`)**:
  - Poly Haven CC0 1K sky environment lighting (`qwantani_afternoon_puresky_1k.hdr`) with `ACESFilmicToneMapping` and dynamic shadow focus.
  - Undulating Grand Prix circuit (~1.08 km) with Poly Haven CC0 1K PBR asphalt/grass/hillside/concrete maps, continuous elevation hills, instanced FIA apex kerbs, double-rail Armco barriers, endurance tyre walls, pit complex & race control tower, 5-tier instanced grandstands, 240 instanced multi-species non-lollipop trees, braking distance boards, and a 5-pod countdown gantry.
- **Rapier3D 60Hz Fixed-Timestep Physics (`src/physics/physicsWorld.js`)**:
  - `@dimforge/rapier3d-compat` rigid-body chassis + `DynamicRayCastVehicleController` 4-wheel suspension on continuous track/verge/wall trimeshes, speed-sensitive steering, nitro boost, handbrake drifting, aerodynamic downforce, off-track gravel resistance, and render interpolation.
- **5 Active Competitive AI Opponents (`src/ai/aiDriver.js`)**:
  - Shared circuit spline look-ahead, corner curvature braking, overtaking lane selection, collision avoidance, and stuck recovery across 5 distinct AI drivers.
- **Race Rules, Audio, Cameras & Full Motorsport UI (`src/race/raceManager.js`, `src/audio/audioEngine.js`, `src/cameras/cameraRig.js`, `src/ui/hud.js`)**:
  - 6-car staggered grid start, 3-second countdown, 6 ordered anti-shortcut checkpoints, live 1st–6th race ranking, lap & best-lap persistence (`localStorage`), real-time canvas mini-map, wrong-way detector, Pause modal (`Esc`), 3 camera modes (`Chase` / `Hood` / `Cockpit`), Web Audio engine & tire screech synthesizer, Graphics Quality presets (`Low` / `Medium` / `High`), and `F3` FPS monitor.

See [`frontend/public/ASSETS_ATTRIBUTION.md`](frontend/public/ASSETS_ATTRIBUTION.md) for all open asset licenses & sources.

---

## Controls

| Key | Action |
|---|---|
| `W` / `Up` | Accelerate |
| `S` / `Down` | Brake / Reverse |
| `A` / `D` or `Left` / `Right` | Steer |
| `Space` | Handbrake Drift |
| `Shift` | Nitro Boost |
| `C` or `1` / `2` / `3` | Switch Camera (Chase / Hood / Cockpit) |
| `R` | Reset Car to Track |
| `Esc` / `P` | Pause / Quality Settings |
| `M` | Mute / Unmute Audio |
| `F3` | Toggle FPS Counter |

---

## Build, Test & Deploy (Ubuntu VM / Nginx / Windows)

```bash
cd frontend
npm install
npm run lint
npm test
npm run build
```

Deploy production static build to Nginx (`/var/www/apex-racing-3d`):

```bash
sudo mkdir -p /var/www/apex-racing-3d
sudo rm -rf /var/www/apex-racing-3d/*
sudo cp -r dist/* /var/www/apex-racing-3d/
sudo chown -R www-data:www-data /var/www/apex-racing-3d
```
