// 公園のもの：植え込み・街灯・ベンチ・ブランコの枠・すべり台
(function () {
  'use strict';
  const B = window.B14;
  const CAM = B.CAM;
  const SNOW = [250, 251, 253], SNOW_SH = [206, 216, 230];

  // ---------- 植え込み（サザンカ） ----------
  function hedgeSeg(g, X0, X1, c, seed) {
    const Z = B.LAYOUT.hedge.Z, u = B.upm(Z);
    const yb = B.gy(Z) + 2, H = 0.92 * u;
    const x0 = B.px(X0, Z), x1 = B.px(X1, Z);
    const r = B.rng(seed);
    // 輪郭
    const top = [];
    const n = Math.max(6, Math.round((x1 - x0) / 14));
    for (let i = 0; i <= n; i++) {
      const x = B.lerp(x0, x1, i / n);
      const e = Math.min(i, n - i) / 2;
      const round = Math.min(1, e);
      top.push([x, yb - H * (0.78 + 0.22 * round) + (B.vnoise(i * 0.7, 1, seed) - 0.5) * 7]);
    }
    const pts = [[x0 - 3, yb]].concat(top.map((p, i) => (i === 0 ? [p[0] - 4, p[1] + H * 0.3] : i === n ? [p[0] + 4, p[1] + H * 0.3] : p))).concat([[x1 + 3, yb]]);
    const shape = B.spline(pts, true, 3);
    const leafBase = B.fogMix(B.hex('#2e4a2c'), Z, c);
    // 本体
    g.save();
    g.beginPath();
    B.poly(g, shape);
    const gr = g.createLinearGradient(0, yb - H, 0, yb);
    gr.addColorStop(0, B.rgba(B.shade(leafBase, 0.08)));
    gr.addColorStop(1, B.rgba(B.shade(leafBase, -0.45)));
    g.fillStyle = gr;
    g.fill();
    g.clip();
    // 葉
    const cnt = ((x1 - x0) * H) / 7;
    for (let i = 0; i < cnt; i++) {
      const x = x0 + r() * (x1 - x0), y = yb - H * 1.05 + r() * H * 1.05;
      const t = (y - (yb - H)) / H;
      const col = B.shade(leafBase, 0.22 - t * 0.5 + (r() - 0.5) * 0.25);
      g.fillStyle = B.rgba(col);
      g.beginPath();
      g.ellipse(x, y, 2.2 + r() * 1.2, 1.2 + r() * 0.7, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
      if (r() < 0.25) {
        g.fillStyle = B.rgba(B.fogMix([170, 190, 170], Z, c), 0.35);
        g.beginPath(); g.ellipse(x - 0.6, y - 0.5, 1.1, 0.5, -0.4, 0, Math.PI * 2); g.fill();
      }
    }
    // 花
    const fl = Math.round((x1 - x0) / 9);
    for (let i = 0; i < fl; i++) {
      const x = x0 + 6 + r() * (x1 - x0 - 12), y = yb - H * 0.95 + r() * H * 0.8;
      const show = c === 0 ? 1 : c === 1 ? (r() < 0.12 && y > yb - H * 0.45 ? 1 : 0) : 0;
      if (!show) { r(); continue; }
      const col = B.fogMix(r() < 0.7 ? [208, 58, 86] : [222, 92, 118], Z, c);
      const s = 2.4 + r() * 1.4;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + r();
        g.fillStyle = B.rgba(B.shade(col, (r() - 0.5) * 0.2));
        g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.45, s * 0.55, s * 0.4, a, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = B.rgba(B.fogMix([236, 200, 80], Z, c));
      g.beginPath(); g.arc(x, y, s * 0.25, 0, Math.PI * 2); g.fill();
    }
    // 雪のはりつき（葉のかたまりの上にのる雪）
    if (c >= 1) {
      const sn = B.snowAmt(c);
      const pc = cnt * 0.5 * sn;
      for (let i = 0; i < pc; i++) {
        const t = Math.pow(r(), 1.6);
        const x = x0 + r() * (x1 - x0), y = yb - H * 1.02 + t * H * 1.0;
        if (B.vnoise(x * 0.05, y * 0.08, seed) < 0.35 - 0.12 * c + t * 0.3) continue;
        const w = 3 + r() * 6, h = 1.2 + r() * 2;
        g.fillStyle = B.rgba(B.fogMix(B.mix(SNOW, SNOW_SH, 0.1 + r() * 0.35), Z, c), 0.97);
        g.beginPath(); g.ellipse(x, y, w, h, 0, Math.PI, 0); g.ellipse(x, y, w, h * 0.35, 0, 0, Math.PI); g.fill();
      }
      // 上から垂れた雪の層
      const drape = [];
      for (let i = 0; i <= n; i++) {
        const p = top[i];
        drape.push([p[0], p[1] + H * (0.18 + 0.12 * c) + (B.vnoise(i * 1.3, 4, seed) - 0.5) * H * 0.25]);
      }
      const dp = top.map((p) => [p[0], p[1] - 2]).concat(drape.slice().reverse());
      const dg = g.createLinearGradient(0, yb - H, 0, yb - H * 0.5);
      dg.addColorStop(0, B.rgba(B.fogMix([246, 248, 252], Z, c)));
      dg.addColorStop(1, B.rgba(B.fogMix([218, 226, 238], Z, c)));
      g.fillStyle = dg;
      g.beginPath(); B.poly(g, B.spline(dp, true, 3)); g.fill();
    } else {
      for (let i = 0; i < cnt * 0.03; i++) {
        const x = x0 + r() * (x1 - x0), y = yb - H + r() * H * 0.5;
        g.fillStyle = 'rgba(236,240,246,0.6)';
        g.fillRect(x, y, 1.5, 1);
      }
    }
    g.restore();
    // 上の雪
    const sn = B.snowAmt(c);
    const th = c === 0 ? 2.2 : 0.36 * u * sn;
    B.snowCap(g, top, th, r, { over: c === 0 ? 1 : th * 0.35, lit: B.fogMix(SNOW, Z, c), dark: B.fogMix(SNOW_SH, Z, c), shadow: c === 0 ? 0.2 : 0.8 });
    // 根元の吹きだまり
    if (c >= 1) {
      const bank = [];
      for (let i = 0; i <= n; i++) bank.push([B.lerp(x0 - 10, x1 + 10, i / n), yb + 2]);
      B.snowCap(g, bank, 0.16 * u * sn, r, { over: 12, lit: B.fogMix([244, 247, 251], Z, c), dark: B.fogMix([210, 219, 232], Z, c), shadow: 0 });
    }
  }

  // ---------- 街灯 ----------
  function lamp(g, c) {
    const L = B.LAYOUT.lamp, Z = L.Z, u = B.upm(Z);
    const x = B.px(L.X, Z), yb = B.gy(Z);
    const r = B.rng(31);
    const yTop = B.gyh(Z, 3.05);
    const col = B.fogMix(B.hex('#2f3d36'), Z, c);
    // 影
    B.softShadow(g, x + 3, yb, 0.35 * u, 0.06 * u, [60, 70, 90], 0.35);
    // 台座
    g.fillStyle = B.rgba(B.shade(col, -0.1));
    g.fillRect(x - 0.11 * u, yb - 0.35 * u, 0.22 * u, 0.35 * u);
    // ポール
    const pg = g.createLinearGradient(x - 0.06 * u, 0, x + 0.06 * u, 0);
    pg.addColorStop(0, B.rgba(B.shade(col, 0.25)));
    pg.addColorStop(0.35, B.rgba(B.shade(col, 0.1)));
    pg.addColorStop(1, B.rgba(B.shade(col, -0.35)));
    g.fillStyle = pg;
    g.beginPath();
    g.moveTo(x - 0.06 * u, yb - 0.3 * u);
    g.lineTo(x - 0.04 * u, yTop);
    g.lineTo(x + 0.04 * u, yTop);
    g.lineTo(x + 0.06 * u, yb - 0.3 * u);
    g.closePath();
    g.fill();
    // 灯具（ランタン）
    const hw = 0.2 * u, gy0 = B.gyh(Z, 3.5), gy1 = B.gyh(Z, 3.05);
    g.fillStyle = B.rgba(B.shade(col, -0.15));
    g.fillRect(x - hw * 0.55, gy1 - 3, hw * 1.1, 5);
    const glass = g.createLinearGradient(0, gy0, 0, gy1);
    glass.addColorStop(0, B.rgba(B.fogMix([236, 232, 214], Z, c)));
    glass.addColorStop(1, B.rgba(B.fogMix([200, 198, 186], Z, c)));
    g.fillStyle = glass;
    g.beginPath();
    g.moveTo(x - hw * 0.75, gy0); g.lineTo(x + hw * 0.75, gy0); g.lineTo(x + hw * 0.5, gy1); g.lineTo(x - hw * 0.5, gy1); g.closePath(); g.fill();
    g.strokeStyle = B.rgba(col);
    g.lineWidth = 1.6;
    g.stroke();
    g.beginPath(); g.moveTo(x, gy0); g.lineTo(x, gy1); g.stroke();
    // 笠
    const hy = B.gyh(Z, 3.72);
    g.fillStyle = B.rgba(col);
    g.beginPath();
    g.moveTo(x - hw * 1.05, gy0 + 1); g.lineTo(x, hy); g.lineTo(x + hw * 1.05, gy0 + 1); g.closePath(); g.fill();
    g.fillRect(x - 1.5, hy - 5, 3, 6);
    const sn = B.snowAmt(c);
    if (c >= 1) {
      B.snowCap(g, [[x - hw * 1.0, gy0 - 1], [x - hw * 0.5, (gy0 + hy) / 2 - 1], [x, hy - 2], [x + hw * 0.5, (gy0 + hy) / 2 - 1], [x + hw * 1.0, gy0 - 1]], 0.15 * u * sn, r, { over: 4, bumpy: 0.4 });
      B.plaster(g, x - 0.05 * u, yTop + 4, x - 0.06 * u, yb - 0.35 * u, 0.05 * u * sn, 0.5, r);
      B.snowCap(g, [[x - 0.11 * u, yb - 0.35 * u], [x + 0.11 * u, yb - 0.35 * u]], 0.05 * u * sn, r, { over: 2 });
    } else {
      B.snowCap(g, [[x - hw * 0.9, gy0 - 1], [x, hy - 1], [x + hw * 0.9, gy0 - 1]], 1.6, r, { over: 1, bumpy: 0.2 });
    }
    B.lampPos = { x, y: (gy0 + gy1) / 2, r: hw, ground: yb };
  }

  // ---------- ベンチ ----------
  function bench(g, c) {
    const Lb = B.LAYOUT.bench, Zf = Lb.Z, Zb = Lb.Z + 0.42, u = B.upm(Zf);
    const X0 = Lb.X - 0.8, X1 = Lb.X + 0.8;
    const r = B.rng(41);
    const iron = B.fogMix(B.hex('#262624'), Zf, c);
    const wood = B.fogMix(B.hex('#8a5b38'), Zf, c);
    const sn = B.snowAmt(c);
    // 影
    B.softShadow(g, B.px(Lb.X, Zf) + 6, B.gy(Zf) - 2, 0.95 * u, 0.1 * u, [60, 72, 96], c >= 1 ? 0.3 : 0.45);
    // 後ろの脚
    g.fillStyle = B.rgba(B.shade(iron, 0.05));
    for (const X of [X0 + 0.08, X1 - 0.08]) {
      const x = B.px(X, Zb);
      g.fillRect(x - 0.025 * u, B.gyh(Zb, 0.82), 0.05 * u, B.gy(Zb) - B.gyh(Zb, 0.82));
    }
    // 背もたれ
    const slats = [[0.74, 0.82], [0.62, 0.7], [0.5, 0.58]];
    for (const [h0, h1] of slats) {
      const xa = B.px(X0, Zb), xb = B.px(X1, Zb);
      const ya = B.gyh(Zb, h1), yb = B.gyh(Zb, h0);
      const gr = g.createLinearGradient(0, ya, 0, yb);
      gr.addColorStop(0, B.rgba(B.shade(wood, 0.15)));
      gr.addColorStop(1, B.rgba(B.shade(wood, -0.25)));
      g.fillStyle = gr;
      g.fillRect(xa, ya, xb - xa, yb - ya);
      g.strokeStyle = B.rgba(B.shade(wood, -0.3), 0.4);
      g.lineWidth = 0.6;
      for (let k = 0; k < 3; k++) {
        const yy = B.lerp(ya, yb, 0.25 + k * 0.25) + (r() - 0.5);
        g.beginPath(); g.moveTo(xa + 4, yy); g.bezierCurveTo(xa + 60, yy + 1, xb - 80, yy - 1, xb - 4, yy); g.stroke();
      }
      if (c === 0) {
        g.fillStyle = 'rgba(236,240,246,0.5)';
        g.fillRect(xa, ya - 0.6, xb - xa, 1);
      }
    }
    // 座面（前の木口）
    const sa = B.px(X0, Zf), sb = B.px(X1, Zf);
    const sy0 = B.gyh(Zf, 0.43), sy1 = B.gyh(Zf, 0.38);
    g.fillStyle = B.rgba(B.shade(wood, 0.05));
    g.fillRect(sa, sy0 - 1.5, sb - sa, sy1 - sy0 + 1.5);
    g.fillStyle = B.rgba(B.shade(wood, -0.35));
    g.fillRect(sa, sy1 - 1, sb - sa, 1.2);
    // 前の脚とひじかけ（鋳物）
    for (const X of [X0 + 0.08, X1 - 0.08]) {
      const x = B.px(X, Zf);
      const ya = B.gyh(Zf, 0.64), yb = B.gy(Zf);
      const gr = g.createLinearGradient(x - 0.03 * u, 0, x + 0.03 * u, 0);
      gr.addColorStop(0, B.rgba(B.shade(iron, 0.25)));
      gr.addColorStop(1, B.rgba(B.shade(iron, -0.2)));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x - 0.03 * u, yb); g.lineTo(x - 0.022 * u, ya); g.lineTo(x + 0.022 * u, ya); g.lineTo(x + 0.03 * u, yb); g.closePath(); g.fill();
      // 足先
      g.fillRect(x - 0.05 * u, yb - 3, 0.1 * u, 3);
      // ひじかけ
      g.fillStyle = B.rgba(B.shade(iron, 0.1));
      g.beginPath();
      g.ellipse(x, ya, 0.05 * u, 2.4, 0, 0, Math.PI * 2);
      g.fill();
      if (c >= 1) {
        B.snowCap(g, [[x - 0.04 * u, ya - 1], [x + 0.04 * u, ya - 1]], 0.09 * u * sn, r, { over: 3, bumpy: 0.3 });
        B.plaster(g, x - 0.028 * u, ya + 4, x - 0.03 * u, yb - 4, 0.02 * u * sn, 0.45, r);
      }
    }
    if (c >= 1) {
      // 座面のクッションみたいな雪
      const top = [];
      for (let i = 0; i <= 8; i++) top.push([B.lerp(sa + 2, sb - 2, i / 8), sy0]);
      B.snowCap(g, top, 0.2 * u * sn, r, { over: 0.05 * u, bumpy: 0.5 });
      // 背もたれの上
      const bt = [];
      const ya = B.gyh(Zb, 0.82);
      for (let i = 0; i <= 8; i++) bt.push([B.lerp(B.px(X0, Zb) + 1, B.px(X1, Zb) - 1, i / 8), ya]);
      B.snowCap(g, bt, 0.13 * u * sn, r, { over: 0.04 * u, bumpy: 0.6 });
    } else {
      const top = [[sa + 2, sy0], [sb - 2, sy0]];
      B.snowCap(g, top, 1.5, r, { over: 1, bumpy: 0.2, shadow: 0.2 });
    }
    B.benchPos = { x0: sa, x1: sb, yTop: B.gyh(Zb, 0.82) - (c >= 1 ? 0.13 * u * sn : 0), seatY: sy0, base: B.gy(Zf) };
  }

  // ---------- ブランコの枠 ----------
  function swingFrame(g, c) {
    const S = B.LAYOUT.swing, Z = S.Z, u = B.upm(Z);
    const col = B.fogMix(B.hex('#2d6aa6'), Z, c);
    const r = B.rng(51);
    const sn = B.snowAmt(c);
    const yTop = B.gyh(Z, 2.3);
    const pipe = (xa, ya, xb, yb, w) => {
      g.strokeStyle = B.rgba(B.shade(col, -0.15));
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.stroke();
      g.strokeStyle = B.rgba(B.shade(col, 0.3), 0.8);
      g.lineWidth = w * 0.35;
      g.beginPath(); g.moveTo(xa - w * 0.2, ya); g.lineTo(xb - w * 0.2, yb); g.stroke();
    };
    for (const X of [S.X0, S.X1]) {
      const xt = B.px(X, Z);
      for (const dz of [0.65, -0.65]) {
        const Zl = Z + dz;
        const xb = B.px(X, Zl), yb = B.gy(Zl);
        B.softShadow(g, xb, yb, 0.15 * u, 0.03 * u, [60, 72, 96], 0.3);
        pipe(xb, yb, xt, yTop, 0.075 * u);
        if (c >= 1) B.plaster(g, xb - 0.03 * u, yb - 4, xt - 0.03 * u, yTop + 4, 0.04 * u * sn, 0.5, r);
      }
    }
    const xa = B.px(S.X0 - 0.15, Z), xb = B.px(S.X1 + 0.15, Z);
    pipe(xa, yTop, xb, yTop, 0.085 * u);
    const th = c === 0 ? 1.4 : 0.1 * u * sn;
    const top = [];
    for (let i = 0; i <= 6; i++) top.push([B.lerp(xa, xb, i / 6), yTop - 0.04 * u]);
    B.snowCap(g, top, th, r, { over: 2, bumpy: 0.5 });
    B.swingPos = { yTop, seats: [B.px(S.X0 + 0.55, Z), B.px(S.X1 - 0.55, Z)], half: 0.2 * u, seatY: B.gyh(Z, 0.42), u };
  }

  // ---------- すべり台 ----------
  function slide(g, c) {
    const Z = B.LAYOUT.slide.Z, u = B.upm(Z);
    const Zf = Z - 0.25, Zb = Z + 0.25;
    const r = B.rng(61);
    const sn = B.snowAmt(c);
    const yel = B.fogMix(B.hex('#dca533'), Z, c);
    const blue = B.fogMix(B.hex('#2f5c94'), Z, c);
    const steel = B.fogMix(B.hex('#b9c0c7'), Z, c);
    const P = (X, h, z) => [B.px(X, z || Z), B.gyh(z || Z, h)];
    const tube = (a, b, w, col) => {
      g.lineCap = 'round';
      g.strokeStyle = B.rgba(B.shade(col, -0.2));
      g.lineWidth = w;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      g.strokeStyle = B.rgba(B.shade(col, 0.28), 0.8);
      g.lineWidth = w * 0.35;
      g.beginPath(); g.moveTo(a[0] - w * 0.15, a[1] - w * 0.1); g.lineTo(b[0] - w * 0.15, b[1] - w * 0.1); g.stroke();
    };
    // 影
    B.softShadow(g, B.px(4.0, Z), B.gy(Z), 2.2 * u, 0.12 * u, [60, 72, 96], c >= 1 ? 0.22 : 0.35);
    // 奥側の手すりとはしご
    const ladderB0 = P(2.3, 0, Zb), ladderB1 = P(2.75, 1.6, Zb);
    tube(ladderB0, ladderB1, 0.055 * u, B.shade(yel, -0.1));
    tube(P(2.75, 1.6, Zb), P(2.75, 2.3, Zb), 0.05 * u, B.shade(yel, -0.1));
    tube(P(2.75, 2.3, Zb), P(3.35, 2.3, Zb), 0.05 * u, B.shade(yel, -0.1));
    tube(P(3.35, 2.3, Zb), P(3.35, 1.6, Zb), 0.05 * u, B.shade(yel, -0.1));
    // 支柱
    for (const X of [2.75, 3.35]) {
      tube(P(X, 0, Zb), P(X, 1.6, Zb), 0.07 * u, B.shade(yel, -0.15));
    }
    // 段
    const steps = [];
    for (let k = 1; k <= 6; k++) {
      const t = k / 6.6;
      const X = B.lerp(2.3, 2.75, t), h = B.lerp(0, 1.6, t);
      const a = P(X, h, Zf), b = P(X, h, Zb);
      g.strokeStyle = B.rgba(B.shade(steel, -0.15));
      g.lineWidth = 0.04 * u;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      steps.push([a, b]);
    }
    // デッキ
    const d0 = P(2.72, 1.6, Zf), d1 = P(3.4, 1.6, Zf);
    const dt = 0.07 * u;
    g.fillStyle = B.rgba(blue);
    g.fillRect(d0[0], d0[1], d1[0] - d0[0], dt);
    g.fillStyle = B.rgba(B.shade(blue, -0.3));
    g.fillRect(d0[0], d0[1] + dt - 2, d1[0] - d0[0], 2);
    // すべる面（ステンレス）
    const path = [];
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const X = B.lerp(3.38, 5.95, t);
      const h = 1.6 - 1.25 * (t < 0.85 ? Math.pow(t / 0.85, 1.15) * 0.98 : 0.98 + (t - 0.85) * 0.13);
      path.push([X, h]);
    }
    const wallTop = path.map(([X, h]) => P(X, h + 0.16, Zf));
    const wallBot = path.map(([X, h]) => P(X, h - 0.04, Zf));
    // 脚
    for (const X of [4.5, 5.6]) {
      const i = Math.round(((X - 3.38) / (5.95 - 3.38)) * N);
      const h = path[i][1];
      tube(P(X, 0, Zb), P(X, h - 0.05, Zb), 0.06 * u, B.shade(yel, -0.15));
      tube(P(X, 0, Zf), P(X, h - 0.05, Zf), 0.065 * u, yel);
      if (c >= 1) B.plaster(g, B.px(X, Zf) - 0.03 * u, B.gyh(Zf, h - 0.1), B.px(X, Zf) - 0.03 * u, B.gy(Zf) - 3, 0.035 * u * sn, 0.5, r);
    }
    g.beginPath();
    B.poly(g, wallTop.concat(wallBot.slice().reverse()));
    const sg = g.createLinearGradient(0, wallTop[0][1], 0, wallBot[N][1]);
    sg.addColorStop(0, B.rgba(B.shade(steel, 0.35)));
    sg.addColorStop(0.3, B.rgba(B.shade(steel, -0.05)));
    sg.addColorStop(0.55, B.rgba(B.shade(steel, 0.25)));
    sg.addColorStop(1, B.rgba(B.shade(steel, -0.3)));
    g.fillStyle = sg;
    g.fill();
    g.strokeStyle = B.rgba(B.shade(steel, -0.35), 0.8);
    g.lineWidth = 1;
    g.stroke();
    // 手前のはしごとデッキの柵
    tube(P(2.3, 0, Zf), P(2.75, 1.6, Zf), 0.06 * u, yel);
    tube(P(2.75, 1.6, Zf), P(2.75, 2.3, Zf), 0.055 * u, yel);
    tube(P(2.75, 2.3, Zf), P(3.35, 2.3, Zf), 0.055 * u, yel);
    tube(P(3.35, 2.3, Zf), P(3.35, 1.6, Zf), 0.055 * u, yel);
    tube(P(2.75, 1.95, Zf), P(3.35, 1.95, Zf), 0.035 * u, yel);
    for (const X of [2.75, 3.35]) tube(P(X, 0, Zf), P(X, 1.6, Zf), 0.075 * u, yel);
    // 雪
    if (c >= 1) {
      B.snowCap(g, [[d0[0] - 2, d0[1]], [(d0[0] + d1[0]) / 2, d0[1]], [d1[0] + 2, d1[1]]], 0.18 * u * sn, r, { over: 5 });
      const rail = (a, b) => B.snowCap(g, [P(a[0], a[1] + 0.03, Zf), P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.03, Zf), P(b[0], b[1] + 0.03, Zf)], 0.06 * u * sn, r, { over: 2, bumpy: 0.4 });
      rail([2.75, 2.3], [3.35, 2.3]);
      rail([2.75, 1.95], [3.35, 1.95]);
      for (const [a, b] of steps) B.snowCap(g, [[a[0], a[1] - 2], [b[0], b[1] - 2]], 0.04 * u * sn, r, { over: 2, bumpy: 0.3 });
      const ch = [];
      for (let i = 1; i <= N; i += 2) ch.push([wallTop[i][0], wallTop[i][1] + 1]);
      B.snowCap(g, ch, 0.13 * u * sn, r, { over: 4, bumpy: 0.6 });
      B.plaster(g, B.px(2.3, Zf) - 2, B.gy(Zf) - 4, B.px(2.75, Zf) - 2, B.gyh(Zf, 1.6), 0.04 * u * sn, 0.5, r);
      B.plaster(g, B.px(2.75, Zf) - 0.035 * u, B.gyh(Zf, 1.5), B.px(2.75, Zf) - 0.035 * u, B.gy(Zf) - 4, 0.035 * u * sn, 0.5, r);
    } else {
      g.fillStyle = 'rgba(236,240,246,0.7)';
      g.fillRect(d0[0], d0[1] - 1.2, d1[0] - d0[0], 1.4);
    }
    B.slidePos = { x0: B.px(2.2, Z), x1: B.px(6, Z), y0: B.gyh(Z, 2.4), y1: B.gy(Z), deck: [(d0[0] + d1[0]) / 2, d0[1]] };
  }

  B.drawObj = function (g, c) {
    hedgeSeg(g, -13.5, -1.15, c, 71);
    hedgeSeg(g, 1.45, 13.5, c, 72);
    lamp(g, c);
    swingFrame(g, c);
    bench(g, c);
    slide(g, c);
  };
})();
