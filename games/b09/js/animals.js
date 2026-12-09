'use strict';
// ===== どうぶつ（横向き・右向きで描く。足もとが原点） =====
function furBody(ctx, pts, light, base, dark, topY, botY) {
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  g.addColorStop(0, light); g.addColorStop(0.45, base); g.addColorStop(1, dark);
  ctx.fillStyle = g; ctx.beginPath(); pts(ctx); ctx.fill();
}
function qLeg(ctx, x, y, l1, l2, a, bend, w, col, paw, hind) {
  const kx = x + Math.sin(a) * l1, ky = y + Math.cos(a) * l1;
  const a2 = hind ? a - bend : a + bend * 0.6;
  const fx = kx + Math.sin(a2) * l2, fy = ky + Math.cos(a2) * l2;
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.stroke();
  ctx.lineWidth = w * 0.72; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
  if (paw) { ctx.strokeStyle = paw; ctx.lineWidth = w * 0.75; ctx.beginPath(); ctx.moveTo(lerp(kx, fx, 0.55), lerp(ky, fy, 0.55)); ctx.lineTo(fx, fy); ctx.stroke(); }
}
function eye(ctx, x, y, r, blink) {
  ctx.fillStyle = '#140e0a'; ctx.beginPath(); ctx.ellipse(x, y, r, r * blink, 0, 0, 7); ctx.fill();
  if (blink > 0.5) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.35, r * 0.32, 0, 7); ctx.fill(); }
}
function furStrokes(ctx, cx, cy, rx, ry, n, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 0.7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.sin(i * 7.3), x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 2.2 - 1, y + Math.sin(a) * 2.2); ctx.stroke();
  }
}
function blinkAt(t, ph) { return ((t + ph) % 3.7) < 0.13 ? 0.15 : 1; }

