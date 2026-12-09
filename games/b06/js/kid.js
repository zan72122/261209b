'use strict';
// ---- こどもたち：動き（物理）と描画 ----
function makeKid(def) {
  return Object.assign({
    mode: 'wait', x: 0, z: 0, wy: 0, y: 0, vy: 0, ph: 'air', ct: 0, cT: 0.3, cd: 0, v0: 0,
    ready: false, holdD: 0, tx: 0, tz: 0, big: 0, boost: 0, syncC: 0, syncA: 0.3,
    c: 0, aL: 0.25, aR: 0.25, bend: 0.2, tuck: 0, spread: 0, mouth: 0,
    t: RND() * 10, blink: 2 + RND() * 3, act: '', actT: 0, nextAct: 2 + RND() * 3, hopY: 0, hopV: 0,
    cheer: 0, balloon: -1, glow: 0, wiggle: 0, J: null, eyeX: 0, eyeY: 0, joinT: 0, j0: null,
  }, def);
}

function kidFootY(k) {
  if (k.mode === 'mat') return k.y < 0 ? matY(k.x, k.z) : TR.H + k.y;
  return k.wy + k.hopY;
}

function kidUpdate(k, dt) {
  k.t += dt;
  k.blink -= dt; if (k.blink < -0.13) k.blink = 2 + RND() * 3.5;
  k.cheer = Math.max(0, k.cheer - dt);
  k.wiggle = Math.max(0, k.wiggle - dt * 3);
  k.glow += ((k.ready ? 1 : 0) - k.glow) * (1 - Math.exp(-dt * 10));
  if (k.mode === 'mat') kidMat(k, dt);
  else if (k.mode === 'wait') kidWait(k, dt);
  else if (k.mode === 'join') kidJoin(k, dt);
  kidPose(k, dt);
}

function kidMat(k, dt) {
  if (k.ph === 'air' || k.ph === 'contact') {
    const f = 1 - Math.exp(-dt * (k.ph === 'air' ? 2.5 : 0.8));
    k.x += (k.tx - k.x) * f; k.z += (k.tz - k.z) * f;
  }
  if (k.ph === 'air') {
    k.vy -= GRAV * dt; k.y += k.vy * dt;
    if (k.y <= 0 && k.vy < 0) {
      const v0 = -k.vy; k.v0 = v0; k.ct = 0; k.cT = 0.27 + 0.06 * Math.min(1, v0 / 9);
      const raw = v0 * k.cT / Math.PI; k.cd = 0.66 * (1 - Math.exp(-raw / 0.66));
      k.ph = 'contact'; k.y = 0;
      if (v0 > 1.2) AU.thump(Math.min(0.4, 0.04 + v0 * 0.035));
      if (v0 > 6) { G.shake = Math.min(1, v0 / 14); }
      if (k.big && v0 < 3) k.big = 0;
    }
  } else if (k.ph === 'contact') {
    k.ct += dt; const s = k.ct / k.cT;
    if (k.ready && s >= 0.5) { k.ph = 'hold'; k.holdD = -k.y; return; }
    if (s >= 1) {
      let v = Math.sqrt(2 * GRAV * (0.22 + RND() * 0.1));
      v = Math.max(v, k.v0 * 0.56);
      if (k.boost) { v = Math.max(v, k.boost); k.boost = 0; }
      k.ph = 'air'; k.y = 0; k.vy = v;
      if (v > 3.2) AU.boing(Math.min(0.2, 0.03 + v * 0.012), 150 + 20 * (4 - Math.min(4, v / 3)));
    } else k.y = -k.cd * Math.sin(Math.PI * s);
  } else if (k.ph === 'hold') {
    k.holdD += (0.15 - k.holdD) * (1 - Math.exp(-dt * 6));
    k.y = -k.holdD - 0.014 * Math.sin(k.t * 7);
  }
}

function kidWait(k, dt) {
  k.nextAct -= dt;
  if (k.hopV !== 0 || k.hopY > 0) { k.hopV -= GRAV * dt; k.hopY += k.hopV * dt; if (k.hopY <= 0) { k.hopY = 0; k.hopV = 0; } }
  if (k.act) { k.actT -= dt; if (k.actT <= 0) k.act = ''; }
  if (k.nextAct <= 0) {
    const r = RND();
    if (r < 0.45) { k.act = 'wave'; k.actT = 1.8; }
    else if (r < 0.75) { k.act = 'hop'; k.actT = 1.0; }
    k.nextAct = 2.5 + RND() * 3.5;
  }
  if (k.act === 'hop' && k.hopY === 0 && k.hopV === 0) k.hopV = 1.6;
}

