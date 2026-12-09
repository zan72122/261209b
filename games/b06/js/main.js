'use strict';
// ---- ゲーム進行：入力・同時ジャンプ・風船イベント・ヒント・描画ループ ----
const KIDS = [
  makeKid({ id: 0, pref: 0, mode: 'mat', x: 0, z: 0.05, y: 0.3, vy: 0, look: { skin: [246, 210, 182], hair: [42, 30, 26], hs: 'pig', tie: [250, 214, 60], shirt: [240, 112, 128], bottom: [74, 104, 156] } }),
  makeKid({ id: 1, pref: -1, x: -2.6, z: -0.95, look: { skin: [238, 198, 166], hair: [30, 24, 22], hs: 'short', shirt: [250, 200, 56], bottom: [44, 58, 100] } }),
  makeKid({ id: 2, pref: -2, x: -3.15, z: -0.4, look: { skin: [248, 214, 190], hair: [56, 38, 30], hs: 'bob', shirt: [116, 192, 226], dress: true, legs: [206, 200, 222], bottom: [116, 192, 226] } }),
  makeKid({ id: 3, pref: 1, x: 2.75, z: -0.95, look: { skin: [236, 196, 160], hair: [36, 28, 24], hs: 'short', shirt: [236, 98, 52], stripe: [250, 238, 226], bottom: [150, 130, 92] } }),
];
const SX = [[], [0], [-0.45, 0.45], [-0.75, 0, 0.75], [-1.0, -0.34, 0.34, 1.0]];
const SZ = [0.12, -0.1, 0.1, -0.12];
const HN = [0, 0.85, 1.9, 3.5, 5.9];
const GRP = { st: 'idle', t: 0, mem: [], last: -99, lastLaunch: 0, singles: 0, win: 1.3, auto: false };
const EV = { st: 'none', t: 0, grabbed: false };
const FX = { rip: [], leaves: [], sparks: [] };
const HINT = { a: 0, x: 0, y: 0, press: 0, idx: 0, t: 0, first: true };
let DRAG = null, lastJoin = 0, pendingRustle = -1, windTimer = 0;

const matKids = () => KIDS.filter(k => k.mode === 'mat');
const waitKids = () => KIDS.filter(k => k.mode === 'wait');

function assignSlots() {
  const list = KIDS.filter(k => k.mode === 'mat' || k.mode === 'join').sort((a, b) => a.pref - b.pref);
  const n = list.length;
  list.forEach((k, i) => { k.tx = SX[n][i]; k.tz = SZ[i]; });
}

function kidScreen(k) {
  const p = proj(k.x, kidFootY(k) + 0.6, k.z);
  return [p[0], p[1], Math.max(0.6 * p[2], 42)];
}

function joinKid(k) {
  if (k.mode !== 'wait' && k.mode !== 'drag') return;
  k.mode = 'join'; k.joinT = 0; k.j0 = [k.x, Math.max(0, k.wy), k.z]; k.hopY = 0; k.act = '';
  assignSlots(); AU.hop(); lastJoin = G.time;
}

function readyKid(k) {
  if (k.mode !== 'mat') return;
  if (GRP.st === 'sync') {
    if (GRP.t < 0.3 && !GRP.mem.includes(k) && k.y < 0.35 && k.ph !== 'air') { k.ready = true; k.ph = 'sync'; k.holdD = -Math.min(0, k.y); GRP.mem.push(k); AU.pop(); }
    else if (!GRP.mem.includes(k)) k.ready = true;
    return;
  }
  if (k.ready) { k.wiggle = 1; }
  k.ready = true; GRP.last = G.time; GRP.auto = false; AU.pop(0.07);
  if (k.ph === 'contact' && k.ct / k.cT >= 0.5) { k.ph = 'hold'; k.holdD = -k.y; }
}

function startSync(mem) {
  GRP.st = 'sync'; GRP.t = 0; GRP.mem = mem; GRP.ticks = 0;
  for (const k of mem) k.ph = 'sync';
  AU.tick(0.07);
}

