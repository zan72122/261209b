'use strict';
// ---------------------------------------------------------------
//  ゲーム本体：沈み込み → 跳躍 → 雲へ
// ---------------------------------------------------------------
(function () {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let DPR = 1;
  const base = { F: 1000, camY: 1.9, pitch: 0, focus0: 1.4 };
  const DIST = 7.5;
  const DMAX = Tramp.DMAX;

  // 端末が重いときは自動で解像度を下げる
  let dprScale = 1;
  function resize() {
    const dm = Math.min(2, window.devicePixelRatio || 1);
    DPR = Math.max(Math.min(1, dm), dm * dprScale);
    const W = Math.max(200, window.innerWidth), H = Math.max(200, window.innerHeight);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    Cam.W = W; Cam.H = H; Cam.cx = W / 2; Cam.cy = H / 2; Cam.dpr = DPR;
    base.F = Math.min(W * DIST / 4.1, H * DIST / 3.95);
    const tgt = H > W * 1.1 ? 0.62 : 0.57;
    base.pitch = Math.atan((1.15 - base.camY) / DIST) + Math.atan(((tgt - 0.5) * H) / base.F);
    base.focus0 = base.camY + DIST * Math.tan(base.pitch);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- 高さの対応表（沈み込み → 跳ぶ高さ） ----------
  const HT = [[0.1, 0.12], [0.2, 0.35], [0.3, 0.75], [0.4, 1.5], [0.5, 2.9], [0.6, 5.4], [0.7, 12], [0.8, 36], [0.88, 110], [0.935, Sky.CLOUD_ALT]];
  const CLOUD_D = 0.935;
  function heightFor(d) {
    if (d >= CLOUD_D) return Sky.CLOUD_ALT;
    if (d <= HT[0][0]) return HT[0][1] * Math.max(0, d) / HT[0][0];
    for (let i = 0; i < HT.length - 1; i++) {
      const a = HT[i], b = HT[i + 1];
      if (d <= b[0]) { const t = (d - a[0]) / (b[0] - a[0]); return Math.exp(lerp(Math.log(a[1]), Math.log(b[1]), t)); }
    }
    return Sky.CLOUD_ALT;
  }
  function depthForHeight(h) {
    if (h <= HT[0][1]) return HT[0][0] * h / HT[0][1];
    for (let i = 0; i < HT.length - 1; i++) {
      const a = HT[i], b = HT[i + 1];
      if (h <= b[1]) { const t = (Math.log(h) - Math.log(a[1])) / (Math.log(b[1]) - Math.log(a[1])); return lerp(a[0], b[0], t); }
    }
    return CLOUD_D;
  }
  const CAPS = [0.62, 0.8, 1.0];

  // ---------- 状態 ----------
  const S = {
    time: 0, state: 'stand', st: 0,
    D: 0.05, Dv: 0, wob: 0,
    alt: 0, vel: 0, jumpH: 0, jumpT: 1, jumpK: 0, cloud: false, hangDone: false, hangDur: 2.4,
    launchD: 0, launchDur: 0.15, landD: 0, landDur: 0.3, landH: 0,
    level: 0, firstInput: -1, everCloud: false, cloudCount: 0,
    finger: false, fy0: 0, ft0: 0, fmove: 0, fDepth: 0, release: false, releaseTarget: 0,
    pressBase: 0, idleHop: 5, lastInput: -100, hint: -1, hintCount: 0, demo: 0,
    zoom: 0, shake: 0, camAlt: 0,
    blinkT: 2, blink: 0,
    hair: [0.25, 0.25], hairV: [0, 0],
    sparkle: 0, flash: 0,
  };
  const P = { crouch: 0, stretch: 0, spread: 0, air: false, armA: [0.12, 0.12], elbow: [0.1, 0.1], armBack: 0, breath: 0, eyes: 'normal', mouth: 'smile', blink: 0, look: 0, hair: [0.25, 0.25], tilt: 0 };
  const PT = { crouch: 0, stretch: 0, spread: 0, armA: [0.12, 0.12], elbow: [0.1, 0.1], armBack: 0, tilt: 0 };

  function cap() {
    let lv = S.level;
    if (!S.everCloud && (S.time > 42 || (S.firstInput >= 0 && S.time - S.firstInput > 30))) lv = 2;
    return CAPS[lv];
  }

  // ---------- 入力 ----------
  let pid = null;
  function onDown(e) {
    e.preventDefault();
    Sound.init();
    if (pid !== null) return;
    pid = e.pointerId;
    S.finger = true; S.fy0 = e.clientY; S.ft0 = S.time; S.fmove = 0; S.fDepth = 0; S.release = false;
    S.lastInput = S.time;
    if (S.firstInput < 0) S.firstInput = S.time;
    S.hint = -1; S.demo = 0;
    if (S.state === 'stand') { S.state = 'press'; S.st = 0; S.pressBase = S.D / DMAX; }
  }
  function onMove(e) {
    if (e.pointerId !== pid) return;
    e.preventDefault();
    const dy = e.clientY - S.fy0;
    S.fmove = Math.max(S.fmove, Math.abs(dy));
    const range = Math.max(Cam.H * 0.13, Math.min(Cam.H * 0.3, (Cam.H - S.fy0) * 0.85)) * (cap() >= 1 && !S.everCloud ? 0.8 : 1);
    const u = sat(dy / range);
    S.fDepth = cap() * (1 - (1 - u) * (1 - u));
    S.lastInput = S.time;
  }
  function onUp(e) {
    if (e.pointerId !== pid) return;
    pid = null;
    S.finger = false; S.lastInput = S.time;
    const tap = S.time - S.ft0 < 0.35 && S.fmove < 14;
    if (S.state === 'press') {
      const d = S.D / DMAX;
      const target = Math.max(d, S.fDepth, S.pressBase);
      if (tap && target < 0.24) { S.state = 'tapdip'; S.st = 0; }
      else if (target > 0.13) { S.release = true; S.releaseTarget = target; }
      else { S.state = 'tapdip'; S.st = 0; }
    } else if (S.state === 'air' && tap) {
      Sound.giggle();
    }
  }
  canvas.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp, { passive: false });
  window.addEventListener('pointercancel', onUp, { passive: false });
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // ---------- 草のかけら ----------
  const bits = [];
  const BITCOLS = [[96, 150, 64], [128, 176, 82], [150, 190, 96], [112, 96, 70]];
  function spawnBits(n, power, low) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, r = 0.2 + Math.random() * 0.9;
      const sp = (0.8 + Math.random() * 1.6) * power;
      bits.push({ x: Math.cos(a) * r, y: 0.04, z: Math.sin(a) * r, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.8, vy: (low ? 0.4 : 1.2) * power * (0.5 + Math.random()),
        life: 1.2 + Math.random() * 0.8, ang: Math.random() * 6, spin: (Math.random() - 0.5) * 18, c: BITCOLS[(Math.random() * BITCOLS.length) | 0], len: 0.02 + Math.random() * 0.025 });
    }
    if (bits.length > 160) bits.splice(0, bits.length - 160);
  }
  function updateBits(dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life -= dt;
      if (b.life <= 0) { bits.splice(i, 1); continue; }
      b.vy -= 6 * dt; b.vx *= Math.exp(-dt * 1.5); b.vz *= Math.exp(-dt * 1.5);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.ang += b.spin * dt;
      if (b.y < 0.01) { b.y = 0.01; b.vy = 0; b.vx *= 0.5; b.vz *= 0.5; b.spin *= 0.5; }
    }
  }
  function drawBits(ctx) {
    ctx.lineCap = 'round';
    for (const b of bits) {
      proj(b.x, b.y, b.z);
      if (_P.z < 0.5) continue;
      const L = b.len * _P.s;
      ctx.strokeStyle = cs(b.c, Math.min(1, b.life * 2));
      ctx.lineWidth = Math.max(1, 0.006 * _P.s);
      ctx.beginPath(); ctx.moveTo(_P.x - Math.cos(b.ang) * L, _P.y - Math.sin(b.ang) * L); ctx.lineTo(_P.x + Math.cos(b.ang) * L, _P.y + Math.sin(b.ang) * L); ctx.stroke();
    }
  }

  // ---------- 跳躍 ----------
  function startLaunch(d, auto) {
    S.state = 'launch'; S.st = 0; S.launchD = d; S.launchDur = 0.09 + 0.1 * d;
    Sound.boing(d);
    if (d > 0.42) Garden.scareBirds();
    if (d > 0.5) spawnBits(Math.round(10 + d * 26), 0.6 + d, false);
    if (!auto && d >= 0.3) S.level = Math.min(2, S.level + 1);
    S.autoJump = !!auto;
  }
  function startFlight(d) {
    const H = heightFor(d);
    S.cloud = d >= CLOUD_D - 1e-3;
    S.jumpH = H;
    S.jumpT = H <= 3 ? 2 * Math.sqrt(2 * H / 9.8) : 1.565 + 1.25 * Math.log(H / 3);
    if (S.cloud) S.jumpT = 8.4;
    S.jumpK = H > 4 ? Math.log(1 + H / 4) : 0;
    S.state = 'air'; S.st = 0; S.hangDone = false;
    S.hangDur = S.everCloud ? 1.8 : 2.8;
    S.Dv = -(Math.PI / 2) * S.launchD * DMAX / S.launchDur * 0.55;
  }
  function altAt(t) {
    const u = t / (S.jumpT / 2) - 1, p = Math.max(0, 1 - u * u);
    if (S.jumpH <= 4) return S.jumpH * p;
    return 4 * (Math.exp(S.jumpK * p) - 1);
  }
  function startLand() {
    const dl = Math.min(0.95, depthForHeight(S.jumpH) * 0.92 + 0.02);
    S.state = 'land'; S.st = 0; S.landD = dl; S.landDur = 0.24 + 0.34 * dl; S.landH = S.jumpH;
    Sound.land(dl);
    if (dl > 0.45) { Garden.scareBirds(); S.shake = 0.06 * dl; spawnBits(Math.round(dl * 30), 0.5 + dl, true); }
    if (S.cloud) { S.level = 1; }
  }

  // ---------- 更新 ----------
  function update(dt) {
    S.time += dt; S.st += dt;
    const t = S.time;
    let matFree = false;

    switch (S.state) {
      case 'stand': {
        // その場で小さくはずむ
        const bob = 0.012 * (0.5 + 0.5 * Math.sin(t * 2.6)) + 0.006 * Math.sin(t * 5.1);
        let target = 0.05 + bob;
        // ヒントのデモ：手に合わせて少し沈む
        if (S.hint >= 0) {
          const h = S.hint;
          const k = h < 0.45 ? 0 : h < 1.4 ? sstep(0.45, 1.4, h) : h < 1.6 ? 1 : 0;
          target += k * 0.2 * DMAX;
          if (h >= 1.6 && S.demo === 0) { S.demo = 1; startLaunch(0.26, true); }
        }
        S.D += (target - S.D) * (1 - Math.exp(-dt * 12));
        S.idleHop -= dt;
        if (S.idleHop <= 0 && S.hint < 0) { S.idleHop = 5 + Math.random() * 4; startLaunch(0.17 + Math.random() * 0.05, true); }
        break;
      }
      case 'press': {
        S.pressBase = Math.max(0, S.pressBase - dt * 0.22);
        const tgt = S.release ? S.releaseTarget : Math.max(S.fDepth, S.pressBase);
        const prev = S.D;
        S.D += (tgt * DMAX - S.D) * (1 - Math.exp(-dt * 16));
        const d = S.D / DMAX;
        if (d > 0.55) S.D += Math.sin(t * 70) * 0.0025 * d;
        if (d > 0.82 && Math.random() < dt * 9) spawnBits(1, 0.5, true);
        Sound.setStretch(d, Math.abs(S.D - prev) > 0.0004);
        if (Math.random() < Math.abs(S.D - prev) * 40) Sound.creak(d);
        if (S.release && Math.abs(tgt - d) < 0.03) { S.release = false; Sound.setStretch(0, false); startLaunch(Math.max(d, 0.14)); }
        break;
      }
      case 'tapdip': {
        const u = S.st / 0.09;
        S.D = lerp(S.D, 0.25 * DMAX, sat(u));
        if (u >= 1) startLaunch(0.25);
        break;
      }
      case 'launch': {
        const u = sat(S.st / S.launchDur);
        S.D = S.launchD * DMAX * Math.cos(u * Math.PI / 2);
        if (u >= 1) startFlight(S.launchD);
        break;
      }
      case 'air': {
        matFree = true;
        if (S.cloud && !S.hangDone && S.st >= S.jumpT / 2) { S.state = 'hang'; S.st = 0; S.hangDone = true; onCloud(); break; }
        const a0 = S.alt;
        S.alt = altAt(Math.min(S.st, S.jumpT));
        S.vel = (S.alt - a0) / Math.max(dt, 1e-3);
        if (S.st >= S.jumpT) { S.alt = 0; startLand(); }
        break;
      }
      case 'hang': {
        matFree = true;
        const u = sat(S.st / S.hangDur);
        S.alt = S.jumpH + 0.34 * Math.sin(u * Math.PI) * (1 - 0.15 * u);
        S.vel = 0;
        const hand = Tramp.HF + S.alt + Child.handHeight(P);
        Sky.pokeTarget(0.2, hand, 0.4, 0.9 * Math.sin(u * Math.PI) + 0.2);
        if (u >= 1) { S.state = 'air'; S.st = S.jumpT / 2; }
        break;
      }
      case 'land': {
        const u = S.st / S.landDur;
        S.D = S.landD * DMAX * Math.sin(Math.min(1, u) * Math.PI);
        if (S.finger && u >= 0.5) { S.state = 'press'; S.st = 0; S.pressBase = S.landD; S.fDepth = Math.min(S.fDepth, cap()); break; }
        if (u >= 1) {
          const nd = S.landD * 0.5;
          if (nd < 0.13) { S.state = 'stand'; S.st = 0; S.idleHop = 3 + Math.random() * 3; }
          else { S.launchD = nd; S.launchDur = 0.12; startFlight(nd); Sound.hop(); }
        }
        break;
      }
    }
    if (matFree) {
      // 子どもが離れている間、膜は自由に振動
      const w = TAU * 3.1, z = 0.11;
      S.Dv += (-w * w * S.D - 2 * z * w * S.Dv) * dt;
      S.D += S.Dv * dt;
    } else if (S.state !== 'air') {
      S.alt = S.state === 'hang' ? S.alt : 0;
    }
    S.wob *= Math.exp(-dt * 3);

    // ヒント（しばらく触られないとき）
    const idle = S.time - S.lastInput;
    const waitHint = S.hintCount === 0 ? 3.2 : S.firstInput < 0 ? 7 : 11;
    if (S.state === 'stand' && S.hint < 0 && idle > waitHint && S.time > 2.5) { S.hint = 0; S.demo = 0; S.hintCount++; S.lastInput = S.time; }
    if (S.hint >= 0) { S.hint += dt; if (S.hint > 2.4) S.hint = -1; }

    updatePose(dt);
    updateCamera(dt);
    Garden.updateBirds(dt);
    updateBits(dt);
    Garden.updateButterfly(t);
    Sound.update(dt, S.alt);
    Sound.setWind(sat(Math.abs(S.vel) / 60) * sstep(5, 40, S.alt) + sstep(200, 590, S.alt) * 0.35);
    S.shake *= Math.exp(-dt * 6);
    S.flash *= Math.exp(-dt * 1.2);
    S.sparkle = Math.max(0, S.sparkle - dt);
  }

  function onCloud() {
    Sound.chime(); Sound.puff();
    S.flash = S.everCloud ? 0.4 : 0.9;
    S.sparkle = 2.6;
    if (!S.everCloud) { S.everCloud = true; S.firstCloudTime = S.time; }
    S.cloudCount++;
  }

  function updatePose(dt) {
    const t = S.time;
    const d = S.D / DMAX;
    let eyes = 'normal', mouth = 'smile';
    PT.spread = 0; PT.stretch = 0; PT.armBack = 0; PT.tilt = 0;
    P.air = false;
    switch (S.state) {
      case 'stand': case 'tapdip': {
        const ph = Math.sin(t * 2.6);
        PT.crouch = 0.04 + 0.05 * (0.5 + 0.5 * ph) + d * 0.6;
        PT.armA[0] = 0.16 + 0.04 * ph; PT.armA[1] = 0.16 - 0.04 * ph;
        PT.elbow[0] = PT.elbow[1] = 0.15;
        PT.tilt = Math.sin(t * 0.7) * 0.05;
        if (S.hint >= 0.35) { eyes = 'wide'; }
        break;
      }
      case 'press': {
        PT.crouch = clamp(d * 1.2, 0, 1);
        PT.armBack = sat(d * 1.3);
        PT.armA[0] = PT.armA[1] = 0.3 + 0.35 * d;
        PT.elbow[0] = PT.elbow[1] = -0.25 - 0.3 * d;
        eyes = d > 0.55 ? 'squint' : 'normal';
        mouth = d > 0.35 ? 'grin' : 'smile';
        break;
      }
      case 'launch': {
        const big = S.launchD > 0.35;
        PT.crouch = 0; PT.stretch = 1;
        PT.armA[0] = PT.armA[1] = big ? 2.75 : 1.2;
        PT.elbow[0] = PT.elbow[1] = 0.15;
        eyes = 'wide'; mouth = 'open';
        break;
      }
      case 'air': {
        P.air = true;
        const u = S.st / S.jumpT;
        const big = S.jumpH > 1.2;
        if (u < 0.42) {
          PT.stretch = 1; PT.crouch = 0;
          PT.armA[0] = PT.armA[1] = big ? 2.8 : 1.4;
          PT.elbow[0] = PT.elbow[1] = 0.12;
          eyes = 'wide'; mouth = 'open';
        } else if (u < 0.62) {
          PT.spread = big ? 0.75 : 0.25; PT.stretch = 0.5;
          PT.armA[0] = PT.armA[1] = big ? 2.2 : 1.6;
          PT.elbow[0] = PT.elbow[1] = 0.1;
          eyes = big ? 'happy' : 'wide'; mouth = 'laugh';
        } else if (u < 0.86) {
          PT.spread = 0.25; PT.stretch = 0.3;
          PT.armA[0] = 1.75 + 0.25 * Math.sin(t * 7); PT.armA[1] = 1.75 - 0.25 * Math.sin(t * 7);
          PT.elbow[0] = PT.elbow[1] = 0.2;
          eyes = 'wide'; mouth = big ? 'open' : 'laugh';
        } else {
          PT.crouch = 0.3; PT.spread = 0;
          PT.armA[0] = PT.armA[1] = 1.1;
          PT.elbow[0] = PT.elbow[1] = 0.3;
          eyes = 'wide'; mouth = 'open';
        }
        if (S.finger) { PT.crouch = Math.max(PT.crouch, 0.35); }
        break;
      }
      case 'hang': {
        P.air = true;
        PT.stretch = 0.8; PT.spread = 0.25;
        PT.armA[0] = 2.55 + 0.05 * Math.sin(t * 3); PT.armA[1] = 2.95 + 0.06 * Math.sin(t * 2.4);
        PT.elbow[0] = 0.25; PT.elbow[1] = 0.05;
        PT.tilt = -0.06;
        eyes = 'happy'; mouth = 'laugh';
        break;
      }
      case 'land': {
        const u = sat(S.st / S.landDur);
        PT.crouch = clamp(d * 1.25, 0.15, 1);
        PT.armA[0] = PT.armA[1] = 0.9 + 0.5 * Math.sin(u * Math.PI);
        PT.elbow[0] = PT.elbow[1] = 0.3;
        eyes = S.landH > 30 ? 'happy' : 'normal'; mouth = S.landH > 3 ? 'laugh' : 'smile';
        break;
      }
    }
    const k = 1 - Math.exp(-dt * (S.state === 'launch' ? 30 : S.state === 'press' ? 22 : 11));
    P.crouch += (PT.crouch - P.crouch) * k;
    P.stretch += (PT.stretch - P.stretch) * k;
    P.spread += (PT.spread - P.spread) * k;
    P.armBack += (PT.armBack - P.armBack) * k;
    P.tilt += (PT.tilt - P.tilt) * k * 0.5;
    for (let i = 0; i < 2; i++) { P.armA[i] += (PT.armA[i] - P.armA[i]) * k; P.elbow[i] += (PT.elbow[i] - P.elbow[i]) * k; }
    P.eyes = eyes; P.mouth = mouth;
    P.breath = t * 2.2;
    P.look = Math.sin(t * 0.37) * 0.8;
    // まばたき
    S.blinkT -= dt;
    if (S.blinkT < 0) { S.blink = 0.13; S.blinkT = 2 + Math.random() * 3.5; }
    S.blink = Math.max(0, S.blink - dt);
    P.blink = S.blink > 0 ? 1 : 0;
    // おさげの揺れ（見かけの重力と空気抵抗）
    let hairT;
    if (S.state === 'air' || S.state === 'hang') hairT = clamp(1.15 - S.vel * 0.06, 0.15, 2.55);
    else hairT = 0.22 + Math.max(0, S.Dv) * 0.0;
    if (S.state === 'launch') hairT = 0.05;
    for (let i = 0; i < 2; i++) {
      const tg = hairT + (i ? 0.04 : -0.02) + Math.sin(t * 1.3 + i) * 0.04;
      S.hairV[i] += ((tg - S.hair[i]) * 60 - S.hairV[i] * 7) * dt;
      S.hair[i] += S.hairV[i] * dt;
    }
    P.hair[0] = S.hair[0]; P.hair[1] = S.hair[1];
  }

  function feetY() {
    if (S.state === 'air' || S.state === 'hang') return Tramp.HF + S.alt;
    return Tramp.centerY(S.D);
  }

  function updateCamera(dt) {
    const fy = feetY();
    const alt = Math.max(0, fy - Tramp.HF);
    const press = (S.state === 'press' || S.state === 'tapdip') ? S.D / DMAX : 0;
    S.zoom += (press - S.zoom) * (1 - Math.exp(-dt * 5));
    const pitch = base.pitch - 0.24 * sstep(1.2, 40, alt) + 0.2 * sstep(150, 570, alt);
    const follow = sstep(0.25, 2.2, alt);
    const childC = fy + 0.62 - 0.25 * sstep(8, 120, alt) + 0.3 * sstep(300, 590, alt);
    const focus = lerp(base.focus0, Math.max(base.focus0, childC), follow);
    Cam.pitch = pitch;
    Cam.F = base.F * (1 + 0.08 * S.zoom);
    Cam.y = focus - DIST * Math.tan(pitch) - 0.12 * S.zoom + Math.sin(S.time * 47) * S.shake;
    Cam.x = Math.sin(S.time * 39) * S.shake * 0.5;
    Cam.z = -DIST;
    camSync();
  }

  // ---------- 描画 ----------
  const rayTex = (function () {
    const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'), rng = rngOf(5);
    for (let i = 0; i < 10; i++) {
      const a0 = 0.22 + i * 0.12 + (rng() - 0.5) * 0.06, w = 0.025 + rng() * 0.05;
      g.fillStyle = 'rgba(255,248,222,' + (0.18 + rng() * 0.2).toFixed(2) + ')';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a0) * S * 1.6, Math.sin(a0) * S * 1.6); g.lineTo(Math.cos(a0 + w) * S * 1.6, Math.sin(a0 + w) * S * 1.6); g.fill();
    }
    const small = makeCanvas(40, 40); small.getContext('2d').drawImage(c, 0, 0, 40, 40);
    const out = makeCanvas(S, S), og = out.getContext('2d');
    og.imageSmoothingQuality = 'high'; og.drawImage(small, 0, 0, S, S);
    og.globalCompositeOperation = 'destination-in';
    const rg = og.createRadialGradient(0, 0, 0, 0, 0, S * 1.3);
    rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    og.fillStyle = rg; og.fillRect(0, 0, S, S);
    return out;
  })();
  const flock = [];
  for (let i = 0; i < 7; i++) flock.push({ ox: (i % 4) * 2.2 + Math.random(), oy: Math.floor(i / 2) * 1.3 + Math.random(), ph: Math.random() * 6 });

  function drawFlock(ctx, t) {
    const cx = -60 + ((t * 7) % 120), cy = 42, cz = 34;
    for (const b of flock) {
      proj(cx + b.ox, cy + b.oy + Math.sin(t * 1.3 + b.ph) * 0.4, cz + b.ox * 0.3);
      if (_P.z < 1) continue;
      const k = 0.35 * _P.s;
      if (k < 1.2 || _P.x < -20 || _P.x > Cam.W + 20 || _P.y < -20 || _P.y > Cam.H + 20) continue;
      const f = Math.sin(t * 13 + b.ph);
      ctx.strokeStyle = 'rgba(40,40,48,0.85)'; ctx.lineWidth = Math.max(1, k * 0.12); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(_P.x - k, _P.y - f * k * 0.5); ctx.quadraticCurveTo(_P.x - k * 0.4, _P.y - k * 0.2, _P.x, _P.y);
      ctx.quadraticCurveTo(_P.x + k * 0.4, _P.y - k * 0.2, _P.x + k, _P.y - f * k * 0.5);
      ctx.stroke();
    }
  }

  function drawChildShadow(ctx) {
    if (!(S.state === 'air' || S.state === 'hang')) return;
    const fy = feetY();
    if (fy > 16) return;
    const sx = SHADOW_DX * (fy + 0.4), sz = SHADOW_DZ * (fy + 0.4);
    if (Math.hypot(sx, sz) < Tramp.Rf + 0.1) return;
    const pts = [];
    const rx = 0.24 + fy * 0.02, rz = 0.18 + fy * 0.015;
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; pts.push([sx + Math.cos(a) * rx, 0, sz + Math.sin(a) * rz]); }
    fillPoly(ctx, pts, cs([20, 40, 10], 0.3 * (1 - fy / 16)));
  }

  function drawChildAt(ctx) {
    const fy = feetY();
    proj(0, fy, 0);
    const s = _P.s;
    Child.draw(ctx, _P.x, _P.y, s, P);
  }

  function drawHint(ctx) {
    if (S.hint < 0) return;
    const h = S.hint;
    // 指先は女の子の頭のてっぺんにふれて、いっしょに押し下げる
    const K = Child.skeleton(P);
    const fy = feetY();
    proj(0.02, fy + K.headY + 0.118, 0);
    const s = _P.s;
    let x = _P.x, y = _P.y;
    const lift = h > 1.55 ? sstep(1.55, 2.1, h) : 0;
    const appear = h < 0.3 ? sstep(0, 0.3, h) : 1;
    y -= (1 - appear) * 0.35 * s + lift * 0.45 * s;
    const a = Math.min(appear, 1 - lift);
    if (h > 0.3 && h < 0.75) {
      const r = (h - 0.3) / 0.45;
      ctx.strokeStyle = cs([255, 255, 255], 0.75 * (1 - r)); ctx.lineWidth = Math.max(2, 0.012 * s);
      ctx.beginPath(); ctx.ellipse(x, y, (0.05 + 0.12 * r) * s, (0.025 + 0.06 * r) * s, 0, 0, TAU); ctx.stroke();
    }
    drawHand(ctx, x, y, Math.max(0.55, 0.0036 * s), a);
  }
  function drawHand(ctx, x, y, sc, a) {
    if (a <= 0.01) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(-0.12); ctx.globalAlpha = a * 0.95;
    const shapes = (g) => {
      // 人さし指（指先が原点）
      g.beginPath(); g.roundRect(-8, -50, 16, 52, 8); g.fill();
      // にぎった中指・薬指・小指
      g.beginPath(); g.roundRect(4, -58, 16, 30, 8); g.fill();
      g.beginPath(); g.roundRect(17, -60, 15, 28, 7.5); g.fill();
      g.beginPath(); g.roundRect(29, -62, 13, 26, 6.5); g.fill();
      // 手のひら
      g.beginPath(); g.roundRect(-12, -96, 54, 50, 14); g.fill();
      // 親指
      g.save(); g.translate(-10, -66); g.rotate(0.55); g.beginPath(); g.roundRect(-8, -4, 15, 32, 7.5); g.fill(); g.restore();
      // 手首
      g.beginPath(); g.roundRect(-6, -122, 44, 34, 10); g.fill();
    };
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.save(); ctx.translate(6, 7); shapes(ctx); ctx.restore();
    ctx.fillStyle = 'rgba(80,70,100,0.55)';
    ctx.save(); ctx.scale(1.05, 1.03); ctx.translate(-0.6, 0.4); shapes(ctx); ctx.restore();
    const g = ctx.createLinearGradient(-20, -120, 40, 0);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ebe6f2');
    ctx.fillStyle = g; shapes(ctx);
    ctx.strokeStyle = 'rgba(110,100,130,0.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(4, -20); ctx.moveTo(-4, -36); ctx.lineTo(4, -36); ctx.moveTo(12, -46); ctx.lineTo(18, -46); ctx.moveTo(24, -48); ctx.lineTo(30, -48); ctx.stroke();
    ctx.restore();
  }

  function drawOverlays(ctx) {
    // 雲の中：手のまわりのもや
    if (S.state === 'hang' || (S.state === 'air' && S.cloud && S.alt > Sky.CLOUD_ALT - 20)) {
      const fy = feetY();
      const hand = fy + Child.handHeight(P);
      const spr = Sky.puffSprites();
      const k = S.state === 'hang' ? Math.sin(sat(S.st / S.hangDur) * Math.PI) : sat((S.alt - (Sky.CLOUD_ALT - 20)) / 20) * 0.5;
      for (let i = 0; i < 6; i++) {
        const ax = Math.sin(i * 2.1 + S.time * 0.6) * 0.35 + (i % 3 - 1) * 0.25 + 0.05;
        const ay = hand + 0.12 + Math.cos(i * 1.7 + S.time * 0.5) * 0.12 + (i > 5 ? 0.25 : 0);
        proj(ax, ay, -0.2 + (i % 2) * 0.1);
        const r = (0.16 + (i % 4) * 0.04) * _P.s;
        ctx.globalAlpha = (0.42 - (i % 3) * 0.1) * k;
        ctx.drawImage(spr[i % 2], _P.x - r, _P.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
    }
    // 光の筋（太陽は左手前）
    const sun = S.state === 'hang' ? Math.sin(sat(S.st / S.hangDur) * Math.PI) : 0;
    const rays = Math.max(sun, S.flash * 0.6) * sstep(400, 590, Cam.y);
    if (rays > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = rays * 0.85;
      const sz = Math.max(Cam.W, Cam.H) * 1.25;
      ctx.drawImage(rayTex, -Cam.W * 0.08, -Cam.H * 0.1, sz, sz);
      ctx.restore();
    }
    // 雲にふれた瞬間のきらめき（太陽光の反射）
    if (S.sparkle > 0) {
      const fy = feetY();
      const hand = fy + Child.handHeight(P);
      const k = Math.min(1, S.sparkle / 1.2);
      for (let i = 0; i < 14; i++) {
        const ang = i / 14 * TAU + S.time * 0.4;
        const rr = 0.35 + ((S.time * 0.6 + i * 0.37) % 1) * 1.1;
        proj(Math.cos(ang) * rr + 0.1, hand + Math.sin(ang) * rr * 0.6 + 0.1, -0.3);
        const r = (2 + (i % 3) * 1.5) * Math.min(1.6, Cam.H / 600);
        const g = ctx.createRadialGradient(_P.x, _P.y, 0, _P.x, _P.y, r * 3);
        g.addColorStop(0, cs([255, 255, 255], 0.9 * k)); g.addColorStop(1, 'rgba(255,255,240,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(_P.x, _P.y, r * 3, 0, TAU); ctx.fill();
      }
    }
    if (S.flash > 0.01) {
      ctx.fillStyle = cs([255, 255, 255], S.flash * 0.35);
      ctx.fillRect(0, 0, Cam.W, Cam.H);
    }
    // 太陽に雲がかかる（ときどき少し暗くなる）
    const dim = 0.085 * sstep(0.6, 0.76, vnoise1(S.time * 0.045 + 3.3)) * (1 - sstep(60, 200, Cam.y));
    if (dim > 0.003) { ctx.fillStyle = cs([28, 44, 84], dim); ctx.fillRect(0, 0, Cam.W, Cam.H); }
    // 周辺減光
    const r0 = Math.min(Cam.W, Cam.H) * 0.45;
    const vg = ctx.createRadialGradient(Cam.W / 2, Cam.H / 2, r0, Cam.W / 2, Cam.H / 2, Math.max(Cam.W, Cam.H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,40,0.22)');
    ctx.fillStyle = vg;
    // 中央の透明な円は塗らない
    ctx.beginPath(); ctx.rect(0, 0, Cam.W, Cam.H); ctx.arc(Cam.W / 2, Cam.H / 2, r0 - 1, 0, TAU);
    ctx.fill('evenodd');
  }

  const PROF = {};
  function pf(name, f) {
    if (window.__skip && window.__skip[name]) return;
    if (!window.__prof) { f(); return; }
    const t0 = performance.now(); f(); PROF[name] = (PROF[name] || 0) + performance.now() - t0;
  }
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const t = S.time;
    pf('sky', () => { Sky.drawSky(ctx); Sky.drawMountains(ctx); });
    pf('farGround', () => Town.drawFarGround(ctx));
    pf('clouds', () => { pf('cloudsFar', () => Sky.drawClouds(ctx, t)); pf('target', () => Sky.drawTarget(ctx, t)); });
    const low = Cam.y < 320;
    if (low) {
      pf('nearGround', () => Town.drawNearGround(ctx, t));
      pf('lawn', () => { Garden.drawLawn(ctx, t); Tramp.drawShadow(ctx, S.D); drawChildShadow(ctx); });
      pf('tufts', () => Garden.drawTufts(ctx, t, -1.1, 99, 0));
    }
    const list = [];
    if (low) { Town.collectNear(list, t); Garden.collect(list, t); }
    list.push({ n: 'tramp', d: depthOf(0, 0.8, 0), f: (c) => {
      proj(0, Tramp.HF, -Tramp.Rf);
      const trampVisible = _P.y - 2.2 * _P.s < Cam.H + 50 && _P.z > 0.5;
      if (trampVisible) Tramp.draw(c, S.D, S.wob, drawChildAt, S.shake * 10);
      else drawChildAt(c);
    } });
    if (low) list.push({ d: depthOf(0, 0, -1.7), f: (c) => Garden.drawTufts(c, t, -99, -1.1, 0) });
    if (low && bits.length) list.push({ d: depthOf(0, 0.8, 0) - 0.05, f: (c) => drawBits(c) });
    list.push({ d: depthOf(0, 40, 34), f: (c) => drawFlock(c, t) });
    list.sort((a, b) => b.d - a.d);
    pf('objects', () => { for (const it of list) { if (it.n) pf(it.n, () => it.f(ctx)); else it.f(ctx); } });
    pf('overlays', () => { drawOverlays(ctx); drawHint(ctx); });
  }

  // ---------- ループ ----------
  let last = performance.now();
  const perf = { cpu: 10, gap: 16.7, t: 0 };
  function adapt(gapMs, cpuMs) {
    if (window.__fixedDpr || gapMs > 250) return;   // 裏に回っていた間は数えない
    perf.cpu += (cpuMs - perf.cpu) * 0.06;
    perf.gap += (gapMs - perf.gap) * 0.06;
    perf.t += gapMs / 1000;
    if (perf.t > 2.5 && (perf.cpu > 21 || perf.gap > 40) && DPR > 1.01) {
      dprScale *= 0.8; resize();
      perf.t = 0; perf.cpu = 10; perf.gap = 16.7;
    }
  }
  function frame(now) {
    const gap = now - last;
    const dt = Math.min(0.05, Math.max(0, gap / 1000));
    last = now;
    update(dt);
    const t0 = performance.now();
    render();
    adapt(gap, performance.now() - t0);
    Town.stepTextures(8);
    requestAnimationFrame(frame);
  }

  Sky.init();
  Garden.init();
  Town.startTextures();
  camSync();
  requestAnimationFrame((n) => { last = n; frame(n); });

  // テスト用の窓口（画面には何も出さない）
  window.__b13 = { get DPR() { return DPR; }, PROF, bench: (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) render(); return (performance.now() - t0) / n; }, S, P, Cam, heightFor, texturesDone: () => Town.texturesDone(), stepTextures: (ms) => Town.stepTextures(ms) };
})();
