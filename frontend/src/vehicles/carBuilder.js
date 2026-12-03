import * as THREE from 'three';
import { getCarSpec } from './carSpecs.js';

/**
 * Procedural realistic PBR sports car builder (+Z forward).
 * Sculpted compound fender & hood bodywork with an open greenhouse framed by A/C-pillars,
 * tinted glass windows revealing dual bucket seats & rotating steering wheel,
 * carbon splitters/wings, 8-spoke alloy wheels with brake discs & calipers,
 * LED headlights, and reactive brake-light brightness.
 */

function createLowerChassisGeometry(halfLen, width) {
  // Sculpted lower body from nose splitter up to bonnet & beltline, leaving cabin open above y=0.72
  const s = new THREE.Shape();
  s.moveTo(-halfLen + 0.08, 0.22);
  s.lineTo(halfLen - 0.12, 0.22);
  s.quadraticCurveTo(halfLen + 0.06, 0.34, halfLen - 0.08, 0.48); // Front aero nose
  s.quadraticCurveTo(halfLen * 0.52, 0.7, 0.45, 0.74); // Sculpted bonnet cowl
  s.lineTo(-0.98, 0.76); // Open cockpit beltline sill
  s.lineTo(-halfLen + 0.05, 0.79); // Rear deck & ducktail
  s.lineTo(-halfLen - 0.03, 0.36); // Rear valance
  s.closePath();

  const innerW = width - 0.14;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: 0.065,
    bevelSize: 0.055,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -innerW * 0.5);
  geo.rotateY(-Math.PI * 0.5); // +X -> +Z forward
  geo.computeVertexNormals();
  return geo;
}

function createSculptedSideFender(width, halfLen) {
  const f = new THREE.Shape();
  f.moveTo(-halfLen + 0.18, 0.26);
  f.lineTo(-halfLen + 0.32, 0.68);
  f.quadraticCurveTo(0, 0.77, halfLen - 0.24, 0.56);
  f.lineTo(halfLen - 0.12, 0.26);
  f.closePath();

  const geo = new THREE.ExtrudeGeometry(f, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildAlloyWheel(radius, width, chromeMat, carbonMat, rubberMat) {
  const spinGroup = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 26);
  tireGeo.rotateZ(Math.PI * 0.5);
  const tire = new THREE.Mesh(tireGeo, rubberMat);
  tire.castShadow = true;
  spinGroup.add(tire);

  const sidewallGeo = new THREE.CylinderGeometry(radius * 0.85, radius * 0.85, width + 0.015, 22);
  sidewallGeo.rotateZ(Math.PI * 0.5);
  spinGroup.add(new THREE.Mesh(sidewallGeo, carbonMat));

  const rimGeo = new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, width + 0.024, 20);
  rimGeo.rotateZ(Math.PI * 0.5);
  spinGroup.add(new THREE.Mesh(rimGeo, chromeMat));

  const barrelInner = new THREE.CylinderGeometry(radius * 0.59, radius * 0.59, width + 0.028, 20);
  barrelInner.rotateZ(Math.PI * 0.5);
  spinGroup.add(new THREE.Mesh(barrelInner, carbonMat));

  const spokeGeo = new THREE.BoxGeometry(width + 0.032, radius * 1.15, 0.048);
  for (let i = 0; i < 4; i += 1) {
    const spoke = new THREE.Mesh(spokeGeo, chromeMat);
    spoke.rotation.x = (i * Math.PI) / 4;
    spinGroup.add(spoke);
  }

  const discGeo = new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width * 0.35, 16);
  discGeo.rotateZ(Math.PI * 0.5);
  const disc = new THREE.Mesh(
    discGeo,
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.25 })
  );
  spinGroup.add(disc);

  return spinGroup;
}

