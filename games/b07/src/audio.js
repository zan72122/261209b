// 音（すべてその場で合成。録音ファイルは使わない）
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class Sound {
  constructor() {
    this.ctx = null;
    this.ok = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.ratio.value = 4;
      this.master = c.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(this.comp);
      this.comp.connect(c.destination);
      const len = c.sampleRate * 1.0;
      this.noise = c.createBuffer(1, len, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ok = true;
      this.startAmbience();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  get now() {
    return this.ctx.currentTime;
  }

  noiseBurst(t, dur, type, freq, q, vol, dest = this.master) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  tone(t, freq, dur, vol, type = 'sine', attack = 0.003, dest = this.master) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // 駒がマットに着地する「トン」＋木琴のような音（進むほど高くなる）
  knock(step) {
    if (!this.ok) return;
    const t = this.now + 0.005;
    this.noiseBurst(t, 0.09, 'lowpass', 520, 0.8, 0.5);
    this.tone(t, 150, 0.12, 0.35, 'sine', 0.002);
    this.noiseBurst(t, 0.035, 'bandpass', 1500, 3, 0.12);
    const semi = PENTA[Math.max(0, Math.min(PENTA.length - 1, step))];
    const f = 523.25 * Math.pow(2, semi / 12);
    this.tone(t + 0.01, f, 0.55, 0.22, 'sine', 0.003);
    this.tone(t + 0.01, f * 3.98, 0.1, 0.05, 'sine', 0.002);
  }

  // カタカタ（底のふちが床に当たる）
  tick(v) {
    if (!this.ok) return;
    const vol = Math.min(0.18, v * 0.05);
    if (vol < 0.01) return;
    const t = this.now + 0.002;
    this.noiseBurst(t, 0.03, 'bandpass', 900 + Math.random() * 300, 2.5, vol);
  }

  // 指でさわったときの小さな音
  touch() {
    if (!this.ok) return;
    const t = this.now + 0.002;
    this.noiseBurst(t, 0.05, 'bandpass', 2400, 1.2, 0.035);
  }

  // 花がひらく：きらきらと広がる音
  bloom() {
    if (!this.ok) return;
    const t = this.now + 0.02;
    const notes = [0, 4, 7, 12, 16, 19, 24];
    notes.forEach((n, i) => {
      const f = 523.25 * Math.pow(2, n / 12);
      const tt = t + i * 0.13;
      this.tone(tt, f, 1.8, 0.16, 'sine', 0.004);
      this.tone(tt, f * 2.76, 0.6, 0.03, 'sine', 0.002);
    });
    // あたたかい和音
    const c = this.ctx;
    const pad = c.createGain();
    pad.gain.setValueAtTime(0.0001, t);
    pad.gain.exponentialRampToValueAtTime(0.09, t + 0.7);
    pad.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    pad.connect(lp);
    lp.connect(this.master);
    for (const n of [-12, -5, 0, 4, 7]) {
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.value = 261.63 * Math.pow(2, n / 12) * (1 + (Math.random() - 0.5) * 0.004);
      o.connect(pad);
      o.start(t);
      o.stop(t + 4);
    }
    // 光が差す「ふわっ」
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.7;
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(5000, t + 1.6);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t);
    s.stop(t + 2.5);
  }

  // 花のところにまた来たとき・花にさわったとき
  chime() {
    if (!this.ok) return;
    const t = this.now + 0.01;
    [12, 16, 19].forEach((n, i) => {
      const f = 523.25 * Math.pow(2, n / 12);
      this.tone(t + i * 0.09, f, 0.9, 0.1, 'sine', 0.004);
    });
  }

  // 窓の外の小鳥
  chirp(loud = 1) {
    if (!this.ok) return;
    const c = this.ctx;
    const n = 2 + Math.floor(Math.random() * 3);
    const base = 2800 + Math.random() * 1400;
    let t = this.now + 0.02;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator();
      o.type = 'sine';
      const g = c.createGain();
      const d = 0.06 + Math.random() * 0.05;
      o.frequency.setValueAtTime(base * 0.9, t);
      o.frequency.exponentialRampToValueAtTime(base * 1.35, t + d * 0.4);
      o.frequency.exponentialRampToValueAtTime(base * 0.8, t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.025 * loud, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d + 0.04 + Math.random() * 0.06;
    }
  }

  // 外の空気（ごく小さい風の音）
  startAmbience() {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    const g = c.createGain();
    g.gain.value = 0.018;
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start();
    this.amb = g;
  }

  suspend(on) {
    if (!this.ctx) return;
    if (on) this.ctx.suspend();
    else this.ctx.resume();
  }
}