function kidJoin(k, dt) {
  k.joinT += dt;
  const T = 0.85, s = clamp(k.joinT / T, 0, 1), e = sstep(0, 1, s), j = k.j0;
  if (k.joinT < 0.12) { k.wy = j[1]; return; }
  const s2 = clamp((k.joinT - 0.12) / (T - 0.12), 0, 1), e2 = sstep(0, 1, s2);
  k.x = lerp(j[0], k.tx, e2); k.z = lerp(j[2], k.tz, e2);
  k.wy = lerp(j[1], TR.H, s2) + 1.0 * Math.sin(Math.PI * s2);
  if (s >= 1) { k.mode = 'mat'; k.ph = 'air'; k.y = 0.001; k.vy = -2.4; k.wy = 0; }
}

function kidPose(k, dt) {
  let c = 0, aL = 0.22, aR = 0.22, bend = 0.25, tuck = 0, spread = 0, mouth = 0, rate = 12, eyeY = 0;
  if (k.mode === 'mat') {
    if (k.ph === 'air') {
      if (k.big >= 2 && k.y > 0.5) { aL = aR = 2.75; spread = 0.55; tuck = k.vy > 0 ? 0.15 : 0.05; mouth = 1; eyeY = 1; }
      else if (k.vy > 0) { aL = aR = 1.3 + Math.min(0.9, k.vy * 0.2); tuck = 0.12; mouth = k.y > 0.5 ? 0.5 : 0; }
      else { aL = aR = 1.15; mouth = k.y > 0.8 ? 0.4 : 0; }
    } else if (k.ph === 'contact') {
      const s = k.ct / k.cT; c = 0.75 * Math.sin(Math.PI * s) * clamp(k.cd / 0.3, 0.35, 1);
      aL = aR = s < 0.5 ? 0.25 : 0.25 + (s - 0.5) * 2.4; rate = 30;
    } else if (k.ph === 'hold') { c = 0.55; aL = aR = 0.42; bend = 0.9; rate = 14; }
    else if (k.ph === 'sync') { c = k.syncC; aL = aR = k.syncA; rate = 40; mouth = k.syncA > 2 ? 0.8 : 0.2; }
  } else if (k.mode === 'wait') {
    if (k.act === 'wave') { aR = 2.55 + 0.35 * Math.sin(k.t * 9); bend = 0.5; }
    if (k.hopY > 0) { tuck = 0.1; aL = aR = 1.0; }
    if (k.cheer > 0) { aL = aR = 2.7; mouth = 1; tuck = 0.1; eyeY = 1; }
    else if (G.watchHigh) { eyeY = 1; mouth = 0.6; }
  } else if (k.mode === 'join') {
    if (k.joinT < 0.12) { c = 0.6; aL = aR = 0.2; }
    else { tuck = 0.55; aL = aR = 1.9; mouth = 0.6; }
    rate = 20;
  } else if (k.mode === 'drag') { tuck = 0.25; spread = 0.25; aL = aR = 2.6; bend = 0.2; mouth = 0.7; eyeY = -0.4; }
  if (k.cheer > 0 && k.mode === 'mat') { aL = Math.max(aL, 2.6); aR = Math.max(aR, 2.6); mouth = 1; }
  if (k.balloon >= 0) aR = Math.max(aR, 2.15);
  if (k.wiggle > 0) { aL += Math.sin(k.t * 30) * 0.4 * k.wiggle; }
  const f = 1 - Math.exp(-dt * rate), fa = 1 - Math.exp(-dt * 10);
  k.c += (c - k.c) * f; k.aL += (aL - k.aL) * fa; k.aR += (aR - k.aR) * fa; k.bend += (bend - k.bend) * fa;
  k.tuck += (tuck - k.tuck) * fa; k.spread += (spread - k.spread) * fa; k.mouth += (mouth - k.mouth) * (1 - Math.exp(-dt * 8));
  k.eyeY += (eyeY - k.eyeY) * fa;
  kidSkeleton(k);
}

