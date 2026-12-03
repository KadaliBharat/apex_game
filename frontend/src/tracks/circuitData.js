import * as THREE from 'three';

export const ROAD_HALF_WIDTH = 7.6;
export const BARRIER_HALF_WIDTH = 11.6;
export const SAMPLES_COUNT = 640;

/**
 * Primary International Grand Prix Circuit spline inspired by undulating Iberian/European
 * circuits (Portimao elevation sweeps + Foro Sol twin-grandstand stadium bowl chicane +
 * technical hairpins + fast S-bends), sharing the flat Y=0 Main Pit Straight along Z=108.
 */
const GP_CIRCUIT_POINTS = [
  new THREE.Vector3(-96, 0.0, 108),    // Pit Exit / Final Corner exit onto Main Straight (Y=0)
  new THREE.Vector3(-18, 0.0, 108),    // Starting Grid area (flat Y=0)
  new THREE.Vector3(64, 0.0, 108),     // Start/Finish Gantry (x=40) into T1 braking run (flat Y=0)
  new THREE.Vector3(148, 0.5, 106),    // Turn 1 heavy braking entry
  new THREE.Vector3(212, 3.8, 72),     // Turn 1 sweeping uphill right-hander
  new THREE.Vector3(234, 9.2, 6),      // Turn 2 climbing fast sweeper
  new THREE.Vector3(174, 13.6, -42),   // Turn 3 ridge crest S-bend apex
  new THREE.Vector3(226, 10.2, -108),  // Turn 4 downhill fast S-bend exit
  new THREE.Vector3(208, 4.6, -182),   // Turn 5 downhill braking zone (gravel trap)
  new THREE.Vector3(122, 1.8, -206),   // Turn 5 wide hairpin apex & exit
  new THREE.Vector3(52, 5.4, -144),    // Turn 6 uphill mid-sector curve
  new THREE.Vector3(-20, 9.6, -182),   // Turn 7 ridge kink left
  new THREE.Vector3(-98, 11.2, -204),  // Turn 8 back straight braking crest
  new THREE.Vector3(-196, 7.6, -168),  // Turn 8 parabolic bowl corner (alpine grandstand)
  new THREE.Vector3(-238, 3.6, -94),   // Turn 9 sweeping parabolic descent
  new THREE.Vector3(-156, 2.2, -48),   // Turn 10 tight infield hairpin switchback
  new THREE.Vector3(-206, 1.2, 10),    // Stadium Bowl Entry (Turn 11)
  new THREE.Vector3(-152, 0.65, 38),   // Foro Sol Stadium Bowl Chicane Apex
  new THREE.Vector3(-204, 0.25, 76),   // Final Horseshoe Hairpin (Turn 13)
  new THREE.Vector3(-156, 0.0, 104),   // Final Corner accelerating onto flat Y=0 Main Straight
];

