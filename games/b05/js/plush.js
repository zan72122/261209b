'use strict';
// 手伝ってくれるぬいぐるみ
const PLUSH = {
  bear:   { fur: [178, 124, 80],  light: [224, 180, 130], dark: [112, 72, 42],  muzzle: [238, 214, 178], inner: [146, 96, 58],  nose: [58, 36, 24],  ribbon: [222, 54, 70],  head: 0.25 },
  rabbit: { fur: [246, 242, 236], light: [255, 255, 254], dark: [196, 188, 180], muzzle: [255, 252, 248], inner: [248, 172, 188], nose: [236, 128, 150], ribbon: [255, 126, 176], head: 0.23 },
  dog:    { fur: [232, 202, 154], light: [250, 232, 200], dark: [172, 136, 92],  muzzle: [252, 242, 222], inner: [140, 94, 56],  nose: [46, 32, 24],  ribbon: [70, 140, 230], head: 0.24 },
};

class Plush {
  constructor(kind, homeU, side) {
    this.kind = kind; this.c = PLUSH[kind]; this.homeU = homeU; this.enterSide = side;
    this.state = 'offstage'; this.st = 0;
    this.x = -999; this.tx = 0; this.hopPh = 0; this.hopY = 0; this.jy = 0; this.jv = 0; this.land = 0;
    this.breath = Math.random() * 6; this.squash = 0; this.lean = 0; this.headTilt = 0;
    this.lookX = 0; this.lookY = 0; this.eyes = 1; this.blinkT = rand(2, 5); this.blink = 0;
    this.armUp = 0; this.mode = 'rest';
    this.pl = { x: -0.17, y: -0.25 }; this.pr = { x: 0.17, y: -0.25 };
    this.cup = null; this.side = 1; this.force = 0;
    this.rib = { on: false, x: 0, y: 0, vx: 0, vy: 0, a: 0 };
    this.fetchCup = null; this.onWake = null; this.cheers = 0;
  }
  get h() { return G.plushH * (this.kind === 'rabbit' ? 0.94 : this.kind === 'dog' ? 0.98 : 1); }
  get baseY() { return G.sill.top + G.sill.depth * 0.62; }
  homeX() { return lerp(G.sillMin + this.h * 0.45, G.sillMax - this.h * 0.45, this.homeU); }
  set(s) { this.state = s; this.st = 0; }
  visible() { return this.state !== 'offstage'; }
  canHelp() { return ['idle', 'return', 'goto', 'toss', 'pull', 'cheer', 'fall', 'detach', 'throwpose'].includes(this.state); }
  attached() { return this.state === 'pull' && this.rib.on; }

  toWorld(lx, ly) {
    const h = this.h, x = lx * h * (1 + this.squash * 0.6), y = ly * h * (1 - this.squash);
    const c = Math.cos(this.lean), s = Math.sin(this.lean);
    return { x: this.x + x * c - y * s, y: this.baseY - this.hopY - this.jy + x * s + y * c };
  }
  holdPoint() { return this.toWorld((this.pl.x + this.pr.x) / 2, (this.pl.y + this.pr.y) / 2); }
  hit(px, py) {
    if (!this.visible()) return false;
    const h = this.h, by = this.baseY - this.jy - this.hopY;
    return Math.abs(px - this.x) < h * 0.38 && py > by - h * 1.0 && py < by + h * 0.08;
  }

  jump(k) { this.jv = this.h * k * 2.0; this.jy = Math.max(this.jy, 0.01); }

