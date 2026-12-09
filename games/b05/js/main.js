'use strict';
// 入力・更新・描画のループ
const SPEED = +(new URLSearchParams(location.search).get('speed')) || 1;

// ---------- 当たり判定 ----------
function hitStuck(x, y) {
  let best = null, bd = Infinity;
  for (const c of G.cups) {
    if (!c.onGlass()) continue;
    const d = dist(x, y, c.x, c.y);
    if (d < c.R * 1.12 + 12 && d / c.R < bd) { bd = d / c.R; best = c; }
  }
  return best;
}
function hitFree(x, y) {
  let best = null, bd = Infinity;
  for (const c of G.cups) {
    if (c.state !== 'resting') continue;
    const dx = Math.abs(x - c.x);
    if (dx < c.R * 1.15 + 10 && y > c.y - c.R * 1.2 - 12 && y < c.y + c.R * 0.5 + 12 && dx < bd) { bd = dx; best = c; }
  }
  return best;
}
const inGlass = (x, y) => x > G.glass.x && x < G.glass.x + G.glass.w && y > G.glass.y && y < G.glass.y + G.glass.h;

function grabCup(c, p) {
  p.kind = 'cup'; p.target = c;
  c.fingers.set(p.id, 1);
  onGirlPull(c);
}

function onDown(e) {
  e.preventDefault();
  Snd.init();
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  const p = { id: e.pointerId, x: e.clientX, y: e.clientY, kind: null, target: null, t0: G.t };
  G.pointers.set(e.pointerId, p);
  G.lastInput = G.t; G.touched = true;
  let c = hitFree(p.x, p.y);
  if (c) {
    if (c.claimed) { const pl = c.claimed; pl.fetchCup = null; c.claimed = null; }
    c.state = 'held'; c.holder = p; p.kind = 'held'; p.target = c;
    Snd.step(G.panOf(p.x));
    return;
  }
  c = hitStuck(p.x, p.y);
  if (c) { grabCup(c, p); return; }
  const pl = G.plush.find(q => q.hit(p.x, p.y));
  if (pl) {
    p.kind = 'plush';
    if (pl.state === 'sleep') { G.dir.wakeCup = null; wakeBear(); } else pl.poke();
    return;
  }
  const tc = G.team.cup;
  if (tc && tc.onGlass() && G.plush.some(q => q.cup === tc)) { grabCup(tc, p); return; }
  if (inGlass(p.x, p.y)) Snd.tok(G.panOf(p.x));
}

function onMove(e) {
  const p = G.pointers.get(e.pointerId);
  if (!p) return;
  e.preventDefault();
  p.x = e.clientX; p.y = e.clientY;
}

function onUp(e) {
  Snd.init();
  const p = G.pointers.get(e.pointerId);
  if (!p) return;
  G.pointers.delete(e.pointerId);
  G.lastInput = G.t;
  const c = p.target;
  if (p.kind === 'cup' && c) {
    c.fingers.delete(p.id);
    G.team.lastGirl = G.t;
  } else if (p.kind === 'held' && c && c.state === 'held') {
    c.holder = null;
    if (inGlass(c.x, c.y) && c.y < G.sill.top - c.R * 0.3) {
      const s = findSpot(c.x, c.y, c.R, c);
      if (s.ok) { c.stickAt(s.x, s.y); return; }
    }
    dropToSill(c);
    c.x = clamp(c.x, G.sillMin + c.R, G.sillMax - c.R);
    c.y = Math.min(c.y, G.sill.top);
  }
}

cv.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointermove', onMove, { passive: false });
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
document.addEventListener('dblclick', e => e.preventDefault());
window.addEventListener('touchend', () => Snd.init(), { passive: true });
document.addEventListener('visibilitychange', () => { last = performance.now(); });

