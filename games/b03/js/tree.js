// 大きな木：3層の樹冠・幹と枝・枝のどんぐり・揺れ・木漏れ日
(function () {
  'use strict';
  const B = window.B;
  const T = (B.tree = {});

  // 樹冠のふくらみ（x: 横半径比, y: 縦位置比, r: 大きさ比）
  const LOBES = [
    [0, -0.55, 0.55], [-0.45, -0.35, 0.42], [0.45, -0.38, 0.43],
    [-0.8, 0.02, 0.3], [0.82, 0.0, 0.3], [-0.55, 0.22, 0.32], [0.56, 0.2, 0.33],
    [-0.2, 0.28, 0.34], [0.22, 0.3, 0.33], [0, 0.02, 0.45], [-0.95, 0.3, 0.17], [0.96, 0.28, 0.18],
    [-0.32, 0.4, 0.2], [0.36, 0.42, 0.19],
  ];
  const VS = 330, RY = 420;

  // 部分レイヤー（解像度をおさえて軽く）
  function sub(x0, y0, w, h) {
    const k = B.s * Math.min(B.dpr, 1.5);
    const c = B.makeCanvas(w * k, h * k);
    const g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    return { c, g, x0, y0, w, h };
  }

  function lobes() {
    const rx = B.L.canopyRX, cy = B.L.canopyCY, cx = B.cx;
    return LOBES.map(([u, v, r]) => ({ x: cx + u * rx, y: cy + v * VS, rx: r * rx, ry: r * RY }));
  }

  const LIGHT = (() => { const l = [-0.5, -0.62, 0.6]; const n = Math.hypot(...l); return l.map((x) => x / n); })();
  // 晩秋のコナラ：緑・黄緑・黄・だいだい・茶のまじり
  const PAL = [
    [82, 42, 30, 0.38], [64, 48, 36, 0.24], [46, 66, 44, 0.2], [30, 62, 40, 0.12], [24, 42, 30, 0.06],
  ];
  function palPick(r) {
    let a = 0;
    for (const p of PAL) { a += p[3]; if (r < a) return p; }
    return PAL[0];
  }

  function leafAt(g, x, y, len, ang, col) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const w = len * 0.42;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - ca * len / 2, y - sa * len / 2);
    g.quadraticCurveTo(x - sa * w, y + ca * w, x + ca * len / 2, y + sa * len / 2);
    g.quadraticCurveTo(x + sa * w, y - ca * w, x - ca * len / 2, y - sa * len / 2);
    g.fill();
  }

  // 葉のかたまり（小さな房）ごとに、奥 → 手前の順で描いて立体感を出す
  function paintClumps(g, L, rnd, count, opt) {
    const cy = B.L.canopyCY;
    const clumps = [];
    [...L].sort((a, b) => a.y - b.y).forEach((lb) => {
      const k = Math.round(5 + 9 * Math.sqrt((lb.rx * lb.ry) / (300 * 180)));
      const mine = [];
      for (let i = 0; i < k; i++) {
        const a = rnd() * Math.PI * 2, rr = 0.25 + rnd() * 0.5;
        const ux = Math.cos(a) * rr, uy = Math.sin(a) * rr;
        if (opt.filter && !opt.filter(ux, uy)) continue;
        const sz = 0.32 + rnd() * 0.22;
        mine.push({ x: lb.x + ux * lb.rx, y: lb.y + uy * lb.ry, rx: lb.rx * sz, ry: lb.ry * sz * 0.95, lb, ux, uy });
      }
      mine.sort((a, b) => a.y - b.y);
      clumps.push(...mine);
    });
    const area = clumps.reduce((s, c) => s + c.rx * c.ry, 0);
    clumps.forEach((c) => {
      const n = Math.round((count * c.rx * c.ry) / area);
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, rr = Math.pow(rnd(), 0.55) * 1.04;
        const nx = Math.cos(a) * rr, ny = Math.sin(a) * rr;
        const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, rr * rr)));
        pts.push([nx, ny, nz]);
      }
      pts.sort((p, q) => p[2] - q[2]);
      pts.forEach(([nx, ny, nz]) => {
        const x = c.x + nx * c.rx, y = c.y + ny * c.ry;
        // 房の丸み × 大きなふくらみの丸み
        const lc = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
        const bx = (x - c.lb.x) / c.lb.rx, by = (y - c.lb.y) / c.lb.ry;
        const bz = Math.sqrt(Math.max(0, 1 - Math.min(1, bx * bx + by * by)));
        const lbm = Math.max(0, bx * LIGHT[0] + by * LIGHT[1] + bz * LIGHT[2]);
        let lum = 0.18 + 0.5 * lc + 0.45 * lbm;
        lum *= 1 - 0.4 * B.clamp((y - cy) / 260, 0, 1);
        lum *= opt.bright * (0.55 + 0.45 * nz);
        const p = palPick(rnd());
        const l = B.clamp(p[2] * (0.4 + 0.9 * lum) + (rnd() - 0.5) * 5, 7, 78);
        leafAt(g, x, y, opt.size * (0.75 + rnd() * 0.5), rnd() * Math.PI, `hsl(${p[0] + (rnd() - 0.5) * 8},${p[1]}%,${l}%)`);
      });
    });
  }

  function paintLeaves(g, L, rnd, count, opt) {
    const cy = B.L.canopyCY;
    const area = L.reduce((s, l) => s + l.rx * l.ry, 0);
    for (let i = 0; i < count; i++) {
      // 面積に比例してふくらみを選ぶ
      let pick = rnd() * area, lb = L[0];
      for (const l of L) { pick -= l.rx * l.ry; if (pick <= 0) { lb = l; break; } }
      const a = rnd() * Math.PI * 2;
      const rr = Math.pow(rnd(), opt.pow) * opt.reach;
      const nx = Math.cos(a) * rr, ny = Math.sin(a) * rr;
      if (opt.filter && !opt.filter(nx, ny)) continue;
      const x = lb.x + nx * lb.rx, y = lb.y + ny * lb.ry;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, rr * rr)));
      let lum = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      lum = 0.3 + 0.7 * lum;
      lum *= 1 - 0.38 * B.clamp((y - cy) / 260, 0, 1);
      lum *= opt.bright;
      const p = palPick(rnd());
      const l = B.clamp(p[2] * (0.45 + 0.95 * lum) + (rnd() - 0.5) * 6, 8, 80);
      const col = `hsl(${p[0] + (rnd() - 0.5) * 8},${p[1]}%,${l}%)`;
      leafAt(g, x, y, opt.size * (0.75 + rnd() * 0.5), rnd() * Math.PI, col);
    }
  }

  function trunk(g, k) {
    const cx = B.cx, base = B.TREE_BASE;
    const tw = 62 * k; // 幹の半幅
    // 根もとの影
    g.fillStyle = 'rgba(30,30,15,0.35)';
    g.beginPath(); g.ellipse(cx + 20, base + 4, tw * 2.8, 22, 0, 0, Math.PI * 2); g.fill();
    // 主な枝（樹冠の中へ）
    const limbs = [
      [-0.1, -0.62, 0.34], [0.12, -0.66, 0.36], [-0.55, -0.15, 0.24], [0.58, -0.18, 0.25],
      [-0.3, 0.12, 0.17], [0.34, 0.1, 0.17], [-0.82, 0.1, 0.12], [0.84, 0.05, 0.12],
    ];
    const rx = B.L.canopyRX, cy = B.L.canopyCY;
    limbs.forEach(([u, v, wr]) => {
      const ex = cx + u * rx, ey = cy + v * VS;
      const sx = cx + u * 30, sy = base - 250 * k - 40;
      const w0 = tw * 2 * wr * 1.6;
      const steps = 14;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const P = (t) => {
          const mx = B.lerp(sx, ex, 0.35), my = B.lerp(sy, ey, 0.75);
          const x = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * mx + t * t * ex;
          const y = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * my + t * t * ey;
          return [x, y];
        };
        const [x0, y0] = P(t0), [x1, y1] = P(t1);
        g.strokeStyle = i % 2 ? '#4b3f33' : '#52463a';
        g.lineWidth = Math.max(2, w0 * (1 - t0 * 0.85));
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      }
    });
    // 幹（根の張り出し → 上で枝分かれ）
    const top = base - 290 * k;
    g.beginPath();
    g.moveTo(cx - tw * 2.3, base + 6);
    g.quadraticCurveTo(cx - tw * 1.05, base - 18, cx - tw * 1.0, base - 90 * k);
    g.lineTo(cx - tw * 0.85, top + 40);
    g.quadraticCurveTo(cx - tw * 1.0, top - 10, cx - tw * 1.9, top - 60);
    g.lineTo(cx - tw * 1.1, top - 70);
    g.quadraticCurveTo(cx, top - 10, cx + tw * 1.1, top - 70);
    g.lineTo(cx + tw * 1.9, top - 60);
    g.quadraticCurveTo(cx + tw * 1.0, top - 10, cx + tw * 0.85, top + 40);
    g.lineTo(cx + tw * 1.0, base - 90 * k);
    g.quadraticCurveTo(cx + tw * 1.05, base - 18, cx + tw * 2.3, base + 6);
    g.closePath();
    const lg = g.createLinearGradient(cx - tw * 1.2, 0, cx + tw * 1.2, 0);
    lg.addColorStop(0, '#8d8070');
    lg.addColorStop(0.3, '#6e6152');
    lg.addColorStop(0.7, '#4a3f34');
    lg.addColorStop(1, '#2f2821');
    g.fillStyle = lg;
    g.fill();
    g.save();
    g.clip();
    // 樹皮のたてわれ
    const rnd = B.seeded(99);
    for (let i = 0; i < 26; i++) {
      const x = cx - tw * 1.3 + rnd() * tw * 2.6;
      g.strokeStyle = rnd() < 0.7 ? 'rgba(30,24,18,0.55)' : 'rgba(190,180,160,0.25)';
      g.lineWidth = 1.5 + rnd() * 2.5;
      g.beginPath();
      let y = base + 10;
      g.moveTo(x, y);
      while (y > top - 80) {
        y -= 18 + rnd() * 20;
        g.lineTo(x + (rnd() - 0.5) * 6, y);
      }
      g.stroke();
    }
    // こけ
    g.fillStyle = 'rgba(110,130,60,0.25)';
    for (let i = 0; i < 10; i++) {
      g.beginPath();
      g.ellipse(cx - tw * 0.8 + rnd() * tw * 0.8, base - rnd() * 200, 6 + rnd() * 10, 10 + rnd() * 16, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  T.build = function () {
    const L = lobes();
    T.lobes = L;
    const rx = B.L.canopyRX, cy = B.L.canopyCY, cx = B.cx;
    const k = B.clamp(rx / 860, 0.62, 1);
    T.hk = Math.max(k, 0.78);
    const x0 = cx - rx * 1.25, y0 = -120, w = rx * 2.5, h = 720;
    const rnd = B.seeded(2024);
    const dens = (rx * RY) / (860 * 420); // 画面が小さいときは葉の数も減らす
    const leafSize = 15 * B.clamp(rx / 700, 0.75, 1.2);

    // 奥の層：暗いかたまり
    const back = sub(x0, y0, w, h);
    L.forEach((l) => {
      const rg = back.g.createRadialGradient(l.x - l.rx * 0.3, l.y - l.ry * 0.4, 10, l.x, l.y, Math.max(l.rx, l.ry));
      rg.addColorStop(0, '#4d5a26');
      rg.addColorStop(1, '#262d14');
      back.g.fillStyle = rg;
      back.g.beginPath(); back.g.ellipse(l.x, l.y, l.rx * 0.93, l.ry * 0.93, 0, 0, Math.PI * 2); back.g.fill();
    });
    paintLeaves(back.g, L, rnd, 6000 * dens, { pow: 0.5, reach: 1.02, bright: 0.55, size: leafSize });

    // すき間（空がのぞく穴）
    const holes = [];
    for (let i = 0; i < 70; i++) {
      const l = L[(rnd() * L.length) | 0];
      const a = rnd() * Math.PI * 2, rr = 0.35 + rnd() * 0.55;
      holes.push([l.x + Math.cos(a) * l.rx * rr, l.y + Math.sin(a) * l.ry * rr, (5 + rnd() * 13) * k]);
    }
    const punch = (g) => {
      g.save();
      g.globalCompositeOperation = 'destination-out';
      holes.forEach(([x, y, r]) => {
        g.beginPath();
        for (let j = 0; j < 4; j++) g.arc(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, r * (0.5 + rnd() * 0.5), 0, Math.PI * 2);
        g.fill();
      });
      g.restore();
    };
    punch(back.g);

    // 幹と枝
    const tr = sub(cx - rx * 1.25, -120, rx * 2.5, B.TREE_BASE + 160);
    trunk(tr.g, k);

    // 中の層
    const mid = sub(x0, y0, w, h);
    paintClumps(mid.g, L, rnd, 10500 * dens, { bright: 1.0, size: leafSize });
    punch(mid.g);

    // 手前の層（明るい葉、まばら）
    const front = sub(x0, y0, w, h);
    paintClumps(front.g, L, rnd, 4200 * dens, {
      bright: 1.12, size: leafSize * 1.05,
      filter: (ux, uy) => uy > 0.1 || ux * ux + uy * uy > 0.35,
    });

    T.layers = { back, trunk: tr, mid, front };

    // 枝についたどんぐり（下のほうのふくらみの縁）
    if (!T.hang || T.hangRX !== rx) {
      const dead = T.hang ? T.hang.filter((a) => !a.alive).length : 0;
      const hr = B.seeded(77);
      T.hang = [];
      T.hangRX = rx;
      const lower = L.filter((l) => l.y > cy - 40);
      for (let i = 0; i < 26; i++) {
        const l = lower[(hr() * lower.length) | 0];
        const a = Math.PI * (0.12 + hr() * 0.76);
        const rr = 0.62 + hr() * 0.3;
        const bx = l.x + Math.cos(a) * l.rx * rr, by = l.y + Math.sin(a) * l.ry * rr;
        const n = 1 + ((hr() * 3) | 0);
        for (let j = 0; j < n; j++) {
          T.hang.push({
            x: bx + (j - (n - 1) / 2) * 9, y: by + (j % 2) * 4, rot: (hr() - 0.5) * 0.5,
            spr: (hr() * 3) | 0, alive: true, cl: i, ph: hr() * 6,
          });
        }
      }
      for (let i = 0; i < dead && i < T.hang.length; i++) T.hang[i].alive = false;
      T.alive = T.hang.filter((a) => a.alive).length;
    }
    // 樹冠の中の見えない実の出どころ
    T.inner = [];
    for (let i = 0; i < 160; i++) {
      const l = L[(rnd() * L.length) | 0];
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.8;
      const y = l.y + Math.sin(a) * l.ry * rr;
      if (y < 60) continue;
      T.inner.push([l.x + Math.cos(a) * l.rx * rr, y]);
    }
    // 木漏れ日
    T.spots = [];
    const sr = B.seeded(5);
    for (let i = 0; i < 46; i++) {
      const y = 650 + sr() * 320;
      T.spots.push({ x: cx + (sr() - 0.5) * 2 * rx * 0.85, y, r: (8 + sr() * 20) * B.ds(y), ph: sr() * 6, w: 0.6 + sr() * 1.4 });
    }
  };

  // 揺れ（ばね）：奥・中・手前で少しずつ違う
  T.sp = [
    { x: 0, v: 0, k: 38, c: 2.2 }, { x: 0, v: 0, k: 52, c: 2.6 }, { x: 0, v: 0, k: 70, c: 3.0 },
  ];
  T.bounce = { x: 0, v: 0, k: 160, c: 7 };
  let dir = 1;

  T.impulse = function (n) {
    dir = -dir;
    const s = 0.012 * n * n + 0.01 * n;
    T.sp.forEach((p, i) => { p.v += dir * s * (0.7 + i * 0.25) * B.rand(0.85, 1.15); });
    T.bounce.v += 30 + n * n * 14;
  };

  T.update = function (dt) {
    const t = B.t;
    const wind = 0.004 * Math.sin(t * 0.55) + 0.002 * Math.sin(t * 1.7 + 1) + 0.0012 * Math.sin(t * 3.1);
    T.sp.forEach((p, i) => {
      const target = wind * (0.6 + i * 0.3);
      const a = -p.k * (p.x - target) - p.c * p.v;
      p.v += a * dt; p.x += p.v * dt;
    });
    const b = T.bounce;
    b.v += (-b.k * b.x - b.c * b.v) * dt; b.x += b.v * dt;
  };

  function applyLayer(g, i) {
    const ang = T.sp[i].x, base = B.TREE_BASE, cx = B.cx;
    g.translate(cx, base);
    g.rotate(ang);
    g.translate(-cx, -base + T.bounce.x * (0.5 + i * 0.25));
  }

  function blit(g, lay) {
    g.drawImage(lay.c, lay.x0, lay.y0, lay.w, lay.h);
  }

  // 手前の層の座標 → 画面の座標
  T.toWorld = function (x, y) {
    const ang = T.sp[2].x, base = B.TREE_BASE, cx = B.cx;
    const yy = y + T.bounce.x * 1.0 - base, xx = x - cx;
    const c = Math.cos(ang), s = Math.sin(ang);
    return [cx + xx * c - yy * s, base + xx * s + yy * c];
  };

  T.draw = function (g) {
    const Ls = T.layers;
    g.save(); applyLayer(g, 0); blit(g, Ls.back); g.restore();
    g.save();
    const cx = B.cx, base = B.TREE_BASE;
    g.translate(cx, base); g.rotate(T.sp[0].x * 0.35); g.translate(-cx, -base);
    blit(g, Ls.trunk);
    g.restore();
    g.save(); applyLayer(g, 1); blit(g, Ls.mid); g.restore();
    g.save(); applyLayer(g, 2);
    blit(g, Ls.front);
    drawHang(g);
    g.restore();
  };

  function drawHang(g) {
    const S = B.spr;
    const t = B.t;
    let last = -1;
    T.hang.forEach((a) => {
      if (!a.alive) return;
      if (a.cl !== last) {
        last = a.cl;
        // 実の後ろの小枝と葉
        g.strokeStyle = '#4e3d2a'; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(a.x - 6, a.y - 16); g.lineTo(a.x + 10, a.y - 12); g.stroke();
        leafAt(g, a.x - 14, a.y - 18, 22, -0.5, 'hsl(70,40%,30%)');
        leafAt(g, a.x + 16, a.y - 16, 20, 0.6, 'hsl(52,52%,38%)');
      }
      const wob = Math.sin(t * 2.2 + a.ph) * 0.06;
      g.strokeStyle = '#5a4630'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(a.x, a.y - 14); g.lineTo(a.x + wob * 30, a.y - 8); g.stroke();
      S.draw(g, S.acorns[a.spr], a.x + wob * 30, a.y, a.rot + wob, 1.15 * T.hk);
    });
  }

  // 枝のどんぐりを n 個はなす（なければ樹冠の中から）
  T.release = function (n, cb, hangProb) {
    const alive = T.hang.filter((a) => a.alive);
    const hp = hangProb == null ? 0.75 : hangProb;
    for (let i = 0; i < n; i++) {
      if (alive.length && (Math.random() < hp || T.inner.length === 0)) {
        const k = (Math.random() * alive.length) | 0;
        const a = alive.splice(k, 1)[0];
        a.alive = false;
        T.alive--;
        const [x, y] = T.toWorld(a.x, a.y);
        cb(x, y, a.spr, true);
      } else {
        const p = T.inner[(Math.random() * T.inner.length) | 0];
        const [x, y] = T.toWorld(p[0], p[1]);
        cb(x, y, (Math.random() * 6) | 0, false);
      }
    }
  };

  // 木漏れ日（地面の光のゆらぎ）
  T.drawSpots = function (g, light) {
    const t = B.t;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const sway = T.sp[1].x * 900;
    const img = B.spr.glow;
    T.spots.forEach((s) => {
      const b = 0.5 + 0.5 * Math.sin(t * s.w + s.ph + T.sp[2].x * 60);
      const a = 0.16 * b * light;
      if (a < 0.01) return;
      const x = s.x + sway * B.ds(s.y) * 0.5;
      g.globalAlpha = Math.min(1, a);
      g.drawImage(img, x - s.r, s.y - s.r * 0.5, s.r * 2, s.r);
    });
    g.globalAlpha = 1;
    g.restore();
  };
})();
