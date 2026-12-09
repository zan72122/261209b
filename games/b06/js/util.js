'use strict';
// ---- 基本ユーティリティとカメラ（透視投影） ----
const TAU = Math.PI * 2, GRAV = 9.8;
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const RND = mulberry32(261207);
const rr = (a, b) => a + (b - a) * RND();
const col = (c, a) => (a === undefined || a >= 1)
  ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'
  : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a < 0 ? 0 : a).toFixed(3) + ')';
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

const G = {
  W: 1, H: 1, dpr: 1, cv: null, ctx: null,
  time: 0, real: 0, ts: 1, tsT: 1,
  wind: 0, gust: 0,
  light: 0.8, lightT: 0.8, sunOut: 0,
  cam: { x: 0, h: 3, D: 9, F: 600, F0: 600, cx: 0, cy: 0, cy0: 0, L: 0, Lt: 0, Lv: 0, track: 3 },
  haze: [200, 222, 238],
  lastInput: 0,
};

// 世界座標 (x 右, y 上, z 奥) → 画面
function proj(x, y, z) {
  const c = G.cam; let d = z + c.D; if (d < 0.3) d = 0.3;
  const k = c.F / d;
  return [c.cx + (x - c.x) * k, c.cy - (y - c.h) * k, k];
}
// 画面上の点を奥行き z の平面に戻す
function unproj(sx, sy, z) {
  const c = G.cam, k = c.F / (z + c.D);
  return [c.x + (sx - c.cx) / k, c.h - (sy - c.cy) / k];
}
function camApply() {
  const c = G.cam, L = c.L;
  c.h = lerp(3, c.track + 0.6, L); c.D = lerp(9, 4.6, L); c.F = c.F0;
  c.cx = G.W / 2; c.cy = lerp(c.cy0, 0.46 * G.H, L); c.x = 0.12 * L;
}
function camResize() {
  const W = G.W, H = G.H, c = G.cam;
  const F = Math.min(0.806 * H, 1.2 * W);
  c.F0 = F;
  const extra = Math.max(0, 0.84 * H - 1.042 * F);
  const gy = 0.86 * H - extra * 0.25;
  c.cy0 = gy - 3 * F / 9;
  camApply();
}
// 大気遠近（遠いほど霞む）
function hazed(c, z) { return mixc(c, G.haze, 1 - Math.exp(-Math.max(0, z) / 420)); }