// ---------- 更新 ----------
function update(dt) {
  G.t += dt;
  const t = G.t;
  G.sun = 0.93 + 0.07 * noise1(t * 0.07 + 2);
  G.tugT += dt; G.tug = tugCurve(G.tugT % TUG);
  director(dt);
  for (const p of G.plush) p.update(dt);
  for (const c of G.cups) { c.helperF = 0; c.nHelpers = 0; c.helperDX = 0; c.helperDY = 0; }
  for (const p of G.plush) {
    if (!p.attached() || !p.cup) continue;
    const c = p.cup, hp = p.holdPoint();
    const dx = hp.x - c.kx, dy = hp.y - c.ky, d = Math.hypot(dx, dy) || 1;
    c.helperF += p.force; c.nHelpers++; c.helperDX += dx / d; c.helperDY += dy / d;
  }
  let sqAmt = 0, sqSpd = 0;
  for (const c of G.cups) {
    if (c.nHelpers) { c.helperDX /= c.nHelpers; c.helperDY /= c.nHelpers; }
    if (c.onGlass()) {
      if (c.updateStuck(dt)) doPop(c);
      else if (c.fingers.size && Math.abs(c.zv) > sqSpd) { sqSpd = Math.abs(c.zv); sqAmt = c.z; }
    } else if (c.state !== 'gone') {
      if (c.updateFree(dt) === 'arrive') {
        const s = findSpot(c.tx, c.ty, c.R, c);
        if (s.ok) c.stickAt(s.x, s.y); else dropToSill(c);
      }
    }
  }
  Snd.squeakSet(sqAmt, sqSpd);
  // 窓台の上で重ならないように
  const rs = G.cups.filter(c => c.state === 'resting').sort((a, b) => a.x - b.x);
  for (let i = 0; i + 1 < rs.length; i++) {
    const a = rs[i], b = rs[i + 1], min = (a.R + b.R) * 0.9, gap = b.x - a.x;
    if (gap < min) { const push = (min - gap) * 0.5 * Math.min(1, dt * 8); a.x -= push; b.x += push; }
  }
  for (const c of rs) c.x = clamp(c.x, G.sillMin + c.R, G.sillMax - c.R);
  // 跡（古いものから少しずつうすく）
  let small = 0;
  for (let i = G.marks.length - 1; i >= 0; i--) {
    const m = G.marks[i];
    if (!m.big) { small++; if (small > 24) m.fade -= dt * 0.25; }
    m.a = clamp((t - m.t0) / 0.9, 0, 1) * Math.max(0, m.fade);
    if (m.fade <= 0) G.marks.splice(i, 1);
  }
  for (let i = G.puffs.length - 1; i >= 0; i--) {
    const q = G.puffs[i];
    q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= Math.exp(-3 * dt); q.vy *= Math.exp(-3 * dt);
    q.life -= dt * 1.3; q.r += dt * 8;
    if (q.life <= 0) G.puffs.splice(i, 1);
  }
  G.flash = damp(G.flash, 0, 2.2, dt);
  G.shake = damp(G.shake, 0, 4.5, dt);
}

