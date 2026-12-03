import * as THREE from 'three';
import {
  createDistanceBoardTexture,
  createFoliageTexture,
  createKerbTexture,
  createRoadMarkingsTexture,
  createSponsorBannerTexture,
} from './pbrTextures.js';

const ROAD_HALF_WIDTH = 7.4;
const BARRIER_HALF_WIDTH = 11.2;
const SAMPLES_COUNT = 360;

// Default Grand Prix circuit spline control points (shared Pit/Grid straight at Y=0)
const CIRCUIT_CONTROL_POINTS = [
  new THREE.Vector3(-42, 0.0, 108),  // Pit straight entry (flat Y=0)
  new THREE.Vector3(38, 0.0, 108),   // Start/Finish & Grid straight (flat Y=0)
  new THREE.Vector3(106, 0.2, 104),  // Braking zone Turn 1
  new THREE.Vector3(144, 1.4, 70),   // Turn 1 uphill outer sweep
  new THREE.Vector3(132, 2.8, 12),   // Climbing esses left
  new THREE.Vector3(78, 3.6, -12),   // Crest apex
  new THREE.Vector3(114, 3.2, -62),  // Back ridge sweep
  new THREE.Vector3(132, 1.8, -112), // Turn 6 braking crest
  new THREE.Vector3(72, 0.6, -138),  // Hairpin exit descent
  new THREE.Vector3(-18, 1.1, -98),  // Fast back straight chicane approach
  new THREE.Vector3(-82, 2.2, -132), // West amphitheater bowl entry
  new THREE.Vector3(-144, 1.5, -86), // West parabolic loop
  new THREE.Vector3(-124, 0.4, -12), // Inner valley bend
  new THREE.Vector3(-136, 0.2, 68),  // Final hairpin entry
  new THREE.Vector3(-96, 0.0, 102),  // Final corner onto pit straight
];

export const TRACK_PRESETS = [
  {
    id: 'gp-circuit',
    name: 'Apex GP Circuit',
    shortName: 'GP CIRCUIT',
    subtitle: 'Grand Prix Ridge',
    controlPoints: CIRCUIT_CONTROL_POINTS,
    hillAmplitude: 1.0,
    treeCount: 260,
    grassPalette: [0x6ba652, 0x568d41, 0x768572],
    asphaltTint: 0x565c66,
    tunnels: [],
  },
  {
    id: 'mountain-forest',
    name: 'Sierra Alpine Pass',
    shortName: 'ALPINE PASS',
    subtitle: 'Mountain Forest & Tunnel',
    controlPoints: [
      new THREE.Vector3(-42, 0.0, 108),
      new THREE.Vector3(38, 0.0, 108),
      new THREE.Vector3(112, 0.6, 102),
      new THREE.Vector3(156, 3.2, 58),
      new THREE.Vector3(110, 6.2, 12),
      new THREE.Vector3(152, 7.6, -48),
      new THREE.Vector3(116, 6.4, -122),
      new THREE.Vector3(36, 3.8, -152),
      new THREE.Vector3(-34, 4.6, -104),
      new THREE.Vector3(-98, 5.8, -144),
      new THREE.Vector3(-156, 3.8, -76),
      new THREE.Vector3(-118, 1.6, -8),
      new THREE.Vector3(-148, 0.8, 62),
      new THREE.Vector3(-96, 0.0, 102),
    ],
    hillAmplitude: 1.45,
    treeCount: 380,
    grassPalette: [0x4f8e40, 0x3b7131, 0x67756a],
    asphaltTint: 0x4f5560,
    tunnels: [[0.48, 0.64]],
  },
  {
    id: 'tunnel-expressway',
    name: 'Cobalt Tunnel Loop',
    shortName: 'TUNNELS',
    subtitle: 'Illuminated Tunnel Circuit',
    controlPoints: [
      new THREE.Vector3(-42, 0.0, 108),
      new THREE.Vector3(38, 0.0, 108),
      new THREE.Vector3(118, 0.2, 104),
      new THREE.Vector3(158, 0.8, 46),
      new THREE.Vector3(144, 1.4, -44),
      new THREE.Vector3(112, 1.8, -118),
      new THREE.Vector3(34, 1.6, -142),
      new THREE.Vector3(-48, 1.4, -138),
      new THREE.Vector3(-126, 1.2, -106),
      new THREE.Vector3(-152, 0.8, -32),
      new THREE.Vector3(-142, 0.4, 58),
      new THREE.Vector3(-96, 0.0, 102),
    ],
    hillAmplitude: 1.25,
    treeCount: 240,
    grassPalette: [0x588a4f, 0x487246, 0x6f7c82],
    asphaltTint: 0x4b515c,
    tunnels: [
      [0.24, 0.42],
      [0.64, 0.82],
    ],
  },
  {
    id: 'scenic-canyon',
    name: 'Redrock Canyon Run',
    shortName: 'CANYON',
    subtitle: 'Sunlit Scenic Gorge',
    controlPoints: [
      new THREE.Vector3(-42, 0.0, 108),
      new THREE.Vector3(38, 0.0, 108),
      new THREE.Vector3(108, 0.0, 96),
      new THREE.Vector3(148, 1.0, 40),
      new THREE.Vector3(96, 2.4, -6),
      new THREE.Vector3(138, 3.0, -78),
      new THREE.Vector3(82, 1.4, -146),
      new THREE.Vector3(-12, 0.6, -124),
      new THREE.Vector3(-76, 1.8, -152),
      new THREE.Vector3(-144, 2.2, -88),
      new THREE.Vector3(-98, 1.2, -24),
      new THREE.Vector3(-138, 0.4, 52),
      new THREE.Vector3(-96, 0.0, 102),
    ],
    hillAmplitude: 1.35,
    treeCount: 180,
    grassPalette: [0x7e8a4c, 0x936e47, 0xa86445],
    asphaltTint: 0x5c5b61,
    tunnels: [[0.52, 0.61]],
  },
];

