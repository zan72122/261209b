// 本体：画面・レイヤー・空・時間の流れ・操作
(function () {
  'use strict';
  const B = window.B14;
  const CAM = B.CAM;
  const FX = B.FX;
  const Q = new URLSearchParams(location.search);
  const AU = B.Audio || { unlock() {}, play() {}, wind() {}, update() {} };

  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');

  let VW = 0, VH = 0, DPR = 1, S = 1, view = null;

  function computeView() {
    VW = Math.max(1, window.innerWidth);
    VH = Math.max(1, window.innerHeight);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    let cx = 800, cy = 500;
    if (VW >= VH * 0.95) {
      S = Math.max(VW / 1600, VH / 1000);
    } else {
      S = Math.max(VW / 1100, VH / 2100);
      cy = 600;
    }
    const hw = VW / 2 / S, hh = VH / 2 / S;
    view = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
    cv.width = Math.round(VW * DPR);
    cv.height = Math.round(VH * DPR);
    cv.style.width = VW + 'px';
    cv.style.height = VH + 'px';
  }

  // ---------- レイヤー ----------
  const LAYERS = {
    back: {
      q: 1.0,
      box: () => ({ x0: view.x0 - 4, x1: view.x1 + 4, y0: Math.max(view.y0 - 4, -120), y1: view.y1 + 4 }),
      draw: (g, c, bb) => B.drawBack(g, c, { x0: bb.x0, x1: bb.x1, y0: bb.y0, y1: bb.y1, res: 3 }),
    },
    obj: {
      q: 0.9,
      box: () => ({ x0: view.x0 - 4, x1: view.x1 + 4, y0: Math.max(view.y0 - 4, 30), y1: Math.min(view.y1 + 4, 560) }),
      draw: (g, c) => B.drawObj(g, c),
    },
    tree: {
      q: 0.85,
      box: () => ({ x0: view.x0 - 40, x1: Math.min(view.x1 + 40, 1350), y0: view.y0 - 40, y1: Math.min(view.y1 + 4, 560) }),
      draw: (g, c) => B.drawTree(g, c),
    },
  };
  let layers = { back: [], obj: [], tree: [] };
  let buildQueue = [];

  function makeLayer(name, c) {
    const L = LAYERS[name];
    const bb = L.box();
    const w = bb.x1 - bb.x0, h = bb.y1 - bb.y0;
    let f = S * DPR * L.q;
    const maxPx = 4.2e6;
    if (w * h * f * f > maxPx) f = Math.sqrt(maxPx / (w * h));
    const c2 = B.canvas(w * f, h * f);
    const g = c2.getContext('2d');
    g.setTransform(f, 0, 0, f, -bb.x0 * f, -bb.y0 * f);
    L.draw(g, c, bb);
    return { cv: c2, bb, f, c };
  }

  function neededStates() {
    if (state.phase === 'pre' || state.phase === 'storm') return [0, 1, 2];
    if (state.A < 1) return [1, 2];
    return [2];
  }

  function buildAll(sync) {
    layers = { back: [], obj: [], tree: [] };
    buildQueue = [];
    const st = neededStates();
    // 最初に必要なものだけすぐに作る
    const first = st[0];
    for (const n of ['back', 'obj', 'tree']) layers[n][first] = makeLayer(n, first);
    for (const c of st.slice(1)) for (const n of ['back', 'obj', 'tree']) buildQueue.push([n, c]);
    if (sync) while (buildQueue.length) stepBuild();
    if (state.phase === 'pre' || state.phase === 'storm') initMask();
  }
  function stepBuild() {
    const job = buildQueue.shift();
    if (!job) return;
    const [n, c] = job;
    layers[n][c] = makeLayer(n, c);
    if (n === 'back' && c === 1 && mask) mask.dirty = true;
  }

  // ---------- 地面の雪のまだら（マスク） ----------
  let mask = null, tmp = null;
  function initMask() {
    const L = layers.back[0] || layers.back[1];
    if (!L) return;
    const bb = L.bb;
    const step = 4;
    const w = Math.ceil((bb.x1 - bb.x0) / step) + 1, h = Math.ceil((bb.y1 - bb.y0) / step) + 1;
    const noise = new Float32Array(w * h);
    for (let j = 0; j < h; j++) {
      const y = bb.y0 + j * step;
      if (y < CAM.HZ + 24) {
        for (let i = 0; i < w; i++) noise[j * w + i] = -1;
        continue;
      }
      const Z = B.Zof(y);
      for (let i = 0; i < w; i++) {
        const x = bb.x0 + i * step;
        const X = B.Xof(x, Z);
        let n = B.fbm(X * 1.05, Z * 1.05, 4, 31) * 0.78 + B.fbm(X * 4.2, Z * 4.2, 2, 32) * 0.22;
        n -= Math.min(0.22, Z / 50);
        const nm = Math.exp(-((X * X) / 0.45 + ((Z - 1.38) * (Z - 1.38)) / 0.3));
        n += nm * 0.18;
        noise[j * w + i] = n;
      }
    }
    const mc = B.canvas(w, h);
    const mg = mc.getContext('2d');
    const img = mg.createImageData(w, h);
    for (let k = 0; k < w * h; k++) {
      img.data[k * 4] = 255; img.data[k * 4 + 1] = 255; img.data[k * 4 + 2] = 255;
    }
    mask = { bb, step, w, h, noise, blob: new Float32Array(w * h), cv: mc, g: mg, img, dirty: true, level: -1, objA: -1 };
    tmp = B.canvas(L.cv.width, L.cv.height);
  }
  function maskAddBlob(x, y, rx, ry, v) {
    if (!mask) return;
    const m = mask;
    const ci = (x - m.bb.x0) / m.step, cj = (y - m.bb.y0) / m.step;
    const rI = Math.max(1, rx / m.step), rJ = Math.max(0.8, ry / m.step);
    const i0 = Math.max(0, Math.floor(ci - rI * 2)), i1 = Math.min(m.w - 1, Math.ceil(ci + rI * 2));
    const j0 = Math.max(0, Math.floor(cj - rJ * 2)), j1 = Math.min(m.h - 1, Math.ceil(cj + rJ * 2));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const dx = (i - ci) / rI, dy = (j - cj) / rJ;
        const d2 = dx * dx + dy * dy;
        if (d2 > 4) continue;
        const k = j * m.w + i;
        m.blob[k] = Math.min(1.4, m.blob[k] + v * Math.exp(-d2 * 1.2));
      }
    }
    m.dirty = true;
  }
  function maskUpdate(level, objA) {
    const m = mask;
    if (!m) return;
    if (!m.dirty && Math.abs(level - m.level) < 0.002 && Math.abs(objA - m.objA) < 0.002) return;
    m.level = level; m.objA = objA; m.dirty = false;
    const d = m.img.data, N = m.noise, Bl = m.blob;
    for (let k = 0, n = m.w * m.h; k < n; k++) {
      const nz = N[k];
      let a;
      if (nz < -0.5) a = objA;
      else {
        a = (level - nz) * 9 + 0.5;
        a = a < 0 ? 0 : a > 1 ? 1 : a;
        const b = Bl[k];
        a = a + b * (1 - a);
        if (a > 1) a = 1;
      }
      d[k * 4 + 3] = (a * 255) | 0;
    }
    m.g.putImageData(m.img, 0, 0);
    // まだらを合成した雪のレイヤー
    const L1 = layers.back[1];
    if (!L1 || !tmp) return;
    const tg = tmp.getContext('2d');
    tg.globalCompositeOperation = 'copy';
    tg.drawImage(L1.cv, 0, 0);
    tg.globalCompositeOperation = 'destination-in';
    tg.imageSmoothingEnabled = true;
    tg.drawImage(m.cv, 0, 0, m.w, m.h, 0, 0, m.w * m.step * L1.f, m.h * m.step * L1.f);
    tg.globalCompositeOperation = 'source-over';
    m.ready = true;
  }

  // ---------- 空 ----------
  let clouds = null;
  function makeClouds() {
    const w = 320, h = 140;
    const mk = (fn) => {
      const c = B.canvas(w, h);
      const g = c.getContext('2d');
      const img = g.createImageData(w, h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const [r, gg, b, a] = fn(i / w, j / h);
        const k = (j * w + i) * 4;
        img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = a;
      }
      g.putImageData(img, 0, 0);
      return c;
    };
    // 横につながるノイズ
    const tile = (u, v, sc, seed) => {
      const a = B.fbm(u * sc, v * sc * 0.6, 5, seed), b = B.fbm((u - 1) * sc, v * sc * 0.6, 5, seed);
      return B.lerp(a, b, u);
    };
    const over = mk((u, v) => {
      const n = tile(u, v, 5, 3);
      const l = 170 + n * 70 - v * 10;
      return [l, l + 4, l + 12, 120 + n * 120];
    });
    const broken = mk((u, v) => {
      const n = tile(u, v, 4, 9) + (0.35 - v) * 0.35;
      const a = B.smoothstep(0.5, 0.62, n);
      const sh = B.smoothstep(0.5, 0.75, n);
      const l = 255 - (1 - sh) * 40 - v * 20;
      return [l, l, l + 6, a * 235];
    });
    clouds = { over, broken };
  }

  const PAL = {
    over: [[150, 160, 174], [184, 192, 203], [214, 220, 227]],
    bright: [[172, 182, 196], [204, 211, 220], [226, 231, 236]],
    storm: [[118, 126, 138], [152, 160, 170], [190, 196, 204]],
    clear: [[72, 126, 196], [134, 176, 222], [216, 230, 240]],
    golden: [[96, 128, 186], [212, 194, 178], [248, 214, 168]],
    dusk: [[36, 50, 94], [90, 96, 146], [212, 156, 132]],
  };

  function drawSky(env, time) {
    const w = env.w;
    const col = [0, 1, 2].map((i) => {
      let c = [0, 0, 0], tot = 0;
      for (const k in w) {
        if (!w[k]) continue;
        c = [c[0] + PAL[k][i][0] * w[k], c[1] + PAL[k][i][1] * w[k], c[2] + PAL[k][i][2] * w[k]];
        tot += w[k];
      }
      return [c[0] / tot, c[1] / tot, c[2] / tot];
    });
    env.skyCol = col;
    const y0 = view.y0, y1 = CAM.HZ + 30;
    const g = ctx.createLinearGradient(0, Math.min(y0, -200), 0, y1);
    g.addColorStop(0, B.rgba(col[0]));
    g.addColorStop(0.6, B.rgba(col[1]));
    g.addColorStop(1, B.rgba(col[2]));
    ctx.fillStyle = g;
    ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, y1 - view.y0 + 2);
    // 太陽
    if (env.sun > 0.01) {
      const sx = 1240, sy = 40;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 520);
      sg.addColorStop(0, 'rgba(255,250,235,' + 0.9 * env.sun + ')');
      sg.addColorStop(0.08, 'rgba(255,244,220,' + 0.55 * env.sun + ')');
      sg.addColorStop(0.4, 'rgba(255,236,210,' + 0.15 * env.sun + ')');
      sg.addColorStop(1, 'rgba(255,236,210,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, y1 - view.y0);
    }
    // 雲
    const cw = 2200, ch = 700, cy0 = -300;
    const drift = (time * 6) % cw;
    if (env.cloud > 0.01) {
      ctx.globalAlpha = env.cloud;
      for (let k = -1; k <= 1; k++) ctx.drawImage(clouds.over, view.x0 - 200 + k * cw + drift, cy0, cw, ch);
    }
    if (env.broken > 0.01) {
      ctx.globalAlpha = env.broken;
      const d2 = (time * 10) % cw;
      for (let k = -1; k <= 1; k++) ctx.drawImage(clouds.broken, view.x0 - 300 + k * cw + d2, cy0 + 40, cw, ch * 0.9);
    }
    ctx.globalAlpha = 1;
    // 地平線のもや
    const hg = ctx.createLinearGradient(0, CAM.HZ - 260, 0, CAM.HZ + 30);
    hg.addColorStop(0, B.rgba(col[2], 0));
    hg.addColorStop(1, B.rgba(col[2], 0.7));
    ctx.fillStyle = hg;
    ctx.fillRect(view.x0, CAM.HZ - 260, view.x1 - view.x0, 290);
  }

  // ---------- 状態 ----------
  const state = (B.state = {
    t: 0, phase: 'pre', P: 0, tStorm: 0, A: 0, gatherT: 0, cycleT: 0, revealed: false,
    treeSway: 0, treeV: 0, cover: 0.1,
    seats: [{ a: 0, v: 0, snow: 0.1 }, { a: 0, v: 0, snow: 0.1 }],
    lastInput: 0, calmT: 0,
  });

  function envAt() {
    const e = { w: { over: 1 }, sun: 0, cloud: 0.85, broken: 0, haze: 0.25, whiteout: 0, mul: null, mulA: 0, warmA: 0, lamp: 0, windows: 0, sparkle: 2, flakeLight: 1 };
    if (state.phase === 'pre') {
      e.haze = 0.2 + 0.1 * state.P;
    } else if (state.phase === 'storm') {
      const s = state.tStorm;
      const k = B.smoothstep(0, 1.6, s) * (1 - B.smoothstep(5.2, 7.8, s));
      const br = B.smoothstep(5.5, 8.5, s);
      e.w = { over: (1 - k) * (1 - br) + 0.0001, storm: k, bright: br * (1 - k) };
      e.haze = 0.3 + 0.35 * k;
      e.whiteout = 0.62 * B.smoothstep(1.8, 3.6, s) * (1 - B.smoothstep(4.6, 7.6, s));
      e.sparkle = s > 6.5 ? 30 : 0;
    } else {
      e.haze = 0.28;
      e.sparkle = 6;
      e.w = { bright: 1 };
      e.cloud = 0.7;
    }
    if (state.phase === 'cycle') {
      const T = state.cycleT % 240;
      const ramp = (a, b) => B.smoothstep(a, b, T);
      const clear = ramp(50, 78) * (1 - ramp(160, 186));
      const golden = ramp(132, 162) * (1 - ramp(170, 190));
      const dusk = ramp(162, 188) * (1 - ramp(214, 238));
      const over = Math.max(0, 1 - clear - dusk);
      e.w = { bright: over + 0.0001, clear: clear * (1 - golden), golden: golden, dusk: dusk };
      e.cloud = 0.85 * (1 - clear) * (1 - dusk * 0.5);
      e.broken = clear * 0.85 + dusk * 0.4;
      e.sun = clear * (1 - dusk);
      e.haze = 0.32 - 0.18 * clear;
      e.sparkle = 6 + clear * 34 + golden * 10;
      e.warmA = golden * 0.28 + clear * 0.06;
      e.mul = [120, 132, 186];
      e.mulA = dusk * 0.55;
      e.lamp = ramp(170, 180) * (1 - ramp(226, 234));
      e.windows = ramp(176, 186) * (1 - ramp(222, 232));
      e.snow = 380 * (1 - ramp(50, 70)) + 30 + 260 * ramp(176, 196) * (1 - ramp(226, 240)) + 120 * ramp(214, 240);
    }
    return e;
  }

  // 街灯のあかり
  let ENV = null;
  B.lampLight = null;

  // ---------- 時間の流れ ----------
  function startStorm() {
    state.phase = 'storm';
    state.tStorm = 0;
    state.P0 = state.P;
    AU.play('gust');
  }

  function update(dt) {
    state.t += dt;
    const t = state.t;
    if (buildQueue.length && !state._buildCool) {
      stepBuild();
      state._buildCool = 0.06;
    } else if (state._buildCool) state._buildCool = Math.max(0, state._buildCool - dt);

    let level = 0, objA = 0;
    if (state.phase === 'pre') {
      state.P = Math.min(1.2, state.P + dt / 26);
      level = 0.1 + 0.26 * Math.min(1, state.P);
      objA = 0.22 * Math.min(1, state.P);
      FX.target = 200 + 170 * Math.min(1, state.P);
      FX.gust = 0;
      if ((state.P >= 1 && t >= 12) || t >= 30) startStorm();
      state.cover = 0.1 + 0.2 * Math.min(1, state.P);
    }
    if (state.phase === 'storm') {
      const s = (state.tStorm += dt);
      const l0 = 0.1 + 0.26 * Math.min(1, state.P0);
      level = B.lerp(l0, 1.3, B.easeInOut(B.smoothstep(0.8, 5.4, s)));
      objA = B.lerp(0.22 * Math.min(1, state.P0), 1, B.smoothstep(1.4, 5.0, s));
      FX.target = s < 1.4 ? B.lerp(370, 1900, s / 1.4) : s < 5 ? 1900 : B.lerp(1900, 420, B.smoothstep(5, 7.2, s));
      FX.gust = 1.5 * B.smoothstep(0.2, 1.4, s) * (1 - B.smoothstep(3.8, 6.5, s));
      FX.big = 1 + 1.3 * B.smoothstep(0, 1.2, s) * (1 - B.smoothstep(4.5, 6.5, s));
      state.cover = B.lerp(0.3, 1, B.smoothstep(1.5, 5.5, s));
      if (s > 6.4 && !state.revealed) {
        state.revealed = true;
        reveal();
      }
      if (s > 8.6) {
        FX.big = 1;
        state.phase = 'gather';
        state.gatherT = 0;
        // まえの景色はもう使わない
        layers.back[0] = layers.obj[0] = layers.tree[0] = null;
        mask = null; tmp = null;
      }
    }
    if (state.phase === 'gather' || state.phase === 'cycle') {
      state.gatherT += dt;
      state.A = Math.min(1, state.A + dt / 170);
      state.cover = 1 + 0.5 * state.A;
      if (state.A >= 1 && layers.back[2] && layers.back[1]) {
        layers.back[1] = layers.obj[1] = layers.tree[1] = null;
      }
    }
    if (state.phase === 'gather') {
      FX.target = 400;
      FX.gust = 0;
      if (B.Animals && B.Animals.allSettled()) {
        state.calmT += dt;
        if (state.calmT > 14) { state.phase = 'cycle'; state.cycleT = 0; }
      }
    }
    if (state.phase === 'cycle') {
      state.cycleT += dt;
    }
    ENV = envAt();
    if (state.phase === 'cycle' && ENV.snow !== undefined) FX.target = ENV.snow;
    state.level = level;
    state.objA = objA;
    if (mask && (state.phase === 'pre' || state.phase === 'storm')) maskUpdate(level, objA);

    // 木のゆれ（ばね）
    const windSway = Math.sin(t * 0.7) * 0.18 + Math.sin(t * 1.9 + 1) * 0.06 + (FX.gust || 0) * 0.5;
    state.treeV += (-(state.treeSway - windSway) * 9 - state.treeV * 1.6) * dt;
    state.treeSway += state.treeV * dt;
    // ブランコ
    for (const s of state.seats) {
      const wind = (FX.curWind || 0) * 0.08 + Math.sin(t * 0.9 + s.a) * 0.01;
      s.v += (-Math.sin(s.a) * 4.2 - s.v * 0.35 + wind) * dt;
      s.a += s.v * dt;
      s.snow = Math.min(state.cover, s.snow + dt * 0.03);
    }
    // きらめき
    if (state.phase !== 'pre' && ENV.sparkle > 0) {
      let n = ENV.sparkle * dt;
      while (n > 0) {
        if (Math.random() < n) {
          const y = CAM.HZ + 40 + Math.pow(Math.random(), 0.7) * (view.y1 - CAM.HZ - 40);
          const x = view.x0 + Math.random() * (view.x1 - view.x0);
          const Z = B.Zof(y);
          FX.glint(x, y, Math.max(2.5, 0.012 * CAM.F / Z), 0.35 + Math.random() * 0.4);
        }
        n -= 1;
      }
    }
    hintTick(t);
    FX.update(dt, view, t);
    if (B.Animals) B.Animals.update(dt, state, view);
    AU.update(dt, state, ENV);
  }

  // さわらずにいると、ときどき「ここをさわるとこうなるよ」と見せる
  let lastHint = 0;
  function hintTick(t) {
    const idle = t - state.lastInput;
    let wait, gap;
    if (state.phase === 'pre') { wait = 5; gap = 4.5; }
    else if (state.phase === 'gather' || state.phase === 'cycle') { wait = 24; gap = 16; }
    else return;
    if (idle < wait || t - lastHint < gap) return;
    lastHint = t;
    let x, y;
    if (state.phase === 'pre') {
      // 地面のどこかで、雪がふわっと舞う
      x = B.lerp(Math.max(view.x0 + 120, 300), Math.min(view.x1 - 120, 1300), Math.random());
      y = B.lerp(CAM.HZ + 140, Math.min(view.y1 - 80, 900), Math.random());
      if (B.mittenHit(x, y)) y -= 160;
      FX.ripple(x, y);
      setTimeout(() => FX.ripple(x, y), 260);
      FX.burst(x, y, 7, { power: 0.45 });
    } else {
      const m = B.mittenPos();
      x = m.x; y = m.y + 8;
      FX.ripple(x, y, 150);
      setTimeout(() => FX.ripple(x, y, 150), 300);
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        FX.glint(x + Math.cos(a) * 120, y + Math.sin(a) * 40, 5, 0.5);
      }
    }
  }

  function reveal() {
    AU.play('reveal');
    const m = B.mittenPos();
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 520;
      FX.glint(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d * 0.3, 6 + Math.random() * 8, 0.6 + Math.random() * 0.8);
    }
  }

  // ---------- 描画 ----------
  let mittenSpr = null;
  function drawLayerPair(name, a1, idx0, idx1) {
    const L0 = layers[name][idx0], L1 = layers[name][idx1];
    if (L0) { ctx.globalAlpha = 1; drawL(name, L0); }
    if (L1 && a1 > 0.002) { ctx.globalAlpha = L0 ? Math.min(1, a1) : 1; drawL(name, L1); }
    else if (!L0 && L1) { ctx.globalAlpha = 1; drawL(name, L1); }
    ctx.globalAlpha = 1;
  }
  function drawL(name, L) {
    if (name === 'tree') return drawTreeL(L);
    ctx.drawImage(L.cv, L.bb.x0, L.bb.y0, L.bb.x1 - L.bb.x0, L.bb.y1 - L.bb.y0);
  }
  function drawTreeL(L) {
    const ti = B.treeInfo;
    if (!ti) return ctx.drawImage(L.cv, L.bb.x0, L.bb.y0, L.bb.x1 - L.bb.x0, L.bb.y1 - L.bb.y0);
    const sway = state.treeSway;
    const H = L.cv.height, strip = 12;
    const ww = L.bb.x1 - L.bb.x0;
    for (let py = 0; py < H; py += strip) {
      const hpx = Math.min(strip + 1, H - py);
      const wy = L.bb.y0 + (py + strip / 2) / L.f;
      const hgt = B.clamp((ti.oy - wy) / (6 * ti.u), 0, 1.5);
      const dx = sway * Math.pow(hgt, 1.7) * 26;
      ctx.drawImage(L.cv, 0, py, L.cv.width, hpx, L.bb.x0 + dx, L.bb.y0 + py / L.f, ww, hpx / L.f);
    }
  }

  function drawBack() {
    const L0 = layers.back[0], L1 = layers.back[1], L2 = layers.back[2];
    if (state.phase === 'pre' || state.phase === 'storm') {
      if (L0) ctx.drawImage(L0.cv, L0.bb.x0, L0.bb.y0, L0.bb.x1 - L0.bb.x0, L0.bb.y1 - L0.bb.y0);
      if (mask && mask.ready && L1) ctx.drawImage(tmp, L1.bb.x0, L1.bb.y0, L1.bb.x1 - L1.bb.x0, L1.bb.y1 - L1.bb.y0);
    } else {
      drawLayerPair('back', state.A, 1, 2);
    }
  }

  function drawSwingSeats() {
    const sp = B.swingPos;
    if (!sp) return;
    const u = sp.u;
    for (let i = 0; i < 2; i++) {
      const s = state.seats[i];
      const x = sp.seats[i];
      const L = sp.seatY - sp.yTop;
      const ang = s.a * 0.25; // 前後にゆれるので見かけの横ずれは小さい
      const sx = x + Math.sin(ang) * L * 0.3, sy = sp.yTop + Math.cos(ang) * L - Math.abs(Math.sin(s.a)) * L * 0.06;
      const hw = sp.half;
      ctx.strokeStyle = 'rgba(90,96,104,0.9)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x - hw, sp.yTop + 2); ctx.lineTo(sx - hw, sy);
      ctx.moveTo(x + hw, sp.yTop + 2); ctx.lineTo(sx + hw, sy);
      ctx.stroke();
      const th = 0.04 * u;
      ctx.fillStyle = '#2a2a2c';
      ctx.fillRect(sx - hw - 1, sy - th * 0.3, hw * 2 + 2, th);
      ctx.fillStyle = 'rgba(210,170,60,0.9)';
      ctx.fillRect(sx - hw - 1, sy + th * 0.5, hw * 2 + 2, th * 0.3);
      // 座面の雪
      const sn = s.snow * 0.09 * u;
      if (sn > 0.4) {
        ctx.fillStyle = '#f4f7fb';
        ctx.beginPath();
        ctx.moveTo(sx - hw - 1, sy - th * 0.3);
        ctx.bezierCurveTo(sx - hw, sy - th * 0.3 - sn * 1.2, sx + hw, sy - th * 0.3 - sn * 1.2, sx + hw + 1, sy - th * 0.3);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  let vignette = null;
  function makeVignette() {
    const c = B.canvas(256, 160);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 70, 40, 128, 80, 170);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.7, 'rgba(20,30,50,0.06)');
    gr.addColorStop(1, 'rgba(20,30,50,0.28)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 160);
    vignette = c;
  }

  function render() {
    const env = ENV || envAt();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const k = S * DPR;
    ctx.setTransform(k, 0, 0, k, -view.x0 * k, -view.y0 * k);
    drawSky(env, state.t);
    drawBack();
    if (B.Animals) B.Animals.drawTracks(ctx);
    // 遊具など
    if (state.phase === 'pre' || state.phase === 'storm') drawLayerPair('obj', state.objA, 0, 1);
    else drawLayerPair('obj', state.A, 1, 2);
    // 遠くのもや
    if (env.haze > 0) {
      const col = env.skyCol[2];
      const hg = ctx.createLinearGradient(0, 60, 0, 600);
      hg.addColorStop(0, B.rgba(col, 0));
      hg.addColorStop(0.62, B.rgba(col, env.haze * 0.55));
      hg.addColorStop(1, B.rgba(col, 0));
      ctx.fillStyle = hg;
      ctx.fillRect(view.x0, 60, view.x1 - view.x0, 540);
    }
    drawSwingSeats();
    FX.drawFlakes(ctx, 'far', 1, 7, 99);
    if (state.phase === 'pre' || state.phase === 'storm') drawLayerPair('tree', state.objA, 0, 1);
    else drawLayerPair('tree', state.A, 1, 2);
    FX.drawPuffs(ctx);
    // 奥行き順：草・動物・手袋
    const list = [];
    const m = B.mittenPos();
    list.push({ y: m.y, draw: () => { ctx.save(); ctx.translate(m.x, m.y); B.drawSprite(ctx, mittenSpr); ctx.restore(); } });
    if (B.Animals) B.Animals.drawables(list, ctx);
    list.sort((a, b) => a.y - b.y);
    for (const d of list) d.draw();
    // ふぶきの白
    if (env.whiteout > 0.001) {
      ctx.fillStyle = 'rgba(226,231,238,' + env.whiteout + ')';
      ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    }
    FX.drawFlakes(ctx, 'mid', 1, 1.6, 7);
    FX.drawGlints(ctx);
    FX.drawFlakes(ctx, 'near', 1, 0, 1.6);
    // 光の色
    if (env.mulA > 0.001) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = B.rgba(B.mix([255, 255, 255], env.mul, env.mulA));
      ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (env.warmA > 0.001) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(255,190,120,' + env.warmA + ')';
      ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (env.windows > 0.001) drawWindows(env);
    if (env.lamp > 0.001) drawLights(env);
    ctx.drawImage(vignette, view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    FX.drawRipples(ctx, 1);
  }

  // 窓のあかり：遊具や木にかくれる窓は前もって調べておく
  let windows = null, winVisDone = false;
  function windowVis() {
    const Lo = layers.obj[2] || layers.obj[1], Lt = layers.tree[2] || layers.tree[1];
    if (!Lo || !Lt) return false;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const w of windows) { x0 = Math.min(x0, w.x0); y0 = Math.min(y0, w.y0); x1 = Math.max(x1, w.x1); y1 = Math.max(y1, w.y1); }
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; x1 = Math.ceil(x1) + 2; y1 = Math.ceil(y1) + 2;
    const k = 0.5, cw = Math.ceil((x1 - x0) * k), ch = Math.ceil((y1 - y0) * k);
    const cv = B.canvas(cw, ch), g = cv.getContext('2d');
    g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    for (const L of [Lo, Lt]) g.drawImage(L.cv, L.bb.x0, L.bb.y0, L.bb.x1 - L.bb.x0, L.bb.y1 - L.bb.y0);
    const d = g.getImageData(0, 0, cw, ch).data;
    for (const w of windows) {
      let sum = 0, n = 0;
      const ax = Math.max(0, Math.floor((w.x0 - x0) * k)), bx = Math.min(cw - 1, Math.ceil((w.x1 - x0) * k));
      const ay = Math.max(0, Math.floor((w.y0 - y0) * k)), by = Math.min(ch - 1, Math.ceil((w.y1 - y0) * k));
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) { sum += d[(y * cw + x) * 4 + 3]; n++; }
      const occ = n ? sum / n / 255 : 0;
      w.vis *= B.clamp(1 - occ * 2.2, 0, 1);
    }
    return true;
  }
  function drawWindows(env) {
    if (!windows) windows = B.windowList();
    if (!winVisDone) winVisDone = windowVis();
    if (!winVisDone) return;
    ctx.save();
    for (const w of windows) {
      if (w.warm < 0.25 || w.vis < 0.05) continue;
      const a = env.windows * (0.55 + 0.4 * w.warm) * w.vis;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(255,200,128,' + a * 0.9 + ')';
      ctx.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0);
      const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, R = (w.x1 - w.x0) * 1.6;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, 'rgba(255,160,80,' + a * 0.22 + ')');
      g.addColorStop(1, 'rgba(255,160,80,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    }
    ctx.restore();
  }
  function drawLights(env) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lp = B.lampPos;
    if (lp && env.lamp > 0.001) {
      const a = env.lamp;
      let g = ctx.createRadialGradient(lp.x, lp.y, 0, lp.x, lp.y, 160);
      g.addColorStop(0, 'rgba(255,214,150,' + 0.9 * a + ')');
      g.addColorStop(0.15, 'rgba(255,200,130,' + 0.35 * a + ')');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lp.x - 160, lp.y - 160, 320, 320);
      // 足もとの光
      ctx.save();
      ctx.translate(lp.x, lp.ground);
      ctx.scale(1, 0.16);
      g = ctx.createRadialGradient(0, 0, 0, 0, 0, 340);
      g.addColorStop(0, 'rgba(255,196,130,' + 0.4 * a + ')');
      g.addColorStop(1, 'rgba(255,196,130,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-340, -340, 680, 680);
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- 操作 ----------
  const pointers = new Map();
  function toWorld(e) {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / S + view.x0;
    const y = (e.clientY - r.top) / S + view.y0;
    return { x, y };
  }

  function hitObject(x, y) {
    const ti = B.treeInfo;
    if (ti) {
      if (Math.abs(x - ti.ox) < 70 && y < ti.oy + 10 && y > ti.oy - 330) return 'tree';
      if (y < 300 && x < 900 && y > view.y0) return 'tree';
    }
    const bp = B.benchPos;
    if (bp && x > bp.x0 - 10 && x < bp.x1 + 10 && y > bp.yTop - 30 && y < bp.base + 5) return 'bench';
    const sp = B.swingPos;
    if (sp && x > sp.seats[0] - 50 && x < sp.seats[1] + 50 && y > sp.yTop + 20 && y < sp.seatY + 30) return 'swing';
    const sl = B.slidePos;
    if (sl && x > sl.x0 && x < sl.x1 && y > sl.y0 && y < sl.y1) return 'slide';
    if (y > CAM.HZ - 60 && y < CAM.HZ + 46 && Math.abs(x - 800) > 120) return 'hedge';
    return null;
  }

  function onTap(p) {
    state.lastInput = state.t;
    FX.ripple(p.x, p.y);
    if (B.Animals && B.Animals.hit(p.x, p.y)) { addSnowProgress(0.02); return; }
    if (B.mittenHit(p.x, p.y)) { mittenTap(); return; }
    const obj = hitObject(p.x, p.y);
    if (obj === 'tree') { shakeTree(p); addSnowProgress(0.07); return; }
    if (obj === 'swing') { swingTap(p); addSnowProgress(0.05); return; }
    if (obj) { objPuff(obj, p); addSnowProgress(0.06); return; }
    FX.burst(p.x, p.y, 22);
    AU.play('sprinkle', { x: p.x });
    addSnowProgress(0.07);
  }
  function addSnowProgress(v) {
    if (state.phase === 'pre') state.P += v;
    else if (state.phase !== 'storm') state.A = Math.min(1, state.A + v * 0.16);
  }

  function mittenTap() {
    const m = B.mittenPos();
    AU.play('chime');
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 150 + Math.random() * 40;
      FX.glint(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r * 0.32, 7 + Math.random() * 5, 0.7 + Math.random() * 0.3);
    }
    if (B.Animals) B.Animals.lookAtMitten();
  }

  function shakeTree(p) {
    state.treeV += (p.x < B.treeInfo.ox ? -1 : 1) * 3.2;
    AU.play('rustle');
    const T = B.LAYOUT.tree;
    const cl = B.treeClumps || [];
    if (state.phase !== 'pre' && cl.length) {
      const n = 5 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const c = cl[(Math.random() * cl.length) | 0];
        if (c.x < view.x0 || c.x > view.x1 || c.y < view.y0) { i--; if (Math.random() < 0.2) break; continue; }
        const Z = T.Z + (Math.random() - 0.3) * 1.5;
        const landY = B.gy(Z) + (Math.random() - 0.5) * 20;
        setTimeout(() => FX.clump(c.x, c.y, Math.min(14, 4 + c.s * 0.8), Z, landY), Math.random() * 400);
      }
      setTimeout(() => AU.play('thud'), 600);
    } else {
      for (let i = 0; i < 4; i++) {
        const x = view.x0 + 60 + Math.random() * Math.min(700, view.x1 - view.x0 - 60);
        const y = Math.max(view.y0 + 40, 60 + Math.random() * 200);
        FX.burst(x, y, 8, { power: 0.5 });
      }
    }
  }
  function swingTap(p) {
    const sp = B.swingPos;
    const i = Math.abs(p.x - sp.seats[0]) < Math.abs(p.x - sp.seats[1]) ? 0 : 1;
    const s = state.seats[i];
    s.v += 1.6;
    if (s.snow > 0.3) {
      FX.puff(sp.seats[i], sp.seatY, 16, 4, 0.6);
      s.snow = 0;
    }
    AU.play('creak');
  }
  function objPuff(obj, p) {
    let x = p.x, y = p.y, r = 26;
    if (obj === 'bench') { const bp = B.benchPos; y = bp.seatY - 12; r = 30; }
    if (obj === 'slide') { const sl = B.slidePos; x = p.x; y = Math.min(p.y, sl.deck[1]); }
    if (obj === 'hedge') { y = CAM.HZ - 30; }
    FX.puff(x, y, r, 5, 0.7);
    FX.burst(x, y - 20, 10, { power: 0.6 });
    AU.play('puff');
  }

  function onDrag(pt, p) {
    const dx = p.x - pt.lx, dy = p.y - pt.ly;
    const d = Math.hypot(dx, dy);
    pt.acc += d;
    pt.lx = p.x; pt.ly = p.y;
    if (pt.acc > 16) {
      const n = Math.floor(pt.acc / 16);
      pt.acc -= n * 16;
      for (let i = 0; i < n; i++) FX.burst(p.x - (dx * i) / n, p.y - (dy * i) / n, 2, { power: 0.35 });
      addSnowProgress(0.004 * n);
      AU.play('twinkle', { x: p.x, soft: true });
      if (B.Animals) B.Animals.nudge(p.x, p.y);
    }
  }

  function bindInput() {
    const opts = { passive: false };
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      AU.unlock();
      const p = toWorld(e);
      pointers.set(e.pointerId, { lx: p.x, ly: p.y, acc: 0 });
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      onTap(p);
    }, opts);
    cv.addEventListener('pointermove', (e) => {
      const pt = pointers.get(e.pointerId);
      if (!pt) return;
      e.preventDefault();
      onDrag(pt, toWorld(e));
    }, opts);
    const end = (e) => { pointers.delete(e.pointerId); AU.unlock(); };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    for (const ev of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
      document.addEventListener(ev, (e) => e.preventDefault(), opts);
    }
  }

  // 雪がついた場所
  function bindFx() {
    FX.onLand = (f) => {
      const y = B.gy(f.Z);
      if (state.phase === 'pre' || state.phase === 'storm') {
        const u = CAM.F / f.Z;
        const rx = (0.06 + Math.random() * 0.06) * u;
        maskAddBlob(f.x, y, rx, rx * Math.max(0.18, CAM.HC / f.Z) * 1.3, 0.55);
      } else if (Math.random() < 0.5) {
        FX.glint(f.x, Math.min(y, view.y1 - 4), Math.max(3, 0.012 * CAM.F / f.Z), 0.4);
      }
    };
    FX.onClumpLand = (c) => {
      if (Math.random() < 0.5) AU.play('thud', { soft: true });
    };
  }

  // ---------- ループ ----------
  let last = 0, running = true;
  function frame(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - (last || ts)) / 1000);
    last = ts;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  function init() {
    computeView();
    FX.init();
    FX._first = true;
    makeClouds();
    makeVignette();
    bindInput();
    bindFx();
    const ff = parseFloat(Q.get('ff') || '0');
    buildAll(ff > 0 || Q.has('sync'));
    if (B.Animals) B.Animals.init();
    mittenSpr = B.makeMitten(Math.max(2, S * DPR * 1.3));
    if (B.Animals) B.Animals.setScale(S * DPR);
    if (ff > 0) {
      const steps = Math.round(ff * 30);
      for (let i = 0; i < steps; i++) {
        update(1 / 30);
        if (buildQueue.length === 0 && (state.phase === 'gather' || state.phase === 'cycle') && !layers.back[1] && !layers.back[2]) buildAll(true);
      }
    }
    let rt = null;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        computeView();
        buildAll(false);
        mittenSpr = B.makeMitten(Math.max(2, S * DPR * 1.3));
        if (B.Animals) B.Animals.setScale(S * DPR);
        windows = null;
      }, 250);
    });
    requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => { last = 0; });
  }

  // 撮影・確認用
  window.__b14 = {
    state,
    step(sec) { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) update(1 / 30); while (buildQueue.length) stepBuild(); render(); },
    tap(x, y) { onTap({ x, y }); },
    drag(pts) { const pt = { lx: pts[0][0], ly: pts[0][1], acc: 0 }; for (const p of pts) onDrag(pt, { x: p[0], y: p[1] }); },
    render,
    pause() { running = false; },
    view: () => view,
  };

  init();
})();
