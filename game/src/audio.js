// All sound is synthesised with the Web Audio API, so the game loads no audio file
// and works offline: short noise bursts for impacts, clicks for tools, a filtered
// boom for charges and a rising chime when a challenge is cleared.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.lastImpact = 0;
  }

  /** Browsers only allow audio after a gesture, so this runs on the first click. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Ctor) {
      this.enabled = false;
      return;
    }
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  get ready() {
    return this.enabled && this.ctx && this.ctx.state === 'running';
  }

  noiseBuffer(seconds = 0.5) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  tone(freq, duration, type = 'sine', gain = 0.2, slideTo = null) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + duration);
  }

  burst(duration, freq, gain, q = 1) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(Math.max(0.1, duration));
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
  }

  click() {
    this.tone(660, 0.05, 'square', 0.05);
  }

  place() {
    this.tone(180, 0.09, 'triangle', 0.16, 120);
    this.burst(0.06, 900, 0.08, 2);
  }

  bolt() {
    this.tone(1200, 0.04, 'square', 0.06);
    this.burst(0.05, 2400, 0.06, 3);
  }

  snap() {
    this.burst(0.16, 1600, 0.18, 1.4);
    this.tone(320, 0.14, 'sawtooth', 0.1, 90);
  }

  impact(strength) {
    const now = performance.now();
    if (now - this.lastImpact < 40) return;
    this.lastImpact = now;
    this.burst(0.12 + strength * 0.1, 220 + strength * 900, 0.06 + strength * 0.16, 0.9);
  }

  boom() {
    this.burst(0.7, 120, 0.5, 0.7);
    this.tone(90, 0.7, 'sine', 0.35, 30);
  }

  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.26, 'triangle', 0.18), i * 110);
    });
  }

  fail() {
    this.tone(220, 0.4, 'sawtooth', 0.14, 110);
  }
}
