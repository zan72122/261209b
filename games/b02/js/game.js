'use strict';
/* ============================================================
   game.js — ボール・ハト・演出・入力・カメラ・ループ
   ============================================================ */
const NOTES = [523.25, 587.33, 659.25, 783.99, 880.0];
const CONTACT_T = 0.15;
const INTRO = 1.6;
const game = {
  t: 0, phase: 'play', phaseT: 0,
  sunOn: false, sunStart: 0, sunT: 0, front: -1e9, firstBoyon: false,
  lastInput: 0, taps: 0, active: null, queue: [], events: [],
  hint: { ball: null, alpha: 0, lift: 1, ring: 0, t: 0 },
  particles: [], pigeons: [], butterflies: [], nextChirp: 4, ambT: 0, boyons: 0
};
let balls = [];

function schedule(delay, fn) { game.events.push({ t: game.t + delay, fn }); }

/* ---------------- ボール ---------------- */
class Ball {
  constructor(i, x) {
    this.i = i; this.x = x; this.restX = x;
    const p = restPos(x); this.y = p[1];
    this.vx = 0; this.vy = 0; this.w = 0;
    this.rot = rnd(0, TAU); this.rock = 0;
    this.tilt = rnd(0.5, 1.2); this.yaw = rnd(0, TAU);
    this.sq = 0.035; this.sqv = 0; this.sqAng = -Math.PI / 2; this.hintSq = 0;
    this.mode = 'rest'; this.plan = null; this.held = false;
    this.color = hex(BALL_COLORS[i]);
    this.arrived = false; this.bounces = 0;
    this.pressT = 0; this.pressDrag = 0; this.pressStart = [0, 0];
    this.rdTarget = 0; this.rdDelay = 0; this.pendingTap = false;
  }
}
// シーム描画用（rot に揺れを足したもの）
Object.defineProperty(Ball.prototype, 'rotDraw', { get() { return this.rot + this.rock; } });

function grounded(b) { return b.mode === 'rest' || b.mode === 'press' || b.mode === 'wait' || b.mode === 'roll'; }
function squashSpring(b, target, dt) {
  if (b.held) return;
  const K = 900, C = 12;
  b.sqv += (-K * (b.sq - target) - C * b.sqv) * dt;
  b.sq += b.sqv * dt;
  b.sq = clamp(b.sq, -0.22, 0.4);
}

function stepBall(b, dt) {
  const t = game.t;
  if (b.mode === 'rest' || b.mode === 'press' || b.mode === 'wait') {
    if (!b.held) {
      // 風でほんの少しゆれる（転がる向きと一致）
      const target = 0.016 * Math.sin(t * 0.85 + b.i * 1.9) + 0.012 * (wind(b.x, t) - 0.35);
      b.rock += (target - b.rock) * Math.min(1, dt * 3);
      b.x = b.restX + b.rock * R;
      b.y = restPos(b.x)[1];
    }
    const n = gnormal(b.x);
    if (!b.held) b.sqAng = Math.atan2(n[1], n[0]);
    let tgt = 0.035;
    if (b.mode === 'press') { b.pressT += dt; tgt = 0.1 + Math.min(0.14, b.pressDrag / (2.5 * R) * 0.14) + Math.min(0.05, b.pressT * 0.15); }
    else if (b.mode === 'wait') tgt = 0.1;
    squashSpring(b, tgt, dt);
    return;
  }
  if (b.mode === 'roll') {
    if (!b.held) {
      const K = 20, C = 8.9;
      b.vx += (K * (b.restX - b.x) - C * b.vx) * dt;
      b.x += b.vx * dt;
      b.y = restPos(b.x)[1];
      b.rot += b.vx / R * dt;
      if (Math.abs(b.restX - b.x) < 0.6 && Math.abs(b.vx) < 4) {
        b.x = b.restX; b.vx = 0; b.mode = 'rest'; b.rock = 0;
        onRest(b);
      }
    }
    const n = gnormal(b.x); b.sqAng = Math.atan2(n[1], n[0]);
    squashSpring(b, 0.035, dt);
    return;
  }
  if (b.mode === 'contact') { stepContact(b, dt); return; }
  if (b.mode === 'rolldown') { stepRolldown(b, dt); return; }
  // ---- 空中 ----
  b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.w * dt;
  squashSpring(b, 0, dt);
  const pl = b.plan;
  if (pl.phase === 'in') {
    pl.t += dt;
    const T = pl.target;
    const dx = b.x - T.x, dy = b.y - T.y, d = Math.hypot(dx, dy);
    if ((d <= 2 * R && b.vx * dx + b.vy * dy < 0) || pl.t > pl.Tin + 0.06) beginContact(b);
    return;
  }
  // 他のボールにぶつかりそうなら、やさしくはね返す（保険）
  for (const o of balls) {
    if (o === b || o.mode === 'air' || o.mode === 'contact') continue;
    const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy);
    if (d < 2 * R * 0.97 && d > 0.01) {
      const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; o.sqv += Math.min(4, -vn * 0.006); }
      b.x += nx * (2 * R * 0.97 - d); b.y += ny * (2 * R * 0.97 - d);
      // 上に乗ってしまったら、行き先のほうへ転がり落ちる
      if (ny < -0.3) { const side = Math.sign(b.restX - o.x) || Math.sign(dx) || 1; b.vx += side * 2200 * dt; }
    }
  }
  const gd = gdist(b.x, b.y) - R;
  if (gd < 0) impact(b, gd);
  // 念のため: 長く宙にいたら地面へ
  pl.air = (pl.air || 0) + dt;
  if (pl.air > 4 && b.mode === 'air') { b.mode = 'roll'; b.vx = 0; b.vy = 0; b.y = restPos(b.x)[1]; if (game.active === b) game.active = null; }
}

