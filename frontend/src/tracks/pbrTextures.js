import * as THREE from 'three';

/**
 * Loads Poly Haven CC0 1K PBR texture sets (asphalt, grass, hillside rock-grass, concrete barrier)
 * plus generates FIA kerbs, braking markers, metal flake clearcoat normal map,
 * foliage cards, and original motorsport sponsor textures.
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
    safeLoad('./textures/pbr/asphalt_track_diff_1k.jpg', { isColor: true, repeatX: 2.2, repeatY: 135 }),
    safeLoad('./textures/pbr/asphalt_track_nor_gl_1k.jpg', { isColor: false, repeatX: 2.2, repeatY: 135 }),
    safeLoad('./textures/pbr/asphalt_track_rough_1k.jpg', { isColor: false, repeatX: 2.2, repeatY: 135 }),
    safeLoad('./textures/pbr/sparse_grass_diff_1k.jpg', { isColor: true, repeatX: 48, repeatY: 48 }),
    safeLoad('./textures/pbr/sparse_grass_nor_gl_1k.jpg', { isColor: false, repeatX: 48, repeatY: 48 }),
    safeLoad('./textures/pbr/sparse_grass_rough_1k.jpg', { isColor: false, repeatX: 48, repeatY: 48 }),
    safeLoad('./textures/pbr/aerial_grass_rock_diff_1k.jpg', { isColor: true, repeatX: 28, repeatY: 28 }),
    safeLoad('./textures/pbr/aerial_grass_rock_nor_gl_1k.jpg', { isColor: false, repeatX: 28, repeatY: 28 }),
    safeLoad('./textures/pbr/concrete_barrier_diff_1k.jpg', { isColor: true, repeatX: 4, repeatY: 1 }),
    safeLoad('./textures/pbr/concrete_barrier_nor_gl_1k.jpg', { isColor: false, repeatX: 4, repeatY: 1 }),
  ]);

  return {
    asphalt: { map: asphaltDiff, normalMap: asphaltNorm, roughnessMap: asphaltRough },
    grass: { map: grassDiff, normalMap: grassNorm, roughnessMap: grassRough },
    hillside: { map: rockGrassDiff, normalMap: rockGrassNorm },
    concrete: { map: concreteDiff, normalMap: concreteNorm },
  };
}

/**
 * Red/white FIA apex kerb texture.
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
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 64, 128, 64);

  // Subtle tire rubber scuffs across apex kerb
  ctx.fillStyle = 'rgba(15, 20, 26, 0.24)';
  ctx.fillRect(46, 0, 22, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Painted white track boundary lines & braking-zone skidmarks overlay strip.
 */
export function createRoadMarkingsTexture(size = 512) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  // Dark rubbered-in dual wheel tracks along left/right halves of racing groove
  const gL = ctx.createLinearGradient(size * 0.22, 0, size * 0.42, 0);
  gL.addColorStop(0, 'rgba(12, 14, 18, 0)');
  gL.addColorStop(0.5, 'rgba(10, 12, 16, 0.34)');
  gL.addColorStop(1, 'rgba(12, 14, 18, 0)');
  ctx.fillStyle = gL;
  ctx.fillRect(size * 0.22, 0, size * 0.2, size);

  const gR = ctx.createLinearGradient(size * 0.58, 0, size * 0.78, 0);
  gR.addColorStop(0, 'rgba(12, 14, 18, 0)');
  gR.addColorStop(0.5, 'rgba(10, 12, 16, 0.34)');
  gR.addColorStop(1, 'rgba(12, 14, 18, 0)');
  ctx.fillStyle = gR;
  ctx.fillRect(size * 0.58, 0, size * 0.2, size);

  // Crisp FIA track boundary white lines (left & right edges)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.fillRect(10, 0, 12, size);
  ctx.fillRect(size - 22, 0, 12, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 70);
  tex.anisotropy = 8;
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