// ---- ノウサギ ----
function drawRabbit(ctx, a, t) {
  const m = a.move, hp = a.gaitHop || 0, st = 1 + hp * 0.25, br = Math.sin(t * 3 + a.ph) * 0.4;
  const eat = a.eat || 0, bl = blinkAt(t, a.ph);
  ctx.save(); ctx.scale(st, 1 - hp * 0.08);
  // 後ろ足（長い足）
  ctx.fillStyle = '#7b6248';
  ctx.beginPath(); ctx.ellipse(-8 - hp * 10, -3 + hp * 2, 11, 3.4, -hp * 0.5, 0, 7); ctx.fill();
  // 体
  furBody(ctx, c => { c.ellipse(-8, -15 + br * 0.3, 15, 13.5 + br * 0.3, 0, 0, 7); c.ellipse(6, -14 - eat * 2, 11, 10, -0.3 - eat * 0.4, 0, 7); }, '#b39272', '#94775a', '#6e5640', -30, 0);
  ctx.fillStyle = '#e6dccd'; ctx.beginPath(); ctx.ellipse(4, -7, 8, 5, 0, 0, 7); ctx.fill(); // 腹
  furStrokes(ctx, -8, -15, 15, 13.5, 30, 'rgba(80,60,40,0.5)');
  // しっぽ
  ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.arc(-22, -16, 4.6, 0, 7); ctx.fill();
  // 前足
  ctx.strokeStyle = '#8a6e52'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(9, -8); ctx.lineTo(11 + hp * 8, -1 - hp * 2); ctx.stroke();
  // 頭
  const hx = 15 + eat * 3, hy = -25 + eat * 14 - hp * 2;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(eat * 0.6 + (a.tilt || 0));
  // 耳
  const ear = -0.35 - hp * 0.6 + Math.sin(t * 1.3 + a.ph) * 0.08 + (a.earTw || 0);
  for (const k of [0, 1]) {
    ctx.save(); ctx.translate(-3 + k * 2, -6); ctx.rotate(ear - k * 0.15);
    ctx.fillStyle = k ? '#9b7c5e' : '#86694e'; ctx.beginPath(); ctx.ellipse(0, -11, 3.6, 12, 0, 0, 7); ctx.fill();
    if (k) { ctx.fillStyle = '#d9a99a'; ctx.beginPath(); ctx.ellipse(0.4, -10, 1.7, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#2a201a'; ctx.beginPath(); ctx.ellipse(0, -21, 2.2, 2.4, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  furBody(ctx, c => c.ellipse(0, 0, 9, 7.5, 0.2, 0, 7), '#b89878', '#9a7d60', '#7a6048', -8, 8);
  ctx.fillStyle = '#e8ddcc'; ctx.beginPath(); ctx.ellipse(6, 3, 4, 3, 0, 0, 7); ctx.fill();
  eye(ctx, 3, -1.5, 2.2, bl);
  ctx.fillStyle = '#7a4a40'; ctx.beginPath(); ctx.arc(8.6, 1 + Math.sin(t * 14) * 0.3, 1.1, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---- ニホンリス ----
function drawSquirrel(ctx, a, t) {
  const hp = a.gaitHop || 0, sit = a.sit || 0, bl = blinkAt(t, a.ph), br = Math.sin(t * 4 + a.ph) * 0.3;
  const flick = Math.sin(t * 5 + a.ph) * 0.12 + (a.tailFlick || 0);
  // しっぽ（ふさふさ）
  ctx.save(); ctx.translate(-9, -8 - sit * 4); ctx.rotate(-0.2 + flick - hp * 0.5); ctx.scale(0.72, 0.72);
  const tg = ctx.createLinearGradient(-10, -30, 8, 0); tg.addColorStop(0, '#c07a44'); tg.addColorStop(1, '#8a4f2a');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.bezierCurveTo(-14, 0, -22, -20, -12, -32); ctx.bezierCurveTo(-6, -40, 8, -38, 7, -27);
  ctx.bezierCurveTo(6, -20, 0, -22, -1, -14); ctx.bezierCurveTo(-1, -8, 4, -4, 2, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(230,180,130,0.5)'; ctx.lineWidth = 0.7;
  for (let i = 0; i < 26; i++) { const u = i / 26, x = lerp(-14, 2, Math.sin(u * 3)), y = -u * 34; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 1.5); ctx.stroke(); }
  ctx.restore();
  ctx.save(); ctx.rotate(-sit * 0.7);
  // 体
  furBody(ctx, c => c.ellipse(0, -8 - hp * 2, 10.5 + hp * 2, 6.5 + br * 0.3, -0.1, 0, 7), '#b0703e', '#94592e', '#6a3e20', -15, 0);
  ctx.fillStyle = '#efe2cc'; ctx.beginPath(); ctx.ellipse(5, -4.5, 5, 2.6, 0.2, 0, 7); ctx.fill();
  // 足
  ctx.strokeStyle = '#7a4826'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(-7 - hp * 6, -0.5); ctx.moveTo(6, -5); ctx.lineTo(8 + hp * 6, -0.5 - sit * 6); ctx.stroke();
  // 頭
  ctx.save(); ctx.translate(10, -12 - hp * 2); ctx.rotate(a.tilt || 0);
  furBody(ctx, c => c.ellipse(0, 0, 6, 5, 0.25, 0, 7), '#b8784a', '#9a5e32', '#784624', -5, 5);
  ctx.fillStyle = '#8a4f2a'; ctx.beginPath(); ctx.moveTo(-2, -3); ctx.lineTo(-3, -10); ctx.lineTo(1, -4); ctx.fill();
  ctx.strokeStyle = '#5a3018'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-3, -10); ctx.lineTo(-4, -12.5); ctx.moveTo(-3, -10); ctx.lineTo(-2, -12.6); ctx.stroke();
  ctx.fillStyle = '#efe2cc'; ctx.beginPath(); ctx.ellipse(3.5, 2, 2.8, 2, 0, 0, 7); ctx.fill();
  eye(ctx, 2.2, -1, 1.6, bl);
  ctx.fillStyle = '#3a2418'; ctx.beginPath(); ctx.arc(6, 0.3, 0.8, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---- タヌキ ----
function drawTanuki(ctx, a, t) {
  const m = a.move, p = a.phase, br = Math.sin(t * 2.4 + a.ph) * 0.6, bl = blinkAt(t, a.ph), eat = a.eat || 0;
  const amp = 0.45 * m, sway = Math.sin(p * 2) * 1.2 * m;
  ctx.save(); ctx.translate(0, -Math.abs(Math.sin(p)) * 1.5 * m);
  // 奥の足
  qLeg(ctx, -12, -14, 8, 8, Math.sin(p) * amp, 0.4, 6, '#2a221c', null, true);
  qLeg(ctx, 13, -14, 8, 8, Math.sin(p + Math.PI) * amp, 0.3, 6, '#2a221c', null, false);
  // しっぽ
  ctx.save(); ctx.translate(-22, -22); ctx.rotate(0.5 + Math.sin(t * 2 + a.ph) * 0.1);
  ctx.fillStyle = '#8a7660'; ctx.beginPath(); ctx.ellipse(0, 6, 5, 10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a221c'; ctx.beginPath(); ctx.ellipse(0, 13, 4, 4, 0, 0, 7); ctx.fill();
  ctx.restore();
  // 体（ふっくら）
  furBody(ctx, c => c.ellipse(sway * 0.3, -24 + br * 0.2, 25, 15 + br * 0.4, 0, 0, 7), '#a8967e', '#857158', '#5c4a3a', -40, -8);
  ctx.fillStyle = 'rgba(40,30,22,0.55)'; ctx.beginPath(); ctx.ellipse(10, -26, 12, 13, 0.2, 0, 7); ctx.fill(); // 肩の黒っぽい毛
  furStrokes(ctx, 0, -24, 25, 15, 50, 'rgba(60,48,36,0.6)');
  // 手前の足
  qLeg(ctx, -10, -14, 8, 8, Math.sin(p + Math.PI) * amp, 0.4, 6.4, '#221a14', null, true);
  qLeg(ctx, 15, -14, 8, 8, Math.sin(p) * amp, 0.3, 6.4, '#221a14', null, false);
  // 頭
  ctx.save(); ctx.translate(26, -30 + eat * 14); ctx.rotate(eat * 0.5 + (a.tilt || 0));
  ctx.fillStyle = '#7a6650'; ctx.beginPath(); ctx.ellipse(-3, -9, 4, 4.5, -0.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a221c'; ctx.beginPath(); ctx.ellipse(-3, -10, 2.4, 2.6, -0.2, 0, 7); ctx.fill();
  furBody(ctx, c => c.ellipse(0, 0, 11, 9, 0, 0, 7), '#b6a68e', '#9a8770', '#6d5b48', -9, 9);
  ctx.fillStyle = '#d8ccb8'; ctx.beginPath(); ctx.ellipse(8, 3, 6, 4, 0.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b221c'; ctx.beginPath(); ctx.ellipse(4, 0, 5.5, 3.6, 0.15, 0, 7); ctx.fill(); // 目のまわりの黒
  eye(ctx, 4.5, -0.3, 1.8, bl);
  ctx.fillStyle = '#1a1410'; ctx.beginPath(); ctx.ellipse(13.4, 2.2, 1.9, 1.5, 0, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---- キツネ ----
function drawFox(ctx, a, t) {
  const m = a.move, p = a.phase, br = Math.sin(t * 2.6 + a.ph) * 0.5, bl = blinkAt(t, a.ph), sit = a.sit || 0;
  const amp = 0.55 * m;
  ctx.save(); ctx.translate(0, -Math.abs(Math.sin(p * 1)) * 2 * m);
  const OR = '#d0702c', ORL = '#e59a52', ORD = '#9a4c1c';
  qLeg(ctx, -16, -24, 11, 12, Math.sin(p) * amp + sit * 1.2, 0.5 + sit * 1.6, 4.6, ORD, '#1c1612', true);
  qLeg(ctx, 18, -24, 11, 12, Math.sin(p + Math.PI) * amp, 0.25, 4.4, ORD, '#1c1612', false);
  // しっぽ
  ctx.save(); ctx.translate(-26, -28 + sit * 6); ctx.rotate(0.35 + Math.sin(t * 1.7 + a.ph) * 0.12 + sit * 0.5 + (a.tailFlick || 0));
  const tg = ctx.createLinearGradient(0, 0, -36, 0); tg.addColorStop(0, ORD); tg.addColorStop(0.5, OR); tg.addColorStop(0.82, ORL); tg.addColorStop(0.86, '#f4efe6');
  ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(0, -3); ctx.bezierCurveTo(-14, -10, -34, -6, -40, 2); ctx.bezierCurveTo(-32, 10, -14, 8, 0, 4); ctx.fill();
  ctx.restore();
  // 体
  ctx.save(); ctx.translate(0, sit * 4); ctx.rotate(-sit * 0.45);
  furBody(ctx, c => c.ellipse(0, -30 + br * 0.2, 27, 10.5 + br * 0.3, -0.03, 0, 7), ORL, OR, ORD, -41, -19);
  ctx.fillStyle = '#efe6d8'; ctx.beginPath(); ctx.ellipse(21, -28, 7, 5, 0.7, 0, 7); ctx.fill();
  furStrokes(ctx, 0, -30, 27, 10.5, 46, 'rgba(120,60,20,0.5)');
  ctx.restore();
  qLeg(ctx, -14, -24, 11, 12, Math.sin(p + Math.PI) * amp + sit * 1.3, 0.5 + sit * 1.7, 5, OR, '#1c1612', true);
  qLeg(ctx, 20, -24, 11, 12, Math.sin(p) * amp, 0.25, 4.8, OR, '#1c1612', false);
  // 頭
  ctx.save(); ctx.translate(28, -40 - sit * 8); ctx.rotate((a.tilt || 0) + (a.eat || 0) * 0.7);
  ctx.fillStyle = '#2a1a10'; for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(-6 + k * 4, -4); ctx.lineTo(-4 + k * 4, -16); ctx.lineTo(1 + k * 4, -5); ctx.fill(); }
  ctx.fillStyle = '#e8b88a'; ctx.beginPath(); ctx.moveTo(-1, -5); ctx.lineTo(0, -13); ctx.lineTo(3, -5.5); ctx.fill();
  furBody(ctx, c => { c.moveTo(-8, -4); c.quadraticCurveTo(-2, -9, 6, -4); c.quadraticCurveTo(14, -1, 19, 2); c.quadraticCurveTo(12, 6, 2, 6); c.quadraticCurveTo(-8, 5, -8, -4); }, ORL, OR, ORD, -8, 6);
  ctx.fillStyle = '#f2ece2'; ctx.beginPath(); ctx.moveTo(2, 2); ctx.quadraticCurveTo(12, 1, 19, 2.5); ctx.quadraticCurveTo(10, 7, 0, 6); ctx.fill();
  eye(ctx, 6, -2.4, 1.6, bl);
  ctx.fillStyle = '#16100c'; ctx.beginPath(); ctx.arc(19, 2, 1.5, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---- 子ジカ ----
function drawFawn(ctx, a, t) {
  const m = a.move, p = a.phase, br = Math.sin(t * 2 + a.ph) * 0.5, bl = blinkAt(t, a.ph), eat = a.eat || 0, hp = a.gaitHop || 0;
  const amp = 0.45 * m + hp * 0.5;
  const C = '#b9814e', CL = '#d29d68', CD = '#87592f';
  ctx.save(); ctx.translate(0, -Math.abs(Math.sin(p)) * 2.5 * m - hp * 8);
  qLeg(ctx, -18, -42, 20, 22, Math.sin(p) * amp - hp * 0.5, 0.45, 4, CD, '#2a1e14', true);
  qLeg(ctx, 16, -42, 20, 22, Math.sin(p + Math.PI) * amp + hp * 0.5, 0.15, 3.6, CD, '#2a1e14', false);
  // しっぽ
  ctx.save(); ctx.translate(-28, -54); ctx.rotate(0.6 + Math.sin(t * 4 + a.ph) * 0.25 * (a.tailFlick ? 3 : 1));
  ctx.fillStyle = CD; ctx.beginPath(); ctx.ellipse(-1, 4, 3, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.ellipse(-2, 4, 1.8, 5, 0, 0, 7); ctx.fill();
  ctx.restore();
  // 体
  furBody(ctx, c => c.ellipse(0, -52 + br * 0.2, 29, 13 + br * 0.3, -0.04, 0, 7), CL, C, CD, -66, -38);
  ctx.fillStyle = '#efe4d2'; ctx.beginPath(); ctx.ellipse(2, -42, 18, 4, 0, 0, 7); ctx.fill();
  // 白い斑点
  ctx.fillStyle = 'rgba(250,244,230,0.9)';
  const spots = [[-20, -58], [-13, -61], [-6, -62], [1, -62], [8, -61], [15, -59], [-17, -52], [-9, -55], [-1, -56], [7, -55], [14, -52], [-4, -50], [4, -49]];
  for (const sp of spots) { ctx.beginPath(); ctx.ellipse(sp[0], sp[1] + br * 0.2, 1.7, 1.3, 0, 0, 7); ctx.fill(); }
  qLeg(ctx, -16, -42, 20, 22, Math.sin(p + Math.PI) * amp - hp * 0.5, 0.45, 4.4, C, '#2a1e14', true);
  qLeg(ctx, 18, -42, 20, 22, Math.sin(p) * amp + hp * 0.5, 0.15, 4, C, '#2a1e14', false);
  // 首と頭
  const nx = 22, ny = -58, hx = 34 + eat * 6, hy = -84 + eat * 58;
  ctx.strokeStyle = C; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(nx, ny); ctx.quadraticCurveTo(nx + 8, ny - 10 + eat * 20, hx - 2, hy + 4); ctx.stroke();
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(eat * 1.1 + (a.tilt || 0));
  for (const k of [0, 1]) { ctx.save(); ctx.translate(-3 + k * 3, -5); ctx.rotate(-0.9 + k * 0.4 + Math.sin(t * 1.1 + a.ph + k) * 0.08 + (a.earTw || 0));
    ctx.fillStyle = k ? CL : CD; ctx.beginPath(); ctx.ellipse(0, -7, 3.6, 8, 0, 0, 7); ctx.fill();
    if (k) { ctx.fillStyle = '#ead8c0'; ctx.beginPath(); ctx.ellipse(0.4, -7, 2, 5.5, 0, 0, 7); ctx.fill(); }
    ctx.restore(); }
  furBody(ctx, c => { c.ellipse(0, 0, 8, 7, 0, 0, 7); c.ellipse(9, 3, 7, 4.2, 0.35, 0, 7); }, CL, C, CD, -7, 8);
  eye(ctx, 3, -1, 2.3, bl);
  ctx.fillStyle = '#1a120c'; ctx.beginPath(); ctx.ellipse(15, 5, 2, 1.6, 0.3, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---- カルガモの親子（水の上） ----
function drawDuck(ctx, d, t, baby) {
  const bob = Math.sin(t * 2.2 + d.ph) * 0.8;
  ctx.save(); ctx.translate(0, bob);
  if (baby) {
    furBody(ctx, c => c.ellipse(0, -4, 6, 4.5, 0, 0, 7), '#c9b070', '#8d7444', '#5a4828', -8, 0);
    ctx.fillStyle = '#e6d27a'; ctx.beginPath(); ctx.arc(5, -9, 3.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a3a22'; ctx.beginPath(); ctx.arc(4.4, -11, 2.4, Math.PI, 0); ctx.fill();
    eye(ctx, 6.2, -9.4, 0.8, 1);
    ctx.fillStyle = '#3a3028'; ctx.beginPath(); ctx.moveTo(8, -8.6); ctx.lineTo(10.6, -8.2); ctx.lineTo(8, -7.4); ctx.fill();
  } else {
    furBody(ctx, c => { c.moveTo(-16, -9); c.quadraticCurveTo(-14, -15, 0, -14); c.quadraticCurveTo(12, -13, 12, -6); c.quadraticCurveTo(8, 0, -6, 0); c.quadraticCurveTo(-14, -1, -16, -9); }, '#8c7454', '#6b5538', '#3e301e', -15, 0);
    ctx.strokeStyle = 'rgba(220,200,160,0.35)'; ctx.lineWidth = 0.8;
    for (let i = 0; i < 10; i++) { const x = -12 + i * 2.2; ctx.beginPath(); ctx.arc(x, -7 + (i % 2), 2, 0.5, 2.6); ctx.stroke(); }
    ctx.fillStyle = '#2e6f8a'; ctx.fillRect(-9, -11, 5, 2);
    ctx.fillStyle = '#f2f2ee'; ctx.fillRect(-9.6, -9.4, 6, 0.8);
    // 首と頭
    ctx.fillStyle = '#d8ccb0'; ctx.beginPath(); ctx.ellipse(9, -16, 4.2, 6, 0.1, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8ccb0'; ctx.beginPath(); ctx.ellipse(11, -22, 5.6, 4.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a3a26'; ctx.beginPath(); ctx.ellipse(10.5, -25, 5.4, 2.2, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#4a3a26'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(9, -22); ctx.lineTo(16, -22.5); ctx.stroke();
    eye(ctx, 13, -23, 1, 1);
    ctx.fillStyle = '#26221e'; ctx.beginPath(); ctx.moveTo(15.5, -22.6); ctx.quadraticCurveTo(21, -22, 22, -20.6); ctx.lineTo(16, -20); ctx.fill();
    ctx.fillStyle = '#e9c43a'; ctx.beginPath(); ctx.arc(21, -21, 1.1, 0, 7); ctx.fill();
  }
  ctx.restore();
}

const ANIMAL_DEF = {
  rabbit: { draw: drawRabbit, size: 1.25, speed: 95, gait: 'hop', w: 26, h: 36, weight: 0.25 },
  squirrel: { draw: drawSquirrel, size: 1.45, speed: 110, gait: 'hop', w: 18, h: 26, weight: 0.12 },
  tanuki: { draw: drawTanuki, size: 1.15, speed: 55, gait: 'walk', w: 30, h: 40, weight: 0.5 },
  fox: { draw: drawFox, size: 1.1, speed: 80, gait: 'walk', w: 36, h: 50, weight: 0.45 },
  fawn: { draw: drawFawn, size: 1.05, speed: 65, gait: 'walk', w: 36, h: 80, weight: 0.8 },
};

function drawAnimal(ctx, a, t) {
  const d = ANIMAL_DEF[a.kind], s = a.s * d.size;
  ctx.save(); ctx.translate(a.x, a.y);
  if (!a.onLog) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(0, 0, d.w * s * 0.9, 4 * s, 0, 0, 7); ctx.fill(); }
  ctx.translate(0, -(a.hop || 0));
  ctx.scale(s * a.dir, s);
  if (a.hidden > 0) { ctx.globalAlpha = 1; }
  d.draw(ctx, a, t);
  ctx.restore();
}