function impact(b, gd) {
  const n = gnormal(b.x);
  b.x -= n[0] * gd; b.y -= n[1] * gd;
  const vn = b.vx * n[0] + b.vy * n[1];
  if (vn >= 0) return;
  const tx = -n[1], ty = n[0];
  let vt = b.vx * tx + b.vy * ty;
  const first = b.bounces === 0;
  vt *= first ? 0.3 : 0.7;
  const e = first ? 0.42 : 0.38;
  const vn2 = -vn * e;
  // 最初の着地: 予定の場所にちょうど止まるよう、草に勢いを吸わせる
  if (first && b.plan && b.plan.landX !== undefined && tx > 0.2) {
    let f = 0, v = vn2, k = 1;
    for (let i = 0; i < 4 && v >= 230; i++) { f += k * 2 * v / G; k *= 0.7; v *= 0.38; }
    if (f > 0.01) {
      const rem = (b.plan.landX - b.x) / tx;
      const need = clamp(rem / f, 0, 1e9);
      vt = Math.sign(vt) === Math.sign(rem) ? Math.min(Math.abs(vt), need) * Math.sign(rem) : 0;
    }
  }
  b.vx = tx * vt + n[0] * vn2; b.vy = ty * vt + n[1] * vn2;
  b.w = vt / R;
  b.sqAng = Math.atan2(n[1], n[0]);
  b.sqv += -vn * 0.0052;
  b.bounces++;
  const grass = b.x > HB - 40;
  if (-vn > 200) {
    AudioFX.land(-vn / 1000, grass);
    spawnLandFx(b, -vn, grass);
    startlePigeons(b.x, 230);
  }
  if (first && game.active === b) game.active = null;
  if (-vn < 230 || b.bounces >= 4) {
    b.mode = 'roll'; b.vx = vt * tx; b.vy = 0;
    b.y = restPos(b.x)[1];
  }
}