function groupUpdate(dt) {
  const mk = matKids();
  if (GRP.st === 'idle') {
    const ready = mk.filter(k => k.ready);
    if (ready.length) {
      const all = ready.length === mk.length;
      const holders = ready.filter(k => k.ph === 'hold');
      const win = all ? 0.25 : GRP.win;
      const el = G.time - GRP.last;
      if (holders.length && el > win && (holders.length === ready.length || el > win + 1.4)) startSync(holders);
    }
    // 自動：しばらく何もしないと、みんなで声をかけあって跳ぶ
    const quiet = G.time - Math.max(GRP.lastLaunch, lastJoin, G.lastInputG || 0);
    if (!ready.length && mk.length >= 2 && quiet > (BAL.caught ? 9 : 6.5) && EV.st === 'none' && mk.every(k => k.ph !== 'air' || k.y < 1.2)) {
      for (const k of mk) { k.ready = true; if (k.ph === 'contact' && k.ct / k.cT >= 0.5) { k.ph = 'hold'; k.holdD = -k.y; } }
      GRP.last = G.time; GRP.auto = true;
    }
  } else if (GRP.st === 'sync') {
    GRP.t += dt;
    const t = GRP.t, T1 = 0.3, T2 = 0.56, T3 = 0.7, n = GRP.mem.length, pushD = 0.2 + 0.12 * n;
    if (t > T1 && GRP.ticks === 0) { GRP.ticks = 1; AU.tick(0.09); }
    for (const k of GRP.mem) {
      let d, A;
      if (t < T1) { const u = t / T1; d = 0.15 - 0.11 * Math.sin(Math.PI * u); A = 0.3 + 0.9 * Math.sin(Math.PI * u); }
      else if (t < T2) { const u = (t - T1) / (T2 - T1); d = lerp(0.15, pushD, Math.sin(Math.PI / 2 * u)); A = lerp(0.3, 0.1, u); }
      else { const u = Math.min(1, (t - T2) / (T3 - T2)); d = pushD * Math.cos(Math.PI / 2 * u); A = 0.1 + 2.7 * u; }
      k.y = -d; k.syncC = clamp(0.15 + d / 0.62, 0, 1) * 0.9; k.syncA = A;
    }
    if (t >= T3) launch(GRP.mem);
  }
}

function launch(mem) {
  const n = mem.length, H = HN[Math.min(4, n)];
  for (const k of mem) {
    k.ph = 'air'; k.y = 0; k.vy = Math.sqrt(2 * GRAV * H) * (1 + (RND() - 0.5) * 0.015); k.big = n; k.ready = false;
  }
  for (const k of matKids()) if (!mem.includes(k) && k.ph === 'contact') k.boost = Math.sqrt(2 * GRAV * Math.min(1.2, 0.3 * n));
  GRP.st = 'idle'; GRP.mem = []; GRP.lastLaunch = G.time;
  if (n === 1 && matKids().length >= 2) GRP.singles++; else if (n >= 2) GRP.singles = 0;
  GRP.win = GRP.singles >= 2 ? 2.1 : 1.3;
  TR.osc = -0.04 * n; TR.oscV = 0;
  const cx = mem.reduce((s, k) => s + k.x, 0) / n;
  TR.ring.push({ x: cx * 0.5, t: 0, n });
  AU.boing(0.1 + 0.05 * n, 210 - 28 * n); AU.whoosh(0.04 + 0.05 * n, 0.4 + 0.25 * n);
  if (n >= 2) AU.chord(n);
  if (n >= 2) { updateSparrows(0, true); for (const w of waitKids()) w.cheer = 1.6; }
  GARDEN.dog.ex = Math.min(1, 0.3 + 0.25 * n);
  if (n >= 3) pendingRustle = G.time + Math.sqrt(2 * GRAV * H) / GRAV * 0.85;
  if (n >= 4 && !BAL.caught && EV.st === 'none') { EV.st = 'rise'; EV.t = 0; EV.grabbed = false; }
}

function spawnLeaves(n, x0, x1, y0, y1) {
  for (let i = 0; i < n; i++) FX.leaves.push({ p: [rr(x0, x1), rr(y0, y1), rr(0.6, 1.8)], v: [rr(-0.2, 0.2), rr(-0.2, 0.2), 0], r: RND() * TAU, vr: rr(-4, 4), c: [rr(70, 120), rr(130, 170), rr(50, 70)], life: 6 });
}

