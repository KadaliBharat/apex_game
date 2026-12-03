import * as THREE from 'three';

/**
 * Responsive Phase 1 circuit drive controller (+Z car forward axis),
 * tracking speed, 6-speed gear ratios, simulated engine RPM, wheel steering,
 * and smooth track barrier containment (replaced by Rapier3D physics in Phase 2).
 */
export class DrivePreviewController {
  constructor(car, spawnSlot, circuit) {
    this.car = car;
    this.spawnSlot = spawnSlot;
    this.circuit = circuit;

    this.speed = 0;
    this.accel = 0;
    this.steerAngle = 0;
    this.gear = '1';
    this.rpmNorm = 0.14;
    this.isBraking = false;
    this.isBoosting = false;

    this._forward = new THREE.Vector3();
    this.reset();
  }

  reset() {
    this.car.position.set(this.spawnSlot.x, 0, this.spawnSlot.z);
    this.car.rotation.set(0, this.spawnSlot.yaw, 0);
    this.speed = 0;
    this.accel = 0;
    this.steerAngle = 0;
    this.gear = '1';
    this.rpmNorm = 0.14;
    this.isBraking = false;
    this.isBoosting = false;
  }

  update(dt, input) {
    const spec = this.car.userData?.spec || { maxSpeedMs: 74, accelRate: 24 };
    const topSpeed = input.nitro ? spec.maxSpeedMs * 1.15 : spec.maxSpeedMs;
    const reverseTop = -14;

    const prevSpeed = this.speed;
    let targetSpeed = this.speed;
    let dampLambda = 0.85;

    if (input.handbrake) {
      targetSpeed = 0;
      dampLambda = 4.6;
    } else if (input.throttle > 0) {
      targetSpeed = topSpeed;
      dampLambda = input.nitro ? 1.45 : 1.05;
    } else if (input.throttle < 0) {
      if (this.speed > 1.2) {
        targetSpeed = 0;
        dampLambda = 4.2;
      } else {
        targetSpeed = reverseTop;
        dampLambda = 2.4;
      }
    } else {
      targetSpeed = 0;
      dampLambda = 0.55;
    }

    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, dampLambda, dt);
    if (Math.abs(this.speed) < 0.04 && input.throttle === 0) {
      this.speed = 0;
    }
    this.accel = (this.speed - prevSpeed) / Math.max(0.001, dt);

    this.isBraking = input.handbrake || (input.throttle < 0 && this.speed > 0.5);
    this.isBoosting = Boolean(input.nitro && input.throttle > 0 && this.speed > 5);

    // Speed-sensitive steering response
    const targetSteer = input.steer * 0.44;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 11, dt);

    const speedTurnScale = Math.min(1, Math.abs(this.speed) / 7) * (1 - Math.min(0.45, Math.abs(this.speed) / 95));
    const turnDir = this.speed >= -0.2 ? 1 : -1;
    const handbrakeDrift = input.handbrake ? 1.25 : 1.0;
    this.car.rotation.y +=
      this.steerAngle * 3.1 * speedTurnScale * turnDir * handbrakeDrift * dt;

    // Advance car forward along local +Z
    this._forward.set(Math.sin(this.car.rotation.y), 0, Math.cos(this.car.rotation.y));
    this.car.position.addScaledVector(this._forward, this.speed * dt);

    // Keep car cleanly inside the Armco track corridor
    this._constrainToCircuit();

    // Update 6-speed transmission telemetry
    const kmh = Math.abs(this.speed) * 3.6;
    if (this.speed < -0.5) {
      this.gear = 'R';
      this.rpmNorm = Math.min(0.88, 0.2 + kmh / 60);
    } else if (kmh < 2) {
      this.gear = 'N';
      this.rpmNorm = 0.14 + (input.throttle > 0 ? 0.25 : 0);
    } else {
      const thresholds = [48, 88, 128, 168, 212, 290];
      let g = 1;
      for (let i = 0; i < thresholds.length; i += 1) {
        if (kmh > thresholds[i] && i < 5) g = i + 2;
      }
      this.gear = String(g);
      const minG = g === 1 ? 0 : thresholds[g - 2];
      const maxG = thresholds[g - 1];
      this.rpmNorm = Math.max(0.24, Math.min(0.98, 0.25 + ((kmh - minG) / Math.max(20, maxG - minG)) * 0.72));
    }

    return {
      speedMs: this.speed,
      speedKmh: Math.round(kmh),
      accel: this.accel,
      steerAngle: this.steerAngle,
      gear: this.gear,
      rpmNorm: this.rpmNorm,
      braking: this.isBraking,
      boosting: this.isBoosting,
    };
  }

  _constrainToCircuit() {
    const samples = this.circuit.samples;
    const maxOffset = this.circuit.barrierHalfWidth - 1.35;
    const px = this.car.position.x;
    const pz = this.car.position.z;

    let nearest = samples[0];
    let minDistSq = Infinity;
    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i];
      const dSq = (px - s.point.x) ** 2 + (pz - s.point.z) ** 2;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        nearest = s;
      }
    }

    // Refine with adjacent sample neighbor
    const idx = nearest.index;
    const prev = samples[(idx - 1 + samples.length) % samples.length];
    const next = samples[(idx + 1) % samples.length];
    for (const cand of [prev, next]) {
      const dSq = (px - cand.point.x) ** 2 + (pz - cand.point.z) ** 2;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        nearest = cand;
      }
    }

    const dx = px - nearest.point.x;
    const dz = pz - nearest.point.z;
    const signedOffset = dx * nearest.right.x + dz * nearest.right.z;

    if (Math.abs(signedOffset) > maxOffset) {
      const clampOff = Math.sign(signedOffset) * maxOffset;
      const push = signedOffset - clampOff;
      this.car.position.x -= nearest.right.x * push;
      this.car.position.z -= nearest.right.z * push;
      this.speed *= 0.88;
    }
  }
}