/* ---- 跳ねる計画 ---- */
function canTarget(o, b) { return o !== b && o.mode !== 'air' && o.mode !== 'contact' && o.mode !== 'rolldown'; }
function planLeap(b) {
  if (b.arrived || game.phase !== 'play') { hopInPlace(b, 1.5 * R, game.phase === 'play'); return; }
  let ahead = null, behind = null;
  for (const o of balls) {
    if (!canTarget(o, b)) continue;
    if (o.restX > b.restX + 5) { if (!ahead || o.restX < ahead.restX) ahead = o; }
    else if (o.restX < b.restX - 5) { if (!behind || o.restX > behind.restX) behind = o; }
  }
  if (ahead) leap(b, ahead, 'fwd');
  else if (behind && b.restX - behind.restX < 1.6 * S0) leap(b, behind, 'back');
  else hopInPlace(b, 1.3 * R, true);
}
function planLanding(b, T, type) {
  const occ = balls.filter(o => o !== b).map(o => o.restX);
  let x = type === 'fwd' ? T.restX + S0 : b.restX + 0.6 * S0;
  for (let k = 0; k < 12; k++) {
    let moved = false;
    for (const ox of occ) if (Math.abs(ox - x) < 0.9 * S0) { x = ox + S0; moved = true; }
    if (!moved) break;
  }
  if (x >= TS - 0.5 * S0) x = topSlot(b);
  return x;
}
function topSlot(b) {
  const occ = balls.filter(o => o !== b).map(o => o.restX);
  const free = TOP_SLOTS.filter(s => occ.every(ox => Math.abs(ox - s) > 65));
  let maxTop = -1e9;
  for (const ox of occ) if (ox >= TS - 30) maxTop = Math.max(maxTop, ox);
  const ah = free.filter(s => s > maxTop);
  if (ah.length) return ah[0];
  if (free.length) return free[free.length - 1];
  return TE - 60;
}
function leap(b, T, type) {
  const ang = type === 'fwd' ? 0.26 : 0.4;
  const n0 = [Math.sin(ang), -Math.cos(ang)];
  const tp = restPos(T.restX);
  const C = [tp[0] + n0[0] * 2 * R, tp[1] + n0[1] * 2 * R];
  const dx = Math.abs(C[0] - b.x);
  const ya = Math.min(C[1] - (0.45 * R + 0.12 * dx), b.y - 0.8 * R);
  const bl = ballistic(b.x, b.y, C[0], C[1], ya);
  b.vx = bl.vx; b.vy = bl.vy; b.mode = 'air'; b.w = b.vx / R * 0.5; b.bounces = 0;
  const landX = planLanding(b, T, type);
  b.plan = { type, phase: 'in', target: T, n0, Tin: bl.T, t: 0, landX };
  b.restX = landX;
  b.sqv = -5; b.sqAng = -Math.PI / 2;
  game.active = b;
  AudioFX.land(0.25, b.x > HB - 40);
  AudioFX.squeak(0.5);
}
function hopInPlace(b, h, block) {
  b.vx = 0; b.vy = -Math.sqrt(2 * G * h); b.mode = 'air'; b.w = 0; b.bounces = 0;
  b.plan = { type: 'hop', phase: 'out' };
  b.sqv = -5; b.sqAng = -Math.PI / 2;
  if (block) game.active = b;
  AudioFX.boyon(NOTES[b.i] / 4, 0.55);
  AudioFX.note(NOTES[b.i], 0.1);
}
function beginContact(b) {
  const pl = b.plan, T = pl.target;
  const dx = b.x - T.x, dy = b.y - T.y, d = Math.hypot(dx, dy) || 1;
  pl.n = d < 2.3 * R ? [dx / d, dy / d] : pl.n0;
  if (pl.n[1] > -0.3) pl.n = pl.n0;
  b.mode = 'contact'; pl.ct = 0;
  const vin = Math.hypot(b.vx, b.vy);
  T.held = true;
  AudioFX.boyon(NOTES[T.i] / 4, clamp(vin / 800, 0.6, 1.25));
  AudioFX.note(NOTES[T.i], 0.14);
  game.boyons++;
  if (!game.firstBoyon) { game.firstBoyon = true; }
}
function stepContact(b, dt) {
  const pl = b.plan, T = pl.target;
  pl.ct += dt;
  const u = clamp(pl.ct / CONTACT_T, 0, 1), d = Math.sin(Math.PI * u);
  const n = pl.n, ang = Math.atan2(n[1], n[0]);
  T.sq = 0.035 + 0.27 * d; T.sqv = 0; T.sqAng = ang;
  b.sq = 0.2 * d; b.sqv = 0; b.sqAng = ang;
  const tp = ballDrawPos(T);
  const dist = R * (1 - T.sq) + R * (1 - b.sq);
  b.x = tp[0] + n[0] * dist; b.y = tp[1] + n[1] * dist;
  b.rot += b.w * dt;
  if (u >= 1) launchOut(b);
}
function predictDrift(vx, vy) {
  let vt = vx, vn = vy, drift = 0, first = true;
  for (let k = 0; k < 4; k++) {
    vt *= first ? 0.3 : 0.7; vn *= first ? 0.42 : 0.38; first = false;
    if (vn < 230 * 0.4) break;
    drift += vt * 2 * vn / G;
  }
  return drift;
}
function launchOut(b) {
  const pl = b.plan, T = pl.target;
  T.held = false; T.sqv = -5.5;
  const landX = pl.landX, dir = landX >= b.x ? 1 : -1;
  const lo0 = Math.min(b.x, landX), hi0 = Math.max(b.x, landX);
  let top = Math.min(b.y, restPos(landX)[1]);
  for (const o of balls) { if (o === b) continue; if (o.restX > lo0 - R && o.restX < hi0 + R) top = Math.min(top, o.y - R - 1.25 * R); }
  for (let x = lo0; x <= hi0; x += 40) top = Math.min(top, ground(x) - 2.6 * R);
  let qx = landX, bl = null;
  const others = balls.filter(o => o !== b);
  for (let it = 0; it < 3; it++) {
    const q = restPos(qx), dx = Math.abs(qx - b.x);
    const ya = top - (1.2 * R + 0.2 * dx);
    bl = ballistic(b.x, b.y, qx, q[1], ya);
    const tdn = Math.sqrt(2 * Math.max(2, q[1] - ya) / G);
    const drift = Math.min(0.6 * S0, predictDrift(Math.abs(bl.vx), G * tdn));
    qx = landX - dir * drift;
    // 最初に着く場所が他のボールと重ならないように
    for (const o of others) {
      const between = dir > 0 ? (o.restX > qx - 2.25 * R && o.restX < landX) : (o.restX < qx + 2.25 * R && o.restX > landX);
      if (between) qx = o.restX + dir * 2.25 * R;
    }
  }
  b.vx = bl.vx; b.vy = bl.vy; b.mode = 'air'; pl.phase = 'out'; b.bounces = 0;
  b.sq = 0; b.sqv = -7.5;
  b.w = b.vx / R * 0.7;
}
function onRest(b) {
  if (game.phase === 'play' && b.restX >= TS - 30) b.arrived = true;
  if (b.pendingTap) {
    b.pendingTap = false;
    if (game.phase === 'play') { b.mode = 'wait'; game.queue.push(b); }
  }
}

