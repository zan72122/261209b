// 家（断面）・エレベーター・屋上・街並み・空
'use strict';
(function () {
  const W = G.W = {
    FH: 2.8, CH: 2.5, SLAB: 0.3,
    HW: 6.8, D: 3.8,
    shaftIn: 0.86, shaftOut: 1.02, shaftBack: 1.45,
    carIn: 0.76, carOut: 0.82, carD: 1.25, carH: 2.15, carRoof: 2.32,
    ROOF: 8.4, TOWER: 11.0,
    EYE: 1.25,
  };
  const C = G.cam, P = G.P, T = G.tex;

  // ---------------- 空と時間 ----------------
  const SKY_KEYS = [
    { p: 0.00, top: [66, 128, 206], hor: [196, 222, 240], amb: 1.00, sun: [255, 248, 232], lamp: 0.00, star: 0.0, warm: 0.0 },
    { p: 0.26, top: [70, 126, 200], hor: [224, 226, 214], amb: 0.97, sun: [255, 238, 205], lamp: 0.00, star: 0.0, warm: 0.2 },
    { p: 0.38, top: [70, 96, 170], hor: [250, 170, 104], amb: 0.80, sun: [255, 176, 104], lamp: 0.20, star: 0.0, warm: 0.85 },
    { p: 0.46, top: [44, 50, 108], hor: [222, 116, 104], amb: 0.50, sun: [236, 120, 92], lamp: 0.70, star: 0.15, warm: 0.7 },
    { p: 0.54, top: [16, 20, 50], hor: [58, 56, 98], amb: 0.24, sun: [130, 140, 205], lamp: 1.00, star: 0.85, warm: 0.0 },
    { p: 0.84, top: [10, 14, 40], hor: [40, 48, 88], amb: 0.21, sun: [130, 140, 205], lamp: 1.00, star: 1.0, warm: 0.0 },
    { p: 0.92, top: [72, 94, 162], hor: [246, 190, 156], amb: 0.62, sun: [255, 205, 165], lamp: 0.35, star: 0.1, warm: 0.5 },
    { p: 1.00, top: [66, 128, 206], hor: [196, 222, 240], amb: 1.00, sun: [255, 248, 232], lamp: 0.00, star: 0.0, warm: 0.0 },
  ];
  const S = W.sky = { p: 0, top: [0, 0, 0], hor: [0, 0, 0], amb: 1, sun: [255, 255, 255], lamp: 0, star: 0, warm: 0, sunEl: 0.5, sunAz: -0.3, moonEl: -1, moonAz: 0 };
  W.setDay = function (p) {
    p = ((p % 1) + 1) % 1;
    S.p = p;
    let i = 0;
    while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1].p < p) i++;
    const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
    const t = G.smooth((p - a.p) / (b.p - a.p));
    S.top = G.mixColor(a.top, b.top, t);
    S.hor = G.mixColor(a.hor, b.hor, t);
    S.sun = G.mixColor(a.sun, b.sun, t);
    S.amb = G.lerp(a.amb, b.amb, t);
    S.lamp = G.lerp(a.lamp, b.lamp, t);
    S.star = G.lerp(a.star, b.star, t);
    S.warm = G.lerp(a.warm, b.warm, t);
    // 太陽: p=0 で高め左寄り → p≈0.47 で地平線（少し右）
    S.sunEl = G.lerp(0.5, -0.1, Math.pow(Math.min(1, p / 0.47), 1.15));
    S.sunAz = G.lerp(-0.18, -0.62, p / 0.5);
    if (p > 0.5) S.sunEl = -1;
    // 月: 夜に左から昇る
    S.moonEl = p > 0.5 && p < 0.95 ? Math.sin((p - 0.5) / 0.45 * Math.PI) * 0.55 - 0.05 : -1;
    S.moonAz = G.lerp(-0.75, 0.55, (p - 0.5) / 0.45);
    // 屋内の窓に見せる光の色
    S.light = G.mixColor([255, 255, 255], S.sun, 0.6);
  };
  W.setDay(0.05);

  // 方向（無限遠）を画面へ
  function dirToScreen(az, el) {
    const f = C.F * C.zoom;
    return { x: C.vx + Math.tan(az) * f, y: C.vy - Math.tan(el) * f };
  }

  // 雲スプライト
  const clouds = [];
  W.initClouds = function () {
    const r = G.rng(1234);
    for (let i = 0; i < 7; i++) {
      const w = 420, h = 200;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const x = cv.getContext('2d');
      const n = 9 + (r() * 6 | 0);
      const puffs = [];
      for (let k = 0; k < n; k++) {
        const px = w * 0.2 + r() * w * 0.6;
        const base = h * 0.72;
        const py = base - r() * h * 0.38 * (1 - Math.abs(px / w - 0.5) * 1.6);
        puffs.push([px, py, 26 + r() * 46]);
      }
      // 影色 → 光色
      for (const [px, py, rr] of puffs) {
        const g = x.createRadialGradient(px, py + rr * 0.3, rr * 0.1, px, py + rr * 0.2, rr);
        g.addColorStop(0, 'rgba(198,206,220,0.95)');
        g.addColorStop(0.75, 'rgba(205,212,226,0.7)');
        g.addColorStop(1, 'rgba(205,212,226,0)');
        x.fillStyle = g; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill();
      }
      for (const [px, py, rr] of puffs) {
        const g = x.createRadialGradient(px - rr * 0.25, py - rr * 0.35, rr * 0.05, px, py - rr * 0.1, rr * 0.85);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.6, 'rgba(250,250,252,0.75)');
        g.addColorStop(1, 'rgba(250,250,252,0)');
        x.fillStyle = g; x.beginPath(); x.arc(px, py - rr * 0.08, rr * 0.88, 0, 7); x.fill();
      }
      const tint = document.createElement('canvas');
      tint.width = w; tint.height = h;
      clouds.push({ src: cv, tint, az: -0.9 + i * 0.3 + r() * 0.1, el: 0.1 + r() * 0.32, size: 0.55 + r() * 0.6, speed: 0.004 + r() * 0.004, lastTint: '' });
    }
  };
  function tintCloud(c, col) {
    const key = col.join(',');
    if (c.lastTint === key) return;
    c.lastTint = key;
    const x = c.tint.getContext('2d');
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, c.tint.width, c.tint.height);
    x.drawImage(c.src, 0, 0);
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = G.rgb(col);
    x.fillRect(0, 0, c.tint.width, c.tint.height);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(c.src, 0, 0);
    x.globalCompositeOperation = 'source-over';
  }

  const stars = [];
  {
    const r = G.rng(99);
    for (let i = 0; i < 160; i++) stars.push({ az: (r() - 0.5) * 2.4, el: 0.03 + Math.pow(r(), 0.7) * 0.9, b: 0.3 + r() * 0.7, tw: r() * 10, s: r() < 0.08 ? 1.8 : 1 });
  }

  // 鳥（空を横切る）
  const birds = [];
  W.addBirds = function (n, fromAz, el) {
    for (let i = 0; i < n; i++) {
      birds.push({ az: fromAz - i * 0.04 * Math.sign(fromAz || 1) + G.rand(-0.03, 0.03), el: el + G.rand(-0.04, 0.04), v: (fromAz > 0 ? -1 : 1) * G.rand(0.05, 0.075), ph: G.rand(0, 6), size: G.rand(0.8, 1.15), life: 0 });
    }
  };

  W.drawSky = function (ctx, t, dt) {
    const H = C.H, Wd = C.W;
    const hy = C.vy; // 地平線の画面位置
    const g = ctx.createLinearGradient(0, Math.min(hy - C.F * C.zoom * 0.9, 0), 0, hy);
    g.addColorStop(0, G.rgb(S.top));
    g.addColorStop(0.62, G.rgb(G.mixColor(S.top, S.hor, 0.55)));
    g.addColorStop(1, G.rgb(S.hor));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, Wd, Math.max(0, Math.min(H, hy + 2)));

    // 星
    if (S.star > 0.02) {
      ctx.fillStyle = '#fff';
      for (const s of stars) {
        const p = dirToScreen(s.az, s.el);
        if (p.x < -5 || p.x > Wd + 5 || p.y < -5 || p.y > hy) continue;
        const a = S.star * s.b * (0.65 + 0.35 * Math.sin(t * 2.3 + s.tw));
        ctx.globalAlpha = a;
        ctx.fillRect(p.x, p.y, s.s * 1.3, s.s * 1.3);
      }
      ctx.globalAlpha = 1;
    }

    // 太陽
    if (S.sunEl > -0.2) {
      const p = dirToScreen(S.sunAz, S.sunEl);
      const R = C.F * C.zoom * 0.028;
      G.glow(ctx, p.x, p.y, R * 14, S.sun, 0.35 + S.warm * 0.3);
      G.glow(ctx, p.x, p.y, R * 4, [255, 250, 235], 0.5);
      ctx.fillStyle = G.rgb(G.mixColor([255, 253, 240], S.sun, 0.5));
      ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 7); ctx.fill();
    }
    // 月
    if (S.moonEl > -0.05) {
      const p = dirToScreen(S.moonAz, S.moonEl);
      const R = C.F * C.zoom * 0.022;
      G.glow(ctx, p.x, p.y, R * 7, [200, 210, 255], 0.25);
      ctx.fillStyle = '#f4f1e4';
      ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(180,176,160,0.35)';
      ctx.beginPath(); ctx.arc(p.x - R * 0.3, p.y - R * 0.2, R * 0.25, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + R * 0.25, p.y + R * 0.3, R * 0.18, 0, 7); ctx.fill();
    }

    // 雲
    const cloudCol = G.mixColor(G.mixColor([255, 255, 255], [255, 170, 140], S.warm * 0.8), [64, 72, 104], G.clamp((1 - S.amb) * 1.2, 0, 1));
    for (const c of clouds) {
      c.az += c.speed * dt * 0.4;
      if (c.az > 1.25) c.az -= 2.5;
      tintCloud(c, cloudCol);
      const p = dirToScreen(c.az, c.el);
      const sz = C.F * C.zoom * 0.42 * c.size;
      const w = sz, h = sz * 200 / 420;
      if (p.x + w / 2 < 0 || p.x - w / 2 > Wd || p.y - h > hy) continue;
      ctx.globalAlpha = 0.92;
      ctx.drawImage(c.tint, p.x - w / 2, p.y - h * 0.8, w, h);
    }
    ctx.globalAlpha = 1;

    // 鳥
    const birdCol = G.rgb(G.mixColor([40, 40, 46], [20, 20, 30], 1 - S.amb));
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      b.az += b.v * dt; b.life += dt;
      b.el += Math.sin(b.life * 1.3 + b.ph) * 0.004 * dt;
      if (Math.abs(b.az) > 1.4) { birds.splice(i, 1); continue; }
      const p = dirToScreen(b.az, b.el);
      const s = C.F * C.zoom * 0.012 * b.size;
      const flap = Math.sin(b.life * 11 + b.ph);
      ctx.strokeStyle = birdCol; ctx.lineWidth = Math.max(1, s * 0.22); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - flap * s * 0.6);
      ctx.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.3 - flap * s * 0.2, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.3 - flap * s * 0.2, p.x + s, p.y - flap * s * 0.6);
      ctx.stroke();
    }
  };

  // ---------------- 街並み ----------------
  const town = [];
  const trees = [];
  const poles = [];
  W.initTown = function () {
    const r = G.rng(4321);
    const roofs = [[84, 92, 104], [70, 78, 90], [120, 74, 56], [92, 70, 62], [66, 92, 110], [128, 126, 120], [96, 104, 96], [60, 66, 74]];
    const walls = [[232, 224, 210], [214, 206, 192], [238, 236, 228], [200, 186, 164], [226, 214, 196], [190, 196, 200], [242, 230, 206], [222, 210, 196]];
    const occupied = (x, z, w, d) => {
      // 学校・川と重ならない
      if (z + d > 52 && z < 82 && x + w / 2 > -34 && x - w / 2 < 14) return true;
      if (z + d > 84 && z < 102) return true;
      return false;
    };
    for (let z = 9; z < 460; z += 4.5 + z * 0.09) {
      const span = 16 + z * 1.4;
      const stepX = 8 + z * 0.06;
      for (let x = -span; x < span; x += stepX * (0.85 + r() * 0.45)) {
        if (Math.abs(x) < 9 && z < 12) continue;
        const big = z > 120 && r() < 0.08;
        const w = big ? 14 + r() * 14 : 5.5 + r() * 3.5;
        const d = big ? 10 + r() * 8 : 6 + r() * 3;
        const h = big ? 9 + r() * 12 : (r() < 0.2 ? 3.4 : 5.8) + r() * 0.6;
        const xx = x + (r() - 0.5) * 2, zz = z + (r() - 0.5) * 2;
        if (occupied(xx, zz, w, d)) continue;
        town.push({
          x: xx, z: zz, w, d, h,
          roof: big ? [150, 150, 146] : roofs[(r() * roofs.length) | 0],
          wall: big ? [218, 216, 210] : walls[(r() * walls.length) | 0],
          flat: big || r() < 0.12, hip: r() < 0.45,
          win: Array.from({ length: big ? 12 : 2 }, () => r()),
          lit: r(), solar: !big && r() < 0.18,
        });
        if (r() < 0.5) trees.push({ x: xx + w * 0.6 + r() * 2, z: zz + d * 0.3, r: 1.5 + r() * 2.0, h: 2.8 + r() * 4, c: r() });
      }
    }
    // 小学校（白い校舎と校庭）
    town.push({ x: -10, z: 72, w: 44, d: 12, h: 13, roof: [170, 170, 166], wall: [238, 236, 228], flat: true, win: Array.from({ length: 12 }, () => 0.5), lit: 0.1, school: true });
    W.schoolyard = { x0: -32, x1: 12, z0: 54, z1: 70 };
    for (let i = 0; i < 9; i++) trees.push({ x: -33 + i * 5.5, z: 53, r: 2.2, h: 6, c: 0.2 + (i % 3) * 0.3, sakura: i % 2 === 0 });
    // 近所の家（左右）
    town.push({ x: -11.2, z: 1.0, w: 7.6, d: 9, h: 5.8, roof: [76, 86, 98], wall: [228, 220, 204], flat: false, hip: false, win: [0.2, 0.6], lit: 0.3, near: true });
    town.push({ x: 11.6, z: 0.6, w: 8.2, d: 8, h: 6.0, roof: [118, 76, 58], wall: [236, 234, 226], flat: false, hip: true, win: [0.4, 0.1], lit: 0.7, near: true, solar: true });
    trees.push({ x: -7.6, z: 6.5, r: 2.2, h: 7.5, c: 0.3 });
    trees.push({ x: 8.4, z: 9.5, r: 2.6, h: 8.4, c: 0.7 });
    town.sort((a, b) => b.z - a.z);
    trees.sort((a, b) => b.z - a.z);
    for (let i = 0; i < 7; i++) poles.push({ x: -48 + i * 16, z: 26 });
  };

  let trainX = -300;
  const SPLIT = 92;
  const cache = { far: null, near: null, key: '' };
  function makeLayer() {
    const c = document.createElement('canvas');
    return c;
  }
  function lightFns() {
    const amb = S.amb;
    const light = G.mixColor([255, 255, 255], S.sun, 0.55);
    const lf = c => [c[0] * light[0] / 255 * (0.25 + 0.75 * amb), c[1] * light[1] / 255 * (0.25 + 0.75 * amb), c[2] * light[2] / 255 * (0.3 + 0.7 * amb)];
    const haze = z => G.clamp(Math.pow(z / 520, 0.7), 0, 0.9);
    return { lf, haze, amb };
  }

  W.drawTown = function (ctx, t, dt) {
    const hy = C.vy;
    if (hy > C.H + 50) return;
    trainX += dt * 16;
    if (trainX > 420) trainX = -420 - Math.random() * 300;
    const dpr = G.DPR || 1;
    // 家に隠れて見えないときは描かない
    if (C.y < W.ROOF - 0.15 && G.sx(-W.HW, W.D) <= 0 && G.sx(W.HW, W.D) >= C.W) return;
    const key = [C.zoom.toFixed(2), C.x.toFixed(3), C.y.toFixed(3), C.vx | 0, C.vy | 0, C.W, C.H, (Math.round(S.p * 200) / 200).toFixed(3), dpr].join(',');
    if (!cache.far) { cache.far = makeLayer(); cache.near = makeLayer(); }
    const cw = Math.round(C.W * dpr), ch = Math.round(C.H * dpr);
    cache.stable = key === cache.last ? (cache.stable || 0) + 1 : 0;
    cache.last = key;
    const direct = cache.key !== key && cache.stable < 2;
    if (direct) {
      // カメラが動いている間は直接描く
      drawTownLayer(ctx, t, 'far');
      drawMoving(ctx, t);
      drawTownLayer(ctx, t, 'near');
      return;
    }
    if (cache.key !== key) {
      cache.key = key;
      for (const L of [cache.far, cache.near]) {
        if (L.width !== cw || L.height !== ch) { L.width = cw; L.height = ch; }
        const x = L.getContext('2d');
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, cw, ch);
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      drawTownLayer(cache.far.getContext('2d'), t, 'far');
      drawTownLayer(cache.near.getContext('2d'), t, 'near');
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cache.far, 0, 0);
    ctx.restore();
    drawMoving(ctx, t);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cache.near, 0, 0);
    ctx.restore();
  };

  // 動くもの：川のきらめきと電車
  function drawMoving(ctx, t) {
    const { lf, haze, amb } = lightFns();
    ctx.fillStyle = G.rgb(G.mixColor([255, 255, 255], S.sun, 0.5), 0.35 * amb);
    for (let i = 0; i < 14; i++) {
      const xx = -300 + i * 45 + Math.sin(t * 0.7 + i) * 6;
      const p = P(xx, 0, 88 + (i % 3) * 4);
      ctx.fillRect(p.x, p.y, p.s * 6, Math.max(1, p.s * 0.6));
    }
    const bz = 94, by = 4.5;
    for (let k = 0; k < 6; k++) {
      const x0 = trainX - k * 21;
      const p0 = P(x0 - 20, by + 4.2, bz - 1), p1 = P(x0, by + 1.4, bz - 1);
      if (p1.x < -20 || p0.x > C.W + 20) continue;
      ctx.fillStyle = G.rgb(G.mixColor(lf([226, 228, 222]), S.hor, haze(bz) * 0.8));
      ctx.fillRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
      ctx.fillStyle = G.rgb(G.mixColor(lf([60, 140, 90]), S.hor, haze(bz) * 0.8));
      ctx.fillRect(p0.x, p0.y + (p1.y - p0.y) * 0.55, p1.x - p0.x, (p1.y - p0.y) * 0.18);
      ctx.fillStyle = G.rgb(G.mixColor(lf([70, 84, 100]), S.hor, haze(bz) * 0.8));
      ctx.fillRect(p0.x + 1, p0.y + (p1.y - p0.y) * 0.2, p1.x - p0.x - 2, (p1.y - p0.y) * 0.25);
      if (S.lamp > 0.3) {
        ctx.fillStyle = `rgba(255,230,160,${S.lamp * 0.9})`;
        ctx.fillRect(p0.x + 1, p0.y + (p1.y - p0.y) * 0.2, p1.x - p0.x - 2, (p1.y - p0.y) * 0.25);
      }
    }
  }

  function drawTownLayer(ctx, t, which) {
    const hy = C.vy;
    const { lf, haze } = lightFns();
    if (which === 'far') {
      // 遠い山
      const mtCol = G.mixColor(lf([92, 112, 140]), S.hor, 0.55);
      const mtCol2 = G.mixColor(lf([70, 92, 112]), S.hor, 0.35);
      drawPeak(ctx, 9000, -2600, 1500, G.mixColor(lf([110, 130, 160]), S.hor, 0.62));
      drawRidge(ctx, 5200, 620, 0.9, mtCol, 17);
      drawRidge(ctx, 2600, 260, 1.4, mtCol2, 29);
      // 地面
      const gnd = ctx.createLinearGradient(0, hy, 0, C.H);
      gnd.addColorStop(0, G.rgb(G.mixColor(lf([120, 128, 118]), S.hor, 0.6)));
      gnd.addColorStop(0.15, G.rgb(lf([112, 118, 104])));
      gnd.addColorStop(1, G.rgb(lf([96, 102, 88])));
      ctx.fillStyle = gnd;
      ctx.fillRect(0, hy, C.W, C.H - hy);
      // 道路
      ctx.fillStyle = G.rgb(G.mixColor(lf([128, 128, 126]), S.hor, 0.15));
      for (const rz of [22, 44, 120, 160]) {
        const q = [P(-900, 0, rz), P(900, 0, rz), P(900, 0, rz + 3), P(-900, 0, rz + 3)];
        G.path(ctx, q); ctx.fill();
      }
      // 校庭
      {
        const y = W.schoolyard;
        const q = [P(y.x0, 0, y.z0), P(y.x1, 0, y.z0), P(y.x1, 0, y.z1), P(y.x0, 0, y.z1)];
        G.fillPts(ctx, q, G.rgb(G.mixColor(lf([196, 168, 128]), S.hor, haze(60))));
        ctx.strokeStyle = G.rgb(G.mixColor(lf([250, 250, 246]), S.hor, haze(60)), 0.8);
        ctx.lineWidth = 1;
        const c = P((y.x0 + y.x1) / 2, 0, (y.z0 + y.z1) / 2), e = P(y.x0 + 6, 0, (y.z0 + y.z1) / 2);
        G.ellipse(ctx, c.x, c.y, Math.abs(c.x - e.x), Math.abs(P(0, 0, y.z0 + 3).y - P(0, 0, y.z1 - 3).y) / 2); ctx.stroke();
      }
      // 川と橋
      const rz0 = 86, rz1 = 100;
      {
        const a = P(-600, 0, rz0), b = P(600, 0, rz0), c = P(600, 0, rz1), d = P(-600, 0, rz1);
        const rc = G.mixColor(G.mixColor(lf([110, 150, 180]), S.top, 0.3), S.hor, haze(92));
        G.fillPts(ctx, [a, b, c, d], G.rgb(rc));
        const bz = 94, by = 4.5;
        const q0 = P(-600, by, bz), q1 = P(600, by + 1.4, bz);
        ctx.fillStyle = G.rgb(G.mixColor(lf([170, 164, 156]), S.hor, haze(bz)));
        ctx.fillRect(q0.x, q0.y, q1.x - q0.x, Math.max(1.5, (q1.s) * 1.4));
        for (let i = -24; i <= 24; i++) {
          const p = P(i * 24, by, bz);
          ctx.fillRect(p.x - p.s * 1.2, p.y, p.s * 2.4, p.s * by);
        }
      }
    }
    const inLayer = z => which === 'far' ? z >= SPLIT : z < SPLIT;
    let ti = 0;
    for (const h of town) {
      while (ti < trees.length && trees[ti].z > h.z) { if (inLayer(trees[ti].z)) drawTree(ctx, trees[ti], lf, haze, t); ti++; }
      if (inLayer(h.z)) drawTownHouse(ctx, h, lf, haze);
    }
    while (ti < trees.length) { if (inLayer(trees[ti].z)) drawTree(ctx, trees[ti], lf, haze, t); ti++; }
    if (which === 'near') {
      // 電柱と電線
      ctx.strokeStyle = G.rgb(G.mixColor(lf([60, 58, 54]), S.hor, haze(30)), 0.8);
      ctx.lineWidth = 1;
      let prev = null;
      for (const p of poles) {
        const b = P(p.x, 0, p.z), top = P(p.x, 9, p.z);
        ctx.fillStyle = G.rgb(G.mixColor(lf([120, 116, 108]), S.hor, haze(30)));
        ctx.fillRect(b.x - b.s * 0.15, top.y, b.s * 0.3, b.y - top.y);
        ctx.fillRect(top.x - top.s * 0.8, top.y + top.s * 0.4, top.s * 1.6, top.s * 0.12);
        if (prev) {
          for (let k = -1; k <= 1; k++) {
            const a = P(prev.x + k * 0.7, 8.6, prev.z), c = P(p.x + k * 0.7, 8.6, p.z);
            ctx.beginPath(); ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo((a.x + c.x) / 2, (a.y + c.y) / 2 + a.s * 0.5, c.x, c.y);
            ctx.stroke();
          }
        }
        prev = p;
      }
    }
  }

  // 遠くの雪をかぶった山
  function drawPeak(ctx, z, x, h, col) {
    const b = P(x, 0, z), top = P(x, h, z);
    const w = (b.y - top.y) * 2.6;
    if (top.x + w < 0 || top.x - w > C.W) return;
    ctx.fillStyle = G.rgb(col);
    ctx.beginPath();
    ctx.moveTo(top.x - w, C.vy + 2);
    ctx.quadraticCurveTo(top.x - w * 0.3, top.y + (b.y - top.y) * 0.25, top.x - w * 0.06, top.y + 1);
    ctx.lineTo(top.x + w * 0.06, top.y + 1);
    ctx.quadraticCurveTo(top.x + w * 0.3, top.y + (b.y - top.y) * 0.25, top.x + w, C.vy + 2);
    ctx.fill();
    const snow = G.mixColor(G.mixColor([250, 252, 255], S.sun, 0.3), S.hor, 0.35);
    ctx.fillStyle = G.rgb(snow, 0.9 * (0.4 + 0.6 * S.amb));
    const sh = (b.y - top.y) * 0.3;
    ctx.beginPath();
    ctx.moveTo(top.x - w * 0.06, top.y + 1);
    ctx.lineTo(top.x + w * 0.06, top.y + 1);
    ctx.quadraticCurveTo(top.x + w * 0.16, top.y + sh * 0.6, top.x + w * 0.2, top.y + sh);
    ctx.lineTo(top.x + w * 0.12, top.y + sh * 0.85); ctx.lineTo(top.x + w * 0.06, top.y + sh * 1.05);
    ctx.lineTo(top.x, top.y + sh * 0.8); ctx.lineTo(top.x - w * 0.07, top.y + sh * 1.0);
    ctx.lineTo(top.x - w * 0.13, top.y + sh * 0.8);
    ctx.lineTo(top.x - w * 0.2, top.y + sh);
    ctx.quadraticCurveTo(top.x - w * 0.16, top.y + sh * 0.6, top.x - w * 0.06, top.y + 1);
    ctx.fill();
  }

  function drawRidge(ctx, z, hmax, freq, col, seed) {
    const r = G.rng(seed);
    const ph = [r() * 6, r() * 6, r() * 6];
    const p0 = P(0, 0, z);
    const k = p0.s;
    ctx.fillStyle = G.rgb(col);
    ctx.beginPath();
    ctx.moveTo(0, C.vy + 2);
    for (let sx = 0; sx <= C.W + 8; sx += 8) {
      const wx = C.x + (sx - C.vx) / k;
      const u = wx / 1400 * freq;
      let h = 0.5 + 0.28 * Math.sin(u * 2.1 + ph[0]) + 0.16 * Math.sin(u * 5.3 + ph[1]) + 0.06 * Math.sin(u * 13 + ph[2]);
      h = Math.max(0, h) * hmax;
      ctx.lineTo(sx, C.vy - (h - C.y) * k);
    }
    ctx.lineTo(C.W + 8, C.vy + 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawTree(ctx, tr, lf, haze, t) {
    const b = P(tr.x, 0, tr.z);
    const c = P(tr.x, tr.h, tr.z);
    if (c.x + tr.r * c.s < 0 || c.x - tr.r * c.s > C.W) return;
    const hz = haze(tr.z);
    const base = tr.sakura ? [226, 170, 184] : tr.c < 0.5 ? [64, 100, 56] : [84, 112, 60];
    ctx.fillStyle = G.rgb(G.mixColor(lf([90, 70, 52]), S.hor, hz));
    ctx.fillRect(b.x - c.s * 0.15, c.y, c.s * 0.3, b.y - c.y);
    const sway = Math.sin(t * 0.8 + tr.x) * c.s * 0.05;
    const rr = tr.r * c.s;
    ctx.fillStyle = G.rgb(G.mixColor(lf(G.shade(base, 0.75)), S.hor, hz));
    G.ellipse(ctx, c.x + sway, c.y, rr, rr * 0.9); ctx.fill();
    ctx.fillStyle = G.rgb(G.mixColor(lf(base), S.hor, hz));
    G.ellipse(ctx, c.x - rr * 0.2 + sway, c.y - rr * 0.25, rr * 0.75, rr * 0.65); ctx.fill();
    if (rr > 8) {
      ctx.fillStyle = G.rgb(G.mixColor(lf(G.shade(base, 1.25)), S.hor, hz));
      G.ellipse(ctx, c.x - rr * 0.35 + sway, c.y - rr * 0.45, rr * 0.4, rr * 0.3); ctx.fill();
    }
  }

  function drawTownHouse(ctx, h, lf, haze) {
    const x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, z0 = h.z, z1 = h.z + h.d;
    const fl = P(x0, h.h, z0), fr = P(x1, 0, z0);
    if (fr.x < -50 || fl.x > C.W + 50) return;
    if (fl.y > C.H + 5) return;
    const hz = h.near ? 0 : haze(z0);
    if (fr.x - fl.x < 5) {
      // 遠くの小さな家はひとかたまりで
      const top = P(x0, h.h + (h.flat ? 0 : 1.6), z0);
      ctx.fillStyle = G.rgb(G.mixColor(lf(h.wall), S.hor, hz));
      ctx.fillRect(fl.x, fl.y, fr.x - fl.x, fr.y - fl.y);
      ctx.fillStyle = G.rgb(G.mixColor(lf(h.roof), S.hor, hz));
      ctx.fillRect(fl.x - 0.5, top.y, fr.x - fl.x + 1, Math.max(1, fl.y - top.y + 0.6));
      if (S.lamp > 0.3 && h.lit < 0.6) {
        ctx.fillStyle = `rgba(255,214,140,${S.lamp})`;
        ctx.fillRect((fl.x + fr.x) / 2 - 0.6, (fl.y + fr.y) / 2, 1.2, 1.2);
      }
      return;
    }
    const wall = G.mixColor(lf(h.wall), S.hor, hz);
    const side = G.mixColor(lf(G.shade(h.wall, 0.78)), S.hor, hz);
    const roofTop = G.mixColor(lf(G.shade(h.roof, 1.15)), S.hor, hz);
    const roofFront = G.mixColor(lf(h.roof), S.hor, hz);
    // 壁
    G.box(ctx, x0, x1, 0, h.h, z0, z1, G.rgb(wall), G.rgb(roofTop), G.rgb(side));
    // 窓
    const winW = Math.min(1.4, h.w * 0.18);
    const nWin = h.win.length > 3 ? Math.floor(h.w / (h.school ? 2.4 : 3)) : 2;
    const floors = Math.max(1, Math.floor(h.h / 2.8));
    const lampOn = S.lamp;
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < nWin; i++) {
        const seed = h.win[(i + f * 3) % h.win.length];
        if (seed < 0.15 && !h.flat) continue;
        const wx = x0 + (i + 0.5) * h.w / nWin - winW / 2;
        const wy = f * 2.8 + 1.0;
        const r = G.rectZ(wx, wy, wx + winW, wy + 1.0, z0 - 0.01);
        if (r.w < 0.6) continue;
        const on = lampOn > 0.05 && ((seed * 7.3 + h.lit) % 1) < 0.62;
        if (on) ctx.fillStyle = G.rgb(G.mixColor([255, 214, 140], wall, 1 - lampOn), 1);
        else ctx.fillStyle = G.rgb(G.mixColor(G.mixColor([70, 84, 100], S.top, 0.4), S.hor, hz * 0.7));
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }
    // 屋根
    if (!h.flat) {
      const ridge = h.h + Math.min(h.w, h.d) * 0.32;
      const ov = 0.4;
      if (C.y > ridge) {
        // 上から見える屋根面
        const a = P(x0 - ov, h.h, z0 - ov), b = P(x1 + ov, h.h, z0 - ov), c = P(x1 + ov - (h.hip ? h.d * 0.4 : 0), ridge, h.z + h.d / 2), d = P(x0 - ov + (h.hip ? h.d * 0.4 : 0), ridge, h.z + h.d / 2);
        G.fillPts(ctx, [a, b, c, d], G.rgb(roofTop));
        // 瓦の筋
        if (a.s > 3) {
          ctx.strokeStyle = G.rgb(G.shade(roofTop, 0.82), 0.6);
          ctx.lineWidth = Math.max(0.5, a.s * 0.04);
          const n = Math.min(24, Math.floor(h.w / 0.6));
          ctx.beginPath();
          for (let i = 1; i < n; i++) {
            const u = i / n;
            ctx.moveTo(G.lerp(a.x, b.x, u), G.lerp(a.y, b.y, u));
            ctx.lineTo(G.lerp(d.x, c.x, u), G.lerp(d.y, c.y, u));
          }
          ctx.stroke();
        }
          if (h.solar) {
          const u0 = 0.15, u1 = 0.7;
          const sp = [0.1, 0.55].map(v => [G.lerp(a.x, b.x, u0) * (1 - v) + G.lerp(d.x, c.x, u0) * v, G.lerp(a.y, b.y, u0) * (1 - v) + G.lerp(d.y, c.y, u0) * v, G.lerp(a.x, b.x, u1) * (1 - v) + G.lerp(d.x, c.x, u1) * v, G.lerp(a.y, b.y, u1) * (1 - v) + G.lerp(d.y, c.y, u1) * v]);
          ctx.fillStyle = G.rgb(G.mixColor(lf([40, 56, 96]), S.hor, hz));
          ctx.beginPath(); ctx.moveTo(sp[0][0], sp[0][1]); ctx.lineTo(sp[0][2], sp[0][3]); ctx.lineTo(sp[1][2], sp[1][3]); ctx.lineTo(sp[1][0], sp[1][1]); ctx.fill();
        }
        ctx.strokeStyle = G.rgb(G.shade(roofFront, 0.6));
        ctx.lineWidth = Math.max(1, a.s * 0.1);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      } else {
        const a = P(x0 - ov, h.h, z0 - ov), b = P(x1 + ov, h.h, z0 - ov), c = P((x0 + x1) / 2, ridge, z0 - ov);
        G.fillPts(ctx, [a, b, c], G.rgb(roofFront));
      }
    } else {
      // 陸屋根の手すり
      const a = P(x0, h.h + 0.5, z0), b = P(x1, h.h, z0);
      ctx.fillStyle = G.rgb(G.shade(wall, 0.92));
      ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
  }

  // ---------------- 家の中 ----------------
  // 部屋のライト・夜の暗さ
  function roomDim(ctx, x0, x1, y0, y1, lampX, lampY) {
    const night = 1 - S.amb;
    if (night < 0.03) return;
    const r = G.rectZ(x0, y0, x1, y1, 0);
    ctx.fillStyle = `rgba(14,18,40,${night * 0.55})`;
    // 断面より奥全体
    ctx.fillRect(r.x, r.y, r.w, r.h);
    const p = P(lampX, lampY, 1.6);
    G.glow(ctx, p.x, p.y, p.s * 4.2, [255, 214, 150], 0.34 * S.lamp);
  }

  // 床（木）
  function woodFloor(ctx, x0, x1, y, z0, z1, base, plank) {
    if (C.y <= y + 0.01) return null;
    const q = G.quadY(x0, x1, y, z0, z1);
    const g = ctx.createLinearGradient(0, q[3].y, 0, q[0].y);
    g.addColorStop(0, G.rgb(G.shade(base, 0.8)));
    g.addColorStop(1, G.rgb(G.shade(base, 1.05)));
    G.fillPts(ctx, q, g);
    ctx.save();
    G.path(ctx, q); ctx.clip();
    const pw = plank || 0.14;
    ctx.lineWidth = 1;
    ctx.strokeStyle = G.rgb(G.shade(base, 0.68), 0.55);
    ctx.beginPath();
    for (let x = Math.ceil(x0 / pw) * pw; x < x1; x += pw) {
      const a = P(x, y, z0), b = P(x, y, z1);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    // 継ぎ目
    ctx.beginPath();
    let k = 0;
    for (let x = Math.ceil(x0 / pw) * pw; x < x1; x += pw) {
      k++;
      const zz = ((k * 0.618) % 1) * (z1 - z0) + z0;
      const a = P(x, y, zz), b = P(x + pw, y, zz);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    // 木目の色むら
    for (let i = 0; i < 10; i++) {
      const xx = G.lerp(x0, x1, ((i * 0.37) % 1));
      const a = P(xx, y, z0), b = P(xx + pw, y, z0), c = P(xx + pw, y, z1), d = P(xx, y, z1);
      G.fillPts(ctx, [a, b, c, d], i % 2 ? 'rgba(255,240,210,0.07)' : 'rgba(60,30,10,0.07)');
    }
    ctx.restore();
    return q;
  }

  // 天井
  function ceiling(ctx, x0, x1, y, z0, z1, col) {
    if (C.y >= y) return;
    const q = G.quadY(x0, x1, y, z0, z1);
    const g = ctx.createLinearGradient(0, q[0].y, 0, q[3].y);
    g.addColorStop(0, G.rgb(G.shade(col, 0.82)));
    g.addColorStop(1, G.rgb(col));
    G.fillPts(ctx, q, g);
  }

  // 外壁側（左右端）
  function sideWall(ctx, x, y0, y1, z0, z1, pat, tpm) {
    const q = G.quadX(x, y0, y1, z0, z1);
    T.fillPolyPat(ctx, q, pat, z1, tpm);
    const g = ctx.createLinearGradient(q[0].x, 0, q[3].x, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0.04)');
    G.fillPts(ctx, q, g);
  }

  // 窓（奥の壁）: 外の景色 + 枠 + カーテン
  function windowBack(ctx, x0, y0, x1, y1, z, level, opts) {
    opts = opts || {};
    const r = G.rectZ(x0, y0, x1, y1, z);
    // 外の景色
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    const top = G.mixColor(S.top, [255, 255, 255], 0.25);
    const hor = G.mixColor(S.hor, [255, 255, 255], 0.2);
    g.addColorStop(0, G.rgb(top)); g.addColorStop(1, G.rgb(hor));
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    const lf = G.mixColor([255, 255, 255], S.sun, 0.4);
    const amb = 0.25 + 0.75 * S.amb;
    const leaf = c => G.rgb([c[0] * lf[0] / 255 * amb, c[1] * lf[1] / 255 * amb, c[2] * lf[2] / 255 * amb]);
    const tt = G.now;
    if (level === 0) {
      // 生け垣と庭木
      ctx.fillStyle = leaf([70, 110, 60]);
      ctx.fillRect(r.x, r.y + r.h * 0.62, r.w, r.h * 0.4);
      for (let i = 0; i < 6; i++) {
        G.ellipse(ctx, r.x + r.w * (i / 5), r.y + r.h * 0.62, r.w * 0.14, r.h * 0.1); ctx.fill();
      }
      ctx.fillStyle = leaf([90, 132, 70]);
      G.ellipse(ctx, r.x + r.w * 0.78 + Math.sin(tt * 0.9) * 2, r.y + r.h * 0.25, r.w * 0.3, r.h * 0.32); ctx.fill();
    } else if (level === 1) {
      ctx.fillStyle = leaf([78, 120, 66]);
      G.ellipse(ctx, r.x + r.w * 0.2 + Math.sin(tt * 0.8) * 2, r.y + r.h * 0.8, r.w * 0.45, r.h * 0.45); ctx.fill();
      ctx.fillStyle = leaf([100, 140, 76]);
      G.ellipse(ctx, r.x + r.w * 0.1 + Math.sin(tt * 0.8) * 2, r.y + r.h * 0.7, r.w * 0.25, r.h * 0.22); ctx.fill();
      ctx.fillStyle = leaf([84, 92, 104]);
      ctx.beginPath(); ctx.moveTo(r.x + r.w * 0.55, r.y + r.h); ctx.lineTo(r.x + r.w * 0.8, r.y + r.h * 0.72); ctx.lineTo(r.x + r.w * 1.05, r.y + r.h); ctx.fill();
    } else {
      // 3階: 屋根並みと遠くの空
      ctx.fillStyle = leaf([110, 118, 128]);
      ctx.beginPath(); ctx.moveTo(r.x - 5, r.y + r.h);
      ctx.lineTo(r.x + r.w * 0.15, r.y + r.h * 0.82); ctx.lineTo(r.x + r.w * 0.38, r.y + r.h * 0.9);
      ctx.lineTo(r.x + r.w * 0.6, r.y + r.h * 0.78); ctx.lineTo(r.x + r.w * 0.85, r.y + r.h * 0.88); ctx.lineTo(r.x + r.w + 5, r.y + r.h * 0.84);
      ctx.lineTo(r.x + r.w + 5, r.y + r.h); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      G.ellipse(ctx, r.x + r.w * 0.3 + (tt * 2) % (r.w * 1.4) - r.w * 0.2, r.y + r.h * 0.3, r.w * 0.16, r.h * 0.06); ctx.fill();
    }
    if (S.lamp > 0.2) {
      ctx.fillStyle = `rgba(255,220,150,${S.lamp})`;
      for (let i = 0; i < 4; i++) ctx.fillRect(r.x + r.w * (0.15 + i * 0.22), r.y + r.h * (0.75 + (i % 2) * 0.08), r.w * 0.03, r.h * 0.04);
    }
    // ガラスの反射
    const gg = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    gg.addColorStop(0, 'rgba(255,255,255,0.18)');
    gg.addColorStop(0.4, 'rgba(255,255,255,0.0)');
    gg.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    gg.addColorStop(0.62, 'rgba(255,255,255,0)');
    ctx.fillStyle = gg; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.restore();
    // 窓枠
    const fw = Math.max(2, r.s * 0.05);
    ctx.strokeStyle = opts.frame || '#cfc8bb';
    ctx.lineWidth = fw;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.lineWidth = fw * 0.6;
    ctx.beginPath(); ctx.moveTo(r.x + r.w / 2, r.y); ctx.lineTo(r.x + r.w / 2, r.y + r.h); ctx.stroke();
    // 窓台の影
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(r.x - fw, r.y + r.h + fw * 0.5, r.w + fw * 2, fw * 0.8);
    // 窓からの光のにじみ
    if (S.amb > 0.4) G.glow(ctx, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.9, [255, 250, 235], 0.18 * S.amb);
    return r;
  }

  // カーテン（揺れる）
  function curtain(ctx, r, side, col, t, open) {
    const n = 5;
    const w = r.w * (open ? 0.22 : 0.5);
    const x0 = side < 0 ? r.x - r.w * 0.06 : r.x + r.w + r.w * 0.06 - w;
    const top = r.y - r.h * 0.08, bot = r.y + r.h * 1.06;
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const sw = Math.sin(t * 0.9 + i * 0.7 + side) * r.w * 0.012;
      const xa = x0 + w * u0, xb = x0 + w * u1;
      const g = ctx.createLinearGradient(xa, 0, xb, 0);
      g.addColorStop(0, G.rgb(G.shade(col, 0.78)));
      g.addColorStop(0.5, G.rgb(col));
      g.addColorStop(1, G.rgb(G.shade(col, 0.86)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(xa, top); ctx.lineTo(xb, top);
      ctx.lineTo(xb + sw, bot); ctx.lineTo(xa + sw, bot);
      ctx.fill();
    }
    // カーテンレール
    ctx.fillStyle = '#b8b0a2';
    ctx.fillRect(r.x - r.w * 0.1, top - r.s * 0.02, r.w * 1.2, r.s * 0.03);
  }

  // 床に落ちる窓の光（木漏れ日つき）
  function sunPatch(ctx, wx0, wy0, wx1, wy1, z, floorY, floorQuad, t, alphaMul) {
    if (!floorQuad || S.amb < 0.45) return;
    const dir = [0.18, -0.62, -1];
    const pts = [[wx0, wy0], [wx1, wy0], [wx1, wy1], [wx0, wy1]].map(([x, y]) => {
      const k = (floorY - y) / dir[1];
      return P(x + dir[0] * k, floorY, z + dir[2] * k);
    });
    ctx.save();
    G.path(ctx, floorQuad); ctx.clip();
    const a = (S.amb - 0.45) / 0.55 * (alphaMul || 1);
    const col = G.mixColor([255, 236, 190], S.sun, 0.6);
    G.path(ctx, pts);
    ctx.fillStyle = G.rgb(col, 0.32 * a);
    ctx.fill();
    ctx.clip();
    // 揺れる葉の影
    const cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2;
    const sz = Math.abs(pts[2].x - pts[0].x);
    ctx.fillStyle = `rgba(80,60,30,${0.12 * a})`;
    for (let i = 0; i < 7; i++) {
      const ox = Math.sin(t * 0.7 + i * 2.1) * sz * 0.08 + (i / 7 - 0.5) * sz * 0.9;
      const oy = Math.cos(t * 0.6 + i * 1.3) * sz * 0.03 + ((i * 0.37) % 1 - 0.5) * sz * 0.25;
      G.ellipse(ctx, cx + ox, cy + oy, sz * 0.09, sz * 0.04); ctx.fill();
    }
    ctx.restore();
  }

  function ceilingLamp(ctx, x, y, z, on) {
    const p = P(x, y, z);
    ctx.fillStyle = on > 0.3 ? '#fff6dc' : '#f2efe8';
    G.ellipse(ctx, p.x, p.y + p.s * 0.03, p.s * 0.28, p.s * 0.06); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    G.ellipse(ctx, p.x, p.y + p.s * 0.05, p.s * 0.28, p.s * 0.03); ctx.fill();
    if (on > 0.05) G.glow(ctx, p.x, p.y + p.s * 0.06, p.s * 0.9, [255, 236, 190], 0.6 * on);
  }

  function skirting(ctx, x0, x1, y, z, col) {
    const r = G.rectZ(x0, y, x1, y + 0.07, z);
    ctx.fillStyle = col || '#d9cfbf';
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }

  // ---- 1F 左: 玄関 ----
  function room1L(ctx, t) {
    const y = 0, x0 = -W.HW, x1 = -W.shaftOut, D = W.D;
    T.fillRectZ(ctx, T.plaster, x0, y, x1, y + W.CH, D, 90);
    ceiling(ctx, x0, x1, y + W.CH, 0, D, [238, 234, 226]);
    sideWall(ctx, x0, y, y + W.CH, 0, D, T.plaster, 90);
    // 玄関ドア（奥の壁）
    const dr = G.rectZ(-5.2, y - 0.15, -4.15, y + 2.05, D);
    ctx.fillStyle = '#7a5434'; ctx.fillRect(dr.x - dr.s * 0.06, dr.y - dr.s * 0.06, dr.w + dr.s * 0.12, dr.h + dr.s * 0.06);
    const dg = ctx.createLinearGradient(dr.x, 0, dr.x + dr.w, 0);
    dg.addColorStop(0, '#8e6440'); dg.addColorStop(1, '#6e4a2c');
    ctx.fillStyle = dg; ctx.fillRect(dr.x, dr.y, dr.w, dr.h);
    // 縦長のすりガラス
    const sg = G.rectZ(-4.95, y + 0.45, -4.75, y + 1.85, D);
    ctx.fillStyle = G.rgb(G.mixColor([236, 240, 236], S.hor, 0.3), 0.6 + 0.4 * S.amb);
    ctx.fillRect(sg.x, sg.y, sg.w, sg.h);
    if (S.amb > 0.4) G.glow(ctx, sg.x + sg.w / 2, sg.y + sg.h / 2, dr.h * 0.5, [255, 248, 230], 0.18);
    // 取っ手
    const hd = P(-4.35, y + 1.0, D);
    ctx.fillStyle = '#d8c9a0'; ctx.fillRect(hd.x - hd.s * 0.02, hd.y - hd.s * 0.15, hd.s * 0.04, hd.s * 0.3);
    // 土間（タイル）
    const fq = woodFloor(ctx, -4.0, x1, y, 0, D, [196, 150, 104]);
    if (C.y > y - 0.15) {
      const dq = G.quadY(x0, -4.0, y - 0.15, 0, D);
      G.fillPts(ctx, dq, '#8e8b84');
      ctx.strokeStyle = 'rgba(60,58,54,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = x0; x < -4.0; x += 0.3) { const a = P(x, y - 0.15, 0), b = P(x, y - 0.15, D); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      for (let z = 0; z < D; z += 0.3) { const a = P(x0, y - 0.15, z), b = P(-4.0, y - 0.15, z); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      ctx.stroke();
      // 上がり框（段差の側面）
      if (C.x > -4.0) {
        G.fillPts(ctx, G.quadX(-4.0, y - 0.15, y, 0, D), '#6b4b30');
      }
      // 靴
      shoe(ctx, -4.9, y - 0.15, 1.6, [236, 120, 150], 0.22);
      shoe(ctx, -4.7, y - 0.15, 1.6, [236, 120, 150], 0.22);
      shoe(ctx, -5.6, y - 0.15, 1.3, [60, 70, 90], 0.3);
      shoe(ctx, -5.3, y - 0.15, 1.3, [60, 70, 90], 0.3);
    }
    skirting(ctx, -4.0, x1, y, D);
    // 下駄箱
    G.box(ctx, -3.3, -1.5, y, y + 0.95, D - 0.42, D, '#cdb08a', '#d9bf98', '#b8996f');
    const gb = G.rectZ(-3.3, y, -1.5, y + 0.95, D - 0.42);
    ctx.strokeStyle = 'rgba(90,60,30,0.4)'; ctx.lineWidth = 1;
    ctx.strokeRect(gb.x + 2, gb.y + 3, gb.w / 2 - 3, gb.h - 6); ctx.strokeRect(gb.x + gb.w / 2 + 1, gb.y + 3, gb.w / 2 - 3, gb.h - 6);
    // 上の小さな鉢植え
    potPlant(ctx, -2.0, y + 0.95, D - 0.2, 0.35, t);
    // 黄色い帽子とかばん（壁のフック）
    const hk = P(-2.9, y + 1.62, D - 0.02);
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(hk.x - hk.s * 0.02, hk.y - hk.s * 0.04, hk.s * 0.04, hk.s * 0.06);
    ctx.fillStyle = '#f2c230';
    G.ellipse(ctx, hk.x, hk.y + hk.s * 0.08, hk.s * 0.17, hk.s * 0.1); ctx.fill();
    ctx.fillStyle = '#e0ac18';
    G.ellipse(ctx, hk.x, hk.y + hk.s * 0.15, hk.s * 0.24, hk.s * 0.045); ctx.fill();
    const bg = P(-2.35, y + 1.5, D - 0.05);
    ctx.fillStyle = '#4a7cc0'; G.rrect(ctx, bg.x - bg.s * 0.15, bg.y, bg.s * 0.3, bg.s * 0.34, bg.s * 0.06); ctx.fill();
    ctx.fillStyle = '#3a66a4'; G.rrect(ctx, bg.x - bg.s * 0.15, bg.y, bg.s * 0.3, bg.s * 0.12, bg.s * 0.05); ctx.fill();
    // 傘立て
    G.box(ctx, -5.85, -5.55, y - 0.15, y + 0.45, 2.6, 2.9, '#8a8c90', '#9fa1a5', '#74767a');
    const ub = P(-5.7, y + 0.45, 2.75);
    ctx.strokeStyle = '#f0c428'; ctx.lineWidth = ub.s * 0.06; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ub.x, ub.y); ctx.lineTo(ub.x + ub.s * 0.05, ub.y - ub.s * 0.35); ctx.stroke();
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = ub.s * 0.03;
    ctx.beginPath(); ctx.arc(ub.x + ub.s * 0.1, ub.y - ub.s * 0.35, ub.s * 0.05, Math.PI, 0); ctx.stroke();
    ceilingLamp(ctx, -3.6, y + W.CH, 1.6, S.lamp);
    sunPatch(ctx, -4.95, y + 1.85, -4.75, y + 0.45, D, y, fq, t, 0.5);
    roomDim(ctx, x0, x1, y, y + W.CH, -3.6, y + 2.3);
  }

  function shoe(ctx, x, y, z, col, len) {
    const p = P(x, y, z);
    const w = len * p.s * 0.45, h = len * p.s * 0.28;
    G.softShadow(ctx, p.x, p.y, w * 0.9, h * 0.3, 0.35);
    ctx.fillStyle = G.rgb(col);
    G.rrect(ctx, p.x - w / 2, p.y - h, w, h, h * 0.45); ctx.fill();
    ctx.fillStyle = '#f4f2ee';
    ctx.fillRect(p.x - w / 2, p.y - h * 0.22, w, h * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    G.ellipse(ctx, p.x - w * 0.1, p.y - h * 0.75, w * 0.25, h * 0.15); ctx.fill();
  }

  function potPlant(ctx, x, y, z, size, t, kind) {
    const p = P(x, y, z);
    const s = p.s * size;
    G.softShadow(ctx, p.x, p.y, s * 0.4, s * 0.08, 0.3);
    // 鉢
    const pg = ctx.createLinearGradient(p.x - s * 0.25, 0, p.x + s * 0.25, 0);
    pg.addColorStop(0, '#b86a44'); pg.addColorStop(0.4, '#d88a5e'); pg.addColorStop(1, '#94502e');
    ctx.fillStyle = kind === 'white' ? '#eceae4' : pg;
    ctx.beginPath();
    ctx.moveTo(p.x - s * 0.26, p.y - s * 0.4); ctx.lineTo(p.x + s * 0.26, p.y - s * 0.4);
    ctx.lineTo(p.x + s * 0.19, p.y); ctx.lineTo(p.x - s * 0.19, p.y); ctx.fill();
    // 葉
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.4 + Math.sin(t * 1.2 + i) * 0.04;
      const L = s * (0.5 + ((i * 0.37) % 1) * 0.35);
      const bx = p.x, by = p.y - s * 0.4;
      const ex = bx + Math.cos(a) * L, ey = by + Math.sin(a) * L;
      ctx.fillStyle = i % 2 ? '#4f8a40' : '#3e7434';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + Math.cos(a + 0.5) * L * 0.6, by + Math.sin(a + 0.5) * L * 0.6, ex, ey);
      ctx.quadraticCurveTo(bx + Math.cos(a - 0.5) * L * 0.6, by + Math.sin(a - 0.5) * L * 0.6, bx, by);
      ctx.fill();
    }
  }

  // ---- 1F 右: リビング ----
  function room1R(ctx, t) {
    const y = 0, x0 = W.shaftOut, x1 = W.HW, D = W.D;
    T.fillRectZ(ctx, T.wallpaper, x0, y, x1, y + W.CH, D, 90);
    ceiling(ctx, x0, x1, y + W.CH, 0, D, [240, 236, 228]);
    sideWall(ctx, x1, y, y + W.CH, 0, D, T.wallpaper, 90);
    const fq = woodFloor(ctx, x0, x1, y, 0, D, [184, 132, 86]);
    skirting(ctx, x0, x1, y, D);
    // 大きな窓
    const wr = windowBack(ctx, 2.4, y + 0.35, 5.0, y + 2.15, D, 0);
    // レースカーテン
    ctx.fillStyle = 'rgba(250,250,246,0.45)';
    const lw = wr.w * 0.36;
    for (let i = 0; i < 8; i++) {
      const sw = Math.sin(t * 0.8 + i * 0.6) * wr.s * 0.012;
      ctx.fillRect(wr.x + wr.w - lw + i * lw / 8 + sw, wr.y, lw / 16, wr.h);
    }
    curtain(ctx, wr, -1, [150, 170, 132], t, true);
    curtain(ctx, wr, 1, [150, 170, 132], t, true);
    sunPatch(ctx, 2.4, y + 2.15, 5.0, y + 0.35, D, y, fq, t);
    // ラグ
    if (C.y > y) {
      const rq = G.quadY(2.3, 5.4, y + 0.005, 0.8, 3.0);
      G.fillPts(ctx, rq, '#c9b49a');
      const rq2 = G.quadY(2.45, 5.25, y + 0.006, 0.9, 2.9);
      ctx.strokeStyle = 'rgba(140,100,70,0.5)'; ctx.lineWidth = 2; G.path(ctx, rq2); ctx.stroke();
    }
    // ソファ（奥の窓の下）
    sofa(ctx, 2.6, 4.8, y, 2.85, 3.65);
    // 水槽（金魚）
    G.box(ctx, 1.35, 2.25, y, y + 0.62, 3.2, 3.7, '#8a6a4c', '#9a7a5a', '#6e5238');
    fishTank(ctx, 1.42, 2.18, y + 0.62, 3.35, t);
    // 観葉植物
    potPlant(ctx, 5.9, y, 3.1, 1.25, t);
    // ローテーブルとみかん・湯のみ
    G.box(ctx, 3.0, 4.4, y + 0.3, y + 0.36, 1.35, 2.05, '#a2764c', '#b98b5e', '#8a6440');
    G.box(ctx, 3.08, 3.18, y, y + 0.3, 1.4, 1.5, '#8a6440', null, '#7a5636');
    G.box(ctx, 4.22, 4.32, y, y + 0.3, 1.4, 1.5, '#8a6440', null, '#7a5636');
    const bw = P(3.5, y + 0.36, 1.7);
    ctx.fillStyle = '#efe8dc'; G.ellipse(ctx, bw.x, bw.y - bw.s * 0.03, bw.s * 0.2, bw.s * 0.06); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const mx = bw.x + (i - 1.5) * bw.s * 0.08, my = bw.y - bw.s * (0.07 + (i % 2) * 0.05);
      const mg = ctx.createRadialGradient(mx - bw.s * 0.02, my - bw.s * 0.02, 1, mx, my, bw.s * 0.06);
      mg.addColorStop(0, '#ffb04a'); mg.addColorStop(1, '#e07a12');
      ctx.fillStyle = mg; G.ellipse(ctx, mx, my, bw.s * 0.06, bw.s * 0.055); ctx.fill();
    }
    const cup = P(4.0, y + 0.36, 1.65);
    ctx.fillStyle = '#5a7a6a'; G.rrect(ctx, cup.x - cup.s * 0.04, cup.y - cup.s * 0.1, cup.s * 0.08, cup.s * 0.1, cup.s * 0.02); ctx.fill();
    steam(ctx, cup.x, cup.y - cup.s * 0.11, cup.s * 0.25, t, 0.5);
    ceilingLamp(ctx, 3.8, y + W.CH, 1.6, S.lamp);
    roomDim(ctx, x0, x1, y, y + W.CH, 3.8, y + 2.3);
  }

  function sofa(ctx, x0, x1, y, z0, z1) {
    const col = [168, 150, 128];
    G.box(ctx, x0, x1, y + 0.1, y + 0.82, z1 - 0.25, z1, G.rgb(G.shade(col, 0.95)), G.rgb(G.shade(col, 1.08)), G.rgb(G.shade(col, 0.8)));
    G.box(ctx, x0, x1, y + 0.1, y + 0.42, z0, z1 - 0.25, G.rgb(col), G.rgb(G.shade(col, 1.12)), G.rgb(G.shade(col, 0.82)));
    // クッション
    const n = 3;
    for (let i = 0; i < n; i++) {
      const a = G.lerp(x0 + 0.05, x1 - 0.05, i / n), b = G.lerp(x0 + 0.05, x1 - 0.05, (i + 1) / n);
      const r = G.rectZ(a + 0.02, y + 0.42, b - 0.02, y + 0.78, z1 - 0.3);
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      g.addColorStop(0, G.rgb(G.shade(col, 1.1))); g.addColorStop(1, G.rgb(G.shade(col, 0.92)));
      ctx.fillStyle = g; G.rrect(ctx, r.x, r.y, r.w, r.h, r.s * 0.08); ctx.fill();
    }
    // ひじ掛け
    G.box(ctx, x0 - 0.18, x0, y + 0.1, y + 0.62, z0, z1, G.rgb(G.shade(col, 0.9)), G.rgb(G.shade(col, 1.08)), G.rgb(G.shade(col, 0.78)));
    G.box(ctx, x1, x1 + 0.18, y + 0.1, y + 0.62, z0, z1, G.rgb(G.shade(col, 0.9)), G.rgb(G.shade(col, 1.08)), G.rgb(G.shade(col, 0.78)));
    // 脚
    const l = G.rectZ(x0 - 0.12, y, x0 - 0.06, y + 0.1, z0 + 0.05); ctx.fillStyle = '#5a4030'; ctx.fillRect(l.x, l.y, l.w, l.h);
    const l2 = G.rectZ(x1 + 0.06, y, x1 + 0.12, y + 0.1, z0 + 0.05); ctx.fillRect(l2.x, l2.y, l2.w, l2.h);
    // 黄色いクッション
    const c = P(x1 - 0.35, y + 0.42, z1 - 0.35);
    ctx.fillStyle = '#e8b840'; G.rrect(ctx, c.x - c.s * 0.17, c.y - c.s * 0.32, c.s * 0.34, c.s * 0.32, c.s * 0.08); ctx.fill();
  }

  // 金魚の水槽
  const fishes = [{ x: 0.3, y: 0.5, v: 0.12, ph: 0 }, { x: 0.7, y: 0.35, v: -0.09, ph: 2 }];
  function fishTank(ctx, x0, x1, y, z, t) {
    const r = G.rectZ(x0, y, x1, y + 0.48, z);
    ctx.fillStyle = 'rgba(170,210,215,0.55)'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(120,170,180,0.35)'; ctx.fillRect(r.x, r.y + r.h * 0.12, r.w, r.h * 0.88);
    ctx.fillStyle = '#c8b48c'; ctx.fillRect(r.x, r.y + r.h * 0.86, r.w, r.h * 0.14);
    // 水草
    ctx.strokeStyle = '#4a8a46'; ctx.lineWidth = Math.max(1, r.s * 0.015);
    for (let i = 0; i < 4; i++) {
      const bx = r.x + r.w * (0.12 + i * 0.25);
      ctx.beginPath(); ctx.moveTo(bx, r.y + r.h * 0.9);
      ctx.quadraticCurveTo(bx + Math.sin(t * 1.3 + i) * r.w * 0.05, r.y + r.h * 0.55, bx + Math.sin(t * 1.1 + i) * r.w * 0.07, r.y + r.h * 0.3);
      ctx.stroke();
    }
    for (const f of fishes) {
      f.x += f.v * G.dt; if (f.x > 0.85 || f.x < 0.15) f.v = -f.v;
      const fx = r.x + r.w * f.x, fy = r.y + r.h * (f.y + Math.sin(t * 0.9 + f.ph) * 0.06);
      const sz = r.s * 0.05, dir = Math.sign(f.v);
      ctx.fillStyle = '#f06a26';
      G.ellipse(ctx, fx, fy, sz, sz * 0.55); ctx.fill();
      ctx.beginPath(); ctx.moveTo(fx - dir * sz * 0.8, fy);
      ctx.lineTo(fx - dir * sz * 1.7, fy - sz * 0.6 + Math.sin(t * 8) * sz * 0.15); ctx.lineTo(fx - dir * sz * 1.7, fy + sz * 0.6); ctx.fill();
    }
    // 泡
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 4; i++) {
      const u = ((t * 0.35 + i * 0.27) % 1);
      ctx.beginPath(); ctx.arc(r.x + r.w * 0.82 + Math.sin(u * 9) * 2, r.y + r.h * (0.85 - u * 0.75), Math.max(1, r.s * 0.008), 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5; ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(r.x + r.w * 0.05, r.y, r.w * 0.08, r.h);
  }

  function steam(ctx, x, y, h, t, a) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.4 + i / 3) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${a * Math.sin(u * Math.PI) * 0.6})`;
      ctx.lineWidth = Math.max(1, h * 0.08);
      ctx.beginPath();
      const yy = y - u * h;
      ctx.moveTo(x + Math.sin(t * 2 + i) * h * 0.05, yy);
      ctx.quadraticCurveTo(x + Math.sin(t * 1.7 + i * 2) * h * 0.15, yy - h * 0.25, x + Math.sin(t * 1.3 + i) * h * 0.1, yy - h * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- 2F 左: 台所 ----
  function room2L(ctx, t) {
    const y = W.FH, x0 = -W.HW, x1 = -W.shaftOut, D = W.D;
    T.fillRectZ(ctx, T.wallpaper, x0, y, x1, y + W.CH, D, 90);
    T.fillRectZ(ctx, T.tile, -5.9, y + 0.85, -2.4, y + 1.55, D - 0.01, 64 / 0.3);
    ceiling(ctx, x0, x1, y + W.CH, 0, D, [240, 236, 228]);
    sideWall(ctx, x0, y, y + W.CH, 0, D, T.wallpaper, 90);
    const fq = woodFloor(ctx, x0, x1, y, 0, D, [200, 160, 116], 0.1);
    skirting(ctx, x0, x1, y, D);
    // 小窓
    const wr = windowBack(ctx, -4.6, y + 1.2, -3.5, y + 1.95, D - 0.01, 1);
    sunPatch(ctx, -4.6, y + 1.95, -3.5, y + 1.2, D, y, fq, t, 0.6);
    // 吊り戸棚
    G.box(ctx, -5.9, -4.75, y + 1.7, y + 2.4, D - 0.35, D, '#f1ede6', null, '#d8d2c8', '#ddd8ce');
    G.box(ctx, -3.35, -2.4, y + 1.7, y + 2.4, D - 0.35, D, '#f1ede6', null, '#d8d2c8', '#ddd8ce');
    // カウンター
    G.box(ctx, -5.9, -2.4, y, y + 0.85, D - 0.65, D, '#e9e4dc', '#c9c3b8', '#d2ccc2');
    const cr = G.rectZ(-5.9, y, -2.4, y + 0.85, D - 0.65);
    ctx.strokeStyle = 'rgba(120,110,100,0.35)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(cr.x + cr.w * i / 4, cr.y + cr.h * 0.12); ctx.lineTo(cr.x + cr.w * i / 4, cr.y + cr.h); ctx.stroke(); }
    ctx.fillStyle = '#b9b2a6'; ctx.fillRect(cr.x, cr.y, cr.w, cr.h * 0.06);
    // 取っ手
    ctx.fillStyle = '#a8a39a';
    for (let i = 0; i < 4; i++) ctx.fillRect(cr.x + cr.w * (i / 4 + 0.08), cr.y + cr.h * 0.2, cr.w * 0.08, cr.h * 0.03);
    // 鍋と湯気
    const pot = P(-3.0, y + 0.85, D - 0.35);
    ctx.fillStyle = '#d24c3a'; G.rrect(ctx, pot.x - pot.s * 0.16, pot.y - pot.s * 0.16, pot.s * 0.32, pot.s * 0.16, pot.s * 0.04); ctx.fill();
    ctx.fillStyle = '#b23a2a'; ctx.fillRect(pot.x - pot.s * 0.18, pot.y - pot.s * 0.17, pot.s * 0.36, pot.s * 0.03);
    ctx.fillStyle = '#333'; ctx.fillRect(pot.x - pot.s * 0.02, pot.y - pot.s * 0.21, pot.s * 0.04, pot.s * 0.04);
    steam(ctx, pot.x, pot.y - pot.s * 0.2, pot.s * 0.6, t, 0.7);
    // 冷蔵庫
    G.box(ctx, -6.75, -5.95, y, y + 1.85, D - 0.72, D, '#eef0ee', '#f8f8f6', '#d4d8d6');
    const fr = G.rectZ(-6.75, y, -5.95, y + 1.85, D - 0.72);
    ctx.strokeStyle = 'rgba(100,110,110,0.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(fr.x, fr.y + fr.h * 0.38); ctx.lineTo(fr.x + fr.w, fr.y + fr.h * 0.38); ctx.stroke();
    ctx.fillStyle = '#b8bcbc'; ctx.fillRect(fr.x + fr.w * 0.85, fr.y + fr.h * 0.1, fr.w * 0.04, fr.h * 0.22);
    ctx.fillRect(fr.x + fr.w * 0.85, fr.y + fr.h * 0.45, fr.w * 0.04, fr.h * 0.25);
    // 冷蔵庫に貼った子どもの絵
    kidDrawing(ctx, fr.x + fr.w * 0.18, fr.y + fr.h * 0.48, fr.w * 0.55, fr.w * 0.42, 1);
    ctx.fillStyle = '#e84a4a'; ctx.beginPath(); ctx.arc(fr.x + fr.w * 0.45, fr.y + fr.h * 0.49, fr.w * 0.03, 0, 7); ctx.fill();
    // ダイニングテーブルといす
    chair(ctx, -4.2, y, 2.6, t);
    chair(ctx, -3.2, y, 2.6, t);
    G.box(ctx, -4.8, -2.7, y + 0.68, y + 0.74, 1.2, 2.3, '#b08458', '#c49868', '#94693f');
    for (const lx of [-4.7, -2.82]) for (const lz of [1.25, 2.2]) G.box(ctx, lx, lx + 0.07, y, y + 0.68, lz, lz + 0.07, '#8a6440', null, '#7a5636');
    // りんごのかご
    const fb = P(-3.8, y + 0.74, 1.7);
    ctx.fillStyle = '#c8a070'; G.ellipse(ctx, fb.x, fb.y - fb.s * 0.04, fb.s * 0.18, fb.s * 0.06); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const ax = fb.x + (i - 1) * fb.s * 0.1, ay = fb.y - fb.s * (0.1 + (i === 1 ? 0.04 : 0));
      const ag = ctx.createRadialGradient(ax - fb.s * 0.02, ay - fb.s * 0.02, 1, ax, ay, fb.s * 0.065);
      ag.addColorStop(0, '#f26a5a'); ag.addColorStop(1, '#b8221c');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(ax, ay, fb.s * 0.065, 0, 7); ctx.fill();
    }
    // 吊りランプ（ゆらゆら）
    const sw = Math.sin(t * 0.9) * 0.025;
    const top = P(-3.75, y + W.CH, 1.75), lamp = P(-3.75 + sw, y + 1.7, 1.75);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(lamp.x, lamp.y); ctx.stroke();
    ctx.fillStyle = '#e8d6b0';
    ctx.beginPath(); ctx.moveTo(lamp.x - lamp.s * 0.05, lamp.y); ctx.lineTo(lamp.x + lamp.s * 0.05, lamp.y);
    ctx.lineTo(lamp.x + lamp.s * 0.2, lamp.y + lamp.s * 0.18); ctx.lineTo(lamp.x - lamp.s * 0.2, lamp.y + lamp.s * 0.18); ctx.fill();
    G.glow(ctx, lamp.x, lamp.y + lamp.s * 0.22, lamp.s * 0.6, [255, 220, 160], 0.35 + 0.4 * S.lamp);
    roomDim(ctx, x0, x1, y, y + W.CH, -3.75, y + 1.7);
  }

  function chair(ctx, x, y, z) {
    G.box(ctx, x - 0.22, x + 0.22, y + 0.42, y + 0.46, z - 0.2, z + 0.2, '#a07448', '#b88a5a', '#8a6440');
    G.box(ctx, x - 0.22, x + 0.22, y + 0.46, y + 0.95, z + 0.16, z + 0.2, '#a07448', '#b88a5a', '#8a6440');
    for (const lx of [-0.2, 0.15]) G.box(ctx, x + lx, x + lx + 0.05, y, y + 0.42, z - 0.18, z - 0.13, '#8a6440', null, '#7a5636');
  }

  // 子どもの絵（太陽と花と家族）
  function kidDrawing(ctx, x, y, w, h, variant) {
    ctx.fillStyle = '#fbfaf4'; ctx.fillRect(x, y, w, h);
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, w * 0.035);
    // 太陽
    ctx.strokeStyle = '#f09a20'; ctx.fillStyle = '#f7c030';
    ctx.beginPath(); ctx.arc(x + w * 0.2, y + h * 0.25, w * 0.09, 0, 7); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(x + w * 0.2 + Math.cos(a) * w * 0.12, y + h * 0.25 + Math.sin(a) * w * 0.12);
      ctx.lineTo(x + w * 0.2 + Math.cos(a) * w * 0.17, y + h * 0.25 + Math.sin(a) * w * 0.17); ctx.stroke();
    }
    // 草
    ctx.strokeStyle = '#5cae4a';
    ctx.beginPath(); ctx.moveTo(x + w * 0.05, y + h * 0.88); ctx.lineTo(x + w * 0.95, y + h * 0.86); ctx.stroke();
    // 人（棒人間は避け、丸い顔と三角の服）
    const people = variant === 1 ? [[0.55, '#e0507a'], [0.78, '#4a78c8']] : [[0.45, '#4a78c8'], [0.65, '#e0507a'], [0.83, '#9a62c8']];
    for (const [px, col] of people) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x + w * px, y + h * 0.48); ctx.lineTo(x + w * (px + 0.08), y + h * 0.82); ctx.lineTo(x + w * (px - 0.08), y + h * 0.82); ctx.fill();
      ctx.fillStyle = '#f4c8a0';
      ctx.beginPath(); ctx.arc(x + w * px, y + h * 0.42, w * 0.055, 0, 7); ctx.fill();
    }
    // 花
    ctx.fillStyle = '#ee4a6a';
    ctx.beginPath(); ctx.arc(x + w * 0.25, y + h * 0.75, w * 0.04, 0, 7); ctx.fill();
  }

  // ---- 2F 右: 子ども部屋 ----
  function room2R(ctx, t) {
    const y = W.FH, x0 = W.shaftOut, x1 = W.HW, D = W.D;
    T.fillRectZ(ctx, T.kidpaper, x0, y, x1, y + W.CH, D, 110);
    ceiling(ctx, x0, x1, y + W.CH, 0, D, [242, 238, 230]);
    sideWall(ctx, x1, y, y + W.CH, 0, D, T.kidpaper, 110);
    const fq = woodFloor(ctx, x0, x1, y, 0, D, [214, 176, 132], 0.12);
    skirting(ctx, x0, x1, y, D, '#e6d8c0');
    const wr = windowBack(ctx, 4.0, y + 0.95, 5.5, y + 2.1, D, 1);
    curtain(ctx, wr, -1, [246, 176, 186], t, true);
    curtain(ctx, wr, 1, [246, 176, 186], t, true);
    sunPatch(ctx, 4.0, y + 2.1, 5.5, y + 0.95, D, y, fq, t);
    // 子どもの絵を壁に
    const kd = G.rectZ(1.7, y + 1.35, 2.5, y + 1.95, D - 0.01);
    kidDrawing(ctx, kd.x, kd.y, kd.w, kd.h, 2);
    ctx.fillStyle = '#4ab0e0'; ctx.fillRect(kd.x + kd.w * 0.45, kd.y - kd.s * 0.015, kd.w * 0.1, kd.s * 0.03);
    // ラグ（丸）
    if (C.y > y) {
      const c = P(3.0, y + 0.004, 1.6);
      const c2 = P(3.0, y + 0.004, 1.6 + 0.9);
      ctx.fillStyle = '#b8d8c8';
      G.ellipse(ctx, c.x, (c.y + c2.y) / 2, c.s * 1.0, Math.abs(c.y - c2.y) / 2 + 1); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      G.ellipse(ctx, c.x, (c.y + c2.y) / 2, c.s * 0.8, Math.abs(c.y - c2.y) / 2 * 0.8 + 1); ctx.stroke();
    }
    // おもちゃの棚
    G.box(ctx, 1.4, 2.8, y, y + 0.9, D - 0.38, D, '#f4efe6', '#fbf8f2', '#dcd6cc');
    const sh = G.rectZ(1.4, y, 2.8, y + 0.9, D - 0.38);
    ctx.fillStyle = '#e4ddd0';
    ctx.fillRect(sh.x + sh.w * 0.04, sh.y + sh.h * 0.48, sh.w * 0.92, sh.h * 0.04);
    // 絵本
    const bc = ['#e25a4a', '#4a8ad0', '#f0b830', '#5ab070', '#b46ad0', '#f08ab0'];
    for (let i = 0; i < 6; i++) {
      const bw = sh.w * 0.06;
      ctx.fillStyle = bc[i];
      ctx.fillRect(sh.x + sh.w * 0.06 + i * bw * 1.05, sh.y + sh.h * (0.12 + (i % 3) * 0.03), bw, sh.h * (0.36 - (i % 3) * 0.03));
    }
    // 積み木
    const blk = [['#e2483a', 0.55, 0.78], ['#3a7ad0', 0.66, 0.78], ['#f2c030', 0.6, 0.62], ['#4ab060', 0.78, 0.78]];
    for (const [c, bx, by] of blk) { ctx.fillStyle = c; ctx.fillRect(sh.x + sh.w * bx, sh.y + sh.h * by, sh.w * 0.1, sh.h * 0.16); }
    // くまのぬいぐるみ（棚の上）
    teddy(ctx, P(2.4, y + 0.9, D - 0.2), 0.32, t);
    // ベッド
    const bx0 = 3.7, bx1 = 6.4;
    G.box(ctx, bx0, bx1, y, y + 0.95, D - 0.08, D, '#c8ae88', '#d8c09a', '#b0946c');
    G.box(ctx, bx0, bx1, y, y + 0.32, 1.9, D, '#d8c4a6', '#e4d2b6', '#bfa888');
    G.box(ctx, bx0, bx1, y + 0.32, y + 0.52, 1.95, D - 0.05, '#f8f2ea', '#fffaf4', '#e4dcd0');
    // 掛け布団（ピンク）
    const dq0 = 1.85, dq1 = 3.1;
    G.box(ctx, bx0 - 0.04, bx1 + 0.04, y + 0.2, y + 0.6, dq0, dq1, '#f4b8c4', '#f8cad4', '#e0a2b0');
    const dr = G.rectZ(bx0 - 0.04, y + 0.2, bx1 + 0.04, y + 0.6, dq0);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(dr.x + dr.w * (0.12 + i * 0.19), dr.y + dr.h * 0.5, dr.h * 0.18, 0, 7); ctx.fill(); }
    // 枕
    const pw = P(5.6, y + 0.52, D - 0.4);
    ctx.fillStyle = '#ffffff'; G.rrect(ctx, pw.x - pw.s * 0.35, pw.y - pw.s * 0.18, pw.s * 0.7, pw.s * 0.2, pw.s * 0.08); ctx.fill();
    // モビール（くるくる）
    mobile(ctx, 3.1, y + W.CH, 1.8, t);
    ceilingLamp(ctx, 3.6, y + W.CH, 2.4, S.lamp);
    roomDim(ctx, x0, x1, y, y + W.CH, 3.6, y + 2.3);
  }

  function teddy(ctx, p, size, t) {
    const s = p.s * size;
    const x = p.x, y = p.y;
    G.softShadow(ctx, x, y, s * 0.4, s * 0.08, 0.3);
    const fur = (cx, cy, r) => {
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, '#d8a46a'); g.addColorStop(1, '#a8723e');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    };
    fur(x, y - s * 0.28, s * 0.3);
    fur(x - s * 0.22, y - s * 0.08, s * 0.1); fur(x + s * 0.22, y - s * 0.08, s * 0.1);
    fur(x - s * 0.2, y - s * 0.75, s * 0.08); fur(x + s * 0.2, y - s * 0.75, s * 0.08);
    fur(x, y - s * 0.65, s * 0.22);
    ctx.fillStyle = '#ecd0a8'; G.ellipse(ctx, x, y - s * 0.6, s * 0.09, s * 0.07); ctx.fill();
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath(); ctx.arc(x - s * 0.08, y - s * 0.7, s * 0.025, 0, 7); ctx.arc(x + s * 0.08, y - s * 0.7, s * 0.025, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - s * 0.62, s * 0.025, 0, 7); ctx.fill();
    ctx.fillStyle = '#d04a5a'; ctx.beginPath(); ctx.moveTo(x - s * 0.12, y - s * 0.48); ctx.lineTo(x, y - s * 0.44); ctx.lineTo(x - s * 0.12, y - s * 0.4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + s * 0.12, y - s * 0.48); ctx.lineTo(x, y - s * 0.44); ctx.lineTo(x + s * 0.12, y - s * 0.4); ctx.fill();
  }

  function mobile(ctx, x, y, z, t) {
    const top = P(x, y, z);
    const s = top.s;
    ctx.strokeStyle = 'rgba(80,70,60,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(top.x, top.y + s * 0.3); ctx.stroke();
    const a = t * 0.35;
    const cols = ['#f4a0b0', '#90c8f0', '#f8d070', '#a8dc9c'];
    for (let i = 0; i < 4; i++) {
      const ang = a + i * Math.PI / 2;
      const ox = Math.cos(ang) * s * 0.3, oz = Math.sin(ang);
      const hx = top.x + ox, hy = top.y + s * (0.3 + 0.03 * oz);
      ctx.beginPath(); ctx.moveTo(top.x, top.y + s * 0.3); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy + s * 0.18); ctx.stroke();
      // 小鳥の形
      const bx = hx, by = hy + s * 0.24, bs = s * 0.07 * (1 + oz * 0.1);
      ctx.fillStyle = cols[i];
      G.ellipse(ctx, bx, by, bs, bs * 0.7); ctx.fill();
      ctx.beginPath(); ctx.arc(bx + bs * 0.8 * Math.sign(Math.cos(ang) || 1), by - bs * 0.4, bs * 0.5, 0, 7); ctx.fill();
    }
  }

  // ---- 3F 左: 和室（ねこ） ----
  function room3L(ctx, t, cat) {
    const y = W.FH * 2, x0 = -W.HW, x1 = -W.shaftOut, D = W.D;
    T.fillRectZ(ctx, T.jurakw, x0, y, x1, y + W.CH, D, 100);
    ceiling(ctx, x0, x1, y + W.CH, 0, D, [214, 190, 150]);
    sideWall(ctx, x0, y, y + W.CH, 0, D, T.jurakw, 100);
    // 天井の木目板
    if (C.y < y + W.CH) {
      ctx.strokeStyle = 'rgba(120,90,60,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = x0; x < x1; x += 0.45) { const a = P(x, y + W.CH, 0), b = P(x, y + W.CH, D); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      ctx.stroke();
    }
    // 障子（奥の壁・光る）
    const sr = G.rectZ(-5.6, y + 0.3, -2.4, y + 2.1, D - 0.01);
    const lum = 0.35 + 0.65 * S.amb;
    const sg = ctx.createLinearGradient(0, sr.y, 0, sr.y + sr.h);
    sg.addColorStop(0, G.rgb(G.mixColor([255, 250, 236], S.sun, 0.25).map(v => v * lum)));
    sg.addColorStop(1, G.rgb(G.mixColor([245, 236, 214], S.sun, 0.25).map(v => v * lum)));
    ctx.fillStyle = sg; ctx.fillRect(sr.x, sr.y, sr.w, sr.h);
    if (S.lamp > 0.3) { ctx.fillStyle = `rgba(30,40,80,${(S.lamp - 0.3) * 0.5})`; ctx.fillRect(sr.x, sr.y, sr.w, sr.h); }
    ctx.strokeStyle = '#b08a5a'; ctx.lineWidth = Math.max(1, sr.s * 0.015);
    ctx.beginPath();
    for (let i = 1; i < 12; i++) { ctx.moveTo(sr.x + sr.w * i / 12, sr.y); ctx.lineTo(sr.x + sr.w * i / 12, sr.y + sr.h); }
    for (let j = 1; j < 8; j++) { ctx.moveTo(sr.x, sr.y + sr.h * j / 8); ctx.lineTo(sr.x + sr.w, sr.y + sr.h * j / 8); }
    ctx.stroke();
    ctx.lineWidth = Math.max(2, sr.s * 0.05); ctx.strokeStyle = '#9a7246';
    ctx.strokeRect(sr.x, sr.y, sr.w, sr.h);
    ctx.beginPath(); ctx.moveTo(sr.x + sr.w / 2, sr.y); ctx.lineTo(sr.x + sr.w / 2, sr.y + sr.h); ctx.stroke();
    // 障子に映る木の葉の影
    if (S.amb > 0.4) {
      ctx.fillStyle = `rgba(90,80,60,${0.12 * S.amb})`;
      for (let i = 0; i < 6; i++) {
        G.ellipse(ctx, sr.x + sr.w * (0.65 + i * 0.05) + Math.sin(t * 0.7 + i) * sr.w * 0.01, sr.y + sr.h * (0.2 + (i % 3) * 0.1), sr.w * 0.05, sr.h * 0.03, 0.5); ctx.fill();
      }
      G.glow(ctx, sr.x + sr.w / 2, sr.y + sr.h / 2, sr.w * 0.7, [255, 248, 230], 0.15 * S.amb);
    }
    // 畳
    if (C.y > y) {
      const q = G.quadY(x0, x1, y, 0, D);
      const g = ctx.createLinearGradient(0, q[3].y, 0, q[0].y);
      g.addColorStop(0, '#b8b47a'); g.addColorStop(1, '#cfc88a');
      G.fillPts(ctx, q, g);
      ctx.save(); G.path(ctx, q); ctx.clip();
      ctx.strokeStyle = 'rgba(120,120,70,0.18)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let z = 0; z < D; z += 0.04) { const a = P(x0, y, z), b = P(x1, y, z); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      ctx.stroke();
      // 畳のへり
      ctx.strokeStyle = '#3e4a30'; ctx.lineWidth = Math.max(1.5, G.sc(1.5) * 0.03);
      ctx.beginPath();
      for (const x of [-5.0, -3.2]) { const a = P(x, y, 0), b = P(x, y, D); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      { const a = P(x0, y, 1.8), b = P(x1, y, 1.8); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      ctx.stroke();
      ctx.restore();
    }
    // ちゃぶ台
    G.box(ctx, -4.6, -3.5, y + 0.3, y + 0.35, 1.9, 2.8, '#7a5030', '#8e6038', '#64401f');
    G.box(ctx, -4.5, -4.44, y, y + 0.3, 2.0, 2.06, '#64401f', null, '#56361a');
    G.box(ctx, -3.66, -3.6, y, y + 0.3, 2.0, 2.06, '#64401f', null, '#56361a');
    // 一輪挿し
    const vs = P(-4.1, y + 0.35, 2.3);
    ctx.fillStyle = '#3a5a7a'; G.rrect(ctx, vs.x - vs.s * 0.04, vs.y - vs.s * 0.16, vs.s * 0.08, vs.s * 0.16, vs.s * 0.03); ctx.fill();
    ctx.strokeStyle = '#4a7a3a'; ctx.lineWidth = Math.max(1, vs.s * 0.012);
    ctx.beginPath(); ctx.moveTo(vs.x, vs.y - vs.s * 0.16); ctx.quadraticCurveTo(vs.x + vs.s * 0.03, vs.y - vs.s * 0.3, vs.x + vs.s * 0.05, vs.y - vs.s * 0.38); ctx.stroke();
    ctx.fillStyle = '#e8506a'; ctx.beginPath(); ctx.arc(vs.x + vs.s * 0.05, vs.y - vs.s * 0.4, vs.s * 0.035, 0, 7); ctx.fill();
    // 座布団とねこ
    const zb = 1.1, zx = -2.35;
    if (C.y > y) {
      const q = G.quadY(zx - 0.38, zx + 0.38, y + 0.07, zb - 0.38, zb + 0.38);
      G.fillPts(ctx, q, '#a84a40');
    }
    G.box(ctx, zx - 0.38, zx + 0.38, y, y + 0.07, zb - 0.38, zb - 0.36, '#8e3a32', null, '#7a2e28');
    if (cat) cat(ctx, P(zx, y + 0.07, zb), t);
    roomDim(ctx, x0, x1, y, y + W.CH, -3.8, y + 2.3);
  }

  // ---- 3F 右: 寝室 ----
  function room3R(ctx, t) {
    const y = W.FH * 2, x0 = W.shaftOut, x1 = W.HW, D = W.D;
    T.fillRectZ(ctx, T.wallpaper, x0, y, x1, y + W.CH, D, 90);
    ceiling(ctx, x0, x1, y + W.CH, 0, D, [238, 234, 226]);
    sideWall(ctx, x1, y, y + W.CH, 0, D, T.wallpaper, 90);
    const fq = woodFloor(ctx, x0, x1, y, 0, D, [170, 124, 84], 0.13);
    skirting(ctx, x0, x1, y, D);
    // クローゼット
    G.box(ctx, 1.3, 2.9, y, y + 2.2, D - 0.6, D, '#f2eee6', null, '#dad4ca');
    const cl = G.rectZ(1.3, y, 2.9, y + 2.2, D - 0.6);
    ctx.strokeStyle = 'rgba(120,110,100,0.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cl.x + cl.w / 2, cl.y); ctx.lineTo(cl.x + cl.w / 2, cl.y + cl.h); ctx.stroke();
    ctx.fillStyle = '#b8b2a8';
    ctx.fillRect(cl.x + cl.w * 0.44, cl.y + cl.h * 0.45, cl.w * 0.02, cl.h * 0.1);
    ctx.fillRect(cl.x + cl.w * 0.54, cl.y + cl.h * 0.45, cl.w * 0.02, cl.h * 0.1);
    // 窓とブラインド
    const wr = windowBack(ctx, 3.6, y + 0.9, 5.8, y + 2.1, D, 2);
    ctx.fillStyle = 'rgba(240,236,226,0.85)';
    for (let i = 0; i < 9; i++) ctx.fillRect(wr.x, wr.y + i * wr.h / 9 * 0.5, wr.w, wr.h * 0.025);
    sunPatch(ctx, 3.6, y + 2.1, 5.8, y + 0.9, D, y, fq, t);
    // 大きなベッド
    const bx0 = 3.4, bx1 = 6.2;
    G.box(ctx, bx0, bx1, y, y + 1.0, D - 0.08, D, '#7a5a3c', '#8e6a48', '#64482e');
    G.box(ctx, bx0, bx1, y, y + 0.3, 1.2, D, '#8e6a48', '#a07a56', '#7a5a3c');
    G.box(ctx, bx0 - 0.05, bx1 + 0.05, y + 0.25, y + 0.58, 1.1, 2.9, '#8aa0bc', '#a2b6ce', '#7488a4');
    const bq = G.rectZ(bx0 - 0.05, y + 0.25, bx1 + 0.05, y + 0.58, 1.1);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(bq.x, bq.y, bq.w, bq.h * 0.18);
    for (const px of [4.1, 5.5]) {
      const pp = P(px, y + 0.5, D - 0.4);
      ctx.fillStyle = '#f6f4ee'; G.rrect(ctx, pp.x - pp.s * 0.35, pp.y - pp.s * 0.16, pp.s * 0.7, pp.s * 0.2, pp.s * 0.08); ctx.fill();
    }
    // 洗濯かご
    const lb = P(2.6, y, 1.2);
    ctx.fillStyle = '#c8a878'; G.rrect(ctx, lb.x - lb.s * 0.22, lb.y - lb.s * 0.36, lb.s * 0.44, lb.s * 0.36, lb.s * 0.05); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,50,0.5)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(lb.x - lb.s * 0.22, lb.y - lb.s * 0.36 * i / 5); ctx.lineTo(lb.x + lb.s * 0.22, lb.y - lb.s * 0.36 * i / 5); ctx.stroke(); }
    ctx.fillStyle = '#f4f2ec'; G.ellipse(ctx, lb.x - lb.s * 0.05, lb.y - lb.s * 0.38, lb.s * 0.18, lb.s * 0.06); ctx.fill();
    ctx.fillStyle = '#8ac0e8'; G.ellipse(ctx, lb.x + lb.s * 0.1, lb.y - lb.s * 0.4, lb.s * 0.1, lb.s * 0.05); ctx.fill();
    ceilingLamp(ctx, 3.8, y + W.CH, 1.8, S.lamp);
    roomDim(ctx, x0, x1, y, y + W.CH, 3.8, y + 2.3);
  }

  // 断面（切り口）
  function cutBand(ctx, x0, y0, x1, y1, col) {
    const r = G.rectZ(x0, y0, x1, y1, 0);
    if (r.y > C.H || r.y + r.h < 0) return;
    ctx.fillStyle = col || '#efe8dc';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(80,60,40,0.35)';
    ctx.fillRect(r.x, r.y, r.w, Math.max(1, r.h * 0.04));
    ctx.fillRect(r.x, r.y + r.h - Math.max(1, r.h * 0.04), r.w, Math.max(1, r.h * 0.04));
  }
  function slab(ctx, y) {
    // y は上の階の床の高さ
    for (const side of [-1, 1]) {
      const xa = side < 0 ? -W.HW - 0.2 : W.shaftIn, xb = side < 0 ? -W.shaftIn : W.HW + 0.2;
      const r = G.rectZ(xa, y - W.SLAB, xb, y, 0);
      if (r.y > C.H || r.y + r.h < 0) continue;
      // 天井板 / 構造 / 床材
      ctx.fillStyle = '#f2ede4'; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = '#ddd2c0'; ctx.fillRect(r.x, r.y + r.h * 0.2, r.w, r.h * 0.6);
      ctx.fillStyle = '#b38a5e'; ctx.fillRect(r.x, r.y, r.w, r.h * 0.12);
      ctx.fillStyle = 'rgba(60,40,20,0.45)';
      ctx.fillRect(r.x, r.y, r.w, 1); ctx.fillRect(r.x, r.y + r.h - 1, r.w, 1);
      // 梁の断面の目地
      ctx.fillStyle = 'rgba(150,120,90,0.35)';
      for (let x = Math.ceil(xa / 0.45) * 0.45; x < xb; x += 0.45) {
        const p = P(x, y - W.SLAB * 0.5, 0);
        ctx.fillRect(p.x - 1, r.y + r.h * 0.22, 2, r.h * 0.56);
      }
    }
  }

  // ---------------- 屋上 ----------------
  const laundry = [];
  W.initLaundry = function () {
    const items = [
      { x: -5.6, w: 0.75, h: 1.1, col: [130, 190, 228], stripe: [255, 255, 255] },
      { x: -4.6, w: 0.5, h: 0.55, col: [244, 160, 186], dress: true },
      { x: -3.95, w: 0.16, h: 0.24, col: [250, 210, 70] },
      { x: -3.7, w: 0.16, h: 0.24, col: [250, 210, 70] },
      { x: -3.2, w: 0.66, h: 0.8, col: [246, 246, 242], shirt: true },
      { x: -2.35, w: 0.55, h: 0.45, col: [140, 200, 150], stripe: [250, 250, 240] },
    ];
    for (const it of items) {
      const nx = 5, ny = 6;
      const pts = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = it.x + it.w * i / (nx - 1), y = -it.h * j / (ny - 1);
        pts.push({ x, y, z: 0, px: x, py: y, pz: 0, pin: j === 0 && (i === 0 || i === nx - 1 || (it.w > 0.4 && i === 2)) });
      }
      laundry.push({ it, nx, ny, pts, rest: [it.w / (nx - 1), it.h / (ny - 1)] });
    }
  };
  let gust = 0;
  W.gust = function (s) { gust = Math.max(gust, s); };
  W.stepLaundry = function (dt, t) {
    gust *= Math.exp(-dt * 1.2);
    const steps = 2;
    const h = Math.min(dt, 0.033) / steps;
    for (let s = 0; s < steps; s++) {
      for (const L of laundry) {
        const wind = 0.6 + 0.6 * Math.sin(t * 0.7) + 0.4 * Math.sin(t * 1.9 + L.it.x) + gust * 3;
        for (const p of L.pts) {
          if (p.pin) continue;
          const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985, vz = (p.z - p.pz) * 0.985;
          p.px = p.x; p.py = p.y; p.pz = p.z;
          p.x += vx + 0.25 * wind * h * h;
          p.y += vy - 9.8 * h * h;
          p.z += vz + (wind * 1.6 + Math.sin(t * 3 + p.x * 5) * wind) * h * h;
        }
        for (let it = 0; it < 3; it++) {
          const { nx, ny, pts, rest } = L;
          const con = (a, b, d) => {
            const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
            const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
            const k = (l - d) / l * 0.5;
            if (!a.pin) { a.x += dx * k; a.y += dy * k; a.z += dz * k; }
            if (!b.pin) { b.x -= dx * k; b.y -= dy * k; b.z -= dz * k; }
          };
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
            const p = pts[j * nx + i];
            if (i < nx - 1) con(p, pts[j * nx + i + 1], rest[0]);
            if (j < ny - 1) con(p, pts[(j + 1) * nx + i], rest[1]);
          }
        }
      }
    }
  };
  function drawLaundry(ctx, poleY, poleZ) {
    for (const L of laundry) {
      const { nx, ny, pts, it } = L;
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = pts[j * nx + i], b = pts[j * nx + i + 1], c = pts[(j + 1) * nx + i + 1], d = pts[(j + 1) * nx + i];
        const pa = P(a.x, poleY + a.y, poleZ + a.z), pb = P(b.x, poleY + b.y, poleZ + b.z), pc = P(c.x, poleY + c.y, poleZ + c.z), pd = P(d.x, poleY + d.y, poleZ + d.z);
        // 法線で陰影
        const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
        const vx = d.x - a.x, vy = d.y - a.y, vz = d.z - a.z;
        let nxv = uy * vz - uz * vy, nyv = uz * vx - ux * vz, nzv = ux * vy - uy * vx;
        const nl = Math.sqrt(nxv * nxv + nyv * nyv + nzv * nzv) || 1;
        const lit = 0.62 + 0.38 * Math.abs((nxv * -0.3 + nyv * 0.5 + nzv * -0.8) / nl);
        let col = it.col;
        if (it.stripe && (j === 1 || j === ny - 2)) col = it.stripe;
        const amb = 0.3 + 0.7 * S.amb;
        const lc = G.mixColor([255, 255, 255], S.sun, 0.5);
        const cc = [col[0] * lit * amb * lc[0] / 255, col[1] * lit * amb * lc[1] / 255, col[2] * lit * amb * lc[2] / 255];
        ctx.fillStyle = G.rgb(cc);
        ctx.strokeStyle = G.rgb(cc);
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.lineTo(pc.x, pc.y); ctx.lineTo(pd.x, pd.y); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      // 洗濯ばさみ
      for (let i = 0; i < nx; i++) {
        const p = pts[i];
        if (!p.pin) continue;
        const pp = P(p.x, poleY, poleZ);
        ctx.fillStyle = '#5ab0e0';
        ctx.fillRect(pp.x - pp.s * 0.012, pp.y - pp.s * 0.02, pp.s * 0.024, pp.s * 0.06);
      }
    }
  }

  // 室外機（ファンが回る）
  function acUnit(ctx, x, y, z, t) {
    const amb = 0.35 + 0.65 * S.amb;
    const c = v => G.rgb([v * amb, v * amb, v * 0.98 * amb]);
    G.box(ctx, x - 0.4, x + 0.4, y + 0.1, y + 0.66, z - 0.15, z + 0.15, c(222), c(236), c(196));
    const r = G.rectZ(x - 0.4, y + 0.1, x + 0.4, y + 0.66, z - 0.15);
    const cx = r.x + r.w * 0.38, cy = r.y + r.h * 0.5, rr = r.h * 0.38;
    ctx.fillStyle = c(70); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.fill();
    ctx.fillStyle = c(150);
    const a = t * 9;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a + i * 2.09) * rr * 0.45, cy + Math.sin(a + i * 2.09) * rr * 0.45, rr * 0.42, rr * 0.18, a + i * 2.09, 0, 7);
      ctx.fill();
    }
    ctx.strokeStyle = c(190); ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(cx - rr, cy - rr + i * rr / 2); ctx.lineTo(cx + rr, cy - rr + i * rr / 2); ctx.stroke(); }
    G.box(ctx, x - 0.35, x - 0.25, y, y + 0.1, z - 0.1, z, c(120), null, c(100));
    G.box(ctx, x + 0.25, x + 0.35, y, y + 0.1, z - 0.1, z, c(120), null, c(100));
  }

  function railing(ctx, x0, x1, y, z, h) {
    const amb = 0.35 + 0.65 * S.amb;
    const col = G.rgb([214 * amb, 214 * amb, 210 * amb]);
    const dark = G.rgb([150 * amb, 150 * amb, 146 * amb]);
    const a = P(x0, y + h, z), b = P(x1, y + h, z);
    ctx.fillStyle = col;
    ctx.fillRect(a.x, a.y - a.s * 0.025, b.x - a.x, a.s * 0.05);
    const m = P(x0, y + h * 0.15, z);
    ctx.fillStyle = dark;
    ctx.fillRect(m.x, m.y - m.s * 0.015, b.x - a.x, m.s * 0.03);
    ctx.fillStyle = col;
    const step = 0.17;
    for (let x = x0; x <= x1 + 1e-6; x += step) {
      const p = P(x, y + h, z);
      if (p.x < -10 || p.x > C.W + 10) continue;
      const w = Math.max(1, p.s * (Math.abs(x - x0) < 1e-3 || Math.abs(x - x1) < step ? 0.04 : 0.014));
      ctx.fillRect(p.x - w / 2, p.y, w, h * p.s);
    }
  }

  function bench(ctx, x0, x1, y, z) {
    const amb = 0.35 + 0.65 * S.amb;
    const w = c => G.rgb(c.map(v => v * amb));
    G.box(ctx, x0, x1, y + 0.4, y + 0.45, z - 0.2, z + 0.2, w([170, 120, 74]), w([196, 146, 96]), w([140, 96, 56]));
    G.box(ctx, x0, x1, y + 0.55, y + 0.85, z + 0.18, z + 0.22, w([170, 120, 74]), w([196, 146, 96]), w([140, 96, 56]));
    for (const lx of [x0 + 0.05, x1 - 0.1]) G.box(ctx, lx, lx + 0.05, y, y + 0.4, z - 0.15, z - 0.1, w([80, 80, 80]), null, w([60, 60, 60]));
  }

  function tomato(ctx, x, y, z, t) {
    const amb = 0.35 + 0.65 * S.amb;
    const w = c => G.rgb(c.map(v => v * amb));
    G.box(ctx, x - 0.45, x + 0.45, y, y + 0.28, z - 0.15, z + 0.15, w([112, 84, 60]), w([80, 60, 42]), w([92, 70, 50]));
    const p = P(x, y + 0.28, z);
    // 支柱
    ctx.strokeStyle = w([120, 150, 90]); ctx.lineWidth = Math.max(1, p.s * 0.012);
    for (const dx of [-0.25, 0.25]) { const a = P(x + dx, y + 0.28, z), b = P(x + dx, y + 1.25, z); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    const rr = G.rng(5);
    for (let i = 0; i < 22; i++) {
      const lx = x + (rr() - 0.5) * 0.8, ly = y + 0.35 + rr() * 0.85;
      const q = P(lx + Math.sin(t * 1.4 + i) * 0.015, ly, z + (rr() - 0.5) * 0.2);
      ctx.fillStyle = w(i % 2 ? [70, 120, 56] : [88, 140, 66]);
      G.ellipse(ctx, q.x, q.y, q.s * 0.08, q.s * 0.045, rr() * 3); ctx.fill();
    }
    for (let i = 0; i < 7; i++) {
      const q = P(x + (rr() - 0.5) * 0.6, y + 0.45 + rr() * 0.6, z - 0.12);
      const g = ctx.createRadialGradient(q.x - q.s * 0.012, q.y - q.s * 0.012, 0.5, q.x, q.y, q.s * 0.035);
      g.addColorStop(0, w([255, 120, 100])); g.addColorStop(1, w([200, 30, 24]));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, q.s * 0.035, 0, 7); ctx.fill();
    }
  }

  function flowerPot(ctx, x, y, z, col, t) {
    const amb = 0.35 + 0.65 * S.amb;
    const w = c => G.rgb(c.map(v => v * amb));
    const p = P(x, y, z);
    const s = p.s;
    ctx.fillStyle = w([190, 104, 66]);
    ctx.beginPath(); ctx.moveTo(p.x - s * 0.13, p.y - s * 0.2); ctx.lineTo(p.x + s * 0.13, p.y - s * 0.2); ctx.lineTo(p.x + s * 0.1, p.y); ctx.lineTo(p.x - s * 0.1, p.y); ctx.fill();
    ctx.fillStyle = w([70, 120, 56]);
    G.ellipse(ctx, p.x, p.y - s * 0.24, s * 0.16, s * 0.07); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const fx = p.x + (i - 2) * s * 0.06 + Math.sin(t * 1.3 + i) * s * 0.008, fy = p.y - s * (0.3 + (i % 2) * 0.05);
      ctx.fillStyle = w(col);
      ctx.beginPath(); ctx.arc(fx, fy, s * 0.035, 0, 7); ctx.fill();
      ctx.fillStyle = w([250, 230, 120]);
      ctx.beginPath(); ctx.arc(fx, fy, s * 0.012, 0, 7); ctx.fill();
    }
  }

  // TVアンテナ（八木）
  function antenna(ctx, x, y, z, t) {
    const amb = 0.3 + 0.7 * S.amb;
    const col = G.rgb([150 * amb, 150 * amb, 150 * amb]);
    const b = P(x, y, z), top = P(x, y + 1.9, z);
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, b.s * 0.035);
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    const bl = P(x - 0.7, y + 1.6, z), br = P(x + 0.9, y + 1.6, z);
    ctx.lineWidth = Math.max(1, b.s * 0.02);
    ctx.beginPath(); ctx.moveTo(bl.x, bl.y); ctx.lineTo(br.x, br.y); ctx.stroke();
    ctx.lineWidth = Math.max(0.8, b.s * 0.012);
    for (let i = 0; i < 9; i++) {
      const u = -0.6 + i * 0.18;
      const L = 0.32 - i * 0.015;
      const a = P(x + u, y + 1.6 + L * 0.35, z), c = P(x + u, y + 1.6 - L * 0.35, z);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    }
    // 支線
    ctx.strokeStyle = G.rgb([120 * amb, 120 * amb, 120 * amb], 0.6); ctx.lineWidth = 0.8;
    const g1 = P(x - 0.8, y, z + 0.5), g2 = P(x + 0.8, y, z + 0.5), m = P(x, y + 1.2, z);
    ctx.beginPath(); ctx.moveTo(g1.x, g1.y); ctx.lineTo(m.x, m.y); ctx.lineTo(g2.x, g2.y); ctx.stroke();
  }

  // 屋上全体（塔屋の外側）
  W.drawRoof = function (ctx, t, people) {
    const y = W.ROOF, D = W.D;
    const amb = 0.35 + 0.65 * S.amb;
    // 奥の手すり
    railing(ctx, -W.HW, W.HW, y, D - 0.1, 1.1);
    // 床
    if (C.y > y) {
      for (const side of [-1, 1]) {
        const xa = side < 0 ? -W.HW : W.shaftOut, xb = side < 0 ? -W.shaftOut : W.HW;
        const q = G.quadY(xa, xb, y, 0, D);
        T.fillPolyPat(ctx, q, T.deck, 1.5, 120);
        const g = ctx.createLinearGradient(0, q[3].y, 0, q[0].y);
        g.addColorStop(0, `rgba(20,24,40,${0.2 + (1 - S.amb) * 0.45})`);
        g.addColorStop(1, `rgba(20,24,40,${(1 - S.amb) * 0.55})`);
        G.fillPts(ctx, q, g);
        // 夕日の照り返し
        if (S.warm > 0.1) G.fillPts(ctx, q, G.rgb([255, 160, 90], S.warm * 0.15));
        // ウッドデッキ（右側）
        if (side > 0) {
          const dq = G.quadY(1.6, 5.6, y + 0.04, 0.3, 2.6);
          G.fillPts(ctx, dq, G.rgb([168 * amb, 122 * amb, 82 * amb]));
          ctx.strokeStyle = G.rgb([120 * amb, 84 * amb, 54 * amb], 0.7); ctx.lineWidth = 1;
          ctx.beginPath();
          for (let z = 0.3; z < 2.6; z += 0.12) { const a = P(1.6, y + 0.04, z), b = P(5.6, y + 0.04, z); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
          ctx.stroke();
        }
      }
    }
    // 室外機
    acUnit(ctx, 5.4, y, D - 0.5, t);
    // 物干し台
    const poleY = y + 1.75, poleZ = 2.0;
    const amb2 = G.rgb([200 * amb, 200 * amb, 196 * amb]);
    for (const px of [-6.1, -1.9]) {
      const b = P(px, y, poleZ), tp = P(px, poleY + 0.05, poleZ);
      ctx.fillStyle = G.rgb([90 * amb, 90 * amb, 90 * amb]); ctx.fillRect(b.x - b.s * 0.12, b.y - b.s * 0.06, b.s * 0.24, b.s * 0.06);
      ctx.fillStyle = amb2; ctx.fillRect(b.x - b.s * 0.02, tp.y, b.s * 0.04, b.y - tp.y);
      ctx.fillRect(tp.x - tp.s * 0.15, tp.y, tp.s * 0.3, tp.s * 0.03);
    }
    const pa = P(-6.3, poleY, poleZ), pb = P(-1.7, poleY, poleZ);
    ctx.strokeStyle = G.rgb([210 * amb, 210 * amb, 205 * amb]); ctx.lineWidth = Math.max(1.5, pa.s * 0.035);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    drawLaundry(ctx, poleY, poleZ);
    // ベンチ
    bench(ctx, 2.65, 4.05, y, 1.25);
    // トマトと花
    tomato(ctx, -4.8, y, 0.75, t);
    flowerPot(ctx, -2.6, y, 0.55, [240, 90, 120], t);
    flowerPot(ctx, -2.1, y, 0.7, [250, 180, 60], t);
    flowerPot(ctx, 5.8, y, 0.6, [230, 110, 190], t);
    if (people) people(ctx, t);
  };

  W.drawRoofFront = function (ctx) {
    railing(ctx, -W.HW, -W.shaftOut - 0.15, W.ROOF, 0.06, 1.1);
    railing(ctx, W.shaftOut + 0.15, W.HW, W.ROOF, 0.06, 1.1);
    // 屋上の切り口（床スラブ）
    slab(ctx, W.ROOF);
    // 外壁の厚み（左右端）
    cutBand(ctx, -W.HW - 0.2, -0.3, -W.HW, W.ROOF + 0.05, '#e9e1d4');
    cutBand(ctx, W.HW, -0.3, W.HW + 0.2, W.ROOF + 0.05, '#e9e1d4');
  };

  // 塔屋（屋上の小屋）の外形とアンテナ
  W.drawTower = function (ctx, t) {
    const y0 = W.ROOF, y1 = W.TOWER;
    // 外灯（夜につく）
    const lp = P((W.shaftIn + W.shaftOut) / 2 - 0.06, y0 + 2.2, 0);
    const on = G.clamp((S.lamp - 0.3) / 0.5, 0, 1);
    ctx.fillStyle = '#5a5650';
    ctx.fillRect(lp.x - lp.s * 0.02, lp.y - lp.s * 0.1, lp.s * 0.1, lp.s * 0.04);
    ctx.fillStyle = on > 0.05 ? G.rgb(G.mixColor([230, 226, 214], [255, 226, 150], on)) : '#e6e2d6';
    G.rrect(ctx, lp.x + lp.s * 0.02, lp.y - lp.s * 0.12, lp.s * 0.12, lp.s * 0.16, lp.s * 0.03); ctx.fill();
    if (on > 0.02) {
      G.glow(ctx, lp.x + lp.s * 0.08, lp.y - lp.s * 0.04, lp.s * 0.7, [255, 220, 150], 0.7 * on);
      // デッキに落ちる光
      const f = P(2.2, y0, 0.9);
      ctx.save(); ctx.translate(f.x, f.y); ctx.scale(1, 0.32);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, f.s * 2.4);
      g.addColorStop(0, `rgba(255,214,140,${0.35 * on})`); g.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = g; ctx.fillRect(-f.s * 2.4, -f.s * 2.4, f.s * 4.8, f.s * 4.8);
      ctx.restore();
    }
    // 屋根スラブの切り口
    cutBand(ctx, -W.shaftOut - 0.12, y1, W.shaftOut + 0.12, y1 + 0.22, '#ebe4d8');
    antenna(ctx, 0.2, y1 + 0.22, 0.9, t);
  };

  // 塔屋の外壁（遠景で家の正面に壁が戻るとき）
  W.drawFacade = function (ctx, a, t) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = a;
    const amb = 0.3 + 0.7 * S.amb;
    T.fillRectZ(ctx, T.siding, -W.HW - 0.2, -0.3, W.HW + 0.2, W.ROOF, 0, 70);
    const r = G.rectZ(-W.HW - 0.2, -0.3, W.HW + 0.2, W.ROOF, 0);
    ctx.fillStyle = `rgba(10,14,36,${(1 - amb) * 0.85})`; ctx.fillRect(r.x, r.y, r.w, r.h);
    if (S.warm > 0.1) { ctx.fillStyle = `rgba(255,150,80,${S.warm * 0.12})`; ctx.fillRect(r.x, r.y, r.w, r.h); }
    // 窓
    const wins = [[-5.4, 0.9, -3.6, 2.1], [2.4, 0.5, 5.0, 2.1], [-5.0, 3.6, -3.4, 4.8], [3.8, 3.7, 5.6, 4.8], [-5.4, 6.4, -2.6, 7.6], [3.6, 6.4, 5.8, 7.6]];
    for (const [x0, y0, x1, y1] of wins) {
      const w = G.rectZ(x0, y0, x1, y1, 0);
      if (S.lamp > 0.3) {
        const g = ctx.createLinearGradient(0, w.y, 0, w.y + w.h);
        g.addColorStop(0, `rgba(255,214,150,${S.lamp})`); g.addColorStop(1, `rgba(240,170,100,${S.lamp})`);
        ctx.fillStyle = g;
      } else {
        const g = ctx.createLinearGradient(0, w.y, 0, w.y + w.h);
        g.addColorStop(0, G.rgb(G.mixColor(S.top, [255, 255, 255], 0.3))); g.addColorStop(1, G.rgb(G.mixColor(S.hor, [60, 70, 80], 0.5)));
        ctx.fillStyle = g;
      }
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = '#7a756c'; ctx.lineWidth = Math.max(1.5, w.s * 0.05); ctx.strokeRect(w.x, w.y, w.w, w.h);
      ctx.beginPath(); ctx.moveTo(w.x + w.w / 2, w.y); ctx.lineTo(w.x + w.w / 2, w.y + w.h); ctx.stroke();
    }
    // 屋上の立ち上がり（パラペット）
    const pr = G.rectZ(-W.HW - 0.2, W.ROOF - 0.1, W.HW + 0.2, W.ROOF + 0.12, 0);
    ctx.fillStyle = G.rgb([200 * amb, 196 * amb, 188 * amb]); ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
    ctx.restore();
  };

  // ---------------- 家全体 ----------------
  W.drawHouse = function (ctx, t, cat) {
    const H = C.H;
    const vis = (y0, y1) => {
      const a = G.sy(y1, 0), b = G.sy(y0, W.D);
      const a2 = G.sy(y1, W.D), b2 = G.sy(y0, 0);
      return Math.max(b, b2) > -10 && Math.min(a, a2) < H + 10;
    };
    // 地中
    if (vis(-3, 0)) {
      const r = G.rectZ(-W.HW - 30, -40, W.HW + 30, -0.3, 0);
      if (r.y < H) {
        T.fillRectZ(ctx, T.soil, -W.HW - 30, -40, W.HW + 30, -0.3, 0, 140);
        // 基礎
        const f = G.rectZ(-W.HW - 0.2, -0.9, W.HW + 0.2, -0.3, 0);
        T.fillRectZ(ctx, T.concrete, -W.HW - 0.2, -0.9, W.HW + 0.2, -0.3, 0, 130);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(f.x, f.y + f.h - 2, f.w, 2);
      }
    }
    const rooms = [[0, room1L, room1R], [1, room2L, room2R], [2, room3L, room3R]];
    for (const [lv, L, R] of rooms) {
      const y = lv * W.FH;
      if (!vis(y - 0.3, y + W.FH)) continue;
      // 部屋の中は断面の開口部からしか見えない
      for (const [fn, xa, xb] of [[L, -W.HW, -W.shaftOut], [R, W.shaftOut, W.HW]]) {
        const r = G.rectZ(xa, y - (lv === 0 ? 0.3 : 0), xb, y + W.CH, 0);
        if (r.y > H || r.y + r.h < 0) continue;
        ctx.save();
        ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
        fn(ctx, t, cat);
        ctx.restore();
      }
    }
    for (let lv = 0; lv <= 2; lv++) {
      const y = lv * W.FH;
      if (lv === 0) {
        // 1階の床下
        for (const side of [-1, 1]) {
          const xa = side < 0 ? -W.HW - 0.2 : W.shaftIn, xb = side < 0 ? -W.shaftIn : W.HW + 0.2;
          cutBand(ctx, xa, -0.3, xb, 0, '#e2d8c8');
        }
      } else slab(ctx, y);
    }
  };

  // 外壁の切り口（左右）と、昇降路の壁の切り口
  W.drawCuts = function (ctx, yTop) {
    cutBand(ctx, -W.HW - 0.2, -0.3, -W.HW, W.ROOF - W.SLAB, '#e9e1d4');
    cutBand(ctx, W.HW, -0.3, W.HW + 0.2, W.ROOF - W.SLAB, '#e9e1d4');
    cutBand(ctx, -W.shaftOut, -0.9, -W.shaftIn, yTop, '#e7e0d4');
    cutBand(ctx, W.shaftIn, -0.9, W.shaftOut, yTop, '#e7e0d4');
  };

  // ---------------- 昇降路 ----------------
  W.drawShaft = function (ctx, t, carY, doorLight, sheaveA) {
    const x0 = -W.shaftIn, x1 = W.shaftIn, zb = W.shaftBack;
    const yb = -0.9, yt = W.TOWER;
    const cr = G.rectZ(x0, yb, x1, yt, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(cr.x, cr.y, cr.w, cr.h); ctx.clip();
    drawShaftInner(ctx, t, carY, doorLight, sheaveA, x0, x1, zb, yb, yt);
    ctx.restore();
  };
  function drawShaftInner(ctx, t, carY, doorLight, sheaveA, x0, x1, zb, yb, yt) {
    // 奥の壁
    T.fillRectZ(ctx, T.concrete, x0, yb, x1, yt, zb, 130);
    // 側壁
    for (const x of [x0, x1]) {
      const q = G.quadX(x, yb, yt, 0, zb);
      T.fillPolyPat(ctx, q, T.concrete, zb * 0.5, 130);
      G.fillPts(ctx, q, 'rgba(0,0,0,0.25)');
      // ガイドレール
      const a = P(x + (x < 0 ? 0.03 : -0.03), yb, zb * 0.5), b = P(x + (x < 0 ? 0.03 : -0.03), yt, zb * 0.5);
      ctx.strokeStyle = '#4c4e52'; ctx.lineWidth = Math.max(2, a.s * 0.04);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(220,224,230,0.35)'; ctx.lineWidth = Math.max(1, a.s * 0.012);
      ctx.beginPath(); ctx.moveTo(a.x + 1, a.y); ctx.lineTo(b.x + 1, b.y); ctx.stroke();
      // ブラケット
      for (let y = 0.6; y < yt; y += 1.4) {
        const q2 = G.quadX(x, y, y + 0.1, zb * 0.35, zb * 0.65);
        G.fillPts(ctx, q2, '#5a5c60');
      }
    }
    // 各階の乗り場ドア（右壁）
    for (let lv = 0; lv <= 3; lv++) {
      const y = lv * W.FH;
      const q = G.quadX(x1, y, y + 2.0, 0.22, 1.05);
      G.fillPts(ctx, q, '#3a3c40');
      const glow = lv === 3 ? doorLight : 0.15;
      ctx.strokeStyle = `rgba(255,236,190,${0.25 + glow * 0.75})`;
      ctx.lineWidth = Math.max(1, G.sc(0.5) * 0.012);
      G.path(ctx, q); ctx.stroke();
      // 敷居
      G.fillPts(ctx, G.quadY(x1 - 0.06, x1, y, 0.22, 1.05), '#9a9c9e');
    }
    // 屋上階の扉の隙間から漏れる光
    if (doorLight > 0) {
      const p = P(x1, W.ROOF + 1.0, 0.6);
      G.glow(ctx, p.x, p.y, p.s * 1.6, [255, 240, 200], 0.35 * doorLight);
    }
    // 天井（塔屋の天井）と巻上機の綱車
    const ceil = G.quadY(x0, x1, yt, 0, zb);
    if (C.y < yt) G.fillPts(ctx, ceil, '#55524c');
    const sp = P(0, yt - 0.35, zb * 0.5);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.fillStyle = '#2e3034'; ctx.beginPath(); ctx.arc(0, 0, sp.s * 0.26, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a8e94'; ctx.lineWidth = sp.s * 0.03;
    ctx.beginPath(); ctx.arc(0, 0, sp.s * 0.22, 0, 7); ctx.stroke();
    ctx.rotate(sheaveA);
    for (let i = 0; i < 5; i++) {
      ctx.rotate(Math.PI * 2 / 5);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sp.s * 0.2, 0); ctx.stroke();
    }
    ctx.fillStyle = '#c8a028'; ctx.beginPath(); ctx.arc(0, 0, sp.s * 0.05, 0, 7); ctx.fill();
    ctx.restore();
    // ロープ
    const top = carY + W.carRoof + 0.18;
    ctx.strokeStyle = '#2a2a2c'; ctx.lineWidth = Math.max(1.2, sp.s * 0.014);
    for (const dx of [-0.06, 0, 0.06]) {
      const a = P(dx, top, zb * 0.5), b = P(dx + 0.2 * Math.sign(dx || 1) * 0, yt - 0.35, zb * 0.5);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // ピット
    if (C.y - 3 < yb + 0.5) {
      G.fillPts(ctx, G.quadY(x0, x1, yb, 0, zb), '#3a3834');
      const bf = P(0, yb, zb * 0.5);
      ctx.fillStyle = '#c8a020';
      ctx.fillRect(bf.x - bf.s * 0.15, bf.y - bf.s * 0.35, bf.s * 0.3, bf.s * 0.35);
      ctx.fillStyle = '#222';
      for (let i = 0; i < 3; i++) ctx.fillRect(bf.x - bf.s * 0.15, bf.y - bf.s * (0.3 - i * 0.1), bf.s * 0.3, bf.s * 0.03);
    }
  }
})();