function eventUpdate(dt, rdt) {
  const mk = matKids();
  if (EV.st === 'rise') {
    const top = mk.reduce((m, k) => Math.max(m, k.big >= 4 ? k.y : 0), 0);
    const lead = mk.find(k => k.big >= 4);
    if (lead && lead.vy < 2.4 && top > 3) { EV.st = 'slow'; EV.t = 0; G.tsT = 0.2; }
  } else if (EV.st === 'slow') {
    EV.t += rdt;
    const lead = mk.find(k => k.big >= 4);
    if (!EV.grabbed && (!lead || lead.vy < 0.4 || EV.t > 0.9)) {
      EV.grabbed = true; BAL.caught = true;
      const ks = mk.slice().sort((a, b) => a.x - b.x), bs = BAL.list.slice().sort((a, b) => a.p[0] - b.p[0]);
      bs.forEach((b, i) => { const k = ks[i % ks.length]; b.kid = KIDS.indexOf(k); k.balloon = BAL.list.indexOf(b); b.from = b.A.slice(); b.tr = 0; b.L = 0.95 + i * 0.04; });
      AU.chime(); AU.rustle(0.08); TREE.rustle = 1; G.lightT = 1;
      const s = TREE.snag;
      for (let i = 0; i < 26; i++) FX.sparks.push({ p: [s[0] + rr(-0.8, 0.8), s[1] + rr(-0.6, 0.9), s[2] - 0.2], v: [rr(-0.6, 0.6), rr(-0.3, 0.8), 0], life: rr(1.2, 2.2), max: 2.2, sz: rr(0.05, 0.11) });
      spawnLeaves(9, -0.6, 1.4, 7.4, 8.8);
      updateSparrows(0, true);
    }
    if (EV.t > 1.7) { G.tsT = 1; EV.st = 'fall'; }
  } else if (EV.st === 'fall') {
    if (mk.every(k => !(k.big >= 4 && k.ph === 'air'))) { EV.st = 'done'; for (const k of KIDS) k.cheer = 2.6; GARDEN.dog.ex = 1; AU.chord(4); }
  }
}

// ---- 入力 ----
function hitKid(list, sx, sy) {
  let best = null, bd = 1e9;
  for (const k of list) { const c = kidScreen(k), d = Math.hypot(sx - c[0], sy - c[1]) / c[2]; if (d < 1 && d < bd) { bd = d; best = k; } }
  return best;
}
function onDown(e) {
  e.preventDefault(); AU.init();
  const sx = e.clientX, sy = e.clientY;
  G.lastInput = G.real; G.lastInputG = G.time; HINT.first = false;
  FX.rip.push({ x: sx, y: sy, t: 0 });
  if (EV.st === 'slow') return;
  const w = hitKid(waitKids(), sx, sy);
  if (w) { DRAG = { k: w, sx, sy, id: e.pointerId, moved: false }; return; }
  const m = hitKid(matKids(), sx, sy);
  if (m) { readyKid(m); return; }
  // トランポリンのあたり → いちばん近い子
  const c = proj(0, TR.H, 0), k = c[2];
  const inT = Math.abs(sx - c[0]) < 2.4 * k && sy > c[1] - 8.5 * k && sy < c[1] + 1.4 * k;
  const mk = matKids();
  if (inT && mk.length) {
    const un = mk.filter(q => !q.ready && q.ph !== 'sync');
    const pool = un.length ? un : mk;
    let best = pool[0], bd = 1e9;
    for (const q of pool) { const p = kidScreen(q), d = Math.hypot(sx - p[0], sy - p[1]); if (d < bd) { bd = d; best = q; } }
    readyKid(best); return;
  }
  // いぬ
  const dp = proj(GARDEN.dog.x, 0.3, GARDEN.dog.z);
  if (Math.hypot(sx - dp[0], sy - dp[1]) < Math.max(50, 0.5 * dp[2])) { GARDEN.dog.ex = 1; GARDEN.dog.hv = 1.5; return; }
  // 木
  const tp = proj(1.9, 6.8, 2.3);
  if (Math.hypot(sx - tp[0], (sy - tp[1]) * 0.85) < 2.8 * tp[2]) {
    TREE.rustle = Math.max(TREE.rustle, 0.7); AU.rustle(0.05);
    const wp = unproj(sx, sy, 2.0); spawnLeaves(3, wp[0] - 0.4, wp[0] + 0.4, wp[1] - 0.3, wp[1] + 0.3);
    return;
  }
  for (const s of GARDEN.sparrows) { const p = proj(s.x, s.y, s.z); if (Math.hypot(sx - p[0], sy - p[1]) < 60) { updateSparrows(0, true); break; } }
}
function onMove(e) {
  if (!DRAG || e.pointerId !== DRAG.id) return;
  const k = DRAG.k;
  if (!DRAG.moved && Math.hypot(e.clientX - DRAG.sx, e.clientY - DRAG.sy) > 12) { DRAG.moved = true; k.mode = 'drag'; k.act = ''; k.hopY = 0; }
  if (DRAG.moved) {
    const p = unproj(e.clientX, e.clientY, k.z);
    k.x = clamp(p[0], -6, 6); k.wy = clamp(p[1] - 0.6, 0, 3.5);
  }
}
function onUp(e) {
  if (!DRAG || e.pointerId !== DRAG.id) return;
  const k = DRAG.k; DRAG = null; G.lastInput = G.real;
  joinKid(k);
}

