import * as THREE from 'three';

/**
 * Loads Poly Haven CC0 1K PBR texture sets (asphalt, grass, hillside rock-grass, concrete barrier)
 * plus generates weathered FIA kerbs, gravel traps, green tarmac runoff, racing-line rubber wear,
 * catch fencing, stadium LED displays, foliage cards, and original motorsport signage textures.
 */

function hash2d(ix, iy, seed = 1337) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function heightBufferToNormalTexture(heightBuf, size, strength = 2.0, repeatX = 1, repeatY = 1) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const out = img.data;
  for (let y = 0; y < size; y += 1) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heightBuf[y * size + xm] - heightBuf[y * size + xp]) * strength;
      const dy = (heightBuf[ym * size + x] - heightBuf[yp * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1.0);
      const idx = (y * size + x) * 4;
      out[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

function configureTex(tex, { isColor = false, repeatX = 1, repeatY = 1, anisotropy = 8 } = {}) {
  if (!tex) return null;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  return tex;
}

export async function loadCircuitPBRTextures() {
  const loader = new THREE.TextureLoader();

  const safeLoad = async (url, opts) => {
    try {
      const tex = await loader.loadAsync(url);
      return configureTex(tex, opts);
    } catch {
      return null;
    }
  };

  const [
    asphaltDiff,
    asphaltNorm,
    asphaltRough,
    grassDiff,
    grassNorm,
    grassRough,
    rockGrassDiff,
    rockGrassNorm,
    concreteDiff,
    concreteNorm,
  ] = await Promise.all([
    safeLoad('./textures/pbr/asphalt_track_diff_1k.jpg', { isColor: true, repeatX: 2.6, repeatY: 220 }),
    safeLoad('./textures/pbr/asphalt_track_nor_gl_1k.jpg', { isColor: false, repeatX: 2.6, repeatY: 220 }),
    safeLoad('./textures/pbr/asphalt_track_rough_1k.jpg', { isColor: false, repeatX: 2.6, repeatY: 220 }),
    safeLoad('./textures/pbr/sparse_grass_diff_1k.jpg', { isColor: true, repeatX: 72, repeatY: 72 }),
    safeLoad('./textures/pbr/sparse_grass_nor_gl_1k.jpg', { isColor: false, repeatX: 72, repeatY: 72 }),
    safeLoad('./textures/pbr/sparse_grass_rough_1k.jpg', { isColor: false, repeatX: 72, repeatY: 72 }),
    safeLoad('./textures/pbr/aerial_grass_rock_diff_1k.jpg', { isColor: true, repeatX: 44, repeatY: 44 }),
    safeLoad('./textures/pbr/aerial_grass_rock_nor_gl_1k.jpg', { isColor: false, repeatX: 44, repeatY: 44 }),
    safeLoad('./textures/pbr/concrete_barrier_diff_1k.jpg', { isColor: true, repeatX: 6, repeatY: 1 }),
    safeLoad('./textures/pbr/concrete_barrier_nor_gl_1k.jpg', { isColor: false, repeatX: 6, repeatY: 1 }),
  ]);

  return {
    asphalt: { map: asphaltDiff, normalMap: asphaltNorm, roughnessMap: asphaltRough },
    grass: { map: grassDiff, normalMap: grassNorm, roughnessMap: grassRough },
    hillside: { map: rockGrassDiff, normalMap: rockGrassNorm },
    concrete: { map: concreteDiff, normalMap: concreteNorm },
  };
}

/**
 * Weathered red & white FIA apex kerb texture with rubber tire scuffs and concrete grain.
 */
export function createKerbTexture() {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Alternating painted red & weathered white blocks
  ctx.fillStyle = '#c81e22';
  ctx.fillRect(0, 0, size, size * 0.5);
  ctx.fillStyle = '#e6e8ec';
  ctx.fillRect(0, size * 0.5, size, size * 0.5);

  // Subtle concrete wear, painted chips & bitumen joint lines
  for (let i = 0; i < 420; i += 1) {
    const x = hash2d(i, 1, 31) * size;
    const y = hash2d(i, 2, 31) * size;
    const r = 1 + hash2d(i, 3, 31) * 4;
    ctx.fillStyle = hash2d(i, 4, 31) > 0.5 ? 'rgba(20, 22, 26, 0.24)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x, y, r, r * 0.8);
  }

  // Diagonal dark tire rubber scuffs across raised kerb crest
  for (let k = 0; k < 5; k += 1) {
    ctx.save();
    ctx.translate(size * (0.28 + k * 0.09), 0);
    ctx.rotate(0.12);
    ctx.fillStyle = `rgba(12, 14, 18, ${0.14 + (k % 2) * 0.12})`;
    ctx.fillRect(0, -10, 12, size + 20);
    ctx.restore();
  }

  // Outer bevel shadow seam
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(0, 0, size, 4);
  ctx.fillRect(0, size * 0.5 - 2, size, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Painted white track boundary lines, rubbered-in racing groove, braking smudges, and tarmac repair seams.
 */
export function createRoadMarkingsTexture(size = 512) {
  if (typeof document === 'undefined') return null;
  const w = size;
  const h = size * 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);

  // Broad darkened rubber racing-line buildup down left/right wheel tracks + gentle weave
  const gL = ctx.createLinearGradient(w * 0.16, 0, w * 0.44, 0);
  gL.addColorStop(0, 'rgba(10, 12, 16, 0)');
  gL.addColorStop(0.5, 'rgba(10, 12, 16, 0.36)');
  gL.addColorStop(1, 'rgba(10, 12, 16, 0)');
  ctx.fillStyle = gL;
  ctx.fillRect(w * 0.16, 0, w * 0.28, h);

  const gR = ctx.createLinearGradient(w * 0.56, 0, w * 0.84, 0);
  gR.addColorStop(0, 'rgba(10, 12, 16, 0)');
  gR.addColorStop(0.5, 'rgba(10, 12, 16, 0.36)');
  gR.addColorStop(1, 'rgba(10, 12, 16, 0)');
  ctx.fillStyle = gR;
  ctx.fillRect(w * 0.56, 0, w * 0.28, h);

  // Subtle asphalt variation patches & longitudinal tar seal lines
  for (let i = 0; i < 42; i += 1) {
    const px = hash2d(i, 1, 909) * w * 0.72 + w * 0.14;
    const py = hash2d(i, 2, 909) * h;
    const pw = 18 + hash2d(i, 3, 909) * 56;
    const ph = 40 + hash2d(i, 4, 909) * 140;
    ctx.fillStyle = hash2d(i, 5, 909) > 0.5 ? 'rgba(12, 14, 18, 0.14)' : 'rgba(92, 98, 108, 0.08)';
    ctx.fillRect(px, py, pw, ph);
  }

  // Distinct braking lockup twin rubber streaks
  for (let i = 0; i < 9; i += 1) {
    const sy = hash2d(i, 7, 404) * h * 0.75;
    const sx = w * (0.25 + hash2d(i, 8, 404) * 0.45);
    const len = 48 + hash2d(i, 9, 404) * 90;
    ctx.fillStyle = 'rgba(8, 10, 14, 0.28)';
    ctx.fillRect(sx, sy, 4, len);
    ctx.fillRect(sx + 18, sy + 6, 4, len * 0.9);
  }

  // Fine aggregate micro-specks
  for (let i = 0; i < 900; i += 1) {
    const gx = hash2d(i, 11, 55) * w;
    const gy = hash2d(i, 12, 55) * h;
    ctx.fillStyle = hash2d(i, 13, 55) > 0.5 ? 'rgba(200, 206, 214, 0.05)' : 'rgba(0, 0, 0, 0.12)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Crisp solid FIA track boundary white lines (left & right edges)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
  ctx.fillRect(10, 0, 14, h);
  ctx.fillRect(w - 24, 0, 14, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 95);
  tex.anisotropy = 8;
  return tex;
}

/**
 * FIA emerald-green painted outer tarmac runoff texture with diagonal chevron accent bands.
 */
export function createGreenRunoffTexture(size = 256) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0d7c4a';
  ctx.fillRect(0, 0, size, size);

  // Subtle asphalt grain under green paint + rubber scuffs
  for (let i = 0; i < 1100; i += 1) {
    const x = hash2d(i, 1, 612) * size;
    const y = hash2d(i, 2, 612) * size;
    ctx.fillStyle = hash2d(i, 3, 612) > 0.5 ? 'rgba(6, 48, 28, 0.25)' : 'rgba(40, 168, 108, 0.18)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Painted white border line along outer edge of green runoff apron
  ctx.fillStyle = 'rgba(235, 240, 245, 0.72)';
  ctx.fillRect(size - 10, 0, 6, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Raked Mediterranean sand & rounded pea-gravel trap texture.
 */
export function createGravelTexture(size = 256) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#9c8669';
  ctx.fillRect(0, 0, size, size);

  // Concentric tractor rake ridges
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = 'rgba(58, 44, 30, 0.14)';
    ctx.fillRect(x, 0, 3, size);
    ctx.fillStyle = 'rgba(220, 200, 175, 0.10)';
    ctx.fillRect(x + 3, 0, 2, size);
  }

  // Individual gravel stones
  for (let i = 0; i < 2400; i += 1) {
    const gx = hash2d(i, 1, 808) * size;
    const gy = hash2d(i, 2, 808) * size;
    const sz = 1.2 + hash2d(i, 3, 808) * 2.2;
    const v = hash2d(i, 4, 808);
    ctx.fillStyle = v > 0.65 ? '#baa588' : v > 0.3 ? '#877258' : '#685641';
    ctx.fillRect(gx, gy, sz, sz);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Alpha-tested galvanized steel spectator catch fence mesh texture.
 */
export function createCatchFenceTexture(size = 128) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  // Vertical & diagonal steel wire weave
  ctx.strokeStyle = 'rgba(195, 208, 224, 0.85)';
  ctx.lineWidth = 2;
  const step = 16;
  for (let x = -size; x < size * 2; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + size * 0.5, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + size * 0.5, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Horizontal tension steel cables
  ctx.fillStyle = 'rgba(148, 163, 184, 0.92)';
  ctx.fillRect(0, 4, size, 4);
  ctx.fillRect(0, size * 0.5 - 2, size, 4);
  ctx.fillRect(0, size - 6, size, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Stadium jumbo LED timing & leaderboard screen texture.
 */
export function createTimingBoardTexture(width = 512, height = 256) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 0, width, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px Arial Black, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX GRAND PRIX  ·  LIVE TIMING', 18, 21);

  const rows = [
    ['1', 'GT3  BMW', '1:28.412', '#38bdf8'],
    ['2', 'SCU  FER', '+0.248', '#ef4444'],
    ['3', 'SQD  LAM', '+0.615', '#22c55e'],
    ['4', 'AMG  MER', '+1.102', '#94a3b8'],
    ['5', 'END  BEN', '+1.840', '#f8fafc'],
    ['6', 'MUL  FRD', '+2.390', '#3b82f6'],
  ];

  ctx.font = '700 20px monospace';
  rows.forEach(([pos, name, gap, col], idx) => {
    const y = 68 + idx * 30;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.fillRect(14, y - 12, width - 28, 24);
    ctx.fillStyle = col;
    ctx.fillRect(14, y - 12, 6, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${pos}   ${name}`, 30, y);
    ctx.fillStyle = idx === 0 ? '#fde047' : '#38bdf8';
    ctx.fillText(gap, width - 132, y);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Fine metallic flake normal map for sports-car clearcoat paint reflections.
 */
export function createCarPaintFlakeNormalMap(size = 128) {
  if (typeof document === 'undefined') return null;
  const heightBuf = new Float32Array(size * size);
  for (let i = 0; i < size * size; i += 1) {
    heightBuf[i] = hash2d(i % size, Math.floor(i / size), 991);
  }
  return heightBufferToNormalTexture(heightBuf, size, 0.32, 8, 8);
}

/**
 * Natural leaf-cluster texture for instanced organic tree canopies (zero solid icosahedrons).
 */
export function createFoliageTexture(size = 256, tintHex = '#2f5e24') {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  for (let i = 0; i < 240; i += 1) {
    const r = Math.sqrt(hash2d(i, 1, 71)) * size * 0.44;
    const ang = hash2d(i, 2, 71) * Math.PI * 2;
    const lx = cx + Math.cos(ang) * r;
    const ly = cy + Math.sin(ang) * r;
    const leafR = 8 + hash2d(i, 3, 71) * 14;
    const shade = 0.72 + hash2d(i, 4, 71) * 0.55;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    ctx.fillStyle = tintHex;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.ellipse(0, 0, leafR, leafR * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    if (shade > 1.0) {
      ctx.fillStyle = 'rgba(170, 215, 110, 0.28)';
      ctx.beginPath();
      ctx.ellipse(leafR * 0.15, -leafR * 0.1, leafR * 0.55, leafR * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Corner braking-distance sign board (50m / 100m / 150m).
 */
export function createDistanceBoardTexture(metersText) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 58px Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(metersText), 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Original fictional trackside sponsor banner texture generator.
 */
export function createSponsorBannerTexture(brandName, subtitle, bgHex, accentHex) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 22, 128);
  ctx.fillRect(490, 0, 22, 128);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brandName, 256, 54);

  ctx.fillStyle = accentHex;
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillText(subtitle, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
