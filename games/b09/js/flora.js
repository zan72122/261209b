'use strict';
// ===== 花・草・シダ・チョウ・落ち葉 =====
const sprites = {};
const FLOWER_TYPES = ['daisy', 'dandelion', 'cosmos', 'nemophila', 'clover'];
const flowers = [];     // 草地の花
const tufts = [];       // 草むら
const ferns = [];       // シダ（手前の岸）
const butterflies = [];
const leaves = [];      // 舞い落ちる葉
const motes = [];       // 光の中のちり
const petals = [];      // 花びら・きらきら

function spriteCanvas(size, S, draw) {
  const px = Math.ceil(size * S * 2), c = makeCanvas(px, px), ctx = c.getContext('2d');
  ctx.setTransform(px / size, 0, 0, px / size, size / 2 * px / size, size / 2 * px / size);
  draw(ctx); return c;
}

function petalRing(ctx, n, len, wid, col1, col2, rot) {
  for (let i = 0; i < n; i++) {
    ctx.save(); ctx.rotate(rot + i * Math.PI * 2 / n);
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, col2); g.addColorStop(1, col1);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -wid, len, -wid * 0.15); ctx.quadraticCurveTo(len * 1.05, 0, len, wid * 0.15);
    ctx.quadraticCurveTo(len * 0.5, wid, 0, 0); ctx.fill();
    ctx.restore();
  }
}

function drawFlowerHead(ctx, type) {
  // 花の顔（斜め上から見たように少しつぶす）
  ctx.save(); ctx.scale(1, 0.78);
  if (type === 'daisy') {
    petalRing(ctx, 18, 11, 2.2, '#ffffff', '#e8e6dc', 0.1);
    disc(ctx, 3.6, '#f7c425', '#c98a10');
  } else if (type === 'dandelion') {
    petalRing(ctx, 22, 9.5, 1.6, '#ffd21f', '#f2a90c', 0); petalRing(ctx, 16, 6.5, 1.6, '#ffe14a', '#f0a20a', 0.2);
    disc(ctx, 2.4, '#f6b80e', '#d98d06');
  } else if (type === 'cosmos') {
    petalRing(ctx, 8, 12, 4.4, '#f48fb5', '#d8487e', 0.3);
    disc(ctx, 3, '#f5c330', '#b37a10');
  } else if (type === 'nemophila') {
    petalRing(ctx, 5, 8.5, 4.6, '#7db8f0', '#ffffff', 0);
    disc(ctx, 1.8, '#3a4f8a', '#1d2a52');
  } else { // clover（シロツメクサ）
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 40) * 7;
      ctx.fillStyle = i % 3 ? '#fbfbf4' : '#e7e5d6';
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, 1.8, 1.1, a, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
function disc(ctx, r, c1, c2) {
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
  g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
}
function drawBud(ctx, type) {
  const tip = { daisy: '#efeedd', dandelion: '#f1c22a', cosmos: '#d8578a', nemophila: '#86b4de', clover: '#eeeedd' }[type];
  const g = ctx.createLinearGradient(0, 5, 0, -7);
  g.addColorStop(0, '#5c8a35'); g.addColorStop(0.55, '#6f9a3e'); g.addColorStop(1, tip);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, 5); ctx.quadraticCurveTo(-5, 0, -1.2, -8); ctx.quadraticCurveTo(0, -9, 1.2, -8); ctx.quadraticCurveTo(5, 0, 0, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(40,70,25,0.5)'; ctx.lineWidth = 0.5;
  ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(-1, -5); ctx.moveTo(0, 5); ctx.lineTo(1.5, -5); ctx.stroke();
}

function buildSprites(S) {
  const k = Math.min(2.2, S);
  for (const t of FLOWER_TYPES) {
    sprites['open_' + t] = spriteCanvas(30, k * 1.4, c => drawFlowerHead(c, t));
    sprites['bud_' + t] = spriteCanvas(20, k * 1.4, c => drawBud(c, t));
  }
  // 草むら
  for (let i = 0; i < 4; i++) {
    sprites['tuft' + i] = spriteCanvas(40, k, c => {
      const r = mulberry32(300 + i); c.lineCap = 'round';
      for (let j = 0; j < 22; j++) {
        const x = (r() - 0.5) * 18, h = 8 + r() * 12, b = (r() - 0.5) * 10;
        c.strokeStyle = rgba(mixColor([55, 95, 32], [150, 185, 80], r()), 0.95); c.lineWidth = 1 + r() * 0.8;
        c.beginPath(); c.moveTo(x, 10); c.quadraticCurveTo(x + b * 0.3, 10 - h * 0.6, x + b, 10 - h); c.stroke();
      }
    });
  }
  // シダの葉（1枚）
  sprites.frond = spriteCanvas(120, k, c => {
    c.strokeStyle = '#3d6a26'; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(25, -18, 55, -10); c.stroke();
    for (let i = 1; i < 26; i++) {
      const t = i / 26, x = lerp(0, 55, t), y = -18 * 2 * t * (1 - t) * 0.9 - 10 * t * t;
      const L = 15 * Math.sin(Math.PI * (0.15 + t * 0.85)) + 2;
      for (const sd of [-1, 1]) {
        const g = c.createLinearGradient(x, y, x + 3, y + sd * L);
        g.addColorStop(0, '#3f7a2a'); g.addColorStop(1, sd < 0 ? '#86b24c' : '#5d913a');
        c.fillStyle = g;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 4, y + sd * L * 0.5, x + 2.5, y + sd * L); c.quadraticCurveTo(x - 0.5, y + sd * L * 0.5, x + 1.8, y); c.fill();
      }
    }
  });
}

