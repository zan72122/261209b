'use strict';
// ===== ゲームの進行 =====
const game = { t: 0, phase: 'intro', sun: 0, bloomT: -1, lastInput: 0, nextAnimalT: 0, nextLeafT: 2, nextBackT: 0, holding: false, drag: null, ready: false };
const girl = { x: PATH.gx0, y: PATH.gy0, s: 1, dir: 1, mode: 'path', px: PATH.gx0, target: PATH.gx0, walkAmt: 0, phase: 0, balance: 0,
  cheer: 0, cheerT: 0, crouch: 0, hop: 0, onLog: false, tx: 0, ty: 0, wave: false, look: 0, smile: false, idleT: 0, act: null, actT: 0 };
const ANIMAL_SETUP = [
  { kind: 'rabbit', home: [306, 633], spot: [1265, 790] },
  { kind: 'squirrel', home: [152, 604], spot: [1445, 700] },
  { kind: 'tanuki', home: [100, 752], spot: [1360, 885] },
  { kind: 'fox', home: [418, 594], spot: [1510, 815] },
  { kind: 'fawn', home: [262, 812], spot: [1430, 615] },
];
const animals = [];
const ducks = [];
const clouds = [];

function initWorld() {
  for (const a of ANIMAL_SETUP) {
    animals.push({ kind: a.kind, home: { x: a.home[0], y: a.home[1] }, spot: { x: a.spot[0], y: a.spot[1] }, x: a.home[0], y: a.home[1],
      s: depthS(a.home[1]), dir: 1, state: 'hide', move: 0, phase: 0, hopPh: 0, hop: 0, gaitHop: 0, ph: rand() * 6, timer: rr(1, 4),
      peek: 0, peekT: rr(1, 5), eat: 0, tilt: 0, sit: 0, react: 0, onLog: false, px: 0, crossed: false, wander: null, sortY: a.home[1], weight: ANIMAL_DEF[a.kind].weight });
  }
  // カルガモ親子
  for (let i = 0; i < 4; i++) ducks.push({ baby: i > 0, x: 840, y: 800, ph: rand() * 6, dir: 1, hist: [] });
  // 雲
  const cl = [[1380, 95, 1.6, 1], [1180, 60, 1.0, 0], [1520, 150, 1.1, 0], [1000, 40, 0.8, 0], [1260, 170, 0.9, 0]];
  for (const c of cl) {
    const puffs = []; for (let i = 0; i < 16; i++) { const u = rr(-1, 1); puffs.push([u * 90, rr(-22, 6) * (1 - Math.abs(u) * 0.6), rr(28, 52) * (1 - Math.abs(u) * 0.45)]); }
    clouds.push({ x: c[0], y: c[1], k: c[2], sunCloud: c[3], puffs, drift: rr(3, 7) });
  }
  initWater(); initFlora();
}

// ---- 歩く・跳ねる ----
function stepCounter(obj, newPhase, onStep) {
  const a = Math.floor(obj.phase / Math.PI), b = Math.floor(newPhase / Math.PI);
  obj.phase = newPhase; if (a !== b) onStep();
}
function logImpulse(x, w) {
  if (x <= LOG.sa || x >= LOG.sb) return;
  logState.V += 22 * w * Math.sin(Math.PI * (x - LOG.sa) / (LOG.sb - LOG.sa));
}
function moveGround(a, tx, ty, speed, dt) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
  const sp = speed * depthS(a.y) * dt;
  if (d <= sp || d < 1) { a.x = tx; a.y = ty; return true; }
  a.x += dx / d * sp; a.y += dy / d * sp; if (Math.abs(dx) > 2) a.dir = dx > 0 ? 1 : -1;
  return false;
}

