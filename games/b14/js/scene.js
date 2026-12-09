// カメラ・配置・レイヤー管理
(function () {
  'use strict';
  const B = window.B14;

  // カメラ：しゃがんだ子どもの目の高さ（0.5m）
  const CAM = (B.CAM = { W: 1600, H: 1000, HZ: 418, F: 1147, HC: 0.5, CX: 800 });
  B.gy = (Z) => CAM.HZ + (CAM.F * CAM.HC) / Z; // 地面上の距離Z(m) → 画面y
  B.gyh = (Z, h) => CAM.HZ + (CAM.F * (CAM.HC - h)) / Z; // 高さh(m)の点
  B.Zof = (y) => (CAM.F * CAM.HC) / Math.max(0.5, y - CAM.HZ);
  B.px = (X, Z) => CAM.CX + (CAM.F * X) / Z;
  B.Xof = (x, Z) => ((x - CAM.CX) * Z) / CAM.F;
  B.upm = (Z) => CAM.F / Z; // 1mあたりの単位
  B.upmY = (y) => Math.max(1, (y - CAM.HZ) / CAM.HC);

  // 世界の描画範囲（縦長画面用に上下へ余裕）
  B.WORLD = { x0: -260, y0: -520, x1: 1860, y1: 1420 };

  // 配置（m）
  B.LAYOUT = {
    mitten: { X: 0, Z: 1.38 },
    tree: { X: -3.6, Z: 6.5 },
    bench: { X: -1.3, Z: 7.2 },
    lamp: { X: -2.75, Z: 11 },
    swing: { X0: -0.6, X1: 1.9, Z: 13 },
    slide: { Z: 8 },
    hedge: { Z: 15 },
    fence: { Z: 17 },
    stalks: { X: 1.25, Z: 2.55 },
  };

  B.snowAmt = (c) => [0.1, 1, 1.55][c];

  // フォグ（遠くほど空気の色に）
  B.fogMix = function (col, Z, c) {
    const fog = c >= 1 ? [214, 220, 228] : [200, 207, 215];
    const k = c >= 1 ? 34 : 55;
    const a = 1 - Math.exp(-Z / k);
    return B.mix(col, fog, a);
  };

  // 雪のかたまり（上面の線に沿った帽子）
  // top: 上面の点列（左→右）, th: 厚み
  B.snowCap = function (g, top, th, rng, o) {
    o = o || {};
    if (th <= 0.2) return;
    const n = top.length;
    const over = o.over === undefined ? th * 0.45 : o.over;
    const pts = [];
    const L = top[0], R = top[n - 1];
    // 左端の丸み
    pts.push([L[0] - over * 0.6, L[1] + th * 0.1]);
    pts.push([L[0] - over, L[1] - th * 0.35]);
    pts.push([L[0] - over * 0.55, L[1] - th * 0.85]);
    for (let i = 0; i < n; i++) {
      const b = 0.82 + 0.18 * Math.sin(i * 1.7 + rng() * 6) * (o.bumpy === undefined ? 1 : o.bumpy);
      const edge = Math.min(1, Math.min(i, n - 1 - i) / 1.5 + 0.75);
      pts.push([top[i][0], top[i][1] - th * b * edge]);
    }
    pts.push([R[0] + over * 0.55, R[1] - th * 0.85]);
    pts.push([R[0] + over, R[1] - th * 0.35]);
    pts.push([R[0] + over * 0.6, R[1] + th * 0.1]);
    for (let i = n - 1; i >= 0; i--) pts.push([top[i][0], top[i][1] + th * (o.sag || 0.06)]);
    const sp = B.spline(pts, true, 4);
    const bb = B.bbox(sp);
    // 下の影
    g.save();
    g.beginPath();
    B.poly(g, sp);
    g.fillStyle = B.rgba([120, 138, 160], 0.25 * (o.shadow === undefined ? 1 : o.shadow));
    g.translate(0, th * 0.14);
    g.fill();
    g.restore();
    const gr = g.createLinearGradient(0, bb.y0, 0, bb.y1);
    const lit = o.lit || [250, 252, 255];
    const sh = o.dark || [200, 212, 228];
    gr.addColorStop(0, B.rgba(lit));
    gr.addColorStop(0.55, B.rgba(B.mix(lit, sh, 0.35)));
    gr.addColorStop(1, B.rgba(sh));
    g.beginPath();
    B.poly(g, sp);
    g.fillStyle = gr;
    g.fill();
    // 上のハイライト
    g.save();
    g.beginPath();
    B.poly(g, sp);
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = Math.max(0.6, th * 0.12);
    g.beginPath();
    for (let i = 3; i < 3 + n; i++) {
      const p = pts[i];
      if (i === 3) g.moveTo(p[0], p[1] + th * 0.08);
      else g.lineTo(p[0], p[1] + th * 0.08);
    }
    g.stroke();
    g.restore();
  };

  // 風上側（左）に張りつく雪：輪郭に沿った、とぎれとぎれの白いすじ
  B.plaster = function (g, x0, y0, x1, y1, w, density, rng) {
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 1) return;
    const dx = (x1 - x0) / L, dy = (y1 - y0) / L;
    let nx = -dy, ny = dx; // 右向きを内側に
    if (nx < 0) { nx = -nx; ny = -ny; }
    const seed = (rng() * 1000) | 0;
    const N = Math.max(4, Math.round(L / 2));
    let run = [];
    const flush = () => {
      if (run.length > 2) {
        g.beginPath();
        for (let i = 0; i < run.length; i++) { const p = run[i]; i ? g.lineTo(p[0] - nx * w * 0.15, p[1] - ny * w * 0.15) : g.moveTo(p[0] - nx * w * 0.15, p[1] - ny * w * 0.15); }
        for (let i = run.length - 1; i >= 0; i--) { const p = run[i]; g.lineTo(p[0] + nx * p[2], p[1] + ny * p[2]); }
        g.closePath();
        g.fillStyle = 'rgba(244,247,251,0.95)';
        g.fill();
      }
      run = [];
    };
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const n = B.vnoise(t * L * 0.06, 1.7, seed);
      const k = (n - (1 - density)) / density;
      if (k <= 0) { flush(); continue; }
      const ww = w * (0.25 + 0.75 * Math.min(1, k * 1.6)) * (0.8 + 0.4 * B.vnoise(t * L * 0.3, 5.1, seed));
      run.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, ww]);
    }
    flush();
  };

  // 雪の粒のテクスチャ
  B.grainPattern = function (g) {
    if (!B._grain) {
      const c = B.canvas(96, 96);
      const x = c.getContext('2d');
      const r = B.rng(99);
      for (let i = 0; i < 700; i++) {
        const v = r();
        x.fillStyle = v > 0.5 ? 'rgba(255,255,255,' + (0.25 + r() * 0.35) + ')' : 'rgba(120,140,170,' + (0.06 + r() * 0.08) + ')';
        const s = 0.6 + r() * 1.1;
        x.fillRect(r() * 96, r() * 96, s, s);
      }
      B._grain = c;
    }
    return g.createPattern(B._grain, 'repeat');
  };
})();
