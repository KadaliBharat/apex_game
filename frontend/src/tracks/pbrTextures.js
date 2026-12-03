import * as THREE from 'three';

/**
 * Procedural PBR texture generators (Albedo, Normal, Roughness) plus
 * fictional motorsport sponsor billboards for Phase 1 circuit rendering.
 */

function hash2d(ix, iy, seed = 1337) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2d(x, y, seed = 1337) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2d(x, y, seed = 1337, octaves = 3) {
  let total = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    total += valueNoise2d(x * freq, y * freq, seed + o * 53) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return total / norm;
}

function heightBufferToNormalTexture(heightBuf, size, strength = 2.4, repeatX = 1, repeatY = 1) {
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

/**
 * Generates seamless racing tarmac Albedo + Normal + Roughness maps along U (road width) x V (track length).
 */
export function createAsphaltPBRMaps(size = 512) {
  if (typeof document === 'undefined') return { map: null, normalMap: null, roughnessMap: null };
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d');
  if (!ctx || !rctx) return { map: null, normalMap: null, roughnessMap: null };

  const img = ctx.createImageData(size, size);
  const rimg = rctx.createImageData(size, size);
  const data = img.data;
  const rdata = rimg.data;
  const heightBuf = new Float32Array(size * size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const pIdx = idx * 4;
      const u = x / size;
      const laneDist = Math.abs(u - 0.5) * 2;
      const racingGroove = Math.exp(-Math.pow((laneDist - 0.36) * 4.5, 2));

      const grit = hash2d(x, y, 503);
      const stone = fbm2d(x * 0.25, y * 0.25, 701, 2);
      const patch = fbm2d(x * 0.04, y * 0.03, 811, 2);
      heightBuf[idx] = stone * 0.58 + grit * 0.42 - racingGroove * 0.1;

      const shade = 44 + grit * 14 + (stone - 0.5) * 16 + (patch - 0.5) * 10 - racingGroove * 11;
      data[pIdx] = Math.max(18, Math.min(255, Math.round(shade * 0.98)));
      data[pIdx + 1] = Math.max(18, Math.min(255, Math.round(shade * 1.01)));
      data[pIdx + 2] = Math.max(20, Math.min(255, Math.round(shade * 1.06)));
      data[pIdx + 3] = 255;

      const rough = Math.round((0.86 - racingGroove * 0.24 - (patch - 0.5) * 0.1) * 255);
      rdata[pIdx] = rough;
      rdata[pIdx + 1] = rough;
      rdata[pIdx + 2] = rough;
      rdata[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  // Crisp track edge boundary lines & dashed center racing divider
  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.fillRect(16, 0, 12, size);
  ctx.fillRect(size - 28, 0, 12, size);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
  for (let d = 24; d < size; d += 128) {
    ctx.fillRect(size * 0.5 - 4, d, 8, 64);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightBufferToNormalTexture(heightBuf, size, 2.2, 1, 1);
  if (normalMap) {
    normalMap.wrapS = THREE.ClampToEdgeWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
  }

  return { map, normalMap, roughnessMap };
}

/**
 * Generates natural turf grass texture + blade height normal map.
 */
export function createTurfPBRMaps(size = 512) {
  if (typeof document === 'undefined') return { map: null, normalMap: null };
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { map: null, normalMap: null };

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const heightBuf = new Float32Array(size * size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const pIdx = idx * 4;
      const blade = fbm2d(x * 0.22, y * 0.14, 17, 3);
      const soil = fbm2d(x * 0.03, y * 0.03, 99, 2);
      const fine = hash2d(x, y, 409);
      heightBuf[idx] = blade * 0.72 + fine * 0.28;

      const dryMask = Math.max(0, (soil - 0.6) * 1.9);
      const r = 46 + blade * 22 + dryMask * 28 + fine * 5;
      const g = 78 + blade * 30 + fine * 7;
      const b = 34 + blade * 15 + dryMask * 9 + fine * 5;
      data[pIdx] = Math.min(255, Math.round(r));
      data[pIdx + 1] = Math.min(255, Math.round(g));
      data[pIdx + 2] = Math.min(255, Math.round(b));
      data[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 36);
  map.anisotropy = 4;

  const normalMap = heightBufferToNormalTexture(heightBuf, size, 1.8, 36, 36);
  return { map, normalMap };
}

/**
 * Red/white FIA apex kerb striped texture.
 */
export function createKerbTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#c81e1e';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 64, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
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
  return heightBufferToNormalTexture(heightBuf, size, 0.35, 8, 8);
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