function initFlora() {
  // 花：草地に散らばす（奥は小さく）
  for (let i = 0; i < 340; i++) {
    const y = 445 + Math.pow(rand(), 0.85) * 560, x = rr(rightEdge(y) + 22 * depthS(y), W + 10);
    if (x > W + 5) continue;
    const clump = fbm(x * 0.006, y * 0.01, 2);
    const type = FLOWER_TYPES[clamp(Math.floor((clump + 0.5) * 5 + rand() * 1.5), 0, 4)];
    addFlower(x, y, type, 0);
  }
  for (let i = 0; i < 160; i++) {
    const y = 450 + Math.pow(rand(), 0.8) * 560, x = rr(rightEdge(y) + 10, W + 10);
    tufts.push({ x, y, k: (rand() * 4) | 0, ph: rand() * 6, s: rr(0.8, 1.4) });
  }
  // 手前の岸の草むら
  for (let i = 0; i < 70; i++) {
    const y = 450 + rand() * 560, x = rr(-10, leftEdge(y) - 10);
    tufts.push({ x, y, k: (rand() * 4) | 0, ph: rand() * 6, s: rr(0.7, 1.2) });
  }
  // シダ（どうぶつが隠れる茂み）
  const fernSpots = [[300, 640, 1.0], [150, 610, 0.9], [420, 600, 0.8], [95, 760, 1.25], [250, 820, 1.25], [560, 960, 1.5], [30, 930, 1.5], [600, 560, 0.6], [1590, 955, 1.4]];
  for (const f of fernSpots) {
    const fronds = [];
    const n = 9 + (rand() * 4 | 0);
    for (let j = 0; j < n; j++) fronds.push({ a: -Math.PI * 0.95 + (j / (n - 1)) * Math.PI * 0.9 + rr(-0.1, 0.1), l: rr(0.8, 1.15), ph: rand() * 6 });
    ferns.push({ x: f[0], y: f[1], s: f[2] * depthS(f[1]), fronds, shake: 0 });
  }
  for (let i = 0; i < 50; i++) motes.push({ x: rr(900, 1600), y: rr(150, 900), ph: rand() * 6, sp: rr(4, 10) });
}

function addFlower(x, y, type, delayGrow) {
  const f = { x, y, type, s: depthS(y) * rr(0.8, 1.15), h: rr(14, 30), ph: rand() * 6, bloom: 0, bloomAt: -1, bounce: 0,
    lean: rr(-0.25, 0.25), grow: delayGrow ? 0 : 1, growAt: delayGrow || 0 };
  flowers.push(f); return f;
}

function windAt(x, t) { return Math.sin(t * 1.1 + x * 0.006) * 0.6 + Math.sin(t * 2.7 + x * 0.02) * 0.25 + noise2(t * 0.3, x * 0.002) * 0.6; }

