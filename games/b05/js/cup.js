'use strict';
// 吸盤のおもちゃ
const CUP_COLORS = [[255, 98, 146], [56, 190, 228], [128, 206, 78], [255, 160, 52], [164, 122, 246], [255, 206, 58]];
const GIANT_COLOR = [255, 84, 116];

class Cup {
  constructor(tier, col) {
    this.id = Cup.nid++;
    this.tier = tier;               // 0=小 1=大 2=特大
    this.need = [2, 3, 4][tier];    // 外すのに必要な力（人数）
    this.col = col;
    this.state = 'stuck';
    this.u = 0.5; this.v = 0.5; this.x = 0; this.y = 0;
    this.ox = 0; this.oy = 0; this.ovx = 0; this.ovy = 0; // つまみの横ずれ（ばね）
    this.z = 0; this.zv = 0;                                // 手前への伸び（ばね）
    this.fingers = new Map();
    this.lastRelease = -99; this.gVis = 0; this.prevFingers = 0; this.peakZ = 0; this.releasePending = false;
    this.helperF = 0; this.helperDX = 0; this.helperDY = 1; this.nHelpers = 0;
    this.total = 0; this.overT = 0; this.shudder = 0; this.stick = 1;
    this.vx = 0; this.vy = 0; this.rot = 0; this.vr = 0; this.tilt = 0; this.scale = 1; this.alpha = 1;
    this.restY = 0; this.restT = 0; this.flyT = 0; this.bounces = 0; this.boomed = false;
    this.sx = 0; this.sy = 0; this.tx = 0; this.ty = 0; this.dur = 0.6; this.arcH = 0; this.tilt0 = 0; this.rot0 = 0;
    this.holder = null; this.carrier = null;
  }
  get R() { return G.cupR[this.tier]; }
  get kx() { return this.x + this.ox; }
  get ky() { return this.y + this.oy; }
  onGlass() { return this.state === 'stuck' || this.state === 'sticking'; }

  // 女の子の力（指1本＝1人。はなした直後もほんの少しだけ残る）
  girlCount() {
    if (this.fingers.size) return this.fingers.size;
    return G.t - this.lastRelease < 0.3 ? 1 : 0;
  }

  // ガラスに付いているあいだ。外れる瞬間なら true
  updateStuck(dt) {
    const t = G.t, R = this.R;
    if (this.state === 'sticking') {
      this.stick = Math.min(1, this.stick + dt / 0.32);
      if (this.stick >= 1) this.state = 'stuck';
    }
    let dx = 0, dy = 0, n = 0;
    for (const id of this.fingers.keys()) {
      const p = G.pointers.get(id);
      if (p) { dx += p.x - this.x; dy += p.y - this.y; n++; }
    }
    if (n) { dx /= n; dy /= n; }
    const girl = this.girlCount();
    if (this.prevFingers > 0 && this.fingers.size === 0) { this.lastRelease = t; this.releasePending = true; }
    this.prevFingers = this.fingers.size;
    const holdVis = girl > 0 ? Math.min(2, girl) : 0;
    this.gVis = damp(this.gVis, holdVis, holdVis > this.gVis ? 12 : 30, dt);
    const total = girl + this.helperF;
    this.total = total;
    const ratio = clamp((this.gVis + this.helperF) / this.need, 0, 1.1);

    // つまみの横ずれ：指の方へゴムのように
    let tx = 0, ty = 0;
    if (n) {
      const len = Math.hypot(dx, dy) || 1;
      const L = R * 0.85 * (1 - Math.exp(-len / (R * 1.1)));
      tx = dx / len * L; ty = dy / len * L;
    } else if (girl > 0) { tx = this.ox * 0.9; ty = this.oy * 0.9; }
    tx += this.helperDX * R * 0.16 * this.helperF;
    ty += this.helperDY * R * 0.16 * this.helperF;
    const k = 240, c = 12;
    this.ovx += (-(this.ox - tx) * k - this.ovx * c) * dt;
    this.ovy += (-(this.oy - ty) * k - this.ovy * c) * dt;
    this.ox += this.ovx * dt; this.oy += this.ovy * dt;
    const kz = 170, cz = 9;
    this.zv += (-(this.z - ratio) * kz - this.zv * cz) * dt;
    this.z += this.zv * dt;
    if (girl > 0) this.peakZ = Math.max(this.peakZ, this.z);

    // あとすこし…のふるえ
    const straining = girl > 0 && total >= this.need * 0.45 && total < this.need - 0.15;
    this.shudder = damp(this.shudder, straining ? R * 0.025 * ratio : 0, 10, dt);

    // はなして戻ったら「ぼよん」
    if (this.releasePending && girl === 0) {
      this.releasePending = false;
      if (this.peakZ > 0.18) Snd.boing(this.need * 0.5 + this.tier * 0.5, this.peakZ, G.panOf(this.x));
      this.peakZ = 0;
    }

    // 2つ以上の力がそろった瞬間にポン
    if (girl >= 1 && total >= this.need - 0.15) {
      this.overT += dt;
      if (this.overT >= 0.04) return true;
    } else this.overT = 0;
    return false;
  }