/* ---- ころころ下り（もう一度あそぶ） ---- */
function stepRolldown(b, dt) {
  if (b.rdDelay > 0) { b.rdDelay -= dt; squashSpring(b, 0.035, dt); return; }
  const s = slope(b.x);
  let ax = 0.6 * G * s / (1 + s * s);
  ax -= Math.sign(b.vx) * 0.02 * G;
  if (b.x < HB + 2) {
    const d = b.x - b.rdTarget;
    if (d > 1 && b.vx < 0) ax = b.vx * b.vx / (2 * d);
    else ax = -b.vx * 6;
  }
  b.vx += ax * dt; b.x += b.vx * dt;
  b.y = restPos(b.x)[1];
  b.rot += b.vx / R * dt;
  const n = gnormal(b.x); b.sqAng = Math.atan2(n[1], n[0]);
  squashSpring(b, 0.035 + Math.min(0.03, Math.abs(b.vx) / 30000), dt);
  if (Math.abs(b.vx) > 300) startlePigeons(b.x, 260);
  if ((b.x < HB && (b.x <= b.rdTarget + 0.8 || b.vx > -3))) {
    b.x = b.rdTarget; b.restX = b.rdTarget; b.vx = 0; b.mode = 'rest'; b.rock = 0;
  }
}

/* ---------------- ハト ---------------- */
class Pigeon {
  constructor(x, d) {
    this.x = x; this.d = d; this.scale = 1.02 - d * 0.28; this.gy = -(10 + d * 62);
    this.y = this.gy; this.dir = rnd() < 0.5 ? -1 : 1;
    this.state = 'peck'; this.timer = rnd(0.5, 3); this.step = 0; this.peck = rnd(); this.flap = 0;
    this.vx = 0; this.vy = 0; this.flyT = 0; this.landX = x;
  }
}
function startlePigeons(x, rad, force) {
  let any = false;
  for (const p of game.pigeons) {
    if (p.state === 'fly' || p.state === 'land') continue;
    if (!force && Math.abs(p.x - x) > rad) continue;
    const away = force ? (rnd() < 0.5 ? -1 : 1) : (p.x >= x ? 1 : -1);
    p.state = 'fly'; p.dir = away; p.vx = away * rnd(170, 260); p.vy = -rnd(360, 480);
    p.flyT = force ? rnd(3.5, 5) : rnd(2.2, 3.5); p.flap = rnd();
    // 着地点（ボールから離れた広場）
    let lx = 0, tries = 0;
    do { lx = rnd(80, HB - 120); tries++; } while (tries < 20 && balls.some(b => Math.abs(b.restX - lx) < 160));
    p.landX = lx;
    any = true;
  }
  if (any) AudioFX.flutter(force ? 1.2 : 0.8);
}
function stepPigeon(p, dt) {
  if (p.state === 'fly' || p.state === 'land') {
    p.flyT -= dt;
    const ty = p.flyT > 0.9 ? p.gy - 330 - 60 * Math.sin(p.landX) : p.gy;
    const tx = p.flyT > 0.9 ? p.landX + Math.sin(game.t * 0.8 + p.d * 5) * 260 : p.landX;
    const ax = clamp((tx - p.x) * 2.2 - p.vx * 1.1, -700, 700);
    const ay = clamp((ty - p.y) * 3.2 - p.vy * 1.6, -900, 900);
    p.vx += ax * dt; p.vy += ay * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (Math.abs(p.vx) > 30) p.dir = p.vx > 0 ? 1 : -1;
    p.flap += dt * (p.vy < -40 || p.flyT < 0.9 ? 8.5 : 4.5);
    if (p.flyT <= 0.9) p.state = 'land';
    if (p.state === 'land' && Math.abs(p.y - p.gy) < 4 && Math.abs(p.x - p.landX) < 30 && p.flyT < 0.4) {
      p.y = p.gy; p.state = 'peck'; p.timer = rnd(1, 3); p.vx = p.vy = 0;
    }
    if (p.flyT < -3) { p.y = p.gy; p.x = p.landX; p.state = 'peck'; p.vx = p.vy = 0; }
    return;
  }
  p.timer -= dt;
  if (p.state === 'walk') {
    p.x += p.dir * 24 * p.scale * dt; p.step += dt * 2.6;
    if (p.x < 40 || p.x > HB - 80) p.dir *= -1;
  } else if (p.state === 'peck') {
    p.peck += dt * 2.4; if (p.peck > 1) p.peck -= 1;
  }
  if (p.timer <= 0) {
    const r = rnd();
    p.state = r < 0.45 ? 'walk' : (r < 0.85 ? 'peck' : 'idle');
    if (p.state === 'walk' && rnd() < 0.4) p.dir *= -1;
    p.timer = rnd(1.2, 3.5); p.peck = 0;
  }
}

