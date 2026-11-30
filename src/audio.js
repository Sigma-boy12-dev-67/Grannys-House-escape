// Fully procedural audio (WebAudio) - no sound files needed.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.beatT = 0;
    this.nextCreak = 8;
  }

  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    // white-noise buffer used for steps, thumps, rustles
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    // low ambient drone
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.05;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    [41, 43.5, 82.4].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = f > 80 ? 'triangle' : 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      o.start();
    });
    lp.connect(this.droneGain);
    this.droneGain.connect(this.master);
  }

  _noise(dur, freq, q, vol, type = 'lowpass') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }

  _tone(freq, dur, vol, type = 'sine', slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  step(vol = 0.5) {
    this._noise(0.14, 220, 1, 0.35 * vol);
  }

  grannyStep(dist) {
    const v = Math.max(0, 1 - dist / 20);
    if (v > 0.02) this._noise(0.22, 120, 2, 1.1 * v);
  }

  creak(vol = 0.3) {
    this._tone(110 + Math.random() * 40, 0.9, vol * 0.4, 'sawtooth', 70);
  }

  thump(vol = 0.8) {
    this._noise(0.4, 90, 1, vol);
    this._tone(60, 0.35, vol * 0.6, 'sine', 35);
  }

  rustle() {
    this._noise(0.5, 1800, 0.7, 0.25, 'bandpass');
  }

  chime() {
    this._tone(880, 0.5, 0.15, 'sine');
    this._tone(1320, 0.7, 0.12, 'sine', null, 0.12);
  }

  clunk() {
    this._noise(0.12, 900, 3, 0.5, 'bandpass');
    this._tone(150, 0.2, 0.3, 'square', 90);
  }

  sting() {
    this._tone(220, 1.2, 0.2, 'sawtooth', 160);
    this._tone(233, 1.2, 0.2, 'sawtooth', 150);
    this._noise(0.8, 2500, 1, 0.15, 'highpass');
  }

  update(dt, danger) {
    if (!this.ctx) return;
    this.droneGain.gain.value = 0.05 + danger * 0.12;
    if (danger > 0.15) {
      this.beatT -= dt;
      if (this.beatT <= 0) {
        this.beatT = 0.9 - danger * 0.45;
        this._tone(55, 0.12, 0.5 * danger, 'sine', 40);
        this._tone(50, 0.12, 0.35 * danger, 'sine', 38, 0.18);
      }
    }
    this.nextCreak -= dt;
    if (this.nextCreak <= 0) {
      this.nextCreak = 8 + Math.random() * 14;
      this.creak(0.12);
    }
  }
}