export function getTrackPreset(trackId) {
  return TRACK_PRESETS.find((t) => t.id === trackId) || TRACK_PRESETS[0];
}

function seededRand(i, salt = 17) {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function buildTrackRibbon(samples, halfWidth, yOffset = 0) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= samples.length; i += 1) {
    const s = samples[i % samples.length];
    const p = s.point;
    const r = s.right;
    const vCoord = i / samples.length;

    positions.push(
      p.x - r.x * halfWidth,
      p.y + yOffset,
      p.z - r.z * halfWidth,
      p.x + r.x * halfWidth,
      p.y + yOffset,
      p.z + r.z * halfWidth
    );
    uvs.push(0, vCoord, 1, vCoord);
  }

  for (let i = 0; i < samples.length; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function sampleTerrainHillHeight(x, z, minTrackDist, trackY, hillAmplitude = 1.0) {
  if (minTrackDist <= 15.5) {
    return trackY - 0.05;
  }
  const blend = Math.min(1, (minTrackDist - 15.5) / 42);
  const smooth = blend * blend * (3 - 2 * blend);

  // Rolling alpine/parkland multi-frequency hills rising gracefully toward horizon perimeter
  const edgeDist = Math.max(0, Math.hypot(x * 0.92, z * 1.05) - 165);
  const rimLift = Math.min(34, edgeDist * 0.145);
  const ridgeA = Math.sin(x * 0.017 + 0.5) * Math.cos(z * 0.015 - 0.3) * 8.5;
  const ridgeB = Math.sin((x + z) * 0.029) * 3.8 + Math.cos((x - z) * 0.021) * 3.2;
  const rawHill = Math.max(0.0, (rimLift + ridgeA + ridgeB + 2.0) * hillAmplitude);

  return trackY - 0.05 + smooth * rawHill;
}

/**
 * Computes undulating terrain BufferGeometry (no DOM dependencies so physics tests can share exact collider).
 */
function buildTerrainGeometry(samples, preset) {
  const size = 860;
  const segs = 96;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const [lowHex, midHex, rockHex] = preset?.grassPalette || [0x6ba652, 0x568d41, 0x768572];
  const hillAmp = preset?.hillAmplitude ?? 1.0;
  const grassLow = new THREE.Color(lowHex);
  const grassMid = new THREE.Color(midHex);
  const grassRock = new THREE.Color(rockHex);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);

    let bestDistSq = Infinity;
    let bestY = 0;
    for (let k = 0; k < samples.length; k += 4) {
      const sp = samples[k].point;
      const dx = x - sp.x;
      const dz = z - sp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestY = sp.y;
      }
    }
    const minDist = Math.sqrt(bestDistSq);

    const inPitComplex = x > -58 && x < 75 && z > 106 && z < 152;
    const h = inPitComplex ? -0.04 : sampleTerrainHillHeight(x, z, minDist, bestY, hillAmp);
    pos.setY(i, h);

    const slopeTint = Math.min(1, Math.max(0, (h - 4) / 22));
    const vergeDry = Math.min(1, Math.max(0, 1 - (minDist - 8) / 20)) * 0.35;
    tmpColor.copy(grassMid).lerp(grassLow, vergeDry).lerp(grassRock, slopeTint);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildTerrainMesh(terrainGeo, pbr) {
  const mat = new THREE.MeshStandardMaterial({
    map: pbr?.grass?.map || null,
    normalMap: pbr?.grass?.normalMap || null,
    roughnessMap: pbr?.grass?.roughnessMap || null,
    normalScale: new THREE.Vector2(1.1, 1.1),
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(terrainGeo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildPitAndGrandstands(group, pbr, sponsorTextures) {
  // Paved paddock apron south of main straight (Y=0 flat zone)
  const apronGeo = new THREE.PlaneGeometry(116, 36);
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = new THREE.MeshStandardMaterial({
    map: pbr?.asphalt?.map || null,
    color: 0x626a75,
    roughness: 0.86,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(6, 0.025, 130);
  apron.receiveShadow = true;
  group.add(apron);

  // Poly Haven textured Concrete Pit Wall separating track from pit lane
  const pitWallMat = new THREE.MeshStandardMaterial({
    map: pbr?.concrete?.map || null,
    normalMap: pbr?.concrete?.normalMap || null,
    color: 0xd1d5db,
    roughness: 0.72,
  });
  const pitWall = new THREE.Mesh(new THREE.BoxGeometry(108, 1.12, 0.75), pitWallMat);
  pitWall.position.set(6, 0.56, 118.4);
  pitWall.castShadow = true;
  pitWall.receiveShadow = true;
  group.add(pitWall);

  // Team Pit Garages (6 individual motorsport bays with numbered fascias & open shutters)
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.52, metalness: 0.5 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 });
  const bayDark = new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.85 });
  const redAccent = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });

  const garageShell = new THREE.Mesh(new THREE.BoxGeometry(92, 6.2, 13), darkMetal);
  garageShell.position.set(6, 3.1, 141);
  garageShell.castShadow = true;
  garageShell.receiveShadow = true;
  group.add(garageShell);

  const roofOverhang = new THREE.Mesh(new THREE.BoxGeometry(96, 0.65, 16), fasciaMat);
  roofOverhang.position.set(6, 6.3, 139.2);
  roofOverhang.castShadow = true;
  group.add(roofOverhang);

  const redTrim = new THREE.Mesh(new THREE.BoxGeometry(96, 0.35, 0.3), redAccent);
  redTrim.position.set(6, 6.42, 131.2);
  group.add(redTrim);

  for (let b = 0; b < 6; b += 1) {
    const bx = -32 + b * 15;
    const door = new THREE.Mesh(new THREE.BoxGeometry(10.8, 4.1, 0.4), bayDark);
    door.position.set(bx, 2.05, 134.4);
    group.add(door);
  }

  // VIP Race Control Tower beside Pit Entry
  const towerGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0f2537,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
  });
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(11, 15, 9), darkMetal);
  towerBase.position.set(-48, 7.5, 138);
  towerBase.castShadow = true;
  group.add(towerBase);

  const towerDeck = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 11), towerGlass);
  towerDeck.position.set(-48, 16.5, 137);
  group.add(towerDeck);

  // Two large Multi-Tiered Grandstands with instanced stadium seating & steel roof canopies
  buildDetailedGrandstand(group, 6, 86.5, Math.PI, 72);
  buildDetailedGrandstand(group, 152, 22, -Math.PI * 0.42, 54);

  // Trackside sponsor boards around pit straight & main braking zones
  const boardGeo = new THREE.BoxGeometry(14, 2.8, 0.38);
  const placements = [
    [-22, 0, 96.5, 0],
    [34, 0, 96.5, 0],
    [138, 1.5, 42, Math.PI * 0.54],
    [-112, 0.8, -110, Math.PI * 0.74],
    [94, 0.9, -124, Math.PI * 0.2],
  ];
  placements.forEach(([x, y, z, rotY], idx) => {
    const tex = sponsorTextures[idx % sponsorTextures.length];
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48 });
    const mesh = new THREE.Mesh(boardGeo, mat);
    mesh.position.set(x, y + 2.2, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    group.add(mesh);
  });
}

