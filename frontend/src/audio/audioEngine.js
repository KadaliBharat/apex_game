import { getCarSpec, SPORTS_CARS } from '../vehicles/carSpecs.js';
import {
  clamp,
  computeEngineLayerState,
  computeSpatialAiParams,
  computeSurfaceAndRoadState,
} from './engineAudioSolver.js';

const ENGINE_LOOP_KEYS = ['idle', 'low', 'mid', 'high', 'redline', 'accel_load', 'decel', 'overrun'];
const ENGINE_ONESHOT_KEYS = ['upshift', 'downshift', 'backfire', 'start', 'stop'];
const SFX_KEYS = [
  'tyre_screech',
  'tyre_rolling',
  'kerb_rumble',
  'gravel_loop',
  'brake_rasp',
  'collision_light',
  'collision_heavy',
  'nitro_whoosh',
  'crowd_ambience',
  'tunnel_ambience',
  'tunnel_ir',
];

function loadSavedAudioSettings() {
  const defaults = { muted: false, master: 0.85, engine: 0.9, sfx: 0.85 };
  if (typeof window === 'undefined' || !window.localStorage) return defaults;
  try {
    const raw = window.localStorage.getItem('apex_audio_settings');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      muted: Boolean(parsed.muted),
      master: clamp(Number(parsed.master ?? 0.85), 0, 1),
      engine: clamp(Number(parsed.engine ?? 0.9), 0, 1),
      sfx: clamp(Number(parsed.sfx ?? 0.85), 0, 1),
    };
  } catch {
    return defaults;
  }
}

