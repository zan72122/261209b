'use strict';
// ===== 描画・入力・ループ =====
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let lastS = 0, rebuildTimer = 0;

function resize() {
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  const iw = window.innerWidth, ih = window.innerHeight;
  let S = Math.max(iw * dpr / W, ih * dpr / H);
  if (S > 2.2) { dpr *= 2.2 / S; S = 2.2; }
  view.dpr = dpr; view.cw = Math.round(iw * dpr); view.ch = Math.round(ih * dpr);
  cv.width = view.cw; cv.height = view.ch;
  view.scale = S; view.viewW = view.cw / S; view.viewH = view.ch / S;
  if (!lastS || Math.abs(S - lastS) / lastS > 0.08) {
    clearTimeout(rebuildTimer);
    const go = () => { buildLayers(S); lastS = S; };
    if (!lastS) go(); else rebuildTimer = setTimeout(go, 250);
  }
}

function updateCamera(dt) {
  let fx = girl.x + (game.phase === 'intro' ? 120 : 0);
  const crosser = animals.find(a => a.state === 'cross' || a.state === 'toStart' || a.state === 'back');
  if (game.phase === 'after' && crosser) fx = view.viewW < 900 ? crosser.x : lerp(girl.x, crosser.x, 0.7);
  view.focusX = lerp(view.focusX, fx, Math.min(1, dt * 1.5));
  const vw = view.viewW, vh = view.viewH;
  view.camX = vw >= W ? (W - vw) / 2 : clamp(view.focusX - vw / 2, 0, W - vw);
  view.camY = vh >= H ? (H - vh) / 2 : (H - vh) * 0.7;
}

// ---- 空・雲・光 ----
function drawSky(t, sun) {
  const g = ctx.createLinearGradient(0, -50, 0, 420);
  g.addColorStop(0, rgba(mixColor([128, 140, 152], [74, 140, 222], sun)));
  g.addColorStop(1, rgba(mixColor([186, 194, 198], [206, 230, 240], sun)));
  ctx.fillStyle = g; ctx.fillRect(-10, -60, W + 20, 520);
  // 太陽
  const sx = 1385, sy = 85;
  const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, 380);
  halo.addColorStop(0, 'rgba(255,250,225,' + (0.25 + 0.7 * sun) + ')'); halo.addColorStop(0.15, 'rgba(255,240,200,' + (0.15 + 0.4 * sun) + ')');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo; ctx.fillRect(sx - 400, sy - 400, 800, 800);
  ctx.fillStyle = 'rgba(255,253,240,' + (0.3 + 0.7 * sun) + ')'; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 7); ctx.fill();
  // 雲：さいしょは太陽をかくし、晴れると流れていく
  for (const c of clouds) {
    const away = c.sunCloud ? smooth(sun) * 520 : smooth(sun) * 120 * c.k;
    const x = c.x + away + Math.sin(t * 0.02 * c.drift) * 20, y = c.y - (c.sunCloud ? smooth(sun) * 40 : 0);
    const shade = mixColor([150, 156, 165], [255, 255, 255], sun), lite = mixColor([205, 208, 212], [255, 255, 255], sun);
    for (const p of c.puffs) {
      const r = p[2] * c.k, px = x + p[0] * c.k, py = y + p[1] * c.k;
      const pg = ctx.createRadialGradient(px - r * 0.2, py - r * 0.35, r * 0.1, px, py, r);
      pg.addColorStop(0, rgba(lite, 0.75)); pg.addColorStop(0.5, rgba(mixColor(lite, shade, 0.5), 0.5)); pg.addColorStop(1, rgba(shade, 0));
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
    }
  }
}