function buildDetailedGrandstand(parent, x, z, rotY, width) {
  const stand = new THREE.Group();
  stand.position.set(x, 0, z);
  stand.rotation.y = rotY;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.45 });

  // Riser concrete deck & side stair walls
  for (let t = 0; t < 5; t += 1) {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(width, 1.45, 2.8), concreteMat);
    riser.position.set(0, 0.72 + t * 1.4, -t * 2.5);
    riser.castShadow = true;
    riser.receiveShadow = true;
    stand.add(riser);
  }

  // Instanced stadium seats + spectator color accents across all 5 tiers
  const cols = Math.floor(width / 1.1);
  const seatCount = cols * 5;
  const seatGeo = new THREE.BoxGeometry(0.68, 0.62, 0.62);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const seatInst = new THREE.InstancedMesh(seatGeo, seatMat, seatCount);
  seatInst.castShadow = true;

  const palette = [
    new THREE.Color(0xc81e1e),
    new THREE.Color(0x1d4ed8),
    new THREE.Color(0xe2e8f0),
    new THREE.Color(0xd97706),
    new THREE.Color(0x475569),
  ];
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (let t = 0; t < 5; t += 1) {
    for (let c = 0; c < cols; c += 1) {
      const sx = -width * 0.46 + (c / Math.max(1, cols - 1)) * width * 0.92;
      dummy.position.set(sx, 1.68 + t * 1.4, -t * 2.5 - 0.1);
      dummy.updateMatrix();
      seatInst.setMatrixAt(sIdx, dummy.matrix);
      const col = palette[(c * 7 + t * 3) % palette.length];
      seatInst.setColorAt(sIdx, col);
      sIdx += 1;
    }
  }
  seatInst.instanceMatrix.needsUpdate = true;
  if (seatInst.instanceColor) seatInst.instanceColor.needsUpdate = true;
  stand.add(seatInst);

  // Cantilevered steel truss columns & pitched canopy
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 3, 0.55, 14.5), roofMat);
  roof.position.set(0, 10.6, -5.2);
  roof.rotation.x = 0.08;
  roof.castShadow = true;
  stand.add(roof);

  for (const px of [-width * 0.46, -width * 0.16, width * 0.16, width * 0.46]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 10.6, 0.65), steelMat);
    col.position.set(px, 5.3, -11.4);
    col.castShadow = true;
    stand.add(col);
  }
  parent.add(stand);
}

/**
 * Instanced multi-species organic trees (Alpine Pine + Broadleaf Oak clusters) with ZERO lollipop spheres.
 */
