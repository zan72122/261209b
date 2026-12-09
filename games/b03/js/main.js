// 進行・入力・描画ループ
(function () {
  'use strict';
  const B = window.B;
  const P = B.people, T = B.tree, O = B.obj, D = B.birds, A = B.audio;
  const ctx = B.ctx;

  const st = (B.state = {
    jumpT: -1, jumpN: 0, queued: false, rained: false, rainT: -1, shake: 0,
    lastInput: -99, lastAuto: 0, userJumps: 0, joinTimer: 0, beam: 0, beamBase: 0,
    q: [], hint: { x: 0, y: 0, a: 0, ph: 0 }, started: false,
  });
  const AUTO_JOIN = 6.5;     // 何もしなくても、この秒数ごとにともだちが来る
  const AUTO_JUMP = 5.0;     // 何もしなくても、みんな自分で跳ぶ

  // ---- 初期化 ----
  B.spr.build();
  B.onResize.push(B.bg.build, T.build, O.build, () => { if (P.list.length) P.layout(); });
  B.resize();
  P.init();
  D.init();
  P.onArrive = () => { st.joinTimer = 0; };

  function later(sec, f) { st.q.push({ at: B.t + sec, f }); }

  // ---- ジャンプ ----
  function requestJump(auto) {
    if (st.jumpT >= 0) {
      if (st.jumpT > P.TC + P.TA * 0.5) st.queued = true;
      return;
    }
    const n = P.jumpAll();
    if (!n) return;
    st.jumpT = 0;
    st.jumpN = n;
    if (!auto) st.userJumps++;
  }

  const SHAKE = [0, 4, 8, 13, 19, 30];
  const DROP = [0, 2, 4, 7, 11, 9];

  function land(n) {
    st.shake = Math.max(st.shake, SHAKE[n]);
    A.thud(n);
    A.rustle(n / 5, 0.5 + n * 0.18);
    T.impulse(n);
    O.quake(n);
    D.quake(n);
    P.inLine().forEach((p) => O.puff(p.x, p.y, 2 + n, B.L.cs * B.ds(p.y)));
    if (n >= 5 && !st.rained) { startRain(); return; }
    const hangProb = st.rained ? 0 : T.alive > T.hang.length * 0.6 ? 0.35 : 0;
    for (let i = 0; i < DROP[n]; i++) {
      later(Math.random() * 0.35, () => T.release(1, (x, y, spr, hanging) => O.fromTree(x, y, spr, hanging), hangProb));
    }
    for (let i = 0; i < n + (st.rained ? 3 : 0); i++) later(Math.random() * 0.8, dropLeaf);
  }

  function dropLeaf() {
    const p = B.pick(T.inner);
    const [x, y] = T.toWorld(p[0], p[1]);
    O.leaf(x, y);
  }

  // ---- 木の実の雨（いちどだけの大きな変化）----
  function startRain() {
    st.rained = true;
    st.rainT = 0;
    st.rainAt = B.t;
    st.shake = 34;
    T.impulse(7);
    A.chime();
    A.rustle(1, 3.2);
    later(0.5, () => A.rustle(1, 2.5));
    P.cheer(7);
    st.beamBase = 0.45;
    [0.45, 0.9, 1.4, 2.0].forEach((d, i) => later(d, () => { T.impulse(3 - i * 0.5); st.shake = Math.max(st.shake, 9 - i * 2); }));
  }

  let rainAcc = 0, leafAcc = 0;
  function updateRain(dt) {
    if (st.rainT < 0) return;
    st.rainT += dt;
    const t = st.rainT;
    if (t > 7) { st.rainT = -1; return; }
    const r = 150 * (t < 0.3 ? t / 0.3 : Math.exp(-(t - 0.3) * 0.55));
    rainAcc += r * dt;
    leafAcc += r * 0.42 * dt;
    while (rainAcc >= 1) {
      rainAcc -= 1;
      T.release(1, (x, y, spr, hanging) => O.fromTree(x, y, spr, hanging), t < 1.6 ? 0.6 : 1);
    }
    while (leafAcc >= 1) { leafAcc -= 1; dropLeaf(); }
  }

  // ---- 入力 ----
  const ptrs = new Map();
  function vpos(e) { return B.toVirtual(e.clientX, e.clientY); }

  function onDown(e) {
    e.preventDefault();
    A.unlock();
    st.started = true;
    st.lastInput = B.t;
    const v = vpos(e);
    const f = P.hit(v.x, v.y, 45);
    if (f) {
      P.grab(f);
      ptrs.set(e.pointerId, { mode: 'friend', p: f, x0: v.x, y0: v.y, x: v.x, y: v.y, moved: false, off: (f.y - v.y) });
    } else {
      requestJump(false);
      ptrs.set(e.pointerId, { mode: 'ground', x0: v.x, y0: v.y, x: v.x, y: v.y, moved: false, tm: performance.now() });
    }
  }
  function onMove(e) {
    const s = ptrs.get(e.pointerId);
    if (!s) return;
    e.preventDefault();
    st.lastInput = B.t;
    const v = vpos(e);
    if (!s.moved && Math.hypot(v.x - s.x0, v.y - s.y0) > 12) s.moved = true;
    if (s.mode === 'friend') {
      if (s.p.state === 'held') P.drag(s.p, v.x, v.y + Math.max(30, s.off * 0.6));
    } else if (s.moved) {
      const now = performance.now();
      O.sweep(s.x, s.y, v.x, v.y, (now - s.tm) / 1000);
      s.tm = now;
    }
    s.x = v.x; s.y = v.y;
  }
  function onUp(e) {
    const s = ptrs.get(e.pointerId);
    if (!s) return;
    ptrs.delete(e.pointerId);
    if (s.mode === 'friend' && s.p.state === 'held') { P.invite(s.p); st.joinTimer = 0; }
  }
  const cv = B.canvas;
  cv.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  ['touchend', 'click'].forEach((ev) => window.addEventListener(ev, () => A.unlock()));
  ['contextmenu', 'gesturestart', 'dblclick'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // ---- 進行（放っておいても進む）----
  function progress(dt) {
    const waiting = P.waiting();
    const busy = P.list.some((p) => p.state === 'walk' || p.state === 'held');
    if (waiting.length && !busy) {
      st.joinTimer += dt;
      if (st.joinTimer > AUTO_JOIN) {
        const next = P.order.map((k) => P.list.find((p) => p.kind === k)).find((p) => p.state === 'wait');
        if (next) P.invite(next);
        st.joinTimer = 0;
      }
    }
    const idle = B.t - st.lastInput;
    const gap = st.rained ? 8 : AUTO_JUMP;
    if (idle > gap && B.t - st.lastAuto > gap && st.jumpT < 0) {
      st.lastAuto = B.t;
      requestJump(true);
    }
  }

  // ---- ヒントの手 ----
  function updateHint(dt) {
    const h = st.hint;
    const idle = B.t - st.lastInput;
    const show = st.rainT < 0 && (st.lastInput < 0 ? B.t > 1.2 : idle > (st.rained ? 7 : 3.2));
    let tx = h.x, ty = h.y;
    const line = P.inLine();
    const waiting = P.waiting();
    if (st.userJumps === 0 || !waiting.length) {
      const c = line.find((p) => p.slot === 0) || line[0];
      if (c) { const hp = P.headPos(c); tx = hp.x + 6; ty = hp.y + 20; }
    } else {
      const next = P.order.map((k) => P.list.find((p) => p.kind === k)).find((p) => p.state === 'wait');
      if (next) { const hp = P.headPos(next); tx = hp.x; ty = hp.y; }
    }
    if (h.a < 0.01) { h.x = tx; h.y = ty; }
    h.x += (tx - h.x) * Math.min(1, 5 * dt);
    h.y += (ty - h.y) * Math.min(1, 5 * dt);
    h.a += ((show ? 1 : 0) - h.a) * Math.min(1, (show ? 3 : 8) * dt);
    h.ph += dt;
  }

  function drawHand(g) {
    const h = st.hint;
    if (h.a < 0.02) return;
    const cyc = (h.ph % 1.3) / 1.3;
    const press = cyc > 0.45 && cyc < 0.62 ? 1 : 0;
    const s = B.clamp(B.L.cs * 1.1, 0.7, 1.15);
    // 波紋
    if (cyc > 0.5) {
      const u = (cyc - 0.5) / 0.5;
      g.strokeStyle = `rgba(255,255,255,${0.7 * (1 - u) * h.a})`;
      g.lineWidth = 5 * s;
      g.beginPath(); g.arc(h.x, h.y, (12 + u * 45) * s, 0, Math.PI * 2); g.stroke();
    }
    g.save();
    g.globalAlpha = h.a;
    g.translate(h.x + 4 * s, h.y + (press ? 6 : 0) * s + Math.sin(h.ph * 4.8) * 2);
    g.scale(s * (press ? 0.94 : 1), s * (press ? 0.94 : 1));
    g.rotate(-0.25);
    g.shadowColor = 'rgba(0,0,0,0.3)';
    g.shadowBlur = 12;
    g.shadowOffsetY = 4;
    const hg = g.createLinearGradient(-20, 0, 40, 90);
    hg.addColorStop(0, '#ffffff'); hg.addColorStop(1, '#e3e6ec');
    g.fillStyle = hg;
    g.strokeStyle = 'rgba(70,80,100,0.45)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-8, 8);
    g.arc(0, 8, 8, Math.PI, 0);            // 人さし指の先
    g.lineTo(8, 44);
    g.quadraticCurveTo(14, 36, 21, 42);     // 中指
    g.quadraticCurveTo(27, 38, 33, 46);     // くすり指
    g.quadraticCurveTo(40, 44, 42, 54);     // 小指
    g.lineTo(42, 78);
    g.quadraticCurveTo(40, 100, 16, 102);
    g.lineTo(2, 102);
    g.quadraticCurveTo(-20, 96, -26, 70);   // 親指のつけね
    g.quadraticCurveTo(-30, 56, -20, 54);
    g.quadraticCurveTo(-12, 54, -8, 64);
    g.closePath();
    g.fill();
    g.shadowColor = 'transparent';
    g.stroke();
    g.restore();
  }

  // ---- 光：雲の影・あたたかい光・光の筋 ----
  function lightLevel() {
    const c = Math.max(0, Math.sin((B.t * 2 * Math.PI) / 41 - 1.2));
    return 1 - 0.55 * Math.pow(c, 6);
  }

  function drawBeams(g, light) {
    const a = st.beam * light;
    if (a < 0.01) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const rx = B.L.canopyRX;
    for (let i = 0; i < 6; i++) {
      const x0 = B.cx + (i - 2.5) * rx * 0.3 + T.sp[1].x * 400;
      const y0 = 330 + (i % 3) * 40;
      const w0 = 16 + (i % 2) * 14, w1 = w0 * 3.2;
      const flick = 0.6 + 0.4 * Math.sin(B.t * (0.7 + i * 0.13) + i * 2);
      const gr = g.createLinearGradient(x0, y0, x0 + 260, 960);
      gr.addColorStop(0, `rgba(255,236,180,0)`);
      gr.addColorStop(0.25, `rgba(255,236,180,${0.13 * a * flick})`);
      gr.addColorStop(1, 'rgba(255,236,180,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x0 - w0, y0); g.lineTo(x0 + w0, y0);
      g.lineTo(x0 + 260 + w1, 960); g.lineTo(x0 + 260 - w1, 960);
      g.closePath(); g.fill();
    }
    g.restore();
  }

  // ---- ループ ----
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    B.t += dt;

    // 予約した出来事
    if (st.q.length) {
      const due = st.q.filter((e) => e.at <= B.t);
      st.q = st.q.filter((e) => e.at > B.t);
      due.forEach((e) => e.f());
    }
    if (st.jumpT >= 0) {
      const prev = st.jumpT;
      st.jumpT += dt;
      if (prev < P.TC && st.jumpT >= P.TC) A.whoosh(st.jumpN);
      if (prev < P.TC + P.TA && st.jumpT >= P.TC + P.TA) land(st.jumpN);
      if (st.jumpT >= P.DUR) {
        st.jumpT = -1;
        if (st.queued) { st.queued = false; requestJump(false); }
      }
    }
    progress(dt);
    updateRain(dt);
    T.update(dt);
    P.update(dt);
    O.update(dt);
    D.update(dt);
    A.ambient(dt);
    updateHint(dt);
    st.shake *= Math.exp(-5.5 * dt);
    const beamTarget = st.rainT >= 0 ? 1 : st.beamBase;
    st.beam += (beamTarget - st.beam) * Math.min(1, 1.5 * dt);

    render(dt);
    requestAnimationFrame(frame);
  }

  function render(dt) {
    const g = ctx;
    const VW = B.VW;
    const sy = st.shake * Math.sin(B.t * 47);
    const sx = st.shake * 0.35 * Math.sin(B.t * 31);
    const z = 1 + Math.max(Math.abs(sy) / 500, Math.abs(sx) / B.cx) + (st.shake > 0.3 ? 0.003 : 0);
    const px = B.px;
    g.setTransform(px * z, 0, 0, px * z, px * (B.cx * (1 - z) + sx), px * (500 * (1 - z) + sy));
    const light = lightLevel();

    g.drawImage(B.bg.sky, 0, 0, VW, 1000);
    B.bg.drawClouds(g, dt);
    g.drawImage(B.bg.land, 0, 0, VW, 1000);
    B.bg.drawSwing(g, B.t);
    T.drawSpots(g, light * (0.7 + st.beam));
    g.drawImage(O.bakeCanvas, 0, 0, VW, 1000);
    O.drawGround(g);
    T.draw(g);

    const items = [];
    O.collect(items);
    P.collect(items);
    D.collect(items);
    items.sort((a, b) => a.y - b.y);
    items.forEach((it) => it.draw(g));
    O.drawDust(g);

    drawBeams(g, light);
    // 雲の影で少し暗く
    if (light < 0.995) {
      g.fillStyle = `rgba(40,55,80,${(1 - light) * 0.32})`;
      g.fillRect(-50, -50, VW + 100, 1100);
    }
    // あたたかい光
    if (st.beam > 0.01) {
      g.fillStyle = `rgba(255,214,150,${0.07 * st.beam})`;
      g.fillRect(-50, -50, VW + 100, 1100);
    }
    drawHand(g);
  }

  // スクリーンショット用の小さな操作口
  B.debug = {
    jump: () => requestJump(false),
    invite: (k) => P.invite(P.list.find((p) => p.kind === k)),
    inviteAll: () => P.order.forEach((k) => P.invite(P.list.find((p) => p.kind === k))),
    st,
  };

  requestAnimationFrame(frame);
})();
