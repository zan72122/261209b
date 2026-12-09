'use strict';
// ===== 女の子（5さいくらい、黄色い長ぐつ） =====
const SKIN = '#f3cfb3', SKIN_D = '#dcae90', HAIR = '#3b2618', HAIR_L = '#5a3a24';
const SHIRT = '#f08a7e', SHIRT_D = '#cf6a60', DENIM = '#4f74a8', DENIM_D = '#3a5888', BOOT = '#f4c430', BOOT_D = '#c99a12';

function limb(ctx, x1, y1, x2, y2, x3, y3, w1, w2, col) {
  ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
}

function legPose(phase, amp, bend) {
  // ももの角度とひざの曲がり
  const th = Math.sin(phase) * amp;
  const kn = Math.max(0, Math.sin(phase + 1.4)) * bend + 0.05;
  return { th, kn };
}

function drawBoot(ctx, x, y, a, dark) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const g = ctx.createLinearGradient(-5, 0, 7, 0);
  g.addColorStop(0, dark ? BOOT_D : BOOT); g.addColorStop(1, dark ? '#a87f0c' : BOOT_D);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-4.5, -15); ctx.lineTo(4.8, -15); ctx.lineTo(5, -4); ctx.quadraticCurveTo(12, -4, 12.5, 0);
  ctx.lineTo(-5, 1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-3, -14, 1.6, 9);
  ctx.fillStyle = '#6b5a3a'; ctx.fillRect(-5.2, -0.2, 18, 2.4);
  ctx.restore();
}