function buildInstancedTrees(group, samples, preset) {
  const validSpots = [];
  const totalNeeded = preset?.treeCount ?? 260;
  const hillAmp = preset?.hillAmplitude ?? 1.0;

  for (let i = 0; i < totalNeeded * 5 && validSpots.length < totalNeeded; i += 1) {
    const ang = seededRand(i, 11) * Math.PI * 2;
    const rad = 42 + seededRand(i, 23) * 320;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;

    // Exclude infield pit complex & grandstands
    if (tx > -68 && tx < 84 && tz > 74 && tz < 158) continue;

    let minDistSq = Infinity;
    let nearestY = 0;
    for (let k = 0; k < samples.length; k += 3) {
      const sp = samples[k].point;
      const dx = tx - sp.x;
      const dz = tz - sp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minDistSq) {
        minDistSq = d2;
        nearestY = sp.y;
      }
    }
    const minDist = Math.sqrt(minDistSq);
    if (minDist < 22.0) continue;

    const ty = sampleTerrainHillHeight(tx, tz, minDist, nearestY, hillAmp);
    const scale = 0.8 + seededRand(i, 41) * 0.75;
    const isPine = seededRand(i, 53) > 0.48;
    validSpots.push({ x: tx, y: ty, z: tz, scale, isPine, rot: seededRand(i, 67) * Math.PI * 2 });
  }

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x423022, roughness: 0.94 });
  const pineTex = createFoliageTexture(256, '#234a22');
  const oakTex = createFoliageTexture(256, '#396228');

  const pineFoliageMat = new THREE.MeshStandardMaterial({
    map: pineTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });
  const oakFoliageMat = new THREE.MeshStandardMaterial({
    map: oakTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.84,
  });

  const pines = validSpots.filter((t) => t.isPine);
  const oaks = validSpots.filter((t) => !t.isPine);
  const dummy = new THREE.Object3D();

  if (pines.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 6.2, 7);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, pines.length);
    trunkInst.castShadow = true;

    // 4 stacked bough discs per pine tree via crossed textured foliage planes
    const boughCardGeo = new THREE.PlaneGeometry(5.6, 4.2);
    const boughsPerTree = 6;
    const boughInst = new THREE.InstancedMesh(boughCardGeo, pineFoliageMat, pines.length * boughsPerTree);
    boughInst.castShadow = true;

    pines.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 3.1 * p.scale, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      for (let b = 0; b < boughsPerTree; b += 1) {
        const tier = Math.floor(b / 2); // 0, 1, 2
        const yOff = (3.4 + tier * 2.2) * p.scale;
        const wScale = (1.15 - tier * 0.28) * p.scale;
        dummy.position.set(p.x, p.y + yOff, p.z);
        dummy.rotation.set(0.18, p.rot + (b % 2) * (Math.PI * 0.5) + tier * 0.5, 0);
        dummy.scale.set(wScale, wScale, wScale);
        dummy.updateMatrix();
        boughInst.setMatrixAt(idx * boughsPerTree + b, dummy.matrix);
      }
    });
    group.add(trunkInst, boughInst);
  }

  if (oaks.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.52, 4.4, 7);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, oaks.length);
    trunkInst.castShadow = true;

    const crownCardGeo = new THREE.PlaneGeometry(5.2, 4.4);
    const cardsPerOak = 6;
    const crownInst = new THREE.InstancedMesh(crownCardGeo, oakFoliageMat, oaks.length * cardsPerOak);
    crownInst.castShadow = true;

    const offsets = [
      [0, 5.4, 0],
      [1.1, 4.7, 0.7],
      [-1.0, 4.8, -0.8],
      [0.6, 5.8, -0.9],
      [-0.7, 5.2, 1.0],
      [0, 6.2, 0.1],
    ];

    oaks.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 2.2 * p.scale, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      for (let c = 0; c < cardsPerOak; c += 1) {
        const [ox, oy, oz] = offsets[c];
        dummy.position.set(p.x + ox * p.scale, p.y + oy * p.scale, p.z + oz * p.scale);
        dummy.rotation.set((c % 3 - 1) * 0.35, p.rot + c * 1.04, (c % 2) * 0.28);
        dummy.scale.setScalar(p.scale * (0.85 + (c % 3) * 0.12));
        dummy.updateMatrix();
        crownInst.setMatrixAt(idx * cardsPerOak + c, dummy.matrix);
      }
    });
    group.add(trunkInst, crownInst);
  }
}

/**
 * Builds vaulted concrete highway tunnel bores, stone portal headers, ceiling LED strips, and point lighting.
 */