// ---- 女の子 ----
function updateGirl(dt, t) {
  const g = girl;
  let moving = false;
  if (g.mode === 'path') {
    const onLogNow = g.px > PATH.ux0 - 20 && g.px < PATH.ux1 + 20;
    const sp = onLogNow ? 62 : 80;
    const d = g.target - g.px;
    if (Math.abs(d) > 0.05) {
      const step = Math.sign(d) * Math.min(Math.abs(d), sp * dt);
      g.px += step; g.dir = d > 0 ? 1 : -1; moving = Math.abs(d) > 0.5;
      stepCounter(g, g.phase + Math.abs(step) / 8.5, () => { if (onLogNow) { sfx.step(1); logImpulse(g.px, 1); } else sfx.step(0.4); });
    }
    const p = pathPos(g.px); g.x = p.x; g.y = p.y; g.onLog = p.onLog; g.sortY = p.sortY + 0.5;
    g.s = depthS(p.sortY) * 0.95;
    g.balance = lerp(g.balance, g.onLog ? 1 : 0, dt * 4);
    if (game.phase === 'intro' && g.px >= PATH.gx1 - 2) startBloom();
  } else {
    if (g.act === 'cheer') { /* その場でジャンプ */ }
    else if (dist(g.x, g.y, g.tx, g.ty) > 2) { moving = true; const ox = g.x; moveGround(g, g.tx, g.ty, 75, dt); stepCounter(g, g.phase + dist(ox, g.y, g.x, g.y) / 8.5 + dt * 0.9, () => {}); g.dir = g.tx > g.x ? 1 : g.dir; }
    g.s = depthS(g.y) * 0.95; g.sortY = g.y + 0.5; g.onLog = false;
    g.balance = lerp(g.balance, 0, dt * 4);
  }
  g.walkAmt = lerp(g.walkAmt, moving ? 1 : 0, dt * 8);
  if (!moving) g.phase = lerp(g.phase, Math.round(g.phase / Math.PI) * Math.PI, dt * 6);
  // 喜びのジャンプ
  if (g.cheerT > 0) { g.cheerT -= dt; g.cheer = 1; g.hop = Math.abs(Math.sin((g.cheerT) * 7)) * 14 * g.s; if (g.cheerT <= 0) { g.cheer = 0; g.hop = 0; if (g.act === 'cheer') g.act = null; } }
  // ひとり遊び
  g.idleT += dt;
  if (game.phase === 'after' && !moving && g.cheerT <= 0) {
    g.actT -= dt;
    if (g.actT <= 0) {
      const r = rand();
      if (r < 0.35) { g.act = 'smell'; g.actT = 2.5; }
      else if (r < 0.6) { g.act = 'look'; g.actT = 2; g.dir = rand() < 0.5 ? -1 : 1; }
      else { g.act = null; g.actT = rr(1.5, 3); }
    }
  }
  g.crouch = lerp(g.crouch, g.act === 'smell' && !moving ? 1 : 0, dt * 4);
  g.smile = game.phase !== 'intro' || g.crouch > 0.5;
  const crossing = animals.some(a => a.state === 'cross');
  g.wave = game.phase === 'after' && crossing && !moving && g.cheerT <= 0 && g.crouch < 0.2;
  if (g.wave) g.dir = -1;
  // まだ渡っていないとき：向こう岸を見て、ときどき手をふる（合図）
  if (game.phase === 'intro' && !moving) { g.dir = 1; g.wave = ((t % 6) > 4.6); }
}

function startBloom() {
  game.phase = 'bloom'; game.bloomT = game.t;
  girl.cheerT = 2.2; girl.act = 'cheer';
  sfx.bloom(); sound.birdsOn = 1;
  for (const f of flowers) f.bloomAt = game.t + 0.35 + Math.min(2.6, dist(girl.x, girl.y, f.x, f.y) / 420);
  for (let i = 0; i < 12; i++) setTimeout(() => spawnButterfly(rr(1150, 1580), rr(650, 950)), 600 + i * 260);
  burstSparkle(girl.x, girl.y - 60, 30);
  game.nextAnimalT = game.t + 3.2;
}

// ---- どうぶつ ----
function startCross(a) {
  if (a.state !== 'hide' && a.state !== 'peek') return false;
  a.state = 'toStart'; a.eatT = 0; a.sitT = 0; sfx.rustle();
  const fe = nearestFern(a.home.x, a.home.y); if (fe) fe.shake = 1;
  return true;
}
function nearestFern(x, y) { let b = null, bd = 1e9; for (const f of ferns) { const d = dist(x, y, f.x, f.y); if (d < bd) { bd = d; b = f; } } return bd < 120 ? b : null; }
function nextWaiting() { return animals.find(a => a.state === 'hide' || a.state === 'peek'); }

function animalGait(a, dt, speed, moving) {
  const def = ANIMAL_DEF[a.kind];
  a.move = lerp(a.move, moving ? 1 : 0, dt * 8);
  if (def.gait === 'hop') {
    if (moving || a.hop > 0.5) {
      const before = Math.sin(a.hopPh);
      a.hopPh += dt * speed / 13;
      const sn = Math.sin(a.hopPh);
      a.hop = Math.abs(sn) * 11 * a.s; a.gaitHop = Math.abs(sn);
      if (before * sn < 0) { if (a.onLog) { logImpulse(a.px, def.weight); sfx.step(0.35); } }
      if (!moving && Math.abs(sn) < 0.15) { a.hop = 0; a.gaitHop = 0; a.hopPh = 0; }
    }
  } else {
    if (moving) stepCounter(a, a.phase + dt * speed / 9, () => { if (a.onLog && rand() < 0.5) { logImpulse(a.px, def.weight); sfx.step(def.weight * 0.6); } });
    else a.phase = lerp(a.phase, Math.round(a.phase / Math.PI) * Math.PI, dt * 5);
    if (a.kind === 'fawn' && a.react > 0) a.gaitHop = Math.abs(Math.sin(a.react * 9)) * 0.8; else a.gaitHop = 0;
  }
}

