import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { computeGearAndRpm } from './drivetrain.js';

export { computeGearAndRpm };

const GROUP_GROUND = 0x0001000f;
const GROUP_WALLS = 0x0002000f;
const GROUP_VEHICLE = 0x0004000f;
const WHEEL_RAY_MASK = 0x000f0001; // Membership all, hits ground bit 0 only

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();

function yawToQuat(yaw) {
  const half = yaw * 0.5;
  return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
}

function buildBarrierWallTrimesh(samples, halfWidth, sideSign) {
  const verts = [];
  const indices = [];
  const n = samples.length;

  for (let i = 0; i <= n; i += 1) {
    const s = samples[i % n];
    const x = s.point.x + s.right.x * sideSign * halfWidth;
    const z = s.point.z + s.right.z * sideSign * halfWidth;
    const y0 = s.point.y - 0.5;
    const y1 = s.point.y + 2.4;
    verts.push(x, y0, z, x, y1, z);
  }

  for (let i = 0; i < n; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (sideSign > 0) {
      indices.push(a, c, b, b, c, d);
    } else {
      indices.push(a, b, c, b, d, c);
    }
  }

  return {
    vertices: new Float32Array(verts),
    indices: new Uint32Array(indices),
  };
}

/**
 * Fixed-60Hz Rapier3D physics world with road/verge trimesh colliders,
 * continuous Armco barrier trimeshes, and 4-wheel raycast suspension controllers
 * for the player and all 5 AI opponents.
 */