function buildTunnels(group, samples, tunnelSegments, pbr) {
  if (!tunnelSegments?.length) return;

  const innerConcreteMat = new THREE.MeshStandardMaterial({
    map: pbr?.concrete?.map || null,
    normalMap: pbr?.concrete?.normalMap || null,
    color: 0x3b4252,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const portalMat = new THREE.MeshStandardMaterial({
    map: pbr?.concrete?.map || null,
    color: 0x64748b,
    roughness: 0.78,
  });
  const lampStripMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffd584,
    emissiveIntensity: 3.4,
    roughness: 0.25,
  });

  const archHalfW = BARRIER_HALF_WIDTH + 0.35;
  const archHeight = 7.4;
  const archSegs = 12;

  for (const seg of tunnelSegments) {
    const startIdx = seg.startIdx;
    const endIdx = seg.endIdx;
    const count = endIdx - startIdx + 1;
    if (count < 4) continue;

    const positions = [];
    const uvs = [];
    const indices = [];

    for (let k = 0; k < count; k += 1) {
      const s = samples[startIdx + k];
      const vCoord = k * 0.25;
      for (let a = 0; a <= archSegs; a += 1) {
        const frac = a / archSegs;
        const theta = Math.PI * (1 - frac);
        const lateral = Math.cos(theta) * archHalfW;
        const height = Math.max(-0.2, Math.sin(theta) * archHeight);
        positions.push(
          s.point.x + s.right.x * lateral,
          s.point.y + height,
          s.point.z + s.right.z * lateral
        );
        uvs.push(frac * 3, vCoord);
      }
    }

    const ringCols = archSegs + 1;
    for (let k = 0; k < count - 1; k += 1) {
      for (let a = 0; a < archSegs; a += 1) {
        const i0 = k * ringCols + a;
        const i1 = i0 + 1;
        const i2 = i0 + ringCols;
        const i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }

    const tunnelGeo = new THREE.BufferGeometry();
    tunnelGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tunnelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    tunnelGeo.setIndex(indices);
    tunnelGeo.computeVertexNormals();

    const shellMesh = new THREE.Mesh(tunnelGeo, innerConcreteMat);
    shellMesh.castShadow = true;
    shellMesh.receiveShadow = true;
    group.add(shellMesh);

    // Portal structural arches at entrance & exit
    for (const portalIdx of [startIdx, endIdx]) {
      const ps = samples[portalIdx];
      const yaw = Math.atan2(ps.flatTangent.x, ps.flatTangent.z);
      const portal = new THREE.Mesh(
        new THREE.BoxGeometry(archHalfW * 2.15, 2.2, 2.6),
        portalMat
      );
      portal.position.set(ps.point.x, ps.point.y + archHeight + 0.5, ps.point.z);
      portal.rotation.y = yaw;
      portal.castShadow = true;
      group.add(portal);
    }

    // Overhead luminaire ceiling fixtures inside bore
    const lampIndices = [];
    for (let k = startIdx + 2; k <= endIdx - 2; k += 4) lampIndices.push(k);
    if (lampIndices.length > 0) {
      const stripGeo = new THREE.BoxGeometry(0.45, 0.14, 2.8);
      const stripInst = new THREE.InstancedMesh(stripGeo, lampStripMat, lampIndices.length);
      const d = new THREE.Object3D();
      lampIndices.forEach((si, idx) => {
        const s = samples[si];
        d.position.set(s.point.x, s.point.y + archHeight - 0.35, s.point.z);
        d.rotation.set(0, Math.atan2(s.flatTangent.x, s.flatTangent.z), 0);
        d.updateMatrix();
        stripInst.setMatrixAt(idx, d.matrix);
      });
      group.add(stripInst);
    }

    // 3 non-shadow PointLights inside bore illuminating car clearcoat & asphalt
    for (const frac of [0.22, 0.5, 0.78]) {
      const lIdx = Math.round(startIdx + (endIdx - startIdx) * frac);
      const ls = samples[lIdx];
      const ptLight = new THREE.PointLight(0xffdfb0, 48, 48, 1.45);
      ptLight.position.set(ls.point.x, ls.point.y + archHeight - 1.2, ls.point.z);
      group.add(ptLight);
    }
  }
}

/**
 * Pure circuit spline, surface geometries, checkpoints & grid slots builder (headless-testable).
 */
export function buildCircuitCoreData(trackId = 'gp-circuit') {
  const preset = getTrackPreset(trackId);
  const curve = new THREE.CatmullRomCurve3(preset.controlPoints, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();
  const up = new THREE.Vector3(0, 1, 0);

  const rawPoints = [];
  for (let i = 0; i < SAMPLES_COUNT; i += 1) {
    rawPoints.push(curve.getPointAt(i / SAMPLES_COUNT));
  }

  const samples = [];
  let accumArc = 0;
  for (let i = 0; i < SAMPLES_COUNT; i += 1) {
    const prev = rawPoints[(i - 1 + SAMPLES_COUNT) % SAMPLES_COUNT];
    const curr = rawPoints[i];
    const next = rawPoints[(i + 1) % SAMPLES_COUNT];

    if (i > 0) {
      accumArc += curr.distanceTo(rawPoints[i - 1]);
    }
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const flatTangent = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const right = new THREE.Vector3().crossVectors(up, flatTangent).normalize();

    const segPrev = new THREE.Vector3().subVectors(curr, prev);
    const segNext = new THREE.Vector3().subVectors(next, curr);
    segPrev.y = 0;
    segNext.y = 0;
    segPrev.normalize();
    segNext.normalize();
    const angleDiff = Math.acos(Math.max(-1, Math.min(1, segPrev.dot(segNext))));
    const signCurv = Math.sign(segPrev.x * segNext.z - segPrev.z * segNext.x);
    const curvature = angleDiff / Math.max(0.5, curr.distanceTo(prev));

    samples.push({
      index: i,
      t: i / SAMPLES_COUNT,
      arcLength: accumArc,
      point: curr.clone(),
      tangent,
      flatTangent,
      right,
      curvature,
      signedCurvature: curvature * signCurv,
    });
  }

  const finishX = 40;
  const finishZ = 108;
  const finishSampleIdx = samples.reduce((best, s, idx) => {
    const d = Math.hypot(s.point.x - finishX, s.point.z - finishZ);
    const bestD = Math.hypot(samples[best].point.x - finishX, samples[best].point.z - finishZ);
    return d < bestD ? idx : best;
  }, 0);

  const checkpoints = [];
  const cpCount = 6;
  for (let k = 0; k < cpCount; k += 1) {
    const sIdx = (finishSampleIdx + Math.floor((k / cpCount) * samples.length)) % samples.length;
    const s = samples[sIdx];
    checkpoints.push({
      index: k,
      sampleIndex: sIdx,
      point: s.point.clone(),
      tangent: s.flatTangent.clone(),
      right: s.right.clone(),
      halfWidth: BARRIER_HALF_WIDTH + 1.5,
    });
  }

  const tunnelSegments = (preset.tunnels || []).map(([t0, t1]) => {
    const startIdx = Math.max(8, Math.floor(t0 * SAMPLES_COUNT));
    const endIdx = Math.min(SAMPLES_COUNT - 8, Math.floor(t1 * SAMPLES_COUNT));
    return { startIdx, endIdx };
  });

  function isPointInTunnel(x, z) {
    if (!tunnelSegments.length) return false;
    const r2 = (BARRIER_HALF_WIDTH + 0.8) ** 2;
    for (const seg of tunnelSegments) {
      for (let i = seg.startIdx; i <= seg.endIdx; i += 2) {
        const p = samples[i].point;
        const dx = x - p.x;
        const dz = z - p.z;
        if (dx * dx + dz * dz <= r2) return true;
      }
    }
    return false;
  }

  const gridSlots = [];
  for (let i = 0; i < 6; i += 1) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -1 : 1;
    const gx = 30 - row * 10.5 - (i % 2) * 3.8;
    const gz = finishZ + col * 2.65;
    gridSlots.push({ x: gx, y: 0.02, z: gz, yaw: Math.PI / 2 });
  }

  const terrainGeo = buildTerrainGeometry(samples, preset);
  const asphaltGeo = buildTrackRibbon(samples, ROAD_HALF_WIDTH, 0.01);
  // Keep shoulder verge nearly flush (+0.006 vs +0.01) so wheels transition smoothly over road edges
  const shoulderGeo = buildTrackRibbon(samples, BARRIER_HALF_WIDTH, 0.006);

  function getNearestSample(x, z, hintIndex = -1) {
    let bestIdx = 0;
    let bestD2 = Infinity;
    if (hintIndex >= 0) {
      for (let offset = -24; offset <= 24; offset += 1) {
        const idx = (hintIndex + offset + samples.length) % samples.length;
        const p = samples[idx].point;
        const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
      if (bestD2 < 24 * 24) {
        return { index: bestIdx, sample: samples[bestIdx], distSq: bestD2 };
      }
    }
    for (let i = 0; i < samples.length; i += 1) {
      const p = samples[i].point;
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    return { index: bestIdx, sample: samples[bestIdx], distSq: bestD2 };
  }

  function getGroundHeightAt(x, z, hintIndex = -1) {
    const nearest = getNearestSample(x, z, hintIndex);
    const minDist = Math.sqrt(nearest.distSq);
    if (x > -58 && x < 75 && z > 106 && z < 152) {
      return -0.04;
    }
    return sampleTerrainHillHeight(x, z, minDist, nearest.sample.point.y, preset.hillAmplitude);
  }

  return {
    trackId: preset.id,
    preset,
    curve,
    samples,
    totalLength,
    roadHalfWidth: ROAD_HALF_WIDTH,
    barrierHalfWidth: BARRIER_HALF_WIDTH,
    finishSampleIdx,
    checkpoints,
    tunnelSegments,
    isPointInTunnel,
    gridSlots,
    finishLine: { x: finishX, z: finishZ },
    terrainGeo,
    asphaltGeo,
    shoulderGeo,
    setStartLights() {},
    getNearestSample,
    getGroundHeightAt,
    getTrackSurfaceGeometryData() {
      return {
        roadPos: asphaltGeo.attributes.position.array,
        roadIdx: asphaltGeo.index.array,
        vergePos: shoulderGeo.attributes.position.array,
        vergeIdx: shoulderGeo.index.array,
        terrainPos: terrainGeo.attributes.position.array,
        terrainIdx: terrainGeo.index.array,
      };
    },
  };
}

/**
 * Generates the complete Grand Prix circuit, PBR terrain, tunnels, instanced barriers/kerbs/tyre walls,
 * 5-bulb Start/Finish timing gantry, pit complex, ordered checkpoint sectors, and AI spline data.
 */
export function createCircuit(scene, pbrTextures = null, trackId = 'gp-circuit') {
  const group = new THREE.Group();
  scene.add(group);

  const core = buildCircuitCoreData(trackId);
  const {
    preset,
    samples,
    terrainGeo,
    asphaltGeo,
    shoulderGeo,
    tunnelSegments,
    gridSlots,
    finishLine,
  } = core;
  const finishX = finishLine.x;
  const finishZ = finishLine.z;

  // 1. Undulating PBR Terrain
  group.add(buildTerrainMesh(terrainGeo, pbrTextures));

  // 2. Main PBR Racing Tarmac Ribbon + Markings Overlay Ribbon
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: pbrTextures?.asphalt?.map || null,
    normalMap: pbrTextures?.asphalt?.normalMap || null,
    roughnessMap: pbrTextures?.asphalt?.roughnessMap || null,
    color: pbrTextures?.asphalt?.map ? preset.asphaltTint : 0x242933,
    roughness: 0.65,
    metalness: 0.08,
    normalScale: new THREE.Vector2(1.4, 1.4),
  });
  const roadMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const markingsTex = createRoadMarkingsTexture();
  if (markingsTex) {
    const markingsGeo = buildTrackRibbon(samples, ROAD_HALF_WIDTH, 0.022);
    const markingsMat = new THREE.MeshStandardMaterial({
      map: markingsTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.72,
    });
    const markingsMesh = new THREE.Mesh(markingsGeo, markingsMat);
    markingsMesh.receiveShadow = true;
    group.add(markingsMesh);
  }

  // Asphalt shoulder verge + gravel run-off strips outside tarmac (reuses core.shoulderGeo)
  const shoulderMat = new THREE.MeshStandardMaterial({
    map: pbrTextures?.hillside?.map || null,
    color: 0x69645a,
    roughness: 0.95,
  });
  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  group.add(shoulderMesh);

  // 3. Instanced FIA Apex Kerbs, Armco Double Barriers, Posts, and Endurance Tyre Walls
  const kerbTex = createKerbTexture();
  const kerbMat = new THREE.MeshStandardMaterial({
    map: kerbTex,
    roughness: 0.65,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.36,
    metalness: 0.72,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.55,
    metalness: 0.5,
  });

  const kerbTransforms = [];
  const railTransforms = [];
  const postTransforms = [];
  const tyreTransforms = [];
  const tyreColors = [];
  const distanceBoards = [];

  const dummy = new THREE.Object3D();
  const segCount = samples.length;

  for (let i = 0; i < segCount; i += 1) {
    const s = samples[i];
    const sNext = samples[(i + 1) % segCount];
    const yaw = Math.atan2(sNext.point.x - s.point.x, sNext.point.z - s.point.z);
    const segLen = s.point.distanceTo(sNext.point) + 0.14;
    const mid = new THREE.Vector3().addVectors(s.point, sNext.point).multiplyScalar(0.5);

    // Apex kerbs along tight/medium corners
    if (s.curvature > 0.014) {
      const sideSign = s.signedCurvature > 0 ? -1 : 1;
      dummy.position.set(
        mid.x + s.right.x * sideSign * (ROAD_HALF_WIDTH + 0.58),
        mid.y + 0.045,
        mid.z + s.right.z * sideSign * (ROAD_HALF_WIDTH + 0.58)
      );
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1.25, 0.1, segLen);
      dummy.updateMatrix();
      kerbTransforms.push(dummy.matrix.clone());

      // Red & white safety tyre wall stacks outside high-speed corners
      if (s.curvature > 0.025 && i % 2 === 0) {
        const outSign = -sideSign;
        const baseX = mid.x + s.right.x * outSign * (BARRIER_HALF_WIDTH - 0.85);
        const baseZ = mid.z + s.right.z * outSign * (BARRIER_HALF_WIDTH - 0.85);
        for (let rowH = 0; rowH < 2; rowH += 1) {
          dummy.position.set(baseX, mid.y + 0.34 + rowH * 0.52, baseZ);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          tyreTransforms.push(dummy.matrix.clone());
          tyreColors.push(new THREE.Color(Math.floor(i / 2) % 2 === 0 ? 0xdc2626 : 0xf1f5f9));
        }
      }
    }

    // Armco double-rail safety barriers on both sides + posts every 2 segments
    for (const side of [-1, 1]) {
      // Lower & upper corrugated W-beam rails
      for (const railY of [0.36, 0.72]) {
        dummy.position.set(
          mid.x + s.right.x * side * BARRIER_HALF_WIDTH,
          mid.y + railY,
          mid.z + s.right.z * side * BARRIER_HALF_WIDTH
        );
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(0.16, 0.24, segLen);
        dummy.updateMatrix();
        railTransforms.push(dummy.matrix.clone());
      }

      if (i % 2 === 0) {
        dummy.position.set(
          s.point.x + s.right.x * side * (BARRIER_HALF_WIDTH + side * 0.16),
          s.point.y + 0.45,
          s.point.z + s.right.z * side * (BARRIER_HALF_WIDTH + side * 0.16)
        );
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(0.16, 0.92, 0.16);
        dummy.updateMatrix();
        postTransforms.push(dummy.matrix.clone());
      }
    }

    // Corner entry braking distance markers (100m, 50m) before Turn 1 & Back Hairpin
    if (i === 52 || i === 58 || i === 180 || i === 186) {
      const distText = i === 52 || i === 180 ? '100' : '50';
      distanceBoards.push({ sample: s, distText, yaw });
    }
  }

  if (kerbTransforms.length > 0) {
    const kerbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), kerbMat, kerbTransforms.length);
    kerbTransforms.forEach((m, idx) => kerbInst.setMatrixAt(idx, m));
    kerbInst.receiveShadow = true;
    group.add(kerbInst);
  }

  const railInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), railMat, railTransforms.length);
  railTransforms.forEach((m, idx) => railInst.setMatrixAt(idx, m));
  railInst.castShadow = true;
  group.add(railInst);

  const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), postMat, postTransforms.length);
  postTransforms.forEach((m, idx) => postInst.setMatrixAt(idx, m));
  group.add(postInst);

  if (tyreTransforms.length > 0) {
    const tyreGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.52, 14);
    const tyreMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    const tyreInst = new THREE.InstancedMesh(tyreGeo, tyreMat, tyreTransforms.length);
    tyreTransforms.forEach((m, idx) => {
      tyreInst.setMatrixAt(idx, m);
      tyreInst.setColorAt(idx, tyreColors[idx]);
    });
    tyreInst.castShadow = true;
    if (tyreInst.instanceColor) tyreInst.instanceColor.needsUpdate = true;
    group.add(tyreInst);
  }

  distanceBoards.forEach(({ sample, distText, yaw }) => {
    const bTex = createDistanceBoardTexture(distText);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.1, 0.08),
      new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.45 })
    );
    board.position.set(
      sample.point.x + sample.right.x * (BARRIER_HALF_WIDTH + 1.1),
      sample.point.y + 1.4,
      sample.point.z + sample.right.z * (BARRIER_HALF_WIDTH + 1.1)
    );
    board.rotation.y = yaw;
    group.add(board);
  });

  // 4. Starting Grid & Checkered Finish Line + 5-Bulb Countdown Gantry (reuses finishX/finishZ)
  const checkCanvas = document.createElement('canvas');
  checkCanvas.width = 256;
  checkCanvas.height = 64;
  const cctx = checkCanvas.getContext('2d');
  if (cctx) {
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 16; c += 1) {
        cctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
        cctx.fillRect(c * 16, r * 16, 16, 16);
      }
    }
  }
  const checkTex = new THREE.CanvasTexture(checkCanvas);
  checkTex.colorSpace = THREE.SRGBColorSpace;

  const lineGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2 - 0.8, 3.0);
  lineGeo.rotateX(-Math.PI / 2);
  lineGeo.rotateY(Math.PI / 2);
  const finishLineMesh = new THREE.Mesh(
    lineGeo,
    new THREE.MeshStandardMaterial({ map: checkTex, roughness: 0.72 })
  );
  finishLineMesh.position.set(finishX, 0.035, finishZ);
  finishLineMesh.receiveShadow = true;
  group.add(finishLineMesh);

  // Overhead Start/Finish Gantry + 5 LED Starting Light Pods
  const gantry = new THREE.Group();
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x1e2532, metalness: 0.7, roughness: 0.35 });
  for (const gz of [finishZ - 10.6, finishZ + 10.6]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.6, 1.1), pylonMat);
    leg.position.set(finishX, 4.3, gz);
    leg.castShadow = true;
    gantry.add(leg);
  }
  const spanTex = createSponsorBannerTexture('APEX GP CIRCUIT', 'INTERNATIONAL GRAND PRIX', '#0f172a', '#e11d48');
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.0, 22.8),
    new THREE.MeshStandardMaterial({ map: spanTex, roughness: 0.42 })
  );
  beam.position.set(finishX, 7.6, finishZ);
  beam.castShadow = true;
  gantry.add(beam);

  const startLightMats = [];
  for (let l = 0; l < 5; l += 1) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 1.1), pylonMat);
    const lz = finishZ - 4.4 + l * 2.2;
    pod.position.set(finishX - 1.2, 6.2, lz);
    gantry.add(pod);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x2a0808,
      emissive: 0xff1e1e,
      emissiveIntensity: 0.0,
      roughness: 0.25,
    });
    startLightMats.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 16), bulbMat);
    bulb.rotation.z = Math.PI / 2;
    bulb.position.set(finishX - 1.45, 6.2, lz);
    gantry.add(bulb);
  }
  group.add(gantry);

  // FIA Grid Boxes visual markings matching core.gridSlots
  const gridMarkMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  for (const slot of gridSlots) {
    const lineF = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.1), gridMarkMat);
    lineF.rotation.x = -Math.PI / 2;
    lineF.position.set(slot.x + 2.35, 0.032, slot.z);
    group.add(lineF);

    for (const sgn of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.16), gridMarkMat);
      side.rotation.x = -Math.PI / 2;
      side.position.set(slot.x + 1.65, 0.032, slot.z + sgn * 1.0);
      group.add(side);
    }
  }

  // 5. Pit Complex, Multi-Tier Grandstands, Lighting Towers & Non-Lollipop Trees
  const sponsorTextures = [
    createSponsorBannerTexture('APEX TIRES', 'ULTRA GRIP SERIES', '#0f172a', '#ef4444'),
    createSponsorBannerTexture('VELOCE OILS', 'SYNTHETIC PRO', '#111827', '#f59e0b'),
    createSponsorBannerTexture('AEROX CARBON', 'MONOCOQUE LABS', '#18181b', '#38bdf8'),
    createSponsorBannerTexture('KINETIC FUEL', 'RACE SPEC 102', '#052e16', '#22c55e'),
  ];
  buildPitAndGrandstands(group, pbrTextures, sponsorTextures);

  // Track Lighting Towers via InstancedMesh
  const poleIndices = [];
  for (let i = 0; i < samples.length; i += 22) poleIndices.push(i);
  const poleInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.24, 11.2, 8),
    pylonMat,
    poleIndices.length
  );
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfff3d1,
    emissiveIntensity: 0.9,
  });
  const headInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.7, 0.34, 0.55),
    lampHeadMat,
    poleIndices.length
  );
  poleIndices.forEach((si, idx) => {
    const s = samples[si];
    const yaw = Math.atan2(s.flatTangent.x, s.flatTangent.z);
    dummy.position.set(
      s.point.x + s.right.x * (BARRIER_HALF_WIDTH + 1.5),
      s.point.y + 5.6,
      s.point.z + s.right.z * (BARRIER_HALF_WIDTH + 1.5)
    );
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(
      s.point.x + s.right.x * (BARRIER_HALF_WIDTH + 0.55),
      s.point.y + 11.1,
      s.point.z + s.right.z * (BARRIER_HALF_WIDTH + 0.55)
    );
    dummy.rotation.set(0, yaw + Math.PI / 2, 0);
    dummy.updateMatrix();
    headInst.setMatrixAt(idx, dummy.matrix);
  });
  group.add(poleInst, headInst);

  // Vaulted Concrete & Overhead-Lit Tunnels (active on tunnel-expressway, alpine & canyon tracks)
  buildTunnels(group, samples, tunnelSegments, pbrTextures);

  // Instanced Multi-Species Trees
  buildInstancedTrees(group, samples, preset);

  return {
    ...core,
    group,
    startLightMats,
    setStartLights(countLit) {
      for (let i = 0; i < startLightMats.length; i += 1) {
        startLightMats[i].emissiveIntensity = i < countLit ? 4.5 : 0.0;
      }
    },
    dispose() {
      group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
      scene.remove(group);
    },
  };
}