  enter() {
    this.x = this.enterSide < 0 ? G.sillMin - this.h * 1.5 : G.sillMax + this.h * 1.5;
    this.tx = this.homeX();
    this.set('enter');
  }
  wake(cb) { this.onWake = cb || null; this.set('wake'); this.jump(1.4); Snd.squeak(G.panOf(this.x)); }
  assign(cup, x) {
    if (this.cup === cup && (this.state === 'pull' || this.state === 'toss') && Math.abs(this.tx - x) < 4) return;
    if (this.rib.on) this.dropRibbon();
    this.cup = cup; this.tx = x; this.set('goto');
  }
  dropRibbon() { this.rib.on = false; this.rib.vx = 0; this.rib.vy = 0; this.force = 0; }
  release(state) { this.dropRibbon(); this.cup = null; this.set(state || 'return'); }
  poke() {
    if (this.jy === 0) this.jump(1.5);
    Snd.squeak(G.panOf(this.x));
    this.land = 0.25;
  }
  fetch(cup) { this.fetchCup = cup; cup.claimed = this; this.set('fetch'); }

  moveTo(tx, dt) {
    const dx = tx - this.x;
    if (Math.abs(dx) < 2) { this.x = tx; this.hopY = damp(this.hopY, 0, 20, dt); return this.hopY < 0.5; }
    const sp = this.h * 2.4;
    this.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt);
    const prev = this.hopPh;
    this.hopPh += dt * 9;
    this.hopY = Math.abs(Math.sin(this.hopPh)) * this.h * 0.1;
    if (Math.floor(prev / Math.PI) !== Math.floor(this.hopPh / Math.PI) && this.x > -50 && this.x < G.W + 50) Snd.step(G.panOf(this.x));
    this.lean = damp(this.lean, Math.sign(dx) * 0.06, 8, dt);
    return false;
  }

  update(dt) {
    if (this.state === 'offstage') return;
    const t = G.t;
    this.st += dt; this.breath += dt;
    if (this.jy > 0 || this.jv !== 0) {
      this.jv -= this.h * 14 * dt; this.jy += this.jv * dt;
      if (this.jy <= 0) { this.jy = 0; if (this.jv < -this.h * 1.2) this.land = 0.25; this.jv = 0; }
    }
    this.land = Math.max(0, this.land - dt);
    let squashT = Math.sin(this.breath * TAU / 3.4) * 0.018;
    if (this.land > 0) squashT += 0.12 * Math.sin(this.land / 0.25 * Math.PI);
    let leanT = 0, headT = Math.sin(t * 0.7 + this.homeU * 9) * 0.05;
    let mode = 'rest';
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blinkT = rand(2.5, 6); this.blink = 0.13; }
    this.blink = Math.max(0, this.blink - dt);
    this.eyes = this.blink > 0 ? 0 : 1;
    const cup = this.cup;
    let moving = false;
    switch (this.state) {
      case 'sleep':
        this.eyes = 0;
        squashT = Math.sin(this.breath * TAU / 4.2) * 0.035 + 0.02;
        headT = 0.24 + Math.sin(t * 1.4) * 0.07; leanT = 0.04;
        break;
      case 'wake':
        mode = this.st < 0.8 ? 'up' : 'rest'; headT = 0;
        if (this.st > 1.0) { this.set('idle'); const f = this.onWake; this.onWake = null; if (f) f(this); }
        break;
      case 'enter':
        moving = true;
        if (this.moveTo(this.tx, dt)) { this.set('arrive'); this.jump(1.6); Snd.squeak(G.panOf(this.x)); }
        break;
      case 'arrive':
        mode = 'wave';
        if (this.st > 1.1) { this.set('idle'); G.onArrive(this); }
        break;
      case 'idle':
        if (Math.abs(this.x - this.homeX()) > 3) this.set('return');
        break;
      case 'return':
        moving = true;
        if (this.moveTo(this.homeX(), dt)) this.set('idle');
        break;
      case 'goto':
        if (!cup || !cup.onGlass()) { this.release(); break; }
        moving = true;
        if (this.moveTo(this.tx, dt)) {
          this.set('toss');
          this.side = cup.x >= this.x ? 1 : -1;
          const hp = this.holdPoint();
          this.rib.x = hp.x; this.rib.y = hp.y; this.rib.a = 1; this.rib.on = false;
          Snd.whoosh(G.panOf(this.x));
        }
        break;
      case 'toss': {
        mode = 'hold'; this.armUp = damp(this.armUp, 1, 10, dt);
        if (!cup || !cup.onGlass()) { this.release(); break; }
        const p = clamp(this.st / 0.45, 0, 1), hp = this.holdPoint();
        this.rib.x = lerp(hp.x, cup.kx, easeOutCubic(p));
        this.rib.y = lerp(hp.y, cup.ky, p) - Math.sin(p * Math.PI) * this.h * 0.6;
        if (p >= 1) { this.rib.on = true; this.set('pull'); }
        break;
      }
      case 'pull': {
        mode = 'hold';
        if (!cup || !cup.onGlass()) { this.release(); break; }
        const ramp = Math.min(1, this.st / 0.15);
        this.force = G.tug * ramp;
        this.armUp = damp(this.armUp, 1 - 0.8 * this.force, 16, dt);
        squashT += 0.08 * this.force; leanT = -this.side * 0.1 * this.force;
        headT = -this.side * 0.05;
        this.rib.x = cup.kx; this.rib.y = cup.ky;
        break;
      }
      case 'fall':
        mode = 'up'; leanT = -this.side * 0.3 * (1 - this.st / 0.5); squashT += 0.1 * (1 - this.st / 0.5);
        if (this.st > 0.55) { this.set('cheer'); this.cheers = 0; this.jump(1.9); }
        break;
      case 'cheer':
        mode = 'up';
        if (this.jy === 0 && this.st > 0.35 && this.cheers < 1) { this.jump(1.6); this.cheers++; }
        if (this.st > 1.5) this.set('return');
        break;
      case 'detach':
        if (this.st > 0.5) this.set('return');
        break;
      case 'fetch': {
        const c = this.fetchCup;
        if (!c || c.state !== 'resting') { if (c) c.claimed = null; this.fetchCup = null; this.set('return'); break; }
        moving = true;
        if (this.moveTo(clamp(c.x, G.sillMin + this.h * 0.4, G.sillMax - this.h * 0.4), dt)) {
          this.set('lift'); c.state = 'carried'; c.carrier = this; Snd.squeak(G.panOf(this.x));
        }
        break;
      }
      case 'lift':
        mode = 'carry';
        if (this.st > 0.7) { const c = this.fetchCup; this.fetchCup = null; if (c) { c.claimed = null; G.throwCup(this, c); } this.set('throwpose'); this.jump(1.0); }
        break;
      case 'throwpose':
        mode = 'up';
        if (this.st > 0.6) this.set('return');
        break;
    }
    if (!moving) { this.hopY = damp(this.hopY, 0, 20, dt); this.lean = damp(this.lean, leanT, 9, dt); }
    this.squash = damp(this.squash, squashT, 14, dt);
    // ふれたリボンは落ちる
    if (this.state !== 'toss' && !this.rib.on && this.rib.a > 0) {
      this.rib.vy += G.H * 2 * dt; this.rib.x += this.rib.vx * dt; this.rib.y += this.rib.vy * dt;
      const floor = this.baseY - this.h * 0.05;
      if (this.rib.y > floor) { this.rib.y = floor; this.rib.vy = 0; }
      this.rib.a = Math.max(0, this.rib.a - dt * 2.2);
    }
    // 視線
    let lx = noise1(t * 0.3 + this.homeU * 7) * 0.6, ly = 0.05;
    const f = G.focusPoint(this);
    if (f) {
      const hp = this.toWorld(0, -0.72);
      lx = clamp((f.x - hp.x) / (G.W * 0.25), -1, 1); ly = clamp((f.y - hp.y) / (G.H * 0.3), -1, 1);
    }
    if (this.state === 'pull' && G.team.waiting && G.tug < 0.15) { lx = 0; ly = 0.2; headT = Math.sin(t * 3) * 0.08; }
    if (this.state === 'sleep') { lx = 0; ly = 0.6; }
    this.lookX = damp(this.lookX, lx, 6, dt); this.lookY = damp(this.lookY, ly, 6, dt);
    this.headTilt = damp(this.headTilt, headT, 6, dt);
    // 手の位置
    let L, R;
    if (mode === 'hold') {
      const hx = this.side * 0.37, hy = -0.5 - 0.36 * this.armUp;
      L = [hx - 0.03, hy + 0.04]; R = [hx + 0.03, hy - 0.04];
    } else if (mode === 'up') { L = [-0.3, -0.95]; R = [0.3, -0.95]; }
    else if (mode === 'carry') { L = [-0.13, -1.0]; R = [0.13, -1.0]; }
    else if (mode === 'wave') { L = [-0.17, -0.25]; R = [0.33, -0.88 + Math.sin(t * 11) * 0.06]; }
    else { L = [-0.17, -0.25]; R = [0.17, -0.25]; }
    this.mode = mode;
    const k = mode === 'hold' ? 18 : 10;
    this.pl.x = damp(this.pl.x, L[0], k, dt); this.pl.y = damp(this.pl.y, L[1], k, dt);
    this.pr.x = damp(this.pr.x, R[0], k, dt); this.pr.y = damp(this.pr.y, R[1], k, dt);
    if (this.state !== 'pull') this.force = 0;
  }

  // ---------- 描画 ----------
  fur(ctx, x, y, r, col) {
    const c = this.c;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05);
    g.addColorStop(0, rgba(col === 'light' ? c.light : shade(c.light, 0.1), 1));
    g.addColorStop(0.55, rgba(col === 'light' ? shade(c.light, -0.04) : c.fur, 1));
    g.addColorStop(1, rgba(col === 'light' ? c.fur : c.dark, 1));
    return g;
  }
  furTex(ctx) {
    if (!this.pat) {
      this.pat = ctx.createPattern(Scene.furCv, 'repeat');
    }
    try { this.pat.setTransform(new DOMMatrix([1 / this.h, 0, 0, 1 / this.h, 0, 0])); } catch (e) { }
    ctx.globalAlpha = 0.5; ctx.fillStyle = this.pat; ctx.fill(); ctx.globalAlpha = 1;
  }
  blob(ctx, x, y, rx, ry, rot, col) {
    ctx.beginPath(); ellipsePath(ctx, x, y, rx, ry, rot);
    ctx.fillStyle = this.fur(ctx, x, y, Math.max(rx, ry), col); ctx.fill();
    this.furTex(ctx);
  }

  arm(ctx, s, p) {
    const c = this.c;
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(c.dark, 0.6); ctx.lineWidth = 0.145;
    ctx.beginPath(); ctx.moveTo(s * 0.2, -0.46); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.strokeStyle = rgba(this.kind === 'rabbit' ? c.light : c.fur, 1); ctx.lineWidth = 0.125;
    ctx.beginPath(); ctx.moveTo(s * 0.2, -0.46); ctx.lineTo(p.x, p.y); ctx.stroke();
  }

  draw(ctx) {
    if (!this.visible()) return;
    const h = this.h, c = this.c, t = G.t;
    const air = clamp((this.jy + this.hopY) / (h * 0.6), 0, 0.7);
    ctx.fillStyle = `rgba(70,40,15,${0.25 * (1 - air)})`;
    ctx.beginPath(); ellipsePath(ctx, this.x, this.baseY + h * 0.01, h * 0.34 * (1 - air * 0.5), h * 0.05 * (1 - air * 0.5), 0); ctx.fill();
    ctx.save();
    ctx.translate(this.x, this.baseY - this.hopY - this.jy);
    ctx.rotate(this.lean);
    ctx.scale((1 + this.squash * 0.6) * h, (1 - this.squash) * h);
    // 足
    for (const s of [-1, 1]) {
      this.blob(ctx, s * 0.16, -0.085, 0.12, 0.1, 0, 'fur');
      ctx.fillStyle = rgba(c.muzzle, 0.95);
      ctx.beginPath(); ellipsePath(ctx, s * 0.165, -0.075, 0.07, 0.058, 0); ctx.fill();
    }
    // からだ
    this.blob(ctx, 0, -0.33, 0.29, 0.29, 0, 'fur');
    ctx.fillStyle = rgba(c.light, this.kind === 'rabbit' ? 0.0 : 0.55);
    ctx.beginPath(); ellipsePath(ctx, 0, -0.29, 0.17, 0.17, 0); ctx.fill();
    ctx.strokeStyle = rgba(c.dark, 0.3); ctx.lineWidth = 0.008; ctx.setLineDash([0.018, 0.016]);
    ctx.beginPath(); ctx.moveTo(0, -0.5); ctx.lineTo(0, -0.13); ctx.stroke(); ctx.setLineDash([]);
    // ひもを持つときは、奥の腕を頭のうしろへ
    const holding = this.mode === 'hold';
    const farS = -this.side;
    if (holding) this.arm(ctx, farS, farS < 0 ? this.pl : this.pr);
    // あたま（首を軸にかたむける）
    ctx.save();
    ctx.translate(0, -0.55); ctx.rotate(this.headTilt); ctx.translate(0, 0.55);
    const hr = c.head, hy = -0.72;
    if (this.kind === 'bear') {
      for (const s of [-1, 1]) {
        this.blob(ctx, s * 0.18, -0.92, 0.085, 0.085, 0, 'fur');
        ctx.fillStyle = rgba(c.inner, 0.9); ctx.beginPath(); ellipsePath(ctx, s * 0.18, -0.915, 0.048, 0.048, 0); ctx.fill();
      }
    } else if (this.kind === 'rabbit') {
      for (const s of [-1, 1]) {
        const rot = s * (0.13 + Math.sin(t * 1.3 + s) * 0.04);
        ctx.save(); ctx.translate(s * 0.085, -0.9); ctx.rotate(rot);
        this.blob(ctx, 0, -0.17, 0.062, 0.2, 0, 'light');
        ctx.fillStyle = rgba(c.inner, 0.85); ctx.beginPath(); ellipsePath(ctx, 0, -0.16, 0.032, 0.15, 0); ctx.fill();
        ctx.restore();
      }
    }
    this.blob(ctx, 0, hy, hr, hr * 0.96, 0, this.kind === 'rabbit' ? 'light' : 'fur');
    const lx = this.lookX * 0.055, ly = this.lookY * 0.035;
    // 口もと
    ctx.fillStyle = rgba(c.muzzle, 1);
    ctx.beginPath(); ellipsePath(ctx, lx * 0.9, -0.64 + ly, 0.11, 0.08, 0); ctx.fill();
    ctx.fillStyle = rgba(c.nose, 1);
    ctx.beginPath(); ellipsePath(ctx, lx, -0.67 + ly, this.kind === 'rabbit' ? 0.026 : 0.04, this.kind === 'rabbit' ? 0.019 : 0.028, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ellipsePath(ctx, lx - 0.012, -0.677 + ly, 0.012, 0.007, 0); ctx.fill();
    ctx.strokeStyle = rgba(c.nose, 0.8); ctx.lineWidth = 0.011; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, -0.645 + ly); ctx.lineTo(lx, -0.62 + ly);
    ctx.moveTo(lx - 0.035, -0.615 + ly); ctx.quadraticCurveTo(lx - 0.017, -0.6 + ly, lx, -0.62 + ly);
    ctx.quadraticCurveTo(lx + 0.017, -0.6 + ly, lx + 0.035, -0.615 + ly);
    ctx.stroke();
    // ほっぺ
    ctx.fillStyle = 'rgba(255,140,150,0.22)';
    for (const s of [-1, 1]) { ctx.beginPath(); ellipsePath(ctx, s * 0.155 + lx * 0.5, -0.665 + ly, 0.04, 0.025, 0); ctx.fill(); }
    // ボタンの目
    for (const s of [-1, 1]) {
      const ex = s * 0.088 + lx * 1.1, ey = -0.755 + ly;
      if (this.eyes > 0.5) {
        ctx.fillStyle = '#1b1310'; ctx.beginPath(); ctx.arc(ex, ey, 0.031, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(ex - 0.01, ey - 0.011, 0.009, 0, TAU); ctx.fill();
      } else {
        ctx.strokeStyle = '#2a1d16'; ctx.lineWidth = 0.012;
        ctx.beginPath(); ctx.arc(ex, ey - 0.01, 0.025, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
      }
    }
    if (this.kind === 'dog') {
      for (const s of [-1, 1]) {
        const rot = -s * (0.32 + Math.sin(t * 1.6 + s) * 0.04 - this.lookY * 0.05);
        ctx.save(); ctx.translate(s * 0.215, -0.87); ctx.rotate(rot);
        ctx.beginPath(); ellipsePath(ctx, 0, 0.13, 0.075, 0.16, 0);
        ctx.fillStyle = this.fur(ctx, 0, 0.1, 0.16, 'fur'); ctx.fill();
        ctx.fillStyle = rgba(c.dark, 0.55); ctx.fill();
        this.furTex(ctx);
        ctx.restore();
      }
    }
    ctx.restore();
    // 首のリボン
    const rc = c.ribbon;
    ctx.fillStyle = rgba(rc, 1);
    ctx.beginPath(); ctx.moveTo(0, -0.5); ctx.lineTo(-0.1, -0.55); ctx.lineTo(-0.1, -0.45); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -0.5); ctx.lineTo(0.1, -0.55); ctx.lineTo(0.1, -0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(shade(rc, -0.2), 1); ctx.beginPath(); ctx.arc(0, -0.5, 0.025, 0, TAU); ctx.fill();
    // うで
    for (const [s, p] of [[-1, this.pl], [1, this.pr]]) {
      if (holding && s === farS) continue;
      this.arm(ctx, s, p);
    }
    ctx.restore();
  }

  // リボンの上に手を重ねる（にぎっているように見せる）
  drawPaws(ctx) {
    if (!this.visible()) return;
    const c = this.c, r = this.h * 0.068;
    for (const p of [this.pl, this.pr]) {
      const w = this.toWorld(p.x, p.y);
      const g = ctx.createRadialGradient(w.x - r * 0.3, w.y - r * 0.4, r * 0.1, w.x, w.y, r);
      g.addColorStop(0, rgba(c.light, 1)); g.addColorStop(1, rgba(this.kind === 'rabbit' ? c.dark : c.fur, 1));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w.x, w.y, r, 0, TAU); ctx.fill();
    }
  }

  drawRibbon(ctx) {
    const rb = this.rib;
    if (rb.a <= 0.01 || !this.visible()) return;
    const hp = this.holdPoint();
    const tension = this.state === 'pull' ? 0.35 + 0.65 * this.force : this.state === 'toss' ? 0.5 : 0;
    const dx = rb.x - hp.x, dy = rb.y - hp.y, len = Math.hypot(dx, dy);
    const sag = (1 - tension) * len * 0.22 + 2;
    const mx = (hp.x + rb.x) / 2, my = (hp.y + rb.y) / 2 + sag;
    const w = Math.max(3, this.h * 0.04);
    ctx.save(); ctx.globalAlpha = rb.a; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(shade(this.c.ribbon, -0.25), 1); ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.quadraticCurveTo(mx, my, rb.x, rb.y); ctx.stroke();
    ctx.strokeStyle = rgba(this.c.ribbon, 1); ctx.lineWidth = w * 0.7;
    ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.quadraticCurveTo(mx, my, rb.x, rb.y); ctx.stroke();
    ctx.strokeStyle = rgba(shade(this.c.ribbon, 0.5), 0.6); ctx.lineWidth = w * 0.2;
    ctx.beginPath(); ctx.moveTo(hp.x - 1, hp.y - 1); ctx.quadraticCurveTo(mx - 1, my - 1, rb.x - 1, rb.y - 1); ctx.stroke();
    if (rb.on && this.cup) {
      ctx.strokeStyle = rgba(this.c.ribbon, 1); ctx.lineWidth = w * 0.8;
      ctx.beginPath(); ctx.arc(rb.x, rb.y, this.cup.R * (this.cup.tier === 2 ? 0.2 : 0.33), 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
}
