"""
Generates 5 distinct, smooth spline-lofted realistic sports car .glb assets
into frontend/public/models/ so every grid slot loads genuine binary GLTF 2.0
models with curved coachwork, carved wheel arches, translucent glass + cockpit,
split-spoke forged rims, brake rotors/calipers, and treaded tires.

Coordinate system (Three.js / glTF 2.0 standard):
  +Z = forward
  +Y = up (tires rest on Y = 0)
  +X = left
"""

from __future__ import annotations

import io
import json
import math
import pathlib
import struct
from typing import Dict, List, Tuple

from PIL import Image, ImageDraw

OUT_DIR = (
    pathlib.Path(__file__).resolve().parent.parent / "frontend" / "public" / "models"
)


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def vsub(a: Tuple[float, float, float], b: Tuple[float, float, float]):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def vadd(a: Tuple[float, float, float], b: Tuple[float, float, float]):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def vcross(a: Tuple[float, float, float], b: Tuple[float, float, float]):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def vnorm(v: Tuple[float, float, float]):
    l = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    if l < 1e-8:
        return (0.0, 1.0, 0.0)
    return (v[0] / l, v[1] / l, v[2] / l)


# ---------------------------------------------------------------------------
# Texture generators (packed inside GLB as PNG buffers)
# ---------------------------------------------------------------------------