export const TRACK_PRESETS = [
  {
    id: 'gp-circuit',
    name: 'Apex International Circuit',
    shortName: 'GP CIRCUIT',
    subtitle: 'Grand Prix Stadium & Ridge',
    controlPoints: GP_CIRCUIT_POINTS,
    hillAmplitude: 1.05,
    treeCount: 1150,
    grassPalette: [0x527a37, 0x3b5e28, 0x6f6e4b],
    asphaltTint: 0x515761,
    tunnels: [],
    hasStadiumBowl: true,
    cornerNames: [
      [0.08, 'TURN 1 · CREST'],
      [0.21, 'TURN 3 · RIDGE ESSES'],
      [0.34, 'TURN 5 · HAIRPIN'],
      [0.52, 'TURN 8 · ALPINE BOWL'],
      [0.72, 'TURN 10 · INFIELD'],
      [0.82, 'STADIUM CHICANE'],
      [0.92, 'FINAL HORSESHOE'],
    ],
  },
  {
    id: 'mountain-forest',
    name: 'Sierra Alpine Pass',
    shortName: 'ALPINE PASS',
    subtitle: 'Mountain Forest & Tunnel',
    controlPoints: [
      new THREE.Vector3(-88, 0.0, 108),
      new THREE.Vector3(60, 0.0, 108),
      new THREE.Vector3(144, 1.2, 100),
      new THREE.Vector3(210, 5.2, 52),
      new THREE.Vector3(162, 10.4, 2),
      new THREE.Vector3(212, 13.8, -68),
      new THREE.Vector3(164, 11.4, -158),
      new THREE.Vector3(68, 6.2, -192),
      new THREE.Vector3(-24, 7.6, -138),
      new THREE.Vector3(-118, 9.8, -184),
      new THREE.Vector3(-206, 6.0, -102),
      new THREE.Vector3(-152, 2.8, -18),
      new THREE.Vector3(-194, 1.0, 62),
      new THREE.Vector3(-142, 0.0, 102),
    ],
    hillAmplitude: 1.48,
    treeCount: 1300,
    grassPalette: [0x457935, 0x315925, 0x616c56],
    asphaltTint: 0x4c525d,
    tunnels: [[0.46, 0.59]],
    hasStadiumBowl: false,
    cornerNames: [
      [0.10, 'ALPINE T1'],
      [0.29, 'SUMMIT ESSES'],
      [0.52, 'MOUNTAIN TUNNEL'],
      [0.76, 'VALLEY HAIRPIN'],
    ],
  },
  {
    id: 'tunnel-expressway',
    name: 'Cobalt Tunnel Loop',
    shortName: 'TUNNELS',
    subtitle: 'Dual Illuminated Bore Circuit',
    controlPoints: [
      new THREE.Vector3(-88, 0.0, 108),
      new THREE.Vector3(62, 0.0, 108),
      new THREE.Vector3(156, 0.4, 102),
      new THREE.Vector3(216, 1.8, 38),
      new THREE.Vector3(198, 2.8, -64),
      new THREE.Vector3(148, 3.2, -154),
      new THREE.Vector3(46, 2.8, -186),
      new THREE.Vector3(-62, 2.4, -180),
      new THREE.Vector3(-164, 2.0, -142),
      new THREE.Vector3(-206, 1.4, -46),
      new THREE.Vector3(-192, 0.6, 56),
      new THREE.Vector3(-140, 0.0, 102),
    ],
    hillAmplitude: 1.25,
    treeCount: 950,
    grassPalette: [0x4f7f40, 0x3c6433, 0x697573],
    asphaltTint: 0x4a505b,
    tunnels: [
      [0.24, 0.39],
      [0.64, 0.79],
    ],
    hasStadiumBowl: false,
    cornerNames: [
      [0.10, 'TURN 1'],
      [0.31, 'EAST BORE'],
      [0.71, 'WEST BORE'],
      [0.91, 'FINAL BEND'],
    ],
  },
  {
    id: 'scenic-canyon',
    name: 'Redrock Canyon Run',
    shortName: 'CANYON',
    subtitle: 'Sunlit Sandstone Gorge',
    controlPoints: [
      new THREE.Vector3(-88, 0.0, 108),
      new THREE.Vector3(60, 0.0, 108),
      new THREE.Vector3(144, 0.2, 96),
      new THREE.Vector3(204, 2.0, 32),
      new THREE.Vector3(138, 4.2, -16),
      new THREE.Vector3(188, 5.2, -102),
      new THREE.Vector3(106, 2.4, -188),
      new THREE.Vector3(-14, 1.2, -162),
      new THREE.Vector3(-102, 3.0, -196),
      new THREE.Vector3(-194, 3.8, -116),
      new THREE.Vector3(-136, 1.8, -32),
      new THREE.Vector3(-188, 0.6, 54),
      new THREE.Vector3(-140, 0.0, 102),
    ],
    hillAmplitude: 1.38,
    treeCount: 620,
    grassPalette: [0x6f8443, 0x8e6b44, 0xa26042],
    asphaltTint: 0x5a585f,
    tunnels: [[0.50, 0.58]],
    hasStadiumBowl: false,
    cornerNames: [
      [0.12, 'MESA SWEEP'],
      [0.33, 'CANYON DROP'],
      [0.54, 'GORGE TUNNEL'],
      [0.86, 'REDROCK CHICANE'],
    ],
  },
];

