'use strict';
// 進行と配置
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const TUG = 1.1; // ぬいぐるみが「せーの」で引く周期（秒）

const G = {
  W: 0, H: 0, dpr: 1, S: 0, portrait: false, t: 0,
  win: null, glass: null, sill: null, zone: null, ft: 0, floorY: 0, curtainW: 0, sillMin: 0, sillMax: 0,
  cupR: [40, 56, 140], plushH: 120,
  cups: [], marks: [], plush: [], puffs: [], pointers: new Map(),
  team: { cup: null, lastGirl: -99, waiting: false, invite: false, since: 0 },
  tugT: 0, tug: 0,
  popCount: 0, firstPopAt: null, lastPopAt: null, bigDone: false, bigAt: null,
  flash: 0, shake: 0, sun: 1, lastInput: -99, touched: false,
  dir: { wakeAt: null, wakeCup: null, demo: false, rabbitAt: null, dogAt: null, nextFetch: 24, hintT: 2.5, hintCup: null, inviteAt: 99, nextInvite: 0 },
  giant: null, bear: null, dprCap: 2,
};

G.panOf = x => clamp(x / G.W * 2 - 1, -1, 1) * 0.7;
G.syncUV = c => { c.u = (c.x - G.glass.x) / G.glass.w; c.v = (c.y - G.glass.y) / G.glass.h; };

function tugCurve(ph) {
  if (ph < 0.15) return smooth(ph / 0.15);
  if (ph < 0.5) return 1;
  if (ph < 0.7) return 1 - smooth((ph - 0.5) / 0.2);
  return 0;
}

// ---------- 配置 ----------
function layout() {
  const W = G.W = window.innerWidth, H = G.H = window.innerHeight;
  G.dpr = Math.min(window.devicePixelRatio || 1, G.dprCap);
  cv.width = Math.round(W * G.dpr); cv.height = Math.round(H * G.dpr);
  const S = G.S = Math.min(W, H);
  const portrait = G.portrait = H > W * 1.05;
  const mx = portrait ? W * 0.075 : W * 0.1;
  const top = portrait ? H * 0.07 : H * 0.085;
  const sillTop = portrait ? H * 0.78 : H * 0.76;
  const ft = G.ft = clamp(S * 0.026, 9, 24);
  G.win = { x: mx, y: top, w: W - 2 * mx, h: sillTop - top };
  G.glass = { x: G.win.x + ft, y: G.win.y + ft, w: G.win.w - 2 * ft, h: G.win.h - ft * 1.2 };
  const depth = clamp(S * 0.05, 16, 42), front = clamp(S * 0.032, 10, 26);
  G.sill = { top: sillTop, depth, front, x0: G.win.x - S * 0.04, x1: G.win.x + G.win.w + S * 0.04 };
  G.floorY = Math.max(sillTop + depth + front + S * 0.12, H * 0.93);
  G.curtainW = S * (portrait ? 0.11 : 0.13);
  G.sillMin = G.win.x + S * 0.03; G.sillMax = G.win.x + G.win.w - S * 0.03;
  G.plushH = clamp(S * 0.21, 74, 170);
  const inset = Math.max(4, (G.win.x - S * 0.07 + G.curtainW + S * 0.03) - G.glass.x);
  G.zone = { x0: G.glass.x + inset + 4, x1: G.glass.x + G.glass.w - inset - 4, y0: G.glass.y + 6, y1: sillTop - G.plushH * 0.8 };
  const zw = G.zone.x1 - G.zone.x0, zh = G.zone.y1 - G.zone.y0;
  const U = Math.min(zw, zh * 1.1);
  const small = clamp(U * 0.095, 34, 66);
  G.cupR = [small, small * 1.4, Math.max(small * 2, Math.min(U * 0.33, zh * 0.42))];
}

function clampToZone(c) {
  const z = G.zone, R = c.R;
  c.x = z.x1 - z.x0 > 2 * R ? clamp(c.x, z.x0 + R, z.x1 - R) : (z.x0 + z.x1) / 2;
  c.y = z.y1 - z.y0 > 2 * R ? clamp(c.y, z.y0 + R, z.y1 - R) : (z.y0 + z.y1) / 2;
}

