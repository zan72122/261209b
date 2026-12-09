// ゲーム本体：状態・カメラ・入力・描画ループ
'use strict';
(function () {
  const W = G.W, C = G.cam, A = G.audio;
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  let DPR = 1, SW = 800, SH = 600, minDim = 600;
  let rideZoom = 200, wideZoom = 90;

  G.tex.init(ctx);
  W.initClouds();
  W.initTown();
  W.initLaundry();

  // ---------- 家族 ----------
  const IN_CAR = {
    papa: { x: -0.36, z: 0.76 },
    granny: { x: 0.44, z: 0.86 },
    dog: { x: 0.04, z: 0.3 },
  };
  const ON_ROOF = {
    papa: { x: 1.95, z: 0.62 },
    granny: { x: 3.35, z: 1.02 },
    dog: { x: 1.4, z: 0.36 },
  };
  const papa = new G.Person('papa', { x: IN_CAR.papa.x, z: IN_CAR.papa.z, seed: 1.3 });
  const granny = new G.Person('granny', { x: IN_CAR.granny.x, z: IN_CAR.granny.z, seed: 4.1, sit: 1 });
  const dog = new G.Person('dog', { x: IN_CAR.dog.x, z: IN_CAR.dog.z, seed: 2.7 });
  const family = [papa, granny, dog];

  // ---------- 状態 ----------
  const S = {
    phase: 'ride', pt: 0, t: 0,
    car: { y: 0, v: 0, bob: 0, bobV: 0 },
    door: 0, doorLight: 0, camBlend: 0, facade: 0,
    day: 0.04, dayRun: false,
    idle: 0, eventT: 0, firstTouch: false, hintA: 0,
    lastLevel: 0, windowFlash: 0, sheave: 0,
    pending: [],
    buttonPos: null, buttonPulse: 0,
    music: 0.0, wind: 0, swish: 0,
    arrivals: 0, rideT: 0, flash: 0, emerged: false,
    chirpT: 3,
  };
  G.state = S;

  function later(sec, fn) { S.pending.push({ t: sec, fn }); }

  // ---------- 画面サイズ ----------
  let vignette = null;
  function resize() {
    DPR = G.DPR = Math.min(window.devicePixelRatio || 1, 2);
    SW = window.innerWidth; SH = window.innerHeight;
    cv.width = Math.round(SW * DPR); cv.height = Math.round(SH * DPR);
    minDim = Math.min(SW, SH);
    C.W = SW; C.H = SH;
    const zH = SH * 0.66 / 2.5, zW = SW * 0.64 / 1.64;
    const fill = SW * 0.5 * (C.F + W.D) / C.F / W.HW;
    rideZoom = Math.min(Math.max(Math.min(zH, zW), fill), SH * 0.85 / 2.5);
    wideZoom = Math.min(SH * 0.36 / 2.85, (SW / 2) / 3.0);
    // ビネット
    vignette = document.createElement('canvas');
    vignette.width = 256; vignette.height = 256;
    const vx = vignette.getContext('2d');
    const g = vx.createRadialGradient(128, 128, 60, 128, 128, 182);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(10,6,2,0.42)');
    vx.fillStyle = g; vx.fillRect(0, 0, 256, 256);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- 羽根と手のスプライト ----------
  const feather = (function () {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 90;
    const x = c.getContext('2d');
    const spine = u => ({ x: 12 + u * 214, y: 50 - Math.sin(u * Math.PI * 0.85) * 16 + u * 6 });
    const width = u => Math.sin(Math.min(1, Math.max(0, (u - 0.06) / 0.94)) * Math.PI * 0.92 + 0.1) * 17 * (1 - u * 0.25);
    // 影
    x.save();
    x.translate(4, 7);
    x.fillStyle = 'rgba(40,30,20,0.16)';
    x.beginPath();
    for (let i = 0; i <= 40; i++) { const u = i / 40, p = spine(u); i ? x.lineTo(p.x, p.y - width(u)) : x.moveTo(p.x, p.y - width(u)); }
    for (let i = 40; i >= 0; i--) { const u = i / 40, p = spine(u); x.lineTo(p.x, p.y + width(u) * 0.85); }
    x.fill();
    x.restore();
    // 羽根の面
    const g = x.createLinearGradient(0, 20, 0, 80);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#f4f4f6'); g.addColorStop(1, '#dcdfe6');
    x.fillStyle = g;
    x.beginPath();
    for (let i = 0; i <= 40; i++) { const u = i / 40, p = spine(u); i ? x.lineTo(p.x, p.y - width(u)) : x.moveTo(p.x, p.y - width(u)); }
    for (let i = 40; i >= 0; i--) { const u = i / 40, p = spine(u); x.lineTo(p.x, p.y + width(u) * 0.85); }
    x.fill();
    // 羽枝（細い筋）と切れ目
    const r = G.rng(3);
    x.lineWidth = 0.8;
    for (let i = 0; i < 90; i++) {
      const u = 0.1 + i / 90 * 0.88;
      const p = spine(u);
      for (const s of [-1, 1]) {
        const w = width(u) * (s > 0 ? 0.85 : 1);
        x.strokeStyle = r() < 0.5 ? 'rgba(200,204,214,0.55)' : 'rgba(255,255,255,0.8)';
        x.beginPath(); x.moveTo(p.x, p.y);
        x.quadraticCurveTo(p.x + w * 0.35, p.y + s * w * 0.6, p.x + w * 0.75, p.y + s * w);
        x.stroke();
      }
    }
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 4; i++) {
      const u = 0.3 + r() * 0.55, p = spine(u), s = r() < 0.5 ? -1 : 1, w = width(u);
      x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(p.x + 3, p.y + s * w * 0.3); x.lineTo(p.x + w * 0.9, p.y + s * w * 1.1); x.stroke();
    }
    x.globalCompositeOperation = 'source-over';
    // ふわふわの根元
    for (let i = 0; i < 40; i++) {
      const p = spine(0.03 + r() * 0.1);
      x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 0.8;
      x.beginPath(); x.moveTo(p.x, p.y); x.quadraticCurveTo(p.x + 4, p.y + (r() - 0.5) * 16, p.x + r() * 10 - 2, p.y + (r() - 0.5) * 34); x.stroke();
    }
    // 羽軸
    x.strokeStyle = '#c9c2b2'; x.lineWidth = 2.2; x.lineCap = 'round';
    x.beginPath();
    for (let i = 0; i <= 30; i++) { const u = i / 30, p = spine(u); if (i === 0) x.moveTo(p.x - 10, p.y + 2); x.lineTo(p.x, p.y); }
    x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 0.8;
    x.beginPath();
    for (let i = 0; i <= 30; i++) { const u = i / 30, p = spine(u); i ? x.lineTo(p.x, p.y - 0.6) : x.moveTo(p.x, p.y - 0.6); }
    x.stroke();
    return c;
  })();

  const hand = (function () {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 200;
    const x = c.getContext('2d');
    x.translate(80, 20);
    const path = () => {
      x.beginPath();
      // 人さし指が上を指す子どもの手
      x.moveTo(-6, 0);
      x.quadraticCurveTo(0, -12, 7, 0);
      x.lineTo(9, 58);
      x.quadraticCurveTo(14, 48, 22, 54);
      x.quadraticCurveTo(29, 60, 26, 72);
      x.quadraticCurveTo(36, 66, 40, 76);
      x.quadraticCurveTo(44, 86, 38, 96);
      x.quadraticCurveTo(40, 126, 24, 140);
      x.lineTo(-22, 140);
      x.quadraticCurveTo(-38, 118, -34, 92);
      x.quadraticCurveTo(-46, 80, -40, 66);
      x.quadraticCurveTo(-30, 58, -22, 70);
      x.lineTo(-10, 66);
      x.lineTo(-8, 4);
      x.closePath();
    };
    path();
    x.fillStyle = 'rgba(255,240,226,0.95)';
    x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = 10; x.shadowOffsetY = 4;
    x.fill();
    x.shadowColor = 'transparent';
    x.strokeStyle = 'rgba(160,110,90,0.75)'; x.lineWidth = 2.5; x.stroke();
    x.strokeStyle = 'rgba(160,110,90,0.4)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(-3, 6); x.quadraticCurveTo(0, 3, 3, 6); x.stroke();
    x.beginPath(); x.moveTo(12, 70); x.lineTo(14, 84); x.moveTo(28, 82); x.lineTo(28, 94); x.stroke();
    return c;
  })();

  // ---------- 入力 ----------
  const pointers = new Map();
  function nearest(x, y, radius) {
    let best = null, bd = 1e9;
    for (const p of family) {
      const h = p.hit;
      const dx = (x - h.x) / h.rx, dy = (y - h.y) / h.ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      const nd = d < 1 ? d * 0.5 - (p.kind === 'dog' ? 0.3 : 0) : d;
      if (nd < bd) { bd = nd; best = p; }
    }
    if (bd <= 1) return best;
    // 遠くても一番近い家族へ
    if (radius) {
      let b2 = null, d2 = 1e9;
      for (const p of family) {
        const d = Math.hypot(x - p.hit.x, y - p.hit.y);
        if (d < d2) { d2 = d; b2 = p; }
      }
      if (d2 < radius) return b2;
    }
    return null;
  }

  function onDown(e) {
    e.preventDefault();
    A.unlock();
    const x = e.clientX, y = e.clientY;
    const pt = { x, y, px: x, py: y, vx: 0, vy: 0, ang: -0.6, wig: 0, t: 0, target: null, moved: 0 };
    pointers.set(e.pointerId, pt);
    S.idle = 0; S.firstTouch = true;
    // 屋上のボタン
    if (S.phase === 'roof' && S.buttonPos && Math.hypot(x - S.buttonPos.x, y - S.buttonPos.y) < Math.max(46, S.buttonPos.r * 2.6)) {
      board(); pt.target = null; pt.button = true; return;
    }
    const radius = S.phase === 'roof' ? minDim * 0.16 : minDim * 0.9;
    const tgt = nearest(x, y, radius);
    pt.target = tgt;
    if (tgt) {
      tgt.tickle(0.45, x, y);
    } else if (S.phase === 'roof') {
      roofTap(x, y);
    }
  }
  function onMove(e) {
    const pt = pointers.get(e.pointerId);
    if (!pt) return;
    e.preventDefault();
    const x = e.clientX, y = e.clientY;
    const dx = x - pt.x, dy = y - pt.y;
    pt.px = pt.x; pt.py = pt.y; pt.x = x; pt.y = y;
    const d = Math.hypot(dx, dy);
    pt.moved += d;
    S.idle = 0;
    if (pt.button) return;
    const radius = S.phase === 'roof' ? minDim * 0.16 : minDim * 0.9;
    const tgt = nearest(x, y, radius) || pt.target;
    if (tgt && d > 0.5) {
      pt.target = tgt;
      tgt.tickle(Math.min(0.2, d / minDim * 2.4), x, y);
      S.swish = Math.min(1, S.swish + d / minDim * 6);
    } else if (S.phase === 'roof' && d > 2) {
      S.swish = Math.min(1, S.swish + d / minDim * 3);
    }
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (e.type === 'pointerup') A.unlock();
  }
  cv.addEventListener('pointerdown', onDown, { passive: false });
  cv.addEventListener('pointermove', onMove, { passive: false });
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('pointerleave', onUp);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  document.addEventListener('touchend', () => A.unlock(), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!A.ctx) return;
    if (document.hidden) A.ctx.suspend(); else A.ctx.resume();
  });

  // 屋上でのタップ（空・洗濯物）
  function roofTap(x, y) {
    const hy = C.vy;
    // 洗濯物のあたり
    const a = G.P(-6.3, W.ROOF + 1.8, 2.0), b = G.P(-1.7, W.ROOF + 0.6, 2.0);
    if (x > a.x - 20 && x < b.x + 20 && y > a.y - 20 && y < b.y + 30) {
      W.gust(1);
      A.pop(520);
      return;
    }
    if (y < hy) {
      // 空：鳥が飛ぶ
      const az = Math.atan((x - C.vx) / (C.F * C.zoom));
      const el = Math.atan((C.vy - y) / (C.F * C.zoom));
      W.addBirds(3 + (Math.random() * 3 | 0), az < 0 ? -1.3 : 1.3, Math.max(0.08, el));
      A.chirp(az < 0 ? -0.5 : 0.5);
      later(0.25, () => A.chirp(0));
      return;
    }
    A.pop(600);
  }

  // ---------- 笑い → エレベーター ----------
  function onSyl(p, inten, idx, bout) {
    const pan = G.clamp((p.hit.x / SW - 0.5) * 1.2, -0.8, 0.8);
    A.laugh(p.kind, inten, idx, bout, pan);
    if (idx < 0) return;
    const w = p.kind === 'papa' ? 1.0 : p.kind === 'granny' ? 0.9 : 0.75;
    if (S.phase === 'ride') {
      // 長く遊んでいるほど少しずつ上がりやすく（60 秒以内に屋上へ）
      const assist = 1 + G.clamp((S.rideT - 18) / 24, 0, 1) * 0.9;
      S.car.v += (0.023 + 0.026 * Math.min(1.2, inten)) * w * assist;
      S.car.bobV += 0.9 * inten * w;
    } else {
      S.car.bobV += 0.25 * inten * w;
    }
    if (p.kind === 'dog' && inten > 1.0 && idx === 0 && p.hop === 0 && Math.random() < 0.5) p.hopV = 75;
  }

  // ---------- 進行 ----------
  function startArrive() {
    S.phase = 'arrive'; S.pt = 0;
  }
  function startOpen() {
    S.phase = 'open'; S.pt = 0;
    S.arrivals++;
    A.chime();
    for (const p of family) p.tickle(0.35);
    later(0.7, () => A.door(true));
  }
  function startReveal() {
    S.phase = 'reveal'; S.pt = 0;
    S.dayRun = true;
    A.setRoofMusic(true);
    A.fanfare();
    W.addBirds(5, -1.25, 0.22);
    later(1.2, () => A.chirp(-0.4));
    later(2.0, () => A.chirp(0.3));
    // 家族が外へ
    dog.moveTo(ON_ROOF.dog.x, ON_ROOF.dog.z, 1.7, 0.1);
    papa.moveTo(ON_ROOF.papa.x, ON_ROOF.papa.z, 2.3, 0.5);
    granny.moveTo(ON_ROOF.granny.x, ON_ROOF.granny.z, 3.4, 0.9, { sit0: 1, sit1: 1 });
    later(2.6, () => { for (const p of family) p.tickle(0.5); });
  }
  function board() {
    if (S.phase !== 'roof') return;
    S.phase = 'board'; S.pt = 0;
    A.pop(880);
    dog.moveTo(IN_CAR.dog.x, IN_CAR.dog.z, 1.6, 0.2);
    papa.moveTo(IN_CAR.papa.x, IN_CAR.papa.z, 2.2, 0.0);
    granny.moveTo(IN_CAR.granny.x, IN_CAR.granny.z, 3.0, 0.4, { sit0: 1, sit1: 1 });
  }

  // ---------- 待機中の小さなできごと ----------
  function idleEvent() {
    const r = Math.random();
    if (r < 0.4) {
      dog.sneeze = 0.7; A.sneeze();
      later(0.35, () => { dog.pulse = 1; dog.hopV = 40; });
      later(0.6, () => { papa.tickle(0.42); granny.tickle(0.38); dog.tickle(0.3); });
    } else if (r < 0.75) {
      A.hiccup(); papa.surprise = 1; papa.pulse = 0.6;
      dog.idleKind = 1; dog.idle = 0;
      later(0.5, () => { granny.tickle(0.42); dog.tickle(0.3); });
      later(0.9, () => { papa.tickle(0.38); });
    } else {
      dog.hopV = 70; A.bark();
      later(0.4, () => { papa.tickle(0.36); granny.tickle(0.4); });
    }
  }

  // ---------- 更新 ----------
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    step(dt);
    render();
    requestAnimationFrame(frame);
  }

  function step(dt) {
    S.t += dt; S.pt += dt;
    G.now = S.t; G.dt = dt;
    const t = S.t;
    for (let i = S.pending.length - 1; i >= 0; i--) {
      const p = S.pending[i];
      p.t -= dt;
      if (p.t <= 0) { S.pending.splice(i, 1); p.fn(); }
    }
    S.idle += dt;

    // 家族
    for (const p of family) {
      p.update(dt, t, family, onSyl);
      p.idle += dt;
      if (p.idle > 3.5 && Math.random() < dt * 0.4) { p.idleKind = (Math.random() * 3) | 0; p.idle = 0; }
      if (p.idle > 1.6) p.idleKind = 0;
    }

    const car = S.car;
    if (S.phase === 'ride') {
      if (S.firstTouch) S.rideT += dt;
      car.v *= Math.exp(-dt * 1.55);
      car.v = Math.min(car.v, 0.95);
      car.y += car.v * dt;
      if (car.y < 0) { car.y = 0; car.v = Math.max(0, car.v); }
      if (car.y > W.ROOF - 1.05 && !S.emerged) { S.emerged = true; S.flash = 1; A.whoosh(); }
      if (car.y > W.ROOF - 0.6) startArrive();
      // 待機中のできごと
      if (S.idle > 6.5 && S.eventT <= 0) { idleEvent(); S.eventT = 7.5; }
      S.eventT -= dt;
      if (S.idle < 1) S.eventT = Math.max(S.eventT, 2);
    } else if (S.phase === 'arrive') {
      // 屋上の高さへ静かに寄せる
      const target = W.ROOF;
      const k = 2.2;
      const a = k * k * (target - car.y) - 2 * k * car.v;
      car.v += a * dt; car.y += car.v * dt;
      if (Math.abs(target - car.y) < 0.004 && Math.abs(car.v) < 0.03) { car.y = target; car.v = 0; car.bobV -= 0.8; startOpen(); }
    } else if (S.phase === 'open') {
      S.door = G.ease((S.pt - 0.7) / 1.0);
      if (S.pt > 1.4) startReveal();
    } else if (S.phase === 'reveal') {
      S.camBlend = G.ease(S.pt / 4.2);
      if (S.pt > 4.4) { S.phase = 'roof'; S.pt = 0; }
    } else if (S.phase === 'roof') {
      S.camBlend = 1;
    } else if (S.phase === 'board') {
      if (S.pt > 2.0) S.camBlend = 1 - G.ease((S.pt - 2.0) / 2.6);
      if (S.pt > 3.5 && S.door > 0 && !S.closing) { S.closing = true; A.door(false); }
      if (S.closing) S.door = Math.max(0, S.door - dt / 0.9);
      if (S.pt > 4.8) {
        S.phase = 'descend'; S.pt = 0; S.closing = false; S.door = 0;
        A.setRoofMusic(false);
      }
    } else if (S.phase === 'descend') {
      const u = G.clamp(S.pt / 8, 0, 1);
      const ny = W.ROOF * (1 - G.ease(u));
      car.v = (ny - car.y) / Math.max(dt, 1e-3);
      car.y = ny;
      if (u >= 1) { car.y = 0; car.v = 0; S.phase = 'ride'; S.pt = 0; S.idle = 0; S.eventT = 4; S.rideT = 0; S.emerged = false; }
    }

    // 人をかごと一緒に動かす
    const inCar = S.phase === 'ride' || S.phase === 'arrive' || S.phase === 'open' || S.phase === 'descend';
    for (const p of family) {
      if (inCar || (S.phase === 'board' && !p.move)) p.y = car.y;
      else p.y = W.ROOF;
    }

    // かごの揺れ（ばね）
    {
      const k = 16, z = 0.22;
      const a = -k * k * car.bob - 2 * z * k * car.bobV;
      car.bobV += a * dt; car.bob += car.bobV * dt;
    }
    S.sheave += car.v * dt / 0.22;

    // 階を通過
    const lv = car.y / W.FH;
    const fl = Math.floor(lv + 0.02);
    if (fl !== Math.floor(S.lastLevel + 0.02) && S.phase !== 'open') { if (fl > 0 && fl < 3) { A.tick(); S.windowFlash = 1; } }
    S.lastLevel = lv;
    S.windowFlash = Math.max(0, S.windowFlash - dt * 1.5);
    S.flash = Math.max(0, S.flash - dt * 0.9);

    // ねこ
    const cat = G.cat;
    const near3 = Math.abs(car.y - W.FH * 2) < 1.6;
    const laughing = family.reduce((s, p) => s + p.E, 0);
    if (near3 && laughing > 0.7 && cat.awake < 0.05 && cat.wakeT <= 0) { cat.wakeT = 4; later(0.4, () => A.meow()); }
    if (cat.wakeT > 0) { cat.wakeT -= dt; cat.awake = Math.min(1, cat.awake + dt * 2); }
    else cat.awake = Math.max(0, cat.awake - dt * 0.6);
    cat.look = Math.sin(t * 0.7);

    // 昼夜
    if (S.dayRun) S.day += dt / 210;
    W.setDay(S.day);
    W.stepLaundry(dt, t);
    S.facade = G.smooth((S.camBlend - 0.35) / 0.55);

    // 鳥の声（昼のあいだ時々）
    if (S.camBlend > 0.5) {
      S.chirpT -= dt;
      if (S.chirpT <= 0) { S.chirpT = G.rand(3, 8); if (W.sky.amb > 0.55) A.chirp(G.rand(-0.7, 0.7)); }
      if (Math.random() < dt * 0.04 && W.sky.amb > 0.5) W.addBirds(2 + (Math.random() * 3 | 0), Math.random() < 0.5 ? -1.3 : 1.3, G.rand(0.12, 0.35));
    }

    // 扉の光
    S.doorLight = G.clamp(1 - Math.abs(car.y - W.ROOF) / 2.5, 0, 1) * (0.5 + 0.5 * W.sky.amb);

    // ヒントの手
    const wantHint = (S.phase === 'ride' && S.idle > (S.firstTouch ? 4.5 : 1.2) && car.v < 0.05) || (S.phase === 'roof' && S.idle > 14);
    S.hintA += ((wantHint ? 1 : 0) - S.hintA) * Math.min(1, dt * 3);

    // 屋上のボタン
    S.buttonPulse += dt;

    // 音
    const sw = S.swish; S.swish *= Math.exp(-dt * 8);
    S.music = S.phase === 'reveal' || S.phase === 'roof' ? 0.75 : 0.55;
    S.wind = G.clamp((car.y - 6.5) / 2, 0, 1) * (0.3 + 0.7 * S.camBlend) + S.door * 0.3;
    A.frame(S.phase === 'ride' || S.phase === 'descend' || S.phase === 'arrive' ? car.v : 0, S.wind, sw, S.firstTouch ? S.music : 0);
    A.musicTick();

    // 羽根
    for (const pt of pointers.values()) {
      pt.t += dt;
      const vx = (pt.x - pt.px) / Math.max(dt, 1e-3), vy = (pt.y - pt.py) / Math.max(dt, 1e-3);
      pt.vx += (vx - pt.vx) * Math.min(1, dt * 12);
      pt.vy += (vy - pt.vy) * Math.min(1, dt * 12);
      pt.px = pt.x; pt.py = pt.y;
      pt.wig += dt * (8 + Math.min(30, Math.hypot(pt.vx, pt.vy) / 30));
    }
  }

  // ---------- カメラ ----------
  let camY = W.EYE, camYV = 0;
  function updateCamera(dt) {
    const car = S.car;
    const eye = car.y + W.EYE + car.bob * 0.012;
    const lead = G.clamp(car.v * 0.4, -0.6, 0.3);
    [camY, camYV] = G.spring(camY, camYV, eye + lead, S.phase === 'descend' ? 7 : 4.5, dt);
    const b = S.camBlend;
    const e = b;
    C.zoom = G.lerp(rideZoom, wideZoom, e);
    const wideX = SW > SH ? 0.7 : 1.15;
    C.x = G.lerp(0, wideX, e) + Math.sin(S.t * 0.31) * 0.01 * (1 - e);
    C.y = G.lerp(camY, W.ROOF + 2.85, e) + Math.sin(S.t * 0.43) * 0.008 * (1 - e);
    C.vx = SW / 2;
    C.vy = SH * G.lerp(0.52, 0.49, e);
  }

  // ---------- 描画 ----------
  function render() {
    const dt = G.dt || 0.016;
    updateCamera(dt);
    const t = S.t;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#1b1712';
    ctx.fillRect(0, 0, SW, SH);

    // 空と街（見えるときだけ）
    const topY = C.y + C.vy / C.zoom;
    const sideL = G.sx(-W.HW, W.D), sideR = G.sx(W.HW, W.D);
    if (topY > W.ROOF - 0.3 || sideL > 0 || sideR < SW) {
      W.drawSky(ctx, t, dt);
      W.drawTown(ctx, t, dt);
    }
    // 家
    W.drawHouse(ctx, t, G.drawCat);
    // 屋上
    if (topY > W.ROOF - 0.5) {
      // 屋上のものは屋上の床のふちより上にしか見えない
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, SW, G.sy(W.ROOF, 0)); ctx.clip();
      W.drawRoof(ctx, t, null);
      ctx.restore();
    }
    // 昇降路とかご
    const carY = S.car.y + S.car.bob * 0.012;
    W.drawShaft(ctx, t, carY, S.doorLight, S.sheave);
    W.drawCar(ctx, carY, { door: S.door, level: S.car.y / W.FH, window: S.windowFlash, seat: true }, t);
    // 家族（奥から）
    const order = family.slice().sort((a, b) => b.z - a.z);
    const outside = G.smooth(S.camBlend * 1.5);
    const lampOn = G.clamp((W.sky.lamp - 0.3) / 0.5, 0, 1);
    const outBright = G.lerp(1, Math.min(1, 0.5 + 0.5 * W.sky.amb + 0.22 * lampOn), outside);
    for (const p of order) {
      if (S.phase === 'ride' || S.phase === 'arrive' || S.phase === 'open' || S.phase === 'descend') p.y = carY;
      p.draw(ctx, t, outBright);
    }
    W.drawCarFront(ctx, carY);
    W.drawCuts(ctx, W.TOWER);
    if (topY > W.ROOF - 0.5) {
      W.drawRoofFront(ctx);
      W.drawTower(ctx, t);
    }
    // 遠景では家の正面の壁が戻る
    W.drawFacade(ctx, S.facade, t);
    // 屋上の呼びボタン
    drawCallButton(t);
    // ビネット
    ctx.globalAlpha = 0.85 - S.camBlend * 0.35;
    ctx.drawImage(vignette, 0, 0, SW, SH);
    ctx.globalAlpha = 1;
    // 夜は全体を少し青く
    if (W.sky.amb < 0.9) {
      ctx.fillStyle = `rgba(16,24,60,${(1 - W.sky.amb) * 0.18})`;
      ctx.fillRect(0, 0, SW, SH);
    }
    // 屋上に抜けた瞬間のまぶしさ
    if (S.flash > 0.01) {
      ctx.globalCompositeOperation = 'screen';
      const a = Math.pow(Math.min(1, S.flash), 1.6) * 0.42 * W.sky.amb;
      const g = ctx.createRadialGradient(SW * 0.5, 0, 0, SW * 0.5, 0, Math.max(SW, SH));
      g.addColorStop(0, `rgba(255,248,228,${a})`); g.addColorStop(1, `rgba(255,236,200,${a * 0.35})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, SW, SH);
      ctx.globalCompositeOperation = 'source-over';
    }
    drawHint(t);
    drawFeathers(t);
  }

  function drawCallButton(t) {
    S.buttonPos = null;
    if (S.phase !== 'roof') return;
    const p = G.P((W.shaftIn + W.shaftOut) / 2, W.ROOF + 1.05, 0);
    const r = Math.max(8, p.s * 0.055);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    ctx.fillStyle = '#c8cacc';
    G.rrect(ctx, p.x - r * 1.35, p.y - r * 2.0, r * 2.7, r * 4.0, r * 0.6); ctx.fill();
    ctx.strokeStyle = 'rgba(60,60,60,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    G.glow(ctx, p.x, p.y, r * (3 + pulse * 1.5), [255, 190, 90], 0.45 + pulse * 0.3);
    const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, 1, p.x, p.y, r);
    g.addColorStop(0, '#fff2c8'); g.addColorStop(1, '#f0a030');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    S.buttonPos = { x: p.x, y: p.y, r };
  }

  function drawHint(t) {
    if (S.hintA < 0.02) return;
    let tx, ty, wig;
    if (S.phase === 'roof') {
      const h = papa.hit; tx = h.x; ty = h.y; wig = 1;
    } else {
      const h = papa.hit; tx = h.x - h.rx * 0.12; ty = h.y - h.ry * 0.12; wig = 1;
    }
    const cyc = (t % 2.4) / 2.4;
    const press = cyc < 0.15 ? cyc / 0.15 : 1;
    const dx = Math.sin(t * 9) * minDim * 0.035 * wig * (cyc > 0.15 ? 1 : 0);
    const s = minDim / 900 * 1.1;
    ctx.save();
    ctx.globalAlpha = S.hintA * 0.92;
    ctx.translate(tx + dx - (1 - press) * 24, ty + (1 - press) * 24);
    ctx.rotate(0.75);
    ctx.scale(s, s);
    ctx.drawImage(hand, -80, -20);
    ctx.restore();
    // 触れている点
    if (press >= 1) {
      ctx.globalAlpha = S.hintA * 0.5;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      const rr = (t * 2 % 1) * minDim * 0.05;
      ctx.beginPath(); ctx.arc(tx + dx, ty, rr + 6, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawFeathers(t) {
    for (const pt of pointers.values()) {
      if (pt.button) continue;
      const sp = Math.hypot(pt.vx, pt.vy);
      const ang = -0.55 + G.clamp(pt.vx / 1500, -0.5, 0.5) + Math.sin(pt.wig) * (0.08 + Math.min(0.2, sp / 4000));
      const s = minDim / 700;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang + Math.PI);
      ctx.scale(s, s);
      // 先端（右端）が指の位置
      ctx.drawImage(feather, -228, -56);
      ctx.restore();
    }
  }

  // ---------- デバッグ用（文字は出さない） ----------
  window.B15 = {
    S, family,
    tickleAll(e) { for (const p of family) p.tickle(e); },
    setCarY(y) { S.car.y = y; camY = y + W.EYE; },
    toRoof() { S.car.y = W.ROOF - 0.61; S.car.v = 0.3; camY = S.car.y + W.EYE; },
    setDay(p) { S.day = p; },
    skip(sec) { for (let i = 0; i < sec * 30; i++) { step(1 / 30); updateCamera(1 / 30); } },
    firstTouch() { S.firstTouch = true; S.idle = 0; },
  };

  requestAnimationFrame(frame);
})();
