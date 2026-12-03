# Apex Racing 3D — Asset Attribution & Licensing

All external assets stored under `frontend/public/` are verified open-licensed (CC0 / Public Domain):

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

## 3. 3D Vehicle Models (`frontend/public/models/`)
- **`apex-gtr.glb`, `veloce-v8.glb`, `solaris-spyder.glb`, `kuro-rs.glb`, `aerox-lmp.glb`, `titan-cup.glb`**
  - **Format**: Binary glTF 2.0 (`.glb`, ~205–217 KB each)
  - **Origin**: Original fictional sports car silhouettes generated for Apex Racing 3D via `tools/generate_sports_car_glbs.py` (MIT / project-owned).
