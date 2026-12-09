'use strict';
// ゲームの進行・入力・カメラ・描画のまとめ
(function () {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const R = G.R;
  const view = {
    W: 1, H: 1, S: 100, dpr: 1, camX: -1, camY: 1.4, wx0: -6, wx1: 6, sunX: 0, sunY: 0,
    world(c, pf, pfy) {
      pf = pf === undefined ? 1 : pf; pfy = pfy === undefined ? 1 : pfy;
      const S = this.S, d = this.dpr;
      c.setTransform(S * d, 0, 0, -S * d, (this.W / 2 - this.camX * pf * S) * d, (this.H / 2 + this.camY * pfy * S) * d);
    },
    screen(c) { c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); },
    toScreen(px, py) { return [this.W / 2 + (px - this.camX) * this.S, this.H / 2 - (py - this.camY) * this.S]; },
    toWorld(sx, sy) { return [this.camX + (sx - this.W / 2) / this.S, this.camY - (sy - this.H / 2) / this.S]; },
  };

  function resize() {
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    view.W = window.innerWidth; view.H = window.innerHeight;
    cv.width = Math.round(view.W * view.dpr); cv.height = Math.round(view.H * view.dpr);
    const land = view.W >= view.H;
    view.S = Math.min(view.W / (land ? 8.6 : 6.2), view.H / 4.6);
  }
  window.addEventListener('resize', resize);
  resize();

  ENV.init(); ENV.initProps(); CRIT.init();

  // ---------- 登場人物 ----------
  const LOOKS = [
    { H: 1.07, skin: '#f6d3b8', hair: '#3b2a20', style: 'pony', shirt: '#ef7d8f', bottom: 'skirt', bottomColor: '#4f6fa8', sock: '#ffffff', shoe: '#e8546a' },
    { H: 1.13, skin: '#efc9a8', hair: '#2a211c', style: 'cap', cap: '#2f6fd0', shirt: '#f5c83c', bottom: 'shorts', bottomColor: '#2c3e66', sock: '#ffffff', shoe: '#3a6ee0' },
    { H: 1.04, skin: '#f8d9c0', hair: '#5a3a24', style: 'pigtail', shirt: '#86cf84', bottom: 'skirt', bottomColor: '#78c07a', sock: '#fff6d0', shoe: '#f0a33a' },
    { H: 1.10, skin: '#e9bf9b', hair: '#1f1a17', style: 'short', shirt: '#f08a3c', stripes: '#fff3e0', bottom: 'shorts', bottomColor: '#6b5a48', sock: '#ffffff', shoe: '#5b5b5b' },
    { H: 1.06, skin: '#f3cfb2', hair: '#2d2420', style: 'bob', shirt: '#a89be0', longSleeve: true, bottom: 'pants', bottomColor: '#8c8f99', shoe: '#d65a8a' },
  ];
  const ball = { s: G.readyS(0), v: 0, rot: 0, x: 0, y: 0, sq: 0, sqv: 0, mode: 'path', seq: null };
  function syncBall() { if (ball.mode === 'path') { const p = G.pathAt(ball.s); ball.x = p.x; ball.y = p.y; } }
  syncBall();
  const kids = LOOKS.map((l, i) => new Kid(l, -30 - i, 1.1));
  const avatar = kids[0];
  avatar.active = true; avatar.audible = true;
  avatar.x = ball.x - R - 0.34 * avatar.sc; avatar.z = 0; avatar.tx = avatar.x; avatar.tz = 0;
  avatar.setMode('push');
  const friends = kids.slice(1);

  const game = {
    t: 0, phase: 'setup', ph: 0, step: 0, round: 1,
    sunOn: false, sunT: 0, sun: 0,
    idle: 0, queued: false, pushers: [avatar], waiting: [], arrived: 0,
    attempts: 0, fails: 0, failsSinceWait: 0, push: null, acc: 0,
    rolledBackSnd: false, firstSuccessT: -1, hint: null, hintA: 0, hintT: 0,
    ripples: [], chirpT: 3, overStopT: 0, cheerDone: false,
  };
  window.__game = { game, ball, kids, view, G };

  const SLOTZ = { 1: [0.0], 2: [0.45, -0.45], 3: [0.55, 0, -0.55], 4: [0.62, 0.21, -0.21, -0.62], 5: [0.68, 0.34, 0, -0.34, -0.68] };
  function assignSlots() {
    const n = game.pushers.length;
    const zs = SLOTZ[Math.min(5, n)];
    game.pushers.forEach((k, i) => { k.slotZ = zs[i]; });
  }
  assignSlots();
  function setPhase(p) { game.phase = p; game.ph = 0; }

  function nextRiserAhead(x) {
    for (const st of G.steps) if (st.X > x - 0.1) return st.X;
    return 1e9;
  }
  // 押す位置（大玉の後ろ）
  function slotFor(k, side) {
    const rz = Math.sqrt(Math.max(0.02, R * R - k.slotZ * k.slotZ));
    if (side === -1) return [ball.x + rz + 0.34 * k.sc, k.slotZ];
    let x = ball.x - rz - 0.34 * k.sc;
    const gk = G.treadIndex(ball.x);
    const tr = G.treads[gk];
    // 大玉と同じ段にいるなら、段の内側に
    if (G.treadIndex(k.x) >= gk || game.phase !== 'shove') {
      if (x < tr.x0 + 0.13 && gk > 0 && game.phase !== 'shove' && game.phase !== 'back') x = Math.max(x, tr.x0 + 0.13);
    }
    const Xa = nextRiserAhead(ball.x);
    if (k.x < Xa) x = Math.min(x, Xa - 0.2);
    return [x, k.slotZ];
  }
  function waitSpot(i) {
    const sp = [[-1.75, 1.12], [-2.4, -1.05], [-2.95, 0.85], [-3.45, -0.35]][i % 4];
    let x = ball.x + sp[0];
    return [x, sp[1]];
  }

  // ---------- 友だちの登場・参加 ----------
  function arrive(k) {
    if (k.active) return;
    k.active = true; k.audible = true;
    const left = view.toWorld(0, 0)[0] - G.KX * 1.1 - 0.9;
    k.x = Math.min(left, ball.x - 4); k.z = 1.1;
    for (const st of G.steps) if (k.x > st.X - 0.25 && k.x < st.X + 0.15) k.x = st.X - 0.3;
    k.y = G.groundY(k.x);
    k.setMode('wait'); k.eager = 1; k.speed = 2.6;
    k.arrivedT = game.t;
    game.waiting.push(k);
    game.arrived++;
    game.failsSinceWait = 0;
  }
  function join(k) {
    // ひと押しの最中は、終わってから加わる（途中で人数が変わらないように）
    if (game.phase !== 'setup' && game.phase !== 'ready') {
      if (!k.pendingJoin) { k.pendingJoin = true; if (window.SND) SND.giggle(); }
      return;
    }
    k.pendingJoin = false;
    const i = game.waiting.indexOf(k);
    if (i >= 0) game.waiting.splice(i, 1);
    if (game.pushers.indexOf(k) < 0) game.pushers.push(k);
    k.setMode('push'); k.act = 'hold'; k.speed = 2.8; k.faceWant = 1;
    assignSlots();
    if (window.SND) { SND.join(); SND.giggle(); }
    if (game.phase === 'ready') setPhase('setup');
  }

  function requestPush() {
    if (game.phase === 'ready' || game.phase === 'setup') game.queued = true;
    else if (game.phase === 'summitIdle' || (game.phase === 'summit' && game.ph > 1.5)) setPhase('descPrep');
  }

  function allInSlot(side) {
    for (const k of game.pushers) {
      const [sx, sz] = slotFor(k, side);
      if (k.hop || Math.abs(k.x - sx) > 0.09 || Math.abs(k.z - sz) > 0.12 || k.mode !== 'push') return false;
    }
    return true;
  }

  function startWeather() {
    if (game.sunOn) return;
    game.sunOn = true; game.firstSuccessT = game.t;
    if (window.SND) SND.sunrise();
    setTimeout(() => CRIT.scatter(), 350);
  }

  // ---------- 下り（大玉が段をはねて下りる） ----------
  function buildDescent() {
    const seq = [];
    const Y = k => G.treads[k].Y + R;
    seq.push({ type: 'roll', x0: ball.x, x1: G.steps[3].X + 0.05, y: Y(4), T: Math.max(0.6, (ball.x - G.steps[3].X) / 1.3) });
    const land = [[9.3, 3], [7.65, 3], [5.85, 2], [4.15, 2], [2.25, 1], [0.6, 1], [-1.2, 0], [-2.6, 0], [-3.5, 0]];
    let px = G.steps[3].X + 0.05, py = Y(4);
    land.forEach(([x, k], i) => {
      const dy = Y(k) - py, dx = x - px;
      const vx = i < 7 ? 2.6 : 1.9;
      const T = Math.abs(dx) / vx;
      seq.push({ type: 'hop', x0: px, y0: py, x1: x, y1: Y(k), T, vy: (dy + 0.5 * 9.8 * T * T) / T, vol: i < 7 ? 1 : 0.5 - (i - 7) * 0.2 });
      px = x; py = Y(k);
    });
    seq.push({ type: 'roll', x0: px, x1: -4.4, y: Y(0), T: 1.4 });
    ball.mode = 'script'; ball.seq = seq; ball.segI = 0; ball.segT = 0;
  }
  function updateScript(dt) {
    const sg = ball.seq[ball.segI];
    if (!sg) return true;
    ball.segT += dt;
    const u = Math.min(1, ball.segT / sg.T);
    const ox = ball.x;
    if (sg.type === 'roll') {
      const e = sg === ball.seq[0] ? u * u : 1 - (1 - u) * (1 - u);
      ball.x = G.lerp(sg.x0, sg.x1, e); ball.y = sg.y;
    } else {
      const tt = ball.segT;
      ball.x = G.lerp(sg.x0, sg.x1, u);
      ball.y = sg.y0 + sg.vy * Math.min(tt, sg.T) - 0.5 * 9.8 * Math.min(tt, sg.T) ** 2;
    }
    ball.rot -= (ball.x - ox) / R;
    if (u >= 1) {
      if (sg.type === 'hop') { ball.sq = 0.06 * Math.max(0.3, sg.vol); ball.sqv = 0; if (window.SND) SND.boing(Math.max(0.25, sg.vol)); }
      ball.segI++; ball.segT = 0;
      if (ball.segI >= ball.seq.length) return true;
    }
    return false;
  }

  // ---------- 1フレームの更新 ----------
  function update(dt) {
    game.t += dt; game.ph += dt; game.idle += dt;
    if (game.sunOn) game.sunT = Math.min(1, game.sunT + dt / 4.2);
    game.sun = G.smooth(game.sunT);
    if (window.SND) SND.setSun(game.sun);
    const need = game.step < 4 ? G.NEED[game.step] : 0;
    const n = game.pushers.length;

    // 大玉のつぶれ（ばね）
    ball.sqv += (-ball.sq * 180 - ball.sqv * 12) * dt;
    ball.sq += ball.sqv * dt;

    switch (game.phase) {
      case 'setup': {
        for (const k of game.pushers) { k.act = 'hold'; k.faceWant = 1; }
        if (allInSlot(1)) {
          const target = G.readyS(game.step);
          const ds = target - ball.s;
          const sp = Math.min(0.75, Math.abs(ds) * 2.2 + 0.05);
          const mv = Math.sign(ds) * Math.min(Math.abs(ds), sp * dt);
          ball.s += mv; ball.rot -= mv / R; ball.v = 0;
          if (Math.abs(target - ball.s) < 0.0005) { ball.s = target; setPhase('ready'); }
        }
        break;
      }
      case 'ready': {
        for (const k of game.pushers) k.act = 'hold';
        if (game.queued && allInSlot(1)) {
          game.queued = false;
          setPhase('sei');
          if (window.SND) SND.beat(false);
        }
        break;
      }
      case 'sei': {
        for (const k of game.pushers) k.act = 'sei';
        if (game.ph >= 0.48) {
          setPhase('shove');
          if (window.SND) SND.beat(true);
          game.push = { F: n * G.forcePer[game.step], t: 0, step: game.step };
          game.attempts++;
          game.rolledBackSnd = false;
          game.kinkHit = false;
          game.acc = 0;
        }
        break;
      }
      case 'shove': {
        const st = G.steps[game.step];
        game.acc += dt;
        while (game.acc >= G.DT) {
          game.acc -= G.DT;
          const ds = G.physStep(ball, G.DT, game.push, false);
          ball.rot -= ds / R;
          game.push.t += G.DT;
        }
        if (!game.kinkHit && ball.s >= st.kinkS) { game.kinkHit = true; if (window.SND) SND.thud(0.6); }
        const onArc = ball.s >= st.kinkS;
        for (const k of game.pushers) k.act = game.push.t < G.TP ? 'shove' : (onArc ? 'strain' : 'hold');
        if (ball.v < -0.05 && !game.rolledBackSnd && ball.s > st.kinkS - 0.05) {
          game.rolledBackSnd = true;
          if (window.SND) SND.rollback();
        }
        if (game.rolledBackSnd) for (const k of game.pushers) k.act = 'back';
        if (ball.s >= st.topS) {
          game.push = null;
          setPhase('over');
          for (const k of game.pushers) { k.setMode('cheer'); k.tx = k.x; k.tz = k.z; }
          if (window.SND) SND.success(game.step);
          if (!game.sunOn) startWeather();
          game.cheerDone = false;
        } else if (game.push.t > G.TP + 0.4 && ball.v <= 0 && ball.s < st.kinkS) {
          game.push = null;
          game.fails++;
          if (game.waiting.length) game.failsSinceWait++;
          setPhase('back');
        }
        break;
      }
      case 'back': {
        game.acc += dt;
        while (game.acc >= G.DT) {
          game.acc -= G.DT;
          const ds = G.physStep(ball, G.DT, null, true);
          ball.rot -= ds / R;
        }
        for (const k of game.pushers) k.act = 'back';
        if (ball.v === 0 && game.ph > 0.7) {
          setPhase('setup');
          // 1人で押せなかったら、友だちがかけつける
          if (game.round === 1 && game.arrived === 0) arrive(friends[0]);
          if (game.failsSinceWait >= 2 && game.waiting.length && n < need) join(game.waiting[0]);
        }
        break;
      }
      case 'over': {
        game.acc += dt;
        while (game.acc >= G.DT) {
          game.acc -= G.DT;
          const ds = G.physStep(ball, G.DT, null, false);
          ball.rot -= ds / R;
        }
        const X = G.steps[game.step].X;
        if (game.ph > 1.15 && !game.cheerDone) {
          game.cheerDone = true;
          for (const k of game.pushers) { k.setMode('push'); k.act = 'hold'; }
        }
        if (ball.v === 0) {
          // 段の際で止まったら、少しだけ奥へ転がす
          const minS = G.sAtX(X + (game.step === 3 ? 2.2 : 1.35));
          if (ball.s < minS && game.ph > 0.3) { const mv = Math.min(minS - ball.s, 0.6 * dt); ball.s += mv; ball.rot -= mv / R; }
          else if (game.ph > 1.3) {
            game.step++;
            if (game.step >= 4) { setPhase('summit'); }
            else {
              setPhase('setup');
              if (game.round === 1 && game.arrived < game.step + 1) arrive(friends[game.arrived]);
            }
          }
        }
        break;
      }
      case 'summit': {
        if (game.ph < dt * 1.5) {
          if (window.SND) SND.fanfare();
          kids.forEach(k => { if (k.active) { k.setMode('cheer'); } });
        }
        const offs = [[-1.45, 0.95], [-1.25, -0.95], [1.3, 1.0], [1.55, -0.85], [-1.9, 0.1]];
        kids.forEach((k, i) => {
          if (!k.active) return;
          if (k.mode !== 'cheer') k.setMode('cheer');
          k.tx = Math.max(ball.x + offs[i][0], G.steps[3].X + 0.35); k.tz = offs[i][1]; k.speed = 2.2;
          k.faceWant = k.tx < ball.x ? 1 : -1;
        });
        if (game.ph > 4.2) { setPhase('summitIdle'); kids.forEach(k => { if (k.active) k.setMode('free'); }); game.idle = Math.min(game.idle, 0.5); }
        break;
      }
      case 'summitIdle': {
        kids.forEach(k => { if (k.active) k.faceWant = k.x < ball.x ? 1 : -1; });
        if (game.idle > 8) setPhase('descPrep');
        break;
      }
      case 'descPrep': {
        if (game.ph < dt * 1.5) {
          game.pushers = kids.filter(k => k.active);
          assignSlots();
          for (const k of game.pushers) { k.setMode('push'); k.act = 'hold'; k.faceWant = -1; k.speed = 2.4; }
        }
        for (const k of game.pushers) k.faceWant = -1;
        if ((allInSlot(-1) && game.ph > 0.6) || game.ph > 4) { setPhase('descSei'); if (window.SND) SND.beat(false); }
        break;
      }
      case 'descSei': {
        for (const k of game.pushers) k.act = 'sei';
        if (game.ph > 0.48) {
          if (window.SND) SND.beat(true);
          for (const k of game.pushers) k.act = 'shove';
          buildDescent();
          setPhase('descent');
        }
        break;
      }
      case 'descent': {
        const done = updateScript(dt);
        kids.forEach((k, i) => {
          if (!k.active) return;
          if (game.ph < 0.7) { k.act = 'shove'; return; }
          if (k.mode !== 'cheer' && k.mode !== 'free') k.setMode(game.ph < 1.4 ? 'cheer' : 'free');
          if (game.ph > 1.4 && k.mode === 'cheer') k.setMode('free');
          k.speed = 3.0;
          k.tx = Math.max(ball.x + 1.3 + i * 0.45, -3.2 + i * 0.4); k.tz = [0.9, -0.8, 0.5, -0.4, 1.2][i];
        });
        if (done) newRound();
        break;
      }
    }
    syncBall();

    // ---------- 子どもたちの目標 ----------
    for (const k of game.pushers) {
      if (k.mode === 'push') {
        const side = (game.phase === 'descPrep' || game.phase === 'descSei') ? -1 : 1;
        const [sx, sz] = slotFor(k, side);
        k.goto(sx, sz, k.speed);
        k.pushInfo = { bx: ball.x, by: ball.y };
        if (game.phase === 'over' && !game.cheerDone) k.goto(k.x, k.z);
      } else if (k.mode === 'cheer' && game.phase === 'over') {
        k.pushInfo = null;
      }
    }
    game.waiting.forEach((k, i) => {
      if (k.mode === 'dragged' || k.mode === 'fall') return;
      const [x, z] = waitSpot(i);
      k.goto(x, z, 2.6);
      k.faceWant = ball.x > k.x ? 1 : -1;
      k.eager = (game.hint === k || k.pendingJoin ? 1 : 0.4) + (n < need ? 0.4 : 0);
      if (k.mode !== 'wait') k.setMode('wait');
    });
    for (const k of kids) if (k.active) k.update(dt, ball);
    if (game.phase === 'setup' || game.phase === 'ready') {
      for (const k of game.waiting.slice()) if (k.pendingJoin && k.mode === 'wait') join(k);
    }

    // ---------- 自動で進む（放っておいても世界は動く） ----------
    if (game.round === 1 && game.arrived === 0 && game.t > 8.5 && (game.phase === 'ready' || game.phase === 'setup')) arrive(friends[0]);
    for (const k of game.waiting.slice()) {
      if (k.mode !== 'wait') continue;
      if (game.pushers.length < need && game.t - k.arrivedT > 11 && game.idle > 8 && (game.phase === 'setup' || game.phase === 'ready')) { join(k); break; }
    }
    if (!game.sunOn && game.t > 38) {
      if (game.waiting.length && game.pushers.length < need) join(game.waiting[0]);
      if (game.phase === 'ready' && game.pushers.length >= need) game.queued = true;
    }
    if (game.phase === 'ready' && !game.queued) {
      const lim = game.attempts === 0 ? 5 : 12;
      if (game.idle > lim && game.ph > 1.5) game.queued = true;
    }

    // ---------- ヒント（手の絵） ----------
    let h = null;
    if ((game.phase === 'ready' || game.phase === 'summitIdle') && game.idle > 3.2 && !pointers.size) {
      if (game.phase === 'ready' && game.pushers.length < need && game.waiting.length) {
        h = game.waiting.reduce((a, b) => (Math.abs(a.x - ball.x) < Math.abs(b.x - ball.x) ? a : b));
        if (h.mode !== 'wait' || !h.arrived()) h = null;
      } else h = 'ball';
    }
    if (h !== game.hint) { game.hint = h; game.hintT = 0; }
    game.hintT += dt;
    game.hintA += ((h ? 1 : 0) - game.hintA) * Math.min(1, dt * 4);

    CRIT.update(dt, ball, kids, game.sun, view);

    // 鳥の声
    game.chirpT -= dt;
    if (game.chirpT < 0) { if (window.SND) SND.chirp(0.4 + game.sun * 0.8); game.chirpT = (game.sunOn ? 3 : 7) + Math.random() * 5; }

    // ---------- カメラ ----------
    const land = view.W >= view.H;
    let fx = ball.x - (land ? 0.45 : 0.25);
    if (game.phase === 'descent') fx = ball.x + 0.4;
    const gy = Math.min(G.groundY(ball.x), ball.y - R);
    const vh = view.H / view.S;
    const fy = gy + vh * (land ? 0.2 : 0.12);
    const k = 1 - Math.exp(-dt * 1.8);
    view.camX += (fx - view.camX) * k;
    view.camY += (fy - view.camY) * k;
    view.wx0 = view.camX - view.W / 2 / view.S - 1.2;
    view.wx1 = view.camX + view.W / 2 / view.S + 0.6;

    for (const r of game.ripples) r.t += dt;
    game.ripples = game.ripples.filter(r => r.t < 0.8);
  }

  function newRound() {
    ball.mode = 'path';
    ball.s = G.sAtX(ball.x); ball.v = 0;
    game.round++; game.step = 0;
    game.pushers = [avatar];
    game.waiting = [];
    avatar.setMode('push'); avatar.faceWant = 1;
    assignSlots();
    friends.forEach(k => { if (k.active) { game.waiting.push(k); k.setMode('wait'); k.arrivedT = game.t; k.pendingJoin = false; } });
    setPhase('setup');
  }

  // ---------- 入力 ----------
  const pointers = new Map();
  function hitTest(sx, sy) {
    let best = null, bd = 1e9;
    const S = view.S;
    for (const k of game.waiting) {
      const c = k.center(); const p = view.toScreen(c[0], c[1]);
      const d = Math.hypot(p[0] - sx, p[1] - sy) / Math.max(48, 0.62 * S);
      if (d < 1 && d < bd) { bd = d; best = { type: 'friend', kid: k }; }
    }
    const bp = view.toScreen(ball.x, ball.y);
    const db = Math.hypot(bp[0] - sx, bp[1] - sy) / Math.max(60, (R + 0.3) * S);
    if (db < 1 && db < bd) { bd = db; best = { type: 'ball' }; }
    for (const k of game.pushers) {
      const c = k.center(); const p = view.toScreen(c[0], c[1]);
      const d = Math.hypot(p[0] - sx, p[1] - sy) / Math.max(44, 0.55 * S);
      if (d < 1 && d < bd) { bd = d; best = { type: 'ball' }; }
    }
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (window.SND) SND.unlock();
    game.idle = 0;
    const sx = e.clientX, sy = e.clientY;
    const hit = hitTest(sx, sy);
    const p = { sx, sy, hit, drag: false };
    pointers.set(e.pointerId, p);
    try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (hit && hit.type === 'ball') requestPush();
    else if (!hit) {
      game.ripples.push({ sx, sy, t: 0 });
      if (window.SND) SND.rustle();
    }
  });
  cv.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    game.idle = 0;
    if (p.hit && p.hit.type === 'friend') {
      const k = p.hit.kid;
      if (!p.drag && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 14 && k.mode === 'wait') {
        p.drag = true; k.setMode('dragged'); k.hop = null;
        if (window.SND) SND.giggle();
      }
      if (p.drag) {
        const w = view.toWorld(e.clientX, e.clientY);
        const z = k.z;
        const x = w[0] - G.KX * z;
        let y = w[1] + G.KZ * z - k.look.H * 0.72;
        y = Math.max(y, G.groundY(x) + 0.05);
        k.drag = { x, y, z };
      }
    }
  });
  function endPointer(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (p.hit && p.hit.type === 'friend') {
      const k = p.hit.kid;
      if (p.drag) {
        k.setMode('fall'); k.fallV = 0;
        for (const st of G.steps) if (k.x > st.X - 0.2 && k.x < st.X + 0.12) k.x = k.x < st.X - 0.04 ? st.X - 0.2 : st.X + 0.12;
        k.onLand = kk => join(kk);
      } else if (game.waiting.indexOf(k) >= 0) join(k);
    }
  }
  cv.addEventListener('pointerup', endPointer);
  cv.addEventListener('pointercancel', endPointer);
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ---------- 描画 ----------
  const depth = (x, y, z) => -G.KX * x + G.KZ * y + z;
  function render() {
    const sun = game.sun, t = game.t;
    view.screen(ctx);
    ctx.clearRect(0, 0, view.W, view.H);
    ENV.drawSky(ctx, view, sun, game.sunT, t);
    ENV.drawBackground(ctx, view, sun, t);
    view.world(ctx);
    const groups = [[], [], [], [], []];
    const top = [];
    for (const o of ENV.props) {
      const p = G.px(o.x, o.z);
      if (p < view.wx0 - 4 || p > view.wx1 + 4) continue;
      groups[o.k].push({ d: depth(o.x, o.y + 1, o.z), draw: () => ENV.drawProp(ctx, o, sun, t), shadow: () => ENV.propShadow(ctx, o, sun) });
    }
    const pulse = 0.5 + 0.5 * Math.sin(game.hintT * 5);
    for (const k of kids) {
      if (!k.active) continue;
      const glow = game.hint === k ? game.hintA * (0.5 + 0.5 * pulse) : 0;
      const item = { d: depth(k.x, (k.mode === 'dragged' ? G.groundY(k.x) : k.y) + 0.5, k.z), draw: () => k.draw(ctx, sun, glow), shadow: () => k.shadow(ctx, sun) };
      if (k.mode === 'dragged' || k.mode === 'fall') { top.push(item); groups[G.treadIndex(k.x)].push({ d: -99, draw: () => {}, shadow: item.shadow }); }
      else groups[G.treadIndex(k.x)].push(item);
    }
    const bk = G.treadIndex(ball.x);
    const bglow = game.hint === 'ball' ? game.hintA * (0.4 + 0.6 * pulse) : 0;
    groups[bk].push({ d: depth(ball.x, ball.y, 0), draw: () => BALLDRAW.draw(ctx, ball, sun, t, bglow), shadow: () => BALLDRAW.shadow(ctx, ball, G.groundY(ball.x), sun) });
    for (const p of CRIT.groundObjects()) {
      groups[G.treadIndex(p.x)].push({ d: depth(p.x, p.y + 0.1, p.z), draw: () => CRIT.drawPigeon(ctx, p, sun), shadow: () => CRIT.drawPigeonShadow(ctx, p) });
    }
    for (let k = 4; k >= 0; k--) {
      ENV.drawTread(ctx, k, view, sun, t);
      const tr = G.treads[k];
      ctx.save();
      const xa = Math.max(tr.x0, view.wx0 - 4), xb = Math.min(tr.x1, view.wx1 + 4);
      ENV.poly(ctx, [ENV.P(xa, tr.Y, G.ZF), ENV.P(xb, tr.Y, G.ZF), ENV.P(xb, tr.Y, G.ZN), ENV.P(xa, tr.Y, G.ZN)]);
      ctx.clip();
      for (const o of groups[k]) o.shadow && o.shadow();
      ctx.restore();
      ENV.drawBlades(ctx, view, sun, t, k);
      groups[k].sort((a, b) => a.d - b.d);
      for (const o of groups[k]) o.draw();
      ENV.drawWalls(ctx, k, view, sun);
    }
    for (const o of top) o.draw();
    CRIT.drawFlyers(ctx, sun);

    // ---------- 色調（くもり ↔ 晴れ） ----------
    view.screen(ctx);
    ctx.save();
    if (sun < 0.999) {
      ctx.globalCompositeOperation = 'saturation';
      ctx.globalAlpha = (1 - sun) * 0.42;
      ctx.fillStyle = 'hsl(0,0%,50%)'; ctx.fillRect(0, 0, view.W, view.H);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = (1 - sun) * 0.55;
      ctx.fillStyle = '#c3cad3'; ctx.fillRect(0, 0, view.W, view.H);
    }
    if (sun > 0.001) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = sun * 0.22;
      ctx.fillStyle = '#ffd9a0'; ctx.fillRect(0, 0, view.W, view.H);
    }
    ctx.restore();
    ENV.drawRays(ctx, view, sun, game.sunT, t);
    // 周辺減光
    const vg = ctx.createRadialGradient(view.W / 2, view.H * 0.55, Math.min(view.W, view.H) * 0.45, view.W / 2, view.H * 0.55, Math.hypot(view.W, view.H) * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(20,25,35,${0.22 - 0.08 * sun})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, view.W, view.H);
    // タップの波紋
    for (const r of game.ripples) {
      const u = r.t / 0.8;
      ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - u)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(r.sx, r.sy, 12 + u * 50, 5 + u * 18, 0, 0, 7); ctx.stroke();
    }
    drawHint();
  }

  // ヒントの手（指でトン）
  function drawHint() {
    if (game.hintA < 0.02 || !game.hint) return;
    let tp;
    if (game.hint === 'ball') tp = view.toScreen(ball.x + 0.05, ball.y + 0.1);
    else { const c = game.hint.center(); tp = view.toScreen(c[0], c[1] + 0.05); }
    const u = (game.hintT % 1.4) / 1.4;
    const press = u < 0.25 ? 0 : u < 0.4 ? (u - 0.25) / 0.15 : u < 0.55 ? 1 : Math.max(0, 1 - (u - 0.55) / 0.25);
    const s = Math.max(40, Math.min(view.W, view.H) * 0.085);
    const a = game.hintA * 0.9;
    if (u > 0.38 && u < 0.95) {
      const v = (u - 0.38) / 0.57;
      ctx.strokeStyle = `rgba(255,255,255,${a * (1 - v)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(tp[0], tp[1], s * (0.2 + v * 0.7), 0, 7); ctx.stroke();
    }
    ctx.save();
    ctx.translate(tp[0] + s * 0.12, tp[1] + s * 0.18 - press * s * 0.16 + (1 - press) * s * 0.05);
    ctx.rotate(-0.35);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fbe3cf'; ctx.strokeStyle = 'rgba(120,80,60,0.75)'; ctx.lineWidth = Math.max(2, s * 0.045);
    ctx.lineJoin = 'round';
    const f = s;
    ctx.beginPath();
    // 人さし指
    ctx.moveTo(-0.09 * f, 0.55 * f);
    ctx.lineTo(-0.09 * f, 0.05 * f);
    ctx.arc(0, 0.05 * f, 0.09 * f, Math.PI, 0);
    ctx.lineTo(0.09 * f, 0.45 * f);
    // 曲げた指
    ctx.arc(0.18 * f, 0.47 * f, 0.085 * f, Math.PI, 0.2);
    ctx.arc(0.34 * f, 0.52 * f, 0.08 * f, Math.PI, 0.25);
    ctx.arc(0.48 * f, 0.6 * f, 0.075 * f, Math.PI * 1.05, 0.3);
    ctx.quadraticCurveTo(0.6 * f, 1.0 * f, 0.3 * f, 1.12 * f);
    ctx.quadraticCurveTo(-0.05 * f, 1.18 * f, -0.12 * f, 0.95 * f);
    // 親指
    ctx.quadraticCurveTo(-0.32 * f, 0.72 * f, -0.3 * f, 0.62 * f);
    ctx.quadraticCurveTo(-0.24 * f, 0.5 * f, -0.09 * f, 0.62 * f);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.ellipse(0, 0.04 * f, 0.05 * f, 0.035 * f, 0, 0, 7); ctx.fill();
    ctx.restore();
  }

  // ---------- ループ ----------
  let last = performance.now();
  // 最初のカメラ位置
  update(0.001);
  view.camX = ball.x - 0.45; view.camY = G.groundY(ball.x) + view.H / view.S * 0.2;
  function frame(now) {
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.05) dt = 0.05;
    if (!window.__game.paused) { if (dt > 0) update(dt); render(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // テスト用：時間を早送り
  window.__game.step = function (sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) update(1 / 60); render(); };
  window.__game.tapBall = function () { game.idle = 0; requestPush(); };
  window.__game.tapFriend = function () { if (game.waiting[0]) { game.idle = 0; join(game.waiting[0]); } };
})();
