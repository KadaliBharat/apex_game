import { PAINT_SWATCHES, SPORTS_CARS, getCarSpec } from '../vehicles/carSpecs.js';

export function formatRaceTime(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((totalSec * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export class GameHUD {
  constructor(rootEl, callbacks) {
    this.root = rootEl;
    this.callbacks = callbacks;
    this.selectedCarId = SPORTS_CARS[0].id;
    this.selectedColor = PAINT_SWATCHES[0].hex;
    this.selectedLaps = 3;
    this.selectedQuality = 'high';
    this.fpsVisible = false;
    this.minimapBounds = null;
    this.toastTimer = 0;

    this.personalBestMs = this._loadPersonalBest();

    this.loadingOverlay = document.getElementById('loading-overlay');
    this.loadingLabel = document.getElementById('loading-label');
    this.loadingFill = document.getElementById('loading-fill');
    this.loadingPct = document.getElementById('loading-pct');

    this._render();
    this._bindEvents();
  }

  _loadPersonalBest() {
    try {
      const raw = window.localStorage?.getItem('apex_best_lap_ms');
      const num = Number(raw);
      return Number.isFinite(num) && num > 1000 ? num : null;
    } catch {
      return null;
    }
  }

  savePersonalBest(ms) {
    if (!Number.isFinite(ms) || ms <= 1000) return false;
    if (this.personalBestMs === null || ms < this.personalBestMs) {
      this.personalBestMs = ms;
      try {
        window.localStorage?.setItem('apex_best_lap_ms', String(Math.round(ms)));
      } catch {
        // Ignore storage quota issues
      }
      const el = document.getElementById('menu-best-lap');
      if (el) el.textContent = formatRaceTime(ms);
      return true;
    }
    return false;
  }

  _render() {
    const activeCar = getCarSpec(this.selectedCarId);

    this.root.innerHTML = `
      <header class="topbar">
        <div class="brand-row">
          <div class="brand-mark">A</div>
          <div class="brand-text">
            <strong>APEX RACING 3D</strong>
            <small>GRAND PRIX MOTORSPORT SIMULATOR</small>
          </div>
        </div>
        <div class="top-status">
          <button id="btn-mute" class="chip-btn" type="button">AUDIO ON</button>
          <span id="quality-chip" class="status-chip">HIGH</span>
          <span id="cam-chip" class="status-chip">CHASE CAM</span>
          <span id="fps-chip" class="status-chip hidden">60 FPS</span>
        </div>
      </header>

      <section id="menu-screen" class="menu-screen">
        <div class="garage-panel">
          <p class="intro-eyebrow">APEX INTERNATIONAL CIRCUIT • 6 CARS</p>
          <h1 class="intro-title">GRAND PRIX <span>GARAGE</span></h1>

          <span class="section-label">SELECT RACE CAR</span>
          <div id="car-grid" class="car-grid">
            ${SPORTS_CARS.map(
              (c) => `
              <button type="button" class="car-btn ${c.id === this.selectedCarId ? 'active' : ''}" data-car-id="${c.id}">
                <strong>${c.name}</strong>
                <small>${c.classLabel}</small>
              </button>`
            ).join('')}
          </div>

          <div class="stat-bars">
            <div class="stat-row">
              <span>TOP SPEED</span>
              <div class="stat-track"><div id="stat-speed" class="stat-fill" style="width:${activeCar.topSpeedRating}%"></div></div>
              <strong id="val-speed">${activeCar.topSpeedRating}</strong>
            </div>
            <div class="stat-row">
              <span>ACCELERATION</span>
              <div class="stat-track"><div id="stat-accel" class="stat-fill" style="width:${activeCar.accelRating}%"></div></div>
              <strong id="val-accel">${activeCar.accelRating}</strong>
            </div>
            <div class="stat-row">
              <span>HANDLING</span>
              <div class="stat-track"><div id="stat-hand" class="stat-fill" style="width:${activeCar.handlingRating}%"></div></div>
              <strong id="val-hand">${activeCar.handlingRating}</strong>
            </div>
          </div>

          <span class="section-label">METALLIC PAINT FINISH</span>
          <div id="swatch-row" class="swatch-row">
            ${PAINT_SWATCHES.map(
              (s) => `
              <button
                type="button"
                class="swatch-btn ${s.hex === this.selectedColor ? 'active' : ''}"
                data-color="${s.hex}"
                title="${s.label}"
                style="background:#${s.hex.toString(16).padStart(6, '0')}"
              ></button>`
            ).join('')}
          </div>

          <span class="section-label">RACE DISTANCE & GRAPHICS</span>
          <div class="pill-row">
            <button type="button" class="pill-opt active" data-laps="3">3 LAPS</button>
            <button type="button" class="pill-opt" data-laps="5">5 LAPS</button>
            <button type="button" class="pill-opt" data-qual="low">LOW</button>
            <button type="button" class="pill-opt" data-qual="medium">MED</button>
            <button type="button" class="pill-opt active" data-qual="high">HIGH</button>
          </div>

          <button id="btn-start-race" class="btn-enter" type="button">START GRAND PRIX</button>

          <div class="pb-note">
            <span>TRACK BEST LAP: <strong id="menu-best-lap">${formatRaceTime(this.personalBestMs)}</strong></span>
            <span>ASSETS: POLY HAVEN CC0 & KHRONOS CC-BY-4.0</span>
          </div>
        </div>
      </section>

      <div id="hud-layer" class="hud-layer hidden">
        <div class="hud-top-left">
          <div class="hud-cards-row">
            <div class="telemetry-card">
              <span class="telemetry-label">POSITION</span>
              <div id="hud-pos" class="telemetry-value">1 / 6</div>
            </div>
            <div class="telemetry-card">
              <span class="telemetry-label">LAP</span>
              <div id="hud-lap" class="telemetry-value">1 / 3</div>
            </div>
            <div class="telemetry-card">
              <span class="telemetry-label">LAP TIME</span>
              <div id="hud-time" class="telemetry-value">00:00.00</div>
            </div>
          </div>
          <div id="leaderboard-card" class="leaderboard-card"></div>
        </div>

        <div class="minimap-wrap">
          <canvas id="minimap-canvas" width="292" height="240"></canvas>
        </div>

        <div id="countdown-banner" class="countdown-banner hidden">
          <div id="countdown-num" class="countdown-num">3</div>
          <div id="countdown-sub" class="countdown-sub">ENGINES READY</div>
        </div>

        <div id="wrong-way-banner" class="wrong-way-banner hidden">WRONG WAY — TURN AROUND</div>
        <div id="lap-toast" class="lap-toast hidden"></div>

        <div class="hud-bottom-right">
          <div class="tach-card">
            <div class="tach-row">
              <div><span id="hud-speed" class="speed-num">0</span><span class="speed-unit">KM/H</span></div>
              <div id="hud-gear" class="gear-badge">1</div>
            </div>
            <div class="rpm-track"><div id="hud-rpm-fill" class="rpm-fill"></div></div>
            <div class="nitro-track"><div id="hud-nitro-fill" class="nitro-fill"></div></div>
          </div>
        </div>

        <div class="controls-bar">
          <span><kbd>W/S</kbd> THROTTLE/BRAKE</span>
          <span><kbd>A/D</kbd> STEER</span>
          <span><kbd>SPACE</kbd> DRIFT</span>
          <span><kbd>SHIFT</kbd> BOOST</span>
          <span><kbd>C</kbd> CAM</span>
          <span><kbd>R</kbd> RESET</span>
          <span><kbd>ESC</kbd> PAUSE</span>
        </div>
      </div>

      <div id="pause-modal" class="modal-overlay hidden">
        <div class="modal-card">
          <h2>RACE PAUSED</h2>
          <div class="pill-row" style="margin-bottom:1rem">
            <button type="button" class="pill-opt" data-pause-qual="low">QUALITY: LOW</button>
            <button type="button" class="pill-opt" data-pause-qual="medium">QUALITY: MED</button>
            <button type="button" class="pill-opt active" data-pause-qual="high">QUALITY: HIGH</button>
          </div>
          <div class="modal-actions">
            <button id="btn-resume" class="btn-enter" style="margin-top:0" type="button">RESUME RACE</button>
          </div>
          <div class="modal-actions">
            <button id="btn-restart" class="btn-secondary" type="button">RESTART</button>
            <button id="btn-exit-garage" class="btn-secondary" type="button">EXIT TO GARAGE</button>
          </div>
        </div>
      </div>

      <div id="results-modal" class="modal-overlay hidden">
        <div class="modal-card">
          <h2 id="results-title">CHECKERED FLAG</h2>
          <table class="results-table">
            <thead>
              <tr>
                <th>POS</th>
                <th>DRIVER</th>
                <th>CAR</th>
                <th>TOTAL TIME</th>
                <th>BEST LAP</th>
              </tr>
            </thead>
            <tbody id="results-body"></tbody>
          </table>
          <div class="modal-actions">
            <button id="btn-race-again" class="btn-enter" style="margin-top:0" type="button">RACE AGAIN</button>
            <button id="btn-results-garage" class="btn-secondary" type="button">GARAGE MENU</button>
          </div>
        </div>
      </div>
    `;
  }

  _bindEvents() {
    this.root.querySelectorAll('[data-car-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedCarId = btn.dataset.carId;
        this.root.querySelectorAll('[data-car-id]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const spec = getCarSpec(this.selectedCarId);
        this.selectedColor = spec.defaultColor;
        this._syncCarStats(spec);
        this.callbacks.onCarChange?.(this.selectedCarId, this.selectedColor);
      });
    });

    this.root.querySelectorAll('[data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedColor = Number(btn.dataset.color);
        this.root.querySelectorAll('[data-color]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onColorChange?.(this.selectedColor);
      });
    });

    this.root.querySelectorAll('[data-laps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedLaps = Number(btn.dataset.laps);
        this.root.querySelectorAll('[data-laps]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    const handleQualitySelect = (q) => {
      this.selectedQuality = q;
      this.root.querySelectorAll('[data-qual]').forEach((b) => b.classList.toggle('active', b.dataset.qual === q));
      this.root.querySelectorAll('[data-pause-qual]').forEach((b) => b.classList.toggle('active', b.dataset.pauseQual === q));
      const chip = document.getElementById('quality-chip');
      if (chip) chip.textContent = q.toUpperCase();
      this.callbacks.onQualityChange?.(q);
    };

    this.root.querySelectorAll('[data-qual]').forEach((btn) => {
      btn.addEventListener('click', () => handleQualitySelect(btn.dataset.qual));
    });
    this.root.querySelectorAll('[data-pause-qual]').forEach((btn) => {
      btn.addEventListener('click', () => handleQualitySelect(btn.dataset.pauseQual));
    });

    document.getElementById('btn-mute')?.addEventListener('click', () => {
      this.callbacks.onMuteToggle?.();
    });

    document.getElementById('btn-start-race')?.addEventListener('click', () => {
      this.callbacks.onStartRace?.({
        carId: this.selectedCarId,
        color: this.selectedColor,
        totalLaps: this.selectedLaps,
      });
    });

    document.getElementById('btn-resume')?.addEventListener('click', () => this.callbacks.onResume?.());
    document.getElementById('btn-restart')?.addEventListener('click', () => this.callbacks.onRestart?.());
    document.getElementById('btn-exit-garage')?.addEventListener('click', () => this.callbacks.onExitMenu?.());
    document.getElementById('btn-race-again')?.addEventListener('click', () => this.callbacks.onRestart?.());
    document.getElementById('btn-results-garage')?.addEventListener('click', () => this.callbacks.onExitMenu?.());
  }

  _syncCarStats(spec) {
    document.getElementById('stat-speed').style.width = `${spec.topSpeedRating}%`;
    document.getElementById('val-speed').textContent = String(spec.topSpeedRating);
    document.getElementById('stat-accel').style.width = `${spec.accelRating}%`;
    document.getElementById('val-accel').textContent = String(spec.accelRating);
    document.getElementById('stat-hand').style.width = `${spec.handlingRating}%`;
    document.getElementById('val-hand').textContent = String(spec.handlingRating);

    this.root.querySelectorAll('[data-color]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.color) === spec.defaultColor);
    });
  }

  setLoadingProgress(pct, label) {
    if (this.loadingLabel) this.loadingLabel.textContent = label;
    if (this.loadingFill) this.loadingFill.style.width = `${Math.round(pct * 100)}%`;
    if (this.loadingPct) this.loadingPct.textContent = `${Math.round(pct * 100)}%`;
  }

  hideLoading() {
    this.loadingOverlay?.classList.add('fade-out');
    window.setTimeout(() => this.loadingOverlay?.classList.add('hidden'), 420);
  }

  setMuteLabel(muted) {
    const btn = document.getElementById('btn-mute');
    if (btn) btn.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
  }

  setCameraLabel(label) {
    const el = document.getElementById('cam-chip');
    if (el) el.textContent = label;
  }

  toggleFps() {
    this.fpsVisible = !this.fpsVisible;
    document.getElementById('fps-chip')?.classList.toggle('hidden', !this.fpsVisible);
  }

  updateFps(fps) {
    if (!this.fpsVisible) return;
    const el = document.getElementById('fps-chip');
    if (el) el.textContent = `${Math.round(fps)} FPS`;
  }

  showScreen(mode) {
    document.getElementById('menu-screen')?.classList.toggle('hidden', mode !== 'menu');
    document.getElementById('hud-layer')?.classList.toggle('hidden', mode !== 'race');
    document.getElementById('pause-modal')?.classList.toggle('hidden', mode !== 'pause');
    document.getElementById('results-modal')?.classList.toggle('hidden', mode !== 'results');
  }

  showPause(paused) {
    document.getElementById('pause-modal')?.classList.toggle('hidden', !paused);
  }

  showLapToast(text) {
    const el = document.getElementById('lap-toast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    this.toastTimer = 3.2;
  }

  showResults(standings) {
    const tbody = document.getElementById('results-body');
    const title = document.getElementById('results-title');
    const player = standings.find((r) => r.isPlayer);
    if (title && player) {
      title.textContent = player.rank === 1 ? 'VICTORY — P1 FINISH' : `RACE COMPLETE — P${player.rank}`;
    }
    if (tbody) {
      tbody.innerHTML = standings
        .map(
          (r) => `
        <tr class="${r.isPlayer ? 'player-row' : ''}">
          <td>P${r.rank}</td>
          <td>${r.name}${r.isPlayer ? ' (YOU)' : ''}</td>
          <td>${r.carSpec.name}</td>
          <td>${formatRaceTime(r.finishTimeMs)}</td>
          <td>${formatRaceTime(r.bestLapMs)}</td>
        </tr>`
        )
        .join('');
    }
    this.showScreen('results');
  }

  updateRaceTelemetry({
    dt,
    standings,
    playerRacer,
    totalLaps,
    lapElapsedMs,
    countdown,
    circuit,
  }) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        document.getElementById('lap-toast')?.classList.add('hidden');
      }
    }

    const cdEl = document.getElementById('countdown-banner');
    if (countdown) {
      cdEl?.classList.remove('hidden');
      document.getElementById('countdown-num').textContent = countdown.text;
      document.getElementById('countdown-sub').textContent = countdown.sub;
    } else {
      cdEl?.classList.add('hidden');
    }

    if (!playerRacer) return;
    const v = playerRacer.vehicle;

    document.getElementById('hud-pos').textContent = `${playerRacer.rank} / ${standings.length}`;
    document.getElementById('hud-lap').textContent = `${playerRacer.lap} / ${totalLaps}`;
    document.getElementById('hud-time').textContent = formatRaceTime(lapElapsedMs);

    const kmh = Math.round(Math.abs(v.speedMs) * 3.6);
    document.getElementById('hud-speed').textContent = String(kmh);
    document.getElementById('hud-gear').textContent = String(v.gear);

    const rpmPct = Math.min(100, Math.max(8, (v.rpm / (v.spec.redlineRpm || 8500)) * 100));
    document.getElementById('hud-rpm-fill').style.width = `${rpmPct.toFixed(1)}%`;
    document.getElementById('hud-nitro-fill').style.width = `${Math.max(0, v.nitro).toFixed(1)}%`;

    document.getElementById('wrong-way-banner')?.classList.toggle('hidden', !playerRacer.wrongWay);

    const lbEl = document.getElementById('leaderboard-card');
    if (lbEl) {
      lbEl.innerHTML = standings
        .map(
          (r) => `
        <div class="lb-row ${r.isPlayer ? 'player' : ''}">
          <span>P${r.rank} ${r.name}</span>
          <span>L${r.lap}</span>
        </div>`
        )
        .join('');
    }

    this._drawMinimap(circuit, standings);
  }

  _drawMinimap(circuit, standings) {
    const canvas = document.getElementById('minimap-canvas');
    if (!canvas || !circuit) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const samples = circuit.samples;
    if (!this.minimapBounds) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const s of samples) {
        if (s.point.x < minX) minX = s.point.x;
        if (s.point.x > maxX) maxX = s.point.x;
        if (s.point.z < minZ) minZ = s.point.z;
        if (s.point.z > maxZ) maxZ = s.point.z;
      }
      this.minimapBounds = { minX, maxX, minZ, maxZ };
    }

    const { minX, maxX, minZ, maxZ } = this.minimapBounds;
    const pad = 22;
    const w = canvas.width;
    const h = canvas.height;
    const scale = Math.min((w - pad * 2) / Math.max(1, maxX - minX), (h - pad * 2) / Math.max(1, maxZ - minZ));
    const mapX = (x) => pad + (x - minX) * scale;
    const mapY = (z) => pad + (z - minZ) * scale;

    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    samples.forEach((s, i) => {
      const mx = mapX(s.point.x);
      const my = mapY(s.point.z);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Draw finish tick
    const fs = samples[circuit.finishSampleIdx];
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mapX(fs.point.x) - 3, mapY(fs.point.z) - 6, 6, 12);

    for (const r of standings) {
      const p = r.vehicle.chassisBody.translation();
      const px = mapX(p.x);
      const py = mapY(p.z);
      ctx.beginPath();
      ctx.arc(px, py, r.isPlayer ? 7.5 : 5, 0, Math.PI * 2);
      ctx.fillStyle = r.isPlayer ? '#e11d48' : '#38bdf8';
      ctx.fill();
      if (r.isPlayer) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
    }
  }
}
