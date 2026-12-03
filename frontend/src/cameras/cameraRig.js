import * as THREE from 'three';

export const CAMERA_MODES = Object.freeze([
  { id: 'chase', label: 'CHASE CAM' },
  { id: 'hood', label: 'HOOD CAM' },
  { id: 'cockpit', label: 'COCKPIT CAM' },
]);

/**
 * Multi-mode motorsport camera controller:
 * 0 = Spring-damped Third-Person Chase Camera with speed-sensitive look-ahead & FOV
 * 1 = Bonnet / Hood Camera
 * 2 = Interior Driver Cockpit Camera (calibrated per car geometry)
 * + Smooth turntable orbit mode for Menu & Garage inspection
 */
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.modeIndex = 0;
    this.currentPos = new THREE.Vector3();
    this.currentLook = new THREE.Vector3();
    this.currentFov = 58;
    this._localOffset = new THREE.Vector3();
    this._localLook = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    return CAMERA_MODES[this.modeIndex];
  }

  setMode(idx) {
    if (idx >= 0 && idx < CAMERA_MODES.length) {
      this.modeIndex = idx;
    }
    return CAMERA_MODES[this.modeIndex];
  }

  getModeLabel() {
    return CAMERA_MODES[this.modeIndex].label;
  }

  snap(car, getGroundHeightAt = null) {
    this._computeTargets(car, 0, 0, false, getGroundHeightAt);
    this.currentPos.copy(this._desiredPos);
    this.currentLook.copy(this._desiredLook);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  _computeTargets(car, speed = 0, steerAngle = 0, boosting = false, getGroundHeightAt = null) {
    const speedRatio = Math.min(1, Math.abs(speed) / 70);
    const isConcept = car.userData?.spec?.modelFormat === 'glb-carconcept';

    if (this.modeIndex === 1) {
      // Hood Camera (+Z forward)
      this._localOffset.set(0, isConcept ? 1.04 : 1.02, 0.56);
      this._localLook.set(steerAngle * 2.4, 0.85, 24);
    } else if (this.modeIndex === 2) {
      // Cockpit Camera inside canopy
      const eyeX = isConcept ? 0.0 : -0.32;
      const eyeY = isConcept ? 0.94 : 0.96;
      const eyeZ = isConcept ? 0.25 : -0.18;
      this._localOffset.set(eyeX, eyeY, eyeZ);
      this._localLook.set(eyeX * 0.75 + steerAngle * 2.2, 0.86, 24);
    } else {
      // Third-person Chase Camera (behind -Z, looking ahead +Z)
      const dist = 7.4 + speedRatio * 2.0 + (boosting ? 0.9 : 0);
      const height = 2.68 + speedRatio * 0.42;
      this._localOffset.set(-steerAngle * 0.85, height, -dist);
      this._localLook.set(steerAngle * 2.2, 1.08, 12 + speedRatio * 5);
    }

    this._quat.copy(car.quaternion);
    this._localOffset.applyQuaternion(this._quat);
    this._localLook.applyQuaternion(this._quat);

    this._desiredPos.copy(car.position).add(this._localOffset);
    this._desiredLook.copy(car.position).add(this._localLook);

    // Prevent chase/bumper cameras from ever clipping below track or hillside terrain
    const groundY = getGroundHeightAt ? getGroundHeightAt(this._desiredPos.x, this._desiredPos.z) : car.position.y;
    const minY = this.modeIndex === 0 ? Math.max(car.position.y + 0.65, groundY + 0.95) : car.position.y + 0.55;
    this._desiredPos.y = Math.max(minY, this._desiredPos.y);

    return this.modeIndex === 0
      ? 58 + speedRatio * 10 + (boosting ? 5.5 : 0)
      : 66 + speedRatio * 6 + (boosting ? 4 : 0);
  }

  updateMenuOrbit(car, time) {
    // Center hero car in open middle stage cleanly above bottom showroom dock
    const ang = -0.82 + Math.sin(time * 0.26) * 0.36;
    const rad = 5.4;
    this._desiredPos.set(
      car.position.x + Math.cos(ang) * rad,
      car.position.y + 1.42 + Math.sin(time * 0.5) * 0.10,
      car.position.z + Math.sin(ang) * rad
    );
    this._desiredLook.set(car.position.x, car.position.y + 0.22, car.position.z);

    this.currentPos.lerp(this._desiredPos, 0.08);
    this.currentLook.lerp(this._desiredLook, 0.12);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    if (Math.abs(this.camera.fov - 48) > 0.05) {
      this.currentFov = 48;
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
    }
  }

  updateMenuOverhead(time) {
    // High panoramic aerial orbit showcasing entire Grand Prix circuit & stadium bowls
    const ang = -0.55 + time * 0.08;
    const rad = 248;
    this._desiredPos.set(Math.cos(ang) * rad, 178, -36 + Math.sin(ang) * rad);
    this._desiredLook.set(0, 4, -40);

    this.currentPos.lerp(this._desiredPos, 0.06);
    this.currentLook.lerp(this._desiredLook, 0.08);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    if (Math.abs(this.camera.fov - 54) > 0.05) {
      this.currentFov = 54;
      this.camera.fov = 54;
      this.camera.updateProjectionMatrix();
    }
  }

  update(car, dt, { speed = 0, steerAngle = 0, boosting = false, getGroundHeightAt = null } = {}) {
    const targetFov = this._computeTargets(car, speed, steerAngle, boosting, getGroundHeightAt);

    if (this.modeIndex === 0) {
      const posAlpha = 1 - Math.exp(-9.5 * dt);
      const lookAlpha = 1 - Math.exp(-14.5 * dt);
      this.currentPos.lerp(this._desiredPos, posAlpha);
      this.currentLook.lerp(this._desiredLook, lookAlpha);
    } else {
      this.currentPos.copy(this._desiredPos);
      this.currentLook.lerp(this._desiredLook, 1 - Math.exp(-24 * dt));
    }

    const fovAlpha = 1 - Math.exp(-6.5 * dt);
    const nextFov = this.currentFov + (targetFov - this.currentFov) * fovAlpha;
    if (Math.abs(nextFov - this.camera.fov) > 0.03) {
      this.currentFov = nextFov;
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
}
