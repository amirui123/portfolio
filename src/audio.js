// Pure Web Audio API synthesizer — zero external audio files.
// Starts OFF by default; unlocks cleanly on explicit user toggle.

export class SoundEngine {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.master = null;
    this.dragOsc = null;
    this.dragGain = null;
    this.dragFilter = null;
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  setEnabled(next) {
    this.enabled = Boolean(next);
    if (this.enabled) {
      const ctx = this._ensureContext();
      if (ctx && this.master) {
        const now = ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(0.32, now, 0.08);
        this.playTogglePing(true);
      }
    } else if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.0, now, 0.06);
      this.stopMagneticHum();
    }
    return this.enabled;
  }

  playTogglePing(on) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(on ? 440 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 660 : 210, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playIgnite() {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.55);

    sub.type = 'triangle';
    sub.frequency.setValueAtTime(55, now);
    sub.frequency.exponentialRampToValueAtTime(82.4, now + 0.7);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    osc.connect(gain);
    sub.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 1.2);
    sub.stop(now + 1.2);
  }

  playBeat(pitch = 293.66) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.03, now + 0.45);

    filter.type = 'lowpass';
    filter.frequency.value = 1400;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  playParticleGather() {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const duration = 1.1;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 4.5;
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.85);
    filter.frequency.exponentialRampToValueAtTime(640, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
  }

  updateMagneticHum(proximity /* 0..1 */) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    if (!this.dragOsc) {
      this.dragOsc = this.ctx.createOscillator();
      this.dragFilter = this.ctx.createBiquadFilter();
      this.dragGain = this.ctx.createGain();
      this.dragOsc.type = 'triangle';
      this.dragOsc.frequency.value = 110;
      this.dragFilter.type = 'lowpass';
      this.dragFilter.frequency.value = 320;
      this.dragGain.gain.value = 0.0001;
      this.dragOsc.connect(this.dragFilter);
      this.dragFilter.connect(this.dragGain);
      this.dragGain.connect(this.master);
      this.dragOsc.start(now);
    }

    const clamped = Math.max(0, Math.min(1, proximity));
    this.dragOsc.frequency.setTargetAtTime(110 + clamped * 220, now, 0.05);
    this.dragFilter.frequency.setTargetAtTime(300 + clamped * 1600, now, 0.05);
    this.dragGain.gain.setTargetAtTime(0.025 + clamped * 0.14, now, 0.05);
  }

  stopMagneticHum() {
    if (this.dragOsc && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.dragGain.gain.cancelScheduledValues(now);
        this.dragGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.dragOsc.stop(now + 0.12);
      } catch {
        // Already stopped
      }
      this.dragOsc = null;
      this.dragGain = null;
      this.dragFilter = null;
    }
  }

  playDropImpact() {
    this.stopMagneticHum();
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    // 1. Subtle snap click at exact impact
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'sine';
    click.frequency.setValueAtTime(980, now);
    click.frequency.exponentialRampToValueAtTime(180, now + 0.045);
    clickGain.gain.setValueAtTime(0.22, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    click.connect(clickGain);
    clickGain.connect(this.master);
    click.start(now);
    click.stop(now + 0.06);

    // 2. After the 120ms freeze, unleash the shockwave boom + harmonic bloom
    const post = now + 0.12;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, post);
    sub.frequency.exponentialRampToValueAtTime(36, post + 0.85);
    subGain.gain.setValueAtTime(0.0001, post);
    subGain.gain.linearRampToValueAtTime(0.55, post + 0.018);
    subGain.gain.exponentialRampToValueAtTime(0.0001, post + 1.15);
    sub.connect(subGain);
    subGain.connect(this.master);
    sub.start(post);
    sub.stop(post + 1.2);

    // Shimmer chord in cold electric-blue harmonics
    [261.63, 392.0, 523.25].forEach((freq, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = idx === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(freq, post);
      o.frequency.exponentialRampToValueAtTime(freq * 1.015, post + 1.6);
      g.gain.setValueAtTime(0.0001, post);
      g.gain.linearRampToValueAtTime(0.08 / (idx + 1), post + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, post + 1.85);
      o.connect(g);
      g.connect(this.master);
      o.start(post);
      o.stop(post + 1.9);
    });
  }

  playMorphCue(index = 0) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const freqs = [293.66, 369.99, 440.0];
    const f = freqs[index % freqs.length];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * 0.94, now);
    osc.frequency.exponentialRampToValueAtTime(f, now + 0.18);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  playGridSnap() {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playSphereMorph(open = true) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(open ? 240 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 540 : 210, now + 0.28);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.36);
  }
}