// 骨格（足もと基準・上向き y、メートル）
function kidSkeleton(k) {
  const c = k.c, t = k.tuck, sp = k.spread, J = k.J || (k.J = {});
  const hipY = 0.53 - 0.2 * c + t * 0.02;
  J.hipY = hipY; J.shY = hipY + 0.33 - 0.05 * c; J.headY = J.shY + 0.155;
  for (const s of [-1, 1]) {
    const fx = s * (0.075 + 0.08 * sp), fy = t * 0.17, hx = s * 0.064;
    const dx = fx - hx, dy = fy - hipY, d = Math.hypot(dx, dy), L = 0.255;
    const out = Math.sqrt(Math.max(0, L * L - (d / 2) * (d / 2))) * 0.55;
    const kx = (hx + fx) / 2 + s * out, ky = (hipY + fy) / 2 + out * 0.25;
    const a = s < 0 ? k.aL : k.aR, sx = s * 0.122, sy = J.shY - 0.015;
    const ex = sx + s * 0.165 * Math.sin(a), ey = sy - 0.165 * Math.cos(a);
    const a2 = a + k.bend * (a > 1.6 ? 1 : 0.5);
    const hx2 = ex + s * 0.155 * Math.sin(a2), hy2 = ey - 0.155 * Math.cos(a2);
    J[s < 0 ? 'L' : 'R'] = { f: [fx, fy], k: [kx, ky], h: [hx, hipY], s: [sx, sy], e: [ex, ey], w: [hx2, hy2] };
  }
}
const KS = 1.08;
function kidHandWorld(k) {
  const fy = kidFootY(k), w = k.J.R.w;
  return [k.x + w[0] * KS, fy + w[1] * KS, k.z - 0.03];
}

function drawKidShadow(ctx, k) {
  if (k.mode === 'mat') {
    const h = Math.max(0, k.y), sy = matY(k.x, k.z) + 0.005;
    const ox = Math.min(0.25, h * 0.06), p = proj(k.x + ox, sy, k.z + ox * 0.5), s = p[2];
    const a = 0.45 * Math.exp(-h / 2.2) * (0.6 + 0.4 * G.sunOut), r = 0.2 * (1 + h * 0.12);
    ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.beginPath(); ctx.ellipse(p[0], p[1], r * s, r * s * 0.3, 0, 0, TAU); ctx.fill();
  } else {
    const h = k.mode === 'wait' ? k.hopY : Math.max(0, k.wy);
    const p = proj(k.x + 0.08, 0.002, k.z + 0.05), s = p[2], a = (0.3 + 0.12 * G.sunOut) * Math.exp(-h / 1.5);
    ctx.fillStyle = 'rgba(16,36,8,' + a + ')'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 0.24 * s, 0.07 * s, 0, 0, TAU); ctx.fill();
  }
}