/* ---------------- 粒子 ---------------- */
function spawnLandFx(b, v, grass) {
  const gx = b.x, gy = ground(gx);
  const k = clamp(v / 1000, 0.3, 1.2);
  if (!grass) {
    for (let i = 0; i < 10; i++) game.particles.push({ kind: 'dust', x: gx + rnd(-R, R) * 0.9, y: gy - rnd(2, 10), vx: rnd(-90, 90) * k, vy: -rnd(5, 30), r: rnd(10, 20) * k, age: 0, life: rnd(0.7, 1.1) });
  } else {
    for (let i = 0; i < 9; i++) game.particles.push({ kind: 'grass', x: gx + rnd(-R, R) * 0.7, y: gy - 2, vx: rnd(-120, 120), vy: -rnd(120, 320) * k, a: rnd(TAU), age: 0, life: rnd(0.5, 0.8) });
    releaseSeeds(gx, 160, 0.5);
  }
}
function releaseSeeds(x, rad, amt) {
  for (const f of flowers) {
    if (f.kind !== 2 || f.seeds <= 0.05 || Math.abs(f.x - x) > rad) continue;
    const n = Math.round(4 + amt * 6);
    for (let i = 0; i < n; i++) game.particles.push({ kind: 'seed', x: f.x + rnd(-6, 6), y: f.y - 16 * f.s + rnd(-6, 6), vx: rnd(10, 40), vy: -rnd(10, 40), a: rnd(-1, 1), age: 0, life: rnd(6, 10) });
    f.seeds = Math.max(0, f.seeds - amt);
  }
}
function stepParticles(dt) {
  const t = game.t, list = game.particles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.age += dt;
    if (p.age >= p.life) { list.splice(i, 1); continue; }
    if (p.kind === 'dust') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; }
    else if (p.kind === 'grass') { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += 8 * dt; }
    else if (p.kind === 'seed') {
      const w = wind(p.x, t);
      p.vx += ((25 + 70 * w) - p.vx) * dt * 0.8; p.vy += ((-14 + 10 * Math.sin(p.age * 1.3 + p.a * 3)) - p.vy) * dt * 0.8;
      p.x += p.vx * dt; p.y += p.vy * dt;
    } else if (p.kind === 'leaf') {
      const w = wind(p.x, t);
      p.x += (Math.sin(p.age * 2.6 + p.r) * 40 + w * 50 * (1 + WIND_BOOST)) * dt; p.y += (42 + Math.cos(p.age * 3.1) * 18) * dt; p.a += dt * 2;
      if (p.y > ground(p.x) - 2) { p.y = ground(p.x) - 2; p.age = Math.max(p.age, p.life - 1); }
    }
  }
  if (list.length > 400) list.splice(0, list.length - 400);
}

/* ---------------- チョウ ---------------- */
function initButterflies() {
  const spots = [[HB + 380, -150], [TS + 250, -HH - 110], [TS - 300, -HH + 40]];
  game.butterflies = spots.map((s, i) => ({ hx: s[0], hy: s[1], x: s[0], y: s[1], ph: rnd(), dir: 1, s: rnd(TAU), a: 0, k: i }));
}
function stepButterflies(dt) {
  const t = game.t;
  for (const b of game.butterflies) {
    if (game.phase === 'celebrate' || game.phase === 'done') { b.hx += (CLUSTER_X - 120 + b.k * 120 - b.hx) * dt * 0.3; b.hy += ((-HH - 150 - b.k * 30) - b.hy) * dt * 0.3; }
    const nx = b.hx + Math.sin(t * 0.37 + b.s) * 150 + Math.sin(t * 1.27 + b.s * 2) * 40;
    const ny = b.hy + Math.sin(t * 0.53 + b.s) * 50 + Math.sin(t * 2.1 + b.s) * 14;
    if (Math.abs(nx - b.x) > 0.01) b.dir = nx > b.x ? 1 : -1;
    b.x = nx; b.y = ny; b.ph += dt * 7.5;
  }
}

/* ---------------- 演出 ---------------- */
function startSun() {
  if (game.sunOn) return;
  game.sunOn = true; game.sunStart = game.t;
  AudioFX.sunrise(); AudioFX.whoosh(0.5);
  schedule(1.1, () => startlePigeons(0, 0, true));
  schedule(1.6, () => AudioFX.chirp(0.06));
  schedule(2.3, () => AudioFX.chirp(0.05));
}
function sortedBalls() { return balls.slice().sort((a, b) => a.restX - b.restX); }
function startGather() {
  game.phase = 'gather'; game.phaseT = 0;
  const s = sortedBalls();
  s.forEach((b, k) => { b.restX = CLUSTER_X + (k - 2) * 2.12 * R; b.mode = 'roll'; b.vx = 0; });
}
function startCelebrate() {
  game.phase = 'celebrate'; game.phaseT = 0;
  const s = sortedBalls();
  s.forEach((b, k) => schedule(0.35 + k * 0.3, () => { hopInPlace(b, 1.35 * R, false); }));
  schedule(2.25, () => {
    s.forEach((b, k) => { if (b.mode !== 'air') { b.vy = -Math.sqrt(2 * G * 2.1 * R); b.vx = 0; b.mode = 'air'; b.plan = { type: 'hop', phase: 'out' }; b.bounces = 0; b.sqv = -6; } });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => AudioFX.note(f, 0.12, i * 0.02, 2));
    AudioFX.boyon(130.8, 1.0);
    releaseSeeds(CLUSTER_X, 900, 1);
    for (let i = 0; i < 6; i++) schedule(0.3 + i * 0.5, () => AudioFX.chirp(0.05));
  });
  schedule(3.2, () => { for (let i = 0; i < 14; i++) game.particles.push({ kind: 'leaf', x: TREE_X + rnd(-320, 320), y: -HH - 650 + rnd(-120, 140), r: rnd(TAU), a: rnd(TAU), age: 0, life: rnd(5, 8) }); });
}
function startRolldown() {
  game.phase = 'rolldown'; game.phaseT = 0;
  AudioFX.whoosh(1.1);
  const s = sortedBalls();
  s.forEach((b, k) => {
    b.mode = 'rolldown'; b.rdDelay = 1.4 + k * 0.95; b.vx = -230; b.rdTarget = START_X[k]; b.arrived = false; b.restX = START_X[k];
    schedule(1.4 + k * 0.95, () => AudioFX.roll(0.9));
  });
  for (let i = 0; i < 18; i++) game.particles.push({ kind: 'leaf', x: TREE_X + rnd(-360, 360), y: -HH - 640 + rnd(-140, 140), r: rnd(TAU), a: rnd(TAU), age: 0, life: rnd(4, 7) });
  releaseSeeds(CLUSTER_X, 1400, 1);
}

