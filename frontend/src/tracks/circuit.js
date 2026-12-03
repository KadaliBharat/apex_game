import * as THREE from 'three';
import {
  createAsphaltPBRMaps,
  createKerbTexture,
  createSponsorBannerTexture,
  createTurfPBRMaps,
} from './pbrTextures.js';

/**
 * Builds a continuous closed-loop Grand Prix racing circuit along a sculpted CatmullRomCurve3:
 * asphalt ribbon with normal/roughness maps, segmented FIA red/white apex kerbs,
 * sweeping Armco safety barriers, starting grid & finish gantry, pit lane & garages,
 * spectator grandstands, lighting poles, original sponsor billboards, and surrounding scenery.
 */

const CIRCUIT_CONTROL_POINTS = [
  new THREE.Vector3(70, 0, 108),   // Start of main straight
  new THREE.Vector3(0, 0, 108),    // Start/finish line
  new THREE.Vector3(-82, 0, 108),  // End of main straight braking zone
  new THREE.Vector3(-135, 0, 88),  // Turn 1 entry
  new THREE.Vector3(-155, 0, 32),  // Turn 1 apex
  new THREE.Vector3(-120, 0, -18), // Fast S-bend entry
  new THREE.Vector3(-148, 0, -76), // Chicane left
  new THREE.Vector3(-108, 0, -126),// Technical corner
  new THREE.Vector3(-25, 0, -135), // Back straight entry
  new THREE.Vector3(64, 0, -128),  // High-speed kink
  new THREE.Vector3(132, 0, -96),  // Hairpin braking zone
  new THREE.Vector3(154, 0, -34),  // Parabolica curve
  new THREE.Vector3(134, 0, 38),   // Final sector sweep
  new THREE.Vector3(114, 0, 92),   // Final corner onto main straight
];