function relax(iter) {
  const list = G.cups.filter(c => c.onGlass());
  const gap = G.S * 0.02;
  for (let k = 0; k < iter; k++) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      const min = a.R + b.R + gap;
      if (d < min) {
        if (d < 0.01) { dx = 1; dy = 0.3; d = Math.hypot(dx, dy); }
        const push = min - d;
        const wa = a.tier === 2 ? 0.08 : 1, wb = b.tier === 2 ? 0.08 : 1, ws = wa + wb;
        a.x -= dx / d * push * wa / ws; a.y -= dy / d * push * wa / ws;
        b.x += dx / d * push * wb / ws; b.y += dy / d * push * wb / ws;
      }
    }
    for (const c of list) clampToZone(c);
  }
  for (const c of list) G.syncUV(c);
}

function clearance(x, y, R, ignore) {
  let m = Infinity;
  for (const c of G.cups) {
    if (c === ignore || !c.onGlass()) continue;
    m = Math.min(m, dist(x, y, c.x, c.y) - c.R - R);
  }
  return m;
}

function findSpot(x, y, R, ignore) {
  const z = G.zone;
  const cl = (px, py) => [clamp(px, z.x0 + R, z.x1 - R), clamp(py, z.y0 + R, z.y1 - R)];
  const [bx, by] = cl(x, y);
  if (clearance(bx, by, R, ignore) >= 4) return { x: bx, y: by, ok: true };
  for (let ring = 1; ring <= 10; ring++) {
    for (let a = 0; a < 14; a++) {
      const ang = a / 14 * TAU + ring * 0.7;
      const [px, py] = cl(x + Math.cos(ang) * ring * R * 0.5, y + Math.sin(ang) * ring * R * 0.5);
      if (clearance(px, py, R, ignore) >= 4) return { x: px, y: py, ok: true };
    }
  }
  return { x: bx, y: by, ok: false };
}

const SEEDS_L = { 2: [[0.5, 0.5]], 1: [[0.06, 0.62], [0.94, 0.45]], 0: [[0.24, 0.12], [0.77, 0.12], [0.26, 0.9], [0.74, 0.9], [0.95, 0.95]] };
const SEEDS_P = { 2: [[0.5, 0.42]], 1: [[0.25, 0.05], [0.75, 0.95]], 0: [[0.78, 0.04], [0.15, 0.72], [0.85, 0.68], [0.22, 0.97], [0.55, 0.8]] };

function placeInitial() {
  const seeds = G.portrait ? SEEDS_P : SEEDS_L, z = G.zone;
  const used = { 0: 0, 1: 0, 2: 0 };
  for (const c of G.cups) {
    const s = seeds[c.tier][used[c.tier]++ % seeds[c.tier].length], R = c.R;
    c.x = z.x0 + R + s[0] * Math.max(0, z.x1 - z.x0 - 2 * R);
    c.y = z.y0 + R + s[1] * Math.max(0, z.y1 - z.y0 - 2 * R);
  }
  relax(160);
}

// ---------- チーム（ぬいぐるみたち） ----------
function engageTeam(c, waiting) {
  const T = G.team;
  T.cup = c; T.waiting = !!waiting; T.lastGirl = G.t; T.since = G.t;
  const av = G.plush.filter(p => p.canHelp());
  if (!av.length) return;
  av.sort((a, b) => a.x - b.x);
  const n = av.length, sp = G.plushH * 0.8;
  const lo = G.sillMin + G.plushH * 0.4 + (n - 1) * sp / 2, hi = G.sillMax - G.plushH * 0.4 - (n - 1) * sp / 2;
  const cx = clamp(c.x, Math.min(lo, hi), Math.max(lo, hi));
  av.forEach((p, i) => p.assign(c, cx + (i - (n - 1) / 2) * sp));
}

function disengageTeam() {
  const T = G.team;
  for (const p of G.plush) if (p.cup && p.cup === T.cup) p.release('detach');
  T.cup = null; T.waiting = false; T.invite = false;
}

function respondTug() {
  const ph = G.tugT % TUG;
  if (ph > 0.5) G.tugT = (Math.floor(G.tugT / TUG) + 1) * TUG;
}

function onGirlPull(c) {
  const D = G.dir, T = G.team, bear = G.bear;
  T.lastGirl = G.t;
  if (bear.state === 'sleep' || bear.state === 'wake') {
    D.wakeCup = c;
    if (bear.state === 'sleep' && D.wakeAt === null) D.wakeAt = G.t + 1.2;
    return;
  }
  if (T.cup !== c) {
    if (T.invite && !G.bigDone) return; // みんな特大にかかりきり
    engageTeam(c, false);
  } else {
    T.waiting = false;
    respondTug();
  }
}

