/**
 * Lightweight Web Audio synthesizer generating procedural motorsport engine rumble,
 * tire slip screech, and race countdown tones with safe mute toggling.
 */
export class RaceAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineGain = null;
    this.tireGain = null;
    this.oscA = null;
    this.oscB = null;
    this.filter = null;
    this.muted = typeof window !== 'undefined' && window.localStorage?.getItem('apex_muted') === '1';
    this.ready = false;
  }

  unlock() {
    if (this.ready || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.22;
      this.master.connect(this.ctx.destination);

      // Engine harmonic drone (low-passed sawtooth + sub triangle)
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 340;
      this.filter.Q.value = 2.8;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      this.filter.connect(this.engineGain);
      this.engineGain.connect(this.master);

      this.oscA = this.ctx.createOscillator();
      this.oscA.type = 'sawtooth';
      this.oscA.frequency.value = 62;
      this.oscA.connect(this.filter);

      this.oscB = this.ctx.createOscillator();
      this.oscB.type = 'triangle';
      this.oscB.frequency.value = 31;
      this.oscB.connect(this.filter);

      this.oscA.start();
      this.oscB.start();

      // Filtered white noise buffer for high-slip tire squeal
      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;

      const tireBand = this.ctx.createBiquadFilter();
      tireBand.type = 'bandpass';
      tireBand.frequency.value = 1450;
      tireBand.Q.value = 5.5;

      this.tireGain = this.ctx.createGain();
      this.tireGain.gain.value = 0.0;

      noise.connect(tireBand);
      tireBand.connect(this.tireGain);
      this.tireGain.connect(this.master);
      noise.start();

      // Stadium crowd applause & atmospheric bed filtered from pinked noise buffer
      const crowdNoise = this.ctx.createBufferSource();
      crowdNoise.buffer = noiseBuf;
      crowdNoise.loop = true;

      const crowdFilter = this.ctx.createBiquadFilter();
      crowdFilter.type = 'bandpass';
      crowdFilter.frequency.value = 680;
      crowdFilter.Q.value = 0.85;

      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = 0.0;

      crowdNoise.connect(crowdFilter);
      crowdFilter.connect(this.crowdGain);
      this.crowdGain.connect(this.master);
      crowdNoise.start();

      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  setMuted(mute) {
    this.muted = Boolean(mute);
    if (typeof window !== 'undefined') {
      window.localStorage?.setItem('apex_muted', this.muted ? '1' : '0');
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.22, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  playTone(freq = 440, duration = 0.14, gainVal = 0.25) {
    if (!this.ready || this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + duration);
  }

  playShiftBlip(upshift = true) {
    if (!this.ready || this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(upshift ? 130 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(upshift ? 72 : 115, now + 0.08);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playCollision(impactStrength = 6) {
    if (!this.ready || this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const amp = Math.min(0.45, Math.max(0.08, impactStrength * 0.025));
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  updateEngine({
    active = false,
    rpm = 1000,
    maxRpm = 8500,
    throttle = 0,
    slipRatio = 0,
    inTunnel = false,
  }) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.tireGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const rpmNorm = Math.min(1, Math.max(0.08, rpm / Math.max(4000, maxRpm)));
    const baseFreq = 42 + rpmNorm * 146;
    this.oscA.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.oscB.frequency.setTargetAtTime(baseFreq * 0.502, now, 0.03);
    const tunnelCutoffBoost = inTunnel ? 380 : 0;
    this.filter.Q.setTargetAtTime(inTunnel ? 6.4 : 2.8, now, 0.1);
    this.filter.frequency.setTargetAtTime(
      220 + rpmNorm * 1350 + Math.abs(throttle) * 320 + tunnelCutoffBoost,
      now,
      0.04
    );
    this.engineGain.gain.setTargetAtTime(
      (0.24 + Math.abs(throttle) * 0.18) * (inTunnel ? 1.18 : 1.0),
      now,
      0.04
    );

    const squeal = Math.min(0.18, Math.max(0, (slipRatio - 0.35) * 0.28));
    this.tireGain.gain.setTargetAtTime(squeal, now, 0.05);
  }

  updateCrowdAmbience({ active = false, excitement = 0.25 } = {}) {
    if (!this.ready || !this.crowdGain || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const targetGain = active ? Math.min(0.14, Math.max(0.015, excitement * 0.11)) : 0.0;
    this.crowdGain.gain.setTargetAtTime(targetGain, now, 0.35);
  }
}
