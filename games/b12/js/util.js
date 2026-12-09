// 共通ユーティリティ：乱数・ノイズ・カメラ投影・共有状態
'use strict';

const U = (() => {
  // 決定的な乱数（見た目の再現性のため）
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  // 3D パーリンノイズ
  const perm = new Uint8Array(512);
  (function () {
    const r = rng(1207);
    const p = [];
    for (let i = 0; i < 256; i++) p.push(i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  })();
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function grad(h, x, y, z) {
    const hh = h & 15;
    const u = hh < 8 ? x : y;
    const v = hh < 4 ? y : (hh === 12 || hh === 14 ? x : z);
    return ((hh & 1) ? -u : u) + ((hh & 2) ? -v : v);
  }
  function noise3(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z;
    const B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z;
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u),
        l(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
      l(l(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u),
        l(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v),
      w);
  }
  function fbm(x, y, z, oct) {
    let a = 0.5, f = 1, s = 0;
    for (let i = 0; i < (oct || 3); i++) { s += a * noise3(x * f, y * f, z * f); a *= 0.5; f *= 2.03; }
    return s;
  }

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix3 = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  const rgb = (c, a) => a === undefined
    ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
    : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  return { rng, noise3, fbm, clamp, lerp, smooth, mix3, rgb, makeCanvas };
})();

// カメラ：デザイン座標（高さ 1000 基準）→ 画面ピクセル
// 世界座標は x 右, y 下, z 手前（見ている人の方）が正
const CAM = {
  w: 1, h: 1, dpr: 1,      // 画面 CSS ピクセル
  scale: 1,                // デザイン単位 → CSS px
  dw: 1600, dh: 1000,      // デザイン空間の幅・高さ
  cx: 800, cy: 520,        // 消失点（目の高さ）
  offY: 0,                 // 縦長画面のときの下げ幅
  F: 1400,                 // 焦点距離（デザイン単位）
  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    const minW = w / h < 0.62 ? 760 : 1100;   // 縦長のスマホでは少し寄る
    const scale = Math.min(h / 1000, w / minW);
    this.scale = scale; this.dw = w / scale; this.dh = h / scale;
    this.cx = this.dw / 2; this.cy = 520;
    this.offY = (this.dh - 1000) * 0.45;
  },
  s(z) { return this.F / (this.F - z); },
  // デザイン空間上の 2D 位置（透視込み・縦オフセット込み）
  px(x, z) { return this.cx + (x - this.cx) * this.s(z); },
  py(y, z) { return this.cy + (y - this.cy) * this.s(z) + this.offY; },
  // 画面 CSS px → デザイン空間（z=0 の面）
  toWorld(sx, sy) { return [sx / this.scale, sy / this.scale - this.offY]; },
};

// 全体の共有状態
const G = {
  t: 0,              // 経過秒
  wind: 0.06,        // 全体の風の強さ（0..1.4）
  windDir: 1,        // 主な向き（+x）
  sun: 0,            // 晴れ具合 0=くもり 1=快晴（大きな変化）
  dry: 0,            // 乾き具合 0=ぬれ 1=ふわふわ
  climax: -1,        // 大風が始まった時刻（未発生は -1）
  gusts: [],         // ユーザーの起こした局所的な風
  level: 0,          // 風の段階を進める量
};