export function createSportsCar(carId = 'apex-gtr', options = {}) {
  const spec = getCarSpec(carId);
  const color = typeof options.color === 'number' ? options.color : spec.defaultColor;
  const flakeNormal = options.flakeNormalMap || null;

  const car = new THREE.Group();
  car.name = `Car_${spec.id}`;

  const bodyPivot = new THREE.Group();
  car.add(bodyPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.46,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    normalMap: flakeNormal,
    normalScale: new THREE.Vector2(0.08, 0.08),
    envMapIntensity: 1.5,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x15181f,
    metalness: 0.24,
    roughness: 0.42,
    envMapIntensity: 0.95,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.94,
    roughness: 0.14,
    envMapIntensity: 1.6,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.88,
    metalness: 0.04,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x111f2e,
    metalness: 0.08,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.85,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfff7e6,
    emissiveIntensity: 1.25,
    roughness: 0.1,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e1e,
    emissiveIntensity: 0.8,
    roughness: 0.15,
  });

  const halfLen = spec.length * 0.5;
  const halfW = spec.width * 0.5;
  const roofW = spec.width * 0.64;

  // 1. Sculpted Lower Chassis & Wide Haunches
  const shellMesh = new THREE.Mesh(
    createSculptedSideFender(spec.width - 0.08, halfLen),
    paintMat
  );
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  bodyPivot.add(shellMesh);

  const lowerBody = new THREE.Mesh(
    createLowerChassisGeometry(halfLen, spec.width * 0.78),
    paintMat
  );
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  bodyPivot.add(lowerBody);

  // 2. Open Greenhouse Roof Panel + Slim A-Pillars & C-Pillars
  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.055, 1.08), paintMat);
  roofMesh.position.set(0, 1.15, -0.44);
  roofMesh.castShadow = true;
  bodyPivot.add(roofMesh);

  // Front A-Pillars (+0.44 -> +0.08, y: 0.72 -> 1.15)
  const aPillarGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.59, 8);
  for (const sx of [-(roofW * 0.48), roofW * 0.48]) {
    const ap = new THREE.Mesh(aPillarGeo, carbonMat);
    ap.position.set(sx, 0.94, 0.27);
    ap.rotation.x = -0.68;
    ap.castShadow = true;
    bodyPivot.add(ap);
  }

  // Rear C-Pillars (-0.94 -> -1.48, y: 1.15 -> 0.78)
  const cPillarGeo = new THREE.CylinderGeometry(0.038, 0.045, 0.66, 8);
  for (const sx of [-(roofW * 0.48), roofW * 0.48]) {
    const cp = new THREE.Mesh(cPillarGeo, paintMat);
    cp.position.set(sx, 0.96, -1.2);
    cp.rotation.x = 0.94;
    cp.castShadow = true;
    bodyPivot.add(cp);
  }

  // 3. Flush Raked Windshield, Rear Glass & Side Glass Panels
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(roofW * 0.94, 0.58), glassMat);
  windshield.position.set(0, 0.95, 0.27);
  windshield.rotation.x = -0.78;
  bodyPivot.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(roofW * 0.92, 0.64), glassMat);
  rearGlass.position.set(0, 0.97, -1.19);
  rearGlass.rotation.x = 0.95;
  bodyPivot.add(rearGlass);

  const sideWinGeo = new THREE.PlaneGeometry(1.12, 0.38);
  for (const sx of [-(roofW * 0.5), roofW * 0.5]) {
    const sw = new THREE.Mesh(sideWinGeo, glassMat);
    sw.position.set(sx, 0.96, -0.45);
    sw.rotation.y = Math.PI * 0.5;
    bodyPivot.add(sw);
  }

  // 4. Visible Cockpit Interior (Bucket Seats, Dash Cowl & Rotating Steering Wheel)
  const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(roofW * 0.9, 0.06, 1.3), carbonMat);
  interiorFloor.position.set(0, 0.44, -0.35);
  bodyPivot.add(interiorFloor);

  const seatGeo = new THREE.BoxGeometry(0.36, 0.46, 0.36);
  for (const sx of [-0.28, 0.28]) {
    const seat = new THREE.Mesh(seatGeo, carbonMat);
    seat.position.set(sx, 0.74, -0.52);
    seat.rotation.x = -0.16;
    bodyPivot.add(seat);
  }
  const dash = new THREE.Mesh(new THREE.BoxGeometry(roofW * 0.92, 0.16, 0.3), carbonMat);
  dash.position.set(0, 0.79, 0.28);
  bodyPivot.add(dash);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.28, 0.86, 0.08);
  steeringWheel.rotation.x = 0.36;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.02, 8, 18), carbonMat);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 10), chromeMat);
  wheelHub.rotation.x = Math.PI * 0.5;
  steeringWheel.add(wheelRim, wheelHub);
  bodyPivot.add(steeringWheel);

  // 5. Carbon Front Aero Splitter, Side Skirts, Rear Diffuser & GT Wing
  const frontSplitter = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.06, 0.07, 0.34),
    carbonMat
  );
  frontSplitter.position.set(0, 0.21, halfLen - 0.02);
  frontSplitter.castShadow = true;

  const sideSkirts = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.04, 0.08, spec.length * 0.62),
    carbonMat
  );
  sideSkirts.position.set(0, 0.21, 0);

  const rearDiffuser = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.94, 0.16, 0.26),
    carbonMat
  );
  rearDiffuser.position.set(0, 0.24, -halfLen + 0.04);

  const frontGrille = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.56, 0.18, 0.08),
    carbonMat
  );
  frontGrille.position.set(0, 0.34, halfLen + 0.01);
  bodyPivot.add(frontSplitter, sideSkirts, rearDiffuser, frontGrille);

  if (spec.wingStyle !== 'lip') {
    const wingY = spec.wingStyle === 'gt-tall' ? 1.15 : spec.wingStyle === 'gt-swan' ? 1.05 : 0.94;
    for (const wx of [-0.48, 0.48]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, wingY - 0.72, 0.24), carbonMat);
      pylon.position.set(wx, 0.72 + (wingY - 0.72) * 0.5, -halfLen + 0.22);
      bodyPivot.add(pylon);
    }
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.94, 0.05, 0.34), carbonMat);
    wingBlade.position.set(0, wingY, -halfLen + 0.16);
    wingBlade.rotation.x = -0.1;
    wingBlade.castShadow = true;
    bodyPivot.add(wingBlade);
  }

  // 6. Chrome Exhaust Tips
  const exGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.22, 12);
  exGeo.rotateX(Math.PI * 0.5);
  const exPositions =
    spec.exhaustCount === 4 ? [-0.52, -0.36, 0.36, 0.52] : [-0.42, 0.42];
  for (const ex of exPositions) {
    const tip = new THREE.Mesh(exGeo, chromeMat);
    tip.position.set(ex, 0.26, -halfLen - 0.04);
    bodyPivot.add(tip);
  }

  // 7. LED Headlights (+Z) & Taillight Bars (-Z)
  const headGeo = new THREE.BoxGeometry(0.32, 0.09, 0.1);
  for (const sx of [-halfW * 0.68, halfW * 0.68]) {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(sx, 0.44, halfLen - 0.02);
    hl.rotation.y = sx > 0 ? -0.14 : 0.14;
    bodyPivot.add(hl);
  }
  const tailGeo = new THREE.BoxGeometry(0.42, 0.08, 0.08);
  for (const sx of [-halfW * 0.62, halfW * 0.62]) {
    const tl = new THREE.Mesh(tailGeo, taillightMat);
    tl.position.set(sx, 0.62, -halfLen + 0.01);
    bodyPivot.add(tl);
  }

  // 8. Side Wing Mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.09, 0.14);
  for (const sx of [-(halfW - 0.04), halfW - 0.04]) {
    const mir = new THREE.Mesh(mirrorGeo, carbonMat);
    mir.position.set(sx, 0.78, 0.38);
    bodyPivot.add(mir);
  }

  // 9. Four Detailed Alloy Wheels with Steering Hubs & Red Calipers
  const wheelRadius = 0.36 * spec.wheelScale;
  const wheelWidth = 0.3;
  const trackX = halfW - 0.06;
  const frontZ = halfLen - 0.76;
  const rearZ = -halfLen + 0.76;

  const steerPivots = [];
  const wheelMeshes = [];
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const caliperGeo = new THREE.BoxGeometry(0.12, 0.16, 0.2);

  for (const wc of [
    { x: -trackX, z: frontZ, front: true, left: true },
    { x: trackX, z: frontZ, front: true, left: false },
    { x: -trackX, z: rearZ, front: false, left: true },
    { x: trackX, z: rearZ, front: false, left: false },
  ]) {
    const hubPivot = new THREE.Group();
    hubPivot.position.set(wc.x, wheelRadius, wc.z);

    const wheel = buildAlloyWheel(wheelRadius, wheelWidth, chromeMat, carbonMat, rubberMat);
    hubPivot.add(wheel);

    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(wc.left ? 0.08 : -0.08, 0.03, -0.14);
    hubPivot.add(caliper);

    car.add(hubPivot);
    if (wc.front) steerPivots.push(hubPivot);
    wheelMeshes.push(wheel);
  }

  // 10. Ground Contact Shadow under Chassis
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.35, spec.length * 1.18),
    new THREE.MeshBasicMaterial({
      color: 0x05080f,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  car.add(contactShadow);

  car.userData = {
    spec,
    bodyPivot,
    steerPivots,
    wheelMeshes,
    wheelRadius,
    steeringWheel,
    paintMat,
    taillightMat,
    headlightMat,
    roll: 0,
    pitch: 0,
  };
  return car;
}

/**
 * Animates wheel spin, front hub steering, interior steering wheel rotation,
 * suspension body roll & pitch, and brake-light brightness.
 */
export function updateCarVisual(car, { dt, speed, steerAngle, accel, braking }) {
  const d = car.userData;
  if (!d) return;

  const spinDelta = (speed / Math.max(0.2, d.wheelRadius)) * dt;
  for (const w of d.wheelMeshes) {
    w.rotation.x += spinDelta;
  }
  for (const pivot of d.steerPivots) {
    pivot.rotation.y = steerAngle;
  }
  if (d.steeringWheel) {
    d.steeringWheel.rotation.z = -steerAngle * 2.2;
  }

  const speedNorm = Math.min(1, Math.abs(speed) / 40);
  const targetRoll = -steerAngle * speedNorm * 0.1;
  const targetPitch = Math.max(-0.045, Math.min(0.045, -accel * 0.0018));
  const alpha = Math.min(1, dt * 10);

  d.roll += (targetRoll - d.roll) * alpha;
  d.pitch += (targetPitch - d.pitch) * alpha;
  d.bodyPivot.rotation.z = d.roll;
  d.bodyPivot.rotation.x = d.pitch;

  if (d.taillightMat) {
    d.taillightMat.emissiveIntensity = braking ? 3.2 : 0.8;
  }
}