function updateFlora(dt, t, sunAmt) {
  for (const f of flowers) {
    if (f.bloomAt >= 0 && t >= f.bloomAt) f.bloom = Math.min(1, f.bloom + dt / 0.9);
    if (f.growAt > 0 && t >= f.growAt) f.grow = Math.min(1, f.grow + dt / 1.2);
    f.bounce *= Math.pow(0.04, dt);
  }
  for (const fe of ferns) fe.shake *= Math.pow(0.08, dt);
  for (let i = leaves.length - 1; i >= 0; i--) {
    const l = leaves[i];
    if (l.state === 0) {
      l.vy = Math.min(l.vy + 30 * dt, 38); l.y += l.vy * dt; l.x += (Math.sin(t * 1.7 + l.ph) * 30 + windAt(l.x, t) * 12) * dt;
      l.rot += l.spin * dt; l.flip = Math.sin(t * 3 + l.ph);
      if (l.y >= l.gy) {
        if (inWater(l.x, l.y)) { floaters.push({ x: l.x, y: l.y, u: (l.x - streamCX(l.y)) / streamHW(l.y), rot: l.rot, spin: rr(-0.4, 0.4), size: l.size, col: l.col }); addRipple(l.x, l.y, 18); leaves.splice(i, 1); continue; }
        l.state = 1; l.life = 6;
      }
    } else { l.life -= dt; if (l.life <= 0) leaves.splice(i, 1); }
  }
  for (const b of butterflies) updateButterfly(b, dt, t);
  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i]; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.98; p.life -= dt; p.rot += p.spin * dt;
    if (p.life <= 0) petals.splice(i, 1);
  }
}

function spawnLeaf(x, y) {
  const gy = Math.max(y + 120, rr(470, 980));
  const col = rgba(pick([[110, 150, 50], [150, 170, 60], [200, 160, 50], [180, 110, 40], [90, 130, 45]]), 1);
  leaves.push({ x, y, vy: 0, gy, rot: rand() * 6, spin: rr(-2, 2), ph: rand() * 6, flip: 1, size: rr(5, 8), col, state: 0, life: 0 });
}