  nudge(s) { this.zv += s; }

  drawStuck(ctx) {
    const R0 = this.R;
    const st = this.state === 'sticking' ? this.stick : 1;
    const zz = clamp(this.z, 0, 1.15);
    const sq = st < 1 ? lerp(1.18, 1, easeOutBack(st)) : 1;
    const R = R0 * (1 - 0.05 * zz) * sq;
    let cx = this.x, cy = this.y;
    if (this.shudder > 0.05) { cx += (Math.random() - 0.5) * 2 * this.shudder; cy += (Math.random() - 0.5) * 2 * this.shudder; }
    const kx = cx + this.ox, ky = cy + this.oy;
    const col = this.col, giant = this.tier === 2;
    const contactIn = st < 1 ? lerp(0.97, 0.64, smooth(st)) : lerp(0.64, 0.95, smooth(zz));
    // 向こうの景色がすこし大きく見える
    Scene.lens(ctx, cx, cy, R * 0.99, 1.04 + 0.07 * zz);
    // 中の空気のところ
    let g = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.2, 0, cx, cy, R * contactIn);
    g.addColorStop(0, rgba(shade(col, 0.35), 0.16 + 0.08 * zz));
    g.addColorStop(1, rgba(col, 0.26 + 0.12 * zz));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * contactIn, 0, TAU); ctx.fill();
    // ガラスにぴったり付いている輪
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.arc(cx, cy, R * contactIn, 0, TAU, true);
    g = ctx.createRadialGradient(cx, cy, R * contactIn, cx, cy, R);
    g.addColorStop(0, rgba(shade(col, -0.05), 0.62));
    g.addColorStop(0.6, rgba(col, 0.74));
    g.addColorStop(1, rgba(shade(col, -0.28), 0.82));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.32 + 0.25 * zz})`;
    ctx.lineWidth = Math.max(1, R * 0.025);
    ctx.beginPath(); ctx.arc(cx, cy, R * contactIn, 0, TAU); ctx.stroke();
    // 引っぱられた側のふちが少し浮く
    const od = Math.hypot(this.ox, this.oy);
    if (zz > 0.25 && od > R * 0.08) {
      const ang = Math.atan2(this.oy, this.ox);
      const k = clamp((zz - 0.25) / 0.6, 0, 1) * clamp(od / (R * 0.5), 0, 1);
      ctx.strokeStyle = `rgba(255,255,255,${0.6 * k})`;
      ctx.lineWidth = Math.max(1.5, R * 0.07 * k);
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.93, ang - 0.65 * k, ang + 0.65 * k); ctx.stroke();
    }
    // ドーム
    const rk = R * (giant ? 0.17 : 0.3) * (1 + 0.6 * zz);
    ctx.beginPath(); hullPath(ctx, cx, cy, R * 0.96, kx, ky, rk * 1.2);
    g = ctx.createRadialGradient(kx - R * 0.25, ky - R * 0.3, rk * 0.5, cx, cy, R);
    g.addColorStop(0, rgba(shade(col, 0.25), 0.3 + 0.16 * zz));
    g.addColorStop(0.7, rgba(col, 0.2 + 0.1 * zz));
    g.addColorStop(1, rgba(shade(col, -0.2), 0.34));
    ctx.fillStyle = g; ctx.fill();
    // 厚みの影とつや
    ctx.strokeStyle = rgba(shade(col, -0.4), 0.35); ctx.lineWidth = Math.max(1, R * 0.03);
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.985, -0.2, Math.PI * 0.9); ctx.stroke();
    const sunK = 0.5 + 0.5 * G.sun;
    const hx = lerp(cx, kx, 0.45) - R * 0.42, hy = lerp(cy, ky, 0.45) - R * 0.42;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-Math.PI / 4); ctx.scale(1, 0.38);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.32);
    g.addColorStop(0, `rgba(255,255,255,${0.75 * sunK})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 0.32, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * sunK})`; ctx.lineWidth = Math.max(1, R * 0.025);
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.94, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
    // じく
    if (Math.hypot(this.ox, this.oy) > 2) {
      ctx.strokeStyle = rgba(shade(col, -0.1), 0.85); ctx.lineCap = 'round'; ctx.lineWidth = rk;
      ctx.beginPath(); ctx.moveTo(lerp(cx, kx, 0.2), lerp(cy, ky, 0.2)); ctx.lineTo(kx, ky); ctx.stroke();
    }
    this.drawKnob(ctx, kx, ky, rk, col);
  }

  drawKnob(ctx, x, y, r, col) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, rgba(shade(col, 0.6), 0.98));
    g.addColorStop(0.45, rgba(col, 0.95));
    g.addColorStop(1, rgba(shade(col, -0.35), 0.98));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.22, r * 0.14, -0.6, 0, TAU); ctx.fill();
  }

  // 外れているときの形（tilt 0=正面 1=横だおし）
  drawFree(ctx) {
    const R = this.R * this.scale, col = this.col;
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.rot); ctx.globalAlpha = this.alpha;
    const ang = this.tilt * 1.15, ca = Math.cos(ang), sa = Math.sin(ang);
    const ry = Math.max(0.5, R * ca), h = R * 0.62 * sa, H = Math.max(ry, h);
    const rk = R * (this.tier === 2 ? 0.17 : 0.3);
    const knobY = -(h * 0.85 + R * 0.32 * sa);
    ctx.beginPath();
    ctx.moveTo(R, 0);
    ctx.ellipse(0, 0, R, ry, 0, 0, Math.PI);
    const w = 0.552 * R * (1 - 0.45 * this.tilt);
    ctx.bezierCurveTo(-R, -0.552 * H, -w, -H, 0, -H);
    ctx.bezierCurveTo(w, -H, R, -0.552 * H, R, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(-R, -H, R, ry);
    g.addColorStop(0, rgba(shade(col, 0.35), 0.8));
    g.addColorStop(0.5, rgba(col, 0.74));
    g.addColorStop(1, rgba(shade(col, -0.3), 0.86));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = rgba(shade(col, -0.32), 0.75);
    ctx.lineWidth = Math.max(1.5, R * 0.08 * sa + 1);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 0.97, ry * 0.97, 0, 0.05, Math.PI - 0.05); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(-R * 0.4, -H * 0.5, R * 0.2, Math.max(1, H * 0.13), -0.5, 0, TAU); ctx.fill();
    if (sa > 0.15) {
      ctx.strokeStyle = rgba(shade(col, -0.1), 0.92); ctx.lineWidth = rk * 0.9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -H * 0.8); ctx.lineTo(0, knobY); ctx.stroke();
    }
    this.drawKnob(ctx, 0, knobY, rk, col);
    ctx.restore();
  }

  drawShadow(ctx) {
    const s = G.sill;
    const hgt = clamp((this.restY - this.y) / (G.H * 0.3), 0, 1);
    const a = 0.22 * (1 - hgt);
    if (a <= 0.01) return;
    ctx.fillStyle = `rgba(70,40,15,${a})`;
    ctx.beginPath(); ellipsePath(ctx, this.x, this.restY + this.R * 0.06, this.R * (1 - hgt * 0.5), Math.max(2, s.depth * 0.22), 0); ctx.fill();
  }

  // 外れたあと・持たれているとき。到着したら 'arrive'
  updateFree(dt) {
    const t = G.t;
    switch (this.state) {
      case 'flying': {
        this.flyT += dt;
        this.vy += G.H * 2.3 * dt;
        this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.vr * dt;
        if (this.tier === 2) {
          this.scale = 1 + this.flyT * 2.1;
          this.tilt = damp(this.tilt, 0.35, 2, dt);
          this.alpha = clamp(1.3 - this.flyT * 0.95, 0, 1);
          if (!this.boomed && this.flyT > 0.72) { this.boomed = true; Snd.boom(0); G.shake = Math.max(G.shake, 1); }
          if (this.flyT > 1.6) this.state = 'gone';
          break;
        }
        this.scale = 1 + 0.35 * Math.sin(Math.min(1, this.flyT / 0.6) * Math.PI);
        this.tilt = damp(this.tilt, 1, 3, dt);
        const lo = G.sillMin + this.R, hi = G.sillMax - this.R;
        if (this.x < lo) { this.x = lo; this.vx = Math.abs(this.vx) * 0.5; }
        if (this.x > hi) { this.x = hi; this.vx = -Math.abs(this.vx) * 0.5; }
        if (this.vy > 0 && this.y >= this.restY && this.flyT > 0.15) {
          this.y = this.restY;
          if (this.vy > G.H * 0.25 && this.bounces < 3) {
            this.vy *= -0.33; this.vx *= 0.6; this.vr *= -0.4; this.bounces++;
            Snd.thud(0.4 + 0.3 * this.tier, G.panOf(this.x));
            G.puff(this.x, this.restY, this.R);
          } else {
            this.state = 'resting'; this.vy = 0; this.vx = 0; this.restT = t;
            Snd.thud(0.3, G.panOf(this.x));
          }
        }
        break;
      }
      case 'resting':
        this.rot = damp(this.rot, 0, 7, dt); this.tilt = damp(this.tilt, 1, 6, dt);
        this.scale = damp(this.scale, 1, 6, dt); this.y = damp(this.y, this.restY, 10, dt);
        break;
      case 'held': {
        const p = this.holder;
        if (p) { this.x = damp(this.x, p.x, 22, dt); this.y = damp(this.y, p.y, 22, dt); }
        this.tilt = damp(this.tilt, 0.22, 8, dt); this.scale = damp(this.scale, 1.1, 8, dt); this.rot = damp(this.rot, 0, 8, dt);
        break;
      }
      case 'carried': {
        const hp = this.carrier.holdPoint();
        this.x = damp(this.x, hp.x, 18, dt); this.y = damp(this.y, hp.y - this.R * 0.15, 18, dt);
        this.tilt = damp(this.tilt, 0.55, 6, dt); this.rot = damp(this.rot, 0, 6, dt);
        break;
      }
      case 'tossed': {
        this.flyT += dt;
        const p = clamp(this.flyT / this.dur, 0, 1);
        this.x = lerp(this.sx, this.tx, p);
        this.y = lerp(this.sy, this.ty, p) - Math.sin(p * Math.PI) * this.arcH;
        this.tilt = lerp(this.tilt0, 0, smooth(p));
        this.rot = (1 - p) * this.rot0;
        this.scale = 1 + 0.12 * Math.sin(p * Math.PI);
        if (p >= 1) return 'arrive';
        break;
      }
    }
    return null;
  }

  // ガラスにくっつける
  stickAt(x, y) {
    this.state = 'sticking'; this.stick = 0;
    this.x = x; this.y = y;
    this.ox = 0; this.oy = 0; this.ovx = 0; this.ovy = 0; this.z = -0.25; this.zv = 0;
    this.rot = 0; this.tilt = 0; this.scale = 1; this.alpha = 1;
    this.fingers.clear(); this.prevFingers = 0; this.overT = 0; this.peakZ = 0; this.releasePending = false;
    this.lastRelease = -99; this.gVis = 0; this.helperF = 0;
    G.syncUV(this);
    Snd.stick(1 + this.tier * 0.5, G.panOf(x));
  }

  // 外れる
  popOff(dirx, diry) {
    this.state = 'flying'; this.flyT = 0; this.bounces = 0;
    this.x = this.kx; this.y = this.ky;
    this.rot = 0; this.tilt = 0; this.scale = 1; this.alpha = 1;
    this.fingers.clear(); this.prevFingers = 0; this.helperF = 0; this.overT = 0;
    if (this.tier === 2) {
      this.vx = 0; this.vy = -G.H * 0.55; this.vr = 0.4;
    } else {
      const len = Math.hypot(dirx, diry) || 1;
      this.vx = dirx / len * G.W * 0.25 + rand(-0.08, 0.08) * G.W;
      this.vy = -G.H * rand(0.45, 0.65);
      this.vr = rand(-6, 6);
      this.restY = G.sill.top + G.sill.depth * rand(0.45, 0.8);
    }
  }
}
Cup.nid = 0;