function buildRibbonMesh(samples, offsetInner, offsetOuter, yHeight, uvRepeatPerMeter, material) {
  const count = samples.length;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= count; i += 1) {
    const s = samples[i % count];
    const dist = i === count ? samples[count - 1].totalLength : s.dist;
    const lx = s.point.x - s.right.x * offsetInner;
    const lz = s.point.z - s.right.z * offsetInner;
    const rx = s.point.x + s.right.x * offsetOuter;
    const rz = s.point.z + s.right.z * offsetOuter;

    positions.push(lx, yHeight, lz, rx, yHeight, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, dist * uvRepeatPerMeter, 1, dist * uvRepeatPerMeter);
  }

  for (let i = 0; i < count; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function createCircuit(scene) {
  const group = new THREE.Group();
  group.name = 'ApexCircuit';
  scene.add(group);

  const roadHalfWidth = 7.8; // 15.6m wide pro tarmac (3+ cars abreast cleanly)
  const barrierHalfWidth = 11.4;
  const sampleCount = 360;

  const curve = new THREE.CatmullRomCurve3(CIRCUIT_CONTROL_POINTS, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const up = new THREE.Vector3(0, 1, 0);

  const samples = [];
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i / sampleCount;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const nextTan = curve.getTangentAt((i + 1) / sampleCount).setY(0).normalize();
    const turnRate = tangent.angleTo(nextTan);
    samples.push({
      index: i,
      t,
      dist: t * totalLength,
      totalLength,
      point,
      tangent,
      right,
      turnRate,
    });
  }

  // 1. Natural Terrain Floor + Surrounding Perimeter Rolling Hills
  const turfMaps = createTurfPBRMaps(512);
  const grassMat = new THREE.MeshStandardMaterial({
    map: turfMaps.map,
    normalMap: turfMaps.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: turfMaps.map ? 0xffffff : 0x3b5932,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(760, 760), grassMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.04;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Rolling distant horizon foothills around circuit perimeter
  const hillGeo = new THREE.ConeGeometry(58, 34, 9);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x324634, roughness: 0.95 });
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2;
    const dist = 260 + (i % 3) * 32;
    const hill = new THREE.Mesh(hillGeo, hillMat);
    const sy = 0.7 + (i % 3) * 0.35;
    hill.scale.set(1.4, sy, 1.4);
    hill.position.set(Math.cos(a) * dist, 15 * sy - 2, Math.sin(a) * dist);
    hill.rotation.y = a;
    group.add(hill);
  }

  // 2. Pro Asphalt Ribbon (Continuous UV along track curve + Normal/Roughness maps)
  const asphaltMaps = createAsphaltPBRMaps(512);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltMaps.map,
    normalMap: asphaltMaps.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: asphaltMaps.roughnessMap,
    color: asphaltMaps.map ? 0xffffff : 0x262b33,
    roughness: 0.88,
    metalness: 0.04,
  });
  const roadMesh = buildRibbonMesh(samples, roadHalfWidth, roadHalfWidth, 0.01, 1 / 16, asphaltMat);
  group.add(roadMesh);

  // 3. FIA Segmented Red/White Kerb Borders at Curved Apexes
  const kerbTex = createKerbTexture();
  const kerbMat = new THREE.MeshStandardMaterial({
    map: kerbTex,
    color: kerbTex ? 0xffffff : 0xdc2626,
    roughness: 0.72,
  });
  for (const s of samples) {
    if (s.turnRate < 0.018) continue;
    for (const side of [-1, 1]) {
      const kPos = s.point.clone().addScaledVector(s.right, side * (roadHalfWidth + 0.52));
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 3.2), kerbMat);
      kerb.position.set(kPos.x, 0.035, kPos.z);
      kerb.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      kerb.material = kerbMat;
      group.add(kerb);
    }
  }

  // 4. Armco Safety Barriers + Catch Fence Posts along outer & inner perimeter
  const armcoMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.65,
    roughness: 0.36,
  });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.5 });

  for (let i = 0; i < sampleCount; i += 2) {
    const s = samples[i];
    const next = samples[(i + 2) % sampleCount];
    for (const side of [-1, 1]) {
      const p1 = s.point.clone().addScaledVector(s.right, side * barrierHalfWidth);
      const p2 = next.point.clone().addScaledVector(next.right, side * barrierHalfWidth);
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      const segLen = p1.distanceTo(p2);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, segLen + 0.25), armcoMat);
      rail.position.set(mid.x, 0.56, mid.z);
      rail.rotation.y = Math.atan2(p2.x - p1.x, p2.z - p1.z);
      rail.castShadow = true;
      rail.receiveShadow = true;
      group.add(rail);

      if (i % 6 === 0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 6), postMat);
        post.position.set(p1.x, 0.58, p1.z);
        post.castShadow = true;
        group.add(post);
      }
    }
  }

  // 5. Starting Grid, Checkered Finish Line & Overhead Timing Gantry
  const finishZ = 108;
  const finishX = 0;
  const tileWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
  const tileDark = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.72 });
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.02, 1.5),
        (row + col) % 2 === 0 ? tileWhite : tileDark
      );
      tile.position.set(finishX - 0.38 + row * 0.76, 0.022, finishZ - 6.75 + col * 1.5);
      group.add(tile);
    }
  }

  // Painted Starting Grid Brackets for 6 Cars behind Start/Finish (Cars face -X along main straight)
  const slotMarkMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const gridSlots = [
    { x: 6, z: 105.0, yaw: -Math.PI * 0.5 },
    { x: 11, z: 111.0, yaw: -Math.PI * 0.5 },
    { x: 16, z: 105.0, yaw: -Math.PI * 0.5 },
    { x: 21, z: 111.0, yaw: -Math.PI * 0.5 },
    { x: 26, z: 105.0, yaw: -Math.PI * 0.5 },
    { x: 31, z: 111.0, yaw: -Math.PI * 0.5 },
  ];
  for (const gs of gridSlots) {
    const frontBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 2.3), slotMarkMat);
    frontBar.position.set(gs.x - 2.3, 0.02, gs.z);
    group.add(frontBar);
  }

  // Steel Overhead Timing Gantry Bridge
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.75, roughness: 0.35 });
  const gantryBannerTex = createSponsorBannerTexture('APEX CIRCUIT', 'INTERNATIONAL GT SERIES', '#0f172a', '#e11d48');
  const gantryFaceMat = new THREE.MeshStandardMaterial({
    map: gantryBannerTex,
    roughness: 0.45,
  });

  for (const gz of [finishZ - 9.2, finishZ + 9.2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 8.2, 0.85), steelDarkMat);
    pillar.position.set(finishX, 4.1, gz);
    pillar.castShadow = true;
    group.add(pillar);
  }
  const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 19.2), steelDarkMat);
  bridgeBeam.position.set(finishX, 7.6, finishZ);
  bridgeBeam.castShadow = true;
  group.add(bridgeBeam);

  const gantrySign = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 1.7), gantryFaceMat);
  gantrySign.rotation.y = Math.PI * 0.5;
  gantrySign.position.set(finishX + 0.58, 7.6, finishZ);
  group.add(gantrySign);

  // Start Lights Pod under Gantry
  const redPodMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.8 });
  for (let i = 0; i < 5; i += 1) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), redPodMat);
    pod.position.set(finishX + 0.55, 6.45, finishZ - 2.2 + i * 1.1);
    group.add(pod);
  }

  // 6. Parallel Pit Lane & Team Pit Garages along Inside Main Straight
  const pitApron = new THREE.Mesh(new THREE.PlaneGeometry(118, 8.2), asphaltMat);
  pitApron.rotation.x = -Math.PI / 2;
  pitApron.position.set(-5, 0.014, 92.5);
  pitApron.receiveShadow = true;
  group.add(pitApron);

  const pitWall = new THREE.Mesh(new THREE.BoxGeometry(114, 1.05, 0.6), new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.78 }));
  pitWall.position.set(-5, 0.525, 97.2);
  pitWall.castShadow = true;
  group.add(pitWall);

  const garageMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.4 });
  const garageDoorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
  const pitBuilding = new THREE.Mesh(new THREE.BoxGeometry(96, 5.4, 9.0), garageMat);
  pitBuilding.position.set(-5, 2.7, 83.2);
  pitBuilding.castShadow = true;
  pitBuilding.receiveShadow = true;
  group.add(pitBuilding);

  for (let g = -40; g <= 30; g += 14) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.4, 0.3), garageDoorMat);
    bay.position.set(g, 1.7, 87.75);
    group.add(bay);
  }

  // 7. Spectator Grandstands along Outside Main Straight & Hairpin
  buildGrandstand(group, 10, 129, Math.PI, 76);
  buildGrandstand(group, -125, 32, -Math.PI * 0.5, 58);

  // 8. Circuit Lighting Poles & Fictional Trackside Sponsor Billboards
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3d4,
    emissiveIntensity: 0.55,
  });
  for (let i = 0; i < sampleCount; i += 24) {
    const s = samples[i];
    const polePos = s.point.clone().addScaledVector(s.right, 13.5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 10.5, 8), steelDarkMat);
    pole.position.set(polePos.x, 5.25, polePos.z);
    pole.castShadow = true;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.22), steelDarkMat);
    arm.position.set(polePos.x - s.right.x * 1.1, 10.4, polePos.z - s.right.z * 1.1);
    arm.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.55), lampHeadMat);
    lamp.position.set(polePos.x - s.right.x * 2.1, 10.28, polePos.z - s.right.z * 2.1);
    lamp.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    group.add(pole, arm, lamp);
  }

  const brands = [
    ['APEX TIRES', 'MAX GRIP COMPOUND', '#111827', '#f59e0b'],
    ['VELOCE OILS', 'FULL SYNTHETIC 0W-40', '#0f172a', '#38bdf8'],
    ['AEROX CARBON', 'GT AERO ENGINEERING', '#18181b', '#e11d48'],
    ['KINETIC FUEL', '102 OCTANE RACING', '#064e3b', '#4ade80'],
  ];
  const boardIndices = [24, 96, 178, 260];
  boardIndices.forEach((sIdx, bIdx) => {
    const s = samples[sIdx];
    const [bName, bSub, bg, acc] = brands[bIdx % brands.length];
    const bTex = createSponsorBannerTexture(bName, bSub, bg, acc);
    const pos = s.point.clone().addScaledVector(s.right, 13.0);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 2.5, 11.2),
      new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.45 })
    );
    board.position.set(pos.x, 1.85, pos.z);
    board.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    board.castShadow = true;
    group.add(board);
  });

  // 9. Scenery Trees Safely Placed Outside Circuit Margins
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4e3928, roughness: 0.9 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x264b2b, roughness: 0.92 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x366039, roughness: 0.9 });

  const isNearTrack = (px, pz) => {
    if (pz > 76 && pz < 116 && Math.abs(px) < 62) return true; // pit zone
    for (let i = 0; i < sampleCount; i += 4) {
      const sp = samples[i].point;
      if ((px - sp.x) ** 2 + (pz - sp.z) ** 2 < 21 * 21) return true;
    }
    return false;
  };

  for (let i = 0; i < 85; i += 1) {
    const a = i * 2.39996;
    const rad = 32 + ((i * 23) % 190);
    const tx = Math.cos(a) * rad * 1.15;
    const tz = Math.sin(a) * rad;
    if (isNearTrack(tx, tz)) continue;

    const scale = 0.85 + (i % 4) * 0.25;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.45 * scale, 3.2 * scale, 7), trunkMat);
    trunk.position.set(tx, 1.6 * scale, tz);
    trunk.castShadow = true;

    const canopy = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.3 * scale, 1),
      i % 2 === 0 ? leafDark : leafLight
    );
    canopy.position.set(tx, 4.1 * scale, tz);
    canopy.castShadow = true;
    group.add(trunk, canopy);
  }

  return {
    curve,
    samples,
    roadHalfWidth,
    barrierHalfWidth,
    gridSlots,
    finishLine: { x: finishX, z: finishZ },
  };
}

function buildGrandstand(parent, x, z, rotY, width) {
  const stand = new THREE.Group();
  stand.position.set(x, 0, z);
  stand.rotation.y = rotY;

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.72 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.45, metalness: 0.4 });

  for (let t = 0; t < 4; t += 1) {
    const tier = new THREE.Mesh(new THREE.BoxGeometry(width, 1.6, 3.2), t % 2 ? seatMat : baseMat);
    tier.position.set(0, 0.8 + t * 1.5, -t * 2.8);
    tier.castShadow = true;
    tier.receiveShadow = true;
    stand.add(tier);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 2, 0.5, 13), roofMat);
  roof.position.set(0, 9.6, -4.5);
  roof.rotation.x = 0.1;
  roof.castShadow = true;
  stand.add(roof);

  for (const px of [-width * 0.42, 0, width * 0.42]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 9.6, 8), baseMat);
    post.position.set(px, 4.8, -9.8);
    stand.add(post);
  }
  parent.add(stand);
}