function wakeBear() {
  const D = G.dir;
  D.wakeAt = null;
  G.bear.wake(() => {
    const c = D.wakeCup && D.wakeCup.onGlass() ? D.wakeCup : (D.hintCup && D.hintCup.onGlass() ? D.hintCup : null);
    if (c && !G.team.cup) engageTeam(c, true);
  });
}

function startInvite() {
  if (G.team.cup && G.team.cup !== G.giant) disengageTeam();
  engageTeam(G.giant, true);
  G.team.invite = true;
  G.dir.inviteAt = G.t;
}

G.onArrive = function (p) {
  const T = G.team;
  if (T.cup && T.cup.onGlass()) { const inv = T.invite; engageTeam(T.cup, T.waiting); T.invite = inv; }
};

G.focusPoint = function (pl) {
  if ((pl.state === 'pull' || pl.state === 'toss' || pl.state === 'goto') && pl.cup) return { x: pl.cup.kx, y: pl.cup.ky };
  if (pl.state === 'fetch' && pl.fetchCup) return { x: pl.fetchCup.x, y: pl.fetchCup.y };
  for (const p of G.pointers.values()) return p;
  for (const c of G.cups) if (c.state === 'flying' || c.state === 'tossed') return c;
  return null;
};

// ぬいぐるみが吸盤をガラスに投げてくっつける
G.throwCup = function (pl, c) {
  const z = G.zone, R = c.R;
  let best = null, bs = -Infinity;
  for (let i = 0; i < 50; i++) {
    const x = rand(z.x0 + R, Math.max(z.x0 + R, z.x1 - R)), y = rand(z.y0 + R, Math.max(z.y0 + R, z.y1 - R));
    const s = Math.min(clearance(x, y, R, c), R * 1.5) - Math.abs(x - pl.x) * 0.03;
    if (s > bs) { bs = s; best = { x, y }; }
  }
  if (!best || clearance(best.x, best.y, R, c) < 4) { dropToSill(c); return; }
  c.state = 'tossed'; c.sx = c.x; c.sy = c.y; c.tx = best.x; c.ty = best.y; c.flyT = 0;
  c.dur = 0.5 + dist(c.x, c.y, best.x, best.y) / (G.H * 2.2);
  c.arcH = G.S * 0.12; c.tilt0 = c.tilt; c.rot0 = rand(-1, 1) * Math.PI;
  Snd.whoosh(G.panOf(pl.x));
};

function dropToSill(c) {
  c.state = 'flying'; c.flyT = 0.2; c.vx = 0; c.vy = 0; c.vr = rand(-2, 2); c.bounces = 1;
  c.restY = G.sill.top + G.sill.depth * rand(0.45, 0.8);
  c.holder = null; c.carrier = null;
}

G.puff = function (x, y, r) {
  for (let i = 0; i < 7; i++) {
    G.puffs.push({ x: x + rand(-r, r) * 0.6, y: y - 2, vx: rand(-1, 1) * r * 0.8, vy: -rand(0.2, 0.7) * r, life: 1, r: r * rand(0.12, 0.25) });
  }
};

// ---------- ポン！ ----------
function doPop(c) {
  let dx = 0, dy = 0;
  for (const id of c.fingers.keys()) {
    const p = G.pointers.get(id);
    if (p) { dx += p.x - c.x; dy += p.y - c.y; }
  }
  if (!dx && !dy) { dx = c.ox; dy = c.oy + 0.01; }
  for (const p of G.pointers.values()) if (p.target === c) { p.kind = 'done'; p.target = null; }
  const big = c.tier === 2;
  G.syncUV(c);
  G.marks.push({ u: c.u, v: c.v, r: c.R, t0: G.t, a: 0, fade: 1, big });
  c.popOff(dx, dy);
  Snd.pop(big ? 3 : c.tier ? 1.5 : 1, G.panOf(c.x));
  for (const p of G.plush) {
    if (p.cup === c) { p.dropRibbon(); p.rib.vy = -G.H * 0.4; p.cup = null; p.side = p.side || 1; p.set('fall'); }
  }
  if (G.team.cup === c) { G.team.cup = null; G.team.waiting = false; G.team.invite = false; }
  G.popCount++;
  if (G.firstPopAt === null) G.firstPopAt = G.t;
  G.lastPopAt = G.t;
  G.shake = Math.max(G.shake, big ? 0.9 : 0.12);
  if (big) {
    G.bigDone = true; G.bigAt = G.t; G.flash = 1;
    Scene.scareBirds(G.t);
    Snd.chime(0);
  }
}

