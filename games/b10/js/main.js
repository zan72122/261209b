/* ゲームの流れ：タップ＝息をふきかける（曇る）、ドラッグ＝指で描く（曇りがとれて外が見える）。
   息を重ねるたびに曇りがひろがり、かくれていた線がのぞく。
   5回目の息（またはしばらくたつと自然に）で窓いっぱいが曇り、大きな絵が浮かび上がる。 */
'use strict';

(() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const easeOut = (t) => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
  const rand = (a, b) => a + Math.random() * (b - a);

  const cvBg = document.getElementById('bg');
  const cvGl = document.getElementById('gl');
  const cvFg = document.getElementById('fg');
  const cvOv = document.getElementById('ov');
  const ctxBg = cvBg.getContext('2d');
  const ctxFg = cvFg.getContext('2d');
  const ctxOv = cvOv.getContext('2d');

  const glOK = Glass.init(cvGl);
  let fallback = null;
  if (!glOK) fallback = cvGl.getContext('2d');

  let L = null;
  let outside = null;
  let curtainL = null, curtainR = null, rod = null;
  let hidden = { strokes: [], pts: [], demo: [0, 0] };
  let mugInfo = null;
  let simW = 0, simH = 0;
  let dropScale = [1, 1];
  const puffSprite = makePuffSprite();
  const glintSprite = makeGlintSprite();

  const S = {
    t: 0,
    breaths: 0,
    lastCounted: -9,
    climax: null,
    climaxDone: false,
    climaxAt: -1,
    holdUntil: -1,
    lastInput: -1e9,
    touched: false,
    demo: null,
    nextHint: 9,
    hints: 0,
    nextDrip: 0,
    cov: 0,
    covT: 0,
    sweep: -1,
    sweepAmt: 0,
    steamT: 0,
  };
  const breaths = [], drips = [], puffs = [], steam = [], sparkles = [], ripples = [];
  let segQueue = [];
  const hand = { x: 0, y: 0, a: 0, press: 0 };

  /* ───────── 画面のわりつけ ───────── */

  function computeLayout() {
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const m = Math.min(W, H);
    const portrait = H > W * 1.05;
    const ft = Math.round(clamp(m * 0.03, 12, 42));
    const fx = Math.round(W * (portrait ? 0.05 : 0.085));
    const fy = Math.round(H * (portrait ? 0.05 : 0.065));
    const sillY = Math.round(H * (portrait ? 0.835 : 0.805));
    const frame = { x: fx, y: fy, w: W - fx * 2, h: sillY - fy };
    const gy = fy + ft;
    const gBottom = Math.round(sillY - ft * 1.15);
    const glass = { x: fx + ft, y: gy, w: frame.w - ft * 2, h: gBottom - gy };
    const ext = Math.round(m * 0.03);
    const sill = { x: fx - ext, y: sillY, w: frame.w + ext * 2, top: Math.round(m * 0.034), front: Math.round(m * 0.026) };
    const fingerR = clamp(m * 0.02, 11, 24);
    const curtainW = fx + frame.w * (portrait ? 0.05 : 0.065);
    const rodY = Math.max(m * 0.012, fy - m * 0.04);
    return { W, H, dpr, m, portrait, ft, frame, glass, sill, fingerR, curtainW, rodY, asp: glass.w / glass.h };
  }

  function build() {
    const prev = L;
    L = computeLayout();
    const { W, H, dpr, glass: g, m } = L;
    for (const c of [cvBg, cvFg, cvOv]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      c.style.width = W + 'px';
      c.style.height = H + 'px';
    }
    ctxBg.setTransform(dpr, 0, 0, dpr, 0, 0);
    Scene.paintRoom(ctxBg, L);

    cvGl.style.left = g.x + 'px';
    cvGl.style.top = g.y + 'px';
    cvGl.style.width = g.w + 'px';
    cvGl.style.height = g.h + 'px';
    let gdpr = Math.min(dpr, 1.75);
    const maxPx = 2.4e6;
    if (g.w * g.h * gdpr * gdpr > maxPx) gdpr = Math.sqrt(maxPx / (g.w * g.h));
    const pw = Math.round(g.w * gdpr), ph = Math.round(g.h * gdpr);

    outside = Scene.paintOutside(pw, ph, L.portrait);
    const sc = Math.min(0.6, 720 / Math.max(g.w, g.h));
    simW = Math.max(64, Math.round(g.w * sc));
    simH = Math.max(64, Math.round(g.h * sc));
    const lineW = clamp(L.fingerR * 0.9, 8, 17);
    const pic = Picture.build(g.w, g.h, lineW);
    hidden = { strokes: pic.strokes, pts: Picture.samplePoints(pic.strokes, 14), demo: pic.demo };
    const hiddenCanvas = Picture.render(pic.strokes, g.w, g.h, simW, simH, lineW);
    dropScale = [g.w / 256, g.h / 256];

    if (glOK) {
      const b1 = Scene.blurred(outside.canvas, (g.w / 4) / pw, 3, 3);
      const b2 = Scene.blurred(outside.canvas, (g.w / 12) / pw, 3, 3);
      Glass.resize(pw, ph, L.asp, simW, simH);
      Glass.setTextures(outside.canvas, b1, b2, hiddenCanvas);
    } else {
      cvGl.width = pw;
      cvGl.height = ph;
      fallback.drawImage(outside.canvas, 0, 0);
    }

    // 窓台の上のもの
    ctxFg.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctxFg.clearRect(0, 0, W, H);
    const sill = L.sill;
    const surf = sill.y + sill.top * 0.62;
    Scene.poinsettia(ctxFg, g.x + g.w * (L.portrait ? 0.2 : 0.2), surf, m * 0.085);
    const ms = m * 0.078;
    const mx = g.x + g.w * (L.portrait ? 0.75 : 0.72);
    Scene.mug(ctxFg, mx, surf + sill.top * 0.1, ms);
    mugInfo = { x: mx, top: surf + sill.top * 0.1 - ms, w: ms * 0.8 };

    curtainL = Scene.paintCurtain(Math.round(L.curtainW + 8), Math.round(H - L.rodY + 20), -1, dpr);
    curtainR = Scene.paintCurtain(Math.round(L.curtainW + 8), Math.round(H - L.rodY + 20), 1, dpr);
    rod = Scene.paintRod(W, L.rodY, m, dpr);

    const oldGrid = grid.fog, oldW = grid.w, oldH = grid.h;
    gridInit();
    if (prev && Math.abs(Math.log(L.asp / prev.asp)) < 0.15) {
      for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) {
        grid.fog[j * grid.w + i] = oldGrid[Math.min(oldH - 1, Math.floor(j / grid.h * oldH)) * oldW + Math.min(oldW - 1, Math.floor(i / grid.w * oldW))];
      }
    } else if (prev) {
      drips.length = 0;
      breaths.length = 0;
    }
    if (prev) {
      const sx = g.w / prev.glass.w, sy = g.h / prev.glass.h;
      for (const arr of [breaths, drips, puffs]) for (const o of arr) { o.x *= sx; o.y *= sy; if (o.px !== undefined) { o.px *= sx; o.py *= sy; } }
      for (const o of breaths) o.r *= Math.min(sx, sy);
      sparkles.length = 0;
    }
  }

  /* ───────── CPUがわの曇りのおおまかな写し（量の判定・しずく・音用） ───────── */

  const grid = { w: 48, h: 32, fog: new Float32Array(48 * 32) };
  function gridInit() {
    grid.w = 48;
    grid.h = clamp(Math.round(48 / L.asp), 16, 110);
    grid.fog = new Float32Array(grid.w * grid.h);
  }
  function gridEach(px, py, r, fn) {
    const asp = L.asp;
    const i0 = clamp(Math.floor((px - r) / asp * grid.w), 0, grid.w - 1), i1 = clamp(Math.floor((px + r) / asp * grid.w), 0, grid.w - 1);
    const j0 = clamp(Math.floor((py - r) * grid.h), 0, grid.h - 1), j1 = clamp(Math.floor((py + r) * grid.h), 0, grid.h - 1);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cx = (i + 0.5) / grid.w * asp, cy = (j + 0.5) / grid.h;
        fn(j * grid.w + i, Math.hypot(cx - px, cy - py), cx, cy);
      }
    }
  }
  function gridAt(gx, gy) {
    const i = clamp(Math.floor(gx / L.glass.w * grid.w), 0, grid.w - 1);
    const j = clamp(Math.floor(gy / L.glass.h * grid.h), 0, grid.h - 1);
    return grid.fog[j * grid.w + i];
  }
  function gridUpdate(dt, evap, ambient, src) {
    const f = grid.fog;
    for (let j = 0; j < grid.h; j++) {
      const v = (j + 0.5) / grid.h;
      const slow = 1 - 0.5 * sstep((v - 0.55) / 0.45);
      const band = sstep((v - 0.7) / 0.3);
      for (let i = 0; i < grid.w; i++) {
        const k = j * grid.w + i;
        f[k] = clamp(f[k] - evap * 0.85 * slow * dt + ambient * band * dt, 0, 1);
      }
    }
    if (src[3] > 0) gridEach(src[0], src[1], src[2], (k, d) => { f[k] = Math.min(1, f[k] + src[3] * dt * (1 - sstep((d - src[2] * 0.15) / (src[2] * 0.85)))); });
  }
  function coverage() {
    let n = 0;
    for (let k = 0; k < grid.fog.length; k++) if (grid.fog[k] > 0.25) n++;
    return n / grid.fog.length;
  }

  /* ───────── 指で描く ───────── */

  function addStroke(ax, ay, bx, by, r, opts) {
    const g = L.glass;
    if ((ax < -r && bx < -r) || (ay < -r && by < -r) || (ax > g.w + r && bx > g.w + r) || (ay > g.h + r && by > g.h + r)) return 0;
    const h = g.h;
    segQueue.push([ax / h, ay / h, bx / h, by / h, r / h, opts.clear, opts.oil, opts.wet]);
    // 写しも更新
    const rp = r / h;
    let fogSum = 0;
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (g.h / grid.h)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = lerp(ax, bx, t) / h, py = lerp(ay, by, t) / h;
      gridEach(px, py, rp * 1.2, (k, d) => {
        const m = 1 - sstep((d - rp * 0.55) / (rp * 0.65));
        fogSum += grid.fog[k] * m;
        grid.fog[k] *= 1 - m * opts.clear;
      });
    }
    return fogSum / (steps + 1);
  }

  /* ───────── 息 ───────── */

  function startBreath(gx, gy, o) {
    const g = L.glass;
    gx = clamp(gx, 10, g.w - 10);
    gy = clamp(gy, 10, g.h - 10);
    const mm = Math.min(g.w, g.h);
    let big = false;
    if (o.child && S.t - S.lastCounted > 0.6) {
      // れんだしても、ひと息ずつ数える
      S.lastCounted = S.t;
      S.breaths++;
      if (!S.climax && !S.climaxDone && (S.breaths >= 5 || (S.breaths >= 3 && S.cov > 0.42))) big = true;
    }
    const n = o.child ? Math.min(S.breaths - 1, 5) : 0;
    let r = (o.r || (0.21 + 0.035 * n)) * mm;
    if (o.child && S.climaxDone) r *= 1.12;
    if (big) r *= 1.35;
    const b = {
      x: gx, y: gy, r, t: 0,
      dur: big ? 1.6 : (o.hold ? 99 : (o.dur || 0.75)),
      held: !!o.hold && !big,
      rate: big ? 2.2 : 1.8,
      child: !!o.child,
      big,
      puffT: 0,
      snd: null,
    };
    b.release = () => {
      if (!b.held) return;
      b.held = false;
      b.dur = b.t + 0.3;
      if (b.snd) b.snd.release();
    };
    b.snd = SFX.breath({ hold: b.held, dur: b.dur, big, soft: !!o.soft });
    breaths.push(b);
    mouthStream(gx, gy, r, big ? 1.6 : 1);
    if (big) startClimax(gx, gy, 'radial');
    return b;
  }

  function updateBreaths(dt, brs) {
    const h = L.glass.h;
    for (let i = breaths.length - 1; i >= 0; i--) {
      const b = breaths[i];
      b.t += dt;
      if (b.held && b.t > 3.2) b.release();
      const active = b.held || b.t < b.dur;
      if (!active) { breaths.splice(i, 1); continue; }
      const grow = b.held ? 1 + 0.5 * sstep(b.t / 2.6) : 1;
      const rNow = b.r * (0.5 + 0.5 * easeOut(b.t / 0.5)) * grow;
      const fade = b.held ? 1 : clamp((b.dur - b.t) / 0.25, 0, 1);
      const amt = b.rate * dt * fade * clamp(b.t / 0.08, 0, 1);
      if (brs.length < 6) {
        brs.push([b.x / h, b.y / h, rNow / h, amt]);
        const rp = rNow / h;
        gridEach(b.x / h, b.y / h, rp, (k, d) => { grid.fog[k] = Math.min(1, grid.fog[k] + amt * (1 - sstep((d - rp * 0.2) / (rp * 0.8)))); });
      }
      // 息のもや
      b.puffT -= dt;
      if (b.puffT <= 0) {
        b.puffT = 0.06;
        breathPuff(b.x, b.y, rNow, b.big ? 1.4 : 1);
      }
    }
  }

  function breathPuff(x, y, r, k) {
    for (let i = 0; i < 2; i++) {
      const a = rand(0, TAU), sp = rand(0.4, 1.0) * r;
      puffs.push({
        x: x + Math.cos(a) * r * rand(0, 0.25), y: y + Math.sin(a) * r * rand(0, 0.2),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - r * 0.15,
        s0: r * rand(0.3, 0.5), s1: r * rand(0.9, 1.4),
        life: rand(0.7, 1.2) * (k > 1 ? 1.3 : 1), t: 0, a: 0.12 * k, rot: rand(0, TAU), drag: 2.2,
      });
    }
  }

  // からだ（口）から窓へ向かう息のすじ
  function mouthStream(tx, ty, r, k) {
    const g = L.glass;
    const sx = lerp(g.w * 0.5, tx, 0.55), sy = g.h + L.H * 0.12;
    for (let i = 0; i < 7; i++) {
      puffs.push({
        stream: true, x0: sx + rand(-20, 20), y0: sy + rand(-10, 30), tx: tx + rand(-0.2, 0.2) * r, ty: ty + rand(-0.15, 0.15) * r,
        delay: i * 0.03, travel: rand(0.28, 0.38), x: sx, y: sy,
        s0: r * rand(1.4, 1.9), s1: r * rand(0.7, 1.0),
        life: rand(0.75, 1.0), t: 0, a: 0.08 * k, rot: rand(0, TAU),
      });
    }
  }

  /* ───────── しずく ───────── */

  function spawnDrip(gx, gy, r, stall) {
    if (drips.length > 40) return;
    drips.push({ x: gx, y: gy, px: gx, py: gy, r, vy: 0, stall: stall === undefined ? rand(0.3, 1.2) : stall, seed: rand(0, 10), grow: true });
  }

  function updateDrips(dt) {
    const g = L.glass;
    for (let i = drips.length - 1; i >= 0; i--) {
      const d = drips[i];
      const fogHere = gridAt(d.x, d.y);
      if (d.stall > 0) {
        d.stall -= dt;
        d.r = Math.min(d.r + dt * 0.5 * (0.3 + fogHere), 6.5);
        if (d.stall <= 0 && d.grow) { d.grow = false; }
      } else {
        d.vy = Math.min(d.vy + 150 * dt, 26 + d.r * 10);
        d.y += d.vy * dt;
        d.x += Math.sin(d.y * 0.05 + d.seed) * 0.22 + rand(-0.15, 0.15);
        d.r += dt * (fogHere * 1.4 - d.vy * 0.012);
        if (Math.random() < dt * 0.8) { d.stall = rand(0.08, 0.6); d.vy = 0; }
      }
      const moved = Math.hypot(d.x - d.px, d.y - d.py);
      if (moved > 0.6) {
        addStroke(d.px, d.py, d.x, d.y, Math.max(1.0, d.r * 0.5), { clear: 1, oil: 0.55, wet: 1 });
        d.px = d.x;
        d.py = d.y;
      }
      if (d.y > g.h - 3 || d.r < 1.2) drips.splice(i, 1);
    }
  }

  /* ───────── 入力 ───────── */

  const ptrs = new Map();

  function toGlass(e) {
    return [e.clientX - L.glass.x, e.clientY - L.glass.y];
  }

  function noteInput() {
    S.lastInput = S.t;
    if (!S.touched) {
      S.touched = true;
      if (S.demo) S.demo.abort = true;
    }
  }

  function onDown(e) {
    e.preventDefault();
    SFX.init();
    noteInput();
    const [x, y] = toGlass(e);
    ptrs.set(e.pointerId, { x0: x, y0: y, lx: x, ly: y, t0: S.t, mode: 'pending', water: 0, breath: null, lastMove: performance.now() });
  }

  function onMove(e) {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    let evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (!evs || !evs.length) evs = [e];
    for (const ev of evs) {
      const [x, y] = toGlass(ev);
      handlePoint(p, x, y);
    }
    S.lastInput = S.t;
  }

  function handlePoint(p, x, y) {
    if (p.mode === 'pending') {
      if (Math.hypot(x - p.x0, y - p.y0) < 11) return;
      p.mode = 'draw';
      p.lx = p.x0;
      p.ly = p.y0;
    } else if (p.mode === 'breath') {
      // 長おしのあとで指をうごかしたら、そこから描く
      if (Math.hypot(x - p.x0, y - p.y0) < 26) return;
      if (p.breath) p.breath.release();
      p.breath = null;
      p.mode = 'draw';
      p.lx = p.x0;
      p.ly = p.y0;
    }
    if (p.mode !== 'draw') return;
    const len = Math.hypot(x - p.lx, y - p.ly);
    if (len < 1.5) return;
    const fogHere = addStroke(p.lx, p.ly, x, y, L.fingerR, { clear: 1, oil: 0.95, wet: 1 });
    const now = performance.now();
    const spd = len / Math.max(8, now - p.lastMove) * 16;
    p.lastMove = now;
    SFX.friction(clamp(spd / 14, 0, 1) * (0.25 + 0.75 * clamp(fogHere * 1.5, 0, 1)));
    p.water += len * fogHere;
    if (p.water > 200) {
      p.water = 0;
      spawnDrip(x + rand(-0.3, 0.3) * L.fingerR, y + L.fingerR * 0.7, rand(2.4, 3.6), rand(0.4, 1.6));
    }
    p.lx = x;
    p.ly = y;
  }

  function onUp(e) {
    SFX.init(); // iOSでは指をはなしたときにも音のロックをとく
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    ptrs.delete(e.pointerId);
    if (p.mode === 'pending' && e.type !== 'pointercancel') startBreath(p.x0, p.y0, { child: true, dur: 0.75 });
    else if (p.mode === 'breath' && p.breath) p.breath.release();
    SFX.friction(0);
  }

  function updatePointers() {
    for (const p of ptrs.values()) {
      if (p.mode === 'pending' && S.t - p.t0 > 0.22) {
        p.mode = 'breath';
        p.breath = startBreath(p.x0, p.y0, { child: true, hold: true });
      }
    }
  }

  /* ───────── 大きな変化：窓いっぱいの絵 ───────── */

  function startClimax(gx, gy, mode) {
    const g = L.glass;
    const px = gx / g.h, py = gy / g.h;
    let Rmax = 0;
    for (const [cx, cy] of [[0, 0], [L.asp, 0], [0, 1], [L.asp, 1]]) Rmax = Math.max(Rmax, Math.hypot(cx - px, cy - py));
    S.climax = { t: 0, px, py, gx, gy, mode, T: mode === 'radial' ? 2.6 : 3.3, Rmax: Rmax + 0.3, chimed: false, drips: false };
    SFX.whoosh();
    if (mode === 'radial') {
      for (let i = 0; i < 26; i++) {
        const a = rand(0, TAU), sp = rand(0.6, 1.6) * Math.min(g.w, g.h) * 0.4;
        puffs.push({ x: gx, y: gy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s0: 60, s1: rand(180, 320), life: rand(1.2, 2.0), t: 0, a: 0.13, rot: rand(0, TAU), drag: 1.2 });
      }
    }
  }

  function updateClimax(dt, P) {
    const c = S.climax;
    if (!c) return;
    c.t += dt;
    const g = L.glass;
    const k = easeInOut(c.t / c.T);
    if (c.t < c.T + 0.15) {
      if (c.mode === 'radial') {
        const R = c.Rmax * k;
        P.wave = [c.px, c.py, R, 1];
        gridEach(c.px, c.py, R, (kk, d) => { grid.fog[kk] = Math.max(grid.fog[kk], sstep((R - d) / 0.12) * 0.94); });
      } else {
        const R = 1.3 * k;
        P.wave = [0, 0, R, 2];
        for (let j = 0; j < grid.h; j++) {
          const dd = 1 - (j + 0.5) / grid.h;
          const m = sstep((R - dd) / 0.12) * 0.94;
          for (let i = 0; i < grid.w; i++) { const kk = j * grid.w + i; grid.fog[kk] = Math.max(grid.fog[kk], m); }
        }
        // 下から湯気がたちのぼるように
        if (Math.random() < dt * 14) {
          const x = rand(0, g.w), y = g.h - R * g.h + rand(-20, 40);
          puffs.push({ x, y, vx: rand(-10, 10), vy: rand(-60, -30), s0: 50, s1: rand(120, 200), life: rand(1, 1.6), t: 0, a: 0.1, rot: rand(0, TAU), drag: 0.6 });
        }
      }
    }
    const t0 = c.T * 0.85;
    if (!c.chimed && c.t > t0) {
      c.chimed = true;
      SFX.chime();
    }
    if (!c.drips && c.t > c.T + 0.6) {
      c.drips = true;
      for (let i = 0; i < 2; i++) spawnDrip(rand(0.08, 0.92) * g.w, rand(0.08, 0.5) * g.h, rand(2.5, 4.5), rand(0.3, 2.5));
    }
    // 光がすべって線がきらめく
    const sw = (c.t - t0) / 1.9;
    if (sw > 0 && sw < 1) {
      S.sweep = lerp(-0.12, 1.12, sw);
      S.sweepAmt = Math.sin(Math.PI * sw) * 1.1;
      const asp = L.asp;
      for (const p of hidden.pts) {
        const q = (p[0] / g.h + p[1] / g.h) / (asp + 1);
        if (Math.abs(q - S.sweep) < 0.012 && Math.random() < 0.35) {
          sparkles.push({ x: p[0] + rand(-6, 6), y: p[1] + rand(-6, 6), t: 0, life: rand(0.5, 0.9), s: rand(14, 30), rot: rand(0, 1) });
        }
      }
    } else {
      S.sweepAmt = 0;
    }
    if (c.t > c.T + 2.6) {
      S.climax = null;
      S.climaxDone = true;
      S.climaxAt = S.t;
      S.holdUntil = S.t + 9;
      S.nextDrip = S.t + 1;
      S.nextHint = Math.max(S.nextHint, S.t + 30);
    }
  }

  /* ───────── お手本の手 ───────── */

  function startDemo() {
    const g = L.glass;
    const [dx, dy] = hidden.demo;
    const s = 0.18 * Math.min(g.w, g.h);
    const eyeL = [dx - s * 0.34, dy - s * 0.24], eyeR = [dx + s * 0.34, dy - s * 0.24];
    const sm = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (0.18 + 0.64 * i / 8);
      sm.push([dx + Math.cos(a) * s * 0.44, dy - s * 0.04 + Math.sin(a) * s * 0.44]);
    }
    const way = [
      { t: 0.0, x: dx + s * 1.1, y: g.h + L.H * 0.25, d: false },
      { t: 0.75, x: eyeL[0], y: eyeL[1], d: false },
      { t: 0.95, x: eyeL[0] + 1.5, y: eyeL[1] + 2.5, d: true },
      { t: 1.3, x: eyeR[0], y: eyeR[1], d: false },
      { t: 1.5, x: eyeR[0] + 1.5, y: eyeR[1] + 2.5, d: true },
      { t: 1.85, x: sm[0][0], y: sm[0][1], d: false },
    ];
    sm.forEach((p, i) => { if (i) way.push({ t: 1.85 + i * 0.12, x: p[0], y: p[1], d: true }); });
    const tEnd = way[way.length - 1].t;
    way.push({ t: tEnd + 0.25, x: sm[8][0] + 4, y: sm[8][1] - 6, d: false });
    way.push({ t: tEnd + 1.1, x: dx + s * 1.2, y: g.h + L.H * 0.3, d: false });
    S.demo = { t: -1.1, way, i: 0, lx: way[0].x, ly: way[0].y, abort: false, breathed: false, done: false, x: dx, y: dy };
  }

  function updateDemo(dt) {
    const D = S.demo;
    if (!D || D.done) return;
    D.t += dt;
    if (!D.breathed && D.t > -0.9) {
      D.breathed = true;
      startBreath(D.x, D.y, { r: 0.2, dur: 1.1, soft: true });
    }
    if (D.abort) {
      hand.a = Math.max(0, hand.a - dt * 4);
      if (hand.a <= 0) D.done = true;
      return;
    }
    if (D.t < 0) { hand.a = 0; return; }
    const w = D.way;
    while (D.i < w.length - 2 && D.t > w[D.i + 1].t) D.i++;
    const a = w[D.i], b = w[D.i + 1];
    const k = b.d ? clamp((D.t - a.t) / (b.t - a.t), 0, 1) : easeInOut((D.t - a.t) / (b.t - a.t));
    const x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k);
    if (b.d && D.t <= b.t + dt) addStroke(D.lx, D.ly, x, y, L.fingerR * 0.9, { clear: 1, oil: 0.95, wet: 1 });
    D.lx = x;
    D.ly = y;
    hand.x = x;
    hand.y = y;
    hand.press = b.d ? 1 : Math.max(0, hand.press - dt * 6);
    const tEnd = w[w.length - 1].t;
    hand.a = Math.min(clamp(D.t / 0.35, 0, 1), clamp((tEnd - D.t) / 0.4, 0, 1)) * 0.85;
    if (D.t > tEnd) { D.done = true; hand.a = 0; }
  }

  // しばらくさわらないと、手がそっと「とん」とやってみせる
  const hint = { on: false, t: 0, x: 0, y: 0, tapped: false };
  function startHint() {
    const g = L.glass;
    let best = null, bf = 9;
    for (let i = 0; i < 12; i++) {
      const x = rand(0.22, 0.78) * g.w, y = rand(0.2, 0.62) * g.h;
      const f = gridAt(x, y) + Math.random() * 0.1;
      if (f < bf) { bf = f; best = [x, y]; }
    }
    hint.on = true;
    hint.t = 0;
    hint.x = best[0];
    hint.y = best[1];
    hint.tapped = false;
    hint.sx = best[0] + L.m * 0.15;
    hint.sy = g.h + L.H * 0.25;
  }
  function updateHint(dt) {
    if (!hint.on) return;
    if (S.touched && S.t - S.lastInput < 0.1) {
      hand.a = Math.max(0, hand.a - dt * 4);
      if (hand.a <= 0) hint.on = false;
      return;
    }
    hint.t += dt;
    const t = hint.t;
    if (t < 0.8) {
      const k = easeInOut(t / 0.8);
      hand.x = lerp(hint.sx, hint.x, k);
      hand.y = lerp(hint.sy, hint.y, k);
      hand.press = 0;
      hand.a = clamp(t / 0.3, 0, 1) * 0.85;
    } else if (t < 1.25) {
      hand.x = hint.x;
      hand.y = hint.y;
      hand.press = Math.sin(clamp((t - 0.8) / 0.3, 0, 1) * Math.PI);
      if (!hint.tapped && t > 0.92) {
        hint.tapped = true;
        ripples.push({ x: hint.x, y: hint.y, t: 0 });
        startBreath(hint.x, hint.y, { r: 0.12, dur: 0.6, soft: true });
      }
    } else if (t < 2.1) {
      const k = easeInOut((t - 1.25) / 0.85);
      hand.x = lerp(hint.x, hint.sx, k);
      hand.y = lerp(hint.y, hint.sy, k);
      hand.a = (1 - k) * 0.85;
    } else {
      hint.on = false;
      hand.a = 0;
    }
  }

  /* ───────── 1フレーム ───────── */

  function update(dt) {
    const g = L.glass;
    updatePointers();
    const P = {
      evap: 0.01,
      oilDecay: 0.0009,
      wetDecay: 0.03,
      ambient: 0,
      wave: [0, 0, 0, 0],
      src: [mugInfo ? (mugInfo.x - g.x) / g.h : 0, 1.03, 0.16, 0.03],
      lamp: outside.lamp,
      dropScale,
      sweep: S.sweep,
      sweepAmt: 0,
    };
    if (S.climax || S.t < S.holdUntil) P.evap = 0;
    else if (S.climaxDone) P.evap = 0.02 * sstep((S.t - S.holdUntil) / 6);
    if (S.climaxDone && S.t - S.climaxAt > 45) {
      P.ambient = 0.05 * Math.max(0, Math.sin(TAU * (S.t - S.climaxAt - 45) / 80));
    }

    // お手本・ヒント
    if (!S.demo && S.t > 0.6) startDemo();
    updateDemo(dt);
    if (!hint.on && (!S.demo || S.demo.done) && !S.climax) {
      const idle = S.t - S.lastInput;
      if (!S.touched && S.t > S.nextHint && S.hints < 4) {
        S.hints++;
        S.nextHint = S.t + 7.5;
        startHint();
      } else if (S.touched && S.climaxDone && idle > 30 && S.t > S.nextHint) {
        S.nextHint = S.t + 30;
        startHint();
      }
    }
    updateHint(dt);

    // ずっと大きな変化がなければ、自然に下から曇ってくる
    if (!S.climax && !S.climaxDone && S.t > 44) startClimax(g.w / 2, g.h, 'rise');

    const brs = [];
    updateBreaths(dt, brs);
    updateClimax(dt, P);
    P.sweep = S.sweep;
    P.sweepAmt = S.sweepAmt;
    updateDrips(dt);

    // 曇りが濃いところからは、ときどき自然にしずくが流れる
    if (S.t > S.nextDrip) {
      S.nextDrip = S.t + (S.climaxDone && S.t - S.climaxAt < 60 ? rand(4, 7) : rand(7, 12));
      for (let i = 0; i < 8; i++) {
        const x = rand(0.06, 0.94) * g.w, y = rand(0.08, 0.6) * g.h;
        if (gridAt(x, y) > 0.7) { spawnDrip(x, y, rand(2.4, 4.2), rand(0.4, 2.2)); break; }
      }
    }

    gridUpdate(dt, P.evap, P.ambient, P.src);
    S.covT -= dt;
    if (S.covT <= 0) { S.covT = 0.4; S.cov = coverage(); }

    if (glOK) {
      Glass.step(dt, S.t, P, segQueue, brs);
      Glass.render(S.t, P);
    }
    segQueue = [];
    updateParticles(dt);
  }

  function updateParticles(dt) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.t += dt;
      if (p.stream) {
        const tt = p.t - p.delay;
        const k = easeOut(tt / p.travel);
        p.x = lerp(p.x0, p.tx, k);
        p.y = lerp(p.y0, p.ty, k);
      } else {
        const dr = Math.exp(-p.drag * dt);
        p.vx *= dr;
        p.vy *= dr;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      if (p.t > p.life + (p.delay || 0)) puffs.splice(i, 1);
    }
    // マグの湯気
    S.steamT -= dt;
    if (mugInfo && S.steamT <= 0) {
      S.steamT = 0.1;
      steam.push({ x: mugInfo.x + rand(-0.3, 0.3) * mugInfo.w, y: mugInfo.top + 4, vx: rand(-4, 4), vy: rand(-26, -16), s: rand(8, 14), t: 0, life: rand(2.6, 4), seed: rand(0, 10) });
    }
    for (let i = steam.length - 1; i >= 0; i--) {
      const p = steam[i];
      p.t += dt;
      p.x += (p.vx + Math.sin(p.t * 1.6 + p.seed) * 7) * dt;
      p.y += p.vy * dt;
      p.s += dt * 13;
      if (p.t > p.life) steam.splice(i, 1);
    }
    for (let i = sparkles.length - 1; i >= 0; i--) {
      sparkles[i].t += dt;
      if (sparkles[i].t > sparkles[i].life) sparkles.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].t += dt;
      if (ripples[i].t > 0.9) ripples.splice(i, 1);
    }
  }

  /* ───────── 前景の描画 ───────── */

  function makePuffSprite() {
    const c = Scene.mk(128, 128);
    const x = c.getContext('2d');
    const R = Scene.rng(5);
    for (let i = 0; i < 9; i++) {
      const cx = 64 + (R() - 0.5) * 40, cy = 64 + (R() - 0.5) * 40, r = 22 + R() * 30;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(255,252,248,0.35)');
      g.addColorStop(1, 'rgba(255,252,248,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx, cy, r, 0, TAU);
      x.fill();
    }
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,252,248,0.5)');
    g.addColorStop(1, 'rgba(255,252,248,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    return c;
  }

  function makeGlintSprite() {
    const c = Scene.mk(64, 64);
    const x = c.getContext('2d');
    let g = x.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,250,235,0.95)');
    g.addColorStop(0.15, 'rgba(255,240,210,0.45)');
    g.addColorStop(1, 'rgba(255,230,190,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = 'rgba(255,252,240,0.9)';
    for (const [w, h] of [[2.2, 30], [30, 2.2]]) {
      x.beginPath();
      x.ellipse(32, 32, w, h, 0, 0, TAU);
      x.fill();
    }
    return c;
  }

  function roundRect(c, x, y, w, h, r) {
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.arcTo(x + w, y, x + w, y + r, r);
    c.lineTo(x + w, y + h - r);
    c.arcTo(x + w, y + h, x + w - r, y + h, r);
    c.lineTo(x + r, y + h);
    c.arcTo(x, y + h, x, y + h - r, r);
    c.lineTo(x, y + r);
    c.arcTo(x, y, x + r, y, r);
    c.closePath();
  }

  // お手本の手（指さし）をスプライトにしておく
  let handSprite = null;
  function makeHandSprite(f, dpr) {
    const ox = 1.4 * f, oy = 0.9 * f;
    const w = 4.9 * f, h = 34 * f;
    const c = Scene.mk(w * dpr, h * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(ox, oy);
    x.scale(f, f);
    const skin = x.createLinearGradient(-0.8, 0, 2.6, 0);
    skin.addColorStop(0, '#ffeee4');
    skin.addColorStop(0.55, '#fadccb');
    skin.addColorStop(1, '#e9bca5');
    const shapes = [
      () => { // ひとさし指
        x.moveTo(-0.5, 3.1);
        x.lineTo(-0.47, 0.48);
        x.arc(0, 0.48, 0.47, Math.PI, 0);
        x.lineTo(0.52, 3.1);
        x.closePath();
      },
      () => { // 手の甲
        x.moveTo(-0.62, 2.7);
        x.bezierCurveTo(-0.95, 3.6, -0.9, 4.9, -0.45, 5.75);
        x.lineTo(2.1, 5.95);
        x.bezierCurveTo(2.65, 5.0, 2.75, 3.9, 2.5, 3.2);
        x.bezierCurveTo(2.2, 2.55, 1.2, 2.3, 0.4, 2.4);
        x.closePath();
      },
      () => x.ellipse(0.98, 2.72, 0.56, 0.5, -0.1, 0, TAU),
      () => x.ellipse(1.62, 2.93, 0.52, 0.48, -0.05, 0, TAU),
      () => x.ellipse(2.16, 3.28, 0.45, 0.46, 0, 0, TAU),
      () => x.ellipse(-0.58, 3.95, 0.4, 1.02, -0.32, 0, TAU),
      () => { // うで（画面の外までのびる）
        x.moveTo(-0.38, 5.2);
        x.lineTo(2.05, 5.4);
        x.quadraticCurveTo(2.35, 14, 2.9, 32.5);
        x.lineTo(-0.6, 32.5);
        x.quadraticCurveTo(-0.3, 14, -0.38, 5.2);
        x.closePath();
      },
    ];
    x.save();
    x.shadowColor = 'rgba(50,30,20,0.35)';
    x.shadowBlur = 0.5 * f * dpr;
    x.shadowOffsetY = 0.25 * f * dpr;
    x.fillStyle = skin;
    for (const sh of shapes) { x.beginPath(); sh(); x.fill(); }
    x.restore();
    x.fillStyle = skin;
    for (const sh of shapes) { x.beginPath(); sh(); x.fill(); }
    // つめ
    x.fillStyle = 'rgba(255,248,246,0.85)';
    x.beginPath();
    x.moveTo(-0.3, 0.95);
    x.lineTo(-0.3, 0.45);
    x.arc(0, 0.45, 0.3, Math.PI, 0);
    x.lineTo(0.3, 0.95);
    x.quadraticCurveTo(0, 1.08, -0.3, 0.95);
    x.fill();
    // しわ・指のさかい
    x.strokeStyle = 'rgba(175,115,95,0.4)';
    x.lineCap = 'round';
    x.lineWidth = 0.06;
    x.beginPath();
    x.moveTo(-0.2, 1.6); x.lineTo(0.22, 1.6);
    x.moveTo(-0.24, 2.35); x.lineTo(0.26, 2.33);
    x.moveTo(1.3, 2.55); x.quadraticCurveTo(1.25, 2.95, 1.32, 3.25);
    x.moveTo(1.9, 2.85); x.quadraticCurveTo(1.88, 3.2, 1.95, 3.5);
    x.moveTo(-0.3, 3.3); x.quadraticCurveTo(-0.15, 4.0, -0.35, 4.7);
    x.stroke();
    // うではだんだん消える（からだの方へ）
    x.globalCompositeOperation = 'destination-out';
    const fade = x.createLinearGradient(0, 8, 0, 22);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,1)');
    x.fillStyle = fade;
    x.fillRect(-1.5, 8, 6, 26);
    x.globalCompositeOperation = 'source-over';
    return { canvas: c, ox, oy, w, h, f };
  }

  function drawHand(c, x, y, f, alpha, press) {
    if (alpha <= 0.01) return;
    if (!handSprite || handSprite.f !== f || handSprite.dpr !== L.dpr) {
      handSprite = makeHandSprite(f, L.dpr);
      handSprite.dpr = L.dpr;
    }
    const hs = handSprite;
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    c.rotate(-0.24);
    const sc = 1 - press * 0.06;
    c.scale(sc, sc);
    c.drawImage(hs.canvas, -hs.ox, -hs.oy + press * 2, hs.w, hs.h);
    c.restore();
  }

  function drawCurtain(img, x0, side) {
    const dpr = L.dpr;
    const cw = img.width / dpr, ch = img.height / dpr;
    const band = 24;
    for (let y = 0; y < ch; y += band) {
      const f = y / ch;
      const dx = Math.sin(S.t * 0.55 + y * 0.004 + (side > 0 ? 1.3 : 0)) * 3.4 * Math.pow(f, 1.4) + Math.sin(S.t * 1.27 + y * 0.011) * 0.7 * f;
      const bh = Math.min(band, ch - y);
      ctxOv.drawImage(img, 0, Math.floor(y * dpr), img.width, Math.ceil(bh * dpr) + 1, x0 + dx, L.rodY + y, cw, bh + 0.6);
    }
  }

  function render() {
    const { W, H, dpr, glass: g } = L;
    const c = ctxOv;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);

    // しずく
    for (const d of drips) {
      const sx = g.x + d.x, sy = g.y + d.y;
      const r = d.r;
      const el = 1 + clamp(d.vy / 70, 0, 0.45);
      c.save();
      c.translate(sx, sy);
      c.scale(1, el);
      const gr = c.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.12)');
      gr.addColorStop(0.6, 'rgba(40,50,80,0.05)');
      gr.addColorStop(1, 'rgba(20,25,45,0.42)');
      c.fillStyle = gr;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath();
      c.arc(-r * 0.35, -r * 0.4, r * 0.26, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(255,236,210,0.35)';
      c.lineWidth = Math.max(0.8, r * 0.18);
      c.beginPath();
      c.arc(0, 0, r * 0.62, 0.35, Math.PI - 0.35);
      c.stroke();
      c.restore();
    }

    // マグの湯気
    for (const p of steam) {
      const k = p.t / p.life;
      c.globalAlpha = 0.11 * Math.sin(Math.PI * Math.min(1, k * 1.3)) * (1 - k);
      c.drawImage(puffSprite, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    }

    // 息のもや
    for (const p of puffs) {
      let a, s;
      if (p.stream) {
        const tt = p.t - p.delay;
        if (tt < 0) continue;
        const k = tt / p.life;
        a = p.a * Math.sin(Math.PI * clamp(k, 0, 1));
        s = lerp(p.s0, p.s1, easeOut(tt / p.travel));
      } else {
        const k = p.t / p.life;
        a = p.a * Math.pow(Math.sin(Math.PI * clamp(k, 0, 1)), 0.8);
        s = lerp(p.s0, p.s1, easeOut(k));
      }
      if (a <= 0.003) continue;
      c.globalAlpha = a;
      c.save();
      c.translate(g.x + p.x, g.y + p.y);
      c.rotate(p.rot + p.t * 0.3);
      c.drawImage(puffSprite, -s, -s, s * 2, s * 2);
      c.restore();
    }
    c.globalAlpha = 1;

    // きらめき
    c.globalCompositeOperation = 'lighter';
    for (const sp of sparkles) {
      const k = sp.t / sp.life;
      const a = Math.sin(Math.PI * k);
      const s = sp.s * (0.6 + 0.6 * a);
      c.globalAlpha = a * 0.9;
      c.save();
      c.translate(g.x + sp.x, g.y + sp.y);
      c.rotate(sp.rot);
      c.drawImage(glintSprite, -s / 2, -s / 2, s, s);
      c.restore();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';

    // ヒントの波紋
    for (const r of ripples) {
      const k = r.t / 0.9;
      c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k)})`;
      c.lineWidth = 3 * (1 - k) + 1;
      c.beginPath();
      c.arc(g.x + r.x, g.y + r.y, 10 + k * L.m * 0.09, 0, TAU);
      c.stroke();
    }

    // カーテン
    drawCurtain(curtainL, -6, -1);
    drawCurtain(curtainR, W - L.curtainW - 2, 1);
    c.drawImage(rod.canvas, 0, L.rodY - rod.h * 0.35, W, rod.h);

    // お手本の手
    drawHand(c, g.x + hand.x, g.y + hand.y, L.fingerR * 1.25, hand.a, hand.press);
  }

  /* ───────── ループと起動 ───────── */

  // 確認用：?speed=3 で時間を早送り
  const SPEED = Math.min(8, Math.max(0.25, parseFloat(new URLSearchParams(location.search).get('speed')) || 1));
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0.001;
    if (dt > 0.05) dt = 0.05;
    dt *= SPEED;
    S.t += dt;
    update(dt);
    render();
  }

  build();
  requestAnimationFrame((t) => { last = t; frame(t); });

  window.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) {
    window.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? SFX.suspend() : SFX.resume()));
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(build, 220);
  });

  // 確認用
  window.__b10 = { S, get L() { return L; }, startBreath, startClimax, coverage: () => S.cov, drips, breaths };
})();
