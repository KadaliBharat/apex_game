# Apex Racing 3D — Asset Attribution & Licensing

All external assets stored under `frontend/public/` are verified open-licensed (CC0 / Public Domain or CC-BY-4.0):

## 1. Environment HDRI (`frontend/public/environments/`)
- **`qwantani_afternoon_puresky_1k.hdr`**
  - **Source URL**: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/qwantani_afternoon_puresky_1k.hdr`
  - **Format**: Radiance `.hdr` (1K equirectangular)
  - **License**: **CC0 1.0 Universal (Public Domain)** via Poly Haven

## 2. Circuit & Environment PBR Textures (`frontend/public/textures/pbr/`)
All 1K JPG diffuse, OpenGL normal (`nor_gl`), and roughness (`rough`) maps sourced from Poly Haven under **CC0 1.0 Universal**:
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

## 3. 3D Vehicle Models (`frontend/public/models/`)
- **`CarConcept.glb`** (Apex GT-R flagship chassis)
  - **Source URL**: `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb`
  - **Format**: Binary glTF 2.0 (`.glb`)
  - **License**: **Creative Commons Attribution 4.0 International (CC-BY-4.0)** — © 2024 Darmstadt Graphics Group GmbH; model and textures by Eric Chadwick (based on original public domain base model by Unity Fan, via Khronos Group `glTF-Sample-Assets`).
- **`veloce-v8.glb`, `solaris-spyder.glb`, `kuro-rs.glb`, `aerox-lmp.glb`, `titan-cup.glb`**
  - **Format**: Binary glTF 2.0 (`.glb`)
  - **Origin**: Original fictional sports car silhouettes generated for Apex Racing 3D via `tools/generate_sports_car_glbs.py` (MIT / project-owned).