function drawLightOverlay(t, sun) {
  // 曇り（くすんだ冷たい色）→ 晴れ（あたたかい光）
  ctx.globalCompositeOperation = 'multiply';
  // 全体の色味＋左の森はいつも少しかげっている（1回で塗る）
  const tint = mixColor([150, 162, 186], [252, 250, 245], sun), forest = mixColor(tint, [170, 180, 175], 0.0);
  const fg = ctx.createLinearGradient(0, 0, 900, 0);
  fg.addColorStop(0, rgba([tint[0] * 0.67, tint[1] * 0.7, tint[2] * 0.69])); fg.addColorStop(1, rgba(tint));
  ctx.fillStyle = fg; ctx.fillRect(-10, -60, W + 20, H + 120);
  ctx.globalCompositeOperation = 'screen';
  if (sun > 0.01) {
    // 光の筋
    const sx = 1385, sy = 60;
    const beams = [[-180, 980, 90, 260], [-60, 1180, 60, 200], [40, 1380, 70, 240], [-300, 760, 50, 160], [120, 1560, 50, 160]];
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i], a = sun * (0.16 + 0.06 * Math.sin(t * 0.4 + i * 1.7));
      const gx = ctx.createLinearGradient(sx, sy, b[1], H);
      gx.addColorStop(0, 'rgba(255,240,200,0)'); gx.addColorStop(0.3, 'rgba(255,236,190,' + a + ')'); gx.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = gx;
      ctx.beginPath(); ctx.moveTo(sx + b[0] - b[2] * 0.3, sy); ctx.lineTo(sx + b[0] + b[2] * 0.3, sy);
      ctx.lineTo(b[1] + b[3] / 2, H + 40); ctx.lineTo(b[1] - b[3] / 2, H + 40); ctx.fill();
    }
    const wg = ctx.createRadialGradient(1320, 720, 30, 1320, 720, 520);
    wg.addColorStop(0, 'rgba(255,210,140,' + 0.26 * sun + ')'); wg.addColorStop(1, 'rgba(255,210,140,0)');
    ctx.fillStyle = wg; ctx.fillRect(700, 200, 900, 800);
    // 光の中のちり
    for (const m of motes) {
      const tw = 0.5 + 0.5 * Math.sin(t * 1.5 + m.ph);
      ctx.fillStyle = 'rgba(255,245,210,' + (0.5 * tw * sun) + ')'; ctx.beginPath(); ctx.arc(m.x, m.y, 1.4, 0, 7); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawHint(t) {
  // 丸太の上に「足あと」の光がならんで、向こう岸をさす
  if (game.phase !== 'intro' || girl.walkAmt > 0.3) return;
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 1; k <= 7; k++) {
    const x = girl.px + 30 + k * 62; if (x > PATH.ux1 + 40) break;
    const y = x > PATH.ux1 ? lerp(logTopY(PATH.ux1), PATH.gy1, smooth((x - PATH.ux1) / 80)) : logTopY(Math.max(x, PATH.ux0));
    const a = Math.max(0, Math.sin(t * 2.4 - k * 0.7)) * 0.55;
    const s = depthS(700);
    for (const side of [-1, 1]) {
      const fx = x + side * 6 * s - (side > 0 ? 14 : 0) * s, fy = y + side * 1.5;
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 12 * s);
      g.addColorStop(0, 'rgba(255,240,190,' + a + ')'); g.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(fx, fy, 12 * s, 5 * s, 0, 0, 7); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

const drawList = [];
function render(t) {
  const S = view.scale, sun = game.sun;
  ctx.setTransform(S, 0, 0, S, -view.camX * S, -view.camY * S);
  drawSky(t, sun);
  if (!layers.far) return;
  ctx.drawImage(layers.far, 0, 0, W, H);
  ctx.drawImage(layers.bed, 0, 0, W, H);
  drawWater(ctx, t, sun);
  ctx.drawImage(layers.bank, 0, 0, W, H);
  // 地面に落ちた葉
  for (const l of leaves) if (l.state) { ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); const sc = depthS(l.y); ctx.scale(sc, sc * 0.5); ctx.globalAlpha = Math.min(1, l.life / 2); drawLeafShape(ctx, l.size, l.col); ctx.restore(); }
  ctx.globalAlpha = 1;
  // 奥から手前へ並べて描く
  const x0 = view.camX - 160, x1 = view.camX + view.viewW + 160;
  drawList.length = 0;
  for (const f of flowers) if (f.x > x0 && f.x < x1) drawList.push([f.y, 0, f]);
  for (const tf of tufts) if (tf.x > x0 && tf.x < x1) drawList.push([tf.y, 1, tf]);
  for (const fe of ferns) drawList.push([fe.y, 2, fe]);
  drawList.push([690, 3, null]);
  drawList.push([girl.sortY || girl.y, 4, girl]);
  for (const a of animals) drawList.push([a.sortY || a.y, 5, a]);
  for (const d of ducks) drawList.push([d.y, 6, d]);
  drawList.sort((a, b) => a[0] - b[0]);
  for (const it of drawList) {
    switch (it[1]) {
      case 0: drawFlower(ctx, it[2], t, sun); break;
      case 1: drawTuft(ctx, it[2], t); break;
      case 2: drawFern(ctx, it[2], t); break;
      case 3: drawLog(ctx, sun); drawHint(t); break;
      case 4: drawGirl(ctx, girl, t); break;
      case 5: drawAnimal(ctx, it[2], t); break;
      case 6: { const d = it[2], s = depthS(d.y) * (d.baby ? 0.9 : 1.15);
        ctx.save(); ctx.translate(d.x, d.y); ctx.scale(s * d.dir, s); drawDuck(ctx, d, t, d.baby); ctx.restore(); break; }
    }
  }
  drawFallingLeaves(ctx);
  for (const b of butterflies) drawButterfly(ctx, b, t);
  drawPetals(ctx);
  drawLightOverlay(t, sun);
  // 周辺減光
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const vg = ctx.createRadialGradient(view.cw / 2, view.ch / 2, Math.min(view.cw, view.ch) * 0.45, view.cw / 2, view.ch / 2, Math.hypot(view.cw, view.ch) * 0.6);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,10,0.32)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, view.cw, view.ch);
}

