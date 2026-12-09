'use strict';
/* ============================================================
   core.js — 共通ユーティリティ / 地形 / 物理ヘルパ / 音
   座標系: ワールド単位、y は下向きが正（canvas と同じ）
   ボール半径 R=50 ≒ 実物 33cm（直径65cmのバランスボール）
   ============================================================ */

const TAU = Math.PI * 2;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); }
function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function hash1(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
let RNG = mulberry32(26120902);
function rnd(a, b) { if (a === undefined) return RNG(); if (b === undefined) { b = a; a = 0; } return a + (b - a) * RNG(); }

function hex(h) { h = h.replace('#', ''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; }
function shade(c, k) { return k >= 0 ? mix(c, [255, 255, 255], k) : mix(c, [0, 0, 0], -k); }

// なめらかな1次元ノイズ
function makeNoise1(seed) {
  const r = mulberry32(seed), N = 512, v = new Float32Array(N);
  for (let i = 0; i < N; i++) v[i] = r() * 2 - 1;
  return function (x) {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    const a = v[i & 511], b = v[(i + 1) & 511];
    return a + (b - a) * u;
  };
}
const _nA = makeNoise1(11), _nB = makeNoise1(29), _nC = makeNoise1(47);
function fbm1(x) { return _nA(x) * 0.6 + _nB(x * 2.13 + 5.1) * 0.28 + _nC(x * 4.37 + 1.7) * 0.12; }
// 風: 空間を流れていく突風の波 + ゆっくりした全体の揺れ   おおよそ -1..1
let WIND_BOOST = 0;
function wind(x, t) {
  const w = 0.35 + 0.45 * fbm1(x * 0.0026 - t * 0.33) + 0.2 * Math.sin(t * 0.7 + x * 0.0013);
  return w * (1 + WIND_BOOST);
}

/* ---------------- 世界（地形） ---------------- */
const R = 50;            // ボール半径
const G = 2300;          // 重力加速度
const S0 = 170;          // 広場での間隔
const HB = 1150;         // 丘のふもと
const TS = 2350;         // 丘の上（平らな所）のはじまり
const TE = 3150;         // 丘の上のおわり
const HH = 360;          // 丘の高さ
const BACKLEN = 720;
const START_X = [250, 420, 590, 760, 930];
const TOP_SLOTS = [TS + 110, TS + 250, TS + 390, TS + 530, TS + 670];
const CLUSTER_X = TS + 400;
const TREE_X = TS + 470;
const YH = -76;          // 地平線（画面固定）

function ground(x) {
  if (x < HB) return 0;
  if (x < TS) {
    const t = (x - HB) / (TS - HB);
    // ふもとは少し急に立ち上がり、上はなだらかに平らへ
    const a = t * t * (3 - 2 * t), b = 1 - (1 - t) * (1 - t);
    const foot = Math.min(1, t / 0.04);
    return -HH * (0.5 * a + 0.5 * b * (0.6 + 0.4 * foot * foot * (3 - 2 * foot)));
  }
  if (x < TE) return -HH - 14 * Math.sin(Math.PI * (x - TS) / (TE - TS));
  const t = Math.min(1, (x - TE) / BACKLEN);
  return -HH + 230 * t * t * (3 - 2 * t);
}
function slope(x) { return ground(x + 0.5) - ground(x - 0.5); }
function gnormal(x) { const s = slope(x), l = Math.sqrt(1 + s * s); return [s / l, -1 / l]; }
// 地面に乗っているときのボール中心
function restPos(x) {
  let u = x;
  for (let k = 0; k < 4; k++) { const n = gnormal(u); u = x - n[0] * R; }
  const n = gnormal(u);
  return [u + n[0] * R, ground(u) + n[1] * R];
}
function gdist(x, y) { const s = slope(x); return (ground(x) - y) / Math.sqrt(1 + s * s); }
// 放物線: (x0,y0) から頂点 ya を通って (x1,y1) へ
function ballistic(x0, y0, x1, y1, ya) {
  const up = Math.max(2, y0 - ya), dn = Math.max(2, y1 - ya);
  const t1 = Math.sqrt(2 * up / G), t2 = Math.sqrt(2 * dn / G);
  const T = t1 + t2;
  return { vx: (x1 - x0) / T, vy: -Math.sqrt(2 * G * up), T: T };
}

/* ---------------- 音（WebAudio で合成。声・言葉はなし） ---------------- */
const AudioFX = {
  ctx: null, ready: false,
  unlock() {
    try {
      if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = new AC();
      this.ctx = c;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
      comp.connect(c.destination);
      this.master = c.createGain(); this.master.gain.value = 0.85; this.master.connect(comp);
      this.rev = c.createConvolver(); this.rev.buffer = this._impulse(1.4);
      this.revGain = c.createGain(); this.revGain.gain.value = 0.22;
      this.rev.connect(this.revGain); this.revGain.connect(this.master);
      const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = nb;
      // ブラウンノイズ（風）
      const bb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), e = bb.getChannelData(0);
      let last = 0;
      for (let i = 0; i < e.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; e[i] = last * 3.5; }
      this.brown = bb;
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
      if (c.state !== 'running') c.resume();
      this.ready = true;
      this._startWind();
    } catch (err) { this.ready = false; }
  },
  _impulse(sec) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 200 ? i / 200 : 1);
    }
    return b;
  },
  _out(vol, wet) {
    const g = this.ctx.createGain(); g.gain.value = vol; g.connect(this.master);
    if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.rev); }
    return g;
  },
  _startWind() {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.brown; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = c.createGain(); g.gain.value = 0.05;
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start();
    this.windGain = g; this.windLP = lp;
    // 葉ずれ
    const s2 = c.createBufferSource(); s2.buffer = this.noise; s2.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.6;
    const g2 = c.createGain(); g2.gain.value = 0.0;
    s2.connect(bp); bp.connect(g2); g2.connect(this.master); s2.start();
    this.leafGain = g2;
  },
  setAmbient(windAmt, leafAmt) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.03 + 0.05 * windAmt, t, 0.3);
    this.windLP.frequency.setTargetAtTime(300 + 400 * windAmt, t, 0.3);
    this.leafGain.gain.setTargetAtTime(0.006 + 0.012 * leafAmt, t, 0.4);
  },
  // ボヨン（ボールがつぶれて戻る音）
  boyon(f, s) {
    if (!this.ready) return;
    s = clamp(s === undefined ? 1 : s, 0.2, 1.4);
    const c = this.ctx, t = c.currentTime + 0.005, out = this._out(0.9, 0.35);
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.6, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.22, t + 0.055);
    o.frequency.exponentialRampToValueAtTime(f * 0.9, t + 0.2);
    o.frequency.exponentialRampToValueAtTime(f * 1.02, t + 0.42);
    const lfo = c.createOscillator(); lfo.frequency.value = 12;
    const lg = c.createGain(); lg.gain.setValueAtTime(f * 0.1, t); lg.gain.exponentialRampToValueAtTime(f * 0.004, t + 0.55);
    lfo.connect(lg); lg.connect(o.frequency);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.6 * s, t + 0.014);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    o.connect(og); og.connect(out);
    const o2 = c.createOscillator(); o2.type = 'triangle';
    o2.frequency.setValueAtTime(f * 1.3, t); o2.frequency.exponentialRampToValueAtTime(f * 2.02, t + 0.06);
    const g2 = c.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.12 * s, t + 0.02);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o2.connect(g2); g2.connect(out);
    const n = c.createBufferSource(); n.buffer = this.noise;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const ng = c.createGain(); ng.gain.setValueAtTime(0.55 * s, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    o.start(t); o.stop(t + 0.7); lfo.start(t); lfo.stop(t + 0.7); o2.start(t); o2.stop(t + 0.4);
    n.start(t, Math.random()); n.stop(t + 0.16);
  },
  // 音程のある「ポン」
  note(f, vol, when, dur) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + (when || 0) + 0.005, out = this._out(vol || 0.16, 0.6);
    dur = dur || 1.2;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out);
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 3.98;
    const g2 = c.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.25, t + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o2.connect(g2); g2.connect(out);
    o.start(t); o.stop(t + dur + 0.05); o2.start(t); o2.stop(t + 0.25);
  },
  // 着地（草 / 土）
  land(s, grass) {
    if (!this.ready) return;
    s = clamp(s, 0.1, 1.2);
    const c = this.ctx, t = c.currentTime + 0.004, out = this._out(0.8, 0.15);
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * s, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(out);
    const n = c.createBufferSource(); n.buffer = this.noise;
    const f = c.createBiquadFilter();
    if (grass) { f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.5; }
    else { f.type = 'lowpass'; f.frequency.value = 900; }
    const ng = c.createGain(); ng.gain.setValueAtTime((grass ? 0.22 : 0.3) * s, t); ng.gain.exponentialRampToValueAtTime(0.001, t + (grass ? 0.22 : 0.15));
    n.connect(f); f.connect(ng); ng.connect(out);
    o.start(t); o.stop(t + 0.25); n.start(t, Math.random()); n.stop(t + 0.25);
  },
  // 押したときのキュッ
  squeak(s) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + 0.004, out = this._out(0.05 * (s || 1), 0.2);
    const o = c.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(980, t + 0.12);
    const trem = c.createOscillator(); trem.frequency.value = 38; const tg = c.createGain(); tg.gain.value = 120;
    trem.connect(tg); tg.connect(o.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.18); trem.start(t); trem.stop(t + 0.18);
  },
  // ハトの羽ばたき
  flutter(s) {
    if (!this.ready) return;
    const c = this.ctx, t0 = c.currentTime + 0.01, out = this._out(0.5 * (s || 1), 0.15);
    const k = 9 + Math.floor(Math.random() * 4);
    for (let i = 0; i < k; i++) {
      const t = t0 + i * 0.075 + Math.random() * 0.01;
      const n = c.createBufferSource(); n.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300 + Math.random() * 500; f.Q.value = 0.9;
      const g = c.createGain(); const a = 0.35 * (1 - i / k * 0.7);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      n.connect(f); f.connect(g); g.connect(out);
      n.start(t, Math.random() * 1.5); n.stop(t + 0.07);
    }
  },
  // 小鳥のさえずり
  chirp(vol) {
    if (!this.ready) return;
    const c = this.ctx, t0 = c.currentTime + 0.01, out = this._out(vol || 0.05, 0.5);
    const base = 2600 + Math.random() * 1600, k = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < k; i++) {
      const t = t0 + i * (0.09 + Math.random() * 0.05);
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(base, t);
      o.frequency.exponentialRampToValueAtTime(base * (1.35 + Math.random() * 0.3), t + 0.035);
      o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.07);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.09);
    }
  },
  // 雲が晴れるときの和音
  sunrise() {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + 0.02;
    const out = this._out(0.22, 0.7);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(3200, t + 2.2);
    lp.connect(out);
    [261.63, 329.63, 392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 8;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 1.2 + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + 5.6);
    });
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => this.note(f, 0.07, 0.6 + i * 0.16, 1.6));
  },
  whoosh(s) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + 0.01, out = this._out(0.35 * (s || 1), 0.2);
    const n = c.createBufferSource(); n.buffer = this.brown;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.8); f.frequency.exponentialRampToValueAtTime(350, t + 2.2);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + 2.5);
  },
  roll(s) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + 0.01, out = this._out(0.25 * (s || 1), 0.1);
    const n = c.createBufferSource(); n.buffer = this.brown;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random()); n.stop(t + 2.7);
  }
};
