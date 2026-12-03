import * as THREE from 'three';

export const CAMERA_MODES = Object.freeze([
  { id: 'chase', label: 'CHASE CAM' },
  { id: 'hood', label: 'HOOD CAM' },
  { id: 'cockpit', label: 'COCKPIT CAM' },
]);

/**
 * Multi-mode motorsport camera controller:
 * 0 = Spring-damped Third-Person Chase Camera
 * 1 = Bonnet / Hood Camera
 * 2 = Interior Driver Cockpit Camera (visible steering wheel & front fenders)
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
    this._axisY = new THREE.Vector3(0, 1, 0);
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    return CAMERA_MODES[this.modeIndex];
  }

  getModeLabel() {
    return CAMERA_MODES[this.modeIndex].label;
  }

  snap(car) {
    this._computeTargets(car, 0, 0, false);
    this.currentPos.copy(this._desiredPos);
    this.currentLook.copy(this._desiredLook);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  _computeTargets(car, speed = 0, steerAngle = 0, boosting = false) {
    const speedRatio = Math.min(1, Math.abs(speed) / 65);
    const yaw = car.rotation.y;

    if (this.modeIndex === 1) {
      // Hood Camera (+Z forward)
      this._localOffset.set(0, 1.05, 0.58);
      this._localLook.set(steerAngle * 2.5, 0.85, 22);
    } else if (this.modeIndex === 2) {
      // Cockpit Camera (driver eye inside glass canopy)
      this._localOffset.set(-0.28, 1.02, -0.22);
      this._localLook.set(-0.22 + steerAngle * 2.2, 0.88, 22);
    } else {
      // Third-person Chase Camera (behind -Z, looking ahead +Z)
      const dist = 7.8 + speedRatio * 2.1 + (boosting ? 0.85 : 0);
      const height = 2.95 + speedRatio * 0.45;
      this._localOffset.set(-steerAngle * 0.9, height, -dist);
      this._localLook.set(steerAngle * 2.4, 1.05, 11 + speedRatio * 4);
    }

    this._localOffset.applyAxisAngle(this._axisY, yaw);
    this._localLook.applyAxisAngle(this._axisY, yaw);

    this._desiredPos.copy(car.position).add(this._localOffset);
    this._desiredLook.copy(car.position).add(this._localLook);

    const targetFov =
      this.modeIndex === 0
        ? 58 + speedRatio * 9 + (boosting ? 5 : 0)
        : 66 + speedRatio * 6 + (boosting ? 4 : 0);
    return targetFov;
  }

  update(car, dt, { speed = 0, steerAngle = 0, boosting = false } = {}) {
    const targetFov = this._computeTargets(car, speed, steerAngle, boosting);

    if (this.modeIndex === 0) {
      const posAlpha = 1 - Math.exp(-8.5 * dt);
      const lookAlpha = 1 - Math.exp(-13 * dt);
      this.currentPos.lerp(this._desiredPos, posAlpha);
      this.currentLook.lerp(this._desiredLook, lookAlpha);
    } else {
      // Tightly coupled interior/hood camera mount
      this.currentPos.copy(this._desiredPos);
      this.currentLook.lerp(this._desiredLook, 1 - Math.exp(-22 * dt));
    }

    const fovAlpha = 1 - Math.exp(-6 * dt);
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