// ---- 更新 ----
function update(dt, rdt) {
  windTimer -= rdt;
  G.wind = clamp(0.3 + 0.22 * Math.sin(G.real * 0.13) + 0.16 * Math.sin(G.real * 0.37 + 1) + 0.1 * Math.sin(G.real * 1.1), 0, 1);
  if (windTimer < 0) { windTimer = 0.5; AU.setWind(G.wind); if (RND() < 0.08) AU.chirp(); }
  TREE.rustle = Math.max(0, TREE.rustle - rdt * 0.9);
  if (pendingRustle > 0 && G.time > pendingRustle) { pendingRustle = -1; TREE.rustle = 1; AU.rustle(0.06); spawnLeaves(5, -0.4, 1.2, 4.6, 6.0); }
  // 待っている友だちが自分から来る
  const wk = waitKids();
  if (wk.length && !DRAG && EV.st === 'none' && G.time - lastJoin > 9 && G.time > 8.5) {
    const k = wk.sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0]; joinKid(k);
  }
  const steps = dt > 0.02 ? 2 : 1;
  for (let s = 0; s < steps; s++) {
    for (const k of KIDS) kidUpdate(k, dt / steps);
    groupUpdate(dt / steps);
  }
  G.watchHigh = matKids().some(k => k.y > 1.5);
  TR.contacts = [];
  for (const k of KIDS) if (k.mode === 'mat' && k.y < 0) TR.contacts.push({ x: k.x, z: k.z, d: -k.y });
  trampUpdate(dt);
  balloonUpdate(dt, KIDS, rdt);
  eventUpdate(dt, rdt);
  updateSparrows(dt, false);
  const maxY = matKids().reduce((m, k) => Math.max(m, k.y), 0);
  updateDog(dt, false, maxY);
  // カメラ
  const c = G.cam;
  c.Lt = (EV.st === 'rise' || EV.st === 'slow') ? 1 : clamp((maxY - 1.5) / 12, 0, 0.22);
  const bigs = matKids().filter(k => EV.st !== 'none' && EV.st !== 'done' ? k.big >= 4 : true);
  const ty = bigs.length ? bigs.reduce((s, k) => s + kidFootY(k), 0) / bigs.length + 0.75 : 3;
  c.track += (clamp(ty, 3, 8.6) - c.track) * (1 - Math.exp(-rdt * 7));
  const w = EV.st === 'rise' || EV.st === 'slow' ? 2.6 : 1.8;
  c.Lv += (w * w * (c.Lt - c.L) - 2 * w * c.Lv) * rdt; c.L += c.Lv * rdt;
  camApply();
  // 光
  G.light += (G.lightT - G.light) * (1 - Math.exp(-rdt * 0.8));
  G.sunOut += ((BAL.caught ? 1 : 0) - G.sunOut) * (1 - Math.exp(-rdt * 0.6));
  BG.sunCloud.off = 0.9 * G.sunOut;
  G.shake = Math.max(0, (G.shake || 0) - rdt * 3);
  // 粒
  for (const r of FX.rip) r.t += rdt;
  FX.rip = FX.rip.filter(r => r.t < 0.6);
  for (const l of FX.leaves) {
    l.life -= dt; l.v[1] = -0.55 + Math.sin(l.r * 2) * 0.25; l.v[0] = G.wind * 0.5 + Math.sin(G.time * 2 + l.r) * 0.35;
    l.p[0] += l.v[0] * dt; l.p[1] += l.v[1] * dt; l.r += l.vr * dt;
    if (l.p[1] < 0.02) { l.p[1] = 0.02; l.v = [0, 0, 0]; l.vr = 0; }
  }
  FX.leaves = FX.leaves.filter(l => l.life > 0);
  for (const s of FX.sparks) { s.life -= rdt; s.p[0] += s.v[0] * dt; s.p[1] += s.v[1] * dt; }
  FX.sparks = FX.sparks.filter(s => s.life > 0);
  hintUpdate(rdt);
}

