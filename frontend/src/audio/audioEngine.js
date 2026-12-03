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

  updateEngine({ active = false, rpm = 1000, maxRpm = 8500, throttle = 0, slipRatio = 0 }) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.tireGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const rpmNorm = Math.min(1, Math.max(0.08, rpm / Math.max(4000, maxRpm)));
    const baseFreq = 42 + rpmNorm * 142;
    this.oscA.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.oscB.frequency.setTargetAtTime(baseFreq * 0.502, now, 0.03);
    this.filter.frequency.setTargetAtTime(220 + rpmNorm * 1350 + Math.abs(throttle) * 320, now, 0.04);
    this.engineGain.gain.setTargetAtTime(0.24 + Math.abs(throttle) * 0.18, now, 0.04);

    const squeal = Math.min(0.18, Math.max(0, (slipRatio - 0.35) * 0.28));
    this.tireGain.gain.setTargetAtTime(squeal, now, 0.05);
  }
}