// ---- 入力 ----
function hitGirl(p) { return dist(p.x, p.y, girl.x, girl.y - 55 * girl.s) < 55 * girl.s; }
function hitAnimal(p) {
  let best = null, bd = 1e9;
  for (const a of animals) {
    const d = ANIMAL_DEF[a.kind], s = a.s * d.size, cy = a.y - d.h * s * 0.5;
    const dd = dist(p.x, p.y, a.x, cy);
    if (dd < Math.max(d.w, d.h * 0.6) * s + 22 && dd < bd) { bd = dd; best = a; }
  }
  return best;
}

function onTap(p) {
  game.lastInput = game.t;
  const t = game.t;
  // 水・木・草むらの反応はいつでも
  let local = false;
  if (inWater(p.x, p.y) && !(p.x > LOG.sa - 10 && p.x < LOG.sb + 10 && Math.abs(p.y - logCY(p.x)) < 50)) {
    addRipple(p.x, p.y, 50); addRipple(p.x, p.y, 30); sfx.plop(rand() < 0.3);
    for (let i = 0; i < 8; i++) petals.push({ x: p.x, y: p.y, vx: rr(-40, 40), vy: rr(-120, -60), g: 400, life: 0.6, rot: 0, spin: 0, col: 'rgba(220,240,240,0.9)', size: 2 * depthS(p.y) });
    const d0 = ducks[0]; if (dist(p.x, p.y, d0.x, d0.y) < 140) sfx.quack();
    local = true;
  } else if (p.y < 360) {
    for (let i = 0; i < 4; i++) spawnLeaf(p.x + rr(-50, 50), p.y + rr(-30, 30)); sfx.rustle(); local = true;
  }
  const fe = nearestFern(p.x, p.y); if (fe && dist(p.x, p.y, fe.x, fe.y - 30) < 80) { fe.shake = 1; sfx.rustle(); }

  if (game.phase === 'intro') {
    // どこをさわっても女の子が前へ
    const a = hitAnimal(p); if (a && (a.state === 'hide' || a.state === 'peek')) { a.state = 'peek'; a.peekT = 2; }
    girl.target = Math.min(PATH.gx1, Math.max(girl.target, girl.px) + 140);
    return;
  }
  if (game.phase === 'bloom') return;
  if (hitGirl(p) && girl.mode === 'free') { girl.cheerT = 1.4; girl.act = 'cheer'; sfx.joy(); burstSparkle(girl.x, girl.y - 80 * girl.s, 10); return; }
  const a = hitAnimal(p);
  if (a) {
    if (a.state === 'hide' || a.state === 'peek') { if (!startCross(a)) {} return; }
    if (a.state === 'idle') { a.react = 1.0; a.wander = null; sfx.hop(); burstSparkle(a.x, a.y - 30 * a.s, 6, ['#ffffff', '#ffe27a']); return; }
    return;
  }
  if (inMeadow(p.x, p.y)) {
    const n = 3 + (rand() * 3 | 0), type = pick(FLOWER_TYPES);
    for (let i = 0; i < n; i++) {
      const x = p.x + rr(-35, 35) * depthS(p.y), y = p.y + rr(-14, 14) * depthS(p.y);
      if (!inMeadow(x, y)) continue;
      const f = addFlower(x, y, rand() < 0.7 ? type : pick(FLOWER_TYPES), t + i * 0.12); f.grow = 0; f.bloomAt = t + 0.5 + i * 0.12;
    }
    for (const f of flowers) if (dist(f.x, f.y, p.x, p.y) < 90) f.bounce = 1;
    if (flowers.length > 700) flowers.splice(0, flowers.length - 700);
    sfx.bell(); burstSparkle(p.x, p.y - 10, 8);
    if (rand() < 0.3) spawnButterfly(p.x, p.y - 20);
    if (girl.mode === 'free' && girl.cheerT <= 0) { const dx = p.x - girl.x; girl.tx = clamp(p.x - Math.sign(dx) * 40, rightEdge(p.y) + 40, W - 30); girl.ty = clamp(p.y, 560, 970); girl.act = null; }
    return;
  }
  // 丸太・手前の岸をさわると、次のどうぶつが渡ってくる
  if (!local || inNearBank(p.x, p.y)) {
    const w = nextWaiting(); if (w) startCross(w);
  }
}