function updateAnimal(a, dt, t) {
  const def = ANIMAL_DEF[a.kind];
  let moving = false, speed = def.speed;
  a.react = Math.max(0, a.react - dt);
  a.tailFlick = a.react > 0 ? Math.sin(a.react * 20) * 0.3 : 0;
  a.earTw = Math.sin(t * 0.7 + a.ph) > 0.97 ? Math.sin(t * 40) * 0.15 : 0;
  switch (a.state) {
    case 'hide':
    case 'peek': {
      a.peekT -= dt;
      if (a.peekT <= 0) { a.state = a.state === 'hide' ? 'peek' : 'hide'; a.peekT = a.state === 'peek' ? rr(1.5, 3) : rr(3, 7); }
      const pk = a.state === 'peek' ? 1 : 0; a.peek = lerp(a.peek, pk, dt * 3);
      a.x = a.home.x + a.peek * 10; a.y = a.home.y; a.dir = 1; a.tilt = a.peek * 0.1 * Math.sin(t);
      a.s = depthS(a.y); a.sortY = a.y; a.onLog = false;
      break;
    }
    case 'toStart':
      moving = true;
      if (moveGround(a, PATH.gx0, PATH.gy0, speed, dt)) { a.state = 'cross'; a.px = PATH.gx0; a.dir = 1; }
      a.s = depthS(a.y); a.sortY = a.y;
      break;
    case 'cross': case 'back': {
      moving = true; const dirn = a.state === 'cross' ? 1 : -1;
      const sp = speed * (a.onLog ? 0.75 : 1);
      a.px += dirn * sp * dt; a.dir = dirn;
      const p = pathPos(clamp(a.px, PATH.gx0, PATH.gx1));
      a.x = p.x; a.y = p.y; a.onLog = p.onLog; a.sortY = p.sortY + 0.3; a.s = depthS(p.sortY);
      if (dirn > 0 && a.px >= PATH.gx1) { a.state = 'toSpot'; a.onLog = false; if (!a.crossed) { a.crossed = true; sfx.arrive(); burstSparkle(a.x, a.y - 30, 10); } }
      if (dirn < 0 && a.px <= PATH.gx0) { a.state = 'goHome'; a.onLog = false; }
      break;
    }
    case 'toSpot':
      moving = true;
      if (moveGround(a, a.spot.x, a.spot.y, speed, dt)) { a.state = 'idle'; a.timer = rr(1, 3); }
      a.s = depthS(a.y); a.sortY = a.y;
      break;
    case 'toPathEnd':
      moving = true;
      if (moveGround(a, PATH.gx1, PATH.gy1, speed, dt)) { a.state = 'back'; a.px = PATH.gx1; }
      a.s = depthS(a.y); a.sortY = a.y;
      break;
    case 'goHome':
      moving = true;
      if (moveGround(a, a.home.x, a.home.y, speed, dt)) { a.state = 'hide'; a.peekT = rr(3, 6); a.crossed = true; a.backAt = t + rr(4, 8); }
      a.s = depthS(a.y); a.sortY = a.y;
      break;
    case 'idle': {
      a.timer -= dt;
      if (a.wander) { moving = true; if (moveGround(a, a.wander.x, a.wander.y, speed * 0.5, dt)) a.wander = null; }
      else if (a.timer <= 0) {
        const r = rand(); a.timer = rr(2, 5); a.eatT = 0; a.sitT = 0; a.tilt = 0;
        if (r < 0.35) a.eatT = 1;
        else if (r < 0.6) { const nx = clamp(a.spot.x + rr(-70, 70), 1180, 1570), ny = clamp(a.spot.y + rr(-40, 40), 560, 960);
          if (inMeadow(nx, ny)) a.wander = { x: nx, y: ny }; }
        else if (r < 0.8) { a.sitT = (a.kind === 'fox' || a.kind === 'squirrel') ? 1 : 0; a.dir = girl.x > a.x ? 1 : -1; }
        else a.tilt = rr(-0.25, 0.25);
      }
      a.s = depthS(a.y); a.sortY = a.y;
      break;
    }
  }
  if (a.state === 'hide' && a.backAt && t > a.backAt && game.phase === 'after') { a.backAt = 0; startCross(a); }
  if (a.state !== 'idle') a.eatT = 0;
  a.eat = lerp(a.eat, a.eatT || 0, dt * 3);
  if (a.state !== 'idle') a.sitT = 0;
  a.sit = lerp(a.sit, a.sitT || 0, dt * 4);
  if (a.react > 0 && a.state === 'idle' && !moving) { a.hop = Math.abs(Math.sin(a.react * 8)) * 16 * a.s; a.eatT = 0; a.move = lerp(a.move, 0, dt * 8); return; }
  if (def.gait !== 'hop') a.hop = lerp(a.hop, 0, dt * 10);
  animalGait(a, dt, speed, moving);
}