export async function createPhysicsWorld(circuit) {
  await RAPIER.init();

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const vehicles = [];

  // Fallback flat safety ground beneath undulating circuit mesh
  const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -1.08, 0));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(460, 1.0, 460)
      .setFriction(0.85)
      .setCollisionGroups(GROUP_GROUND),
    groundBody
  );

  // Track tarmac & shoulder verge trimeshes
  const trackBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const surf = circuit.getTrackSurfaceGeometryData();
  if (surf?.roadPos && surf?.roadIdx) {
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(surf.roadPos), new Uint32Array(surf.roadIdx))
        .setFriction(1.35)
        .setRestitution(0.03)
        .setCollisionGroups(GROUP_GROUND),
      trackBody
    );
  }
  if (surf?.vergePos && surf?.vergeIdx) {
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(surf.vergePos), new Uint32Array(surf.vergeIdx))
        .setFriction(0.8)
        .setRestitution(0.05)
        .setCollisionGroups(GROUP_GROUND),
      trackBody
    );
  }

  // Armco inner & outer barrier collision walls
  const wallBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  for (const side of [-1, 1]) {
    const wallMesh = buildBarrierWallTrimesh(circuit.samples, circuit.barrierHalfWidth - 0.15, side);
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(wallMesh.vertices, wallMesh.indices)
        .setFriction(0.12)
        .setRestitution(0.28)
        .setCollisionGroups(GROUP_WALLS),
      wallBody
    );
  }

  // Pit wall rigid barrier box
  const pitWallBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(6, 1.2, 118.4));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(54, 1.4, 0.5).setFriction(0.15).setCollisionGroups(GROUP_WALLS),
    pitWallBody
  );

  function addVehicle(carSpec, spawnSlot) {
    const startY = (spawnSlot.y ?? 0) + 0.08;
    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnSlot.x, startY, spawnSlot.z)
      .setRotation(yawToQuat(spawnSlot.yaw))
      .setLinearDamping(0.06)
      .setAngularDamping(0.55)
      .canSleep(false);

    const chassisBody = world.createRigidBody(rbDesc);

    const [hx, hy, hz] = carSpec.chassisHalfExtents || [0.88, 0.28, 1.92];
    const colliderDesc = RAPIER.ColliderDesc.cuboid(hx, Math.min(0.26, hy), hz)
      .setTranslation(0, 0.44, 0)
      .setMass(carSpec.massKg)
      .setFriction(0.22)
      .setRestitution(0.14)
      .setCollisionGroups(GROUP_VEHICLE);
    world.createCollider(colliderDesc, chassisBody);

    const vc = world.createVehicleController(chassisBody);
    vc.indexUpAxis = 1;
    if ('setIndexForwardAxis' in vc) {
      vc.setIndexForwardAxis = 2;
    } else {
      vc.indexForwardAxis = 2;
    }

    const r = carSpec.wheelRadius || 0.36;
    const restLen = carSpec.suspensionRest || 0.28;
    const eqSag = 9.81 / (4 * (carSpec.suspensionStiffness || 42));
    const connY = r + restLen - eqSag;
    const halfTrack = carSpec.trackHalfWidth || 0.85;
    const halfWb = (carSpec.wheelBase || 2.68) * 0.5;

    const wheelPts = [
      { x: halfTrack, y: connY, z: halfWb },   // Front Left
      { x: -halfTrack, y: connY, z: halfWb },  // Front Right
      { x: halfTrack, y: connY, z: -halfWb },  // Rear Left
      { x: -halfTrack, y: connY, z: -halfWb }, // Rear Right
    ];

    const suspDir = { x: 0, y: -1, z: 0 };
    const axleCs = { x: -1, y: 0, z: 0 };

    wheelPts.forEach((pt, idx) => {
      vc.addWheel(pt, suspDir, axleCs, restLen, r);
      vc.setWheelMaxSuspensionTravel(idx, 0.22);
      vc.setWheelSuspensionStiffness(idx, carSpec.suspensionStiffness || 42);
      vc.setWheelSuspensionCompression(idx, carSpec.suspensionDamping || 4.4);
      vc.setWheelSuspensionRelaxation(idx, (carSpec.suspensionDamping || 4.4) * 1.15);
      vc.setWheelMaxSuspensionForce(idx, carSpec.massKg * 28);
      vc.setWheelFrictionSlip(idx, idx < 2 ? 2.15 : 2.25);
      vc.setWheelSideFrictionStiffness(idx, 1.0);
    });

    const entry = {
      spec: carSpec,
      chassisBody,
      vc,
      spawnSlot: { ...spawnSlot },
      steerAngle: 0,
      throttleInput: 0,
      nitro: 100,
      boosting: false,
      offTrack: false,
      gear: 1,
      rpm: 950,
      speedMs: 0,
      lastSampleIdx: 0,
      prevPos: new THREE.Vector3(spawnSlot.x, startY, spawnSlot.z),
      currPos: new THREE.Vector3(spawnSlot.x, startY, spawnSlot.z),
      prevQuat: new THREE.Quaternion(0, Math.sin(spawnSlot.yaw * 0.5), 0, Math.cos(spawnSlot.yaw * 0.5)),
      currQuat: new THREE.Quaternion(0, Math.sin(spawnSlot.yaw * 0.5), 0, Math.cos(spawnSlot.yaw * 0.5)),
      controls: { throttle: 0, steer: 0, handbrake: false, nitro: false },
      setControls(next) {
        this.controls.throttle = next.throttle ?? 0;
        this.controls.steer = next.steer ?? 0;
        this.controls.handbrake = Boolean(next.handbrake);
        this.controls.nitro = Boolean(next.nitro);
      },
      resetToPose(pose) {
        const y = (pose.y ?? 0) + 0.08;
        chassisBody.setTranslation({ x: pose.x, y, z: pose.z }, true);
        chassisBody.setRotation(yawToQuat(pose.yaw), true);
        chassisBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
        chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
        this.steerAngle = 0;
        this.speedMs = 0;
        this.nitro = 100;
        this.prevPos.set(pose.x, y, pose.z);
        this.currPos.set(pose.x, y, pose.z);
        const q = yawToQuat(pose.yaw);
        this.prevQuat.set(q.x, q.y, q.z, q.w);
        this.currQuat.set(q.x, q.y, q.z, q.w);
      },
      getInterpolatedPose(alpha, outPos, outQuat) {
        outPos.lerpVectors(this.prevPos, this.currPos, alpha);
        outQuat.slerpQuaternions(this.prevQuat, this.currQuat, alpha);
      },
      getWheelRotations() {
        return [
          vc.wheelRotation(0) ?? 0,
          vc.wheelRotation(1) ?? 0,
          vc.wheelRotation(2) ?? 0,
          vc.wheelRotation(3) ?? 0,
        ];
      },
    };

    vehicles.push(entry);
    return entry;
  }

  function applyVehicleControl(entry, dt) {
    const { chassisBody, vc, spec, controls } = entry;
    const t = chassisBody.translation();
    const r = chassisBody.rotation();
    _tmpQuat.set(r.x, r.y, r.z, r.w);
    _tmpForward.set(0, 0, 1).applyQuaternion(_tmpQuat).normalize();
    _tmpRight.set(1, 0, 0).applyQuaternion(_tmpQuat).normalize();

    const lv = chassisBody.linvel();
    _tmpVec.set(lv.x, lv.y, lv.z);
    const forwardSpeed = _tmpVec.dot(_tmpForward);
    entry.speedMs = forwardSpeed;

    // Check off-track surface traction (smooth road vs coarse verge)
    const nearest = circuit.getNearestSample(t.x, t.z, entry.lastSampleIdx);
    entry.lastSampleIdx = nearest.index;
    const latOffset = Math.hypot(t.x - nearest.sample.point.x, t.z - nearest.sample.point.z);
    const isOffTrack = latOffset > circuit.roadHalfWidth + 0.45;
    entry.offTrack = isOffTrack;

    // Speed-sensitive steering limit so high-speed racing stays planted & predictable
    const speedRatio = Math.min(1, Math.abs(forwardSpeed) / 60);
    const maxSteer = 0.56 - speedRatio * 0.34;
    const targetSteer = controls.steer * maxSteer;
    const steerRate = 1 - Math.exp(-9.5 * dt);
    entry.steerAngle += (targetSteer - entry.steerAngle) * steerRate;
    vc.setWheelSteering(0, entry.steerAngle);
    vc.setWheelSteering(1, entry.steerAngle);

    // Nitro boost pool
    const canBoost = controls.nitro && controls.throttle > 0.1 && entry.nitro > 1;
    entry.boosting = canBoost;
    if (canBoost) {
      entry.nitro = Math.max(0, entry.nitro - 24 * dt);
    } else {
      entry.nitro = Math.min(100, entry.nitro + 7.5 * dt);
    }

    const boostMult = canBoost ? 1.24 : 1.0;
    const maxSpd = spec.maxSpeedMs * (isOffTrack ? 0.68 : 1.0) * (canBoost ? 1.08 : 1.0);
    const speedCapFactor = Math.max(0, 1 - Math.max(0, forwardSpeed - maxSpd * 0.72) / (maxSpd * 0.32));

    let driveForce = 0;
    let brakeImpulse = 0;

    if (controls.throttle > 0.05) {
      // Forward acceleration curve with AWD/RWD traction feel
      const torqueCurve = 0.78 + 0.22 * (1 - speedRatio);
      driveForce = spec.engineForce * controls.throttle * boostMult * torqueCurve * speedCapFactor;
      entry.throttleInput = controls.throttle;
    } else if (controls.throttle < -0.05) {
      if (forwardSpeed > 1.8) {
        brakeImpulse = (spec.brakeForce || 90) * Math.abs(controls.throttle);
      } else {
        // Reverse gear
        const revFactor = forwardSpeed > -16 ? 1 : 0;
        driveForce = -spec.engineForce * 0.42 * Math.abs(controls.throttle) * revFactor;
      }
      entry.throttleInput = controls.throttle;
    } else {
      entry.throttleInput = 0;
    }

    // Apply RWD primary + subtle front bias (65% rear / 35% front) for crisp planted acceleration
    vc.setWheelEngineForce(0, driveForce * 0.35);
    vc.setWheelEngineForce(1, driveForce * 0.35);
    vc.setWheelEngineForce(2, driveForce * 0.65);
    vc.setWheelEngineForce(3, driveForce * 0.65);

    // Brakes & Handbrake drift tuning
    const frontBrake = brakeImpulse;
    const rearBrake = controls.handbrake ? (spec.brakeForce || 90) * 1.45 : brakeImpulse * 0.85;
    vc.setWheelBrake(0, frontBrake);
    vc.setWheelBrake(1, frontBrake);
    vc.setWheelBrake(2, rearBrake);
    vc.setWheelBrake(3, rearBrake);

    const baseSide = (spec.sideGrip || 3.1) * 0.42 * (isOffTrack ? 0.68 : 1.0);
    vc.setWheelSideFrictionStiffness(0, baseSide * 1.05);
    vc.setWheelSideFrictionStiffness(1, baseSide * 1.05);
    vc.setWheelSideFrictionStiffness(2, controls.handbrake ? baseSide * 0.32 : baseSide);
    vc.setWheelSideFrictionStiffness(3, controls.handbrake ? baseSide * 0.32 : baseSide);

    const slipFront = isOffTrack ? 1.55 : 2.15;
    const slipRear = controls.handbrake ? 0.72 : isOffTrack ? 1.55 : 2.22;
    vc.setWheelFrictionSlip(0, slipFront);
    vc.setWheelFrictionSlip(1, slipFront);
    vc.setWheelFrictionSlip(2, slipRear);
    vc.setWheelFrictionSlip(3, slipRear);

    // Aerodynamic downforce + quadratic drag + mild off-track rolling resistance
    const speedSq = lv.x * lv.x + lv.z * lv.z;
    const dragK = isOffTrack ? 1.45 : 0.36;
    const downforce = -(spec.downforceCoeff || 2.3) * speedSq;
    chassisBody.applyImpulse(
      {
        x: -lv.x * Math.sqrt(speedSq) * dragK * dt,
        y: downforce * dt,
        z: -lv.z * Math.sqrt(speedSq) * dragK * dt,
      },
      true
    );

    // Anti-flip roll recovery guard if car ever gets airborne sideways
    if (_tmpQuat.x * _tmpQuat.x + _tmpQuat.z * _tmpQuat.z > 0.25) {
      const yaw = Math.atan2(_tmpForward.x, _tmpForward.z);
      entry.resetToPose({
        x: nearest.sample.point.x,
        y: nearest.sample.point.y + 0.12,
        z: nearest.sample.point.z,
        yaw,
      });
    }

    const gearInfo = computeGearAndRpm(forwardSpeed, spec, canBoost);
    entry.gear = gearInfo.gear;
    entry.rpm = gearInfo.rpm;

    vc.updateVehicle(dt, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, WHEEL_RAY_MASK);
  }

  function stepFixed(dt = 1 / 60) {
    for (const v of vehicles) {
      const p = v.chassisBody.translation();
      const q = v.chassisBody.rotation();
      v.prevPos.set(p.x, p.y, p.z);
      v.prevQuat.set(q.x, q.y, q.z, q.w);
      applyVehicleControl(v, dt);
    }

    world.step();

    for (const v of vehicles) {
      const p = v.chassisBody.translation();
      const q = v.chassisBody.rotation();
      v.currPos.set(p.x, p.y, p.z);
      v.currQuat.set(q.x, q.y, q.z, q.w);
    }
  }

  return {
    world,
    vehicles,
    addVehicle,
    removeVehicle(entry) {
      const idx = vehicles.indexOf(entry);
      if (idx !== -1) vehicles.splice(idx, 1);
      if (entry?.vc) entry.vc.free();
      if (entry?.chassisBody) world.removeRigidBody(entry.chassisBody);
    },
    stepFixed,
    destroy() {
      for (const v of vehicles) {
        if (v.vc) v.vc.free();
      }
      world.free();
    },
  };
}