const pointers = new Map();
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); audioInit();
  const p = toWorld(e.clientX, e.clientY);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  game.holding = true;
  if (hitGirl(p)) { game.drag = { id: e.pointerId }; if (game.phase === 'intro') { game.lastInput = game.t; return; } }
  onTap(p);
});
cv.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) return;
  const p = toWorld(e.clientX, e.clientY);
  if (game.drag && game.drag.id === e.pointerId) {
    game.lastInput = game.t;
    if (game.phase === 'intro') girl.target = clamp(p.x, game.t > 38 ? girl.px : PATH.gx0, PATH.gx1);
    else if (girl.mode === 'free') { girl.tx = clamp(p.x, rightEdge(p.y) + 40, W - 30); girl.ty = clamp(p.y + 40 * girl.s, 560, 975); girl.act = null; }
  }
});
function endPointer(e) { pointers.delete(e.pointerId); if (game.drag && game.drag.id === e.pointerId) game.drag = null; if (!pointers.size) game.holding = false; }
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('resize', resize);
// iPhone / iPad で音を鳴らせるように、指をはなしたときにも音の準備をする
window.addEventListener('touchend', audioInit, { passive: true });
window.addEventListener('click', audioInit);
document.addEventListener('visibilitychange', () => { if (sound.ctx) { if (document.hidden) sound.ctx.suspend(); else sound.ctx.resume(); } });

// ---- ループ ----
let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  const n = window.__timeScale || 1;
  for (let i = 0; i < n; i++) update(dt);
  updateCamera(dt * n); render(game.t);
  requestAnimationFrame(frame);
}
initWorld();
resize();
view.focusX = girl.x + 120;
requestAnimationFrame(frame);
window.__game = { game, girl, animals, flowers, view };