def make_tire_tread_png(size: int = 256) -> bytes:
    img = Image.new("RGB", (size, size), (24, 26, 29))
    draw = ImageDraw.Draw(img)
    # Tread grooves (herringbone V pattern across U = width, V = circumference)
    rows = 16
    for r in range(rows):
        y0 = int(r * size / rows)
        h = max(3, size // (rows * 3))
        mid = size // 2
        # Left chevron groove
        draw.polygon(
            [
                (int(size * 0.14), y0 + h),
                (mid - 6, y0),
                (mid - 6, y0 + h + 2),
                (int(size * 0.14), y0 + h * 2 + 2),
            ],
            fill=(10, 11, 13),
        )
        # Right chevron groove
        draw.polygon(
            [
                (int(size * 0.86), y0 + h),
                (mid + 6, y0),
                (mid + 6, y0 + h + 2),
                (int(size * 0.86), y0 + h * 2 + 2),
            ],
            fill=(10, 11, 13),
        )
        # Twin circumferential rain channels
        draw.rectangle([int(size * 0.34), 0, int(size * 0.38), size], fill=(10, 11, 13))
        draw.rectangle([int(size * 0.62), 0, int(size * 0.66), size], fill=(10, 11, 13))
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def make_tire_normal_png(size: int = 256) -> bytes:
    # Tangent-space normal map from herringbone tread height
    hbuf = [[0.75 for _ in range(size)] for _ in range(size)]
    for y in range(size):
        v = y / size
        for x in range(size):
            u = x / size
            ch_l = abs(u - 0.36) < 0.022
            ch_r = abs(u - 0.64) < 0.022
            chevron = ((v * 16.0 + abs(u - 0.5) * 1.9) % 1.0) < 0.28 and 0.12 < u < 0.88 and abs(u - 0.5) > 0.035
            if ch_l or ch_r or chevron:
                hbuf[y][x] = 0.18
            elif u < 0.08 or u > 0.92:
                # subtle sidewall radial ribbing
                hbuf[y][x] = 0.68 + 0.06 * math.sin(v * math.pi * 48.0)

    img = Image.new("RGB", (size, size), (128, 128, 255))
    px = img.load()
    strength = 2.6
    for y in range(size):
        ym = (y - 1) % size
        yp = (y + 1) % size
        for x in range(size):
            xm = (x - 1) % size
            xp = (x + 1) % size
            dx = (hbuf[y][xm] - hbuf[y][xp]) * strength
            dy = (hbuf[ym][x] - hbuf[yp][x]) * strength
            nx, ny, nz = vnorm((dx, dy, 1.0))
            px[x, y] = (
                int(clamp((nx * 0.5 + 0.5) * 255, 0, 255)),
                int(clamp((ny * 0.5 + 0.5) * 255, 0, 255)),
                int(clamp((nz * 0.5 + 0.5) * 255, 0, 255)),
            )
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def make_carbon_png(size: int = 128) -> bytes:
    img = Image.new("RGB", (size, size), (22, 24, 28))
    px = img.load()
    for y in range(size):
        for x in range(size):
            tx = (x // 4 + y // 4) % 2
            sub = ((x % 8) + (y % 8)) % 4
            shade = 26 + (16 if tx == 0 else 6) + (4 if sub < 2 else -2)
            px[x, y] = (shade, shade + 1, shade + 3)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def make_grille_png(size: int = 128) -> bytes:
    img = Image.new("RGB", (size, size), (14, 16, 20))
    draw = ImageDraw.Draw(img)
    step = 16
    for y in range(-step, size + step, step // 2):
        offset = (step // 2) if ((y // (step // 2)) % 2) else 0
        for x in range(-step, size + step, step):
            cx, cy = x + offset, y
            r = 5
            pts = [
                (cx + int(r * math.cos(math.radians(a))), cy + int(r * math.sin(math.radians(a))))
                for a in range(0, 360, 60)
            ]
            draw.polygon(pts, fill=(6, 7, 9), outline=(44, 48, 56))
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Mesh / Buffer builder
# ---------------------------------------------------------------------------


class MeshData:
    def __init__(self, name: str):
        self.name = name
        self.positions: List[float] = []
        self.normals: List[float] = []
        self.uvs: List[float] = []
        self.indices: List[int] = []

    def add_grid(
        self,
        grid: List[List[Tuple[float, float, float]]],
        uv_grid: List[List[Tuple[float, float]]] | None = None,
        flip: bool = False,
    ):
        rows = len(grid)
        cols = len(grid[0])
        base = len(self.positions) // 3
        accum_n = [[(0.0, 0.0, 0.0) for _ in range(cols)] for _ in range(rows)]

        def tri_norm(p0, p1, p2):
            e1 = vsub(p1, p0)
            e2 = vsub(p2, p0)
            return vcross(e1, e2)

        tris: List[Tuple[int, int, int]] = []
        for r in range(rows - 1):
            for c in range(cols - 1):
                i00 = (r, c)
                i10 = (r + 1, c)
                i01 = (r, c + 1)
                i11 = (r + 1, c + 1)
                q = (
                    [(i00, i01, i11), (i00, i11, i10)]
                    if flip
                    else [(i00, i10, i11), (i00, i11, i01)]
                )
                for a, b, d in q:
                    n = tri_norm(grid[a[0]][a[1]], grid[b[0]][b[1]], grid[d[0]][d[1]])
                    for pt in (a, b, d):
                        cur = accum_n[pt[0]][pt[1]]
                        accum_n[pt[0]][pt[1]] = vadd(cur, n)
                    tris.append(
                        (
                            base + a[0] * cols + a[1],
                            base + b[0] * cols + b[1],
                            base + d[0] * cols + d[1],
                        )
                    )

        for r in range(rows):
            for c in range(cols):
                p = grid[r][c]
                n = vnorm(accum_n[r][c])
                u, v = uv_grid[r][c] if uv_grid else (c / max(1, cols - 1), r / max(1, rows - 1))
                self.positions.extend(p)
                self.normals.extend(n)
                self.uvs.extend((u, v))

        for a, b, d in tris:
            self.indices.extend((a, b, d))

    def add_box(
        self,
        cx: float,
        cy: float,
        cz: float,
        sx: float,
        sy: float,
        sz: float,
        rx: float = 0.0,
        ry: float = 0.0,
        rz: float = 0.0,
    ):
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        faces = [
            ((0, 0, 1), [(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]),
            ((0, 0, -1), [(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)]),
            ((1, 0, 0), [(hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz)]),
            ((-1, 0, 0), [(-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz)]),
            ((0, 1, 0), [(-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)]),
            ((0, -1, 0), [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)]),
        ]

        def rot(v):
            x, y, z = v
            if rx:
                ca, sa = math.cos(rx), math.sin(rx)
                y, z = y * ca - z * sa, y * sa + z * ca
            if ry:
                ca, sa = math.cos(ry), math.sin(ry)
                x, z = x * ca + z * sa, -x * sa + z * ca
            if rz:
                ca, sa = math.cos(rz), math.sin(rz)
                x, y = x * ca - y * sa, x * sa + y * ca
            return (x, y, z)

        for n0, pts in faces:
            base = len(self.positions) // 3
            rn = vnorm(rot(n0))
            uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
            for idx_p, pt in enumerate(pts):
                rp = rot(pt)
                self.positions.extend((rp[0] + cx, rp[1] + cy, rp[2] + cz))
                self.normals.extend(rn)
                self.uvs.extend(uvs[idx_p])
            self.indices.extend((base, base + 1, base + 2, base, base + 2, base + 3))

    def add_cylinder_x(
        self,
        cx: float,
        cy: float,
        cz: float,
        radius: float,
        width: float,
        segs: int = 24,
        profile_fn=None,
    ):
        # Smooth surface of revolution around X axis (wheel/disc axle)
        rings = 7 if profile_fn else 3
        grid: List[List[Tuple[float, float, float]]] = []
        uvg: List[List[Tuple[float, float]]] = []
        for r in range(rings):
            u = r / (rings - 1)
            x = cx + (u - 0.5) * width
            rad = profile_fn(u) if profile_fn else radius
            ring = []
            uv_ring = []
            for s in range(segs + 1):
                v = s / segs
                ang = v * math.pi * 2.0
                ring.append((x, cy + math.cos(ang) * rad, cz + math.sin(ang) * rad))
                uv_ring.append((u, v))
            grid.append(ring)
            uvg.append(uv_ring)
        self.add_grid(grid, uvg, flip=True)

        # Caps if simple cylinder (disc / center nut)
        if not profile_fn:
            for side in (-1.0, 1.0):
                x = cx + side * width * 0.5
                center_idx = len(self.positions) // 3
                self.positions.extend((x, cy, cz))
                self.normals.extend((side, 0.0, 0.0))
                self.uvs.extend((0.5, 0.5))
                for s in range(segs + 1):
                    ang = (s / segs) * math.pi * 2.0
                    self.positions.extend((x, cy + math.cos(ang) * radius, cz + math.sin(ang) * radius))
                    self.normals.extend((side, 0.0, 0.0))
                    self.uvs.extend((0.5 + 0.5 * math.cos(ang), 0.5 + 0.5 * math.sin(ang)))
                for s in range(segs):
                    if side > 0:
                        # outward is +X: (+Y) x (+Z) = +X -> center, s, s+1
                        self.indices.extend((center_idx, center_idx + 1 + s, center_idx + 1 + s + 1))
                    else:
                        # outward is -X: (+Z) x (+Y) = -X -> center, s+1, s
                        self.indices.extend((center_idx, center_idx + 1 + s + 1, center_idx + 1 + s))


# ---------------------------------------------------------------------------
# Parametric sports car coachwork generator
# ---------------------------------------------------------------------------

CAR_BLUEPRINTS: Dict[str, dict] = {
    "apex-gtr": {
        "filename": "apex-gtr.glb",
        "length": 4.46,
        "half_w": 1.01,
        "roof_h": 1.18,
        "hood_h": 0.68,
        "belt_h": 0.80,
        "cabin_center": -0.06,
        "cabin_len": 1.88,
        "wheel_base": 2.74,
        "wheel_r": 0.36,
        "wheel_w": 0.30,
        "open_top": False,
        "shark_fin": False,
        "wing_type": "gt-swan",
        "front_fender_peak": 0.82,
        "rear_haunch": 0.91,
        "exhausts": 4,
    },
    "veloce-v8": {
        "filename": "veloce-v8.glb",
        "length": 4.44,
        "half_w": 0.99,
        "roof_h": 1.15,
        "hood_h": 0.67,
        "belt_h": 0.78,
        "cabin_center": -0.05,
        "cabin_len": 1.85,
        "wheel_base": 2.72,
        "wheel_r": 0.36,
        "wheel_w": 0.29,
        "open_top": False,
        "shark_fin": False,
        "wing_type": "lip",
        "front_fender_peak": 0.80,
        "rear_haunch": 0.90,
        "exhausts": 4,
    },
    "solaris-spyder": {
        "filename": "solaris-spyder.glb",
        "length": 4.34,
        "half_w": 0.98,
        "roof_h": 0.96,
        "hood_h": 0.65,
        "belt_h": 0.77,
        "cabin_center": -0.10,
        "cabin_len": 1.55,
        "wheel_base": 2.66,
        "wheel_r": 0.355,
        "wheel_w": 0.28,
        "open_top": True,
        "shark_fin": False,
        "wing_type": "gt-low",
        "front_fender_peak": 0.79,
        "rear_haunch": 0.88,
        "exhausts": 4,
    },
    "kuro-rs": {
        "filename": "kuro-rs.glb",
        "length": 4.52,
        "half_w": 1.03,
        "roof_h": 1.21,
        "hood_h": 0.70,
        "belt_h": 0.82,
        "cabin_center": -0.02,
        "cabin_len": 1.92,
        "wheel_base": 2.76,
        "wheel_r": 0.37,
        "wheel_w": 0.31,
        "open_top": False,
        "shark_fin": False,
        "wing_type": "gt-swan",
        "front_fender_peak": 0.84,
        "rear_haunch": 0.94,
        "exhausts": 2,
    },
    "aerox-lmp": {
        "filename": "aerox-lmp.glb",
        "length": 4.66,
        "half_w": 1.04,
        "roof_h": 1.05,
        "hood_h": 0.56,
        "belt_h": 0.74,
        "cabin_center": 0.08,
        "cabin_len": 1.95,
        "wheel_base": 2.90,
        "wheel_r": 0.365,
        "wheel_w": 0.32,
        "open_top": False,
        "shark_fin": True,
        "wing_type": "gt-tall",
        "front_fender_peak": 0.83,
        "rear_haunch": 0.86,
        "exhausts": 2,
    },
    "titan-cup": {
        "filename": "titan-cup.glb",
        "length": 4.48,
        "half_w": 1.00,
        "roof_h": 1.24,
        "hood_h": 0.75,
        "belt_h": 0.84,
        "cabin_center": -0.22,
        "cabin_len": 1.78,
        "wheel_base": 2.74,
        "wheel_r": 0.365,
        "wheel_w": 0.30,
        "open_top": False,
        "shark_fin": False,
        "wing_type": "gt-low",
        "front_fender_peak": 0.84,
        "rear_haunch": 0.92,
        "exhausts": 4,
    },
}


def arch_relief(z: float, z_axle: float, r_wheel: float) -> float:
    dz = abs(z - z_axle)
    cut_r = r_wheel + 0.09
    if dz >= cut_r:
        return 0.0
    arch_h = math.sqrt(max(0.0, cut_r * cut_r - dz * dz))
    return r_wheel + arch_h


def build_body_meshes(spec: dict) -> Dict[str, MeshData]:
    L = spec["length"]
    hz = L * 0.5
    hw = spec["half_w"]
    zf = spec["wheel_base"] * 0.5
    zr = -spec["wheel_base"] * 0.5
    rw = spec["wheel_r"]
    ww = spec["wheel_w"]

    paint = MeshData("BodyPaint")
    carbon = MeshData("BodyCarbon")
    glass = MeshData("BodyGlass")
    interior = MeshData("InteriorCockpit")
    grille = MeshData("BodyGrille")
    headlights = MeshData("BodyHeadlights")
    taillights = MeshData("BodyTaillights")
    steering = MeshData("InteriorSteeringWheel")

    # 1. Lower sculpted aero shell (centerline spline from chin splitter -> hood -> belt -> tail)
    n_u = 48
    # Cross-section stations from bottom rocker (s=0) -> fender flare -> shoulder -> top centerline (s=1)
    n_s = 16
    for side in (1.0, -1.0):
        grid: List[List[Tuple[float, float, float]]] = []
        uvg: List[List[Tuple[float, float]]] = []
        for iu in range(n_u):
            # iu=0 tapers rear face cleanly to x=0 centerline; iu=n_u-1 tapers front nose to x=0 centerline
            if iu == 0:
                u = 0.0
                z = -hz - 0.04
                cap_scale = 0.0
            elif iu == n_u - 1:
                u = 1.0
                z = hz + 0.05
                cap_scale = 0.0
            else:
                u = (iu - 1) / (n_u - 3)
                z = mix(-hz, hz, u)
                # Subtle longitudinal bumper bow at extreme front & rear
                cap_scale = 1.0
                if iu == 1:
                    z -= 0.02
                    cap_scale = 0.72
                elif iu == n_u - 2:
                    z += 0.025
                    cap_scale = 0.68

            # Width taper at nose and tail
            taper_f = 1.0 - 0.17 * pow(smoothstep(0.55, 1.0, u), 1.4)
            taper_r = 1.0 - 0.11 * pow(smoothstep(0.24, 0.0, u), 1.3)
            coke = 1.0 - 0.055 * math.exp(-((u - 0.50) / 0.16) ** 2)
            haunch_bump = 0.055 * math.exp(-((z - zr) / 0.58) ** 2) + 0.03 * math.exp(
                -((z - zf) / 0.52) ** 2
            )
            w_local = (hw * taper_f * taper_r * coke + haunch_bump) * cap_scale

            # Deck height along car
            nose_drop = 0.44 + 0.25 * math.sin(smoothstep(0.55, 1.0, u) * math.pi * 0.5)
            if u >= 0.72:
                top_y = mix(spec["hood_h"], 0.36, smoothstep(0.72, 1.0, u) ** 1.35)
            elif u >= 0.35:
                top_y = mix(spec["belt_h"], spec["hood_h"], smoothstep(0.35, 0.72, u))
            else:
                top_y = mix(spec["rear_haunch"], spec["belt_h"], smoothstep(0.0, 0.35, u))

            # Subtle LMP center low-nose dip or Titan hood bulge
            fender_crest = top_y + 0.065 * math.exp(-((z - zf) / 0.56) ** 2)
            if spec["filename"] == "aerox-lmp.glb" and u > 0.55:
                top_y -= 0.11 * smoothstep(0.55, 0.92, u)
                fender_crest += 0.13 * smoothstep(0.55, 0.95, u)
            elif spec["filename"] == "titan-cup.glb" and 0.58 < u < 0.88:
                top_y += 0.055 * math.sin(smoothstep(0.58, 0.88, u) * math.pi)

            ground_clr = 0.13 + (0.04 if u < 0.12 else 0.0)
            arch = max(arch_relief(z, zf, rw), arch_relief(z, zr, rw))

            row: List[Tuple[float, float, float]] = []
            uv_row: List[Tuple[float, float]] = []
            for is_ in range(n_s):
                s = is_ / (n_s - 1)
                if s < 0.20:
                    # Undersill tuck-in
                    t = s / 0.20
                    x_mag = mix(w_local * 0.72, w_local * 0.97, t)
                    y = mix(ground_clr, ground_clr + 0.12, t)
                elif s < 0.58:
                    # Sculpted lower flank + wheel arch lip flare
                    t = (s - 0.20) / 0.38
                    x_mag = mix(w_local * 0.97, w_local * 1.02 * math.sin(mix(1.15, 1.48, t)), t)
                    # Carve side air-intake waist indentation mid-door
                    intake = 0.07 * math.exp(-((u - 0.34) / 0.10) ** 2) * math.sin(t * math.pi)
                    x_mag -= intake
                    y = mix(ground_clr + 0.12, top_y * 0.86, t)
                elif s < 0.80:
                    # Shoulder / Fender crest roll-over
                    t = (s - 0.58) / 0.22
                    x_mag = mix(w_local * 1.00, w_local * 0.66, t)
                    y = mix(top_y * 0.86, mix(fender_crest, top_y, t * 0.55), t)
                else:
                    # Hood / Engine decklid center crown
                    t = (s - 0.80) / 0.20
                    x_mag = mix(w_local * 0.66, 0.0, t)
                    y = mix(mix(fender_crest, top_y, 0.55), top_y + 0.025, t)

                # Apply circular wheel-well arch cutaway cleanly along lower side
                if arch > ground_clr and s < 0.55:
                    t_arch = smoothstep(0.55, 0.0, s)
                    min_arch_y = arch + 0.02
                    if y < min_arch_y:
                        y = mix(y, min_arch_y, t_arch)
                        if s < 0.22 and cap_scale > 0.5:
                            x_mag = max(0.0, x_mag - 0.09)

                row.append((side * x_mag, y, z))
                uv_row.append((u * 2.0, s))
            grid.append(row)
            uvg.append(uv_row)

        # For side=+1 (+X), +Z x +Y = -X (inward), so flip=True makes outward +X!
        paint.add_grid(grid, uvg, flip=(side > 0))

        # Inner dark wheel well liners & undertray floor so you never see through arches
        for z_ax in (zf, zr):
            carbon.add_box(side * (hw - ww * 0.48), rw + 0.02, z_ax, ww + 0.08, rw * 1.75, rw * 2.1)

    # Underbody flat floor
    carbon.add_box(0.0, 0.125, 0.0, hw * 1.56, 0.04, L * 0.88)

    # 2. Front aero carbon splitter & rear sculpted diffuser w/ vertical strakes
    carbon.add_box(0.0, 0.105, hz - 0.02, hw * 1.92, 0.045, 0.36)
    carbon.add_box(0.0, 0.17, -hz + 0.06, hw * 1.66, 0.13, 0.34)
    for fx in (-0.54, -0.22, 0.22, 0.54):
        carbon.add_box(fx, 0.19, -hz + 0.02, 0.035, 0.17, 0.38)
    # Carbon side skirts
    for side in (-1.0, 1.0):
        carbon.add_box(side * (hw * 0.94), 0.12, 0.0, 0.11, 0.055, spec["wheel_base"] - rw * 2.1)

    # 3. Recessed front honeycomb grille + side vents + taillight fascia
    grille.add_box(0.0, 0.30, hz - 0.03, hw * 1.18, 0.20, 0.08)
    for side in (-1.0, 1.0):
        grille.add_box(side * hw * 0.68, 0.31, hz - 0.10, 0.32, 0.16, 0.08, ry=side * 0.22)
    carbon.add_box(0.0, spec["rear_haunch"] * 0.62, -hz + 0.06, hw * 1.64, 0.26, 0.10)

    # 4. Curved Greenhouse Canopy (Glass wraparound + painted A/B/C pillars + roof skin)
    cab_c = spec["cabin_center"]
    cab_half = spec["cabin_len"] * 0.5
    roof_h = spec["roof_h"]
    belt = spec["belt_h"]
    cab_w = hw * (0.64 if spec["filename"] == "aerox-lmp.glb" else 0.72)

    if not spec["open_top"]:
        # Glass cockpit shell across longitudinal stations (curved dome cross-section)
        g_u = 18
        g_s = 13
        g_grid = []
        for iu in range(g_u):
            t = iu / (g_u - 1)  # 0 = rear base of glass, 1 = front base of windshield
            z = mix(cab_c - cab_half, cab_c + cab_half, t)
            # Crown height profile: steep swept windshield, fastback rear glass
            dome = math.sin(math.pi * pow(t, 0.78))
            y_base = mix(spec["rear_haunch"] - 0.03, spec["hood_h"] - 0.02, t)
            y_top = mix(y_base + 0.02, roof_h, smoothstep(0.0, 0.48, dome))
            w_row = cab_w * mix(0.95, 0.78, smoothstep(0.1, 0.6, dome))
            row = []
            for is_ in range(g_s):
                s = is_ / (g_s - 1)  # -1 .. +1 across cabin width
                sn = (s - 0.5) * 2.0
                x = sn * w_row * (1.0 - 0.18 * sn * sn)
                # Double-bubble subtle central roof dip + tumblehome arc
                arch_y = math.sqrt(max(0.0, 1.0 - sn * sn * 0.85))
                y = mix(y_base - 0.03, y_top, arch_y)
                row.append((x, y, z))
            g_grid.append(row)
        glass.add_grid(g_grid, flip=False)

        # Painted Roof cap panel & sculpted A-pillars + flying C-pillar buttresses
        r_u = 10
        r_s = 9
        r_grid = []
        for iu in range(r_u):
            t = iu / (r_u - 1)
            z = mix(cab_c - cab_half * 0.55, cab_c + cab_half * 0.28, t)
            y_c = mix(roof_h - 0.06, roof_h + 0.015, math.sin(t * math.pi))
            row = []
            for is_ in range(r_s):
                sn = ((is_ / (r_s - 1)) - 0.5) * 2.0
                x = sn * cab_w * 0.76
                y = y_c - 0.045 * (sn * sn)
                row.append((x, y, z))
            r_grid.append(row)
        paint.add_grid(r_grid, flip=False)

        # Crisp A-pillar & C-pillar frames
        for side in (-1.0, 1.0):
            carbon.add_box(
                side * cab_w * 0.84,
                (belt + roof_h) * 0.5,
                cab_c + cab_half * 0.58,
                0.055,
                0.055,
                cab_half * 0.92,
                rx=0.44,
                ry=-side * 0.14,
            )
            paint.add_box(
                side * cab_w * 0.82,
                (spec["rear_haunch"] + roof_h) * 0.5,
                cab_c - cab_half * 0.62,
                0.08,
                0.07,
                cab_half * 0.95,
                rx=-0.34,
                ry=side * 0.12,
            )

        if spec["shark_fin"]:
            carbon.add_box(0.0, roof_h - 0.03, cab_c - 0.95, 0.035, 0.30, 1.45)
        if spec["filename"] == "kuro-rs.glb":
            carbon.add_box(0.0, roof_h + 0.04, cab_c - 0.06, 0.24, 0.08, 0.55)
    else:
        # Open-top spyder low wraparound windshield + twin roll hoops behind seats
        g_grid = []
        for iu in range(8):
            t = iu / 7.0
            z = mix(cab_c + 0.22, cab_c + cab_half * 0.92, t)
            y_b = mix(belt, spec["hood_h"] - 0.01, t)
            y_t = mix(roof_h, y_b + 0.02, t ** 1.2)
            row = []
            for is_ in range(11):
                sn = ((is_ / 10.0) - 0.5) * 2.0
                row.append((sn * cab_w * 0.88, mix(y_b, y_t, max(0.0, 1.0 - sn * sn)), z))
            g_grid.append(row)
        glass.add_grid(g_grid, flip=False)
        for side in (-1.0, 1.0):
            # Roll-over hoop behind seat
            carbon.add_box(side * 0.34, belt + 0.18, cab_c - 0.58, 0.28, 0.22, 0.10)
            paint.add_box(side * 0.34, belt + 0.07, cab_c - 0.88, 0.34, 0.16, 0.62, rx=-0.16)

    # 5. Interior cockpit: tub, twin bucket seats, dashboard, and separate SteeringWheel node
    interior.add_box(0.0, 0.22, cab_c, cab_w * 1.4, 0.08, spec["cabin_len"] * 0.9)
    interior.add_box(0.0, 0.68, cab_c + cab_half * 0.55, cab_w * 1.45, 0.26, 0.42, rx=0.22)
    for sx in (-0.32, 0.32):
        # Bucket seat base & reclined backrest + bolster
        interior.add_box(sx, 0.42, cab_c - 0.16, 0.44, 0.12, 0.48)
        interior.add_box(sx, 0.68, cab_c - 0.36, 0.42, 0.48, 0.12, rx=-0.26)
        interior.add_box(sx, 0.96, cab_c - 0.42, 0.24, 0.18, 0.10)

    # Steering wheel centered relative to driver origin (-0.32, 0.73, cab_c + 0.32)
    steer_pos = (-0.32, 0.74, cab_c + 0.34)
    # Build steering wheel geometry around (0,0,0) so node rotates cleanly!
    rim_r = 0.145
    segs = 20
    sw_grid = []
    for i_u in range(5):
        a_tub = (i_u / 4.0) * math.pi * 2.0
        tube_r = 0.018
        ring = []
        for s in range(segs + 1):
            a = (s / segs) * math.pi * 2.0
            rr = rim_r + math.cos(a_tub) * tube_r
            ring.append((math.cos(a) * rr, math.sin(a) * rr, math.sin(a_tub) * tube_r))
        sw_grid.append(ring)
    steering.add_grid(sw_grid)
    steering.add_box(0.0, 0.0, 0.0, rim_r * 1.85, 0.04, 0.025)
    steering.add_box(0.0, -rim_r * 0.45, 0.0, 0.04, rim_r * 0.9, 0.025)

    # 6. Sleek sculpted LED Headlights & Taillight blades + Side Mirrors + Exhausts + Rear Wing
    for side in (-1.0, 1.0):
        # Swept recessed headlight clusters
        headlights.add_box(
            side * hw * 0.68,
            spec["hood_h"] * 0.77,
            hz - 0.24,
            0.34,
            0.085,
            0.22,
            rx=0.22,
            ry=side * 0.28,
        )
        # Sculpted door mirrors on carbon stalks
        carbon.add_box(side * (hw * 0.92), belt + 0.05, cab_c + 0.38, 0.18, 0.035, 0.055, rz=side * 0.28)
        paint.add_box(side * (hw * 1.03), belt + 0.09, cab_c + 0.35, 0.20, 0.085, 0.14, ry=-side * 0.15)
        # Rear taillights
        taillights.add_box(side * hw * 0.62, spec["rear_haunch"] * 0.78, -hz + 0.04, 0.48, 0.06, 0.07, ry=-side * 0.12)

    # Full-width LED tail light strip + center F1 diffuser rain beacon
    taillights.add_box(0.0, spec["rear_haunch"] * 0.78, -hz + 0.04, hw * 1.25, 0.028, 0.06)
    taillights.add_box(0.0, 0.21, -hz - 0.01, 0.09, 0.065, 0.04)

    # Carbon hood cooling louvers & front bumper aero canards
    for side in (-1.0, 1.0):
        carbon.add_box(side * 0.34, spec["hood_h"] * 0.90, zf + 0.14, 0.26, 0.022, 0.38, rx=-0.16)
        carbon.add_box(side * (hw * 0.92), 0.28, hz - 0.28, 0.12, 0.022, 0.24, rz=side * 0.25)

    # Metallic titanium/chrome exhaust tips (under carbon)
    ex_offsets = [-0.46, -0.34, 0.34, 0.46] if spec["exhausts"] == 4 else [-0.36, 0.36]
    for ex in ex_offsets:
        carbon.add_box(ex, 0.23, -hz + 0.02, 0.09, 0.09, 0.16)

    # Rear Spoiler / Wing styles
    wt = spec["wing_type"]
    rear_deck_y = spec["rear_haunch"]
    if wt == "lip":
        carbon.add_box(0.0, rear_deck_y + 0.04, -hz + 0.14, hw * 1.72, 0.045, 0.20, rx=-0.22)
    else:
        wing_h = rear_deck_y + (0.28 if wt == "gt-tall" else 0.19)
        wing_w = hw * (1.96 if wt in ("gt-swan", "gt-tall") else 1.80)
        carbon.add_box(0.0, wing_h, -hz + 0.18, wing_w, 0.045, 0.30, rx=-0.11)
        for side in (-1.0, 1.0):
            # Airfoil endplates
            paint.add_box(side * wing_w * 0.50, wing_h - 0.02, -hz + 0.18, 0.032, 0.24, 0.38)
            # Wing stanchions
            carbon.add_box(side * 0.46, (rear_deck_y + wing_h) * 0.5, -hz + 0.22, 0.035, wing_h - rear_deck_y + 0.04, 0.14)

    return {
        "paint": paint,
        "carbon": carbon,
        "glass": glass,
        "interior": interior,
        "grille": grille,
        "headlights": headlights,
        "taillights": taillights,
        "steering": (steering, steer_pos),
    }


def build_wheel_meshes(rw: float, ww: float) -> Tuple[MeshData, MeshData, MeshData, MeshData]:
    """
    Creates centered Tire, 10-spoke Forged Rim, Ventilated BrakeDisc, and Caliper meshes at (0,0,0).
    """
    tire = MeshData("Tire")
    rim = MeshData("Rim")
    disc = MeshData("BrakeDisc")
    caliper = MeshData("BrakeCaliper")

    rim_r = rw * 0.68

    def tire_profile(u: float) -> float:
        # Rounded racing slick/tread shoulder profile across tire width
        d = abs(u - 0.5) * 2.0
        if d > 0.94:
            return rim_r
        bulge = 0.016 * math.sin((1.0 - d) * math.pi * 0.5)
        shoulder = smoothstep(1.0, 0.72, d)
        return mix(rim_r, rw + bulge, shoulder)

    tire.add_cylinder_x(0.0, 0.0, 0.0, rw, ww, segs=32, profile_fn=tire_profile)

    # Outer & inner tire sidewall discs so zero hollow gap between tire bead and rim barrel
    tire.add_cylinder_x(0.0, 0.0, 0.0, rim_r + 0.015, ww * 0.90, segs=32)

    # Rim outer barrel & center hub
    rim.add_cylinder_x(0.0, 0.0, 0.0, rim_r, ww * 0.84, segs=28)
    rim.add_cylinder_x(0.0, 0.0, 0.0, rim_r * 0.26, ww * 0.94, segs=16)

    # 10 split-Y spokes on outward face (rendered symmetrically cleanly via +/- X check on node mirror or both sides? Left side outward is +X; wait - each wheel node owns its orientation or we place spokes on outward +X / -X per wheel, OR build symmetric spokes!)
    # Building spokes on BOTH +X and -X faces slightly inset from ww*0.44 makes single Rim mesh look right on both L and R wheels!
    for face_sign in (-1.0, 1.0):
        sx = face_sign * (ww * 0.41)
        for sp in range(5):
            base_ang = (sp / 5.0) * math.pi * 2.0
            for split in (-0.16, 0.16):
                ang = base_ang + split
                cy = math.cos(ang) * rim_r * 0.54
                cz = math.sin(ang) * rim_r * 0.54
                rim.add_box(sx, cy, cz, 0.032, rim_r * 0.72, 0.036, rx=-ang)

    # Cross-drilled brake rotor & painted caliper (attached to non-spinning knuckle!)
    disc_r = rw * 0.48
    disc.add_cylinder_x(0.0, 0.0, 0.0, disc_r, 0.04, segs=24)
    caliper.add_box(0.0, 0.0, -disc_r * 0.78, 0.085, disc_r * 0.56, 0.13)

    return tire, rim, disc, caliper


# ---------------------------------------------------------------------------
# Binary GLTF 2.0 (.glb) serializer
# ---------------------------------------------------------------------------


def align4(data: bytearray):
    rem = len(data) % 4
    if rem:
        data.extend(b"\x00" * (4 - rem))


def write_car_glb(spec: dict, out_path: pathlib.Path, shared_pngs: Dict[str, bytes]):
    parts = build_body_meshes(spec)
    steering_mesh, steer_pos = parts.pop("steering")
    rw = spec["wheel_r"]
    ww = spec["wheel_w"]
    tire_mesh, rim_mesh, disc_mesh, caliper_mesh = build_wheel_meshes(rw, ww)

    bin_buf = bytearray()
    buffer_views = []
    accessors = []

    def append_bytes(raw: bytes, target: int | None = None) -> int:
        align4(bin_buf)
        offset = len(bin_buf)
        bin_buf.extend(raw)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw)}
        if target is not None:
            bv["target"] = target
        buffer_views.append(bv)
        return len(buffer_views) - 1

    def add_mesh_to_gltf(mesh_data: MeshData, mat_idx: int) -> dict:
        n_verts = len(mesh_data.positions) // 3
        p_raw = struct.pack(f"<{len(mesh_data.positions)}f", *mesh_data.positions)
        n_raw = struct.pack(f"<{len(mesh_data.normals)}f", *mesh_data.normals)
        uv_raw = struct.pack(f"<{len(mesh_data.uvs)}f", *mesh_data.uvs)
        i_raw = struct.pack(f"<{len(mesh_data.indices)}I", *mesh_data.indices)

        xs = mesh_data.positions[0::3]
        ys = mesh_data.positions[1::3]
        zs = mesh_data.positions[2::3]
        p_min = [min(xs), min(ys), min(zs)]
        p_max = [max(xs), max(ys), max(zs)]

        bv_p = append_bytes(p_raw, 34962)
        bv_n = append_bytes(n_raw, 34962)
        bv_uv = append_bytes(uv_raw, 34962)
        bv_i = append_bytes(i_raw, 34963)

        acc_p = len(accessors)
        accessors.append(
            {
                "bufferView": bv_p,
                "componentType": 5126,
                "count": n_verts,
                "type": "VEC3",
                "min": p_min,
                "max": p_max,
            }
        )
        acc_n = len(accessors)
        accessors.append(
            {
                "bufferView": bv_n,
                "componentType": 5126,
                "count": n_verts,
                "type": "VEC3",
            }
        )
        acc_uv = len(accessors)
        accessors.append(
            {
                "bufferView": bv_uv,
                "componentType": 5126,
                "count": n_verts,
                "type": "VEC2",
            }
        )
        acc_i = len(accessors)
        accessors.append(
            {
                "bufferView": bv_i,
                "componentType": 5125,
                "count": len(mesh_data.indices),
                "type": "SCALAR",
            }
        )
        return {
            "name": mesh_data.name,
            "primitives": [
                {
                    "attributes": {"POSITION": acc_p, "NORMAL": acc_n, "TEXCOORD_0": acc_uv},
                    "indices": acc_i,
                    "material": mat_idx,
                }
            ],
        }

    # Pack PNG textures into bufferViews
    images = []
    textures = []
    tex_index: Dict[str, int] = {}
    for key, png_bytes in shared_pngs.items():
        bv_img = append_bytes(png_bytes)
        img_idx = len(images)
        images.append({"bufferView": bv_img, "mimeType": "image/png", "name": key})
        tex_idx = len(textures)
        textures.append({"sampler": 0, "source": img_idx})
        tex_index[key] = tex_idx

    materials = [
        # 0: Paint1 (metallic clearcoat body paint, swapped dynamically per car/swatch)
        {
            "name": "Paint 1",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.76, 0.08, 0.12, 1.0],
                "metallicFactor": 0.42,
                "roughnessFactor": 0.18,
            },
            "extensions": {
                "KHR_materials_clearcoat": {
                    "clearcoatFactor": 1.0,
                    "clearcoatRoughnessFactor": 0.05,
                }
            },
        },
        # 1: CarbonFiber trim
        {
            "name": "Carbon",
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": tex_index["carbon"]},
                "metallicFactor": 0.18,
                "roughnessFactor": 0.34,
            },
        },
        # 2: Glass (tinted aerodynamic glazing)
        {
            "name": "Glass",
            "alphaMode": "BLEND",
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.06, 0.09, 0.14, 0.42],
                "metallicFactor": 0.12,
                "roughnessFactor": 0.06,
            },
        },
        # 3: Interior Alcantara
        {
            "name": "Interior",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.09, 0.10, 0.12, 1.0],
                "metallicFactor": 0.04,
                "roughnessFactor": 0.85,
            },
        },
        # 4: Honeycomb Grille
        {
            "name": "Grille",
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": tex_index["grille"]},
                "metallicFactor": 0.35,
                "roughnessFactor": 0.55,
            },
        },
        # 5: Headlights
        {
            "name": "Headlight",
            "emissiveFactor": [0.95, 0.97, 1.0],
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.92, 0.96, 1.0, 1.0],
                "metallicFactor": 0.85,
                "roughnessFactor": 0.08,
            },
        },
        # 6: Brakelight
        {
            "name": "Brakelight",
            "emissiveFactor": [0.85, 0.04, 0.04],
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.75, 0.05, 0.05, 1.0],
                "metallicFactor": 0.1,
                "roughnessFactor": 0.16,
            },
        },
        # 7: Tire rubber w/ tread normal map
        {
            "name": "Tiretread",
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": tex_index["tire_diff"]},
                "metallicFactor": 0.02,
                "roughnessFactor": 0.82,
            },
            "normalTexture": {"index": tex_index["tire_norm"], "scale": 1.15},
        },
        # 8: Forged alloy Rim
        {
            "name": "Rim1",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.78, 0.81, 0.86, 1.0],
                "metallicFactor": 0.94,
                "roughnessFactor": 0.18,
            },
        },
        # 9: Ventilated steel brake disc
        {
            "name": "Disc",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.58, 0.60, 0.64, 1.0],
                "metallicFactor": 0.88,
                "roughnessFactor": 0.32,
            },
        },
        # 10: Painted brake caliper
        {
            "name": "Brake",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.85, 0.12, 0.10, 1.0],
                "metallicFactor": 0.45,
                "roughnessFactor": 0.28,
            },
        },
    ]

    meshes = [
        add_mesh_to_gltf(parts["paint"], 0),
        add_mesh_to_gltf(parts["carbon"], 1),
        add_mesh_to_gltf(parts["glass"], 2),
        add_mesh_to_gltf(parts["interior"], 3),
        add_mesh_to_gltf(parts["grille"], 4),
        add_mesh_to_gltf(parts["headlights"], 5),
        add_mesh_to_gltf(parts["taillights"], 6),
        add_mesh_to_gltf(steering_mesh, 1),
        add_mesh_to_gltf(tire_mesh, 7),
        add_mesh_to_gltf(rim_mesh, 8),
        add_mesh_to_gltf(disc_mesh, 9),
        add_mesh_to_gltf(caliper_mesh, 10),
    ]

    track_x = spec["half_w"] - ww * 0.56
    zf = spec["wheel_base"] * 0.5
    zr = -spec["wheel_base"] * 0.5

    nodes = [
        # 0: Root Chassis
        {
            "name": "ChassisRoot",
            "children": [1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 19, 24],
        },
        {"name": "BodyPaint", "mesh": 0},
        {"name": "BodyCarbon", "mesh": 1},
        {"name": "BodyGlass", "mesh": 2},
        {"name": "InteriorCockpit", "mesh": 3},
        {"name": "BodyGrille", "mesh": 4},
        {"name": "BodyHeadlights", "mesh": 5},
        {"name": "BodyTaillights", "mesh": 6},
        {
            "name": "InteriorSteeringWheel",
            "mesh": 7,
            "translation": list(steer_pos),
            "rotation": [math.sin(-0.16), 0.0, 0.0, math.cos(-0.16)],
        },
    ]

    wheel_specs = [
        ("WheelFrontL", [track_x, rw, zf]),
        ("WheelFrontR", [-track_x, rw, zf]),
        ("WheelRearL", [track_x, rw, zr]),
        ("WheelRearR", [-track_x, rw, zr]),
    ]
    for w_name, pos in wheel_specs:
        base_idx = len(nodes)
        nodes.append(
            {
                "name": w_name,
                "translation": pos,
                "children": [base_idx + 1, base_idx + 2, base_idx + 3, base_idx + 4],
            }
        )
        nodes.append({"name": f"{w_name}Tire", "mesh": 8})
        nodes.append({"name": f"{w_name}Rim", "mesh": 9})
        nodes.append({"name": f"{w_name}BrakeDisc", "mesh": 10})
        nodes.append({"name": f"{w_name}BrakePad", "mesh": 11})

    gltf_json = {
        "asset": {
            "version": "2.0",
            "generator": "Apex Racing 3D Parametric Automotive Builder",
        },
        "extensionsUsed": ["KHR_materials_clearcoat"],
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "textures": textures,
        "images": images,
        "samplers": [
            {"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}
        ],
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_buf)}],
    }

    json_bytes = json.dumps(gltf_json, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4:
        json_bytes += b" "
    align4(bin_buf)

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    header = struct.pack("<III", 0x46546C67, 2, total_len)
    json_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    bin_chunk = struct.pack("<II", len(bin_buf), 0x004E4942) + bin_buf

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(header + json_chunk + bin_chunk)
    tri_count = sum(len(m["primitives"][0]["indices"]) if False else accessors[m["primitives"][0]["indices"]]["count"] // 3 for m in meshes)
    print(f"WROTE {out_path.name}: {total_len // 1024} KB, {tri_count} tris")


def main():
    shared_pngs = {
        "tire_diff": make_tire_tread_png(256),
        "tire_norm": make_tire_normal_png(256),
        "carbon": make_carbon_png(128),
        "grille": make_grille_png(128),
    }
    for spec in CAR_BLUEPRINTS.values():
        write_car_glb(spec, OUT_DIR / spec["filename"], shared_pngs)


if __name__ == "__main__":
    main()