// ---------- 描画 ----------
function render(dt) {
  const { W, H, dpr } = G;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let sx = 0, sy = 0;
  if (G.shake > 0.01) {
    const a = G.shake * G.S * 0.014;
    sx = (Math.random() - 0.5) * 2 * a; sy = (Math.random() - 0.5) * 2 * a;
  }
  ctx.fillStyle = '#e9dfcf'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(sx, sy);
  Scene.drawWall(ctx);
  Scene.updateOutside(G.t, dt);
  const g = G.glass;
  ctx.save();
  ctx.beginPath(); ctx.rect(g.x, g.y, g.w, g.h); ctx.clip();
  Scene.drawGlass(ctx);
  Scene.drawMarks(ctx, G.marks, G.t);
  if (G.giant.onGlass()) G.giant.drawStuck(ctx);
  for (const c of G.cups) if (c.onGlass() && c.tier < 2) c.drawStuck(ctx);
  Scene.drawReflections(ctx, G.t);
  ctx.restore();
  Scene.drawFrame(ctx);
  Scene.drawSillLight(ctx, G.cups);
  Scene.drawCurtains(ctx, G.t);
  const items = [];
  for (const c of G.cups) if (c.state === 'resting') items.push({ y: c.restY, c });
  for (const p of G.plush) if (p.visible()) items.push({ y: p.baseY + 0.5, p });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (it.c) { it.c.drawShadow(ctx); it.c.drawFree(ctx); } else it.p.draw(ctx);
  }
  for (const q of G.puffs) {
    ctx.fillStyle = `rgba(235,220,195,${0.35 * q.life})`;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.fill();
  }
  for (const p of G.plush) p.drawRibbon(ctx);
  for (const p of G.plush) if (p.state === 'pull' || p.state === 'toss' || p.state === 'lift') p.drawPaws(ctx);
  for (const c of G.cups) {
    if (c.tier === 2 || !['flying', 'held', 'tossed', 'carried'].includes(c.state)) continue;
    if (c.state === 'flying') c.drawShadow(ctx);
    c.drawFree(ctx);
  }
  if (G.giant.state === 'flying') G.giant.drawFree(ctx);
  Scene.drawShafts(ctx, G.t, G.giant.onGlass() ? 0.3 : 0);
  Scene.drawMotes(ctx, G.t, dt);
  ctx.restore();
  if (G.flash > 0.01) { ctx.fillStyle = `rgba(255,252,240,${G.flash * 0.55})`; ctx.fillRect(0, 0, W, H); }
  Scene.drawVignette(ctx);
}

// ---------- はじまり ----------
function init() {
  layout();
  Scene.build();
  G.giant = new Cup(2, GIANT_COLOR);
  G.cups.push(G.giant, new Cup(1, CUP_COLORS[4]), new Cup(1, CUP_COLORS[1]));
  [0, 2, 3, 5, 1].forEach(i => G.cups.push(new Cup(0, CUP_COLORS[i])));
  placeInitial();
  G.plush = [new Plush('bear', 0.18, -1), new Plush('rabbit', 0.5, -1), new Plush('dog', 0.82, 1)];
  G.bear = G.plush[0];
  G.bear.x = G.bear.homeX(); G.bear.set('sleep');
  // くまのそばの小さい吸盤を目印に
  const bx = G.bear.homeX(), by = G.zone.y1;
  let best = null, bd = Infinity;
  for (const c of G.cups) if (c.tier === 0) { const d = dist(bx, by, c.x, c.y); if (d < bd) { bd = d; best = c; } }
  G.dir.hintCup = best;
}

let resizePending = false;
function onResize() {
  if (resizePending) return;
  resizePending = true;
  requestAnimationFrame(() => {
    resizePending = false;
    layout(); Scene.build();
    for (const c of G.cups) {
      if (c.onGlass()) { c.x = G.glass.x + c.u * G.glass.w; c.y = G.glass.y + c.v * G.glass.h; }
      else if (c.state === 'resting') { c.restY = c.y = G.sill.top + G.sill.depth * 0.6; c.x = clamp(c.x, G.sillMin + c.R, G.sillMax - c.R); }
    }
    relax(60);
    for (const p of G.plush) if (p.state === 'idle' || p.state === 'sleep') p.x = p.homeX();
  });
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);

let last = performance.now();
const perf = { n: 0, sum: 0, checks: 0 };
function frame(now) {
  let dt = (now - last) / 1000; last = now;
  // 重い端末では解像度を少し下げる
  if (dt > 0 && dt < 0.25 && perf.checks < 2) {
    perf.n++; perf.sum += dt;
    if (perf.n >= 90) {
      const avg = perf.sum / perf.n;
      perf.n = 0; perf.sum = 0; perf.checks++;
      if (avg > 0.028 && G.dprCap > 1.1) { G.dprCap = Math.max(1, G.dpr * 0.7); onResize(); }
    }
  }
  if (!(dt > 0)) dt = 1 / 60;
  dt = Math.min(dt, 0.05) * SPEED;
  const steps = Math.max(1, Math.ceil(dt / 0.018)), h = dt / steps;
  for (let i = 0; i < steps; i++) update(h);
  render(dt);
  requestAnimationFrame(frame);
}

init();
window.__b05 = G;
requestAnimationFrame(frame);
