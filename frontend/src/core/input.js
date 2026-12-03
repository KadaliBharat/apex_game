/**
 * Keyboard input state for Phase 1 circuit driving preview:
 * WASD/Arrows steer & throttle, Space handbrake, Shift nitro preview,
 * C switch camera, R reset vehicle, F3 FPS counter toggle.
 */
export class InputController {
  constructor(handlers = {}) {
    this.keys = new Set();
    this.handlers = handlers;

    this._onKeyDown = (event) => {
      const code = event.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'F3'].includes(code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        if (code === 'KeyC') this.handlers.onCameraToggle?.();
        if (code === 'KeyR') this.handlers.onReset?.();
        if (code === 'F3') this.handlers.onFpsToggle?.();
      }
      this.keys.add(code);
    };

    this._onKeyUp = (event) => {
      this.keys.delete(event.code);
    };

    this._onBlur = () => {
      this.keys.clear();
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  getState() {
    const accel = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const brakeReverse = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const handbrake = this.keys.has('Space');
    const nitro = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    return {
      throttle: (accel ? 1 : 0) - (brakeReverse ? 1 : 0),
      steer: (left ? 1 : 0) - (right ? 1 : 0),
      handbrake,
      nitro,
    };
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
