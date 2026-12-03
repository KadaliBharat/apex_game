import { PAINT_SWATCHES, SPORTS_CARS, getCarSpec } from '../vehicles/carSpecs.js';
import { computeTrackMapBounds, renderTrackMap } from './trackMap.js';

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
    this.fullMapVisible = false;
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
          <button id="btn-tc" class="chip-btn" type="button">TC ON</button>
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
            <span>HDRI & PBR: POLY HAVEN CC0</span>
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
              <span class="telemetry-label">SECTOR CP</span>
              <div id="hud-cp" class="telemetry-value">0 / 6</div>
            </div>
            <div class="telemetry-card">
              <span class="telemetry-label">LAP TIME</span>
              <div id="hud-time" class="telemetry-value">00:00.00</div>
            </div>
          </div>
          <div id="leaderboard-card" class="leaderboard-card"></div>
        </div>

        <div id="minimap-wrap" class="minimap-wrap" title="Click or press TAB for Full Track Map">
          <canvas id="minimap-canvas" width="312" height="256"></canvas>
          <span class="minimap-hint">TAB • FULL MAP</span>
        </div>

        <div id="fullmap-overlay" class="fullmap-overlay hidden">
          <div class="fullmap-card">
            <div class="fullmap-header">
              <h3>APEX INTERNATIONAL CIRCUIT — LIVE TRACK MAP</h3>
              <button id="btn-close-fullmap" class="chip-btn" type="button">CLOSE (TAB)</button>
            </div>
            <canvas id="fullmap-canvas" width="760" height="520"></canvas>
          </div>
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
          <span><kbd>T</kbd> TC</span>
          <span><kbd>TAB</kbd> MAP</span>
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

    document.getElementById('btn-tc')?.addEventListener('click', () => {
      this.callbacks.onTractionToggle?.();
    });

    document.getElementById('btn-mute')?.addEventListener('click', () => {
      this.callbacks.onMuteToggle?.();
    });

    document.getElementById('minimap-wrap')?.addEventListener('click', () => {
      this.toggleFullMap();
    });
    document.getElementById('btn-close-fullmap')?.addEventListener('click', () => {
      this.toggleFullMap(false);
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

  setTractionLabel(enabled) {
    const btn = document.getElementById('btn-tc');
    if (btn) btn.textContent = enabled ? 'TC ON' : 'TC OFF';
  }

  toggleFullMap(forceState) {
    this.fullMapVisible = forceState !== undefined ? Boolean(forceState) : !this.fullMapVisible;
    document.getElementById('fullmap-overlay')?.classList.toggle('hidden', !this.fullMapVisible);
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

  updateRaceTelemetry(snapshot, circuit, dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        document.getElementById('lap-toast')?.classList.add('hidden');
      }
    }

    const cdEl = document.getElementById('countdown-banner');
    if (snapshot.countdown) {
      cdEl?.classList.remove('hidden');
      document.getElementById('countdown-num').textContent = snapshot.countdown.text;
      document.getElementById('countdown-sub').textContent = snapshot.countdown.sub;
    } else {
      cdEl?.classList.add('hidden');
    }

    document.getElementById('hud-pos').textContent = `${snapshot.playerPosition} / ${snapshot.totalCars}`;
    document.getElementById('hud-lap').textContent = `${snapshot.playerLap} / ${snapshot.totalLaps}`;
    document.getElementById('hud-cp').textContent = `${snapshot.playerCheckpoint} / ${snapshot.totalCheckpoints}`;
    document.getElementById('hud-time').textContent = formatRaceTime(snapshot.lapTimerMs);

    const playerRacer = snapshot.playerRacer;
    if (playerRacer?.vehicle) {
      const v = playerRacer.vehicle;
      const velMs = Number.isFinite(v.actualSpeedMs) ? v.actualSpeedMs : Math.abs(v.speedMs);
      const kmh = Math.round(velMs * 3.6);
      document.getElementById('hud-speed').textContent = String(kmh);
      document.getElementById('hud-gear').textContent = String(v.gear ?? 1);

      const rpmPct = Math.min(100, Math.max(8, (v.rpm / (v.spec.redlineRpm || 8500)) * 100));
      document.getElementById('hud-rpm-fill').style.width = `${rpmPct.toFixed(1)}%`;
      document.getElementById('hud-nitro-fill').style.width = `${Math.max(0, v.nitro).toFixed(1)}%`;
    }

    document.getElementById('wrong-way-banner')?.classList.toggle('hidden', !snapshot.playerWrongWay);

    const lbEl = document.getElementById('leaderboard-card');
    if (lbEl) {
      lbEl.innerHTML = snapshot.standings
        .map((r) => {
          const hex = `#${(Number(r.paintHex) || 0xe11d48).toString(16).padStart(6, '0')}`;
          return `
            <div class="lb-row ${r.isPlayer ? 'player' : ''}">
              <span><i class="lb-swatch" style="background:${hex}"></i>P${r.rank} ${r.name}</span>
              <span>L${r.lap}</span>
            </div>`;
        })
        .join('');
    }

    if (circuit) {
      if (!this.minimapBounds) {
        this.minimapBounds = computeTrackMapBounds(circuit.samples);
      }
      renderTrackMap(
        document.getElementById('minimap-canvas'),
        circuit,
        snapshot,
        this.minimapBounds,
        { expanded: false }
      );
      if (this.fullMapVisible) {
        renderTrackMap(
          document.getElementById('fullmap-canvas'),
          circuit,
          snapshot,
          this.minimapBounds,
          { expanded: true }
        );
      }
    }
  }
}
