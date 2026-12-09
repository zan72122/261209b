// 動物たち：手袋を目印に集まってくる
(function () {
  'use strict';
  const B = window.B14;
  const CAM = B.CAM;
  const FX = B.FX;
  const AU = () => B.Audio || { play() {} };
  const rnd = Math.random;

  const AN = (B.Animals = {
    list: [], stalks: [], tracks: [], art: null, idx: 0, since: 0, arrivedAll: false,
  });

  // 集まる場所（m）
  const SPOTS = {
    sparrow: [[-0.34, 1.14], [0.3, 1.17], [0.62, 1.55]],
    squirrel: [-0.4, 1.52],
    hare: [0.44, 1.72],
    fox: [0.02, 2.45],
  };
  const ORDER = ['sparrow', 'enaga', 'squirrel', 'hare', 'fox'];
  const NEED = [0.0, 0.16, 0.35, 0.55, 0.76];

  const kAt = (y) => B.upmY(y) / 100; // 1cmあたりの単位
  const ground = (X, Z) => ({ x: B.px(X, Z), y: B.gy(Z) });

  // ---------- 足あと ----------
  let printSpr = null;
  function makePrint() {
    const c = B.canvas(64, 64);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(28, 36, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(120,140,172,0.75)');
    gr.addColorStop(0.55, 'rgba(150,168,196,0.5)');
    gr.addColorStop(0.85, 'rgba(190,204,224,0.2)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    // 上側のふちの明るいところ
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(32, 30, 24, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    printSpr = c;
  }
  function addPrint(X, Z, sizeM) {
    const p = ground(X, Z);
    const u = B.upm(Z);
    const rx = sizeM * u * 0.5;
    AN.tracks.push({ x: p.x, y: p.y, rx, ry: rx * Math.max(0.22, CAM.HC / Z) * 1.2, age: 0 });
    if (AN.tracks.length > 260) AN.tracks.shift();
  }

  // ---------- 枯れ草（シマエナガがとまる） ----------
  function makeStalks() {
    const r = B.rng(91);
    const base = { X: 0.88, Z: 1.95 };
    AN.stalks = [];
    for (let i = 0; i < 6; i++) {
      const X = base.X + (r() - 0.5) * 0.22, Z = base.Z + (r() - 0.5) * 0.2;
      AN.stalks.push({ X, Z, h: 0.4 + r() * 0.2, rest: (r() - 0.45) * 0.28, th: 0, v: 0, load: 0, seed: (r() * 1e6) | 0, ph: r() * 6 });
    }
    AN.stalks.sort((a, b) => a.Z - b.Z).reverse();
    for (const s of AN.stalks) {
      s.th = s.rest;
      s.head0 = seedHead(s.seed, false);
      s.head1 = seedHead(s.seed, true);
    }
  }
  function seedHead(seed, snow) {
    // 先っぽの穂（ローカル：根元が原点、上が-y、単位cm）
    const r = B.rng(seed);
    return B.sprite(-9, -16, 18, 18, 8, (g) => {
      g.lineCap = 'round';
      const br = [];
      for (let i = 0; i < 9; i++) {
        const y = -1 - i * 1.5;
        const side = i % 2 ? 1 : -1;
        const L = 3.5 + r() * 3 - i * 0.2;
        br.push([0, y, side * L * 0.9, y - L * 0.6]);
      }
      g.strokeStyle = '#7d6a58';
      g.lineWidth = 0.3;
      for (const [x0, y0, x1, y1] of br) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
      for (const [x0, y0, x1, y1] of br) {
        for (let k = 0; k < 5; k++) {
          const t = 0.3 + k * 0.17;
          const x = B.lerp(x0, x1, t), y = B.lerp(y0, y1, t);
          g.fillStyle = B.rgba(B.mix([150, 132, 112], [204, 192, 176], r()), 0.9);
          g.beginPath(); g.arc(x, y - 0.3, 0.55 + r() * 0.35, 0, Math.PI * 2); g.fill();
          if (snow && r() < 0.8) {
            g.fillStyle = 'rgba(248,250,253,0.95)';
            g.beginPath(); g.ellipse(x, y - 0.8, 0.9, 0.5, 0, Math.PI, 0); g.fill();
          }
        }
      }
      if (snow) {
        g.fillStyle = 'rgba(248,250,253,0.95)';
        g.beginPath(); g.ellipse(0, -14.3, 1.6, 1.0, 0, 0, Math.PI * 2); g.fill();
      }
    });
  }
  function stalkGeom(s) {
    const p = ground(s.X, s.Z), u = B.upm(s.Z);
    const H = s.h * u;
    const tip = [p.x + Math.sin(s.th) * H, p.y - Math.cos(s.th) * H];
    const ctl = [p.x + Math.sin(s.th * 0.3) * H * 0.55, p.y - Math.cos(s.th * 0.3) * H * 0.55];
    return { b: [p.x, p.y], c: ctl, t: tip, u };
  }
  function bez(G, s) {
    const a = (1 - s) * (1 - s), b = 2 * s * (1 - s), c = s * s;
    return [a * G.b[0] + b * G.c[0] + c * G.t[0], a * G.b[1] + b * G.c[1] + c * G.t[1]];
  }
  function updateStalks(dt, t) {
    const w = FX.curWind || 0;
    for (const s of AN.stalks) {
      const target = s.rest + w * 0.05 + Math.sin(t * 1.3 + s.ph) * 0.025 + s.load * 0.1 * Math.sign(s.rest || 1);
      s.v += (-(s.th - target) * 16 - s.v * 2.2) * dt;
      s.th += s.v * dt;
    }
  }
  function drawStalk(ctx, s, cover) {
    const G = stalkGeom(s);
    ctx.strokeStyle = 'rgba(104,88,72,1)';
    ctx.lineWidth = Math.max(1, 0.006 * G.u);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(G.b[0], G.b[1]); ctx.quadraticCurveTo(G.c[0], G.c[1], G.t[0], G.t[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(170,150,126,0.6)';
    ctx.lineWidth = Math.max(0.5, 0.0025 * G.u);
    ctx.beginPath(); ctx.moveTo(G.b[0] - 1, G.b[1]); ctx.quadraticCurveTo(G.c[0] - 1, G.c[1], G.t[0] - 1, G.t[1]); ctx.stroke();
    // 穂
    const k = G.u / 100;
    const ang = Math.atan2(G.t[0] - G.c[0], -(G.t[1] - G.c[1]));
    ctx.save();
    ctx.translate(G.t[0], G.t[1]);
    ctx.rotate(ang);
    ctx.scale(k, k);
    ctx.translate(0, 8);
    const c = B.clamp(cover, 0, 1);
    if (c < 0.99) { ctx.globalAlpha = 1; B.drawSprite(ctx, s.head0); }
    if (c > 0.01) { ctx.globalAlpha = c; B.drawSprite(ctx, s.head1); }
    ctx.restore();
    ctx.globalAlpha = 1;
    // 根元の雪
    if (cover > 0.5) {
      ctx.fillStyle = 'rgba(246,248,252,0.9)';
      ctx.beginPath(); ctx.ellipse(G.b[0], G.b[1], 0.03 * G.u, 0.008 * G.u, 0, Math.PI, 0); ctx.fill();
    }
  }

  // ---------- 共通 ----------
  function drawPart(ctx, spr, pv, ang, sx, sy) {
    if (!ang && !sx) { B.drawSprite(ctx, spr); return; }
    ctx.save();
    ctx.translate(pv[0], pv[1]);
    if (ang) ctx.rotate(ang);
    if (sx) ctx.scale(sx, sy || sx);
    ctx.translate(-pv[0], -pv[1]);
    B.drawSprite(ctx, spr);
    ctx.restore();
  }
  function shadow(ctx, x, y, rx, a) {
    B.softShadow(ctx, x, y, rx, rx * 0.22, [70, 86, 120], a);
  }
  const ease = B.easeInOut;

  // ================= スズメ =================
  function Sparrow(i) {
    const [X, Z] = SPOTS.sparrow[i];
    const side = i % 2 ? 1 : -1;
    this.kind = 'sparrow';
    this.home = [X, Z];
    this.X = X; this.Z = Z;
    const g0 = ground(X, Z);
    this.p0 = [g0.x + side * (700 + rnd() * 300), -250 - rnd() * 100];
    this.flyT = 0; this.flyDur = 2.0 + i * 0.35 + rnd() * 0.3;
    this.delay = i * 0.6;
    this.state = 'fly';
    this.dir = side > 0 ? -1 : 1;
    this.alt = 0; this.bodyA = 0; this.headA = 0; this.tailA = 0; this.wing = 0;
    this.t = 0; this.next = 1 + rnd(); this.queue = [];
    this.fluff = 1; this.blink = 0;
  }
  Sparrow.prototype.pos = function () { return ground(this.X, this.Z); };
  Sparrow.prototype.update = function (dt) {
    this.t += dt;
    this.blink = Math.max(0, this.blink - dt);
    if (rnd() < dt * 0.3) this.blink = 0.12;
    if (this.state === 'fly') {
      if (this.delay > 0) { this.delay -= dt; this.hidden = true; return; }
      this.hidden = false;
      this.flyT += dt;
      const t = Math.min(1, this.flyT / this.flyDur);
      const e = B.easeOut(t);
      const g1 = ground(this.X, this.Z);
      this.fx = B.lerp(this.p0[0], g1.x, e);
      const yy = B.lerp(this.p0[1], g1.y, e);
      this.alt = (g1.y - yy) + Math.sin(t * Math.PI) * 40;
      this.wing += dt * (t > 0.85 ? 9 : 15);
      if (t >= 1) {
        this.state = 'idle'; this.alt = 0; this.next = 0.4;
        addPrint(this.X - 0.01, this.Z, 0.012); addPrint(this.X + 0.012, this.Z + 0.01, 0.012);
        if (rnd() < 0.7) AU().play('sparrow', { x: g1.x });
      }
      return;
    }
    if (this.state === 'jump') {
      this.jt += dt;
      const t = this.jt / 0.5;
      this.alt = Math.sin(Math.min(1, t) * Math.PI) * 0.07 * B.upm(this.Z);
      this.wing += dt * 18;
      if (t >= 1) { this.state = 'idle'; this.alt = 0; this.next = 0.3; }
      return;
    }
    // 地面での行動
    if (this.act) {
      const a = this.act;
      a.t += dt;
      const t = Math.min(1, a.t / a.dur);
      if (a.type === 'hop') {
        this.X = B.lerp(a.X0, a.X1, t); this.Z = B.lerp(a.Z0, a.Z1, t);
        this.alt = Math.sin(t * Math.PI) * 0.035 * B.upm(this.Z);
        if (t >= 1) { addPrint(this.X - 0.008, this.Z, 0.01); addPrint(this.X + 0.008, this.Z + 0.006, 0.01); }
      } else if (a.type === 'peck') {
        this.bodyA = Math.sin(t * Math.PI) * 0.65;
        if (t > 0.45 && !a.puffed) {
          a.puffed = true;
          const p = this.pos(), k = kAt(p.y);
          FX.puff(p.x + this.dir * 8 * k, p.y, 3 * k, 1, 0.3);
        }
      } else if (a.type === 'look') {
        this.headA = Math.sin(t * Math.PI) * a.amt;
      } else if (a.type === 'fluff') {
        this.fluff = 1 + Math.sin(t * Math.PI) * 0.06;
      } else if (a.type === 'tail') {
        this.tailA = Math.sin(t * Math.PI * 2) * 0.25;
      }
      if (t >= 1) { this.act = null; this.alt = 0; this.bodyA = 0; this.headA = 0; this.fluff = 1; this.tailA = 0; }
      return;
    }
    this.next -= dt;
    if (this.next > 0) return;
    this.next = 0.35 + rnd() * 1.6;
    const r = rnd();
    if (this.lookMitten) {
      this.lookMitten = false;
      const m = B.mittenPos();
      this.dir = m.x > this.pos().x ? 1 : -1;
      this.act = { type: 'look', t: 0, dur: 0.8, amt: -0.25 };
      return;
    }
    if (r < 0.38) {
      // ぴょんと跳ねる
      let X1 = this.X + (rnd() - 0.5) * 0.18, Z1 = this.Z + (rnd() - 0.5) * 0.1;
      X1 = B.clamp(X1, this.home[0] - 0.1, this.home[0] + 0.1);
      Z1 = B.clamp(Z1, this.home[1] - 0.05, this.home[1] + 0.06);
      if (Math.abs(X1) < 0.26 && Math.abs(Z1 - 1.38) < 0.22) X1 = this.X;
      this.dir = X1 >= this.X ? 1 : -1;
      this.act = { type: 'hop', t: 0, dur: 0.2, X0: this.X, Z0: this.Z, X1, Z1 };
      this.next = rnd() < 0.5 ? 0.05 : this.next;
    } else if (r < 0.66) this.act = { type: 'peck', t: 0, dur: 0.28 };
    else if (r < 0.76) this.dir *= -1;
    else if (r < 0.88) this.act = { type: 'look', t: 0, dur: 0.7, amt: (rnd() - 0.5) * 0.7 };
    else if (r < 0.94) this.act = { type: 'tail', t: 0, dur: 0.35 };
    else this.act = { type: 'fluff', t: 0, dur: 1.4 };
  };
  Sparrow.prototype.react = function () {
    if (this.state !== 'idle') return;
    this.act = null; this.bodyA = 0; this.headA = 0;
    this.state = 'jump'; this.jt = 0;
    AU().play('sparrow', { x: this.pos().x });
  };
  Sparrow.prototype.ground = function () { return this.pos().y; };
  Sparrow.prototype.hitR = function () { const p = this.pos(); return { x: p.x, y: p.y - 6 * kAt(p.y), r: 11 * kAt(p.y) }; };
  Sparrow.prototype.draw = function (ctx, A) {
    if (this.hidden) return;
    const p = this.pos();
    const k = kAt(p.y);
    const x = this.state === 'fly' ? this.fx : p.x;
    const flying = this.state === 'fly' || this.state === 'jump';
    shadow(ctx, x, p.y, 6.5 * k, flying ? 0.3 * B.clamp(1 - this.alt / (30 * k), 0.2, 1) : 0.45);
    ctx.save();
    ctx.translate(x, p.y - this.alt);
    ctx.scale(this.dir * k * this.fluff, k * this.fluff);
    if (flying) {
      const f = Math.sin(this.wing);
      ctx.rotate(this.state === 'fly' ? -0.12 : -0.05);
      ctx.save(); ctx.translate(1.5, -8.5); ctx.scale(1, f * 0.9); ctx.globalAlpha = 0.85; B.drawSprite(ctx, A.spread); ctx.restore();
      ctx.globalAlpha = 1;
      drawPart(ctx, A.tail, A.tailPivot, -0.1);
      B.drawSprite(ctx, A.body);
      drawPart(ctx, A.head, A.headPivot, -0.1);
      ctx.save(); ctx.translate(0.5, -8.0); ctx.scale(1, f); B.drawSprite(ctx, A.spread); ctx.restore();
    } else {
      // あし
      ctx.strokeStyle = A.legCol;
      ctx.lineWidth = 0.38;
      ctx.lineCap = 'round';
      for (const l of A.legs) {
        ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[0] + 0.3, -0.1); ctx.lineTo(l[0] + 1.5, 0); ctx.stroke();
      }
      ctx.save();
      ctx.translate(0.6, -2.8); ctx.rotate(this.bodyA); ctx.translate(-0.6, 2.8);
      drawPart(ctx, A.tail, A.tailPivot, this.tailA - this.bodyA * 0.5);
      B.drawSprite(ctx, A.body);
      B.drawSprite(ctx, A.wing);
      drawPart(ctx, A.head, A.headPivot, this.headA + this.bodyA * 0.4);
      if (this.blink > 0) {
        ctx.fillStyle = '#8a6a50';
        ctx.save(); ctx.translate(A.headPivot[0], A.headPivot[1]); ctx.rotate(this.headA + this.bodyA * 0.4); ctx.translate(-A.headPivot[0], -A.headPivot[1]);
        ctx.beginPath(); ctx.ellipse(6.0, -10.95, 0.62, 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  };

  // ================= シマエナガ =================
  function Enaga(i) {
    this.kind = 'enaga';
    this.si = i === 0 ? 1 : 4;
    this.s = 0.82 + rnd() * 0.08;
    this.state = 'fly';
    this.flyT = 0; this.flyDur = 2.2 + i * 0.5;
    this.delay = i * 0.9;
    this.dir = -1;
    this.wing = 0; this.tailA = 0; this.tilt = 0; this.puff = 1;
    this.next = 1; this.t = 0;
    this.p0 = [1700 + rnd() * 200, -200 - rnd() * 100];
  }
  Enaga.prototype.perch = function () {
    const st = AN.stalks[this.si];
    const G = stalkGeom(st);
    const p = bez(G, this.s);
    return { x: p[0], y: p[1], k: B.upm(st.Z) / 100, gy: G.b[1], st };
  };
  Enaga.prototype.update = function (dt) {
    this.t += dt;
    if (this.state === 'fly') {
      if (this.delay > 0) { this.delay -= dt; this.hidden = true; return; }
      this.hidden = false;
      this.flyT += dt;
      const t = Math.min(1, this.flyT / this.flyDur);
      const e = B.easeOut(t);
      const pp = this.perch();
      this.fx = B.lerp(this.p0[0], pp.x, e) + Math.sin(t * 9) * 8 * (1 - t);
      this.fy = B.lerp(this.p0[1], pp.y, e) - Math.sin(t * Math.PI) * 50 + Math.sin(t * 13) * 10 * (1 - t);
      this.wing += dt * 26;
      if (t >= 1) {
        this.state = 'perch'; this.next = 0.6;
        pp.st.v += 0.6 * (pp.st.th >= 0 ? 1 : -1);
        pp.st.load += 1;
        AU().play('enaga', { x: pp.x });
      }
      return;
    }
    if (this.act) {
      const a = this.act;
      a.t += dt;
      const t = Math.min(1, a.t / a.dur);
      if (a.type === 'tail') this.tailA = Math.sin(t * Math.PI * 2) * 0.35;
      if (a.type === 'tilt') this.tilt = Math.sin(t * Math.PI) * a.amt;
      if (a.type === 'puff') this.puff = 1 + Math.sin(t * Math.PI) * 0.08;
      if (a.type === 'hopto') {
        // 別の草へ
        const from = a.from, to = this.perch();
        this.fx = B.lerp(from.x, to.x, t);
        this.fy = B.lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 40;
        this.wing += dt * 26;
      }
      if (t >= 1) {
        if (a.type === 'hopto') {
          this.state = 'perch';
          const pp = this.perch(); pp.st.v += 0.5; pp.st.load += 1;
        }
        this.act = null; this.tailA = 0; this.tilt = 0; this.puff = 1;
      }
      return;
    }
    this.next -= dt;
    if (this.next > 0) return;
    this.next = 0.6 + rnd() * 2.2;
    const r = rnd();
    if (r < 0.35) this.act = { type: 'tail', t: 0, dur: 0.3 };
    else if (r < 0.65) this.act = { type: 'tilt', t: 0, dur: 0.9, amt: (rnd() - 0.5) * 0.5 };
    else if (r < 0.8) { this.dir *= -1; }
    else if (r < 0.92) this.act = { type: 'puff', t: 0, dur: 1.4 };
    else this.flit();
  };
  Enaga.prototype.flit = function () {
    const from = this.perch();
    from.st.load = Math.max(0, from.st.load - 1);
    from.st.v -= 0.5;
    let ni = this.si;
    const others = AN.list.filter((a) => a.kind === 'enaga' && a !== this).map((a) => a.si);
    for (let k = 0; k < 6; k++) { ni = (Math.random() * AN.stalks.length) | 0; if (ni !== this.si && others.indexOf(ni) < 0) break; }
    this.si = ni;
    this.s = 0.8 + rnd() * 0.1;
    this.state = 'hop';
    this.act = { type: 'hopto', t: 0, dur: 0.6, from };
    const to = this.perch();
    this.dir = to.x > from.x ? 1 : -1;
  };
  Enaga.prototype.react = function () {
    if (this.state !== 'perch' || this.act) return;
    AU().play('enaga', { x: this.perch().x });
    this.flit();
  };
  Enaga.prototype.ground = function () { return this.perch().gy + 2; };
  Enaga.prototype.hitR = function () { const p = this.perch(); return { x: p.x, y: p.y - 4 * p.k, r: 9 * p.k }; };
  Enaga.prototype.draw = function (ctx, A) {
    if (this.hidden) return;
    const p = this.perch();
    const flying = this.state === 'fly' || this.state === 'hop';
    const x = flying ? this.fx : p.x, y = flying ? this.fy : p.y;
    const k = p.k;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(this.dir * k * this.puff, k * this.puff);
    ctx.rotate(this.tilt);
    if (flying) {
      const f = Math.sin(this.wing);
      ctx.save(); ctx.translate(0.5, -4.8); ctx.scale(1, f); ctx.globalAlpha = 0.8; B.drawSprite(ctx, A.spread); ctx.restore();
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = A.legCol; ctx.lineWidth = 0.3;
      for (const l of A.legs) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[0] + 0.2, 0); ctx.stroke(); }
    }
    drawPart(ctx, A.tail, A.tailPivot, this.tailA + (flying ? -0.2 : 0));
    B.drawSprite(ctx, A.body);
    if (flying) {
      const f = Math.sin(this.wing);
      ctx.save(); ctx.translate(0, -4.6); ctx.scale(1, f); B.drawSprite(ctx, A.spread); ctx.restore();
    } else B.drawSprite(ctx, A.wing);
    ctx.restore();
  };

  // ================= エゾリス =================
  function Squirrel() {
    this.kind = 'squirrel';
    this.state = 'top';
    this.t = 0;
    const ti = B.treeInfo;
    this.trunkX = ti.ox + 0.06 * ti.u;
    this.yTop = ti.oy - 2.0 * ti.u;
    this.yBase = ti.oy - 0.05 * ti.u;
    this.ty = this.yTop;
    this.X = B.LAYOUT.tree.X + 0.25; this.Z = B.LAYOUT.tree.Z - 0.3;
    this.dir = 1; this.alt = 0; this.headA = 0; this.tailA = 0; this.nib = 0; this.ear = 0;
    this.next = 1;
    this.alpha = 0;
  }
  Squirrel.prototype.update = function (dt) {
    this.t += dt;
    const ti = B.treeInfo;
    if (this.state === 'top') {
      this.alpha = Math.min(1, this.alpha + dt * 2);
      this.headA = Math.sin(this.t * 3) * 0.2;
      if (this.t > 1.6) { this.state = 'down'; this.t = 0; AU().play('squirrel', { x: this.trunkX }); }
      return;
    }
    if (this.state === 'down') {
      const d = 2.2;
      const t = Math.min(1, this.t / d);
      this.ty = B.lerp(this.yTop, this.yBase, t) + Math.abs(Math.sin(this.t * 10)) * -3;
      this.gait = this.t * 10;
      if (t >= 1) { this.state = 'pause'; this.t = 0; }
      return;
    }
    if (this.state === 'pause') {
      // 手袋に気づく
      this.headA = -0.15;
      if (this.t > 0.9) {
        this.state = 'run'; this.t = 0;
        this.X0 = B.LAYOUT.tree.X + 0.32; this.Z0 = B.LAYOUT.tree.Z - 0.25;
        this.X = this.X0; this.Z = this.Z0;
        this.dist = Math.hypot(SPOTS.squirrel[0] - this.X0, SPOTS.squirrel[1] - this.Z0);
        this.bound = 0;
      }
      return;
    }
    if (this.state === 'run') {
      const speed = 2.4; // m/s
      const t = Math.min(1, (this.t * speed) / this.dist);
      const e = t < 0.85 ? t : 0.85 + (1 - Math.pow(1 - (t - 0.85) / 0.15, 2)) * 0.15;
      this.X = B.lerp(this.X0, SPOTS.squirrel[0], e);
      this.Z = B.lerp(this.Z0, SPOTS.squirrel[1], e);
      const ph = this.t * 3.4;
      this.gait = ph * Math.PI * 2;
      const b = Math.floor(ph);
      if (b !== this.bound) { this.bound = b; addPrint(this.X - 0.03, this.Z, 0.03); addPrint(this.X + 0.03, this.Z + 0.02, 0.03); addPrint(this.X - 0.01, this.Z - 0.05, 0.02); }
      this.alt = Math.abs(Math.sin(ph * Math.PI)) * 0.08 * B.upm(this.Z);
      if (t >= 1) { this.state = 'sit'; this.t = 0; this.alt = 0; this.next = 1.5; AU().play('squirrel', { x: B.px(this.X, this.Z) }); }
      return;
    }
    if (this.state === 'jump') {
      const t = this.t / 0.45;
      this.alt = Math.sin(Math.min(1, t) * Math.PI) * 0.07 * B.upm(this.Z);
      this.tailA = Math.sin(t * Math.PI * 3) * 0.15;
      if (t >= 1) { this.state = 'sit'; this.alt = 0; this.tailA = 0; this.t = 0; }
      return;
    }
    // すわって、くるみを食べる
    this.nib = Math.max(0, Math.sin(this.t * 14)) * (Math.sin(this.t * 0.9) > -0.2 ? 1 : 0);
    this.tailA = Math.sin(this.t * 1.3) * 0.03;
    this.ear = Math.max(0, this.ear - dt * 3);
    if (this.act) {
      const a = this.act; a.t += dt;
      const t = Math.min(1, a.t / a.dur);
      if (a.type === 'look') this.headA = Math.sin(t * Math.PI) * a.amt;
      if (a.type === 'flick') this.tailA = Math.sin(t * Math.PI * 4) * 0.12;
      if (t >= 1) { this.act = null; this.headA = 0; }
      return;
    }
    this.next -= dt;
    if (this.next <= 0) {
      this.next = 1.5 + rnd() * 3;
      const r = rnd();
      if (r < 0.45) this.act = { type: 'look', t: 0, dur: 1.2, amt: (rnd() - 0.6) * 0.45 };
      else if (r < 0.7) this.act = { type: 'flick', t: 0, dur: 0.5 };
      else this.ear = 1;
    }
  };
  Squirrel.prototype.react = function () {
    if (this.state !== 'sit') return;
    this.state = 'jump'; this.t = 0; this.act = null;
    AU().play('squirrel', { x: B.px(this.X, this.Z) });
  };
  Squirrel.prototype.ground = function () {
    if (this.state === 'top' || this.state === 'down' || this.state === 'pause') return B.treeInfo.oy + 1;
    return B.gy(this.Z);
  };
  Squirrel.prototype.hitR = function () {
    if (this.state === 'top' || this.state === 'down' || this.state === 'pause') { const k = B.treeInfo.u / 100; return { x: this.trunkX, y: this.ty, r: 20 * k }; }
    const y = B.gy(this.Z), k = kAt(y);
    return { x: B.px(this.X, this.Z), y: y - 12 * k, r: 15 * k };
  };
  Squirrel.prototype.draw = function (ctx, A) {
    const ti = B.treeInfo;
    if (this.state === 'top' || this.state === 'down' || this.state === 'pause') {
      const k = ti.u / 100;
      ctx.save();
      ctx.globalAlpha = this.alpha;
      ctx.translate(this.trunkX + (state().treeSway || 0) * 4, this.ty);
      ctx.scale(k, k);
      // 頭を下にして幹をおりる
      ctx.rotate(Math.PI / 2);
      if (this.state === 'top') { ctx.rotate(-0.3); }
      const sq = this.state === 'down' ? 1 + Math.sin(this.gait) * 0.08 : 1;
      ctx.scale(sq, 2 - sq);
      runDraw(ctx, A, this.state === 'down' ? this.gait : 0, this.headA);
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }
    const y = B.gy(this.Z), x = B.px(this.X, this.Z), k = kAt(y);
    shadow(ctx, x, y, 9 * k, this.state === 'run' ? 0.3 : 0.45);
    ctx.save();
    ctx.translate(x, y - this.alt);
    ctx.scale(this.dir * k, k);
    if (this.state === 'run') {
      const sq = 1 + Math.sin(this.gait) * 0.12;
      ctx.scale(sq, 2 - sq);
      runDraw(ctx, A, this.gait, 0);
    } else {
      drawPart(ctx, A.tail, A.tailPivot, this.tailA);
      B.drawSprite(ctx, A.body);
      B.drawSprite(ctx, A.haunch);
      B.drawSprite(ctx, A.foot);
      ctx.save();
      ctx.translate(0, -this.nib * 0.35);
      B.drawSprite(ctx, A.hands);
      ctx.restore();
      ctx.save();
      ctx.translate(A.headPivot[0], A.headPivot[1]);
      ctx.rotate(this.headA + this.nib * 0.04);
      ctx.translate(-A.headPivot[0], -A.headPivot[1]);
      drawPart(ctx, A.ear, [2.8, -21.6], -this.ear * 0.25);
      B.drawSprite(ctx, A.head);
      ctx.restore();
    }
    ctx.restore();
  };
  function runDraw(ctx, A, gait, headA) {
    // あし（前後に動く）
    const s = Math.sin(gait), c = Math.cos(gait);
    ctx.strokeStyle = B.rgba(B.shade(A.col, -0.15));
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(5.5, -5.5); ctx.lineTo(7 + s * 4, -0.5); ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-5.5, -5.5); ctx.lineTo(-6 - s * 4.5, -0.5 + Math.max(0, c) * -1); ctx.stroke();
    drawPart(ctx, A.runTail, [-7.8, -6.8], -0.15 + s * 0.12);
    B.drawSprite(ctx, A.run);
    drawPart(ctx, A.runHead, [7.5, -8.5], headA);
  }

  // ================= ユキウサギ =================
  function Hare() {
    this.kind = 'hare';
    this.X = 0.25; this.Z = 15.5;
    this.state = 'peek'; this.t = 0; this.alpha = 0;
    this.dir = -1;
    this.alt = 0; this.earA = 0; this.ear2A = 0; this.headA = 0; this.nose = 0;
    this.next = 1;
  }
  Hare.prototype.update = function (dt) {
    this.t += dt;
    this.nose = Math.sin(this.t * 22) * (Math.sin(this.t * 0.8) > 0 ? 1 : 0);
    if (this.state === 'peek') {
      this.alpha = Math.min(1, this.t / 0.8);
      this.earA = Math.sin(this.t * 2.5) * 0.15;
      if (this.t > 2.0) {
        this.state = 'hop'; this.t = 0;
        this.X0 = this.X; this.Z0 = this.Z;
        this.hops = 0;
        AU().play('hare', { x: B.px(this.X, this.Z) });
      }
      return;
    }
    if (this.state === 'hop') {
      // 遠くから大きく跳ねて近づく
      const [X1, Z1] = SPOTS.hare;
      const period = 0.42;
      const ph = this.t / period;
      const n = Math.floor(ph);
      const f = ph - n;
      // 1回の跳躍で進む距離は奥ほど大きい
      if (!this.seg || this.seg.n !== n) {
        const remain = Math.hypot(X1 - this.X, Z1 - this.Z);
        const step = Math.min(remain, B.clamp(0.25 * this.Z, 0.35, 1.6));
        const ux = (X1 - this.X) / (remain || 1), uz = (Z1 - this.Z) / (remain || 1);
        this.seg = { n, X0: this.X, Z0: this.Z, X1: this.X + ux * step, Z1: this.Z + uz * step, last: remain <= step + 1e-4 };
        if (n > 0) {
          addPrint(this.X - 0.05, this.Z - 0.12, 0.05); addPrint(this.X + 0.05, this.Z - 0.12, 0.05);
          addPrint(this.X, this.Z + 0.06, 0.035); addPrint(this.X + 0.01, this.Z + 0.16, 0.035);
          AU().play('thump', { soft: true, x: B.px(this.X, this.Z) });
        }
      }
      const sg = this.seg;
      const e = f;
      this.X = B.lerp(sg.X0, sg.X1, e); this.Z = B.lerp(sg.Z0, sg.Z1, e);
      this.alt = Math.sin(f * Math.PI) * Math.min(0.25, 0.06 * sg.Z0 + 0.06) * B.upm(this.Z);
      this.airborne = f > 0.08 && f < 0.92;
      this.dir = sg.X1 >= sg.X0 ? 1 : -1;
      if (Math.abs(sg.X1 - sg.X0) < 0.02) this.dir = -1;
      if (sg.last && f > 0.97) {
        this.state = 'sit'; this.t = 0; this.alt = 0; this.airborne = false;
        this.dir = -1; this.next = 1;
        addPrint(this.X - 0.05, this.Z - 0.1, 0.05); addPrint(this.X + 0.05, this.Z - 0.1, 0.05);
      }
      return;
    }
    if (this.state === 'jump') {
      const t = this.t / 0.5;
      this.alt = Math.sin(Math.min(1, t) * Math.PI) * 0.08 * B.upm(this.Z);
      this.earA = -0.2 * Math.sin(Math.min(1, t) * Math.PI);
      if (t >= 1) { this.state = 'sit'; this.alt = 0; this.t = 0; this.earA = 0; }
      return;
    }
    // すわる
    if (this.act) {
      const a = this.act; a.t += dt;
      const t = Math.min(1, a.t / a.dur);
      if (a.type === 'ear') this.earA = Math.sin(t * Math.PI) * a.amt;
      if (a.type === 'ear2') this.ear2A = Math.sin(t * Math.PI) * a.amt;
      if (a.type === 'look') this.headA = Math.sin(t * Math.PI) * a.amt;
      if (a.type === 'groom') this.headA = Math.sin(t * Math.PI) * 0.35;
      if (t >= 1) { this.act = null; this.earA = 0; this.ear2A = 0; this.headA = 0; }
      return;
    }
    this.next -= dt;
    if (this.next <= 0) {
      this.next = 1.2 + rnd() * 2.5;
      const r = rnd();
      if (r < 0.3) this.act = { type: 'ear', t: 0, dur: 0.9, amt: 0.3 + rnd() * 0.3 };
      else if (r < 0.55) this.act = { type: 'ear2', t: 0, dur: 0.8, amt: -0.35 };
      else if (r < 0.8) this.act = { type: 'look', t: 0, dur: 1.4, amt: (rnd() - 0.5) * 0.3 };
      else this.act = { type: 'groom', t: 0, dur: 1.6 };
    }
  };
  Hare.prototype.react = function () {
    if (this.state !== 'sit') return;
    this.state = 'jump'; this.t = 0; this.act = null;
    AU().play('thump', { x: B.px(this.X, this.Z) });
  };
  Hare.prototype.ground = function () { return B.gy(this.Z); };
  Hare.prototype.hitR = function () { const y = B.gy(this.Z), k = kAt(y); return { x: B.px(this.X, this.Z), y: y - 13 * k, r: 18 * k }; };
  Hare.prototype.draw = function (ctx, A) {
    const y = B.gy(this.Z), x = B.px(this.X, this.Z), k = kAt(y);
    ctx.save();
    ctx.globalAlpha = this.alpha;
    shadow(ctx, x, y, 13 * k, this.airborne ? 0.25 : 0.45);
    ctx.translate(x, y - this.alt);
    ctx.scale(this.dir * k, k);
    if (this.state === 'hop' && this.airborne) {
      ctx.rotate(-0.1);
      B.drawSprite(ctx, A.hop);
      ctx.save(); ctx.translate(-1.5, 6.5); ctx.rotate(0.25);
      drawPart(ctx, A.ear2, A.earPivot, 0.5);
      B.drawSprite(ctx, A.head);
      drawPart(ctx, A.ear, A.earPivot, 0.45);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(A.headPivot[0], A.headPivot[1]); ctx.rotate(this.headA); ctx.translate(-A.headPivot[0], -A.headPivot[1]);
      drawPart(ctx, A.ear2, A.earPivot, this.ear2A + this.earA * 0.5);
      ctx.restore();
      const br = 1 + Math.sin(this.t * 2.2) * 0.012;
      ctx.save(); ctx.translate(0, 0); ctx.scale(1, br); B.drawSprite(ctx, A.body); ctx.restore();
      ctx.save();
      ctx.translate(A.headPivot[0], A.headPivot[1]); ctx.rotate(this.headA); ctx.translate(-A.headPivot[0], -A.headPivot[1]);
      ctx.save(); ctx.translate(this.nose * 0.06, 0); B.drawSprite(ctx, A.head); ctx.restore();
      drawPart(ctx, A.ear, A.earPivot, this.earA);
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  // ================= キタキツネ =================
  function Fox() {
    this.kind = 'fox';
    this.state = 'enter'; this.t = 0;
    const v = AN.view;
    this.Z = 3.2;
    this.X = B.Xof(v.x1 + 260, this.Z);
    this.X0 = this.X; this.Z0 = this.Z;
    this.dir = -1;
    this.gait = 0; this.headA = 0; this.tailA = 0; this.lie = 0; this.blink = 0; this.ear = 0; this.sleep = 0;
    this.next = 2;
  }
  Fox.prototype.update = function (dt) {
    this.t += dt;
    this.blink = Math.max(0, this.blink - dt);
    if (this.state === 'enter') {
      const [X1, Z1] = SPOTS.fox;
      const dist = Math.hypot(X1 - this.X0, Z1 - this.Z0);
      const speed = 1.15;
      const t = Math.min(1, (this.t * speed) / dist);
      const e = t < 0.8 ? t : 0.8 + (1 - Math.pow(1 - (t - 0.8) / 0.2, 2)) * 0.2;
      // すこし手前にふくらむ道
      this.X = B.lerp(this.X0, X1, e);
      this.Z = B.lerp(this.Z0, Z1, e) - Math.sin(e * Math.PI) * 0.5;
      const sp = t < 0.8 ? 1 : (1 - t) * 5;
      this.gait += dt * 7.5 * Math.max(0.2, sp);
      this.headA = Math.sin(this.gait * 0.5) * 0.03;
      if (Math.floor(this.gait / Math.PI) !== this.lastStep) {
        this.lastStep = Math.floor(this.gait / Math.PI);
        addPrint(this.X + 0.1, this.Z, 0.045);
      }
      if (t >= 1) { this.state = 'sniff'; this.t = 0; AU().play('fox', { x: B.px(this.X, this.Z) }); }
      return;
    }
    if (this.state === 'sniff') {
      // 手袋のにおいをかぐ
      this.headA = Math.sin(Math.min(1, this.t / 0.8) * Math.PI * 0.5) * 0.35 + Math.sin(this.t * 9) * 0.02;
      if (this.t > 2.4) { this.state = 'down'; this.t = 0; }
      return;
    }
    if (this.state === 'down') {
      this.lie = Math.min(1, this.t / 0.9);
      this.headA = 0.35 * (1 - this.lie);
      if (this.lie >= 1) { this.state = 'rest'; this.t = 0; this.next = 2; }
      return;
    }
    if (this.state === 'lift') {
      const t = this.t / 1.2;
      this.headA = -Math.sin(Math.min(1, t) * Math.PI) * 0.18;
      this.ear = Math.sin(Math.min(1, t) * Math.PI);
      this.tailA = Math.sin(t * Math.PI * 3) * 0.05;
      this.sleep = 0;
      if (t >= 1) { this.state = 'rest'; this.t = 0; this.headA = 0; this.ear = 0; this.tailA = 0; }
      return;
    }
    // 休む・ねむる
    const st = state();
    const sleepy = st.phase === 'cycle' && ((st.cycleT % 240) > 175 && (st.cycleT % 240) < 225);
    this.sleep = B.clamp(this.sleep + (sleepy ? dt : -dt) * 0.5, 0, 1);
    if (rnd() < dt * 0.25 && this.sleep < 0.5) this.blink = 0.15;
    if (this.act) {
      const a = this.act; a.t += dt;
      const t = Math.min(1, a.t / a.dur);
      if (a.type === 'ear') this.ear = Math.sin(t * Math.PI);
      if (a.type === 'look') this.headA = Math.sin(t * Math.PI) * a.amt;
      if (a.type === 'tail') this.tailA = Math.sin(t * Math.PI * 2) * 0.04;
      if (t >= 1) { this.act = null; this.ear = 0; this.headA = 0; this.tailA = 0; }
      return;
    }
    this.next -= dt;
    if (this.next <= 0) {
      this.next = 2 + rnd() * 3;
      const r = rnd();
      if (r < 0.4) this.act = { type: 'ear', t: 0, dur: 0.4 };
      else if (r < 0.7) this.act = { type: 'look', t: 0, dur: 2, amt: (rnd() - 0.5) * 0.25 };
      else this.act = { type: 'tail', t: 0, dur: 1.2 };
    }
  };
  Fox.prototype.react = function () {
    if (this.state !== 'rest') return;
    this.state = 'lift'; this.t = 0; this.act = null;
    AU().play('fox', { x: B.px(this.X, this.Z) });
  };
  Fox.prototype.ground = function () { return B.gy(this.Z); };
  Fox.prototype.hitR = function () { const y = B.gy(this.Z), k = kAt(y); return { x: B.px(this.X, this.Z), y: y - 18 * k, r: 30 * k }; };
  Fox.prototype.draw = function (ctx, A) {
    const y = B.gy(this.Z), x = B.px(this.X, this.Z), k = kAt(y);
    shadow(ctx, x, y, 30 * k, 0.4);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(this.dir * k, k);
    const lie = this.lie;
    if (lie < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - lie;
      ctx.translate(0, lie * 12);
      // 足（トロット）
      const legs = [
        [A.legs.front[0], this.gait], [A.legs.hind[1], this.gait],
        [A.legs.front[1], this.gait + Math.PI], [A.legs.hind[0], this.gait + Math.PI],
      ];
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const [hp, ph] = legs[i];
        const far = i < 2 ? 0 : 1;
        const sw = this.state === 'enter' ? Math.sin(ph) * 0.45 : 0;
        const lift = this.state === 'enter' ? Math.max(0, Math.cos(ph)) * 3 : 0;
        const kx = hp[0] + Math.sin(sw) * 12, ky = hp[1] + 14;
        const fx = hp[0] + Math.sin(sw) * 22 - (hp[0] > 0 ? 2 : -2), fy = -lift;
        ctx.strokeStyle = far ? '#7a4a28' : '#b8743a';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(hp[0], hp[1]); ctx.lineTo(kx, ky); ctx.stroke();
        ctx.strokeStyle = far ? '#1e1612' : '#2c201a';
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.lineTo(fx + 3, fy); ctx.stroke();
      }
      drawPart(ctx, A.tail, A.tailPivot, Math.sin(this.gait) * 0.06 - 0.05);
      B.drawSprite(ctx, A.body);
      ctx.save();
      ctx.translate(A.headPivot[0], A.headPivot[1]); ctx.rotate(this.headA); ctx.translate(-A.headPivot[0], -A.headPivot[1]);
      B.drawSprite(ctx, A.ear2);
      B.drawSprite(ctx, A.head);
      B.drawSprite(ctx, A.ear);
      ctx.restore();
      ctx.restore();
    }
    if (lie > 0) {
      ctx.save();
      ctx.globalAlpha = lie;
      const br = 1 + Math.sin(this.t * (1.6 - this.sleep * 0.5)) * 0.015;
      ctx.scale(1, br);
      B.drawSprite(ctx, A.lie);
      drawPart(ctx, A.lieTail, [-25, -8], this.tailA);
      ctx.save();
      ctx.translate(-12, 22 + this.sleep * 3);
      ctx.translate(A.headPivot[0], A.headPivot[1]); ctx.rotate(this.headA + this.sleep * 0.22); ctx.translate(-A.headPivot[0], -A.headPivot[1]);
      drawPart(ctx, A.ear2, [33, -53], -this.ear * 0.2);
      B.drawSprite(ctx, A.head);
      drawPart(ctx, A.ear, [28, -53], -this.ear * 0.3);
      if (this.blink > 0 || this.sleep > 0.3) {
        // まぶた
        ctx.strokeStyle = '#7a4420';
        ctx.lineWidth = 0.9;
        ctx.fillStyle = '#c88044';
        ctx.beginPath(); ctx.ellipse(33.4, -49.6, 1.4, 0.95, -0.25, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(32.0, -49.4); ctx.quadraticCurveTo(33.4, -48.6, 34.8, -49.8); ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }
    ctx.restore();
  };

  // ---------- 全体 ----------
  let STATE = null;
  const state = () => STATE || {};

  AN.init = function () {
    makePrint();
    makeStalks();
  };
  function artFor(kind) {
    AN.art = AN.art || {};
    if (AN.art[kind]) return AN.art[kind];
    const px = AN.pxScale || 1.5;
    const res = (kmax) => B.clamp(px * kmax * 1.05, 5, 30);
    if (kind === 'sparrow') AN.art[kind] = B.ART.sparrow(res(10));
    if (kind === 'enaga') AN.art[kind] = B.ART.enaga(res(6.5));
    if (kind === 'squirrel') AN.art[kind] = B.ART.squirrel(res(8));
    if (kind === 'hare') AN.art[kind] = B.ART.hare(res(7.2));
    if (kind === 'fox') AN.art[kind] = B.ART.fox(res(4.8));
    return AN.art[kind];
  }
  AN.setScale = function (pxPerUnit) {
    if (AN.pxScale && Math.abs(AN.pxScale - pxPerUnit) / AN.pxScale < 0.2) return;
    AN.pxScale = pxPerUnit;
    AN.art = {};
  };

  function spawn(kind) {
    artFor(kind);
    if (kind === 'sparrow') for (let i = 0; i < 3; i++) AN.list.push(new Sparrow(i));
    if (kind === 'enaga') for (let i = 0; i < 2; i++) AN.list.push(new Enaga(i));
    if (kind === 'squirrel') AN.list.push(new Squirrel());
    if (kind === 'hare') AN.list.push(new Hare());
    if (kind === 'fox') AN.list.push(new Fox());
  }
  AN.spawn = spawn;

  AN.update = function (dt, st, view) {
    STATE = st;
    AN.view = view;
    updateStalks(dt, st.t);
    if (st.phase === 'gather' || st.phase === 'cycle') {
      AN.since += dt;
      if (AN.idx < ORDER.length && st.gatherT > 2.5 && st.A >= NEED[AN.idx] && (AN.idx === 0 || AN.since > 11)) {
        spawn(ORDER[AN.idx]);
        AN.idx++;
        AN.since = 0;
      }
      // 次に来る動物の絵を前もって用意
      if (AN.idx < ORDER.length && AN.since > 3 && !AN.art[ORDER[AN.idx]]) artFor(ORDER[AN.idx]);
    } else if (st.phase === 'storm' && !AN.art.sparrow && st.tStorm > 7) {
      artFor('sparrow');
    }
    for (const a of AN.list) a.update(dt);
    // 足あとは雪にうもれていく
    for (let i = AN.tracks.length - 1; i >= 0; i--) {
      const p = AN.tracks[i];
      p.age += dt;
      if (p.age > 120) AN.tracks.splice(i, 1);
    }
  };

  AN.drawTracks = function (ctx) {
    if (!printSpr) return;
    for (const p of AN.tracks) {
      const a = Math.min(1, p.age * 4) * (1 - p.age / 120);
      ctx.globalAlpha = a * 0.85;
      ctx.drawImage(printSpr, p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2);
    }
    ctx.globalAlpha = 1;
  };

  AN.drawables = function (list, ctx) {
    const cover = Math.min(1, (state().cover || 0) * 1.1 - 0.1);
    for (const s of AN.stalks) list.push({ y: B.gy(s.Z), draw: () => drawStalk(ctx, s, cover) });
    for (const a of AN.list) {
      const A = AN.art[a.kind];
      if (!A) continue;
      list.push({ y: a.ground(), draw: () => a.draw(ctx, A) });
    }
  };

  AN.hit = function (x, y) {
    let best = null, bd = 1e9;
    for (const a of AN.list) {
      if (a.hidden) continue;
      const h = a.hitR();
      const d = Math.hypot(x - h.x, y - h.y);
      const r = Math.max(h.r * 1.25, 48);
      if (d < r && d < bd) { bd = d; best = a; }
    }
    if (best) { best.react(); return true; }
    // 枯れ草をさわる
    for (const s of AN.stalks) {
      const G = stalkGeom(s);
      const hx = (G.t[0] + G.c[0]) / 2, hy = (G.t[1] + G.c[1]) / 2;
      if (Math.abs(x - hx) < 45 && y > G.t[1] - 30 && y < G.b[1] - (G.b[1] - G.t[1]) * 0.35) {
        for (const t of AN.stalks) {
          const d = Math.abs(stalkGeom(t).t[0] - x);
          if (d < 90) t.v += (x < hx ? 1 : -1) * (1.6 - d / 90);
        }
        FX.puff(G.t[0], G.t[1] + 6, 14, 3, 0.2);
        FX.burst(G.t[0], G.t[1], 8, { power: 0.4 });
        for (const e of AN.list) if (e.kind === 'enaga' && e.state === 'perch' && !e.act && Math.abs(e.perch().x - x) < 90) e.flit();
        AU().play('rustle', { soft: true });
        return true;
      }
    }
    return false;
  };

  AN.lookAtMitten = function () {
    for (const a of AN.list) {
      if (a.kind === 'sparrow') a.lookMitten = true;
      if (a.kind === 'squirrel' && a.state === 'sit' && !a.act) a.act = { type: 'look', t: 0, dur: 1.0, amt: 0.2 };
      if (a.kind === 'hare' && a.state === 'sit' && !a.act) a.act = { type: 'ear', t: 0, dur: 0.9, amt: -0.3 };
      if (a.kind === 'fox' && a.state === 'rest' && !a.act) a.act = { type: 'ear', t: 0, dur: 0.5 };
      if (a.kind === 'enaga' && !a.act && a.state === 'perch') a.act = { type: 'tilt', t: 0, dur: 0.8, amt: 0.3 };
    }
  };

  AN.nudge = function (x, y) {
    for (const s of AN.stalks) {
      const G = stalkGeom(s);
      if (Math.abs(x - G.t[0]) < 60 && y > G.t[1] - 40 && y < G.b[1]) s.v += (x < G.t[0] ? 1 : -1) * 0.4;
    }
  };

  AN.allSettled = function () {
    if (AN.idx < ORDER.length) return false;
    const fox = AN.list.find((a) => a.kind === 'fox');
    return fox && (fox.state === 'rest' || fox.state === 'lift');
  };
})();
