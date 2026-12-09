'use strict';
// ---------------------------------------------------------------
//  庭：芝生・フェンス・庭木・花壇・おもちゃ・スズメ・チョウ
// ---------------------------------------------------------------
const Garden = (function () {
  const FENCE_Z = 4.8, FENCE_H = 1.8, FX0 = -8.5, FX1 = 8.5;
  let fenceTex, tuftSprites = [], cloverSprite, treeLayers = null;
  const tufts = [];
  const tulips = [];

  function makeFence() {
    const PX = 100, W = (FX1 - FX0) * PX, H = FENCE_H * PX;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    const rng = rngOf(31);
    // すき間の奥（道路・影）
    g.fillStyle = 'rgb(52,46,40)'; g.fillRect(0, 0, W, H);
    // 柱（板のうしろ）
    for (let x = 0; x <= W; x += 1.8 * PX) { g.fillStyle = 'rgb(70,58,48)'; g.fillRect(x - 6, 0, 12, H); }
    const n = 13, gap = 2.2;
    const sh = (H - 14 - gap * n) / n;
    for (let i = 0; i < n; i++) {
      const y = 14 + i * (sh + gap);
      const base = [156 + rng() * 14, 108 + rng() * 10, 70 + rng() * 8];
      const gr = g.createLinearGradient(0, y, 0, y + sh);
      gr.addColorStop(0, cs(addc(base, 26))); gr.addColorStop(0.18, cs(addc(base, 8))); gr.addColorStop(0.8, cs(base)); gr.addColorStop(1, cs(scalec(base, 0.72)));
      g.fillStyle = gr; g.fillRect(0, y, W, sh);
      // 木目
      g.strokeStyle = cs(scalec(base, 0.78), 0.45); g.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        const yy = y + 2 + rng() * (sh - 4), ph = rng() * 10;
        for (let x = 0; x <= W; x += 20) { const q = yy + Math.sin(x / (60 + k * 17) + ph) * 1.6; x ? g.lineTo(x, q) : g.moveTo(x, q); }
        g.stroke();
      }
      // 板のつなぎ目
      for (let x = (i % 2) * 0.9 * PX; x < W; x += 1.8 * PX) { g.fillStyle = 'rgba(60,40,28,0.5)'; g.fillRect(x - 1, y, 2, sh); g.fillStyle = 'rgba(80,60,40,0.8)'; g.beginPath(); g.arc(x + 10, y + sh / 2, 1.6, 0, TAU); g.arc(x - 10, y + sh / 2, 1.6, 0, TAU); g.fill(); }
    }
    // 笠木
    const cg = g.createLinearGradient(0, 0, 0, 14);
    cg.addColorStop(0, 'rgb(196,150,104)'); cg.addColorStop(1, 'rgb(118,82,56)');
    g.fillStyle = cg; g.fillRect(0, 0, W, 14);
    return c;
  }

  function makeTuft(seed, dense, hue) {
    const W = 64, H = 56, c = makeCanvas(W, H), g = c.getContext('2d');
    const rng = rngOf(seed);
    const n = dense ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (rng() - 0.5) * W * 0.7, h = H * (0.45 + rng() * 0.55);
      const bend = (rng() - 0.5) * 22;
      const lit = rng();
      const col = mixc([64, 104, 42], [150, 196, 88], lit * 0.8 + hue * 0.2);
      g.fillStyle = cs(col);
      g.beginPath();
      g.moveTo(x - 2.2, H);
      g.quadraticCurveTo(x - 1 + bend * 0.3, H - h * 0.5, x + bend, H - h);
      g.quadraticCurveTo(x + 1 + bend * 0.3, H - h * 0.5, x + 2.2, H);
      g.closePath(); g.fill();
    }
    return c;
  }
  function makeClover() {
    const c = makeCanvas(32, 32), g = c.getContext('2d');
    const gr = g.createRadialGradient(13, 12, 1, 16, 16, 10);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#eef0e6'); gr.addColorStop(1, 'rgba(220,226,210,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(16, 16, 10, 0, TAU); g.fill();
    return c;
  }

  // 庭木（ハナミズキ風の丸い木）: 3層に分けて揺らす
  function makeTree() {
    const PX = 90, W = 4.6 * PX, H = 5.4 * PX;
    const layers = [makeCanvas(W, H), makeCanvas(W, H), makeCanvas(W, H)];
    const rng = rngOf(909);
    // 幹と枝
    const tg = layers[0].getContext('2d');
    const trunk = (x0, y0, x1, y1, w0, w1) => {
      const ang = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
      const ox0 = Math.cos(ang) * w0 / 2, oy0 = Math.sin(ang) * w0 / 2, ox1 = Math.cos(ang) * w1 / 2, oy1 = Math.sin(ang) * w1 / 2;
      const gr = tg.createLinearGradient(x0 - ox0, y0 - oy0, x0 + ox0, y0 + oy0);
      gr.addColorStop(0, '#9a7a5e'); gr.addColorStop(0.45, '#6e5440'); gr.addColorStop(1, '#3e2e22');
      tg.fillStyle = gr;
      tg.beginPath(); tg.moveTo(x0 - ox0, y0 - oy0); tg.lineTo(x1 - ox1, y1 - oy1); tg.lineTo(x1 + ox1, y1 + oy1); tg.lineTo(x0 + ox0, y0 + oy0); tg.closePath(); tg.fill();
    };
    const bx = W / 2, by = H;
    trunk(bx, by, bx - 4, H - 2.2 * PX, 26, 18);
    trunk(bx - 4, H - 2.2 * PX, bx - 70, H - 3.6 * PX, 14, 6);
    trunk(bx - 4, H - 2.2 * PX, bx + 60, H - 3.9 * PX, 14, 6);
    trunk(bx - 4, H - 2.2 * PX, bx + 6, H - 4.4 * PX, 15, 6);
    // 葉
    const base = [86, 132, 62];
    for (let L = 0; L < 3; L++) {
      const g = L === 0 ? tg : layers[L].getContext('2d');
      const n = L === 0 ? 260 : L === 1 ? 300 : 220;
      for (let i = 0; i < n; i++) {
        const a = rng() * TAU, rr = Math.pow(rng(), 0.6);
        const x = W / 2 + Math.cos(a) * rr * W * 0.46, y = H - 3.45 * PX + Math.sin(a) * rr * 1.55 * PX;
        let lit = sat(0.5 - (x - W / 2) / W * 1.1 - (y - (H - 3.45 * PX)) / (1.6 * PX) * 0.45 + (rng() - 0.5) * 0.35);
        if (L === 0) lit *= 0.55;
        if (L === 2) lit = sat(lit + 0.12);
        const col = lit > 0.5 ? mixc(base, [196, 226, 120], (lit - 0.5) * 1.5) : mixc(scalec(base, 0.5), base, lit * 2);
        const r = (L === 2 ? 9 : 12) + rng() * 14;
        g.fillStyle = cs(col, 0.92);
        g.beginPath(); g.ellipse(x, y, r, r * 0.8, rng() * 3, 0, TAU); g.fill();
        // 小さな葉っぱ
        g.fillStyle = cs(addc(col, 18), 0.8);
        for (let q = 0; q < 3; q++) { g.beginPath(); g.ellipse(x + (rng() - 0.5) * r * 1.4, y + (rng() - 0.5) * r * 1.2, 3.5, 2, rng() * 3, 0, TAU); g.fill(); }
      }
    }
    return { layers, wM: 4.6, hM: 5.4 };
  }

  function init() {
    fenceTex = makeFence();
    for (let i = 0; i < 6; i++) tuftSprites.push(makeTuft(100 + i, i % 2 === 0, i / 6));
    cloverSprite = makeClover();
    treeLayers = makeTree();
    const rng = rngOf(2024);
    for (let i = 0; i < 520; i++) {
      const z = lerp(-7.5, 4.6, Math.pow(rng(), 1.25));
      const x = (rng() - 0.5) * (6 + (z + 8) * 0.9);
      const r = Math.hypot(x, z);
      if (r < 1.25) continue;
      tufts.push({ x, z, s: 0.16 + rng() * 0.14, v: (rng() * tuftSprites.length) | 0, ph: rng() * 10, clover: rng() < 0.07 });
    }
    tufts.sort((a, b) => b.z - a.z);
    const cols = [[226, 46, 52], [250, 206, 46], [246, 130, 168], [250, 250, 246], [244, 120, 40]];
    for (let i = 0; i < 34; i++) {
      const left = i < 24;
      const x = left ? lerp(-4.9, -1.75, rng()) : lerp(1.75, 2.75, rng());
      tulips.push({ x, z: 4.25 + rng() * 0.35, h: 0.32 + rng() * 0.14, c: cols[(rng() * cols.length) | 0], ph: rng() * 10 });
    }
    tulips.sort((a, b) => b.z - a.z);
    initBirds();
  }

  // ---------- 芝生 ----------
  function drawLawn(ctx, time) {
    const far = proj(0, 0, FENCE_Z).y, nearY = proj(0, 0, -5).y;
    const g = ctx.createLinearGradient(0, far, 0, Math.max(far + 1, nearY));
    g.addColorStop(0, cs([136, 172, 86]));
    g.addColorStop(0.5, cs([110, 156, 70]));
    g.addColorStop(1, cs([86, 136, 56]));
    const sp = fillPoly(ctx, [[FX0, 0, -14], [FX1, 0, -14], [FX1, 0, FENCE_Z], [FX0, 0, FENCE_Z]], g);
    // 刈り込みの縞
    for (let i = 0; i < 17; i++) {
      if (i % 2) continue;
      const x0 = FX0 + i, x1 = x0 + 1;
      fillPoly(ctx, [[x0, 0, -14], [x1, 0, -14], [x1, 0, FENCE_Z], [x0, 0, FENCE_Z]], 'rgba(255,255,220,0.045)');
    }
    // トランポリンの下のすり減り
    for (let k = 0; k < 4; k++) {
      const R = 1.45 - k * 0.22, pts = [];
      for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; pts.push([0.15 + Math.cos(a) * R, 0, 0.1 + Math.sin(a) * R * 0.92]); }
      fillPoly(ctx, pts, 'rgba(150,124,78,0.16)');
    }
    // フェンスの根元の影
    fillPoly(ctx, [[FX0, 0, FENCE_Z - 0.5], [FX1, 0, FENCE_Z - 0.5], [FX1, 0, FENCE_Z], [FX0, 0, FENCE_Z]], 'rgba(30,50,20,0.22)');
    // 花壇の土
    for (const b of [[-5.0, -1.6], [1.6, 2.9]]) {
      fillPoly(ctx, [[b[0], 0, 4.05], [b[1], 0, 4.05], [b[1], 0, FENCE_Z], [b[0], 0, FENCE_Z]], cs([104, 76, 54]));
    }
  }

  // 芝の房（トランポリンより奥か手前かで分けて描く）
  function drawTufts(ctx, time, zMin, zMax, wind) {
    const dpr = Cam.dpr;
    for (const t of tufts) {
      if (t.z < zMin || t.z >= zMax) continue;
      proj(t.x, 0, t.z);
      const s = _P.s;
      const w = t.s * 1.5 * s, h = t.s * s;
      if (w < 1.2) continue;
      if (_P.x < -w || _P.x > Cam.W + w || _P.y < -h || _P.y > Cam.H + h) continue;
      const skew = Math.sin(time * 1.7 + t.ph + t.x * 0.4) * 0.12 + wind * 0.2;
      ctx.setTransform(dpr * w, 0, dpr * skew * h, dpr * h, dpr * _P.x, dpr * _P.y);
      if (t.clover) ctx.drawImage(cloverSprite, -0.16, -0.3, 0.32, 0.3); else ctx.drawImage(tuftSprites[t.v], -0.5, -1, 1, 1);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---------- フェンス・庭木・花 ----------
  function drawFence(ctx) {
    proj(FX0, FENCE_H, FENCE_Z); const x0 = _P.x, y0 = _P.y;
    proj(FX1, 0, FENCE_Z); const x1 = _P.x, y1 = _P.y;
    ctx.drawImage(fenceTex, x0, y0, x1 - x0, y1 - y0);
  }
  function drawGardenTree(ctx, time) {
    const tx = 3.45, tz = 3.7;
    proj(tx, 0, tz); const bx = _P.x, by = _P.y, s = _P.s;
    const w = treeLayers.wM * s, h = treeLayers.hM * s;
    const sw1 = Math.sin(time * 0.9) * 0.025 + Math.sin(time * 2.3) * 0.008;
    const sw2 = Math.sin(time * 1.1 + 0.6) * 0.035 + Math.sin(time * 2.9) * 0.01;
    ctx.drawImage(treeLayers.layers[0], bx - w / 2, by - h, w, h);
    ctx.drawImage(treeLayers.layers[1], bx - w / 2 + sw1 * s, by - h + Math.abs(sw1) * s * 0.3, w, h);
    ctx.drawImage(treeLayers.layers[2], bx - w / 2 + sw2 * s, by - h + Math.abs(sw2) * s * 0.3, w, h);
  }
  function drawBedEdge(ctx) {
    for (const b of [[-5.0, -1.6], [1.6, 2.9]]) {
      // レンガの縁どり
      const pts = [[b[0], 0, 4.05], [b[1], 0, 4.05], [b[1], 0.13, 4.05], [b[0], 0.13, 4.05]];
      const sp = fillPoly(ctx, pts, cs([168, 92, 70]));
      if (!sp) continue;
      ctx.strokeStyle = 'rgba(230,210,190,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = b[0] + 0.22; x < b[1]; x += 0.22) { proj(x, 0, 4.05); const a = _P.y; ctx.moveTo(_P.x, a); proj(x, 0.13, 4.05); ctx.lineTo(_P.x, _P.y); }
      proj(b[0], 0.065, 4.05); ctx.moveTo(_P.x, _P.y); proj(b[1], 0.065, 4.05); ctx.lineTo(_P.x, _P.y);
      ctx.stroke();
      if (Cam.y > 0.13) fillPoly(ctx, [[b[0], 0.13, 4.0], [b[1], 0.13, 4.0], [b[1], 0.13, 4.1], [b[0], 0.13, 4.1]], cs([196, 120, 92]));
    }
  }
  function drawTulips(ctx, time) {
    for (const t of tulips) {
      proj(t.x, 0, t.z); const bx = _P.x, by = _P.y, s = _P.s;
      if (bx < -30 || bx > Cam.W + 30) continue;
      const sway = Math.sin(time * 1.4 + t.ph) * 0.035 + Math.sin(time * 3.1 + t.ph * 2) * 0.01;
      const hx = bx + sway * s, hy = by - t.h * s;
      // 葉
      ctx.fillStyle = cs([84, 140, 72]);
      for (const sd of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + sd * 0.09 * s, by - 0.12 * s, bx + sd * (0.06 + sway * 0.5) * s, by - 0.22 * s);
        ctx.quadraticCurveTo(bx + sd * 0.015 * s, by - 0.1 * s, bx, by);
        ctx.fill();
      }
      // 茎
      ctx.strokeStyle = cs([96, 150, 70]); ctx.lineWidth = Math.max(1, 0.012 * s);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx, by - t.h * 0.5 * s, hx, hy); ctx.stroke();
      // 花
      const r = 0.042 * s;
      const gr = ctx.createLinearGradient(hx - r, hy - r * 1.4, hx + r, hy + r);
      gr.addColorStop(0, cs(addc(t.c, 30))); gr.addColorStop(0.55, cs(t.c)); gr.addColorStop(1, cs(scalec(t.c, 0.7)));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(hx - r, hy - r * 1.35);
      ctx.quadraticCurveTo(hx - r * 0.5, hy - r * 0.9, hx, hy - r * 1.45);
      ctx.quadraticCurveTo(hx + r * 0.5, hy - r * 0.9, hx + r, hy - r * 1.35);
      ctx.quadraticCurveTo(hx + r * 1.15, hy + r * 0.2, hx, hy + r * 0.35);
      ctx.quadraticCurveTo(hx - r * 1.15, hy + r * 0.2, hx - r, hy - r * 1.35);
      ctx.fill();
    }
  }
  function drawSandals(ctx) {
    for (const sd of [[-2.05, -1.35, 0.25], [-1.82, -1.5, -0.15]]) {
      proj(sd[0], 0, sd[1]); const x = _P.x, y = _P.y, s = _P.s;
      ctx.save(); ctx.translate(x, y); ctx.rotate(sd[2]);
      ctx.fillStyle = 'rgba(30,50,20,0.25)'; ctx.beginPath(); ctx.ellipse(0.02 * s, 0.006 * s, 0.11 * s, 0.035 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = cs([238, 108, 150]); ctx.beginPath(); ctx.ellipse(0, 0, 0.1 * s, 0.028 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = cs([255, 170, 200]); ctx.beginPath(); ctx.ellipse(-0.01 * s, -0.008 * s, 0.085 * s, 0.017 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = cs([200, 70, 120]); ctx.lineWidth = Math.max(1, 0.018 * s);
      ctx.beginPath(); ctx.ellipse(-0.03 * s, -0.02 * s, 0.04 * s, 0.03 * s, 0, Math.PI, TAU); ctx.stroke();
      ctx.restore();
    }
  }
  function drawBall(ctx, time) {
    proj(2.35, 0.12, -1.05); const x = _P.x, y = _P.y, s = _P.s, r = 0.12 * s;
    ctx.fillStyle = 'rgba(30,50,20,0.28)'; ctx.beginPath(); ctx.ellipse(x + r * 0.6, y + r * 0.95, r * 1.25, r * 0.3, 0, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
    g.addColorStop(0, '#ff9a8a'); g.addColorStop(0.5, '#e8443c'); g.addColorStop(1, '#8c1e1e');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,230,0.8)'; ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.98, r * 0.35, -0.3, 0, TAU); ctx.stroke();
  }
  function drawCan(ctx) {
    proj(2.25, 0, 4.0); const x = _P.x, y = _P.y, s = _P.s;
    ctx.fillStyle = cs([70, 160, 110]);
    const w = 0.2 * s, h = 0.22 * s;
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, '#7fd0a0'); g.addColorStop(0.5, '#3f9e6c'); g.addColorStop(1, '#286b48');
    ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.strokeStyle = '#3f9e6c'; ctx.lineWidth = Math.max(1, 0.03 * s);
    ctx.beginPath(); ctx.moveTo(x + w / 2, y - h * 0.3); ctx.lineTo(x + w * 1.4, y - h * 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - w * 0.1, y - h, w * 0.4, Math.PI, TAU); ctx.stroke();
  }

  // ---------- スズメ ----------
  const birds = [];
  function initBirds() {
    const spots = [[-2.4, -0.6], [2.6, 0.9], [-2.9, 1.8]];
    for (let i = 0; i < 3; i++) {
      birds.push({ x: spots[i][0], y: 0, z: spots[i][1], home: spots[i], state: 'ground', t: 0, next: 1 + i, dir: i % 2 ? 1 : -1, peck: 0, hop: 0, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0, sx: 0, sy: 0, sz: 0, dur: 1, away: 0 });
    }
  }
  function scareBirds() {
    for (const b of birds) {
      if (b.state !== 'ground') continue;
      b.state = 'fly'; b.t = 0; b.sx = b.x; b.sy = b.y; b.sz = b.z;
      b.tx = 6.5 + Math.random() * 2.5; b.ty = 5.6; b.tz = Town.xRoadZ(0) + 2.85;
      b.dur = 1.6 + Math.random() * 0.5; b.dir = b.tx > b.x ? 1 : -1; b.away = 9 + Math.random() * 8;
    }
  }
  function updateBirds(dt) {
    for (const b of birds) {
      b.t += dt;
      if (b.state === 'ground') {
        b.next -= dt;
        b.peck = Math.max(0, b.peck - dt * 3);
        if (b.hop > 0) { b.hop -= dt * 4; }
        if (b.next <= 0) {
          if (Math.random() < 0.55) { b.peck = 1; b.next = 0.5 + Math.random() * 1.2; }
          else {
            const nx = b.home[0] + (Math.random() - 0.5) * 1.2, nz = b.home[1] + (Math.random() - 0.5) * 1.0;
            if (Math.hypot(nx, nz) > 1.85) { b.dir = nx > b.x ? 1 : -1; b.x = nx; b.z = nz; b.hop = 1; }
            b.next = 0.4 + Math.random() * 1.4;
          }
        }
      } else if (b.state === 'fly' || b.state === 'return') {
        const u = sat(b.t / b.dur);
        b.x = lerp(b.sx, b.tx, u); b.z = lerp(b.sz, b.tz, u);
        b.y = lerp(b.sy, b.ty, u) + Math.sin(u * Math.PI) * 1.2;
        if (u >= 1) { b.state = b.state === 'fly' ? 'perch' : 'ground'; b.t = 0; b.y = b.ty; b.next = 1; }
      } else if (b.state === 'perch') {
        b.away -= dt;
        if (b.away <= 0) {
          b.state = 'return'; b.t = 0; b.sx = b.x; b.sy = b.y; b.sz = b.z;
          b.tx = b.home[0] + (Math.random() - 0.5) * 0.6; b.ty = 0; b.tz = b.home[1]; b.dur = 1.8; b.dir = b.tx > b.x ? 1 : -1;
        }
      }
    }
  }
  function drawSparrow(ctx, b, time) {
    const flying = b.state === 'fly' || b.state === 'return';
    const hop = b.hop > 0 ? Math.sin(b.hop * Math.PI) * 0.05 : 0;
    proj(b.x, b.y + hop, b.z);
    if (_P.z < 0.5) return;
    const s = _P.s, x = _P.x, y = _P.y;
    if (x < -40 || x > Cam.W + 40 || y < -40 || y > Cam.H + 40) return;
    const k = 0.145 * s;
    if (k < 1.5) return;
    if (b.state === 'ground') {
      ctx.fillStyle = 'rgba(30,50,20,0.25)'; ctx.beginPath(); ctx.ellipse(x + k * 0.2, y, k * 0.45, k * 0.1, 0, 0, TAU); ctx.fill();
    }
    ctx.save(); ctx.translate(x, y); ctx.scale(b.dir * k, k);
    const peck = b.peck > 0 ? Math.sin(b.peck * Math.PI) : 0;
    // 尾
    ctx.fillStyle = '#5a4030';
    ctx.beginPath(); ctx.moveTo(-0.25, -0.38); ctx.lineTo(-0.62, -0.5 + (flying ? 0.12 : 0)); ctx.lineTo(-0.58, -0.4); ctx.lineTo(-0.22, -0.3); ctx.closePath(); ctx.fill();
    // 体
    const g = ctx.createLinearGradient(0, -0.7, 0, -0.12);
    g.addColorStop(0, '#8a6244'); g.addColorStop(0.55, '#a88a6e'); g.addColorStop(1, '#ddd0bc');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -0.4, 0.32, 0.24, -0.15, 0, TAU); ctx.fill();
    // 頭
    ctx.save(); ctx.translate(0.24, -0.6 + peck * 0.25); ctx.rotate(peck * 0.9);
    ctx.fillStyle = '#7a4a2c'; ctx.beginPath(); ctx.arc(0, 0, 0.17, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2ece0'; ctx.beginPath(); ctx.ellipse(0.02, 0.06, 0.13, 0.08, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0.04, 0.07, 0.035, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0.09, -0.02, 0.03, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a3a3a'; ctx.beginPath(); ctx.moveTo(0.15, -0.01); ctx.lineTo(0.27, 0.03); ctx.lineTo(0.15, 0.06); ctx.fill();
    ctx.restore();
    // のど
    ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.ellipse(0.27, -0.45 + peck * 0.2, 0.05, 0.07, 0, 0, TAU); ctx.fill();
    // 翼
    if (flying) {
      const f = Math.sin(time * 38 + b.x);
      ctx.fillStyle = '#6e4c34';
      ctx.beginPath(); ctx.moveTo(-0.05, -0.5); ctx.quadraticCurveTo(-0.15, -0.5 - f * 0.55, -0.4, -0.55 - f * 0.6); ctx.quadraticCurveTo(-0.1, -0.42, 0.12, -0.45); ctx.fill();
    } else {
      ctx.fillStyle = '#6a4630';
      ctx.beginPath(); ctx.ellipse(-0.06, -0.44, 0.22, 0.13, -0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(240,230,210,0.7)'; ctx.lineWidth = 0.03;
      ctx.beginPath(); ctx.moveTo(-0.2, -0.47); ctx.lineTo(0.06, -0.43); ctx.stroke();
      // 足
      ctx.strokeStyle = '#8a6a58'; ctx.lineWidth = 0.035;
      ctx.beginPath(); ctx.moveTo(0.02, -0.2); ctx.lineTo(0.0, 0); ctx.moveTo(0.1, -0.2); ctx.lineTo(0.12, 0); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- モンシロチョウ ----------
  const fly = { x: -2, y: 0.6, z: 3.5 };
  function updateButterfly(time) {
    const t = time * 0.23;
    fly.x = -1.2 + Math.sin(t * 1.3) * 2.6 + Math.sin(t * 3.1) * 0.5;
    fly.z = 2.4 + Math.sin(t * 0.9 + 1) * 1.6 + Math.cos(t * 2.3) * 0.3;
    fly.y = 0.75 + Math.sin(t * 2.2) * 0.35 + Math.abs(Math.sin(time * 4.1)) * 0.12;
    if (Math.hypot(fly.x, fly.z) < 1.8) fly.y += 0.6;
  }
  function drawButterfly(ctx, time) {
    proj(fly.x, fly.y, fly.z);
    const s = _P.s, x = _P.x, y = _P.y, k = 0.05 * s;
    if (k < 1) return;
    const f = Math.abs(Math.sin(time * 15));
    ctx.save(); ctx.translate(x, y);
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.scale(sd * (0.25 + 0.75 * f), 1);
      ctx.fillStyle = 'rgba(250,250,244,0.95)';
      ctx.beginPath(); ctx.ellipse(k * 0.55, -k * 0.35, k * 0.6, k * 0.45, -0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(k * 0.45, k * 0.3, k * 0.42, k * 0.36, 0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(90,90,90,0.8)'; ctx.beginPath(); ctx.arc(k * 0.95, -k * 0.6, k * 0.12, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#333'; ctx.fillRect(-k * 0.06, -k * 0.5, k * 0.12, k * 1.0);
    ctx.restore();
  }

  // 庭の立体物を描画リストへ
  function collect(list, time) {
    list.push({ d: depthOf(0, 1, FENCE_Z), f: (ctx) => drawFence(ctx) });
    list.push({ d: depthOf(3.45, 1.5, 3.7), f: (ctx) => drawGardenTree(ctx, time) });
    list.push({ d: depthOf(0, 0.1, 4.05), f: (ctx) => { drawBedEdge(ctx); drawTulips(ctx, time); } });
    list.push({ d: depthOf(2.25, 0.1, 4.0) - 0.2, f: (ctx) => drawCan(ctx) });
    list.push({ d: depthOf(-2, 0, -1.4), f: (ctx) => drawSandals(ctx) });
    list.push({ d: depthOf(2.35, 0.1, -1.05), f: (ctx) => drawBall(ctx, time) });
    for (const b of birds) list.push({ d: depthOf(b.x, b.y, b.z) - 0.05, f: (ctx) => drawSparrow(ctx, b, time) });
    list.push({ d: depthOf(fly.x, fly.y, fly.z), f: (ctx) => drawButterfly(ctx, time) });
  }

  return { init, drawLawn, drawTufts, collect, updateBirds, scareBirds, updateButterfly, FENCE_Z };
})();