function limb(ctx, a, b, w, cs) { ctx.strokeStyle = cs; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
function limb2(ctx, a, b, c2, w, cs) { ctx.strokeStyle = cs; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke(); }
const part = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function drawKid(ctx, k) {
  const fy = kidFootY(k), p = proj(k.x, fy, k.z), s = p[2], J = k.J, L = k.look;
  const lf = 0.86 + 0.14 * G.light;
  const skin = col(mulc(L.skin, lf)), skinD = col(mulc(L.skin, lf * 0.86));
  const shirt = col(mulc(L.shirt, lf)), bot = col(mulc(L.bottom, lf)), legC = L.legs ? col(mulc(L.legs, lf)) : skin;
  ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(s * KS, -s * KS);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // ふわっと光る（タップした子）
  if (k.glow > 0.02) {
    const g = ctx.createRadialGradient(0, 0.55, 0.05, 0, 0.55, 0.75);
    g.addColorStop(0, 'rgba(255,240,170,' + 0.5 * k.glow + ')'); g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0.55, 0.75, 0, TAU); ctx.fill();
  }
  // 脚
  for (const side of ['L', 'R']) {
    const j = J[side];
    limb2(ctx, j.h, j.k, j.f, 0.078, legC);
    // くつした
    const fx = j.f[0], fyy = j.f[1], sd = side === 'L' ? -1 : 1;
    ctx.fillStyle = col(mulc([246, 246, 250], lf));
    ctx.beginPath(); ctx.ellipse(fx + sd * 0.012, fyy + 0.022, 0.05, 0.03, 0, 0, TAU); ctx.fill();
    limb(ctx, part(j.k, j.f, 0.72), j.f, 0.072, col(mulc([246, 246, 250], lf)));
  }
  // 下（ズボン／スカート）
  const hy = J.hipY;
  if (L.dress) {
    const fl = 0.03 + Math.min(0.06, Math.abs(k.vy || 0) * 0.008) + k.spread * 0.04;
    ctx.fillStyle = shirt; ctx.beginPath();
    ctx.moveTo(-0.115, J.shY - 0.02); ctx.lineTo(0.115, J.shY - 0.02);
    ctx.lineTo(0.15 + fl, hy - 0.13); ctx.quadraticCurveTo(0, hy - 0.16, -0.15 - fl, hy - 0.13); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = bot; ctx.beginPath();
    ctx.moveTo(-0.118, hy + 0.08); ctx.lineTo(0.118, hy + 0.08); ctx.lineTo(0.125, hy - 0.02);
    const kr = part(J.R.h, J.R.k, 0.48), kl = part(J.L.h, J.L.k, 0.48);
    ctx.lineTo(kr[0] + 0.055, kr[1]); ctx.lineTo(kr[0] - 0.05, kr[1] - 0.005); ctx.lineTo(0, hy - 0.035);
    ctx.lineTo(kl[0] + 0.05, kl[1] - 0.005); ctx.lineTo(kl[0] - 0.055, kl[1]); ctx.lineTo(-0.125, hy - 0.02); ctx.closePath(); ctx.fill();
  }
  // 胴（シャツ）
  ctx.fillStyle = shirt; ctx.beginPath();
  ctx.moveTo(-0.128, J.shY + 0.005); ctx.quadraticCurveTo(0, J.shY + 0.035, 0.128, J.shY + 0.005);
  ctx.lineTo(0.12, hy + 0.05); ctx.quadraticCurveTo(0, hy + 0.035, -0.12, hy + 0.05); ctx.closePath(); ctx.fill();
  if (L.stripe) {
    ctx.strokeStyle = col(mulc(L.stripe, lf)); ctx.lineWidth = 0.022;
    for (let i = 1; i < 4; i++) { const yy = hy + 0.05 + (J.shY - hy - 0.05) * i / 4; ctx.beginPath(); ctx.moveTo(-0.12, yy); ctx.lineTo(0.12, yy); ctx.stroke(); }
  }
  // 陰影
  const sg = ctx.createLinearGradient(-0.13, 0, 0.13, 0);
  sg.addColorStop(0, 'rgba(255,255,255,0.16)'); sg.addColorStop(0.5, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sg; ctx.fillRect(-0.13, hy + 0.04, 0.26, J.shY - hy - 0.03);
  // 腕
  for (const side of ['L', 'R']) {
    const j = J[side];
    limb2(ctx, j.s, j.e, j.w, 0.058, skin);
    limb(ctx, j.s, part(j.s, j.e, 0.5), 0.078, shirt);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(j.w[0], j.w[1], 0.034, 0, TAU); ctx.fill();
  }
  // 首と頭
  ctx.fillStyle = skinD; ctx.fillRect(-0.03, J.shY - 0.01, 0.06, 0.05);
  drawHead(ctx, k, 0, J.headY, lf);
  ctx.restore();
}

function drawHead(ctx, k, hx, hy, lf) {
  const L = k.look, R = 0.122, hair = col(mulc(L.hair, lf)), sk = mulc(L.skin, lf);
  const lag = clamp(-(k.mode === 'mat' ? k.vy : 0) * 0.012, -0.05, 0.05);
  // うしろ髪
  ctx.fillStyle = hair;
  if (L.hs === 'bob') { ctx.beginPath(); ctx.ellipse(hx, hy - 0.035, R * 1.12, R * 1.05, 0, 0, TAU); ctx.fill(); }
  if (L.hs === 'pig') {
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.translate(hx + sd * R * 0.95, hy + 0.02); ctx.rotate(sd * (0.5 + lag * 4));
      ctx.beginPath(); ctx.ellipse(0, -0.07, 0.045, 0.085, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = col(mulc(L.tie, lf)); ctx.beginPath(); ctx.arc(0, 0.0, 0.022, 0, TAU); ctx.fill(); ctx.fillStyle = hair;
      ctx.restore();
    }
  }
  // 耳
  ctx.fillStyle = col(sk); for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + sd * R * 0.98, hy - 0.01, 0.026, 0.034, 0, 0, TAU); ctx.fill(); }
  // 顔
  const g = ctx.createRadialGradient(hx - R * 0.35, hy + R * 0.35, R * 0.1, hx, hy, R * 1.05);
  g.addColorStop(0, col(mixc(sk, [255, 255, 255], 0.14))); g.addColorStop(1, col(mulc(sk, 0.9)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(hx, hy, R, R * 1.02, 0, 0, TAU); ctx.fill();
  // 前髪
  ctx.fillStyle = hair; ctx.beginPath();
  if (L.hs === 'short') {
    ctx.moveTo(hx - R * 1.04, hy - 0.005);
    ctx.bezierCurveTo(hx - R * 1.15, hy + R * 1.35, hx + R * 1.15, hy + R * 1.35, hx + R * 1.04, hy - 0.005);
    ctx.lineTo(hx + R * 0.8, hy + R * 0.5);
    for (let i = 4; i >= 0; i--) { const xx = hx - R * 0.8 + R * 1.6 * i / 4; ctx.lineTo(xx + R * 0.2, hy + R * 0.42); ctx.lineTo(xx, hy + R * 0.58); }
    ctx.closePath();
  } else {
    ctx.moveTo(hx - R * 1.08, hy - (L.hs === 'bob' ? 0.08 : 0.02));
    ctx.bezierCurveTo(hx - R * 1.2, hy + R * 1.4, hx + R * 1.2, hy + R * 1.4, hx + R * 1.08, hy - (L.hs === 'bob' ? 0.08 : 0.02));
    ctx.lineTo(hx + R * 0.86, hy + R * 0.3);
    ctx.quadraticCurveTo(hx + R * 0.4, hy + R * 0.5, hx, hy + R * 0.32);
    ctx.quadraticCurveTo(hx - R * 0.4, hy + R * 0.5, hx - R * 0.86, hy + R * 0.3);
    ctx.closePath();
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.014;
  ctx.beginPath(); ctx.arc(hx - R * 0.1, hy + R * 0.25, R * 0.75, Math.PI * 0.55, Math.PI * 0.85); ctx.stroke();
  // 目
  const ex = k.eyeX * 0.006, ey = k.eyeY * 0.008, open = k.blink < 0 ? 0.12 : 1;
  for (const sd of [-1, 1]) {
    ctx.fillStyle = 'rgb(38,28,24)';
    ctx.beginPath(); ctx.ellipse(hx + sd * 0.043 + ex, hy - 0.005 + ey, 0.016, 0.021 * open, 0, 0, TAU); ctx.fill();
    if (open > 0.5) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(hx + sd * 0.043 + ex - 0.005, hy + 0.003 + ey, 0.0055, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = col(mulc(L.hair, lf)); ctx.lineWidth = 0.007;
    ctx.beginPath(); ctx.arc(hx + sd * 0.045, hy + 0.02, 0.022, Math.PI * 0.3, Math.PI * 0.7); ctx.stroke();
    ctx.fillStyle = 'rgba(240,120,120,0.28)'; ctx.beginPath(); ctx.ellipse(hx + sd * 0.072, hy - 0.04, 0.024, 0.016, 0, 0, TAU); ctx.fill();
  }
  // 鼻と口
  ctx.strokeStyle = col(mulc(sk, 0.75)); ctx.lineWidth = 0.008;
  ctx.beginPath(); ctx.arc(hx, hy - 0.028, 0.008, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
  if (k.mouth > 0.25) {
    const m = k.mouth;
    ctx.fillStyle = 'rgb(120,36,44)'; ctx.beginPath(); ctx.ellipse(hx, hy - 0.062, 0.024, 0.008 + 0.016 * m, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgb(232,120,120)'; ctx.beginPath(); ctx.ellipse(hx, hy - 0.07 - 0.006 * m, 0.014, 0.006 * m, 0, 0, TAU); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgb(130,50,50)'; ctx.lineWidth = 0.009;
    ctx.beginPath(); ctx.arc(hx, hy - 0.04, 0.026, Math.PI * 1.22, Math.PI * 1.78); ctx.stroke();
  }
}