/* ---------------- ヒント（手が押してみせる） ---------------- */
function bestHintBall() {
  let best = null;
  for (const b of balls) if (!b.arrived && b.mode === 'rest' && (!best || b.restX < best.restX)) best = b;
  return best;
}
function updateHint(dt) {
  const h = game.hint;
  const idle = game.t - game.lastInput;
  const quiet = !game.active && game.queue.length === 0 && balls.every(b => b.mode === 'rest');
  const want = game.phase === 'play' && quiet && idle > (game.taps ? 7.5 : 2.6);
  if (want) {
    if (!h.ball || h.ball.mode !== 'rest' || h.ball.arrived || h.alpha < 0.02) { if (h.ball) h.ball.hintSq = 0; h.ball = bestHintBall(); }
    h.t += dt; h.alpha = Math.min(1, h.alpha + dt * 2);
  } else {
    h.alpha = Math.max(0, h.alpha - dt * 5);
    if (h.alpha === 0) { h.t = 0; if (h.ball) h.ball.hintSq = 0; }
  }
  const c = h.t % 2.0;
  h.lift = c < 0.55 ? 1 - easeInOut(c / 0.55) : (c < 0.95 ? 0 : easeInOut((c - 0.95) / 0.45));
  const press = c > 0.45 && c < 1.05 ? Math.sin((c - 0.45) / 0.6 * Math.PI) : 0;
  h.ring = c > 0.95 && c < 1.6 ? (c - 0.95) / 0.65 : 0;
  if (h.ball) h.ball.hintSq = h.alpha * press * 0.1;
}