function drawFlower(ctx, f, t, sunAmt) {
  const g = f.grow; if (g <= 0) return;
  const s = f.s * (0.2 + 0.8 * easeOutBack(g));
  const sway = (windAt(f.x, t) * 0.09 + Math.sin(t * 9 + f.ph) * f.bounce * 0.3) + f.lean * 0.3;
  const h = f.h * s, tx = f.x + Math.sin(sway) * h, ty = f.y - Math.cos(sway) * h;
  ctx.strokeStyle = '#4f7f2e'; ctx.lineWidth = 1.2 * s;
  ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo(f.x, f.y - h * 0.5, tx, ty); ctx.stroke();
  // 葉
  ctx.fillStyle = '#5c8f36';
  ctx.beginPath(); ctx.ellipse(f.x + 3 * s, f.y - h * 0.25, 4 * s, 1.4 * s, -0.6, 0, Math.PI * 2); ctx.fill();
  const b = f.bloom, open = sprites['open_' + f.type], bud = sprites['bud_' + f.type];
  if (b < 1) {
    const bs = s * (1 - b * 0.4);
    ctx.globalAlpha = 1 - b;
    ctx.drawImage(bud, tx - 10 * bs, ty - 12 * bs, 20 * bs, 20 * bs);
  }
  if (b > 0) {
    const os = s * (0.25 + 0.75 * easeOutBack(b)) * (1 + f.bounce * 0.15);
    ctx.globalAlpha = Math.min(1, b * 2);
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(sway * 0.6);
    ctx.drawImage(open, -15 * os, -15 * os, 30 * os, 30 * os);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawTuft(ctx, tf, t) {
  const s = depthS(tf.y) * tf.s, sp = sprites['tuft' + tf.k];
  const sway = windAt(tf.x, t) * 0.06;
  ctx.save(); ctx.translate(tf.x, tf.y); ctx.transform(1, 0, sway, 1, 0, 0);
  ctx.drawImage(sp, -20 * s, -30 * s, 40 * s, 40 * s);
  ctx.restore();
}

function drawFern(ctx, fe, t) {
  const sp = sprites.frond;
  for (const fr of fe.fronds) {
    const a = fr.a + windAt(fe.x, t) * 0.04 + Math.sin(t * 1.3 + fr.ph) * 0.03 + Math.sin(t * 14 + fr.ph) * fe.shake * 0.12;
    ctx.save(); ctx.translate(fe.x, fe.y); ctx.rotate(a);
    const L = fr.l * fe.s * 1.35;
    if (Math.abs(a + Math.PI / 2) > Math.PI / 2) ctx.scale(1, -1);
    ctx.drawImage(sp, -60 * L, -60 * L, 120 * L, 120 * L);
    ctx.restore();
  }
}

function drawFallingLeaves(ctx) {
  for (const l of leaves) {
    const sc = l.state ? depthS(l.gy) : 0.6 + 0.6 * depthS(Math.max(l.y, 400));
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); ctx.scale(sc, sc * (l.state ? 0.5 : Math.abs(l.flip) * 0.8 + 0.2));
    ctx.globalAlpha = l.state ? Math.min(1, l.life / 2) : 1;
    drawLeafShape(ctx, l.size, l.col); ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---- チョウ ----
function spawnButterfly(x, y, kind) {
  butterflies.push({ x, y, vx: 0, vy: 0, tx: x, ty: y - 60, kind: kind || (rand() < 0.65 ? 'white' : 'yellow'), ph: rand() * 6,
    land: null, rest: 0, timer: rr(1, 3), z: 1 });
}
function updateButterfly(b, dt, t) {
  b.timer -= dt;
  if (b.land) {
    b.x = b.land.x + Math.sin(b.land.lean) * b.land.h * b.land.s; b.y = b.land.y - b.land.h * b.land.s - 3;
    if (b.timer <= 0) { b.land = null; b.timer = rr(2, 5); b.tx = rr(1100, 1580); b.ty = rr(430, 900); }
    return;
  }
  if (b.timer <= 0) {
    b.timer = rr(2, 5);
    if (rand() < 0.45 && flowers.length) {
      const f = pick(flowers); if (f.bloom > 0.9) { b.tx = f.x; b.ty = f.y - f.h * f.s; b.target = f; }
    } else { b.tx = rr(1080, 1580); b.ty = rr(420, 880); b.target = null; }
  }
  const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy) + 0.01;
  b.vx += (dx / d * 60 - b.vx) * dt * 1.5 + Math.sin(t * 5 + b.ph) * 40 * dt;
  b.vy += (dy / d * 60 - b.vy) * dt * 1.5 + Math.cos(t * 7.3 + b.ph) * 70 * dt;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.target && d < 6) { b.land = b.target; b.target = null; b.timer = rr(2, 5); }
}
function drawButterfly(ctx, b, t) {
  // 上から見たチョウ：羽を左右にひらいてはばたく
  const s = depthS(Math.min(b.y + 90, 1000)) * 1.25;
  const open = b.land ? 0.55 + 0.4 * Math.abs(Math.sin(t * 1.2 + b.ph)) : 0.12 + 0.88 * Math.abs(Math.sin(t * 13 + b.ph));
  const white = b.kind === 'white';
  const ang = b.land ? Math.sin(b.ph) * 0.3 : clamp(b.vx * 0.006, -0.6, 0.6);
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang); ctx.scale(s, s * 0.8);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side * open, 1);
    // 後ろばね
    ctx.fillStyle = white ? '#f4f3ea' : '#f3d64a';
    ctx.beginPath(); ctx.moveTo(0.5, 0); ctx.bezierCurveTo(4, 0, 7, 3, 5.5, 6); ctx.bezierCurveTo(4, 8, 1.5, 6, 0.5, 2); ctx.fill();
    if (!white) { ctx.strokeStyle = '#2a2418'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(4.5, 6.5); ctx.lineTo(5, 9.5); ctx.stroke();
      ctx.fillStyle = '#4a7ad0'; ctx.beginPath(); ctx.arc(4, 5, 0.8, 0, 7); ctx.fill(); }
    // 前ばね
    const g = ctx.createLinearGradient(0, 0, 9, -6);
    g.addColorStop(0, white ? '#e8e8de' : '#e9c635'); g.addColorStop(0.75, white ? '#fbfbf5' : '#f7dc55'); g.addColorStop(1, white ? '#8a8a86' : '#2a2418');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0.5, 0.5); ctx.bezierCurveTo(2, -5, 7, -8, 9.5, -6.5); ctx.bezierCurveTo(9.5, -3, 6, 0.5, 0.5, 1); ctx.fill();
    if (white) { ctx.fillStyle = '#3a3a38'; ctx.beginPath(); ctx.arc(5.2, -3, 0.85, 0, 7); ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(40,34,22,0.8)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(8, -6); ctx.moveTo(1, 0.3); ctx.lineTo(7.5, -2.5); ctx.stroke(); }
    ctx.restore();
  }
  ctx.fillStyle = '#2b2620'; ctx.beginPath(); ctx.ellipse(0, 0.5, 0.9, 4.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 0.4;
  ctx.beginPath(); ctx.moveTo(0, -3.5); ctx.lineTo(-1.8, -7); ctx.moveTo(0, -3.5); ctx.lineTo(1.8, -7); ctx.stroke();
  ctx.restore();
}

function burstSparkle(x, y, n, cols) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, sp = rr(30, 110);
    petals.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 60, g: 90, life: rr(0.8, 1.6), max: 1.6, rot: rand() * 6, spin: rr(-6, 6),
      col: pick(cols || ['#ffffff', '#ffe27a', '#f7a8c8', '#a9d4ff']), size: rr(2, 4) });
  }
}
function drawPetals(ctx) {
  for (const p of petals) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = clamp(p.life / 0.6, 0, 1);
    ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  ctx.globalAlpha = 1;
}