// ---- ヒント（指の絵） ----
function hintUpdate(rdt) {
  HINT.t += rdt;
  const idle = G.real - G.lastInput;
  let target = null;
  const wk = waitKids(), mk = matKids();
  const calm = mk.every(k => !k.ready && (k.y < 0.7 || !k.big));
  const on = EV.st === 'none' && !BAL.caught && GRP.st === 'idle' && calm && !DRAG && idle > (HINT.first ? 2.5 : 5);
  if (on) {
    if (wk.length && (mk.length < 2 || idle > 10)) target = wk.slice().sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];
    else if (mk.length) {
      const per = 0.55, i = Math.floor(HINT.t / per) % (mk.length + 1);
      target = mk.slice().sort((a, b) => a.x - b.x)[Math.min(i, mk.length - 1)];
      HINT.press = (HINT.t % per) / per;
    }
  }
  if (target) {
    const c = kidScreen(target), tx = c[0] + 6, ty = c[1] + 4;
    if (HINT.a < 0.05) { HINT.x = tx; HINT.y = ty; }
    HINT.x += (tx - HINT.x) * (1 - Math.exp(-rdt * 12)); HINT.y += (ty - HINT.y) * (1 - Math.exp(-rdt * 12));
    if (!(wk.length && (mk.length < 2 || idle > 10))) { /* press は上で更新 */ } else HINT.press = (HINT.t % 1.1) / 1.1;
  }
  HINT.a += ((target ? 1 : 0) - HINT.a) * (1 - Math.exp(-rdt * 5));
}
function drawHint(ctx) {
  if (HINT.a < 0.02) return;
  const u = Math.max(30, Math.min(G.W, G.H) * 0.055), pr = HINT.press, push = pr < 0.35 ? Math.sin(pr / 0.35 * Math.PI) : 0;
  const x = HINT.x, y = HINT.y + push * u * 0.15;
  ctx.save(); ctx.globalAlpha = HINT.a * 0.92;
  if (push > 0.6) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, u * 0.35 * (1 + (1 - push)), 0, TAU); ctx.stroke(); }
  ctx.translate(x, y); ctx.rotate(-0.35); ctx.scale(u / 40, u / 40);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(6, 44, 20, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgb(255,234,214)'; ctx.strokeStyle = 'rgb(150,96,70)'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 2); ctx.quadraticCurveTo(-6, -4, 0, -4); ctx.quadraticCurveTo(6, -4, 6, 2);
  ctx.lineTo(6, 18); ctx.quadraticCurveTo(13, 14, 17, 19); ctx.quadraticCurveTo(23, 16, 26, 22); ctx.quadraticCurveTo(32, 20, 33, 27);
  ctx.lineTo(33, 40); ctx.quadraticCurveTo(32, 52, 18, 54); ctx.lineTo(4, 54); ctx.quadraticCurveTo(-8, 52, -12, 40);
  ctx.lineTo(-18, 28); ctx.quadraticCurveTo(-20, 22, -14, 21); ctx.quadraticCurveTo(-10, 21, -6, 27);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(17, 19); ctx.lineTo(17, 26); ctx.moveTo(26, 22); ctx.lineTo(26, 28); ctx.stroke();
  ctx.restore();
}

// ---- 描画 ----
function drawFX(ctx) {
  for (const l of FX.leaves) {
    const p = proj(l.p[0], l.p[1], l.p[2]), k = p[2];
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(l.r); ctx.scale(1, Math.abs(Math.cos(l.r * 0.7)) * 0.8 + 0.2);
    ctx.globalAlpha = Math.min(1, l.life); ctx.fillStyle = col(l.c);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.05 * k, 0.025 * k, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  for (const s of FX.sparks) {
    const p = proj(s.p[0], s.p[1], s.p[2]), r = s.sz * p[2] * (0.6 + 0.4 * Math.sin(G.real * 14 + s.max * 9)), a = Math.min(1, s.life / 0.6);
    ctx.fillStyle = 'rgba(255,248,200,' + a + ')';
    ctx.beginPath(); ctx.moveTo(p[0], p[1] - r); ctx.quadraticCurveTo(p[0], p[1], p[0] + r, p[1]); ctx.quadraticCurveTo(p[0], p[1], p[0], p[1] + r);
    ctx.quadraticCurveTo(p[0], p[1], p[0] - r, p[1]); ctx.quadraticCurveTo(p[0], p[1], p[0], p[1] - r); ctx.fill();
  }
  for (const r of FX.rip) {
    const s = r.t / 0.6; ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - s)) + ')'; ctx.lineWidth = 3 * (1 - s) + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, 10 + 36 * s, 0, TAU); ctx.stroke();
  }
}

