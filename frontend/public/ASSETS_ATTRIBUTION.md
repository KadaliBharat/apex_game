# Apex Racing 3D — Asset Attribution & Licensing

All external assets stored under `frontend/public/` are verified open-licensed (`CC0 1.0`, `CC-BY 4.0`, `MIT`, or `Apache-2.0`):

## 1. Environment HDRI (`frontend/public/environments/`)
- **`qwantani_afternoon_puresky_1k.hdr`**
  - **Source URL**: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/qwantani_afternoon_puresky_1k.hdr`
  - **Format**: Radiance `.hdr` (1K equirectangular)
  - **License**: **CC0 1.0 Universal (Public Domain)** via Poly Haven

## 2. Circuit & Environment PBR Textures (`frontend/public/textures/pbr/`)
All diffuse, OpenGL normal (`nor_gl`), and roughness (`rough`) maps sourced from Poly Haven under **CC0 1.0 Universal** (optimized to progressive `512x512` JPG for fast browser loading):
- **Asphalt (`asphalt_track`)**:
  - `asphalt_track_diff_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_track/asphalt_track_diff_1k.jpg`
  - `asphalt_track_nor_gl_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_track/asphalt_track_nor_gl_1k.jpg`
  - `asphalt_track_rough_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_track/asphalt_track_rough_1k.jpg`
- **Circuit Turf Grass (`sparse_grass`)**:
  - `sparse_grass_diff_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/sparse_grass/sparse_grass_diff_1k.jpg`
  - `sparse_grass_nor_gl_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/sparse_grass/sparse_grass_nor_gl_1k.jpg`
  - `sparse_grass_rough_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/sparse_grass/sparse_grass_rough_1k.jpg`
- **Hillside / Verge Terrain (`aerial_grass_rock`)**:
  - `aerial_grass_rock_diff_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/aerial_grass_rock/aerial_grass_rock_diff_1k.jpg`
  - `aerial_grass_rock_nor_gl_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/aerial_grass_rock/aerial_grass_rock_nor_gl_1k.jpg`
- **Concrete Safety Wall (`concrete_road_barrier`)**:
  - `concrete_barrier_diff_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/concrete_road_barrier/concrete_road_barrier_diff_1k.jpg`
  - `concrete_barrier_nor_gl_1k.jpg` — `https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/concrete_road_barrier/concrete_road_barrier_nor_gl_1k.jpg`

## 3. GT3 Sports Car 3D Models (`frontend/public/models/` & `tools/blender_src/`)
All six GT3 race cars were customized in Blender (`tools/build_gt3_fleet.py`) with normalized dimensions/pivots, GT3 aerodynamics, multi-tone racing liveries, enclosed cockpits, and Draco-compressed `LOD0` / `LOD1` / `LOD2` binary `.glb` exports from verified open-source base geometry (third-party brand decals/logos removed):

- **`bmw-m4-gt3` (`bmw-m4-gt3.glb`, `_lod1.glb`, `_lod2.glb`)**
  - **Base Mesh Author**: Seatla Morake (`src_car1_bmw_m4.blend`)
  - **License**: **CC0 1.0 Universal (Public Domain)**
  - **Modifications**: Converted & tuned for GT3 class in Blender with Alpine White / Blue / M Motorsport stripes, carbon aero splitter/skirts/swan-neck wing/diffuser, cockpit cage, and independent wheel/caliper hubs.
- **`ferrari-296-gt3` (`ferrari-296-gt3.glb`, `_lod1.glb`, `_lod2.glb`)**
  - **Base Mesh Author**: vicent091036 (`src_car2_ferrari_threejs.glb`)
  - **License**: **CC-BY 4.0**
  - **Modifications**: Sculpted enclosed GT3 coupe roof & B/C-pillar transitions, Corsa Red / twin white racing stripes, carbon GT3 splitter/skirts/diffuser/rear wing, cockpit cage, and independent wheel/caliper hubs.
- **`lamborghini-huracan-gt3` (`lamborghini-huracan-gt3.glb`, `_lod1.glb`, `_lod2.glb`)**
  - **Base Mesh Author**: moizahmad418 (`src_car3_aventador.blend`)
  - **License**: **MIT License**
  - **Modifications**: Re-proportioned and converted to GT3 coupe configuration with Metallic Verde Green / Satin Black livery stripes, tapered wedge carbon splitter/side skirts/rear wing/diffuser, cockpit cage, and wheel/caliper hubs.
- **`mercedes-amg-gt3` (`mercedes-amg-gt3.glb`, `_lod1.glb`, `_lod2.glb`)**
  - **Base Mesh Author**: Seatla Morake (`src_car4_amg_gt3.blend`)
  - **License**: **CC0 1.0 Universal (Public Domain)**
  - **Modifications**: Metallic Silver / Charcoal / Petronas Teal GT3 livery, 10 vertical Panamericana grille slats, smooth race slicks, carbon aero kit, cockpit cage, and wheel/caliper hubs.
- **`bentley-continental-gt3` (`bentley-continental-gt3.glb`, `_lod1.glb`, `_lod2.glb`)**
  - **Base Mesh Author**: abd3d (`src_car5_vantage.blend`)
  - **License**: **CC0 1.0 Universal (Public Domain)**
  - **Modifications**: Re-skinned & equipped with Silver-White / British Racing Green twin stripes, matte front grille mesh, wheel/tire scaling fixes, carbon aero kit, cockpit cage, and wheel/caliper hubs.
- **`ford-mustang-gt3` (`ford-mustang-gt3.glb`, `_lod1.glb`, `_lod2.glb`)**
  - **Base Mesh Author**: toddeppe (`src_car6_mustang_gt3.glb`)
  - **License**: **CC-BY 4.0**
  - **Modifications**: Metallic Dark Blue / Oxford White twin stripes & red accents, decimated & normalized topology (`~61.6k` tris), cockpit cage, and independent wheel/caliper hubs.

## 4. Draco Mesh Compression Decoder (`frontend/public/draco/`)
- **`draco_decoder.js`, `draco_decoder.wasm`, `draco_wasm_wrapper.js`**
  - **Source**: Three.js / Google Draco (`node_modules/three/examples/jsm/libs/draco/gltf/`)
  - **License**: **Apache License 2.0**