function saveAudioSettings(settings) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem('apex_audio_settings', JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Buffer-driven multi-layer automotive audio engine:
 * - Zero oscillator-synthesized engine sounds (100% decoded recorded OGG stems)
 * - 8 continuous RPM/load loop layers + 5 discrete event one-shots per GT3 car
 * - Recorded tyre screech, rolling asphalt, kerb rumble, gravel, brake rasp, crash & boost SFX
 * - Spatial stereo panning + Doppler shift + distance rolloff for 5 AI cars
 * - Stereo ConvolverNode concrete tunnel reverb + enclosed ambience with smooth wet/dry transitions
 */
export class RaceAudioEngine {
  constructor() {
    const saved = loadSavedAudioSettings();
    this.ctx = null;
    this.ready = false;
    this.muted = saved.muted;
    this.volumes = {
      master: saved.master,
      engine: saved.engine,
      sfx: saved.sfx,
    };

    this.masterGain = null;
    this.masterLimiter = null;
    this.engineBus = null;
    this.sfxBus = null;
    this.ambienceBus = null;
    this.tunnelSend = null;
    this.tunnelWetGain = null;
    this.tunnelConvolver = null;
    this.tunnelResonanceFilter = null;

    this.bufferCache = new Map();
    this.inFlightFetches = new Map();
    this.totalExpectedBuffers = SPORTS_CARS.length * (ENGINE_LOOP_KEYS.length + ENGINE_ONESHOT_KEYS.length) + SFX_KEYS.length;
    this.loadedCount = 0;

    this.activePlayerCarId = SPORTS_CARS[0].id;
    this.playerLayers = new Map(); // layerKey -> { src, gain, keyLoaded }
    this.sfxLoops = new Map(); // sfxKey -> { src, gain, filter }
    this.aiVoices = []; // Array of persistent dual-layer AI spatial rigs

    this.prevThrottle = 0;
    this.backfireCooldown = 0;
    this.wasActive = false;
    this.preloadPromise = null;
  }

  _initGraph() {
    if (this.ctx) return;
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Master limiter prevents overload when 6 GT3 cars battle into Turn 1
    this.masterLimiter = this.ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -7.5;
    this.masterLimiter.knee.value = 10;
    this.masterLimiter.ratio.value = 4.5;
    this.masterLimiter.attack.value = 0.004;
    this.masterLimiter.release.value = 0.14;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volumes.master;

    this.tunnelResonanceFilter = this.ctx.createBiquadFilter();
    this.tunnelResonanceFilter.type = 'peaking';
    this.tunnelResonanceFilter.frequency.value = 250;
    this.tunnelResonanceFilter.Q.value = 1.1;
    this.tunnelResonanceFilter.gain.value = 0;

    this.engineBus = this.ctx.createGain();
    this.engineBus.gain.value = this.volumes.engine;

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.volumes.sfx;

    this.ambienceBus = this.ctx.createGain();
    this.ambienceBus.gain.value = 0.85 * this.volumes.sfx;

    this.tunnelSend = this.ctx.createGain();
    this.tunnelSend.gain.value = 0;

    this.tunnelWetGain = this.ctx.createGain();
    this.tunnelWetGain.gain.value = 0;

    this.tunnelConvolver = this.ctx.createConvolver();

    // Routing: dry engine/sfx -> resonance filter -> masterGain -> limiter -> destination
    this.engineBus.connect(this.tunnelResonanceFilter);
    this.sfxBus.connect(this.tunnelResonanceFilter);
    this.ambienceBus.connect(this.masterGain);
    this.tunnelResonanceFilter.connect(this.masterGain);

    // Parallel tunnel reverb send
    this.engineBus.connect(this.tunnelSend);
    this.sfxBus.connect(this.tunnelSend);
    this.tunnelSend.connect(this.tunnelConvolver);
    this.tunnelConvolver.connect(this.tunnelWetGain);
    this.tunnelWetGain.connect(this.masterGain);

    this.masterGain.connect(this.masterLimiter);
    this.masterLimiter.connect(this.ctx.destination);

    this.ready = true;
  }

  async _fetchAndDecode(url) {
    if (this.bufferCache.has(url)) return this.bufferCache.get(url);
    if (this.inFlightFetches.has(url)) return this.inFlightFetches.get(url);

    const task = (async () => {
      if (!this.ctx || typeof fetch !== 'function') return null;
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arrBuf = await res.arrayBuffer();
        const decoded = await this.ctx.decodeAudioData(arrBuf);
        this.bufferCache.set(url, decoded);
        this.loadedCount = this.bufferCache.size;
        return decoded;
      } catch {
        return null;
      } finally {
        this.inFlightFetches.delete(url);
      }
    })();

    this.inFlightFetches.set(url, task);
    return task;
  }

  async preloadCarBank(carId) {
    const spec = getCarSpec(carId);
    const base = spec.audioProfile?.basePath || `./audio/engines/${spec.id}`;
    const keys = [...ENGINE_LOOP_KEYS, ...ENGINE_ONESHOT_KEYS];
    const results = await Promise.all(keys.map((k) => this._fetchAndDecode(`${base}/${k}.ogg`)));
    return results.every(Boolean);
  }

  async preloadSfxBank() {
    const results = await Promise.all(SFX_KEYS.map((k) => this._fetchAndDecode(`./audio/sfx/${k}.ogg`)));
    const irBuf = this.bufferCache.get('./audio/sfx/tunnel_ir.ogg');
    if (irBuf && this.tunnelConvolver && !this.tunnelConvolver.buffer) {
      this.tunnelConvolver.buffer = irBuf;
    }
    this._ensureSfxLoopNodes();
    return results.every(Boolean);
  }

  _startAllPreloads(priorityCarId) {
    if (this.preloadPromise) return this.preloadPromise;
    this.preloadPromise = (async () => {
      await Promise.all([this.preloadSfxBank(), this.preloadCarBank(priorityCarId || this.activePlayerCarId)]);
      this._ensurePlayerLoopNodes();
      // Background-load remaining AI vehicles cleanly
      for (const car of SPORTS_CARS) {
        if (car.id !== this.activePlayerCarId) {
          await this.preloadCarBank(car.id);
        }
      }
      this._refreshAiLoopBuffers();
    })();
    return this.preloadPromise;
  }

  unlock(priorityCarId = null) {
    this._initGraph();
    if (!this.ctx) return;
    if (priorityCarId) this.activePlayerCarId = priorityCarId;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._startAllPreloads(this.activePlayerCarId);
    this._ensurePlayerLoopNodes();
    this._ensureSfxLoopNodes();
  }

  setPlayerCar(carId) {
    if (!carId || carId === this.activePlayerCarId) return;
    this.activePlayerCarId = carId;
    if (!this.ready) return;
    this.preloadCarBank(carId).then(() => {
      this._rebuildPlayerLoopNodes();
    });
  }

  _stopPlayerLoopNodes() {
    for (const node of this.playerLayers.values()) {
      try {
        node.src?.stop();
        node.src?.disconnect();
        node.gain?.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.playerLayers.clear();
  }

  _rebuildPlayerLoopNodes() {
    this._stopPlayerLoopNodes();
    this._ensurePlayerLoopNodes();
  }

  _ensurePlayerLoopNodes() {
    if (!this.ready || !this.ctx) return;
    const spec = getCarSpec(this.activePlayerCarId);
    const base = spec.audioProfile?.basePath || `./audio/engines/${spec.id}`;
    const existingCar = this.playerLayers.get('_carId');
    if (existingCar && existingCar !== spec.id) {
      this._stopPlayerLoopNodes();
    }

    for (const key of ENGINE_LOOP_KEYS) {
      if (this.playerLayers.has(key)) continue;
      const buf = this.bufferCache.get(`${base}/${key}.ogg`);
      if (!buf) continue;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(gain);
      gain.connect(this.engineBus);
      // Stagger start offsets slightly so parallel layers never phase-align identically
      src.start(0, (ENGINE_LOOP_KEYS.indexOf(key) * 0.17) % Math.max(0.2, buf.duration - 0.05));
      this.playerLayers.set(key, { src, gain, carId: spec.id });
    }
    if (this.playerLayers.size > 0) {
      this.playerLayers.set('_carId', spec.id);
    }
  }

  _ensureSfxLoopNodes() {
    if (!this.ready || !this.ctx) return;
    const loopConfigs = [
      { key: 'tyre_screech', bus: this.sfxBus, offset: 0.0 },
      { key: 'tyre_rolling', bus: this.sfxBus, offset: 0.1 },
      { key: 'kerb_rumble', bus: this.sfxBus, offset: 0.0 },
      { key: 'gravel_loop', bus: this.sfxBus, offset: 0.2 },
      { key: 'brake_rasp', bus: this.sfxBus, offset: 0.05 },
      { key: 'nitro_whoosh', bus: this.sfxBus, offset: 0.0 },
      { key: 'crowd_ambience', bus: this.ambienceBus, offset: 0.0 },
      { key: 'tunnel_ambience', bus: this.ambienceBus, offset: 0.3 },
    ];
    for (const cfg of loopConfigs) {
      if (this.sfxLoops.has(cfg.key)) continue;
      const buf = this.bufferCache.get(`./audio/sfx/${cfg.key}.ogg`);
      if (!buf) continue;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(gain);
      gain.connect(cfg.bus);
      src.start(0, cfg.offset % Math.max(0.2, buf.duration - 0.05));
      this.sfxLoops.set(cfg.key, { src, gain });
    }
  }

  _ensureAiRigCount(count) {
    if (!this.ready || !this.ctx) return;
    while (this.aiVoices.length < count) {
      const idx = this.aiVoices.length;
      const masterGain = this.ctx.createGain();
      masterGain.gain.value = 0;
      const panner = this.ctx.createStereoPanner
        ? this.ctx.createStereoPanner()
        : this.ctx.createGain();

      masterGain.connect(panner);
      panner.connect(this.engineBus);

      this.aiVoices.push({
        idx,
        carId: null,
        masterGain,
        panner,
        lowSrc: null,
        lowGain: this.ctx.createGain(),
        highSrc: null,
        highGain: this.ctx.createGain(),
      });
      const rig = this.aiVoices[idx];
      rig.lowGain.gain.value = 0;
      rig.highGain.gain.value = 0;
      rig.lowGain.connect(rig.masterGain);
      rig.highGain.connect(rig.masterGain);
    }
  }

  _refreshAiLoopBuffers(aiCars = null) {
    if (!this.ready || !this.ctx || !this.aiVoices.length) return;
    for (let i = 0; i < this.aiVoices.length; i += 1) {
      const rig = this.aiVoices[i];
      const targetCarId = aiCars?.[i]?.carSpec?.id || rig.carId;
      if (!targetCarId) continue;
      const spec = getCarSpec(targetCarId);
      const base = spec.audioProfile?.basePath || `./audio/engines/${spec.id}`;
      const lowBuf = this.bufferCache.get(`${base}/mid.ogg`);
      const highBuf = this.bufferCache.get(`${base}/high.ogg`);
      if (!lowBuf || !highBuf) continue;
      if (rig.carId === spec.id && rig.lowSrc && rig.highSrc) continue;

      try {
        rig.lowSrc?.stop();
        rig.highSrc?.stop();
      } catch {
        // Ignore
      }
      rig.lowSrc = this.ctx.createBufferSource();
      rig.lowSrc.buffer = lowBuf;
      rig.lowSrc.loop = true;
      rig.lowSrc.connect(rig.lowGain);
      rig.lowSrc.start(0, (i * 0.23) % Math.max(0.2, lowBuf.duration - 0.05));

      rig.highSrc = this.ctx.createBufferSource();
      rig.highSrc.buffer = highBuf;
      rig.highSrc.loop = true;
      rig.highSrc.connect(rig.highGain);
      rig.highSrc.start(0, (i * 0.37) % Math.max(0.2, highBuf.duration - 0.05));

      rig.carId = spec.id;
    }
  }

  _playBufferOneShot(url, volume = 0.25, playbackRate = 1.0, bus = null) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const buf = this.bufferCache.get(url);
    if (!buf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(clamp(playbackRate, 0.5, 1.8), now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(clamp(volume, 0, 1.2), now);
    src.connect(g);
    g.connect(bus || this.sfxBus);
    src.start(now);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    saveAudioSettings({ muted: this.muted, ...this.volumes });
    if (this.ready && this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volumes.master, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  setVolumes({ master, engine, sfx } = {}) {
    if (master !== undefined) this.volumes.master = clamp(Number(master), 0, 1);
    if (engine !== undefined) this.volumes.engine = clamp(Number(engine), 0, 1);
    if (sfx !== undefined) this.volumes.sfx = clamp(Number(sfx), 0, 1);
    saveAudioSettings({ muted: this.muted, ...this.volumes });

    if (this.ready && this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain && !this.muted) {
        this.masterGain.gain.setTargetAtTime(this.volumes.master, now, 0.04);
      }
      if (this.engineBus) {
        this.engineBus.gain.setTargetAtTime(this.volumes.engine, now, 0.04);
      }
      if (this.sfxBus) {
        this.sfxBus.gain.setTargetAtTime(this.volumes.sfx, now, 0.04);
      }
      if (this.ambienceBus) {
        this.ambienceBus.gain.setTargetAtTime(this.volumes.sfx * 0.85, now, 0.04);
      }
    }
    return { ...this.volumes, muted: this.muted };
  }

  getVolumes() {
    return { ...this.volumes, muted: this.muted };
  }

  getStatus() {
    const loaded = this.bufferCache.size;
    const total = this.totalExpectedBuffers;
    let label = 'STANDBY';
    if (this.ready) {
      if (loaded >= total * 0.9) label = 'REC READY';
      else if (loaded > 0) label = `LOADING ${Math.round((loaded / total) * 100)}%`;
      else label = 'BUFFERING';
    }
    return {
      ready: this.ready,
      state: this.ctx?.state || 'uninitialized',
      loadedCount: loaded,
      totalCount: total,
      statusLabel: label,
      activeProfile: getCarSpec(this.activePlayerCarId)?.audioProfile?.family || 'GT3',
    };
  }

  /** Countdown & UI cues (only non-engine tone helper). */
  playTone(freq = 440, duration = 0.14) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  triggerEngineStart(carId = this.activePlayerCarId) {
    if (!this.ready || !this.ctx || this.muted) return;
    const spec = getCarSpec(carId);
    const base = spec.audioProfile?.basePath || `./audio/engines/${spec.id}`;
    this._playBufferOneShot(`${base}/start.ogg`, 0.34, 1.0, this.engineBus);
  }

  triggerEngineStop(carId = this.activePlayerCarId) {
    if (!this.ready || !this.ctx || this.muted) return;
    const spec = getCarSpec(carId);
    const base = spec.audioProfile?.basePath || `./audio/engines/${spec.id}`;
    this._playBufferOneShot(`${base}/stop.ogg`, 0.28, 1.0, this.engineBus);
  }

  playShiftBlip(upshift = true) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const spec = getCarSpec(this.activePlayerCarId);
    const base = spec.audioProfile?.basePath || `./audio/engines/${spec.id}`;
    const key = upshift ? 'upshift' : 'downshift';
    const pitchJitter = 0.97 + Math.random() * 0.06;
    this._playBufferOneShot(`${base}/${key}.ogg`, upshift ? 0.34 : 0.40, pitchJitter, this.engineBus);
    if (!upshift && this.backfireCooldown <= 0) {
      this._playBufferOneShot(`${base}/backfire.ogg`, 0.32, 0.95 + Math.random() * 0.12, this.engineBus);
      this.backfireCooldown = 0.38;
    }
  }

  playCollision(strength = 8) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const norm = clamp((strength - 5.5) / 22, 0.12, 1.0);
    const url = strength > 15 ? './audio/sfx/collision_heavy.ogg' : './audio/sfx/collision_light.ogg';
    this._playBufferOneShot(url, norm * 0.62, 0.92 + Math.random() * 0.16, this.sfxBus);
  }

  updateEngine({
    active = false,
    carId = null,
    rpm = 950,
    maxRpm = 8400,
    idleRpm = 950,
    throttle = 0,
    speedMs = 0,
    braking = false,
    boosting = false,
    drifting = false,
    offTrack = false,
    surfaceType = 'asphalt',
    slipRatio = 0,
    handbrake = false,
    longAccel = 0,
    inTunnel = false,
    dt = 1 / 60,
  } = {}) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    if (carId && carId !== this.activePlayerCarId) {
      this.setPlayerCar(carId);
    }
    this._ensurePlayerLoopNodes();
    this._ensureSfxLoopNodes();

    const now = this.ctx.currentTime;
    if (this.backfireCooldown > 0) this.backfireCooldown = Math.max(0, this.backfireCooldown - dt);

    if (!active) {
      if (this.wasActive) {
        this.wasActive = false;
      }
      for (const key of ENGINE_LOOP_KEYS) {
        const node = this.playerLayers.get(key);
        node?.gain?.gain.setTargetAtTime(0, now, 0.08);
      }
      for (const sfx of this.sfxLoops.values()) {
        sfx.gain?.gain.setTargetAtTime(0, now, 0.08);
      }
      this.tunnelSend?.gain.setTargetAtTime(0, now, 0.1);
      this.tunnelWetGain?.gain.setTargetAtTime(0, now, 0.1);
      this.tunnelResonanceFilter?.gain.setTargetAtTime(0, now, 0.1);
      return;
    }
    this.wasActive = true;

    const spec = getCarSpec(this.activePlayerCarId);
    const prof = spec.audioProfile || {};
    const carGainMult = prof.masterGain ?? 0.96;

    const layerState = computeEngineLayerState({
      rpm,
      idleRpm: prof.idleRpm || idleRpm,
      maxRpm: spec.redlineRpm || maxRpm,
      throttle,
      speedMs,
      braking,
      boosting,
      longAccel,
      layerRefRpms: prof.layerRefRpms,
    });

    // Lift-off exhaust pop / overrun crackle when snapping off high throttle at high RPM
    const popThresh = prof.overrunPopThreshold ?? 0.50;
    if (
      this.prevThrottle > 0.62 &&
      throttle < 0.08 &&
      layerState.normRpm > popThresh &&
      Math.abs(speedMs) > 12 &&
      this.backfireCooldown <= 0
    ) {
      const base = prof.basePath || `./audio/engines/${spec.id}`;
      this._playBufferOneShot(`${base}/backfire.ogg`, 0.28, 0.94 + Math.random() * 0.12, this.engineBus);
      this.backfireCooldown = 0.45;
    }
    this.prevThrottle = throttle;

    const overrunGain = Math.abs(speedMs) > 6 && throttle < 0.09 && layerState.normRpm > 0.28
      ? clamp((layerState.normRpm - 0.25) * 0.58, 0, 0.46)
      : 0;

    const gainMap = {
      ...layerState.gains,
      overrun: overrunGain,
    };
    const rateMap = {
      ...layerState.rates,
      overrun: layerState.rates.decel,
    };

    for (const key of ENGINE_LOOP_KEYS) {
      const node = this.playerLayers.get(key);
      if (!node) continue;
      node.gain.gain.setTargetAtTime((gainMap[key] || 0) * 0.30 * carGainMult, now, 0.032);
      node.src.playbackRate.setTargetAtTime(rateMap[key] || 1, now, 0.035);
    }

    const road = computeSurfaceAndRoadState({
      speedMs,
      slipRatio,
      handbrake,
      drifting,
      braking,
      offTrack,
      surfaceType,
      inTunnel,
    });

    const setSfx = (k, gainVal, rateVal = 1.0, tau = 0.04) => {
      const node = this.sfxLoops.get(k);
      if (!node) return;
      node.gain.gain.setTargetAtTime(gainVal, now, tau);
      node.src.playbackRate.setTargetAtTime(rateVal, now, tau);
    };

    setSfx('tyre_screech', road.screechGain * 0.34, road.screechRate, 0.045);
    setSfx('tyre_rolling', road.rollingGain * 0.28, road.rollingRate, 0.06);
    setSfx('kerb_rumble', road.kerbGain * 0.48, road.kerbRate, 0.025);
    setSfx('gravel_loop', road.gravelGain * 0.40, road.gravelRate, 0.05);
    setSfx('brake_rasp', road.brakeGain * 0.22, road.brakeRate, 0.045);
    setSfx('nitro_whoosh', boosting ? 0.30 : 0, boosting ? 1.0 + clamp(Math.abs(speedMs) / 80, 0, 0.25) : 1.0, 0.05);
    setSfx('tunnel_ambience', road.tunnelTarget * 0.24, 0.92 + clamp(Math.abs(speedMs) / 90, 0, 0.22), 0.14);

    // Smooth concrete tunnel convolution reverb send & low-mid bore resonance
    const sendTarget = road.tunnelTarget > 0 ? 0.48 : 0;
    const wetTarget = road.tunnelTarget > 0 ? clamp(0.45 + road.tunnelTarget * 0.35, 0.45, 0.82) : 0;
    this.tunnelSend?.gain.setTargetAtTime(sendTarget, now, 0.14);
    this.tunnelWetGain?.gain.setTargetAtTime(wetTarget, now, 0.14);
    this.tunnelResonanceFilter?.gain.setTargetAtTime(inTunnel ? 3.8 : 0, now, 0.16);
  }

  /**
   * Updates positional audio (distance rolloff, stereo pan, Doppler pitch) for up to 5 AI racers.
   */
  updateAiVehicles({
    active = false,
    listenerPos,
    listenerRight,
    listenerVel,
    aiRacers = [],
  } = {}) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    if (!aiRacers.length) return;
    this._ensureAiRigCount(aiRacers.length);
    this._refreshAiLoopBuffers(aiRacers);

    const now = this.ctx.currentTime;
    if (!active || !listenerPos) {
      for (const rig of this.aiVoices) {
        rig.masterGain.gain.setTargetAtTime(0, now, 0.08);
      }
      return;
    }

    for (let i = 0; i < aiRacers.length; i += 1) {
      const rig = this.aiVoices[i];
      const racer = aiRacers[i];
      const v = racer?.vehicle;
      if (!rig || !v || !rig.lowSrc || !rig.highSrc) continue;

      const spatial = computeSpatialAiParams({
        listenerPos,
        listenerRight,
        listenerVel,
        sourcePos: v.currPos,
        sourceVel: v.worldVel,
      });

      if (!spatial.audible) {
        rig.masterGain.gain.setTargetAtTime(0, now, 0.08);
        continue;
      }

      const normRpm = clamp((v.rpm - 1000) / Math.max(1000, (racer.carSpec.redlineRpm || 8200) - 1000), 0, 1);
      const lowMix = clamp(1 - normRpm * 0.8, 0.15, 0.95);
      const highMix = clamp(normRpm * 1.1, 0.1, 1.0);

      rig.masterGain.gain.setTargetAtTime(spatial.gain * 0.24, now, 0.045);
      if (rig.panner?.pan) {
        rig.panner.pan.setTargetAtTime(spatial.pan, now, 0.045);
      }
      rig.lowGain.gain.setTargetAtTime(lowMix, now, 0.05);
      rig.highGain.gain.setTargetAtTime(highMix, now, 0.05);

      const basePitch = clamp(0.75 + normRpm * 0.52, 0.72, 1.30);
      rig.lowSrc.playbackRate.setTargetAtTime(clamp(basePitch * spatial.doppler, 0.65, 1.48), now, 0.045);
      rig.highSrc.playbackRate.setTargetAtTime(clamp((basePitch * 0.96) * spatial.doppler, 0.68, 1.48), now, 0.045);
    }
  }

  updateCrowdAmbience({ active = false, excitement = 0.25 } = {}) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    this._ensureSfxLoopNodes();
    const node = this.sfxLoops.get('crowd_ambience');
    if (!node) return;
    const now = this.ctx.currentTime;
    const target = active ? clamp(0.03 + excitement * 0.11, 0, 0.16) : 0;
    node.gain.gain.setTargetAtTime(target, now, 0.25);
  }
}
