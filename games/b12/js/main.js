// 進行（風の段階と大風）、入力、毎フレームのループ
'use strict';

(() => {
  const bgC = document.getElementById('bg');
  const glC = document.getElementById('gl');
  const fgC = document.getElementById('fg');
  const bg = bgC.getContext('2d');
  const fg = fgC.getContext('2d');
  let T = null;

  // ---------------- 画面の大きさ ----------------
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    CAM.resize(w, h, dpr);
    for (const c of [bgC, fgC]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    Render.resize(w, h, dpr);
    Render.reset();
    Far.build();
    Laundry.build(T);
    Balcony.build();
    Fore.build();
    settle(1.6);
  }
  function settle(sec) {
    const save = G.t;
    for (let t = 0; t < sec; t += 1 / 60) { Wind.update(G.t); Laundry.step(1 / 60, 2); }
    G.t = save;
  }

  // ---------------- 進行 ----------------
  const ST = {
    step: 0,            // 0..3 の段階
    gustE: 0,           // 段階が上がったときのひと吹き
    natural: 0, nextNatural: 7,
    climaxDone: false, cool: 0,
  };
  G.windNow = 0.06; G.cloudAway = 0; G.climaxBurst = 0; G.flash = 0;
  const EARLIEST = 18, AUTO = 40;

  function story(dt) {
    const t = G.t;
    if (G.climax < 0) {
      G.level = Math.min(1, G.level + dt / AUTO);
      const step = Math.min(3, Math.floor(G.level * 4));
      ST.cool -= dt;
      if (step > ST.step && ST.cool <= 0) {
        ST.step++; ST.gustE = 1; ST.cool = 3.5;
        addFront(1200 + step * 300, 900 + step * 500, 1.6);
        Sound.whoosh(0.35 + step * 0.15, 0, 1.4);
      }
      ST.gustE = Math.max(0, ST.gustE - dt * 0.45);
      // ときどき自然の風
      ST.nextNatural -= dt;
      if (ST.nextNatural < 0) { ST.natural = 1; ST.nextNatural = 5 + Math.random() * 5; }
      ST.natural = Math.max(0, ST.natural - dt * 0.5);
      const base = 0.07 + ST.step * 0.14;
      const target = base + ST.gustE * 0.22 + Math.sin(ST.natural * Math.PI) * 0.1;
      G.windNow += (target - G.windNow) * (1 - Math.exp(-dt * 1.5));
      if (G.level >= 1 && ST.step >= 3 && ST.cool < 1 && t >= EARLIEST) startClimax();
    } else {
      const tc = t - G.climax;
      // 大風
      let target;
      if (tc < 1.2) target = U.lerp(0.5, 1.15, U.smooth(0, 1.2, tc));
      else if (tc < 6) target = 1.1 + 0.1 * Math.sin(tc * 2.3);
      else target = U.lerp(1.1, 0.34, U.smooth(6, 11, tc));
      if (tc > 11) {
        ST.nextNatural -= dt;
        if (ST.nextNatural < 0) { ST.natural = 1; ST.nextNatural = 7 + Math.random() * 7; }
        ST.natural = Math.max(0, ST.natural - dt * 0.4);
        target += Math.sin(ST.natural * Math.PI) * 0.2 + 0.05 * Math.sin(t * 0.7);
      }
      G.windNow += (target - G.windNow) * (1 - Math.exp(-dt * (tc < 2 ? 4 : 1.5)));
      G.climaxBurst = tc < 1 ? U.smooth(0, 1, tc) : 1 - U.smooth(5, 9, tc);
      G.cloudAway = U.smooth(0.6, 2.5, tc);
      G.sun = U.smooth(0.9, 3.6, tc);
      G.dry = U.smooth(1.0, 6.0, tc);
      G.flash = tc < 3 ? Math.exp(-Math.pow((tc - 1.3) / 0.45, 2)) : 0;
    }
  }

  function startClimax() {
    G.climax = G.t;
    // 左から右へ吹き抜ける大きな風のかべ
    addFront(3400, 1700, 2.2, 480);
    setTimeout(() => addFront(2600, 1500, 2.0, 420), 450);
    Sound.whoosh(1.0, -0.6, 3.5);
    setTimeout(() => Sound.whoosh(0.9, 0.6, 3.0), 600);
  }

  // 画面左から流れてくる風のかたまり
  function addFront(s, v, life, r) {
    for (let i = 0; i < 3; i++) {
      G.gusts.push({ kind: 1, x: -250 - i * 60, y: 260 + i * 160, ux: 1, uy: -0.12, s, r: r || 300, e: 0, age: 0, life, vx: v, vy: 0, front: true });
    }
  }

  function updateGusts(dt) {
    const gs = G.gusts;
    let total = 0;
    for (let i = gs.length - 1; i >= 0; i--) {
      const q = gs[i];
      q.age += dt;
      const a = q.age / q.life;
      if (a >= 1) { gs.splice(i, 1); continue; }
      if (q.kind === 0) {
        q.e = Math.min(1, q.age * 25) * Math.pow(1 - a, 1.5);
        q.r = q.r0 + q.age * 380;
      } else {
        q.e = Math.min(1, q.age * (q.front ? 4 : 18)) * Math.pow(1 - a, 1.4);
        q.x += q.vx * dt; q.y += q.vy * dt;
      }
      total += q.e * q.s / 3000;
    }
    G.gustiness = Math.min(1.2, total);
  }

  // ---------------- 入力 ----------------
  const ptrs = new Map();
  function world(e) {
    const r = fgC.getBoundingClientRect();
    return CAM.toWorld(e.clientX - r.left, e.clientY - r.top);
  }
  function onDown(e) {
    e.preventDefault();
    Sound.init();
    const [x, y] = world(e);
    ptrs.set(e.pointerId, { x, y, t: performance.now(), acc: 0 });
    G.gusts.push({ kind: 0, x, y, r0: 160, r: 160, s: 3600, e: 0, age: 0, life: 0.9 });
    Laundry.poke(x, y, 110, 1100, 0, 0, 0);
    if (G.gusts.length > 90) G.gusts.splice(0, G.gusts.length - 90);
    Sound.whoosh(0.35, x / CAM.dw * 2 - 1, 0.6);
    Fore.poke(x, y);
    if (G.climax < 0) G.level = Math.min(1, G.level + 0.025);
    try { fgC.setPointerCapture(e.pointerId); } catch (_) { }
  }
  function onMove(e) {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const [x, y] = world(e);
    const now = performance.now();
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (d < 10) return;
    const dtm = Math.max(8, now - p.t) / 1000;
    const sp = d / dtm;
    const ux = dx / d, uy = dy / d;
    const s = U.clamp(sp * 0.8, 700, 2800);
    G.gusts.push({ kind: 1, x, y, ux, uy, s, r: 160, e: 0, age: 0, life: 1.0, vx: ux * Math.min(sp, 2400) * 0.55, vy: uy * Math.min(sp, 2400) * 0.55 });
    Laundry.poke(x, y, 90, U.clamp(sp * 0.28, 200, 800), ux, uy, 1);
    if (G.gusts.length > 90) G.gusts.splice(0, G.gusts.length - 90);
    p.acc += d;
    if (p.acc > 160) { p.acc = 0; Sound.whoosh(U.clamp(sp / 3000, 0.2, 0.9), x / CAM.dw * 2 - 1, 0.7); Fore.poke(x, y); }
    if (G.climax < 0) G.level = Math.min(1, G.level + Math.min(0.01, d * 0.00005));
    p.x = x; p.y = y; p.t = now;
  }
  function onUp(e) { ptrs.delete(e.pointerId); }
  fgC.addEventListener('pointerdown', onDown, { passive: false });
  fgC.addEventListener('pointermove', onMove, { passive: false });
  fgC.addEventListener('pointerup', onUp);
  fgC.addEventListener('pointercancel', onUp);
  fgC.addEventListener('pointerleave', onUp);
  for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick'])
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  // ---------------- 音のきっかけ ----------------
  function sounds(dt) {
    if (!Sound.ready()) return;
    Sound.update(G.windNow, G.gustiness || 0);
    for (const c of Laundry.cloths) {
      if (c.blend) continue;
      const v = c.snap;
      const th = 700;
      if (v > th && Math.random() < dt * Math.min(14, (v - th) * 0.012)) {
        const k = c.p.length / 2 | 0;
        Sound.flap(Math.min(1, (v - th) / 2500), c.p[k] / CAM.dw * 2 - 1);
      }
    }
    if (Chime.ring > 1.0 && Math.random() < dt * Math.min(10, Chime.ring * 2.5)) Sound.chime(Chime.ring / 4);
    if (G.windNow < 0.5 && Math.random() < dt * 0.12) Sound.chirp(-0.2);
  }

  // ---------------- ループ ----------------
  function simulate(dt) {
    G.t += dt;
    story(dt);
    Wind.update(G.t);
    updateGusts(dt);
    const sub = Math.min(4, Math.max(2, Math.ceil(dt / (1 / 120))));
    Laundry.step(dt, sub);
    Chime.update(dt);
    Fore.update(dt);
  }

  function draw(dt) {
    const s = CAM.scale * CAM.dpr;
    bg.setTransform(s, 0, 0, s, 0, 0);
    Far.draw(bg, dt);
    Balcony.draw(bg);
    Fore.drawFloor(bg);
    Fore.drawPinchBack(bg);
    Render.draw(Laundry.cloths);
    fg.setTransform(1, 0, 0, 1, 0, 0);
    fg.clearRect(0, 0, fgC.width, fgC.height);
    fg.setTransform(s, 0, 0, s, 0, 0);
    Fore.draw(fg);
  }

  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 1 / 30);
    simulate(dt);
    draw(dt);
    sounds(dt);
    requestAnimationFrame(frame);
  }

  function start() {
    T = TEX.build();
    Render.init(glC);
    resize();
    let rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 200); });
    // 検証用：?ff=秒 で早送り
    const ff = +(new URLSearchParams(location.search).get('ff') || 0);
    for (let t = 0; t < ff; t += 1 / 60) simulate(1 / 60);
    last = performance.now();
    requestAnimationFrame(frame);
  }
  window.__b12 = { G, CAM, Laundry, simulate, startClimax: () => { G.level = 1; } };
  start();
})();