function updateAnimalsDirector(t) {
  if (game.phase !== 'after' && game.phase !== 'bloom') return;
  if (t >= game.nextAnimalT) {
    const onPath = animals.filter(a => a.state === 'cross' || a.state === 'toStart');
    const blocked = onPath.some(a => a.state === 'toStart' || a.px < PATH.gx0 + 180);
    const w = nextWaiting();
    if (w && !w.crossed && !blocked) { startCross(w); game.nextAnimalT = t + 5.5; }
    else game.nextAnimalT = t + 1;
  }
  // みんなそろったら、ときどき誰かが森へもどり、また渡ってくる
  const allIdle = animals.every(a => a.crossed);
  if (allIdle && t > game.nextBackT) {
    game.nextBackT = t + rr(16, 24);
    const c = animals.filter(a => a.state === 'idle' && !a.wander);
    if (c.length) { const a = pick(c); a.state = 'toPathEnd'; a.eatT = 0; a.sitT = 0; }
  }
}

// ---- カルガモ ----
function updateDucks(dt, t) {
  const L = ducks[0];
  const a = t * 0.11;
  const tx = 845 + Math.sin(a) * 95 + Math.sin(a * 2.3) * 20, ty = 830 + Math.sin(a * 2) * 60;
  const dx = tx - L.x; L.x = tx; L.y = ty; if (Math.abs(dx) > 0.01) L.dir = dx > 0 ? 1 : -1;
  L.hist.unshift([L.x, L.y, L.dir]); if (L.hist.length > 400) L.hist.pop();
  for (let i = 1; i < ducks.length; i++) {
    const h = L.hist[Math.min(L.hist.length - 1, i * 26)];
    if (h) { ducks[i].x = h[0] - 0; ducks[i].y = h[1]; ducks[i].dir = h[2]; }
  }
  if (rand() < dt * 0.6) addRipple(L.x - L.dir * 14, L.y, 14);
}

function update(dt) {
  const t = (game.t += dt);
  // 合図：しばらくさわらないと、女の子が自分で歩きだす
  if (game.phase === 'intro') {
    if (game.holding && !game.drag) girl.target = Math.min(PATH.gx1, Math.max(girl.target, girl.px + 30));
    if ((t - game.lastInput > 6.5 && t > 6) || t > 38) girl.target = PATH.gx1;
  }
  if (game.phase === 'bloom' && t - game.bloomT > 3.2) {
    game.phase = 'after'; girl.mode = 'free'; girl.tx = 1330; girl.ty = 738; game.nextBackT = t + 40;
  }
  const sunTarget = game.phase === 'intro' ? 0 : 1;
  game.sun = clamp(game.sun + (sunTarget - game.sun) * Math.min(1, dt * 1.2) + (sunTarget > game.sun ? dt * 0.08 : 0), 0, 1);
  updateGirl(dt, t);
  for (const a of animals) updateAnimal(a, dt, t);
  updateAnimalsDirector(t);
  updateDucks(dt, t);
  // 丸太のたわみ（ばね）
  let At = 0;
  const loadAt = (x, w) => { if (x > LOG.sa && x < LOG.sb) At += w * 7 * Math.sin(Math.PI * (x - LOG.sa) / (LOG.sb - LOG.sa)); };
  if (girl.mode === 'path' && girl.onLog) loadAt(girl.px, 1);
  for (const a of animals) if (a.onLog) loadAt(a.px, a.weight);
  logState.V += ((At - logState.A) * 70 - logState.V * 5) * dt;
  logState.A += logState.V * dt;
  updateWater(dt);
  updateFlora(dt, t, game.sun);
  game.nextLeafT -= dt;
  if (game.nextLeafT <= 0) { game.nextLeafT = rr(2.5, 6); spawnLeaf(rr(80, 1000), rr(40, 220)); }
  for (const m of motes) { m.y += Math.sin(t * 0.3 + m.ph) * dt * 4; m.x += Math.cos(t * 0.2 + m.ph) * dt * m.sp; }
  updateAudio(dt);
}