// ---------- 時間の流れ（60秒以内に大きな変化） ----------
function director(dt) {
  const t = G.t, D = G.dir, T = G.team, bear = G.bear;
  const rabbit = G.plush[1], dog = G.plush[2];
  if (bear.state === 'sleep') {
    const wc = D.wakeCup;
    const released = wc && wc.fingers.size === 0 && wc.lastRelease > 0 && t >= wc.lastRelease + 0.35;
    if (D.wakeAt !== null && (t >= D.wakeAt || released)) wakeBear();
    else if (D.wakeAt === null && t > 7) { D.demo = true; wakeBear(); }
  }
  // はじめは目印の吸盤が小さくゆれる
  if (!G.touched && D.hintCup && D.hintCup.state === 'stuck' && t > D.hintT) { D.hintCup.nudge(3); D.hintT = t + 2.6; }
  // なかまが増える
  if (rabbit.state === 'offstage' && (t >= 20 || (G.firstPopAt !== null && t >= G.firstPopAt + 1.6))) { rabbit.enter(); D.rabbitAt = t; }
  if (dog.state === 'offstage' && D.rabbitAt !== null && t >= D.rabbitAt + 5 && (t >= 33 || (G.popCount >= 2 && t >= G.lastPopAt + 1.6))) { dog.enter(); D.dogAt = t; }
  // 3びきそろったら特大の吸盤へ
  if (!G.bigDone && !T.invite && G.giant.onGlass()) {
    const dogReady = D.dogAt !== null && dog.state !== 'enter' && dog.state !== 'arrive' && t >= D.dogAt + 4;
    if (dogReady || t >= 44) startInvite();
  }
  if (T.invite && !G.bigDone && G.giant.onGlass() && t >= Math.min(57, D.inviteAt + 11)) doPop(G.giant);
  // 大きな変化のあと、放っておかれたら なかまが自分たちで誘いにくる
  if (G.bigDone && !T.cup && t - G.lastInput > 7 && t >= D.nextInvite) {
    const n = G.plush.filter(p => p.canHelp()).length;
    const cands = G.cups.filter(c => c.state === 'stuck' && c.tier < 2 && c.need <= n + 1);
    if (n && cands.length) engageTeam(cands[(Math.random() * cands.length) | 0], true);
    D.nextInvite = t + rand(12, 18);
  }
  if (G.bigDone && T.cup && T.waiting && !T.invite && t - T.since > 10 && t - G.lastInput > 4) disengageTeam();
  // 手のあいた子はいまのチームに加わる
  if (T.cup && T.cup.onGlass()) {
    const late = G.plush.some(p => p.state === 'idle' && p.cup !== T.cup);
    if (late) { const inv = T.invite; engageTeam(T.cup, T.waiting); T.invite = inv; }
  }
  // しばらくさわらなければ解散
  if (T.cup && !T.waiting && !T.invite) {
    const c = T.cup;
    if (!c.onGlass() || (c.fingers.size === 0 && t - Math.max(T.lastGirl, c.lastRelease) > 4.5)) disengageTeam();
  }
  // 落ちた吸盤をぬいぐるみがガラスに戻す（放っておいても続く）
  if ((G.bigDone || (t > 22 && !T.invite)) && t >= D.nextFetch && !T.cup && t - G.lastInput > 2.5) {
    const resting = G.cups.filter(c => c.state === 'resting' && !c.claimed && t - c.restT > 4);
    const idle = G.plush.filter(p => p.state === 'idle');
    if (resting.length && idle.length) {
      const c = resting[(Math.random() * resting.length) | 0];
      idle.sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x));
      idle[0].fetch(c);
      const onGlassN = G.cups.filter(q => q.onGlass() && q.tier < 2).length;
      D.nextFetch = t + (onGlassN < 3 ? rand(2, 3.5) : rand(4.5, 7.5));
    }
  }
}
