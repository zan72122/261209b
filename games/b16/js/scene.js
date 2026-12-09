'use strict';
// 広場の背景（地面・建物）と空・光
(function () {
  const B = window.B, cam = B.cam;
  const P = [0, 0, 0, 0];

  const S = (B.scene = {
    layer: null, // 静的レイヤー（地面＋建物）
    buildings: [],
    trees: [],
    lamps: [],
    benches: [],
    beds: [],
    clouds: [],
    fest: 0, // 0=くもり → 1=晴れ（お祭り）
  });

  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
  }
  function quadW(ctx, x0, z0, x1, z1, y) {
    // 地面上の長方形（世界座標）を射影したパス
    y = y || 0;
    const a = B.proj(x0, y, z0), b = B.proj(x1, y, z0), c = B.proj(x1, y, z1), d = B.proj(x0, y, z1);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.closePath();
  }
  function vquad(ctx, x0, y0, x1, y1, z) {
    // 鉛直面（Z一定）の長方形
    const a = B.proj(x0, y0, z), b = B.proj(x1, y0, z), c = B.proj(x1, y1, z), d = B.proj(x0, y1, z);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.closePath();
  }
  S.poly = poly;
  S.quadW = quadW;
  S.vquad = vquad;

  // ---- 建物の生成（一度だけ）
  const facadeCols = ['#e9dcc4', '#c98f6b', '#d9d2c3', '#b9c4c9', '#efe6d2', '#a86d55', '#dcc7a2', '#c7cfc1'];
  const awningCols = [['#c8323a', '#f3efe6'], ['#2f6f9f', '#f3efe6'], ['#3f8a4a', '#f3efe6'], ['#e0a020', '#f6f0e0'], ['#7a3f8f', '#f3efe6']];
  function genBuildings() {
    S.buildings = [];
    let x = -40;
    while (x < 40) {
      const w = B.rr(5.5, 9);
      S.buildings.push({
        x0: x, x1: x + w,
        h: B.rr(8, 12.5),
        col: B.pick(facadeCols),
        aw: B.pick(awningCols),
        floors: 0,
        roof: B.rnd() < 0.6,
        seed: B.rnd(),
      });
      x += w;
    }
  }

  function genProps() {
    const W = B.W;
    // 奥の並木
    S.trees = [];
    const tz = W.backZ - 1.6;
    for (let x = -26; x <= 26; x += B.rr(4.2, 5.2)) {
      S.trees.push(makeTree(x + B.rr(-0.4, 0.4), tz + B.rr(-0.3, 0.3), B.rr(6.5, 8.5)));
    }
    // 横の並木
    const sx = W.RX + 5.6;
    for (let z = -W.RZ - 3; z < W.backZ - 4; z += B.rr(4.5, 5.5)) {
      S.trees.push(makeTree(-sx + B.rr(-0.3, 0.3), z, B.rr(6, 8)));
      S.trees.push(makeTree(sx + B.rr(-0.3, 0.3), z + 1.2, B.rr(6, 8)));
    }
    // 街灯
    S.lamps = [];
    const lx = W.RX + 2.4, lz = W.RZ * 0.72 + 0.6;
    S.lamps.push({ x: -lx, z: -lz }, { x: lx, z: -lz }, { x: lx, z: lz }, { x: -lx, z: lz });
    // ベンチ
    S.benches = [
      { x: -(W.RX + 3.9), z: 0.2, rot: Math.PI / 2 },
      { x: W.RX + 3.9, z: 0.2, rot: -Math.PI / 2 },
      { x: -3.2, z: W.backZ - 3.4, rot: Math.PI },
      { x: 3.2, z: W.backZ - 3.4, rot: Math.PI },
    ];
  }

  function makeTree(x, z, h) {
    return { x, z, h, r: h * 0.36, seed: B.rnd() * 100, sprite: null, sw: 0 };
  }

  // ---- 静的レイヤー描画
  S.build = function () {
    const dpr = cam.dpr;
    if (!S.buildings.length) genBuildings();
    genProps();
    const c = document.createElement('canvas');
    c.width = Math.ceil(cam.w * dpr);
    c.height = Math.ceil(cam.h * dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGround(ctx);
    drawBuildings(ctx);
    S.layer = c;
    S.trees.forEach((t) => (t.sprite = null));
    if (!S.clouds.length) genClouds();
  };

  function stoneCol(rng) {
    const base = B.pick([
      [198, 188, 172], [188, 180, 168], [206, 196, 178], [176, 170, 160], [192, 178, 160], [210, 202, 188],
    ]);
    const v = B.rr(-10, 10);
    return B.rgb(base[0] + v, base[1] + v, base[2] + v * 0.9);
  }

  function drawGround(ctx) {
    const W = B.W;
    const zBack = W.backZ - 2.6;
    // 全体を芝生で塗る
    const near = Math.max(-40, (B.unproj(cam.w * 0.5, cam.h + 10) || { Z: -30 }).Z - 2);
    ctx.fillStyle = '#6f8f45';
    quadW(ctx, -80, near, 80, W.backZ + 0.05);
    ctx.fill();
    // 芝の質感
    for (let i = 0; i < 9000; i++) {
      const X = B.rr(-40, 40), Z = B.rr(near, W.backZ + 2);
      B.proj(X, 0, Z, P);
      if (P[0] < -5 || P[0] > cam.w + 5 || P[1] < -5 || P[1] > cam.h + 5) continue;
      const g = B.rr(0.75, 1.2);
      ctx.fillStyle = B.rgb(95 * g, 130 * g, 60 * g, 0.55);
      const L = Math.max(1, P[3] * 0.06);
      ctx.fillRect(P[0], P[1], Math.max(1, L * 0.35), L);
    }
    // 舗装範囲
    const px = W.RX + 4.6;
    // 縁石
    ctx.fillStyle = '#9d978d';
    quadW(ctx, -px - 0.35, near, px + 0.35, zBack + 0.35);
    ctx.fill();
    // 目地色
    ctx.fillStyle = '#8f877b';
    quadW(ctx, -px, near, px, zBack);
    ctx.fill();
    // 石畳（ずらし貼り）
    const ts = 0.62, g = 0.035;
    let row = 0;
    for (let z = near; z < zBack; z += ts, row++) {
      const off = (row % 2) * ts * 0.5;
      for (let x = -px - off; x < px; x += ts) {
        const x0 = Math.max(x + g, -px), x1 = Math.min(x + ts - g, px);
        if (x1 <= x0) continue;
        const z1 = Math.min(z + ts - g, zBack);
        B.proj((x0 + x1) / 2, 0, z, P);
        if (P[1] < -20 && z > 0) continue;
        ctx.fillStyle = stoneCol();
        quadW(ctx, x0, z + g, x1, z1);
        ctx.fill();
      }
    }
    // 噴水まわりの円形模様
    const R0 = W.fountainR + 0.2, R1 = Math.min(W.RX, W.RZ) - 0.9;
    ctx.fillStyle = '#8f877b';
    ringPath(ctx, 0, R1 + 0.25);
    ctx.fill();
    for (let r = R0; r < R1; r += 0.55) {
      const n = Math.max(8, Math.round((B.TAU * r) / 0.6));
      const band = Math.abs(r - (R1 - 0.6)) < 0.3;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * B.TAU + 0.02 / r, a1 = ((i + 1) / n) * B.TAU - 0.03 / r;
        const r0 = r + 0.025, r1 = r + 0.52;
        ctx.beginPath();
        for (let k = 0; k <= 3; k++) {
          const a = a0 + ((a1 - a0) * k) / 3;
          B.proj(Math.cos(a) * r1, 0, Math.sin(a) * r1, P);
          k ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]);
        }
        for (let k = 3; k >= 0; k--) {
          const a = a0 + ((a1 - a0) * k) / 3;
          B.proj(Math.cos(a) * r0, 0, Math.sin(a) * r0, P);
          ctx.lineTo(P[0], P[1]);
        }
        ctx.closePath();
        ctx.fillStyle = band ? B.rgb(150 + B.rr(-8, 8), 112 + B.rr(-6, 6), 92) : stoneCol();
        ctx.fill();
      }
    }
    // 石の細かいざらつき
    for (let i = 0; i < 14000; i++) {
      const X = B.rr(-px, px), Z = B.rr(near, zBack);
      B.proj(X, 0, Z, P);
      if (P[0] < 0 || P[0] > cam.w || P[1] < 0 || P[1] > cam.h) continue;
      const d = B.rnd() < 0.5;
      ctx.fillStyle = d ? 'rgba(60,50,40,0.10)' : 'rgba(255,250,240,0.12)';
      const r = Math.max(0.6, P[3] * 0.018);
      ctx.fillRect(P[0], P[1], r, r * 0.7);
    }
    // 奥の歩道
    ctx.fillStyle = '#b8b2a8';
    quadW(ctx, -45, W.backZ - 0.9, 45, W.backZ);
    ctx.fill();
    // 歩道の目地
    ctx.strokeStyle = 'rgba(90,84,76,0.35)';
    ctx.lineWidth = 1;
    for (let x = -45; x < 45; x += 0.9) {
      const a = B.proj(x, 0, W.backZ - 0.9), b = B.proj(x, 0, W.backZ);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    // 生け垣（横）
    for (const sgn of [-1, 1]) {
      const hx = sgn * (px + 1.2);
      hedge(ctx, hx - 0.45, hx + 0.45, -W.RZ - 6, W.backZ - 3.2);
    }
  }

  function hedge(ctx, x0, x1, z0, z1) {
    const h = 0.7;
    // 上面
    for (let z = z1; z > z0; z -= 0.35) {
      for (let x = x0; x <= x1; x += 0.3) {
        B.proj(x, h + B.rr(-0.05, 0.05), z, P);
        const r = P[3] * B.rr(0.22, 0.32);
        if (P[1] < -r || P[1] > cam.h + r) continue;
        const g = ctx.createRadialGradient(P[0] - r * 0.3, P[1] - r * 0.4, r * 0.1, P[0], P[1], r);
        g.addColorStop(0, '#7fa654');
        g.addColorStop(1, '#2f5a2a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(P[0], P[1], r, 0, B.TAU);
        ctx.fill();
        if (B.rnd() < 0.25) {
          ctx.fillStyle = B.pick(['#f2f0f4', '#f4c3d4', '#f7e27a']);
          ctx.beginPath();
          ctx.arc(P[0] + B.rr(-r, r) * 0.5, P[1] - r * 0.3, Math.max(1, r * 0.12), 0, B.TAU);
          ctx.fill();
        }
      }
    }
  }

  function ringPath(ctx, y, r) {
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * B.TAU;
      B.proj(Math.cos(a) * r, y, Math.sin(a) * r, P);
      i ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]);
    }
    ctx.closePath();
  }
  S.ringPath = ringPath;

  function drawBuildings(ctx) {
    const z = B.W.backZ;
    for (const b of S.buildings) {
      const col = B.hex2rgb(b.col);
      // 屋根（奥へ傾斜）
      if (b.roof) {
        const a = B.proj(b.x0 - 0.2, b.h, z - 0.2), bb = B.proj(b.x1 + 0.2, b.h, z - 0.2);
        const c = B.proj(b.x1 - 0.5, b.h + 2.2, z + 3), d = B.proj(b.x0 + 0.5, b.h + 2.2, z + 3);
        poly(ctx, [a[0], a[1], bb[0], bb[1], c[0], c[1], d[0], d[1]]);
        const gr = ctx.createLinearGradient(0, c[1], 0, a[1]);
        gr.addColorStop(0, '#5d5f66');
        gr.addColorStop(1, '#3f4148');
        ctx.fillStyle = gr;
        ctx.fill();
        // 瓦の線
        ctx.strokeStyle = 'rgba(20,20,25,0.35)';
        ctx.lineWidth = 1;
        for (let t = 0.15; t < 1; t += 0.15) {
          const y = b.h + 2.2 * t, zz = z - 0.2 + 3.2 * t;
          const p1 = B.proj(b.x0 - 0.2 + 0.7 * t, y, zz), p2 = B.proj(b.x1 + 0.2 - 0.7 * t, y, zz);
          ctx.beginPath();
          ctx.moveTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.stroke();
        }
      } else {
        // 陸屋根の手すり
        ctx.fillStyle = B.shade(col, 0.8);
        vquad(ctx, b.x0, b.h, b.x1, b.h + 0.5, z);
        ctx.fill();
      }
      // 外壁
      vquad(ctx, b.x0, 0, b.x1, b.h, z);
      const top = B.proj(0, b.h, z), bot = B.proj(0, 0, z);
      const gr = ctx.createLinearGradient(0, top[1], 0, bot[1]);
      gr.addColorStop(0, B.shade(col, 1.06));
      gr.addColorStop(1, B.shade(col, 0.86));
      ctx.fillStyle = gr;
      ctx.fill();
      // 左右の陰
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      vquad(ctx, b.x1 - 0.25, 0, b.x1, b.h, z);
      ctx.fill();
      // 軒の帯
      ctx.fillStyle = B.shade(col, 0.72);
      vquad(ctx, b.x0, b.h - 0.35, b.x1, b.h, z - 0.01);
      ctx.fill();
      ctx.fillStyle = B.shade(col, 0.8);
      vquad(ctx, b.x0, 3.35, b.x1, 3.6, z - 0.01);
      ctx.fill();
      // 上階の窓
      const w = b.x1 - b.x0;
      const nwin = Math.max(2, Math.floor(w / 2.1));
      const gap = w / nwin;
      for (let fy = 4.3; fy + 1.6 < b.h - 0.5; fy += 3) {
        for (let i = 0; i < nwin; i++) {
          const wx = b.x0 + gap * (i + 0.5);
          drawWindow(ctx, wx - 0.55, fy, wx + 0.55, fy + 1.55, z, col, b.seed + i + fy);
        }
      }
      // 1階：店の窓とひさし
      const sw0 = b.x0 + 0.5, sw1 = b.x1 - 0.5;
      ctx.fillStyle = '#3d4a55';
      vquad(ctx, sw0, 0.35, sw1, 2.7, z - 0.01);
      ctx.fill();
      // ガラスの映り込み
      const g1 = B.proj(0, 2.7, z), g2 = B.proj(0, 0.35, z);
      const gg = ctx.createLinearGradient(0, g1[1], 0, g2[1]);
      gg.addColorStop(0, 'rgba(200,220,235,0.55)');
      gg.addColorStop(0.5, 'rgba(120,145,165,0.25)');
      gg.addColorStop(1, 'rgba(40,50,60,0.2)');
      ctx.fillStyle = gg;
      ctx.fill();
      // 店内の品物（色の点）
      for (let k = 0; k < 10; k++) {
        const xx = B.rr(sw0 + 0.2, sw1 - 0.2);
        const yy = B.rr(0.5, 1.4);
        B.proj(xx, yy, z - 0.02, P);
        ctx.fillStyle = B.pick(['#d9a441', '#c9564a', '#6b9b5a', '#e8e1d4', '#5a7fae']);
        ctx.fillRect(P[0], P[1], P[3] * 0.25, P[3] * 0.25);
      }
      // 枠
      ctx.strokeStyle = B.shade(col, 0.55);
      ctx.lineWidth = Math.max(1, B.proj(0, 0, z)[3] * 0.06);
      vquad(ctx, sw0, 0.35, sw1, 2.7, z - 0.01);
      ctx.stroke();
      const midx = (sw0 + sw1) / 2;
      const m1 = B.proj(midx, 0.35, z), m2 = B.proj(midx, 2.7, z);
      ctx.beginPath();
      ctx.moveTo(m1[0], m1[1]);
      ctx.lineTo(m2[0], m2[1]);
      ctx.stroke();
      // ひさし（しま模様）
      const n = Math.max(6, Math.round(w / 0.45));
      for (let i = 0; i < n; i++) {
        const xa = b.x0 + 0.3 + ((w - 0.6) * i) / n, xb = b.x0 + 0.3 + ((w - 0.6) * (i + 1)) / n;
        const a = B.proj(xa, 3.15, z), bb = B.proj(xb, 3.15, z);
        const c = B.proj(xb, 2.55, z - 1.0), d = B.proj(xa, 2.55, z - 1.0);
        poly(ctx, [a[0], a[1], bb[0], bb[1], c[0], c[1], d[0], d[1]]);
        ctx.fillStyle = b.aw[i % 2];
        ctx.fill();
      }
      // ひさしのすそ
      for (let i = 0; i < n; i++) {
        const xa = b.x0 + 0.3 + ((w - 0.6) * i) / n, xb = b.x0 + 0.3 + ((w - 0.6) * (i + 1)) / n;
        vquad(ctx, xa, 2.35, xb, 2.55, z - 1.0);
        ctx.fillStyle = B.shade(B.hex2rgb(b.aw[i % 2]), 0.85);
        ctx.fill();
      }
      // ひさしの影
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      vquad(ctx, sw0, 2.0, sw1, 2.7, z - 0.015);
      ctx.fill();
    }
  }

  function drawWindow(ctx, x0, y0, x1, y1, z, col, sd) {
    // 窓枠・ガラス・カーテン・花の箱
    ctx.fillStyle = B.shade(col, 0.62);
    vquad(ctx, x0 - 0.08, y0 - 0.08, x1 + 0.08, y1 + 0.12, z - 0.01);
    ctx.fill();
    vquad(ctx, x0, y0, x1, y1, z - 0.012);
    const a = B.proj(0, y1, z), b = B.proj(0, y0, z);
    const g = ctx.createLinearGradient(0, a[1], 0, b[1]);
    g.addColorStop(0, '#c9dbe6');
    g.addColorStop(0.45, '#7f97a8');
    g.addColorStop(1, '#4b5d6b');
    ctx.fillStyle = g;
    ctx.fill();
    const r = (Math.sin(sd * 91.7) + 1) / 2;
    if (r > 0.45) {
      ctx.fillStyle = r > 0.75 ? 'rgba(240,232,214,0.85)' : 'rgba(214,190,160,0.8)';
      vquad(ctx, x0, y0 + 0.1, x0 + 0.3, y1, z - 0.013);
      ctx.fill();
      vquad(ctx, x1 - 0.3, y0 + 0.1, x1, y1, z - 0.013);
      ctx.fill();
    }
    // 桟
    ctx.strokeStyle = 'rgba(245,245,240,0.9)';
    ctx.lineWidth = Math.max(1, B.proj(0, 0, z)[3] * 0.05);
    const m1 = B.proj((x0 + x1) / 2, y0, z - 0.014), m2 = B.proj((x0 + x1) / 2, y1, z - 0.014);
    ctx.beginPath();
    ctx.moveTo(m1[0], m1[1]);
    ctx.lineTo(m2[0], m2[1]);
    ctx.stroke();
    // 花の箱
    if (r < 0.3) {
      ctx.fillStyle = '#7a4b2f';
      vquad(ctx, x0 - 0.05, y0 - 0.3, x1 + 0.05, y0, z - 0.25);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        B.proj(B.lerp(x0, x1, i / 5), y0 + 0.05, z - 0.25, P);
        ctx.fillStyle = i % 2 ? '#d64a5a' : '#f2c84b';
        ctx.beginPath();
        ctx.arc(P[0], P[1], Math.max(1.2, P[3] * 0.09), 0, B.TAU);
        ctx.fill();
      }
    }
  }

  // ---- 雲
  function genClouds() {
    S.clouds = [];
    for (let i = 0; i < 9; i++) {
      S.clouds.push({
        x: B.rr(-0.2, 1.2),
        y: B.rr(0.0, 1),
        s: B.rr(0.7, 1.3),
        v: B.rr(0.004, 0.009),
        heavy: i < 6, // くもりの時だけの雲
        puffs: Array.from({ length: 7 }, () => [B.rr(-1, 1), B.rr(-0.25, 0.25), B.rr(0.35, 0.7)]),
      });
    }
  }

  S.skyBottom = function () {
    // 建物の上端あたり（空を描く範囲）
    let top = cam.h;
    for (const b of S.buildings) {
      const p = B.proj(0, b.h + (b.roof ? 2.2 : 0.5), B.W.backZ + (b.roof ? 3 : 0));
      top = Math.min(top, p[1]);
    }
    const g = B.proj(0, 0, B.W.backZ);
    return Math.max(top, 0) + (g[1] - top) * 0.5;
  };

  S.drawSky = function (ctx, t) {
    const f = S.fest;
    const yb = Math.max(40, S.skyBottom());
    const top = B.mix([162, 174, 188], [62, 136, 222], f);
    const hor = B.mix([206, 210, 214], [186, 220, 244], f);
    const g = ctx.createLinearGradient(0, 0, 0, yb);
    g.addColorStop(0, B.rgb(top[0], top[1], top[2]));
    g.addColorStop(1, B.rgb(hor[0], hor[1], hor[2]));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cam.w, yb + 2);
    // 太陽の光
    if (f > 0.01) {
      const sx = cam.w * 0.15, sy = -cam.h * 0.05;
      const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, cam.w * 0.6);
      rg.addColorStop(0, `rgba(255,250,225,${0.75 * f})`);
      rg.addColorStop(0.25, `rgba(255,240,200,${0.25 * f})`);
      rg.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, cam.w, yb + 2);
    }
    // 雲（スプライトにして軽く）
    const ch = Math.max(60, yb);
    const R = Math.min(cam.w, 700) * 0.09;
    for (const c of S.clouds) {
      c.x += c.v * 0.016 * (1 + f * 2);
      if (c.x > 1.4) c.x = -0.4;
      let alpha = 1;
      if (c.heavy) {
        alpha = 1 - f;
        if (alpha <= 0.01) continue;
      }
      if (!c.sprite || c.sR !== R) cloudSprite(c, R);
      const cx = c.x * cam.w + (c.heavy ? f * cam.w * 0.9 * (c.x > 0.5 ? 1 : -1) : 0);
      const cy = c.y * ch * 0.75 + 6;
      ctx.globalAlpha = alpha;
      ctx.drawImage(c.sprite, cx - c.ox, cy - c.oy, c.sw, c.sh);
    }
    ctx.globalAlpha = 1;
  };
  function cloudSprite(c, R0) {
    const R = R0 * c.s;
    const dpr = cam.dpr;
    const w = R * 4.6, h = R * 2.2;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(w * dpr);
    cv.height = Math.ceil(h * dpr);
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);
    const ox = w / 2, oy = h / 2;
    for (const p of c.puffs) {
      const px = ox + p[0] * R * 1.6, py = oy + p[1] * R, r = p[2] * R;
      const gr = g.createRadialGradient(px - r * 0.2, py - r * 0.4, r * 0.1, px, py, r);
      const sh = c.heavy ? [228, 230, 234] : [255, 255, 255];
      const lo = c.heavy ? [170, 176, 186] : [214, 226, 240];
      gr.addColorStop(0, B.rgb(sh[0], sh[1], sh[2], 0.95));
      gr.addColorStop(0.7, B.rgb(lo[0], lo[1], lo[2], 0.75));
      gr.addColorStop(1, B.rgb(lo[0], lo[1], lo[2], 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(px, py, r, 0, B.TAU);
      g.fill();
    }
    c.sprite = cv;
    c.sR = R0;
    c.sw = w;
    c.sh = h;
    c.ox = ox;
    c.oy = oy;
  }

  // 雲の影が地面をゆっくり流れる
  S.drawCloudShadows = function (ctx, t) {
    const a = 0.12 * (1 - S.fest) + 0.03;
    for (let i = 0; i < 3; i++) {
      const X = ((t * 0.35 + i * 19) % 60) - 30;
      const Z = -4 + i * 5;
      B.proj(X, 0, Z, P);
      const r = P[3] * (11 + i * 2);
      const g = ctx.createRadialGradient(P[0], P[1], 0, P[0], P[1], r);
      g.addColorStop(0, `rgba(30,40,60,${a})`);
      g.addColorStop(1, 'rgba(30,40,60,0)');
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(P[0], P[1]);
      ctx.scale(1, 0.45);
      ctx.translate(-P[0], -P[1]);
      ctx.beginPath();
      ctx.arc(P[0], P[1], r, 0, B.TAU);
      ctx.fill();
      ctx.restore();
    }
  };

  // 全体の光（くもり → 晴れ）
  S.drawLight = function (ctx) {
    const f = S.fest;
    if (f < 0.999) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(150,160,178,${0.55 * (1 - f)})`;
      ctx.fillRect(0, 0, cam.w, cam.h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (f > 0.001) {
      const g = ctx.createLinearGradient(0, 0, cam.w * 0.6, cam.h);
      g.addColorStop(0, `rgba(255,240,200,${0.16 * f})`);
      g.addColorStop(1, 'rgba(255,220,170,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cam.w, cam.h);
    }
  };
})();