/* ---------------- 入力 ---------------- */
const pointers = new Map();
function toWorld(cx, cy) { return [(cx * DPR - W / 2) / Z + cam.x, (cy * DPR - H / 2) / Z + cam.y]; }
function pickBall(wx, wy) {
  let best = null, bd = Math.max(1.7 * R, 64 * DPR / Z);
  for (const b of balls) {
    if (b.mode !== 'rest' && b.mode !== 'roll') continue;
    const p = ballDrawPos(b), d = Math.hypot(p[0] - wx, p[1] - wy);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}
function onDown(e) {
  e.preventDefault();
  AudioFX.unlock();
  game.lastInput = game.t;
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  const b = (game.phase === 'play' || game.phase === 'done') ? pickBall(wx, wy) : null;
  if (b && b.mode === 'roll') {
    // 転がっている途中: 止まったら跳ねる
    if (game.phase === 'play') b.pendingTap = true;
    b.sqv += 2.5;
    pointers.set(e.pointerId, { ball: null });
    AudioFX.squeak(0.6);
  } else if (b) {
    b.mode = 'press'; b.pressT = 0; b.pressDrag = 0; b.pressStart = [wx, wy];
    pointers.set(e.pointerId, { ball: b });
    AudioFX.squeak(0.8);
  } else {
    pointers.set(e.pointerId, { ball: null });
    ambientTap(wx, wy);
  }
  try { cv.setPointerCapture(e.pointerId); } catch (err) { }
}
function onMove(e) {
  const p = pointers.get(e.pointerId);
  if (!p || !p.ball) return;
  e.preventDefault();
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  p.ball.pressDrag = Math.hypot(wx - p.ball.pressStart[0], wy - p.ball.pressStart[1]);
  game.lastInput = game.t;
}
function onUp(e) {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (!p || !p.ball) return;
  e.preventDefault();
  release(p.ball);
}
function release(b) {
  if (b.mode !== 'press') return;
  game.taps++; game.lastInput = game.t;
  if (game.phase === 'done') { hopInPlace(b, 1.5 * R, false); return; }
  if (game.phase !== 'play') { b.mode = 'rest'; return; }
  if (game.active || balls.some(o => o.mode === 'air' || o.mode === 'contact')) { b.mode = 'wait'; game.queue.push(b); }
  else planLeap(b);
}
function ambientTap(wx, wy) {
  game.particles.push({ kind: 'ring', x: wx, y: wy, r: 6, age: 0, life: 0.45 });
  // ハト
  for (const p of game.pigeons) if (p.state !== 'fly' && Math.hypot(p.x - wx, p.y - 15 - wy) < 70) { startlePigeons(p.x, 60); return; }
  const gy = ground(wx);
  // 丘の上の木
  if (Math.abs(wx - TREE_X) < 380 && wy < gy - 250 && wy > gy - 900) {
    for (let i = 0; i < 4; i++) game.particles.push({ kind: 'leaf', x: wx + rnd(-40, 40), y: wy + rnd(-20, 20), r: rnd(TAU), a: rnd(TAU), age: 0, life: rnd(4, 6) });
    AudioFX.chirp(0.05);
    return;
  }
  if (wy < gy - 30) { AudioFX.chirp(0.045); return; }
  // 地面
  if (wx > HB - 60) {
    releaseSeeds(wx, 90, 0.6);
    for (let i = 0; i < 5; i++) game.particles.push({ kind: 'grass', x: wx + rnd(-15, 15), y: wy, vx: rnd(-80, 80), vy: -rnd(80, 200), a: rnd(TAU), age: 0, life: 0.6 });
  } else {
    for (let i = 0; i < 4; i++) game.particles.push({ kind: 'dust', x: wx + rnd(-12, 12), y: wy, vx: rnd(-40, 40), vy: -rnd(5, 20), r: rnd(6, 12), age: 0, life: 0.8 });
  }
}

/* ---------------- カメラ ---------------- */
function cameraTarget() {
  const aspect = W / H;
  const maxVh = aspect < 1 ? 3400 : 1650;
  if (game.phase === 'done' || (game.phase === 'celebrate' && game.phaseT > 2.9) || game.t < INTRO) {
    const x0 = game.t < INTRO ? 100 : 150, x1 = TE + 260, y0 = -HH - 470, y1 = 150;
    let vh = Math.max(y1 - y0, (x1 - x0) / aspect); vh = Math.min(vh, aspect < 1 ? 4200 : 1950);
    return [(x0 + x1) / 2, (y0 + y1) / 2 - vh * 0.04, vh];
  }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const b of balls) {
    let bx = b.x, by = b.y;
    if (b.mode === 'air' || b.mode === 'contact') { const p = restPos(b.restX); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); bx = clamp(b.x, x0, x1); by = p[1]; }
    if (b.mode === 'rolldown' && b.rdDelay > 0) { }
    x0 = Math.min(x0, bx); x1 = Math.max(x1, bx); y0 = Math.min(y0, by); y1 = Math.max(y1, by);
  }
  const all = balls.every(b => b.arrived);
  // 広場にいる間は丘が見えるよう前を広めに
  const lead = (all ? 2.6 * R : (x1 < HB ? 12 * R : 7 * R)) * clamp(aspect, 0.25, 1);
  x0 -= 2.6 * R; x1 += lead; y0 -= 3.8 * R; y1 += 2.5 * R;
  let vh = Math.max(y1 - y0, (x1 - x0) / aspect);
  vh = clamp(vh, 880, maxVh);
  return [(x0 + x1) / 2, (y0 + y1) / 2 - vh * 0.11, vh];
}
function updateCamera(dt) {
  const [tx, ty, tvh] = cameraTarget();
  const rate = game.t < INTRO ? 8 : (game.t < INTRO + 3 ? 1.1 : (game.phase === 'done' || game.phase === 'celebrate' ? 0.9 : 1.5));
  const k = 1 - Math.exp(-dt * rate);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.vh += (tvh - cam.vh) * k * 0.85;
  Z = H / cam.vh;
}

/* ---------------- 進行 ---------------- */
function step(dt) {
  game.t += dt; game.phaseT += dt;
  for (let i = game.events.length - 1; i >= 0; i--) if (game.events[i].t <= game.t) { const e = game.events[i]; game.events.splice(i, 1); e.fn(); }
  // 大きな変化: 最初のボヨン（なければ30秒）で雲が晴れる
  if (!game.sunOn && (game.firstBoyon || game.t > 30)) startSun();
  if (game.sunOn) {
    game.sunT = clamp((game.t - game.sunStart) / 4.4, 0, 1);
    const u = smooth((game.sunT - 0.06) / 0.84);
    game.front = lerp(-0.4 * W, 1.45 * W, u);
  }
  for (const b of balls) stepBall(b, dt);
  if (!game.active && game.queue.length && balls.every(o => o.mode !== 'air' && o.mode !== 'contact')) {
    const nb = game.queue.shift();
    if (nb.mode === 'wait') planLeap(nb);
  }
  for (const p of game.pigeons) stepPigeon(p, dt);
  stepButterflies(dt);
  stepParticles(dt);
  updateHint(dt);
  // 場面の切り替え
  if (game.phase === 'play') {
    if (balls.every(b => b.arrived && b.mode === 'rest') && !game.active && game.queue.length === 0 && pointers.size === 0) startGather();
  } else if (game.phase === 'gather') {
    if (balls.every(b => b.mode === 'rest')) startCelebrate();
  } else if (game.phase === 'celebrate') {
    if (game.phaseT > 6.5 && balls.every(b => b.mode === 'rest')) { game.phase = 'done'; game.phaseT = 0; }
  } else if (game.phase === 'done') {
    if (game.t - game.lastInput > 16 && game.phaseT > 14 && balls.every(b => b.mode === 'rest')) startRolldown();
  } else if (game.phase === 'rolldown') {
    WIND_BOOST = game.phaseT < 4 ? 1.6 * Math.sin(Math.min(1, game.phaseT / 4) * Math.PI) : 0;
    if (game.phaseT > 2 && balls.every(b => b.mode === 'rest')) { game.phase = 'play'; game.phaseT = 0; game.lastInput = game.t; WIND_BOOST = 0; }
  }
  // 環境音
  if (game.t > game.nextChirp) { AudioFX.chirp(game.sunT > 0.5 ? 0.045 : 0.025); game.nextChirp = game.t + (game.sunT > 0.5 ? rnd(1.8, 5) : rnd(6, 12)); }
  game.ambT -= dt;
  if (game.ambT <= 0) { game.ambT = 0.3; AudioFX.setAmbient(clamp(wind(cam.x, game.t), 0, 1.5), game.sunT); }
}

