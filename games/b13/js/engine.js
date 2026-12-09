'use strict';
// ---------------------------------------------------------------
//  基本ユーティリティとカメラ（簡易3D投影）
//  座標系: x=右, y=上, z=奥（カメラから離れる方向）, 単位はメートル
// ---------------------------------------------------------------
const TAU = Math.PI * 2;
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function sat(t) { return t < 0 ? 0 : (t > 1 ? 1 : t); }
function smooth01(t) { t = sat(t); return t * t * (3 - 2 * t); }
function sstep(a, b, v) { return smooth01((v - a) / (b - a)); }
function easeOutCubic(t) { t = sat(t); return 1 - Math.pow(1 - t, 3); }
function easeInOut(t) { t = sat(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

function rngOf(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash1(n) { const s = Math.sin(n * 91.3458 + 3.17) * 47453.5453; return s - Math.floor(s); }
function hash2(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123; return s - Math.floor(s); }
function vnoise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u); }
function vnoise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
function fbm1(x, o) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise1(x * f + i * 17.3); n += a; a *= 0.5; f *= 2; } return s / n; }
function fbm2(x, z, o) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise2(x * f + i * 5.3, z * f - i * 3.1); n += a; a *= 0.5; f *= 2; } return s / n; }

function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function scalec(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function addc(a, k) { return [a[0] + k, a[1] + k, a[2] + k]; }
function cs(c, al) {
  const r = c[0] < 0 ? 0 : c[0] > 255 ? 255 : c[0] | 0;
  const g = c[1] < 0 ? 0 : c[1] > 255 ? 255 : c[1] | 0;
  const b = c[2] < 0 ? 0 : c[2] > 255 ? 255 : c[2] | 0;
  return al === undefined ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + (al < 0 ? 0 : al > 1 ? 1 : al).toFixed(3) + ')';
}
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

// 太陽（左・やや手前・上から）
const LIGHT = (function () { const v = [-0.75, 0.62, -0.25]; const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();
const SHADOW_DX = -LIGHT[0] / LIGHT[1], SHADOW_DZ = -LIGHT[2] / LIGHT[1]; // 高さ1mあたりの影のずれ
const HAZE = [206, 222, 236];

function lambert(n) { return Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]); }
function shadeCol(base, n, amb) { amb = amb === undefined ? 0.58 : amb; return scalec(base, amb + (1.12 - amb) * lambert(n)); }
function hazeAmount(dist, alt) {
  const vis = 5200 + (alt || 0) * 4;
  return 1 - Math.exp(-dist / vis);
}

// ---------------------------------------------------------------
//  カメラ
// ---------------------------------------------------------------
const Cam = { x: 0, y: 1.6, z: -7.5, pitch: -0.05, F: 1000, W: 800, H: 600, cx: 400, cy: 300, sp: 0, cp: 1, dpr: 1 };
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };
}
function camSync() { Cam.sp = Math.sin(Cam.pitch); Cam.cp = Math.cos(Cam.pitch); }
const _P = { x: 0, y: 0, z: 0, s: 0 };
function proj(x, y, z, o) {
  o = o || _P;
  const dx = x - Cam.x, dy = y - Cam.y, dz = z - Cam.z;
  const yy = dy * Cam.cp - dz * Cam.sp, zz = dy * Cam.sp + dz * Cam.cp;
  o.z = zz;
  const s = Cam.F / (zz > 1e-3 ? zz : 1e-3);
  o.s = s; o.x = Cam.cx + dx * s; o.y = Cam.cy - yy * s;
  return o;
}
function depthOf(x, y, z) { return (y - Cam.y) * Cam.sp + (z - Cam.z) * Cam.cp; }
function horizonY() { return Cam.cy + Cam.F * Math.tan(Cam.pitch); }
function toCam(p) {
  const dx = p[0] - Cam.x, dy = p[1] - Cam.y, dz = p[2] - Cam.z;
  return [dx, dy * Cam.cp - dz * Cam.sp, dy * Cam.sp + dz * Cam.cp];
}
// 近クリップ付きのポリゴン投影
function polyScreen(pts, near) {
  near = near || 0.12;
  const n = pts.length, c = new Array(n);
  for (let i = 0; i < n; i++) c[i] = toCam(pts[i]);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = c[i], b = c[(i + 1) % n];
    const ain = a[2] >= near, bin = b[2] >= near;
    if (ain) out.push(a);
    if (ain !== bin) { const t = (near - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]); }
  }
  const F = Cam.F;
  for (let i = 0; i < out.length; i++) { const q = out[i]; out[i] = [Cam.cx + q[0] * F / q[2], Cam.cy - q[1] * F / q[2]]; }
  return out;
}
function tracePoly(ctx, sp) {
  ctx.beginPath(); ctx.moveTo(sp[0][0], sp[0][1]);
  for (let i = 1; i < sp.length; i++) ctx.lineTo(sp[i][0], sp[i][1]);
  ctx.closePath();
}
function fillPoly(ctx, pts, style, near) {
  const sp = polyScreen(pts, near);
  if (sp.length < 3) return null;
  // 画面外なら描かない
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
  for (let i = 0; i < sp.length; i++) { const p = sp[i]; if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; }
  if (maxx < -50 || minx > Cam.W + 50 || maxy < -50 || miny > Cam.H + 50) return null;
  tracePoly(ctx, sp);
  ctx.fillStyle = style; ctx.fill();
  return sp;
}
// 地面(y=0)上の矩形
function groundRect(ctx, x0, z0, x1, z1, style) {
  return fillPoly(ctx, [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], style);
}
function onScreen(x, y, pad) { pad = pad || 0; return x > -pad && x < Cam.W + pad && y > -pad && y < Cam.H + pad; }

function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop();
  return lo.concat(up);
}
