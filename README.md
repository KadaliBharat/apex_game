# Apex Racing 3D

A realistic single-player browser motorsport racing simulator built with **Three.js**, **WebGL2**, **Rapier3D**, and **Vite**, running directly in Google Chrome.

---

## Architecture & Features

- **Real GLTF/GLB Sports Car Fleet (`src/vehicles/carBuilder.js`, `src/vehicles/carSpecs.js`)**:
  - Loads compact (~260–278 KB) binary `.glb` sports car models from `public/models/` (`apex-gtr.glb`, `veloce-v8.glb`, `solaris-spyder.glb`, `kuro-rs.glb`, `aerox-lmp.glb`, `titan-cup.glb`) generated via `tools/generate_sports_car_glbs.py`.
  - Metallic clearcoat PBR paint with micro-flake normal mapping, 7-swatch livery switching, unobstructed wheel wells with forged 10-spoke rims, ventilated discs & painted calipers, flush greenhouse pillars, tinted glazing, responsive steering wheel interior, LED headlights, reactive brake lights, and suspension animation.
- **Equirectangular HDRI, Tunnels & 4 Selectable Circuits (`src/core/engine.js`, `src/tracks/circuit.js`, `src/tracks/pbrTextures.js`)**:
  - Poly Haven CC0 1K sky environment lighting (`qwantani_afternoon_puresky_1k.hdr`) with `ACESFilmicToneMapping` and dynamic shadow focus.
  - 4 selectable circuits in the Garage (`Apex GP Circuit`, `Sierra Alpine Pass`, `Cobalt Tunnel Loop`, `Redrock Canyon Run`) with illuminated vaulted concrete tunnels + point-light pools, Poly Haven CC0 1K PBR asphalt/grass/hillside/concrete maps, continuous elevation hills, instanced FIA apex kerbs, double-rail Armco barriers, endurance tyre walls, pit complex & race control tower, multi-tier instanced grandstands, instanced pines & broadleaf oaks, braking distance boards, and a 5-pod countdown gantry.
- **Rapier3D 60Hz Fixed-Timestep Physics (`src/physics/physicsWorld.js`)**:
  - `@dimforge/rapier3d-compat` CCD rigid-body chassis (`roundCuboid`) + `DynamicRayCastVehicleController` 4-wheel suspension on continuous terrain/verge/road/wall trimeshes, speed-sensitive steering, toggleable Traction Control (`T`), nitro boost, handbrake drifting, longitudinal weight transfer grip modulation, anti-launch & flip auto-recovery, and render interpolation.
- **5 Active Competitive AI Opponents (`src/ai/aiDriver.js`)**:
  - Shared circuit spline look-ahead, corner curvature braking, overtaking lane selection, collision avoidance, impact recovery, and stuck reset logic across 5 active AI opponents.
- **Race Rules, Audio & Analog Motorsport HUD (`src/race/raceManager.js`, `src/audio/audioEngine.js`, `src/cameras/cameraRig.js`, `src/ui/hud.js`, `src/ui/speedometer.js`, `src/ui/trackMap.js`)**:
  - Top-left circular analog speedometer (`0–320 km/h`, RPM outer arc, digital readout & gear indicator), top-center race timer & checkpoint progress bar, top-right position/lap/leaderboard, bottom-left spline minimap & `Tab`-expandable Full Track Map overlay, bottom-right Nitro/TC/Brake/Drift/Off-Track/Tunnel status panel.
  - Procedural Web Audio engine rumble, tire squeal, gear-shift exhaust blips, tunnel acoustics reverb boost, and collision impact thuds.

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
| `T` | Toggle Traction Control (`TC`) |
| `Tab` | Toggle Full Track Map |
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
