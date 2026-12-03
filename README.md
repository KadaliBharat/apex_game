# Apex Racing 3D — Phase 1

A browser-based realistic 3D motorsport simulator powered by **Three.js**, **WebGL2**, and **Vite**, running directly in Google Chrome.

---

## Phase 1 Deliverables Implemented

- **WebGL2 Render Engine** ([frontend/src/core/engine.js](frontend/src/core/engine.js)): ACES Filmic tone mapping, sRGB output, `PCFSoftShadowMap` with dynamic player-centered shadow frustum, Rayleigh/Mie gradient sky dome with clouds, and sky-baked PMREM cubemap reflections.
- **Professional Grand Prix Circuit** ([frontend/src/tracks/circuit.js](frontend/src/tracks/circuit.js), [frontend/src/tracks/pbrTextures.js](frontend/src/tracks/pbrTextures.js)): Closed-loop `CatmullRomCurve3` track ribbon (~1,080m) with normal- and roughness-mapped asphalt, segmented red/white FIA apex kerbs, Armco safety barriers with boundary clamping, starting grid, checkered finish line & timing gantry bridge, pit lane & team garages, spectator grandstands, circuit lighting poles, surrounding hills/trees, and original fictional trackside sponsors (`APEX TIRES`, `VELOCE OILS`, `AEROX CARBON`, `KINETIC FUEL`).
- **Six Sculpted PBR Sports Cars** ([frontend/src/vehicles/carBuilder.js](frontend/src/vehicles/carBuilder.js), [frontend/src/vehicles/carSpecs.js](frontend/src/vehicles/carSpecs.js)): Multi-part extruded aerodynamic shells (`Apex GT-R`, `Veloce V8`, `Solaris Spyder`, `Kuro RS`, `Aero-X LMP`, `Titan Cup GT`) with clearcoat micro-flake metallic paint, carbon splitters/wings, 8-spoke alloy wheels with drilled brake rotors and red calipers, translucent tinted glass revealing bucket seats and a turning steering wheel, LED headlights, and reactive brake lights.
- **Three-Mode Camera System** ([frontend/src/cameras/cameraRig.js](frontend/src/cameras/cameraRig.js)): Press **`C`** to cycle **Chase Cam**, **Hood Cam**, and **Cockpit Cam**.
- **Phase 1 HUD & Input** ([frontend/src/ui/hud.js](frontend/src/ui/hud.js), [frontend/src/core/input.js](frontend/src/core/input.js), [frontend/src/core/drivePreview.js](frontend/src/core/drivePreview.js)): Digital speedometer (KM/H), RPM bar, 6-speed gear readout, camera badge, and `F3` FPS toggle.

---

## Procedural Assets Note

No copyrighted or external binary `.glb` / `.mp3` / `.hdr` assets are required for Phase 1. Vehicle meshes, track textures (albedo, normal, roughness), sponsor billboards, and sky PMREM lighting maps are generated cleanly in-browser with Three.js and Canvas2D until optional licensed GLB/HDR assets are added in later phases.

---

## Run on Windows PowerShell

> Recommended IDE workspace: set `C:\Users\kadali bharat\.gemini\antigravity\scratch\apex-racing-3d` as your active workspace.

```powershell
# 1. Verify Node.js 20+ / 22 LTS and npm are installed (install if missing):
# winget install -e --id OpenJS.NodeJS.LTS
node -v
npm -v

# 2. Enter the frontend directory
cd "C:\Users\kadali bharat\.gemini\antigravity\scratch\apex-racing-3d\frontend"

# 3. Install dependencies (Three.js, Vite, ESLint)
npm install

# 4. Run ESLint check
npm run lint

# 5. Start the local development server
npm run dev
```

Open **http://localhost:5173** in Google Chrome.

### Production Build Check
```powershell
cd "C:\Users\kadali bharat\.gemini\antigravity\scratch\apex-racing-3d\frontend"
npm run build
npm run preview
```

---

## Keyboard Controls (Phase 1)

| Key | Action |
|---|---|
| `W` / `Up` | Accelerate |
| `S` / `Down` | Brake / Reverse |
| `A` / `Left` | Steer Left |
| `D` / `Right` | Steer Right |
| `Space` | Handbrake |
| `Shift` | Nitro Preview Boost |
| `C` | Switch Camera (Chase / Hood / Cockpit) |
| `R` | Reset Car to Grid |
| `F3` | Toggle FPS Counter |

---

## Phase 1 Boundaries & Upcoming Phases

- Phase 1 uses `DrivePreviewController` (`core/drivePreview.js`) and stationary opponent grid cars so circuit scale, materials, cameras, and lighting can be verified first.
- **Phase 2**: Rapier3D rigid-body physics, wheel & suspension raycasts, traction/friction, collisions.
- **Phase 3–4**: Lap & checkpoint logic + 5 competitive waypoint AI opponents.
- **Phase 5–8**: Garage car/paint selector UI, audio synthesis & weather, FastAPI SQLite backend, and AWS EC2/Nginx/Terraform/GitHub Actions deployment.
