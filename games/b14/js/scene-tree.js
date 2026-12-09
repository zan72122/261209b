// 桜の大きな木（冬の裸木）
(function () {
  'use strict';
  const B = window.B14;
  let SEGS = null;

  function build() {
    const r = B.rng(808);
    const segs = [];
    // 単位：m、x右、yは上
    function branch(x, y, ang, len, d, depth, gen) {
      const n = Math.max(2, Math.round(len / 0.35));
      let cx = x, cy = y, a = ang;
      const d1 = d * 0.72;
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        // 細い枝は先がすこし下がる（桜らしく）
        const droop = gen >= 3 ? 0.04 * (Math.cos(a) > 0 ? -1 : 1) : 0;
        a += (r() - 0.5) * 0.28 + droop;
        a = B.clamp(a, -0.22, Math.PI + 0.22);
        const sl = len / n;
        const nx = cx + Math.cos(a) * sl, ny = cy + Math.sin(a) * sl;
        segs.push({ x0: cx, y0: cy, x1: nx, y1: ny, w0: B.lerp(d, d1, t0), w1: B.lerp(d, d1, t1), gen });
        // 途中の小枝
        if (depth > 0 && i > 0 && r() < (gen < 2 ? 0.45 : 0.55)) {
          const side = r() < 0.5 ? -1 : 1;
          branch(nx, ny, a + side * (0.5 + r() * 0.5), len * (0.35 + r() * 0.25), B.lerp(d, d1, t1) * 0.55, depth - 1, gen + 1);
        }
        cx = nx; cy = ny;
      }
      if (depth > 0) {
        const k = 2 + (r() < 0.45 ? 1 : 0);
        for (let i = 0; i < k; i++) {
          const spread = (i - (k - 1) / 2) * (0.5 + r() * 0.3) + (r() - 0.5) * 0.25;
          branch(cx, cy, B.clamp(a + spread, -0.15, Math.PI + 0.15), len * (0.56 + r() * 0.12), d1 * (0.68 + r() * 0.1), depth - 1, gen + 1);
        }
      } else {
        // 小枝の先
        for (let i = 0; i < 3; i++) {
          const aa = a + (r() - 0.5) * 1.4;
          const L = 0.12 + r() * 0.2;
          segs.push({ x0: cx, y0: cy, x1: cx + Math.cos(aa) * L, y1: cy + Math.sin(aa) * L, w0: d1 * 0.6, w1: 0.004, gen: gen + 1, twig: true });
        }
      }
    }
    // 幹
    const fork = { x: 0.16, y: 1.75 };
    segs.push({ x0: 0, y0: 0, x1: 0.06, y1: 0.9, w0: 0.5, w1: 0.44, gen: 0, trunk: true });
    segs.push({ x0: 0.06, y0: 0.9, x1: fork.x, y1: fork.y, w0: 0.44, w1: 0.42, gen: 0, trunk: true });
    // 主枝（桜は横に広がる）
    const limbs = [
      [2.4, 2.3, 0.25, 4],
      [1.8, 2.7, 0.27, 4],
      [1.25, 2.6, 0.26, 4],
      [0.78, 2.3, 0.22, 4],
      [0.36, 1.75, 0.16, 4],
      [2.85, 1.9, 0.17, 3],
    ];
    for (const [a, L, d, dep] of limbs) branch(fork.x, fork.y, a, L, d, dep, 1);
    return segs;
  }

  B.treeGeo = function () {
    if (!SEGS) SEGS = build();
    return SEGS;
  };

  // 木の描画（世界座標）
  B.drawTree = function (g, c) {
    const segs = B.treeGeo();
    const T = B.LAYOUT.tree, Z = T.Z, u = B.upm(Z);
    const ox = B.px(T.X, Z), oy = B.gy(Z);
    const P = (x, y) => [ox + x * u, oy - y * u];
    const r = B.rng(909);
    const bark = B.fogMix(B.hex('#3a302b'), Z, c);
    const barkL = B.fogMix(B.hex('#6e6258'), Z, c);
    const barkD = B.fogMix(B.hex('#221c19'), Z, c);
    const sn = B.snowAmt(c);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // 根元の影
    B.softShadow(g, ox + 8, oy + 2, 0.9 * u, 0.12 * u, [60, 72, 96], c >= 1 ? 0.3 : 0.45);
    // 根の張り出し
    g.fillStyle = B.rgba(bark);
    g.beginPath();
    g.moveTo(ox - 0.42 * u, oy + 3);
    g.quadraticCurveTo(ox - 0.26 * u, oy - 0.1 * u, ox - 0.22 * u, oy - 0.4 * u);
    g.lineTo(ox + 0.24 * u, oy - 0.4 * u);
    g.quadraticCurveTo(ox + 0.28 * u, oy - 0.1 * u, ox + 0.46 * u, oy + 3);
    g.closePath();
    g.fill();
    // 枝（太い順に）。根元より下ははみ出さない
    g.save();
    g.beginPath();
    g.rect(ox - 3000, oy - 4000, 6000, 4000 + 5);
    g.clip();
    const order = segs.slice().sort((a, b) => b.w0 - a.w0);
    for (const s of order) {
      const a = P(s.x0, s.y0), b = P(s.x1, s.y1);
      const w = Math.max(0.5, ((s.w0 + s.w1) / 2) * u);
      g.strokeStyle = B.rgba(bark);
      g.lineWidth = w;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      if (w > 2.2) {
        // 左から光
        g.strokeStyle = B.rgba(barkL, 0.75);
        g.lineWidth = w * 0.3;
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        let nx = -dy / L, ny = dx / L;
        if (nx > 0) { nx = -nx; ny = -ny; }
        const off = w * 0.25;
        g.beginPath(); g.moveTo(a[0] + nx * off, a[1] + ny * off); g.lineTo(b[0] + nx * off, b[1] + ny * off); g.stroke();
        g.strokeStyle = B.rgba(barkD, 0.6);
        g.lineWidth = w * 0.25;
        g.beginPath(); g.moveTo(a[0] - nx * off * 1.2, a[1] - ny * off * 1.2); g.lineTo(b[0] - nx * off * 1.2, b[1] - ny * off * 1.2); g.stroke();
      }
    }
    // 幹の横すじ（桜の皮目）
    for (const s of segs) {
      if (!s.trunk && s.gen > 1) continue;
      const a = P(s.x0, s.y0), b = P(s.x1, s.y1);
      const w = ((s.w0 + s.w1) / 2) * u;
      if (w < 8) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const cnt = Math.round(L / 5);
      for (let i = 0; i < cnt; i++) {
        const t = r();
        const x = B.lerp(a[0], b[0], t), y = B.lerp(a[1], b[1], t);
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
        const len = w * (0.15 + r() * 0.35);
        const off = (r() - 0.5) * w * 0.6;
        g.strokeStyle = B.rgba(r() < 0.5 ? B.shade(barkL, 0.1) : barkD, 0.55);
        g.lineWidth = 0.9 + r() * 0.8;
        g.beginPath();
        g.moveTo(x + Math.cos(ang) * (off - len / 2), y + Math.sin(ang) * (off - len / 2));
        g.lineTo(x + Math.cos(ang) * (off + len / 2), y + Math.sin(ang) * (off + len / 2));
        g.stroke();
      }
    }
    // つぼみ
    for (const s of segs) {
      if (!s.twig) continue;
      const b = P(s.x1, s.y1);
      g.fillStyle = B.rgba(B.shade(bark, -0.1));
      g.beginPath(); g.arc(b[0], b[1], 0.9, 0, Math.PI * 2); g.fill();
    }
    // 雪
    const clumps = [];
    for (const s of order) {
      const a = P(s.x0, s.y0), b = P(s.x1, s.y1);
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const hor = Math.abs(dx) / L;
      const w = ((s.w0 + s.w1) / 2) * u;
      let t = (0.006 + 0.6 * ((s.w0 + s.w1) / 2)) * u * Math.pow(hor, 1.2) * sn;
      t = Math.min(t, 0.12 * u * sn);
      if (s.twig) t *= c >= 1 ? 0.8 : 0;
      if (c === 0) t *= 0.18;
      const nz = 0.65 + 0.6 * B.vnoise(s.x0 * 3, s.y0 * 3, 4);
      t *= nz;
      if (t > 0.5) {
        g.strokeStyle = B.rgba(B.fogMix(c >= 1 ? [248, 250, 253] : [236, 240, 246], Z, c));
        g.lineWidth = t;
        const off = w * 0.4 + t * 0.32;
        g.beginPath(); g.moveTo(a[0], a[1] - off); g.lineTo(b[0], b[1] - off); g.stroke();
        if (t > 3) {
          g.strokeStyle = 'rgba(255,255,255,0.8)';
          g.lineWidth = t * 0.35;
          g.beginPath(); g.moveTo(a[0], a[1] - off - t * 0.2); g.lineTo(b[0], b[1] - off - t * 0.2); g.stroke();
          clumps.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - off, s: t });
        }
      }
      // 風で張りついた雪（たて向きの太い枝・幹の左側）
      if (c >= 1 && w > 6 && hor < 0.7) {
        B.plaster(g, a[0] - w * 0.38, a[1], b[0] - w * 0.38, b[1], w * 0.28 * sn, 0.45, r);
      }
    }
    g.restore();
    // 根元の雪だまり
    if (c >= 1) {
      const mh = 0.1 * u * sn, mw = 0.85 * u;
      const mg = g.createLinearGradient(0, oy + 4 - mh, 0, oy + 6);
      mg.addColorStop(0, 'rgba(250,251,253,1)');
      mg.addColorStop(1, 'rgba(232,238,246,1)');
      g.fillStyle = mg;
      g.beginPath();
      g.moveTo(ox - mw, oy + 6);
      g.bezierCurveTo(ox - mw * 0.5, oy + 6, ox - mw * 0.45, oy + 4 - mh, ox - 0.1 * u, oy + 4 - mh);
      g.lineTo(ox + 0.12 * u, oy + 4 - mh * 0.9);
      g.bezierCurveTo(ox + mw * 0.45, oy + 4 - mh * 0.9, ox + mw * 0.5, oy + 6, ox + mw, oy + 6);
      g.closePath();
      g.fill();
    }
    if (c >= 1) B.treeClumps = clumps;
    B.treeInfo = { ox, oy, u, top: oy - 7 * u };
  };
})();