function render() {
  const ctx = G.ctx, W = G.W, H = G.H;
  ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  if (G.shake > 0) ctx.translate((RND() - 0.5) * 4 * G.shake, (RND() - 0.5) * 4 * G.shake);
  drawSky(ctx); drawBackLayer(ctx);
  drawLawn(ctx); drawFence(ctx); drawHedge(ctx); drawTreeShadow(ctx); drawTrampShadow(ctx);
  const ground = KIDS.filter(k => k.mode === 'wait' || k.mode === 'drag').sort((a, b) => b.z - a.z);
  for (const k of ground) drawKidShadow(ctx, k);
  drawTree(ctx);
  if (!BAL.caught) { for (const b of BAL.list) drawBalloonString(ctx, b); for (const b of BAL.list) drawBalloon(ctx, b); }
  const items = [];
  trampItems(items);
  for (const k of KIDS) {
    if (k.mode === 'mat') { items.push({ z: k.z + 0.03, f: (c) => drawKidShadow(c, k) }); items.push({ z: k.z, f: (c) => drawKid(c, k) }); }
    else if (k.mode === 'join') items.push({ z: Math.min(k.z, -0.2), f: (c) => drawKid(c, k) });
  }
  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.f(ctx, it);
  if (BAL.caught) { for (const b of BAL.list) drawBalloonString(ctx, b); for (const b of BAL.list) drawBalloon(ctx, b); }
  for (const k of ground) drawKid(ctx, k);
  drawGrass(ctx, false);
  for (const s of GARDEN.sparrows) drawSparrow(ctx, s);
  drawDog(ctx);
  drawGrass(ctx, true);
  drawFX(ctx);
  // 光（雲がかかっている間は少しくもり、晴れるとあたたかい光）
  const a = (1 - G.light) * 0.55;
  if (a > 0.004) { ctx.fillStyle = 'rgba(34,48,84,' + a + ')'; ctx.fillRect(-10, -10, W + 20, H + 20); }
  if (G.sunOut > 0.01) {
    const sx = G.cam.cx - 0.37 * W, sy = G.cam.cy - 0.66 * G.cam.F;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * 1.1);
    g.addColorStop(0, 'rgba(255,236,190,' + 0.16 * G.sunOut + ')'); g.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  }
  drawHint(ctx);
}

function resize() {
  G.W = window.innerWidth; G.H = window.innerHeight;
  G.dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3.6e6 / (G.W * G.H))));
  G.cv.width = Math.round(G.W * G.dpr); G.cv.height = Math.round(G.H * G.dpr);
  camResize();
}

let lastTS = 0;
function frame(ts) {
  const now = ts / 1000;
  let rdt = lastTS ? now - lastTS : 0.016; lastTS = now; rdt = clamp(rdt, 0, 0.05);
  stepWorld(rdt);
  render();
  requestAnimationFrame(frame);
}
function stepWorld(rdt) {
  G.real += rdt; G.dtReal = rdt;
  G.ts += (G.tsT - G.ts) * (1 - Math.exp(-rdt * 8));
  const dt = rdt * G.ts; G.time += dt;
  update(dt, rdt);
}

function start() {
  G.cv = document.getElementById('c'); G.ctx = G.cv.getContext('2d');
  resize(); window.addEventListener('resize', resize);
  bgInit(); gardenInit(); balloonInit(); assignSlots();
  for (const k of KIDS) kidSkeleton(k);
  G.cv.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
  document.addEventListener('contextmenu', e => e.preventDefault());
  window.__g = { G, KIDS, GRP, EV, BAL, readyKid, joinKid, kidScreen, stepWorld, render, matKids };
  requestAnimationFrame(frame);
}
start();
