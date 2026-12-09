'use strict';
// ===== 共通：世界の座標・道具 =====
const W = 1600, H = 1000;          // 世界の大きさ（論理単位）
const HORIZON = 330;               // 地面の消失線

// ---- 乱数・ノイズ ----
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rand = mulberry32(20261209);
function rr(a, b) { return a + (b - a) * rand(); }
function pick(arr) { return arr[(rand() * arr.length) | 0]; }

const _perm = new Uint8Array(512);
(function () { const r = mulberry32(77); const p = []; for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) _perm[i] = p[i & 255]; })();
function _fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function _grad(h, x, y) { const u = (h & 1) ? x : -x, v = (h & 2) ? y : -y; return (h & 4) ? u + v * 0.5 : u * 0.5 + v; }
function noise2(x, y) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
  x -= Math.floor(x); y -= Math.floor(y);
  const u = _fade(x), v = _fade(y);
  const a = _perm[X] + Y, b = _perm[X + 1] + Y;
  return lerp(lerp(_grad(_perm[a], x, y), _grad(_perm[b], x - 1, y), u),
              lerp(_grad(_perm[a + 1], x, y - 1), _grad(_perm[b + 1], x - 1, y - 1), u), v);
}
function fbm(x, y, oct) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < (oct || 4); i++) { s += a * noise2(x * f, y * f); f *= 2; a *= 0.5; } return s; }

// ---- 補間 ----
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function easeOutBack(t) { t = clamp(t, 0, 1); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function mixColor(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }
function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; }

// ---- 奥行き ----
function depthS(y) { return Math.max(0.12, (y - HORIZON) / 320); }

// ---- 小川の形（奥から手前へ流れる） ----
function streamCX(y) { return 815 + 150 * Math.sin((y - 330) / 62) * clamp(1.15 - depthS(y), 0, 1) + 20 * Math.sin((y - 380) / 170); }
function streamHW(y) { return 200 * depthS(y); }
function leftEdge(y) { return streamCX(y) - streamHW(y) * (1 + 0.07 * noise2(y * 0.025, 3.1)); }
function rightEdge(y) { return streamCX(y) + streamHW(y) * (1 + 0.07 * noise2(y * 0.025, 9.7)); }
const STREAM_TOP = 392;
function inWater(x, y) { return y > STREAM_TOP + 8 && x > leftEdge(y) + 4 && x < rightEdge(y) - 4; }
function inMeadow(x, y) { return y > 440 && x > rightEdge(y) + 20 * depthS(y); }
function inNearBank(x, y) { return y > 440 && x < leftEdge(y) - 20 * depthS(y); }

// ---- たおれた木（丸太） ----
const LOG = { x0: 455, y0: 676, x1: 1205, y1: 644, r0: 38, r1: 25 };
LOG.sa = leftEdge(668) + 6;   // 左岸の支点
LOG.sb = rightEdge(648) - 6;  // 右岸の支点
const logState = { A: 0, V: 0, load: 0 };  // たわみ（ばね）
function logT(x) { return clamp((x - LOG.x0) / (LOG.x1 - LOG.x0), 0, 1); }
function logCY(x) { return lerp(LOG.y0, LOG.y1, logT(x)); }
function logR(x) { return lerp(LOG.r0, LOG.r1, logT(x)); }
function logDefl(x) {
  if (x <= LOG.sa || x >= LOG.sb) return 0;
  return logState.A * Math.sin(Math.PI * (x - LOG.sa) / (LOG.sb - LOG.sa));
}
function logTopY(x) { return logCY(x) - logR(x) * 0.86 + logDefl(x); }

// ---- 渡る道（地面→丸太→地面） ----
const PATH = { gx0: 520, gy0: 716, ux0: 585, ux1: 1135, gx1: 1215, gy1: 704 };
// u は道にそった x 座標で表す（gx0〜gx1）
function pathPos(x) {
  const P = PATH;
  if (x <= P.ux0) { // 乗る
    const t = smooth((x - P.gx0) / (P.ux0 - P.gx0));
    const yTop = logTopY(P.ux0);
    return { x, y: lerp(P.gy0, yTop, t) - Math.sin(t * Math.PI) * 18, onLog: t > 0.5, sortY: lerp(P.gy0, 700, t) };
  }
  if (x >= P.ux1) { // 降りる
    const t = smooth((x - P.ux1) / (P.gx1 - P.ux1));
    const yTop = logTopY(P.ux1);
    return { x, y: lerp(yTop, P.gy1, t) - Math.sin(t * Math.PI) * 16, onLog: t < 0.5, sortY: lerp(700, P.gy1, t) };
  }
  return { x, y: logTopY(x), onLog: true, sortY: 700 };
}

// ---- カメラと画面 ----
const view = { cw: 1, ch: 1, dpr: 1, scale: 1, camX: 0, camY: 0, viewW: W, viewH: H, focusX: 800 };
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function toWorld(px, py) { return { x: view.camX + px / view.scale * view.dpr, y: view.camY + py / view.scale * view.dpr }; }
