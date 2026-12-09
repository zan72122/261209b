'use strict';
// 行進のロジック・入力・描画ループ
(function () {
  const B = window.B, cam = B.cam, S = B.scene, A = B.audio, W = B.W;
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const shC = document.createElement('canvas');
  const shX = shC.getContext('2d');
  const P = [0, 0, 0, 0];
  const V0 = 1.15; // 行進の速さ m/s
  const SECT = { flag: 0, glock: 1, flute: 2, clarinet: 3, sax: 4, trumpet: 5, trombone: 6, tuba: 7, cymbals: 8, snare: 9, bassdrum: 10 };
  const FLAGC = [['#d7263d', '#ffffff'], ['#1b6fc2', '#f4c430'], ['#2a9d4b', '#ffffff'], ['#f4c430', '#d7263d'], ['#8e44ad', '#ffffff'], ['#f2822c', '#1b6fc2']];

  const G = (B.game = {
    members: [], waiting: [], entering: [], dancers: [], hist: [], histD: 0,
    cols: 1, rowGap: 1.45, colGap: 1.12,
    drag: null, festReq: false, festOn: false, festBeat: 1e9, festStart: 0,
    t0: performance.now() / 1000, lastTap: performance.now() / 1000, taps: 0,
    spots: [], refill: [], spawnQ: [], joinN: 0, time: 0, beat: 0,
    queue: ['snare', 'trumpet', 'tuba', 'cymbals', 'glock', 'trombone', 'clarinet', 'flute', 'sax'],
  });

  function person(inst, look) {
    const fc = B.pick(FLAGC);
    return {
      x: 0, z: 0, th: 0, look: look || B.makeLook(), inst, seed: B.rnd() * 100, r1: B.rr(-1, 1), offset: 0,
      march: true, stride: 0, hop: 0, hopV: 0, fl: 0, state: 'band', vx: 0, vz: 0, bounceT: 0, spot: null,
      flagCol: fc[0], flagCol2: fc[1], order: G.joinN++, speed: 0,
    };
  }
  const ovalPt = (a) => [W.RX * Math.cos(a), W.RZ * Math.sin(a)];
  const ovalParam = (x, z) => Math.atan2(z / W.RZ, x / W.RX);
  const angDiff = (a, b) => {
    let d = a - b;
    while (d > Math.PI) d -= B.TAU;
    while (d < -Math.PI) d += B.TAU;
    return d;
  };

  // ---- 先頭の人の動き
  function leaderStep(dt) {
    const L = G.members[0];
    let tx, tz, sp = V0;
    if (G.drag && G.drag.w) {
      tx = G.drag.w.X;
      tz = G.drag.w.Z;
      const d = Math.hypot(tx - L.x, tz - L.z);
      if (d < 0.7) sp = 0;
      else sp = V0 * Math.min(1.25, 0.5 + d * 0.3);
    } else {
      const a = ovalParam(L.x, L.z) + 0.5;
      [tx, tz] = ovalPt(a);
      // 楕円から離れているときは少し急ぐ
      const off = Math.abs(Math.hypot(L.x / W.RX, L.z / W.RZ) - 1);
      sp = V0 * (1 + Math.min(0.3, off));
    }
    const want = Math.atan2(tx - L.x, tz - L.z);
    const dth = B.clamp(angDiff(want, L.head), -2.0 * dt, 2.0 * dt);
    L.head += dth;
    L.speed += (sp - L.speed) * Math.min(1, dt * 2.5);
    let nx = L.x + Math.sin(L.head) * L.speed * dt;
    let nz = L.z + Math.cos(L.head) * L.speed * dt;
    // 噴水をよける
    const minR = W.fountainR + 1.3 + (G.cols - 1) * 0.6;
    const r = Math.hypot(nx, nz);
    if (r < minR) {
      nx *= minR / r;
      nz *= minR / r;
    }
    nx = B.clamp(nx, -(W.RX + 3), W.RX + 3);
    nz = B.clamp(nz, -(W.RZ + 3), W.RZ + 2.5);
    L.vx = (nx - L.x) / Math.max(dt, 1e-3);
    L.vz = (nz - L.z) / Math.max(dt, 1e-3);
    L.x = nx;
    L.z = nz;
    L.th = L.head;
    const H = G.hist, last = H[H.length - 1];
    const dd = last ? Math.hypot(L.x - last.x, L.z - last.z) : 1;
    if (dd > 0.06) {
      G.histD += last ? dd : 0;
      H.push({ x: L.x, z: L.z, d: G.histD });
      if (H.length > 4000) H.splice(0, 800);
    }
  }

  const HT = { x: 0, z: 0, dx: 0, dz: 1 };
  function histAt(D) {
    const H = G.hist, n = H.length;
    if (n < 2) {
      HT.x = G.members[0].x;
      HT.z = G.members[0].z;
      return HT;
    }
    if (D <= H[0].d) {
      const dx = H[1].x - H[0].x, dz = H[1].z - H[0].z, l = Math.hypot(dx, dz) || 1;
      HT.dx = dx / l;
      HT.dz = dz / l;
      HT.x = H[0].x - HT.dx * (H[0].d - D);
      HT.z = H[0].z - HT.dz * (H[0].d - D);
      return HT;
    }
    let lo = 0, hi = n - 1;
    if (D >= H[hi].d) lo = hi - 1;
    else
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (H[m].d <= D) lo = m;
        else hi = m;
      }
    const a = H[lo], b = H[lo + 1];
    const t = B.clamp((D - a.d) / Math.max(1e-4, b.d - a.d), 0, 1);
    HT.x = a.x + (b.x - a.x) * t;
    HT.z = a.z + (b.z - a.z) * t;
    const i0 = Math.max(0, lo - 6), i1 = Math.min(n - 1, lo + 7);
    const dx = H[i1].x - H[i0].x, dz = H[i1].z - H[i0].z, l = Math.hypot(dx, dz) || 1;
    HT.dx = dx / l;
    HT.dz = dz / l;
    return HT;
  }

  const SL = { x: 0, z: 0, th: 0 };
  function slotFor(i) {
    const N = G.members.length;
    const j = i - 1;
    const row = Math.floor(j / G.cols) + 1, col = j % G.cols;
    const inRow = Math.min(G.cols, N - 1 - (row - 1) * G.cols);
    const h = histAt(G.histD - row * G.rowGap - 0.4);
    const lat = (col - (inRow - 1) / 2) * G.colGap;
    SL.x = h.x + h.dz * lat;
    SL.z = h.z - h.dx * lat;
    SL.th = Math.atan2(h.dx, h.dz);
    return SL;
  }

  function moveToward(m, tx, tz, maxV, dt, th) {
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
    let vx = dx * 2.6, vz = dz * 2.6;
    const v = Math.hypot(vx, vz);
    if (v > maxV) {
      vx *= maxV / v;
      vz *= maxV / v;
    }
    m.vx += (vx - m.vx) * Math.min(1, dt * 5);
    m.vz += (vz - m.vz) * Math.min(1, dt * 5);
    let nx = m.x + m.vx * dt, nz = m.z + m.vz * dt;
    const r = Math.hypot(nx, nz), minR = W.fountainR + 0.7;
    if (r < minR) {
      nx *= minR / r;
      nz *= minR / r;
    }
    m.x = nx;
    m.z = nz;
    const sp = Math.hypot(m.vx, m.vz);
    m.speed = sp;
    const want = sp > 0.3 ? Math.atan2(m.vx, m.vz) : th;
    m.th += angDiff(want, m.th) * Math.min(1, dt * 6);
    m.stride = B.clamp(sp * A.SPB * 1.0, 0, 0.85);
    return d;
  }

  // ---- 待っている人
  function computeSpots() {
    const cand = [[0.12, 0.905], [0.375, 0.94], [0.625, 0.94], [0.88, 0.905], [0.05, 0.6], [0.95, 0.6], [0.06, 0.76], [0.94, 0.76]];
    G.spots = [];
    for (const [fx, fy] of cand) {
      const w = B.unproj(fx * cam.w, fy * cam.h);
      if (!w) continue;
      const e = Math.pow(w.X / (W.RX + 2.7), 2) + Math.pow(w.Z / (W.RZ + 2.7), 2);
      if (e < 1) continue;
      if (S.lamps.some((l) => Math.hypot(l.x - w.X, l.z - w.Z) < 1.0)) continue;
      if (G.spots.some((s) => Math.hypot(s.x - w.X, s.z - w.Z) < 1.6)) continue;
      G.spots.push({ x: w.X, z: w.Z, who: null });
      if (G.spots.length >= 6) break;
    }
  }
  function nextInst() {
    if (G.queue.length) return G.queue.shift();
    return B.pick(['trumpet', 'trombone', 'clarinet', 'flute', 'sax', 'glock', 'snare', 'tuba', 'cymbals', 'trumpet', 'flute']);
  }
  function faceSpot(s) {
    const a1 = Math.atan2(-s.x, -s.z);
    const fx = Math.sin(a1) + Math.sin(Math.PI) * 1.2, fz = Math.cos(a1) + Math.cos(Math.PI) * 1.2;
    return Math.atan2(fx, fz);
  }
  function placeWaiter(s, enter) {
    const p = person(nextInst());
    p.state = enter ? 'enter' : 'wait';
    p.march = false;
    p.spot = s;
    s.who = p;
    if (enter) {
      const sg = s.x < 0 ? -1 : 1;
      p.x = s.x + sg * 7;
      p.z = s.z - 1;
      G.entering.push(p);
    } else {
      p.x = s.x;
      p.z = s.z;
      p.th = faceSpot(s);
      G.waiting.push(p);
    }
    return p;
  }

  // ---- 参加
  function countInst() {
    for (const k in A.count) A.count[k] = 0;
    for (const m of G.members) if (A.count[m.inst] !== undefined) A.count[m.inst]++;
  }
  function sortSections() {
    if (!G.festOn) return;
    const lead = G.members[0];
    const rest = G.members.slice(1).sort((a, b) => SECT[a.inst] - SECT[b.inst] || a.order - b.order);
    G.members = [lead, ...rest];
  }
  function joinBand(p, quiet) {
    const wi = G.waiting.indexOf(p);
    if (wi >= 0) G.waiting.splice(wi, 1);
    const ei = G.entering.indexOf(p);
    if (ei >= 0) G.entering.splice(ei, 1);
    if (p.spot) {
      p.spot.who = null;
      if (!G.festReq) G.refill.push({ s: p.spot, t: G.time + 1.3 });
      p.spot = null;
    }
    p.state = 'join';
    p.march = true;
    p.hopV = 2.2;
    p.fl = 1;
    G.members.push(p);
    sortSections();
    countInst();
    if (!quiet) {
      A.flourish(p.inst, true);
      const b = B.personBox(p);
      B.sparkles.add(b.x, (b.y + b.top) / 2, Math.max(30, b.s * 1.2));
    }
  }
  function cheerMember(p) {
    p.hopV = 2.0;
    p.fl = 1;
    A.flourish(p.inst, false);
    const b = B.personBox(p);
    B.sparkles.add(b.x, b.top, Math.max(24, b.s));
    if (G.festOn && B.rnd() < 0.5) B.confetti.burst(p.x, p.look.h + 0.3, p.z, 20, 0.6);
  }
  function spawnRunner(X, Z, inst, delay) {
    // 広場の外から走ってくる人
    const p = person(inst || B.pick(['trumpet', 'flute', 'clarinet', 'sax', 'trombone', 'snare', 'glock', 'flag', 'tuba', 'cymbals', 'flag']));
    const side = B.rnd();
    if (side < 0.38) {
      p.x = -(W.RX + 11);
      p.z = B.rr(-W.RZ, W.RZ);
    } else if (side < 0.76) {
      p.x = W.RX + 11;
      p.z = B.rr(-W.RZ, W.RZ);
    } else {
      // 奥のお店から
      p.x = B.rr(-W.RX - 2, W.RX + 2);
      p.z = W.backZ - 0.6;
    }
    if (X !== undefined) {
      p.x = X < 0 ? -(W.RX + 10) : W.RX + 10;
      p.z = B.clamp(Z, -W.RZ - 2, W.RZ + 1);
    }
    p.th = Math.atan2(-p.x, -p.z);
    G.spawnQ.push({ p, t: G.time + (delay || 0) });
  }

  // ---- 大行進のはじまり（一度だけ）
  function startFestival() {
    G.festOn = true;
    G.festStart = G.time;
    G.cols = W.RX < 5.6 ? 3 : 4;
    G.rowGap = 1.28;
    B.bunting.on = true;
    B.bunting.drop = 0;
    B.bunting.vel = 0;
    B.pigeons.scare(0, 0, 0, true);
    for (const l of S.lamps) B.confetti.burst(l.x, 3.9, l.z, 170, 1.4);
    B.confetti.burst(0, 2.4, 0, 160, 1.6);
    for (let i = 0; i < 34; i++) {
      const a = B.rnd() * B.TAU, r = B.rr(0.9, 1.25);
      G.balloonQ.push({ t: G.time + B.rr(0, 3.2), x: Math.cos(a) * W.RX * r, z: Math.sin(a) * W.RZ * r });
    }
    A.cheer(1.6);
    // 待っていた人も全員
    G.waiting.slice().forEach((p, i) => joinBand(p, true));
    G.entering.slice().forEach((p) => joinBand(p, true));
    G.refill.length = 0;
    // 町じゅうから人が集まる
    const crowd = [].concat(
      Array(8).fill('flag'), Array(7).fill('trumpet'), Array(5).fill('trombone'), Array(4).fill('tuba'),
      Array(5).fill('clarinet'), Array(5).fill('flute'), Array(5).fill('sax'), Array(3).fill('glock'),
      Array(5).fill('snare'), Array(2).fill('bassdrum'), Array(3).fill('cymbals'),
    );
    crowd.forEach((inst, i) => spawnRunner(undefined, undefined, inst, i * 0.09 + B.rr(0, 0.5)));
    // 手前で旗をふる人たち
    G.spots.forEach((s2, i) => {
      if (i > 3) return;
      const p = person('flag');
      p.state = 'dance';
      p.march = true;
      p.x = s2.x;
      p.z = s2.z;
      p.th = Math.PI;
      p.hopV = 2;
      G.dancers.push(p);
    });
    sortSections();
    countInst();
  }
  G.balloonQ = [];

  // ---- 初期化・リサイズ
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    cam.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    shC.width = Math.round(w * dpr * 0.5);
    shC.height = Math.round(h * dpr * 0.5);
    B.setupCamera(w, h);
    S.build();
    B.confetti.resetDecal();
    B.bunting.setup();
    computeSpots();
    // 待っている人を新しい場所へ
    const ppl = G.waiting.concat(G.entering);
    G.waiting = [];
    G.entering = [];
    if (!G.festReq) {
      G.spots.forEach((s, i) => {
        const p = ppl[i];
        if (p) {
          p.spot = s;
          s.who = p;
          p.x = s.x;
          p.z = s.z;
          p.state = 'wait';
          p.th = faceSpot(s);
          G.waiting.push(p);
        } else placeWaiter(s, false);
      });
    }
    resetFormation();
  }
  function resetFormation() {
    if (!G.members.length) {
      const L = person('bassdrum', B.makeLook({ band: true }));
      L.order = -1;
      G.members.push(L);
    }
    const L = G.members[0];
    const a0 = -Math.PI / 2 - 2.2;
    [L.x, L.z] = ovalPt(a0);
    L.head = a0 + Math.PI / 2;
    L.speed = V0;
    G.hist = [];
    G.histD = 0;
    // 歩いた跡をつくっておく
    for (let i = 0; i < 1200; i++) leaderStep(0.04);
    for (let i = 1; i < G.members.length; i++) {
      const s = slotFor(i);
      G.members[i].x = s.x;
      G.members[i].z = s.z;
      G.members[i].th = s.th;
    }
    L.th = L.head;
  }

  // ---- 入力
  const ptrs = new Map();
  function toWorldDrag(sx, sy) {
    const w = B.unproj(sx, sy);
    if (!w) return null;
    w.X = B.clamp(w.X, -(W.RX + 3), W.RX + 3);
    w.Z = B.clamp(w.Z, -(W.RZ + 3), W.RZ + 2.5);
    return w;
  }
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    A.start();
    ptrs.set(e.pointerId, { sx: e.clientX, sy: e.clientY, moved: false });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const d = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    if (!p.moved && d > 16) {
      p.moved = true;
      G.drag = { id: e.pointerId, w: null, sx: 0, sy: 0 };
    }
    if (p.moved && G.drag && G.drag.id === e.pointerId) {
      G.drag.w = toWorldDrag(e.clientX, e.clientY);
      G.drag.sx = e.clientX;
      G.drag.sy = e.clientY;
      G.lastTap = G.time;
    }
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    ptrs.delete(e.pointerId);
    if (!p.moved) onTap(e.clientX, e.clientY);
    if (G.drag && G.drag.id === e.pointerId) G.drag = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  function onTap(sx, sy) {
    G.lastTap = G.time;
    G.taps++;
    let best = null, bd = 1e9;
    const all = G.members.concat(G.waiting, G.entering, G.dancers);
    for (const p of all) {
      const b = B.personBox(p);
      const hw = b.w * 0.75;
      if (sx > b.x - hw && sx < b.x + hw && sy > b.top - 12 && sy < b.y + 12) {
        const d = Math.hypot(sx - b.x, sy - (b.y + b.top) / 2) - b.s * 0.3; // 手前の人を優先
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
    }
    if (best && (best.state === 'wait' || best.state === 'enter')) joinBand(best);
    else if (best) cheerMember(best);
    else if (!G.festReq && G.waiting.length + G.entering.length) {
      // どこをさわっても、いちばん近くの人が加わる
      let wb = null, wd = 1e9;
      for (const p of G.waiting.concat(G.entering)) {
        const b = B.personBox(p);
        const d = Math.hypot(sx - b.x, sy - b.y);
        if (d < wd) {
          wd = d;
          wb = p;
        }
      }
      if (wb) joinBand(wb);
    } else {
      const w = B.unproj(sx, sy);
      if (w && G.festOn) {
        B.confetti.burst(w.X, 0.3, w.Z, 45, 0.9);
        if (G.members.length < 104) spawnRunner(w.X, w.Z, undefined, 0.2);
      } else if (G.members.length > 1) cheerMember(G.members[1 + ((B.rnd() * (G.members.length - 1)) | 0)]);
      B.sparkles.add(sx, sy, 36, '255,255,255');
    }
  }

  // ---- 更新
  let lastT = performance.now() / 1000;
  let panT = 0, balT = 0, confT = 0;
  function update() {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - lastT);
    lastT = now;
    G.time = now;
    const beat = (G.beat = A.beat());
    const N = G.members.length;

    // 大行進のきっかけ
    if (!G.festReq && (N >= 8 || now - G.t0 > 42)) {
      G.festReq = true;
      G.festBeat = A.festival();
    }
    if (G.festReq && !G.festOn && beat >= G.festBeat) startFestival();
    if (G.festOn) {
      const k = B.smooth((now - G.festStart) / 2.5);
      S.fest = k;
      B.fountain.power = k;
      A.setAmb && A.started && A.setAmb(k);
    }

    leaderStep(dt);
    if (G.festOn) {
      // 行列が楕円の輪いっぱいに広がるよう、列の間かくを調整
      const rows = Math.ceil((N - 1) / G.cols) + 1;
      const a = W.RX, b = W.RZ;
      const perim = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
      const tgt = B.clamp((perim * 0.86) / rows, 1.2, 1.9);
      G.rowGap += (tgt - G.rowGap) * Math.min(1, dt * 0.6);
    }
    for (const p of G.dancers) {
      p.offset = p.r1 * 0.2;
      p.stride = 0;
      p.th += angDiff(Math.PI + Math.sin(now * 0.5 + p.seed) * 0.5, p.th) * Math.min(1, dt * 2);
    }
    const spread = Math.min(0.42, 0.034 * (N - 1));
    A.jitter = Math.min(0.022, 0.0011 * N);
    for (let i = 0; i < G.members.length; i++) {
      const m = G.members[i];
      m.offset = m.r1 * spread + 0.05 * Math.sin(now * 0.37 + m.seed) * Math.min(1, N / 6);
      if (i === 0) {
        m.offset = 0;
        m.stride = B.clamp(m.speed * A.SPB, 0, 0.85);
        continue;
      }
      const s = slotFor(i);
      const maxV = m.state === 'join' ? 2.6 : 2.0;
      const d = moveToward(m, s.x, s.z, maxV, dt, s.th);
      if (m.state === 'join' && d < 0.5) m.state = 'band';
    }
    // 待つ人・入ってくる人
    for (const p of G.waiting) {
      p.offset = p.r1 * 0.3;
      p.stride = 0;
      p.th += angDiff(faceSpot(p.spot), p.th) * Math.min(1, dt * 3);
    }
    for (let i = G.entering.length - 1; i >= 0; i--) {
      const p = G.entering[i];
      const d = moveToward(p, p.spot.x, p.spot.z, 1.5, dt, faceSpot(p.spot));
      if (d < 0.2) {
        p.state = 'wait';
        G.entering.splice(i, 1);
        G.waiting.push(p);
      }
    }
    for (let i = G.refill.length - 1; i >= 0; i--) {
      if (G.time > G.refill[i].t) {
        if (!G.refill[i].s.who) placeWaiter(G.refill[i].s, true);
        G.refill.splice(i, 1);
      }
    }
    for (let i = G.spawnQ.length - 1; i >= 0; i--) {
      if (G.time > G.spawnQ[i].t) {
        const p = G.spawnQ[i].p;
        G.spawnQ.splice(i, 1);
        joinBand(p, true);
        if (G.festOn) A.flourish(p.inst, false);
      }
    }
    // ジャンプ・ひとふしの減衰
    for (const p of G.members.concat(G.waiting, G.entering, G.dancers)) {
      p.hopV -= 9.8 * dt;
      p.hop += p.hopV * dt;
      if (p.hop < 0) {
        p.hop = 0;
        p.hopV = 0;
      }
      p.fl = Math.max(0, p.fl - dt * 1.3);
      p.bounceT = beat * Math.PI + p.offset * Math.PI;
    }
    // 風船
    for (let i = G.balloonQ.length - 1; i >= 0; i--) {
      if (G.time > G.balloonQ[i].t) {
        const q = G.balloonQ[i];
        B.balloons.add(q.x, 1.3, q.z);
        G.balloonQ.splice(i, 1);
      }
    }
    if (G.festOn) {
      balT -= dt;
      if (balT < 0) {
        balT = B.rr(2, 4.5);
        const m = B.pick(G.members);
        B.balloons.add(m.x + 0.3, m.look.h + 0.4, m.z);
      }
      confT -= dt;
      if (confT < 0) {
        confT = B.rr(6, 10);
        const l = B.pick(S.lamps);
        B.confetti.burst(l.x, 3.9, l.z, 60, 1);
      }
    }
    // 音の位置（行進がまわると音も動く）
    panT -= dt;
    if (panT < 0 && A.started) {
      panT = 0.4;
      const sum = {}, cnt = {};
      for (const m of G.members) {
        sum[m.inst] = (sum[m.inst] || 0) + m.x;
        cnt[m.inst] = (cnt[m.inst] || 0) + 1;
      }
      for (const k in sum) A.setPan(k, (sum[k] / cnt[k] / (W.RX + 2)) * 0.7);
    }
    B.fountain.update(dt, now);
    B.confetti.update(dt);
    B.balloons.update(dt, now);
    B.bunting.update(dt);
    B.pigeons.update(dt, now, G.members);
    B.sparkles.update(dt);
  }

  // ---- 描画
  const drawList = [];
  function render() {
    const t = G.time, beat = G.beat;
    const dpr = cam.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S.drawSky(ctx, t);
    ctx.drawImage(S.layer, 0, 0, cam.w, cam.h);
    S.drawCloudShadows(ctx, t);
    B.confetti.drawGround(ctx);

    // 影（重なっても濃くならないよう別キャンバスで）
    shX.setTransform(dpr * 0.5, 0, 0, dpr * 0.5, 0, 0);
    shX.clearRect(0, 0, cam.w, cam.h);
    shX.fillStyle = '#000';
    for (const tr of S.trees) B.treeShadow(shX, tr);
    B.fountainShadow(shX);
    const ppl = G.members.concat(G.waiting, G.entering, G.dancers);
    for (const p of ppl) {
      p.yDraw = p.hop;
      B.personShadow(shX, p);
    }
    for (const pg of B.pigeons.list) B.pigeons.shadow(shX, pg);
    for (const l of S.lamps) {
      const dl = 3.7;
      shX.beginPath();
      const a = B.proj(l.x, 0, l.z), b = B.proj(l.x + B.SHADOW[0] * dl, 0, l.z + B.SHADOW[1] * dl);
      shX.lineWidth = Math.max(1, a[3] * 0.12);
      shX.strokeStyle = '#000';
      shX.moveTo(a[0], a[1]);
      shX.lineTo(b[0], b[1]);
      shX.stroke();
    }
    ctx.globalAlpha = 0.17 + 0.17 * S.fest;
    ctx.drawImage(shC, 0, 0, cam.w, cam.h);
    ctx.globalAlpha = 1;

    // 待っている人の足もとの光の輪（拍に合わせて）
    if (!G.festReq) {
      const fr = ((beat % 1) + 1) % 1;
      const pulse = Math.exp(-fr * 3);
      for (const p of G.waiting) {
        ctx.fillStyle = `rgba(255,236,150,${0.18 + 0.3 * pulse})`;
        B.groundEllipse(ctx, p.x, p.z, 0.55 + 0.08 * pulse, 0, 0, 0.55 + 0.08 * pulse);
        ctx.fill();
      }
    }
    if (G.drag && G.drag.w) {
      const k = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.3 * k})`;
      ctx.lineWidth = 3;
      B.groundEllipse(ctx, G.drag.w.X, G.drag.w.Z, 0.6 + 0.15 * k, 0, 0, 0.6 + 0.15 * k);
      ctx.stroke();
    }

    // 奥から手前へ
    drawList.length = 0;
    for (const tr of S.trees) drawList.push({ d: B.proj(tr.x, 0, tr.z, P)[2], k: 0, o: tr });
    for (const l of S.lamps) drawList.push({ d: B.proj(l.x, 0, l.z, P)[2], k: 1, o: l });
    for (const b of S.benches) drawList.push({ d: B.proj(b.x, 0, b.z, P)[2], k: 2, o: b });
    drawList.push({ d: B.proj(0, 0, 0, P)[2], k: 3, o: null });
    for (const p of ppl) {
      B.proj(p.x, 0, p.z, P);
      if (P[0] < -150 || P[0] > cam.w + 150 || P[1] < -50 || P[1] > cam.h + P[3] * 2.5) continue;
      drawList.push({ d: P[2], k: 4, o: p });
    }
    for (const pg of B.pigeons.list) drawList.push({ d: B.proj(pg.x, 0, pg.z, P)[2] - 0.01, k: 5, o: pg });
    for (const b of B.balloons.list) drawList.push({ d: B.proj(b.x, 0, b.z, P)[2] - 0.5, k: 6, o: b });
    drawList.sort((a, b) => b.d - a.d);
    for (const it of drawList) {
      switch (it.k) {
        case 0: B.drawTree(ctx, it.o, t); break;
        case 1: B.drawLamp(ctx, it.o, t); break;
        case 2: B.drawBench(ctx, it.o); break;
        case 3: B.drawFountain(ctx, t); break;
        case 4: drawPersonHop(it.o, beat, t); break;
        case 5: B.pigeons.draw(ctx, it.o, t); break;
        case 6: B.balloons.draw(ctx, it.o, t); break;
      }
    }
    B.bunting.draw(ctx, t);
    B.confetti.drawAir(ctx);
    S.drawLight(ctx);
    B.sparkles.draw(ctx);
    drawHint(t);
  }
  function drawPersonHop(p, beat, t) {
    if (p.hop > 0) {
      ctx.save();
      B.jacobian(p.x, 0, p.z, B._J || (B._J = new Float64Array(6)));
      ctx.translate(0, B._J[4] * p.hop);
      B.drawPerson(ctx, p, beat, t);
      ctx.restore();
    } else B.drawPerson(ctx, p, beat, t);
  }

  // ---- 「さわってね」の手（文字なし）
  function drawHint(t) {
    if (G.festReq) return;
    const idle = t - G.lastTap;
    const wait = G.taps ? 9 : 3;
    if (idle < wait || !G.waiting.length) return;
    // いちばん画面の中央下に近い人
    let tgt = null, bd = 1e9;
    for (const p of G.waiting) {
      const b = B.personBox(p);
      const d = Math.abs(b.x - cam.w / 2) + Math.abs(b.y - cam.h) * 0.5;
      if (d < bd) {
        bd = d;
        tgt = b;
      }
    }
    if (!tgt) return;
    const cyc = ((idle - wait) % 2.6) / 2.6;
    const ap = B.smooth(cyc / 0.3);
    const press = cyc > 0.38 && cyc < 0.55 ? Math.sin(((cyc - 0.38) / 0.17) * Math.PI) : 0;
    const fade = cyc > 0.85 ? 1 - (cyc - 0.85) / 0.15 : Math.min(1, cyc / 0.1);
    const tx = tgt.x, ty = (tgt.top + tgt.y) / 2;
    const S2 = Math.max(46, Math.min(cam.w, cam.h) * 0.09);
    const x = tx + (1 - ap) * S2 * 1.5, y = ty + (1 - ap) * S2 * 1.8 + press * S2 * 0.12;
    if (cyc > 0.45) {
      const k = (cyc - 0.45) / 0.55;
      ctx.strokeStyle = `rgba(255,245,190,${(1 - k) * 0.9})`;
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(tx, ty, S2 * (0.25 + k * 0.7), 0, B.TAU);
      ctx.stroke();
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.scale(S2 / 100, S2 / 100);
    // 人さし指をのばした手
    ctx.fillStyle = '#ffe0c4';
    ctx.strokeStyle = '#a36a4a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.quadraticCurveTo(-9, -8, 0, -8);
    ctx.quadraticCurveTo(9, -8, 9, 0);
    ctx.lineTo(9, 46);
    ctx.quadraticCurveTo(20, 38, 28, 46);
    ctx.quadraticCurveTo(36, 44, 40, 54);
    ctx.quadraticCurveTo(50, 52, 52, 64);
    ctx.lineTo(52, 96);
    ctx.quadraticCurveTo(50, 122, 24, 124);
    ctx.lineTo(4, 124);
    ctx.quadraticCurveTo(-22, 120, -28, 96);
    ctx.lineTo(-36, 70);
    ctx.quadraticCurveTo(-38, 58, -26, 60);
    ctx.lineTo(-9, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(-2, 4, 4, 8, 0, 0, B.TAU);
    ctx.fill();
    ctx.restore();
  }

  function frame() {
    update();
    render();
    requestAnimationFrame(frame);
  }

  // 起動
  resize();
  B.pigeons.init(9);
  window.addEventListener('resize', () => {
    clearTimeout(G._rt);
    G._rt = setTimeout(resize, 150);
  });
  requestAnimationFrame(frame);
})();