function drawGirl(ctx, g, t) {
  const s = g.s;
  ctx.save();
  ctx.translate(g.x, g.y - (g.hop || 0));
  ctx.scale(s * g.dir, s);
  // 影
  if (!g.onLog) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(0, (g.hop || 0) / s, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  const breathe = Math.sin(t * 2.2 + 1) * 0.8;
  const walk = g.walkAmt || 0, ph = g.phase || 0, bal = g.balance || 0, cheer = g.cheer || 0, crouch = g.crouch || 0;
  const bob = Math.abs(Math.sin(ph)) * 2.2 * walk;
  const hipY = -50 + bob * 0.5 + crouch * 14, hipX = 0;
  const lean = (g.lean || 0) + walk * 0.06 + Math.sin(t * 2.6) * 0.04 * bal;
  // 脚
  const legLen1 = 24, legLen2 = 22;
  const legs = [legPose(ph + Math.PI, 0.42 * walk + crouch * 0.6, 0.9 * walk + crouch * 1.3), legPose(ph, 0.42 * walk + crouch * 0.7, 0.9 * walk + crouch * 1.3)];
  if (crouch > 0) { legs[0].th += crouch * 0.6; legs[1].th += crouch * 0.9; }
  const feet = [];
  for (let i = 0; i < 2; i++) {
    const L = legs[i];
    const kx = hipX + Math.sin(L.th) * legLen1, ky = hipY + Math.cos(L.th) * legLen1;
    const sa = L.th - L.kn;
    const ax = kx + Math.sin(sa) * legLen2, ay = ky + Math.cos(sa) * legLen2;
    feet.push([kx, ky, ax, ay, sa]);
  }
  // 奥の腕
  const armBase = [2, -86 + bob * 0.4 + crouch * 14];
  function arm(far) {
    let a1, a2;
    if (cheer > 0) { a1 = (far ? 2.5 : -2.5) + Math.sin(t * 10) * 0.12; a2 = a1 + (far ? 0.2 : -0.2); }
    else if (bal > 0.01) { a1 = lerp(far ? 0.4 : -0.4, far ? -2.2 : 2.1, bal) + Math.sin(t * 2.6 + (far ? 1 : 0)) * 0.18 * bal; a2 = a1 + (far ? -0.3 : 0.3) * bal; }
    else if (g.wave && !far) { a1 = -2.0 + Math.sin(t * 9) * 0.06; a2 = -2.75 + Math.sin(t * 9) * 0.4; }
    else { const sw = Math.sin(ph + (far ? 0 : Math.PI)) * 0.55 * walk; a1 = sw + 0.12; a2 = a1 - 0.35; }
    if (crouch > 0.3 && !cheer) { a1 = lerp(a1, -0.9, crouch); a2 = lerp(a2, -1.4, crouch); }
    const ex = armBase[0] - Math.sin(a1) * 16, ey = armBase[1] + Math.cos(a1) * 16;
    const hx = ex - Math.sin(a2) * 15, hy = ey + Math.cos(a2) * 15;
    limb(ctx, armBase[0], armBase[1], ex, ey, hx, hy, 6.5, 5.5, far ? SHIRT_D : SHIRT);
    ctx.fillStyle = far ? SKIN_D : SKIN; ctx.beginPath(); ctx.arc(hx, hy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save(); ctx.rotate(lean);
  arm(true);
  ctx.restore();
  // 脚を描く（奥→手前）
  for (let i = 0; i < 2; i++) {
    const [kx, ky, ax, ay, sa] = feet[i], dark = i === 0;
    limb(ctx, hipX + (i ? 2 : -2), hipY, kx, ky, ax, ay - 8, 7.5, 6.5, dark ? SKIN_D : SKIN);
    ctx.strokeStyle = dark ? '#d9d9d2' : '#ffffff'; ctx.lineWidth = 6.6; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(lerp(kx, ax, 0.55), lerp(ky, ay, 0.55)); ctx.lineTo(lerp(kx, ax, 0.8), lerp(ky, ay, 0.8)); ctx.stroke();
    drawBoot(ctx, ax, ay + 1, sa * 0.4 * (crouch > 0 ? 0 : 1), dark);
  }
  // 胴体
  ctx.save(); ctx.translate(0, hipY); ctx.rotate(lean); ctx.translate(0, -hipY);
  const top = -92 + bob * 0.4 + crouch * 14 - breathe * 0.3;
  // シャツ
  ctx.fillStyle = SHIRT;
  ctx.beginPath(); ctx.moveTo(-10, top + 4); ctx.quadraticCurveTo(0, top - 2, 10, top + 4); ctx.lineTo(11 + breathe * 0.2, hipY - 10); ctx.lineTo(-11, hipY - 10); ctx.closePath(); ctx.fill();
  // ジャンパースカート
  const sg = ctx.createLinearGradient(-14, 0, 14, 0); sg.addColorStop(0, DENIM_D); sg.addColorStop(0.5, DENIM); sg.addColorStop(1, DENIM_D);
  ctx.fillStyle = sg;
  const swingSk = Math.sin(ph * 2) * 1.5 * walk + Math.sin(t * 1.4) * 0.6;
  ctx.beginPath(); ctx.moveTo(-9, top + 12); ctx.lineTo(9, top + 12); ctx.lineTo(10.5, hipY - 6);
  ctx.quadraticCurveTo(18 + swingSk, hipY + 6, 17 + swingSk, hipY + 9); ctx.quadraticCurveTo(0, hipY + 12, -17 + swingSk, hipY + 9);
  ctx.quadraticCurveTo(-16 + swingSk, hipY + 4, -10.5, hipY - 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = DENIM; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, top + 13); ctx.lineTo(-4, top + 3); ctx.moveTo(6, top + 13); ctx.lineTo(5, top + 3); ctx.stroke();
  ctx.fillStyle = '#e8c86a'; ctx.beginPath(); ctx.arc(5.5, top + 12.5, 1.3, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-3, hipY - 2, 7, 5); // ポケット
  // 上げた手前の腕は頭のうしろから出す（顔にかからない）
  const raised = cheer > 0 || (g.wave && bal < 0.01);
  if (raised) arm(false);
  // 頭
  const hx = 3, hy = top - 15 + breathe * 0.2;
  const look = g.look || 0;
  // 後ろ髪
  ctx.fillStyle = HAIR;
  ctx.beginPath(); ctx.ellipse(hx - 2, hy + 1, 15.5, 15, 0, 0, Math.PI * 2); ctx.fill();
  // ふたつ結び（はねる）
  const pb = Math.sin(t * 9 + ph) * 3 * walk + Math.sin(t * 2) * 0.8 + (g.hop || 0) * 0.15;
  ctx.fillStyle = HAIR;
  ctx.beginPath(); ctx.ellipse(hx - 15, hy + 8 + pb * 0.4, 5.5, 8, 0.5 + pb * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e2453c'; ctx.beginPath(); ctx.arc(hx - 12, hy + 3, 2.6, 0, 7); ctx.fill();
  // 顔
  const fg = ctx.createRadialGradient(hx + 4, hy - 2, 2, hx + 2, hy, 15);
  fg.addColorStop(0, '#f8dcc4'); fg.addColorStop(1, SKIN_D);
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(hx + 3, hy + 1, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
  // 耳
  ctx.fillStyle = SKIN_D; ctx.beginPath(); ctx.ellipse(hx - 5, hy + 3, 2.6, 3.5, 0, 0, 7); ctx.fill();
  // 前髪
  ctx.fillStyle = HAIR;
  ctx.beginPath(); ctx.moveTo(hx - 13, hy + 4); ctx.quadraticCurveTo(hx - 12, hy - 15, hx + 3, hy - 13.5);
  ctx.quadraticCurveTo(hx + 15, hy - 12, hx + 15.5, hy - 3); ctx.quadraticCurveTo(hx + 10, hy - 6, hx + 7, hy - 4);
  ctx.quadraticCurveTo(hx + 4, hy - 7, hx - 1, hy - 5); ctx.quadraticCurveTo(hx - 4, hy - 2, hx - 6, hy + 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = HAIR_L; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(hx, hy - 4, 10, -2.4, -1.2); ctx.stroke();
  // 目（まばたき）
  const blink = (t % 4.1) < 0.12 ? 0.15 : 1;
  const ex = hx + 8 + look, ey = hy + 1;
  ctx.fillStyle = '#2a1a12'; ctx.beginPath(); ctx.ellipse(ex, ey, 1.9, 2.4 * blink, 0, 0, 7); ctx.fill();
  if (blink > 0.5) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 0.6, ey - 0.9, 0.7, 0, 7); ctx.fill(); }
  // ほっぺ・鼻・口
  ctx.fillStyle = 'rgba(240,120,110,0.35)'; ctx.beginPath(); ctx.ellipse(hx + 7, hy + 6, 3.4, 2.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = SKIN_D; ctx.beginPath(); ctx.arc(hx + 14.4, hy + 3, 1.3, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b4584e'; ctx.lineWidth = 1.1;
  ctx.beginPath(); if (cheer > 0 || g.smile) ctx.arc(hx + 11, hy + 7.5, 2.2, 0.2, Math.PI - 0.6); else ctx.arc(hx + 11.5, hy + 8, 1.6, 0.3, Math.PI - 0.8); ctx.stroke();
  ctx.restore();
  // 手前の腕
  if (!raised) { ctx.save(); ctx.rotate(lean); arm(false); ctx.restore(); }
  ctx.restore();
}
