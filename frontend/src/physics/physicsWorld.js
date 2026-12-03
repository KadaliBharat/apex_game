import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { computeGearAndRpm } from './drivetrain.js';

export { computeGearAndRpm };

const GROUP_GROUND = 0x0001000f;
const GROUP_WALLS = 0x0002000f;
const GROUP_VEHICLE = 0x0004000f;
const WHEEL_RAY_MASK = 0x000f0001; // Membership all, raycasts hit ground bit 0 only

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpForward = new THREE.Vector3();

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
    const y0 = s.point.y - 0.8;
    const y1 = s.point.y + 3.0;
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
 * Fixed-60Hz Rapier3D physics world with Continuous Collision Detection (CCD),
 * beveled roundCuboid + cabin compound vehicle colliders, road/verge/terrain trimeshes,
 * Armco barrier walls, 4-wheel raycast suspension, gear-ratio torque, and Traction Control.
 */
export async function createPhysicsWorld(circuit) {
  await RAPIER.init();

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const vehicles = [];
  let tractionControl = true;

  // Fallback deep safety ground plane
  const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -1.25, 0));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(480, 1.0, 480)
      .setFriction(0.85)
      .setCollisionGroups(GROUP_GROUND),
    groundBody
  );

  // Track tarmac, shoulder verge & surrounding terrain trimeshes
  const trackBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const surf = circuit.getTrackSurfaceGeometryData();
  if (surf?.terrainPos && surf?.terrainIdx) {
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(surf.terrainPos), new Uint32Array(surf.terrainIdx))
        .setFriction(0.75)
        .setRestitution(0.02)
        .setCollisionGroups(GROUP_GROUND),
      trackBody
    );
  }
  if (surf?.vergePos && surf?.vergeIdx) {
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(surf.vergePos), new Uint32Array(surf.vergeIdx))
        .setFriction(0.88)
        .setRestitution(0.02)
        .setCollisionGroups(GROUP_GROUND),
      trackBody
    );
  }
  if (surf?.roadPos && surf?.roadIdx) {
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(surf.roadPos), new Uint32Array(surf.roadIdx))
        .setFriction(1.4)
        .setRestitution(0.02)
        .setCollisionGroups(GROUP_GROUND),
      trackBody
    );
  }

  // Inner & outer Armco barrier collision walls (low friction & low restitution prevent climbing or bounces)
  const wallBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  for (const side of [-1, 1]) {
    const wallMesh = buildBarrierWallTrimesh(circuit.samples, circuit.barrierHalfWidth - 0.15, side);
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(wallMesh.vertices, wallMesh.indices)
        .setFriction(0.08)
        .setRestitution(0.06)
        .setCollisionGroups(GROUP_WALLS),
      wallBody
    );
  }

  // Pit wall rigid barrier box
  const pitWallBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(6, 1.4, 118.4));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(54, 1.6, 0.5).setFriction(0.08).setRestitution(0.06).setCollisionGroups(GROUP_WALLS),
    pitWallBody
  );

  function addVehicle(carSpec, spawnSlot) {
    const startY = (spawnSlot.y ?? 0) + 0.06;
    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnSlot.x, startY, spawnSlot.z)
      .setRotation(yawToQuat(spawnSlot.yaw))
      .setLinearDamping(0.06)
      .setAngularDamping(0.65)
      .setCcdEnabled(true)
      .setCanSleep(false);

    const chassisBody = world.createRigidBody(rbDesc);

    // Beveled lower hull + upper greenhouse roof collider aligned to exact GLB body envelope
    const [hx, hy, hz] = carSpec.chassisHalfExtents || [1.10, 0.25, 2.34];
    const lowerDesc = RAPIER.ColliderDesc.roundCuboid(hx - 0.1, Math.min(0.22, hy), hz - 0.1, 0.1)
      .setTranslation(0, 0.45, 0)
      .setMass(carSpec.massKg)
      .setFriction(0.08)
      .setRestitution(0.04)
      .setCollisionGroups(GROUP_VEHICLE);
    world.createCollider(lowerDesc, chassisBody);

    const cabinDesc = RAPIER.ColliderDesc.roundCuboid(hx * 0.68, 0.18, hz * 0.42, 0.08)
      .setTranslation(0, 0.84, -0.06)
      .setMass(2)
      .setFriction(0.08)
      .setRestitution(0.04)
      .setCollisionGroups(GROUP_VEHICLE);
    world.createCollider(cabinDesc, chassisBody);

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
      eqSag,
      restLen,
      spawnSlot: { ...spawnSlot },
      steerAngle: 0,
      throttleInput: 0,
      nitro: 100,
      boosting: false,
      offTrack: false,
      gear: 1,
      rpm: 950,
      speedMs: 0,
      actualSpeedMs: 0,
      collisionImpact: 0,
      lastSampleIdx: 0,
      prevSpeedMs: 0,
      prevForwardSpeed: 0,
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
        const y = (pose.y ?? 0) + 0.06;
        chassisBody.setTranslation({ x: pose.x, y, z: pose.z }, true);
        chassisBody.setRotation(yawToQuat(pose.yaw), true);
        chassisBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
        chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
        this.controls.throttle = 0;
        this.controls.steer = 0;
        this.controls.handbrake = false;
        this.controls.nitro = false;
        this.throttleInput = 0;
        for (let i = 0; i < 4; i += 1) {
          vc.setWheelSteering(i, 0);
          vc.setWheelEngineForce(i, 0);
          vc.setWheelBrake(i, 0);
        }
        this.steerAngle = 0;
        this.speedMs = 0;
        this.prevForwardSpeed = 0;
        this.actualSpeedMs = 0;
        this.collisionImpact = 0;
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
      getWheelSuspensionOffsets() {
        const res = [];
        for (let i = 0; i < 4; i += 1) {
          const len = vc.wheelSuspensionLength(i);
          if (len === null || len === undefined || !vc.wheelIsInContact(i)) {
            res.push(-0.04);
          } else {
            res.push(Math.max(-0.09, Math.min(0.09, (this.restLen - this.eqSag) - len)));
          }
        }
        return res;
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

    const lv = chassisBody.linvel();
    _tmpVec.set(lv.x, lv.y, lv.z);
    const forwardSpeed = _tmpVec.dot(_tmpForward);
    const longAccel = (forwardSpeed - entry.prevForwardSpeed) / Math.max(0.008, dt);
    entry.prevForwardSpeed = forwardSpeed;
    entry.actualSpeedMs = _tmpVec.length();
    entry.speedMs = forwardSpeed;

    const nearest = circuit.getNearestSample(t.x, t.z, entry.lastSampleIdx);
    entry.lastSampleIdx = nearest.index;
    const latOffset = Math.hypot(t.x - nearest.sample.point.x, t.z - nearest.sample.point.z);
    const isOffTrack = latOffset > circuit.roadHalfWidth + 0.45;
    entry.offTrack = isOffTrack;

    // Speed-sensitive steering limit
    const speedRatio = Math.min(1, Math.abs(forwardSpeed) / 60);
    const maxSteer = 0.56 - speedRatio * 0.34;
    const targetSteer = controls.steer * maxSteer;
    const steerRate = 1 - Math.exp(-9.5 * dt);
    entry.steerAngle += (targetSteer - entry.steerAngle) * steerRate;
    vc.setWheelSteering(0, entry.steerAngle);
    vc.setWheelSteering(1, entry.steerAngle);

    const canBoost = controls.nitro && controls.throttle > 0.1 && entry.nitro > 1;
    entry.boosting = canBoost;
    if (canBoost) {
      entry.nitro = Math.max(0, entry.nitro - 24 * dt);
    } else {
      entry.nitro = Math.min(100, entry.nitro + 7.5 * dt);
    }

    const gearInfo = computeGearAndRpm(forwardSpeed, spec, canBoost);
    entry.gear = gearInfo.gear;
    entry.rpm = gearInfo.rpm;

    const gearIdx = typeof gearInfo.gear === 'number' ? gearInfo.gear : 1;
    const gearRatio = (spec.gearRatios && spec.gearRatios[gearIdx]) || 1.5;
    const ratioBoost = 0.72 + Math.min(0.42, gearRatio * 0.14);

    const boostMult = canBoost ? 1.24 : 1.0;
    const maxSpd = spec.maxSpeedMs * (isOffTrack ? 0.68 : 1.0) * (canBoost ? 1.08 : 1.0);
    const speedCapFactor = Math.max(0, 1 - Math.max(0, forwardSpeed - maxSpd * 0.74) / (maxSpd * 0.3));

    // Traction Control reduces wheelspin torque when steering sharply at power
    const lateralSlipDemand = Math.abs(entry.steerAngle) * Math.max(0, forwardSpeed / 30);
    const tcTorqueCut = tractionControl ? Math.max(0.76, 1 - lateralSlipDemand * 0.28) : 1.0;

    let driveForce = 0;
    let brakeImpulse = 0;

    if (controls.throttle > 0.05) {
      driveForce = spec.engineForce * controls.throttle * boostMult * ratioBoost * tcTorqueCut * speedCapFactor;
      entry.throttleInput = controls.throttle;
    } else if (controls.throttle < -0.05) {
      if (forwardSpeed > 1.6) {
        brakeImpulse = (spec.brakeForce || 90) * Math.abs(controls.throttle);
      } else {
        const revFactor = forwardSpeed > -16 ? 1 : 0;
        driveForce = -spec.engineForce * 0.44 * Math.abs(controls.throttle) * revFactor;
      }
      entry.throttleInput = controls.throttle;
    } else {
      entry.throttleInput = 0;
    }

    vc.setWheelEngineForce(0, driveForce * 0.35);
    vc.setWheelEngineForce(1, driveForce * 0.35);
    vc.setWheelEngineForce(2, driveForce * 0.65);
    vc.setWheelEngineForce(3, driveForce * 0.65);

    const frontBrake = brakeImpulse;
    const rearBrake = controls.handbrake ? (spec.brakeForce || 90) * 1.45 : brakeImpulse * 0.85;
    vc.setWheelBrake(0, frontBrake);
    vc.setWheelBrake(1, frontBrake);
    vc.setWheelBrake(2, rearBrake);
    vc.setWheelBrake(3, rearBrake);

    const baseSide = (spec.sideGrip || 3.1) * 0.44 * (isOffTrack ? 0.66 : 1.0);
    const rearGripScale = tractionControl ? 1.06 : 0.86;
    vc.setWheelSideFrictionStiffness(0, baseSide * 1.05);
    vc.setWheelSideFrictionStiffness(1, baseSide * 1.05);
    vc.setWheelSideFrictionStiffness(2, controls.handbrake ? baseSide * 0.32 : baseSide * rearGripScale);
    vc.setWheelSideFrictionStiffness(3, controls.handbrake ? baseSide * 0.32 : baseSide * rearGripScale);

    // Weight transfer approximation shifts grip forward during braking & rear during acceleration
    const weightTransfer = Math.max(-0.28, Math.min(0.28, longAccel * 0.018));
    const slipFront = Math.max(1.2, (isOffTrack ? 1.55 : 2.2) - weightTransfer);
    const slipRear = controls.handbrake
      ? 0.72
      : isOffTrack
        ? 1.55
        : (tractionControl ? 2.3 : 1.9) + weightTransfer;
    vc.setWheelFrictionSlip(0, slipFront);
    vc.setWheelFrictionSlip(1, slipFront);
    vc.setWheelFrictionSlip(2, slipRear);
    vc.setWheelFrictionSlip(3, slipRear);

    // Aerodynamic downforce + drag + rolling resistance
    const speedSq = lv.x * lv.x + lv.z * lv.z;
    const dragK = isOffTrack ? 1.5 : 0.36;
    const downforce = -(spec.downforceCoeff || 2.3) * speedSq;
    chassisBody.applyImpulse(
      {
        x: -lv.x * Math.sqrt(speedSq) * dragK * dt,
        y: downforce * dt,
        z: -lv.z * Math.sqrt(speedSq) * dragK * dt,
      },
      true
    );

    vc.updateVehicle(dt, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, WHEEL_RAY_MASK);
  }

  function stepFixed(dt = 1 / 60) {
    for (const v of vehicles) {
      const p = v.chassisBody.translation();
      const q = v.chassisBody.rotation();
      v.prevPos.set(p.x, p.y, p.z);
      v.prevQuat.set(q.x, q.y, q.z, q.w);
      v.prevSpeedMs = v.actualSpeedMs;
      applyVehicleControl(v, dt);
    }

    world.step();

    for (const v of vehicles) {
      const p = v.chassisBody.translation();
      const q = v.chassisBody.rotation();
      const lv = v.chassisBody.linvel();
      const av = v.chassisBody.angvel();

      // Update live post-step speed accurately from actual rigid body velocity
      const postSpeed = Math.hypot(lv.x, lv.y, lv.z);
      const speedDrop = v.prevSpeedMs - postSpeed;
      v.collisionImpact = speedDrop > 6.5 ? speedDrop : Math.max(0, v.collisionImpact - 18 * dt);
      v.actualSpeedMs = postSpeed;

      // Prevent collisions from launching cars skyward or inducing barrel-rolls
      const nearest = circuit.getNearestSample(p.x, p.z, v.lastSampleIdx);
      const trackY = nearest.sample.point.y;
      if (lv.y > 2.6 || Math.abs(av.x) > 1.8 || Math.abs(av.z) > 1.8) {
        v.chassisBody.setLinvel({ x: lv.x, y: Math.min(2.6, lv.y), z: lv.z }, true);
        v.chassisBody.setAngvel({ x: av.x * 0.45, y: av.y, z: av.z * 0.45 }, true);
      }

      // Auto-recover if car inverted or vaulted past barrier boundary
      const qTilt = q.x * q.x + q.z * q.z;
      const latDist = Math.hypot(p.x - nearest.sample.point.x, p.z - nearest.sample.point.z);
      if (qTilt > 0.24 || p.y < trackY - 2.0 || latDist > circuit.barrierHalfWidth + 4.0) {
        const s = nearest.sample;
        v.resetToPose({
          x: s.point.x,
          y: s.point.y + 0.08,
          z: s.point.z,
          yaw: Math.atan2(s.flatTangent.x, s.flatTangent.z),
        });
        continue;
      }

      v.currPos.set(p.x, p.y, p.z);
      v.currQuat.set(q.x, q.y, q.z, q.w);
    }
  }

  return {
    world,
    vehicles,
    setTractionControl(enabled) {
      tractionControl = Boolean(enabled);
      return tractionControl;
    },
    getTractionControl() {
      return tractionControl;
    },
    addVehicle,
    removeVehicle(entry) {
      const idx = vehicles.indexOf(entry);
      if (idx !== -1) vehicles.splice(idx, 1);
      if (entry?.vc) world.removeVehicleController(entry.vc);
      if (entry?.chassisBody) world.removeRigidBody(entry.chassisBody);
    },
    stepFixed,
    destroy() {
      world.free();
    },
  };
}
