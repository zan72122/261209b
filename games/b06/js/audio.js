'use strict';
// ---- 効果音（すべて合成。最初のタップで開始） ----
const AU = {
  ctx: null, m: null, nb: null, windG: null, windF: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    this.m = ctx.createGain(); this.m.gain.value = 0.75;
    this.m.connect(comp); comp.connect(ctx.destination);
    const len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nb = b;
    // そよ風（ずっと鳴っている小さな環境音）
    const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'lowpass'; this.windF.frequency.value = 420;
    this.windG = ctx.createGain(); this.windG.gain.value = 0.0;
    src.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.m); src.start();
  },
  get ok() { return !!this.ctx && this.ctx.state === 'running'; },
  now() { return this.ctx.currentTime; },
  g(v, t0, a, dec) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
    g.connect(this.m); return g;
  },
  noise(t0, dur, type, f, q, v, a, f2) {
    const s = this.ctx.createBufferSource(); s.buffer = this.nb;
    const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    s.connect(fl); fl.connect(this.g(v, t0, a, dur));
    s.start(t0, Math.random() * 1.5); s.stop(t0 + a + dur + 0.05);
  },
  tone(type, f0, f1, t0, a, dur, v) {
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + a + dur * 0.7);
    o.connect(this.g(v, t0, a, dur)); o.start(t0); o.stop(t0 + a + dur + 0.05);
    return o;
  },
  // トランポリンの「ぼよん」
  boing(v, base) {
    if (!this.ok) return; const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 2.1, t + 0.28);
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
    lfo.frequency.value = 22; lg.gain.value = base * 0.09; lfo.connect(lg); lg.connect(o.frequency);
    o.connect(this.g(v, t, 0.012, 0.34)); o.start(t); o.stop(t + 0.4); lfo.start(t); lfo.stop(t + 0.4);
    this.tone('sine', base * 0.5, base * 0.32, t, 0.005, 0.16, v * 0.9);
  },
  thump(v) {
    if (!this.ok) return; const t = this.now();
    this.tone('sine', 120, 50, t, 0.004, 0.14, v);
    this.noise(t, 0.08, 'lowpass', 700, 0.7, v * 0.5, 0.003);
    this.noise(t + 0.01, 0.07, 'bandpass', 2600, 6, v * 0.18, 0.004); // バネのきしみ
  },
  tick(v) { if (!this.ok) return; const t = this.now(); this.tone('sine', 880, 760, t, 0.004, 0.08, v || 0.06); },
  pop(v) { if (!this.ok) return; const t = this.now(); this.tone('sine', 520, 900, t, 0.004, 0.07, v || 0.06); },
  hop() { if (!this.ok) return; const t = this.now(); this.tone('triangle', 330, 660, t, 0.01, 0.18, 0.08); },
  whoosh(v, dur) { if (!this.ok) return; const t = this.now(); this.noise(t, dur, 'bandpass', 380, 1.2, v, 0.08, 1900); },
  // 重なった人数ぶんの和音
  chord(n) {
    if (!this.ok) return; const t = this.now();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < n && i < 4; i++) this.tone('triangle', notes[i], notes[i] * 1.004, t + i * 0.035, 0.01, 0.9, 0.05);
  },
  chime() {
    if (!this.ok) return; const t = this.now();
    const notes = [1046.5, 1318.5, 1568, 2093, 2637, 3136];
    notes.forEach((f, i) => { this.tone('sine', f, f, t + i * 0.09, 0.004, 1.4, 0.06); this.tone('triangle', f * 2, f * 2, t + i * 0.09, 0.003, 0.3, 0.015); });
  },
  rustle(v) { if (!this.ok) return; const t = this.now(); this.noise(t, 0.5, 'highpass', 2400, 0.5, v, 0.1); },
  chirp() {
    if (!this.ok) return; const t = this.now(); const n = 2 + (Math.random() * 2 | 0);
    for (let i = 0; i < n; i++) { const s = t + i * 0.13 + Math.random() * 0.03; this.tone('sine', 4300, 3000, s, 0.005, 0.05, 0.025); }
  },
  setWind(w) { if (this.ctx) { this.windG.gain.setTargetAtTime(0.008 + w * 0.02, this.now(), 0.3); this.windF.frequency.setTargetAtTime(300 + w * 500, this.now(), 0.3); } },
};
