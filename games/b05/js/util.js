'use strict';
// ちいさな道具箱
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const easeOutBack = t => { t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// なめらかな1次元ゆらぎ（-1..1くらい）
function noise1(x) {
  return (Math.sin(x) + Math.sin(x * 1.618 + 1.3) * 0.6 + Math.sin(x * 2.718 + 4.1) * 0.35) / 1.95;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function rgba(c, a) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }
function mix(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }
// k>0 で白へ、k<0 で黒へ
function shade(c, k) { return k >= 0 ? mix(c, [255, 255, 255], k) : mix(c, [0, 0, 0], -k); }

function ellipsePath(ctx, x, y, rx, ry, rot) {
  ctx.ellipse(x, y, Math.max(1e-4, rx), Math.max(1e-4, ry), rot || 0, 0, TAU);
}

// 種つき乱数
function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ざらつきテクスチャ（毛並み・壁紙用）
function makeNoiseCanvas(size, seed, lo, hi, alpha) {
  const c = makeCanvas(size, size);
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  const r = mulberry(seed);
  for (let i = 0; i < size * size; i++) {
    const v = lo + (hi - lo) * r();
    img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = alpha;
  }
  x.putImageData(img, 0, 0);
  return c;
}

// 2つの円をつつむ形（吸盤のドーム用）
function hullPath(ctx, x1, y1, r1, x2, y2, r2) {
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
  if (d <= Math.abs(r1 - r2) + 0.01) {
    if (r1 >= r2) ctx.arc(x1, y1, r1, 0, TAU); else ctx.arc(x2, y2, r2, 0, TAU);
    return;
  }
  const phi = Math.atan2(dy, dx);
  const a = Math.acos(clamp((r1 - r2) / d, -1, 1));
  ctx.arc(x1, y1, r1, phi + a, phi - a + TAU);
  ctx.arc(x2, y2, r2, phi - a, phi + a);
  ctx.closePath();
}
