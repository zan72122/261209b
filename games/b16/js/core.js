'use strict';
// 共通: 名前空間・乱数・数学・カメラ
(function () {
  const B = (window.B = {});
  B.TAU = Math.PI * 2;
  B.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  B.lerp = (a, b, t) => a + (b - a) * t;
  B.smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  let seed = 20261209;
  B.rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  B.rr = (a, b) => a + (b - a) * B.rnd();
  B.pick = (arr) => arr[(B.rnd() * arr.length) | 0];
  // 値ノイズ（なめらかな揺れ用）
  B.noise1 = (x) => {
    const i = Math.floor(x), f = x - i;
    const h = (n) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const u = f * f * (3 - 2 * f);
    return h(i) * (1 - u) + h(i + 1) * u;
  };

  // 色ユーティリティ
  B.rgb = (r, g, b, a) =>
    a === undefined
      ? `rgb(${r | 0},${g | 0},${b | 0})`
      : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  B.hex2rgb = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  B.shade = (c, k) => {
    // c: [r,g,b], k<1 暗く, k>1 明るく
    if (k <= 1) return B.rgb(c[0] * k, c[1] * k, c[2] * k);
    const t = k - 1;
    return B.rgb(c[0] + (255 - c[0]) * t, c[1] + (255 - c[1]) * t, c[2] + (255 - c[2]) * t);
  };
  B.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // ---- 世界の寸法（画面の縦横比で行進ルートの形を変える）
  B.W = {
    RX: 7.5, // 行進ルート（楕円）の横半径
    RZ: 5, // 奥行き半径
    fountainR: 2.3,
    backZ: 11, // 奥の建物の位置
    sideX: 16,
  };

  // ---- カメラ（俯角つきピンホール）
  const cam = (B.cam = {
    w: 1, h: 1, dpr: 1, f: 1, D: 22, sinp: 0.4, cosp: 0.9, cx: 0, cy: 0,
    Cy: 0, Cz: 0,
  });
  B.setupCamera = function (w, h) {
    cam.w = w;
    cam.h = h;
    const a = h / w;
    const t = B.clamp((a - 0.56) / 1.5, 0, 1);
    const W = B.W;
    W.RX = B.lerp(8.2, 4.3, t);
    W.RZ = B.lerp(4.4, 8.6, t);
    W.fountainR = B.lerp(2.3, 2.0, t);
    W.backZ = W.RZ + B.lerp(6.5, 5.5, t);
    cam.sinp = B.lerp(0.43, 0.62, t);
    cam.cosp = Math.sqrt(1 - cam.sinp * cam.sinp);
    cam.D = 21 + W.RZ * 0.35;
    const fitW = 2 * (W.RX + B.lerp(2.2, 1.2, t));
    let f = (0.98 * w * cam.D) / fitW;
    const fH = (0.5 * h * cam.D) / (2 * W.RZ * cam.sinp);
    f = Math.min(f, fH);
    cam.f = f;
    cam.cx = w / 2;
    cam.cy = h * B.lerp(0.55, 0.47, t);
    cam.Cy = cam.D * cam.sinp;
    cam.Cz = -cam.D * cam.cosp;
  };

  // 射影: out = [sx, sy, depth, scale]
  B.proj = function (X, Y, Z, out) {
    const dy = Y - cam.Cy, dz = Z - cam.Cz;
    const dp = -dy * cam.sinp + dz * cam.cosp;
    const yc = dy * cam.cosp + dz * cam.sinp;
    const s = cam.f / Math.max(dp, 0.5);
    out = out || [0, 0, 0, 0];
    out[0] = cam.cx + X * s;
    out[1] = cam.cy - yc * s;
    out[2] = dp;
    out[3] = s;
    return out;
  };
  // 地面(Y=0)への逆射影
  B.unproj = function (sx, sy) {
    const u = (sx - cam.cx) / cam.f, v = -(sy - cam.cy) / cam.f;
    // dir = F + u*R + v*U
    const dx = u;
    const dy = -cam.sinp + v * cam.cosp;
    const dz = cam.cosp + v * cam.sinp;
    if (dy >= -1e-4) return null;
    const tt = -cam.Cy / dy;
    return { X: dx * tt, Z: cam.Cz + dz * tt };
  };
  // ある地点での局所線形写像（世界の微小移動 → 画面移動）
  // 返り値 [ax,ay,az, bx,by,bz]
  B.jacobian = function (X, Y, Z, out) {
    const dy = Y - cam.Cy, dz = Z - cam.Cz;
    const dp = -dy * cam.sinp + dz * cam.cosp;
    const yc = dy * cam.cosp + dz * cam.sinp;
    const f = cam.f, xc = X;
    const i1 = f / dp, i2 = f / (dp * dp);
    // v·F : ex→0, ey→-sinp, ez→cosp ; v·U : ex→0, ey→cosp, ez→sinp
    out = out || new Float64Array(6);
    out[0] = i1; // dX
    out[1] = -xc * i2 * -cam.sinp; // dY
    out[2] = -xc * i2 * cam.cosp; // dZ
    out[3] = 0;
    out[4] = -cam.cosp * i1 + yc * i2 * -cam.sinp;
    out[5] = -cam.sinp * i1 + yc * i2 * cam.cosp;
    return out;
  };
  // 奥行き（Fとの内積）を世界の向きで: dDepth = -sinp*dY + cosp*dZ
})();