export function getTrackPreset(trackId) {
  return TRACK_PRESETS.find((t) => t.id === trackId) || TRACK_PRESETS[0];
}

export function seededRand(i, salt = 17) {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Computes lateral position relative to centerline taking variable camber and edge drops into account.
 */
export function buildBankedRibbon(samples, getLatBounds, yOffset = 0, radialSegs = 2) {
  const cols = radialSegs + 1;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= samples.length; i += 1) {
    const s = samples[i % samples.length];
    const [leftLat, rightLat] = getLatBounds(s, i % samples.length);
    const vCoord = i / samples.length;

    for (let c = 0; c < cols; c += 1) {
      const u = c / radialSegs;
      const lat = leftLat + (rightLat - leftLat) * u;
      // Subtle -0.008m edge drainage crown blended smoothly with corner banking (never drops below shoulder)
      const normLat = Math.abs(lat) / Math.max(ROAD_HALF_WIDTH, Math.abs(rightLat), Math.abs(leftLat));
      const crownDrop = (1 - Math.min(1, Math.abs(s.bankAngle) / 0.04)) * -0.008 * normLat * normLat;
      const bx = s.point.x + s.bankedRight.x * lat;
      const by = s.point.y + s.bankedRight.y * lat + yOffset + crownDrop;
      const bz = s.point.z + s.bankedRight.z * lat;
      positions.push(bx, by, bz);
      uvs.push(u, vCoord);
    }
  }

  for (let i = 0; i < samples.length; i += 1) {
    for (let c = 0; c < radialSegs; c += 1) {
      const a = i * cols + c;
      const b = a + 1;
      const c0 = a + cols;
      const d = c0 + 1;
      indices.push(a, c0, b, b, c0, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates seamless variable-width runoff, green painted FIA apron, gravel trap,
 * and gentle beveled kerb geometries aligned cleanly to road surface height.
 */
function buildRunoffSegmentRibbon(samples, startIdx, endIdx, sideSign, innerLat, width, {
  outerWidthFn = null,
  innerYOff = 0.008,
  midPeakYOff = null,
  outerYOff = 0.004,
  repeatVScale = 1,
} = {}) {
  const count = endIdx - startIdx;
  if (count < 2) return null;

  const hasPeak = midPeakYOff !== null;
  const cols = hasPeak ? 4 : 2;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let k = 0; k <= count; k += 1) {
    const s = samples[(startIdx + k) % samples.length];
    const w = outerWidthFn ? outerWidthFn(s, startIdx + k) : width;
    const vCoord = (k / Math.max(1, count)) * repeatVScale;

    const fracs = hasPeak ? [0.0, 0.25, 0.78, 1.0] : [0.0, 1.0];
    const yOffs = hasPeak ? [innerYOff, midPeakYOff, midPeakYOff * 0.92, outerYOff] : [innerYOff, outerYOff];

    for (let j = 0; j < cols; j += 1) {
      const lat = sideSign * (innerLat + fracs[j] * w);
      positions.push(
        s.point.x + s.bankedRight.x * lat,
        s.point.y + s.bankedRight.y * lat + yOffs[j],
        s.point.z + s.bankedRight.z * lat
      );
      uvs.push(fracs[j], vCoord);
    }
  }

  for (let k = 0; k < count; k += 1) {
    for (let j = 0; j < cols - 1; j += 1) {
      const a = k * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (sideSign > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const BOWL_TERRACE_PADS = [
  { x: 256, z: 26, y: 4.65, rx: 46, rz: 46 },    // Turn 1 / Turn 2 Hilltop Crest Stand
  { x: 162, z: -230, y: 3.25, rx: 52, rz: 44 },  // Turn 5 Hairpin Grandstand
  { x: -222, z: -194, y: 6.05, rx: 48, rz: 46 }, // Turn 8 Alpine Amphitheater
];

const STD_TERRACE_PADS = [
  { x: 196, z: 48, y: 1.35, rx: 44, rz: 44 },
  { x: -112, z: -206, y: 2.05, rx: 46, rz: 42 },
];

export function sampleTerrainHillHeight(x, z, minTrackDist, trackY, hillAmplitude = 1.0, extraMask = {}) {
  const flatCutoff = extraMask.isApron ? 0 : 22.0;
  let baseH;
  if (extraMask.isApron || minTrackDist <= flatCutoff) {
    baseH = trackY - 0.55;
  } else {
    const blend = Math.min(1, (minTrackDist - flatCutoff) / 48);
    const smooth = blend * blend * (3 - 2 * blend);

    // Mediterranean / European GP hillside terrain (Portimao + Alpine foothills)
    const edgeDist = Math.max(0, Math.hypot(x * 0.85, z * 0.96) - 255);
    const rimLift = Math.min(44, edgeDist * 0.16);
    const ridgeA = Math.sin(x * 0.013 + 0.5) * Math.cos(z * 0.012 - 0.3) * 9.8;
    const ridgeB = Math.sin((x + z) * 0.022) * 4.4 + Math.cos((x - z) * 0.018) * 3.8;
    const detail = Math.sin(x * 0.055) * Math.cos(z * 0.052) * 0.9;
    const rawHill = Math.max(0.0, (rimLift + ridgeA + ridgeB + detail + 3.6) * hillAmplitude);

    baseH = trackY - 0.55 + smooth * (0.45 + rawHill);
  }

  // Smoothly level hillside pads beneath all outer corner grandstands so slopes never clip stands/spectators
  const pads = extraMask.hasStadiumBowl === false ? STD_TERRACE_PADS : BOWL_TERRACE_PADS;
  for (let i = 0; i < pads.length; i += 1) {
    const pad = pads[i];
    const nd = Math.hypot((x - pad.x) / pad.rx, (z - pad.z) / pad.rz);
    if (nd < 1.0) {
      return pad.y;
    }
    if (nd < 1.72) {
      const t = (nd - 1.0) / 0.72;
      const w = t * t * (3 - 2 * t);
      baseH = pad.y * (1 - w) + baseH * w;
    }
  }
  return baseH;
}

function isFlatPitOrBowlZone(x, z, hasStadiumBowl) {
  // Pit complex apron south of Z=108 straight
  if (x > -108 && x < 118 && z > 102 && z < 164) return true;
  // Main Grandstand apron north of straight
  if (x > -102 && x < 102 && z > 72 && z < 112) return true;
  // Stadium Bowl concrete arena pad (-225..-120, -10..88)
  if (hasStadiumBowl && x > -235 && x < -118 && z > -14 && z < 92) return true;
  return false;
}

function buildTerrainGeometry(samples, preset) {
  const sizeX = 1160;
  const sizeZ = 1040;
  const segsX = 136;
  const segsZ = 124;
  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const [lowHex, midHex, rockHex] = preset?.grassPalette || [0x6e8b47, 0x567238, 0x8d795a];
  const hillAmp = preset?.hillAmplitude ?? 1.0;
  const grassLow = new THREE.Color(lowHex);
  const grassMid = new THREE.Color(midHex);
  const grassDry = new THREE.Color(rockHex);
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
    const inApron = isFlatPitOrBowlZone(x, z, preset.hasStadiumBowl);

    const h = inApron
      ? (z > 100 && z < 166 ? -0.14 : Math.max(-0.14, bestY - 0.25))
      : sampleTerrainHillHeight(x, z, minDist, bestY, hillAmp, { hasStadiumBowl: preset.hasStadiumBowl });
    pos.setY(i, h);

    const slopeTint = Math.min(1, Math.max(0, (h - 5) / 24));
    const noiseTint = seededRand(Math.round(x * 0.25) * 197 + Math.round(z * 0.25), 7) * 0.22;
    const vergeDry = Math.min(1, Math.max(0, 1 - (minDist - 12) / 26)) * 0.35;
    tmpColor
      .copy(grassMid)
      .lerp(grassLow, vergeDry + noiseTint)
      .lerp(grassDry, slopeTint * 0.72);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pure circuit spline, surface geometries, variable runoffs, kerbs, barriers,
 * pit lane route, checkpoints & grid slots builder (headless Node testable).
 */
export function buildCircuitCoreData(trackId = 'gp-circuit') {
  const preset = getTrackPreset(trackId);
  const curve = new THREE.CatmullRomCurve3(preset.controlPoints, true, 'catmullrom', 0.48);
  const totalLength = curve.getLength();
  const up = new THREE.Vector3(0, 1, 0);

  const rawPoints = [];
  for (let i = 0; i < SAMPLES_COUNT; i += 1) {
    const pt = curve.getPointAt(i / SAMPLES_COUNT);
    // Keep main Start/Finish straight strictly flat Y=0 so grid boxes & pit wall align seamlessly
    if (pt.z > 98 && pt.x > -110 && pt.x < 108) {
      pt.y = 0;
    }
    rawPoints.push(pt);
  }

  // First pass: position, tangent, flatRight, curvature
  const temp = [];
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

    temp.push({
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

  // Second pass: smooth corner banking + variable barrier widths for corner gravel traps
  const rawBank = temp.map((s) => {
    const onMainStraight = s.point.z > 98 && s.point.x > -115 && s.point.x < 115;
    if (onMainStraight || Math.abs(s.curvature) < 0.007) return 0;
    return Math.max(-0.075, Math.min(0.075, s.signedCurvature * 1.95));
  });

  const samples = temp.map((s, i) => {
    let bankSum = 0;
    let maxWindowCurv = 0;
    const win = 5;
    for (let k = -win; k <= win; k += 1) {
      const idx = (i + k + SAMPLES_COUNT) % SAMPLES_COUNT;
      bankSum += rawBank[idx];
      if (temp[idx].curvature > maxWindowCurv) maxWindowCurv = temp[idx].curvature;
    }
    const bankAngle = bankSum / (win * 2 + 1);
    const bankedRight = s.right
      .clone()
      .multiplyScalar(Math.cos(bankAngle))
      .addScaledVector(up, Math.sin(bankAngle))
      .normalize();
    const normal = new THREE.Vector3().crossVectors(s.tangent, bankedRight).normalize();
    if (normal.y < 0) normal.negate();

    // Outside corners flare barriers outward cleanly for wide runoff + gravel traps
    const onPitStraight = s.point.z > 96 && s.point.x > -95 && s.point.x < 105;
    const flare = onPitStraight || maxWindowCurv < 0.015 ? 0 : Math.min(8.5, (maxWindowCurv - 0.015) * 310);
    const outSide = s.signedCurvature > 0 ? 1 : -1;
    const innerBarrierHW = BARRIER_HALF_WIDTH + (outSide === -1 ? flare : 0);
    const outerBarrierHW = BARRIER_HALF_WIDTH + (outSide === 1 ? flare : 0);

    return {
      ...s,
      bankAngle,
      bankedRight,
      normal,
      leftBarrierHalfWidth: outerBarrierHW,   // sideSign = -1 is +X/right vector * -1
      rightBarrierHalfWidth: innerBarrierHW,  // Wait: keep convention symmetric via getBarrierHalfWidth(sideSign)
      gravelOuterSide: flare > 2.2 ? (s.signedCurvature > 0 ? 1 : -1) : 0,
      flareAmount: flare,
      getBarrierHalfWidth(sideSign) {
        if (sideSign > 0) {
          return BARRIER_HALF_WIDTH + (s.signedCurvature > 0 ? flare : 0);
        }
        return BARRIER_HALF_WIDTH + (s.signedCurvature < 0 ? flare : 0);
      },
      isGravelSide(sideSign) {
        return flare > 2.4 && ((sideSign > 0 && s.signedCurvature > 0) || (sideSign < 0 && s.signedCurvature < 0));
      },
    };
  });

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
      halfWidth: BARRIER_HALF_WIDTH + 6.5,
    });
  }

  const tunnelSegments = (preset.tunnels || []).map(([t0, t1]) => {
    const startIdx = Math.max(8, Math.floor(t0 * SAMPLES_COUNT));
    const endIdx = Math.min(SAMPLES_COUNT - 8, Math.floor(t1 * SAMPLES_COUNT));
    return { startIdx, endIdx };
  });

  function isPointInTunnel(x, z) {
    if (!tunnelSegments.length) return false;
    const r2 = (BARRIER_HALF_WIDTH + 1.2) ** 2;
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

  // FIA Grid Boxes along flat Start/Finish straight at Z=108
  const gridSlots = [];
  for (let i = 0; i < 6; i += 1) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -1 : 1;
    const gx = 30 - row * 10.5 - (i % 2) * 3.8;
    const gz = finishZ + col * 2.65;
    gridSlots.push({ x: gx, y: 0.02, z: gz, yaw: Math.PI / 2 });
  }

  // Separate Pit Entry -> Pit Lane (Z = 123.6) -> Pit Exit spline alongside main straight
  const pitLanePoints = [
    new THREE.Vector3(-124, 0.0, 108),
    new THREE.Vector3(-92, 0.0, 114.5),
    new THREE.Vector3(-64, 0.0, 123.6),
    new THREE.Vector3(6, 0.0, 123.6),
    new THREE.Vector3(74, 0.0, 123.6),
    new THREE.Vector3(106, 0.0, 114.0),
    new THREE.Vector3(136, 0.2, 106.5),
  ];
  const pitCurve = new THREE.CatmullRomCurve3(pitLanePoints, false, 'catmullrom', 0.45);
  const pitSamples = [];
  const pitSegs = 48;
  for (let i = 0; i <= pitSegs; i += 1) {
    const pt = pitCurve.getPointAt(i / pitSegs);
    const tang = pitCurve.getTangentAt(i / pitSegs).setY(0).normalize();
    const rVec = new THREE.Vector3().crossVectors(up, tang).normalize();
    pitSamples.push({ point: pt, tangent: tang, right: rVec });
  }
  const pitLaneGeo = (() => {
    const pos = [];
    const uv = [];
    const idx = [];
    const halfW = 3.2;
    pitSamples.forEach((ps, i) => {
      pos.push(
        ps.point.x - ps.right.x * halfW,
        ps.point.y + 0.011,
        ps.point.z - ps.right.z * halfW,
        ps.point.x + ps.right.x * halfW,
        ps.point.y + 0.011,
        ps.point.z + ps.right.z * halfW
      );
      uv.push(0, (i / pitSegs) * 14, 1, (i / pitSegs) * 14);
    });
    for (let i = 0; i < pitSegs; i += 1) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();

  // Core unified drivable ribbons shared directly with Rapier PhysicsWorld (strict vertical separation: zero Z-fighting)
  const terrainGeo = buildTerrainGeometry(samples, preset);
  const asphaltGeo = buildBankedRibbon(samples, () => [-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH], 0.04, 4);
  const shoulderGeo = buildBankedRibbon(
    samples,
    (s) => [-s.getBarrierHalfWidth(-1), s.getBarrierHalfWidth(1)],
    0.002,
    4
  );

  // Build beveled low-profile apex kerbs (smooth 3.4cm ramp) + green runoff + gravel traps strictly ordered in Y
  const kerbParts = [];
  const gravelParts = [];
  const greenRunoffParts = [];

  for (let i = 0; i < SAMPLES_COUNT; i += 1) {
    const s = samples[i];
    const inCorner = s.curvature > 0.012;
    const onPitStraight = s.point.z > 96 && s.point.x > -95 && s.point.x < 105;
    if (onPitStraight) continue;

    if (inCorner) {
      let j = i;
      while (j < SAMPLES_COUNT && samples[j].curvature > 0.011) j += 1;
      if (j - i >= 4) {
        const apexSign = samples[Math.floor((i + j) * 0.5)].signedCurvature > 0 ? -1 : 1;
        // Inner Apex Red/White Raised Beveled Kerb
        const kIn = buildRunoffSegmentRibbon(samples, i, j, apexSign, ROAD_HALF_WIDTH - 0.18, 1.32, {
          innerYOff: 0.036,
          midPeakYOff: 0.072,
          outerYOff: 0.014,
          repeatVScale: Math.max(2, Math.round((j - i) * 0.65)),
        });
        if (kIn) kerbParts.push(kIn);

        // Outer Exit Kerb + Painted Green FIA Runoff Apron + Outer Gravel Trap
        const outSign = -apexSign;
        const kOut = buildRunoffSegmentRibbon(
          samples,
          Math.max(i, Math.floor(i + (j - i) * 0.25)),
          Math.min(SAMPLES_COUNT - 1, j + 4),
          outSign,
          ROAD_HALF_WIDTH - 0.18,
          1.28,
          {
            innerYOff: 0.036,
            midPeakYOff: 0.070,
            outerYOff: 0.014,
            repeatVScale: Math.max(2, Math.round((j - i) * 0.55)),
          }
        );
        if (kOut) kerbParts.push(kOut);

        const greenRunoff = buildRunoffSegmentRibbon(samples, i, j, outSign, ROAD_HALF_WIDTH + 0.85, 2.85, {
          innerYOff: 0.022,
          outerYOff: 0.020,
          repeatVScale: Math.max(2, Math.round((j - i) * 0.4)),
        });
        if (greenRunoff) greenRunoffParts.push(greenRunoff);

        const gravelSeg = buildRunoffSegmentRibbon(
          samples,
          Math.max(0, i - 2),
          Math.min(SAMPLES_COUNT - 1, j + 3),
          outSign,
          ROAD_HALF_WIDTH + 3.55,
          4.2,
          {
            outerWidthFn: (samp) => Math.max(2.2, samp.getBarrierHalfWidth(outSign) - (ROAD_HALF_WIDTH + 3.7)),
            innerYOff: 0.013,
            outerYOff: 0.013,
            repeatVScale: Math.max(3, Math.round((j - i) * 0.5)),
          }
        );
        if (gravelSeg) gravelParts.push(gravelSeg);
      }
      i = j;
    }
  }

  function mergeGeos(list) {
    if (!list.length) return null;
    const totalVerts = list.reduce((acc, g) => acc + g.attributes.position.count, 0);
    const totalIdx = list.reduce((acc, g) => acc + g.index.count, 0);
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const idx = new Uint32Array(totalIdx);

    let vOff = 0;
    let iOff = 0;
    for (const g of list) {
      const pAttr = g.attributes.position;
      const nAttr = g.attributes.normal;
      const uAttr = g.attributes.uv;
      pos.set(pAttr.array, vOff * 3);
      norm.set(nAttr.array, vOff * 3);
      uv.set(uAttr.array, vOff * 2);
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k += 1) {
        idx[iOff + k] = gi[k] + vOff;
      }
      vOff += pAttr.count;
      iOff += gi.length;
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setIndex(new THREE.BufferAttribute(idx, 1));
    return merged;
  }

  const kerbGeo = mergeGeos(kerbParts);
  const greenRunoffGeo = mergeGeos(greenRunoffParts);
  const gravelGeo = mergeGeos(gravelParts);

  function getNearestSample(x, z, hintIndex = -1) {
    let bestIdx = 0;
    let bestD2 = Infinity;
    if (hintIndex >= 0) {
      for (let offset = -36; offset <= 36; offset += 1) {
        const idx = (hintIndex + offset + samples.length) % samples.length;
        const p = samples[idx].point;
        const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
      if (bestD2 < 28 * 28) {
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

  /**
   * Classifies surface type under any world position (asphalt, kerb, runoff_green,
   * gravel, grass, pitlane) directly from spline offsets so tire physics match visuals.
   */
  function getSurfaceInfoAt(x, z, hintIndex = -1) {
    const nearest = getNearestSample(x, z, hintIndex);
    const s = nearest.sample;
    const dx = x - s.point.x;
    const dz = z - s.point.z;
    const signedLat = dx * s.right.x + dz * s.right.z;
    const absLat = Math.abs(signedLat);
    const sideSign = signedLat >= 0 ? 1 : -1;
    const barrierHW = s.getBarrierHalfWidth(sideSign);

    const onPitLaneApron = x > -106 && x < 118 && z > 118.8 && z < 129.0;
    if (onPitLaneApron) {
      return { surface: 'pitlane', offTrack: false, nearest, absLat, barrierHW };
    }
    if (absLat <= ROAD_HALF_WIDTH + 0.15) {
      return { surface: 'asphalt', offTrack: false, nearest, absLat, barrierHW };
    }
    if (absLat <= ROAD_HALF_WIDTH + 1.35 && s.curvature > 0.011) {
      return { surface: 'kerb', offTrack: false, nearest, absLat, barrierHW };
    }
    if (s.isGravelSide(sideSign) && absLat <= ROAD_HALF_WIDTH + 3.65) {
      return { surface: 'runoff_green', offTrack: true, nearest, absLat, barrierHW };
    }
    if (s.isGravelSide(sideSign) && absLat > ROAD_HALF_WIDTH + 3.65) {
      return { surface: 'gravel', offTrack: true, nearest, absLat, barrierHW };
    }
    return { surface: 'grass', offTrack: true, nearest, absLat, barrierHW };
  }

  function getGroundHeightAt(x, z, hintIndex = -1) {
    const nearest = getNearestSample(x, z, hintIndex);
    const minDist = Math.sqrt(nearest.distSq);
    if (isFlatPitOrBowlZone(x, z, preset.hasStadiumBowl)) {
      return z > 100 && z < 166 ? -0.06 : Math.max(-0.06, nearest.sample.point.y - 0.08);
    }
    return sampleTerrainHillHeight(x, z, minDist, nearest.sample.point.y, preset.hillAmplitude, {
      hasStadiumBowl: preset.hasStadiumBowl,
    });
  }

  return {
    trackId: preset.id,
    preset,
    curve,
    samples,
    pitSamples,
    pitLaneGeo,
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
    kerbGeo,
    greenRunoffGeo,
    gravelGeo,
    setStartLights() {},
    getNearestSample,
    getSurfaceInfoAt,
    getGroundHeightAt,
    getTrackSurfaceGeometryData() {
      return {
        roadPos: asphaltGeo.attributes.position.array,
        roadIdx: asphaltGeo.index.array,
        pitPos: pitLaneGeo.attributes.position.array,
        pitIdx: pitLaneGeo.index.array,
        vergePos: shoulderGeo.attributes.position.array,
        vergeIdx: shoulderGeo.index.array,
        kerbPos: kerbGeo?.attributes.position.array || null,
        kerbIdx: kerbGeo?.index.array || null,
        terrainPos: terrainGeo.attributes.position.array,
        terrainIdx: terrainGeo.index.array,
      };
    },
  };
}
