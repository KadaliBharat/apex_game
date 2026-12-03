/**
 * Manages the Phase 1 loading overlay, track preview intro screen,
 * live digital telemetry HUD (KM/H, RPM, Gear, Camera Mode, Grid P1/06), and FPS badge.
 */
export class Phase1HUD {
  constructor(rootEl, onStart) {
    this.rootEl = rootEl;
    this.onStart = onStart;
    this.showFps = false;

    this.loadingEl = document.getElementById('loading-overlay');
    this.loadingFill = document.getElementById('loading-fill');
    this.loadingPct = document.getElementById('loading-pct');
    this.loadingLabel = document.getElementById('loading-label');

    this._renderDOM();
  }

  setLoadingProgress(pct, label) {
    if (this.loadingFill) this.loadingFill.style.width = `${pct}%`;
    if (this.loadingPct) this.loadingPct.textContent = `${pct}%`;
    if (this.loadingLabel && label) this.loadingLabel.textContent = label;
  }

  hideLoading() {
    if (this.loadingEl) {
      this.loadingEl.classList.add('fade-out');
      setTimeout(() => this.loadingEl.classList.add('hidden'), 420);
    }
  }

  toggleFps() {
    this.showFps = !this.showFps;
    this.fpsChip?.classList.toggle('hidden', !this.showFps);
  }

  setFps(fps) {
    if (this.fpsChip && this.showFps) {
      this.fpsChip.textContent = `${fps} FPS`;
    }
  }

  setCameraLabel(label) {
    if (this.camValue) this.camValue.textContent = label;
  }

  updateTelemetry({ speedKmh, gear, rpmNorm }) {
    if (this.speedEl) this.speedEl.textContent = String(speedKmh).padStart(3, '0');
    if (this.gearEl) this.gearEl.textContent = gear;
    if (this.rpmFillEl) {
      this.rpmFillEl.style.width = `${Math.round(Math.max(0.08, Math.min(1, rpmNorm)) * 100)}%`;
    }
  }

  _renderDOM() {
    this.rootEl.innerHTML = `
      <header class="topbar">
        <div class="brand-row">
          <div class="brand-mark">A</div>
          <div class="brand-text">
            <strong>APEX RACING 3D</strong>
            <small>PHASE 01 · CIRCUIT &amp; VEHICLE ARCHITECTURE</small>
          </div>
        </div>
        <div class="top-status">
          <span id="fps-chip" class="status-chip hidden">60 FPS</span>
          <span id="cam-chip" class="status-chip">CHASE CAM</span>
          <span class="status-chip">HIGH PBR</span>
        </div>
      </header>

      <section id="intro-screen" class="intro-screen">
        <div class="intro-panel">
          <div class="intro-eyebrow">PRO MOTORSPORT CIRCUIT · 6 CARS</div>
          <h1 class="intro-title">APEX <span>RACING 3D</span></h1>
          <p class="intro-desc">
            Step onto the starting grid of Apex Circuit. Test-drive the sculpted clearcoat GT-R prototype
            and switch across Chase, Hood, and Cockpit cameras.
          </p>
          <button id="btn-enter-circuit" class="btn-enter">ENTER CIRCUIT <span>→</span></button>
          <p class="intro-hint">W/A/S/D DRIVE · SPACE BRAKE · SHIFT NITRO · C CAMERA · R RESET</p>
        </div>
      </section>

      <div id="hud-layer" class="hud-layer hidden">
        <div class="hud-top-left">
          <div class="telemetry-card">
            <span class="telemetry-label">GRID POSITION</span>
            <div class="telemetry-value">01 / 06</div>
          </div>
          <div class="telemetry-card">
            <span class="telemetry-label">LAP</span>
            <div class="telemetry-value">1 / 3</div>
          </div>
        </div>

        <div class="hud-bottom-right">
          <div class="tach-card">
            <div class="tach-row">
              <div>
                <span id="hud-speed" class="speed-num">000</span>
                <span class="speed-unit">KM/H</span>
              </div>
              <div id="hud-gear" class="gear-badge">N</div>
            </div>
            <div class="rpm-track">
              <div id="hud-rpm-fill" class="rpm-fill"></div>
            </div>
          </div>
        </div>

        <div class="controls-bar">
          <span><kbd>WASD</kbd> DRIVE</span>
          <span><kbd>SPACE</kbd> HANDBRAKE</span>
          <span><kbd>SHIFT</kbd> NITRO</span>
          <span><kbd>C</kbd> CAMERA</span>
          <span><kbd>R</kbd> RESET</span>
          <span><kbd>F3</kbd> FPS</span>
        </div>
      </div>
    `;

    this.introScreen = this.rootEl.querySelector('#intro-screen');
    this.hudLayer = this.rootEl.querySelector('#hud-layer');
    this.speedEl = this.rootEl.querySelector('#hud-speed');
    this.gearEl = this.rootEl.querySelector('#hud-gear');
    this.rpmFillEl = this.rootEl.querySelector('#hud-rpm-fill');
    this.camValue = this.rootEl.querySelector('#cam-chip');
    this.fpsChip = this.rootEl.querySelector('#fps-chip');

    this.rootEl.querySelector('#btn-enter-circuit').addEventListener('click', () => {
      this.introScreen.classList.add('hidden');
      this.hudLayer.classList.remove('hidden');
      this.onStart?.();
    });
  }
}