/* ---------------- 描画 ---------------- */
function render(dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  Z = H / cam.vh;
  const t = game.t;
  drawSky();
  drawClouds(dt);
  drawStrip(ART.farCity, 0.06);
  drawStrip(ART.farTrees, 0.12);
  drawGroundBand();
  drawStrip(ART.parkTrees, 0.35);
  drawStrip(ART.playground, 0.62);
  drawSwings();
  drawStrip(ART.nearProps, 0.85);
  drawTerrain();
  drawHillBench();
  drawHillTree(t);
  setLayer(1);
  ctx.save(); shadowClipPath(); ctx.clip();
  for (const p of game.pigeons) drawPigeonShadow(p);
  for (const b of balls) drawBallShadow(b);
  ctx.restore();
  for (const p of game.pigeons) if (p.state !== 'fly' && p.state !== 'land') drawPigeon(p, t);
  const order = balls.slice().sort((a, b) => (a.mode === 'air' || a.mode === 'contact' ? 1 : 0) - (b.mode === 'air' || b.mode === 'contact' ? 1 : 0));
  for (const b of order) drawBall(b);
  drawCrestGrass(t);
  drawFlowers(t);
  drawParticles(game.particles);
  if (game.sunT > 0.3) { ctx.globalAlpha = clamp((game.sunT - 0.3) * 2, 0, 1); for (const b of game.butterflies) drawButterfly(b, t); ctx.globalAlpha = 1; }
  for (const p of game.pigeons) if (p.state === 'fly' || p.state === 'land') drawPigeon(p, t);
  drawVeil();
  drawVignette();
  drawHand(game.hint);
}

/* ---------------- 起動 ---------------- */
function resize() {
  // 大きな画面ではピクセル数を抑える（重くならないように）
  const area = Math.max(1, window.innerWidth * window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / area));
  W = Math.max(1, Math.floor(window.innerWidth * DPR)); H = Math.max(1, Math.floor(window.innerHeight * DPR));
  cv.width = W; cv.height = H;
  Z = H / cam.vh;
}
let lastNow = 0, acc = 0;
function frame(now) {
  let dt = (now - lastNow) / 1000; lastNow = now;
  if (!(dt > 0)) dt = 1 / 60;
  dt = Math.min(dt, 0.1);
  acc += dt;
  const h = 1 / 120; let n = 0;
  while (acc >= h && n < 12) { step(h); acc -= h; n++; }
  if (n >= 12) acc = 0;
  updateCamera(dt);
  render(dt);
  requestAnimationFrame(frame);
}
function boot() {
  cv = document.getElementById('c');
  ctx = cv.getContext('2d', { alpha: false });
  buildArt();
  makePatterns();
  initClouds(); initTerrainDeco(); initFlowers(); initButterflies();
  balls = START_X.map((x, i) => new Ball(i, x));
  for (let i = 0; i < 7; i++) game.pigeons.push(new Pigeon(60 + i * 150 + rnd(-40, 40), rnd()));
  resize();
  const [tx, ty, tvh] = cameraTarget(); cam.x = tx; cam.y = ty; cam.vh = tvh; Z = H / cam.vh;
  window.addEventListener('resize', resize);
  cv.addEventListener('pointerdown', onDown, { passive: false });
  cv.addEventListener('pointermove', onMove, { passive: false });
  cv.addEventListener('pointerup', onUp, { passive: false });
  cv.addEventListener('pointercancel', onUp, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('touchstart', () => AudioFX.unlock(), { passive: true });
  document.addEventListener('touchend', () => AudioFX.unlock(), { passive: true });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && AudioFX.ctx) AudioFX.ctx.resume(); });
  lastNow = performance.now();
  requestAnimationFrame(frame);
  // 動作確認用の入口（画面には何も出さない）
  window.__b02 = {
    game, balls: () => balls, cam,
    screenOf(i) { const p = ballDrawPos(balls[i]); return [sx(p[0]) / DPR, sy(p[1]) / DPR]; },
    rearIndex() { const b = bestHintBall(); return b ? b.i : -1; },
    sun() { startSun(); },
    step(sec) { const h = 1 / 120; for (let k = 0; k < sec * 120; k++) step(h); updateCamera(sec); }
  };
}
window.addEventListener('load', boot);
