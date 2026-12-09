// 共通ユーティリティ（数学・乱数・イージング・射影カメラ）
'use strict';
const G = window.G = {};

G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.lerp = (a, b, t) => a + (b - a) * t;
G.smooth = t => { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
G.ease = t => { t = G.clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
G.easeOut = t => { t = G.clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
G.rand = (a, b) => a + Math.random() * (b - a);
G.pick = arr => arr[(Math.random() * arr.length) | 0];

// 決定的な乱数（模様を毎回同じにするため）
G.rng = function (seed) {
  let s = seed >>> 0 || 1;
  return function () {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return (s >>> 0) / 4294967296;
  };
};

// なめらかな揺らぎ（いくつかの正弦の和）
G.wob = (t, seed) => {
  const k = seed * 1.618;
  return (Math.sin(t * 1.13 + k) * 0.5 + Math.sin(t * 2.31 + k * 2.7) * 0.3 + Math.sin(t * 0.47 + k * 5.1) * 0.2);
};

G.mixColor = (c1, c2, t) => {
  return [
    Math.round(G.lerp(c1[0], c2[0], t)),
    Math.round(G.lerp(c1[1], c2[1], t)),
    Math.round(G.lerp(c1[2], c2[2], t)),
  ];
};
G.rgb = (c, a) => a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
G.shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

// ---------- 射影カメラ ----------
// 世界座標: x 右, y 上, z 奥（z=0 が断面）。単位はメートル。
const C = G.cam = { x: 0, y: 1.25, F: 4.2, zoom: 200, vx: 0, vy: 0, W: 800, H: 600 };

G.P = function (x, y, z) {
  const s = C.F / (C.F + z) * C.zoom;
  return { x: C.vx + (x - C.x) * s, y: C.vy - (y - C.y) * s, s };
};
G.sx = (x, z) => C.vx + (x - C.x) * C.F / (C.F + z) * C.zoom;
G.sy = (y, z) => C.vy - (y - C.y) * C.F / (C.F + z) * C.zoom;
G.sc = z => C.F / (C.F + z) * C.zoom;

G.path = function (ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
};
G.fillPts = function (ctx, pts, style) {
  G.path(ctx, pts);
  ctx.fillStyle = style;
  ctx.fill();
};

// 正面向きの長方形（奥行き z）
G.rectZ = function (x0, y0, x1, y1, z) {
  const a = G.P(x0, y1, z), b = G.P(x1, y0, z);
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y, s: a.s };
};
// 水平面（床・天井）
G.quadY = (x0, x1, y, z0, z1) => [G.P(x0, y, z0), G.P(x1, y, z0), G.P(x1, y, z1), G.P(x0, y, z1)];
// 側壁（x 一定）
G.quadX = (x, y0, y1, z0, z1) => [G.P(x, y0, z0), G.P(x, y1, z0), G.P(x, y1, z1), G.P(x, y0, z1)];

// 外から見た箱（家具など）
G.box = function (ctx, x0, x1, y0, y1, z0, z1, front, top, side, bottom) {
  if (C.y > y1 && top) G.fillPts(ctx, G.quadY(x0, x1, y1, z0, z1), top);
  if (C.y < y0 && bottom) G.fillPts(ctx, G.quadY(x0, x1, y0, z0, z1), bottom);
  if (C.x < x0 && side) G.fillPts(ctx, G.quadX(x0, y0, y1, z0, z1), side);
  if (C.x > x1 && side) G.fillPts(ctx, G.quadX(x1, y0, y1, z0, z1), side);
  const r = G.rectZ(x0, y0, x1, y1, z0);
  ctx.fillStyle = front;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  return r;
};

G.rrect = function (ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

G.ellipse = function (ctx, x, y, rx, ry, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, Math.PI * 2);
};

// 柔らかい円形の光・影
G.glow = function (ctx, x, y, r, color, a) {
  if (r <= 0.5 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, G.rgb(color, a));
  g.addColorStop(0.45, G.rgb(color, a * 0.45));
  g.addColorStop(1, G.rgb(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
};
G.softShadow = function (ctx, x, y, rx, ry, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(20,12,6,${a})`);
  g.addColorStop(0.6, `rgba(20,12,6,${a * 0.5})`);
  g.addColorStop(1, 'rgba(20,12,6,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
};

// 1次ばね（臨界減衰）
G.spring = function (cur, vel, target, k, dt) {
  // k: 角振動数
  const a = k * k * (target - cur) - 2 * k * vel;
  vel += a * dt;
  cur += vel * dt;
  return [cur, vel];
};
