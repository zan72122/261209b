'use strict';
// 部屋・窓・外の景色（静的な下ごしらえ と 外の動き）
const Scene = {
  wallCv: null, fgCv: null, outCv: null, octx: null, skyCv: null, landCv: null,
  laceCv: null, furCv: null, leafCv: [],
  ow: 0, oh: 0, q: 0.7,
  clouds: [], trees: [], sparrows: [], flyer: null, nextFlyer: 8, motes: [], shafts: [],
  scared: -99,
};

Scene.build = function () {
  if (!this.laceCv) this.laceCv = buildLace();
  if (!this.furCv) this.furCv = makeNoiseCanvas(96, 7, 0, 255, 46);
  if (!this.leafCv.length) for (let i = 0; i < 3; i++) this.leafCv.push(buildLeafBlob(i));
  this.buildWall();
  this.buildFrame();
  this.buildOutside();
  this.initMotes();
};

// ---------- 壁と床 ----------
Scene.buildWall = function () {
  const { W, H, dpr, S, win } = G;
  const c = this.wallCv = makeCanvas(W * dpr, H * dpr);
  const x = c.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#efe6d8'); g.addColorStop(1, '#e4d8c5');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // 壁紙のざらつき
  const noise = makeNoiseCanvas(128, 3, 120, 200, 22);
  x.fillStyle = x.createPattern(noise, 'repeat'); x.fillRect(0, 0, W, H);
  // 窓まわりのあかるさ
  const cx = win.x + win.w / 2, cy = win.y + win.h / 2;
  const rg = x.createRadialGradient(cx, cy, Math.min(win.w, win.h) * 0.3, cx, cy, Math.max(W, H) * 0.75);
  rg.addColorStop(0, 'rgba(255,250,236,0.55)'); rg.addColorStop(1, 'rgba(255,250,236,0)');
  x.fillStyle = rg; x.fillRect(0, 0, W, H);
  // 床
  const fy = G.floorY;
  if (fy < H - 2) {
    const bb = S * 0.028;
    x.fillStyle = '#f7f2ea'; x.fillRect(0, fy - bb, W, bb);
    x.fillStyle = 'rgba(0,0,0,0.10)'; x.fillRect(0, fy - bb, W, 1.5);
    const fg = x.createLinearGradient(0, fy, 0, H);
    fg.addColorStop(0, '#b78a5f'); fg.addColorStop(1, '#a0744c');
    x.fillStyle = fg; x.fillRect(0, fy, W, H - fy);
    x.strokeStyle = 'rgba(70,40,20,0.18)'; x.lineWidth = 1;
    const rr = mulberry(11);
    for (let yy = fy + 8; yy < H; yy += Math.max(10, S * 0.03)) {
      x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke();
      for (let xx = rr() * 200; xx < W; xx += 160 + rr() * 140) {
        x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx, yy + Math.max(10, S * 0.03)); x.stroke();
      }
    }
    const sh = x.createLinearGradient(0, fy, 0, fy + S * 0.05);
    sh.addColorStop(0, 'rgba(60,30,10,0.25)'); sh.addColorStop(1, 'rgba(60,30,10,0)');
    x.fillStyle = sh; x.fillRect(0, fy, W, S * 0.05);
  }
  // 窓の奥行きの影
  x.save();
  x.shadowColor = 'rgba(80,60,40,0.28)'; x.shadowBlur = S * 0.05; x.shadowOffsetY = S * 0.01;
  x.fillStyle = '#d8cfc2';
  x.fillRect(win.x - 2, win.y - 2, win.w + 4, win.h + 4);
  x.restore();
};

// ---------- 窓枠と窓台 ----------
Scene.buildFrame = function () {
  const { W, H, dpr, S, win, glass, sill } = G;
  const c = this.fgCv = makeCanvas(W * dpr, H * dpr);
  const x = c.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  // アルミのサッシ
  x.beginPath();
  x.rect(win.x, win.y, win.w, win.h);
  x.rect(glass.x, glass.y, glass.w, glass.h);
  const al = x.createLinearGradient(win.x, win.y, win.x + win.w, win.y + win.h);
  al.addColorStop(0, '#f2f4f6'); al.addColorStop(0.45, '#d5dade'); al.addColorStop(0.55, '#e4e8eb'); al.addColorStop(1, '#c5cbd1');
  x.fillStyle = al; x.fill('evenodd');
  // 面取りの線
  x.lineWidth = 1.5;
  x.strokeStyle = 'rgba(90,100,110,0.45)';
  x.strokeRect(glass.x - 0.5, glass.y - 0.5, glass.w + 1, glass.h + 1);
  x.strokeStyle = 'rgba(255,255,255,0.8)';
  x.strokeRect(glass.x - 3, glass.y - 3, glass.w + 6, glass.h + 6);
  x.strokeStyle = 'rgba(90,100,110,0.35)';
  x.strokeRect(win.x + 0.5, win.y + 0.5, win.w - 1, win.h - 1);
  // ゴムのパッキン
  x.strokeStyle = 'rgba(40,44,50,0.55)'; x.lineWidth = 2.5;
  x.strokeRect(glass.x + 1, glass.y + 1, glass.w - 2, glass.h - 2);
  // 窓台（木）
  const e = S * 0.03;
  const tTop = sill.top, tBot = sill.top + sill.depth, fBot = tBot + sill.front;
  x.save();
  x.shadowColor = 'rgba(60,40,20,0.3)'; x.shadowBlur = S * 0.04; x.shadowOffsetY = S * 0.02;
  x.fillStyle = '#9c6c43';
  x.fillRect(sill.x0 - e, tBot, sill.x1 - sill.x0 + 2 * e, sill.front);
  x.restore();
  x.beginPath();
  x.moveTo(sill.x0, tTop); x.lineTo(sill.x1, tTop); x.lineTo(sill.x1 + e, tBot); x.lineTo(sill.x0 - e, tBot); x.closePath();
  const wg = x.createLinearGradient(0, tTop, 0, tBot);
  wg.addColorStop(0, '#d9ae7c'); wg.addColorStop(1, '#c4925e');
  x.fillStyle = wg; x.fill();
  x.save(); x.clip();
  const rr = mulberry(5);
  for (let i = 0; i < 26; i++) {
    const yy = lerp(tTop, tBot, rr());
    x.strokeStyle = `rgba(110,60,25,${0.05 + rr() * 0.08})`; x.lineWidth = 0.6 + rr() * 1.2;
    x.beginPath(); x.moveTo(sill.x0 - e, yy);
    for (let xx = sill.x0 - e; xx <= sill.x1 + e; xx += 40) x.lineTo(xx, yy + Math.sin(xx * 0.01 + i) * 1.5);
    x.stroke();
  }
  x.restore();
  const fgd = x.createLinearGradient(0, tBot, 0, fBot);
  fgd.addColorStop(0, '#b47e4d'); fgd.addColorStop(1, '#8f5f38');
  x.fillStyle = fgd; x.fillRect(sill.x0 - e, tBot, sill.x1 - sill.x0 + 2 * e, sill.front);
  x.fillStyle = 'rgba(255,240,210,0.55)'; x.fillRect(sill.x0 - e, tBot, sill.x1 - sill.x0 + 2 * e, 1.5);
  // 窓台とサッシのすきまの影
  x.fillStyle = 'rgba(40,30,20,0.25)'; x.fillRect(sill.x0, tTop, sill.x1 - sill.x0, 2);
};

// ---------- 外の景色 ----------
Scene.buildOutside = function () {
  const { glass, dpr } = G;
  this.q = clamp(dpr * 0.6, 0.6, 1);
  const ow = this.ow = Math.ceil(glass.w * this.q), oh = this.oh = Math.ceil(glass.h * this.q);
  this.outCv = makeCanvas(ow, oh); this.octx = this.outCv.getContext('2d');
  // 空
  const sky = this.skyCv = makeCanvas(ow, oh);
  let x = sky.getContext('2d');
  const sg = x.createLinearGradient(0, 0, 0, oh * 0.7);
  sg.addColorStop(0, '#4a95dd'); sg.addColorStop(0.55, '#86bfee'); sg.addColorStop(1, '#d9ecf8');
  x.fillStyle = sg; x.fillRect(0, 0, ow, oh);
  const sun = x.createRadialGradient(ow * 0.9, -oh * 0.05, 0, ow * 0.9, -oh * 0.05, Math.max(ow, oh) * 0.6);
  sun.addColorStop(0, 'rgba(255,253,235,0.95)'); sun.addColorStop(0.25, 'rgba(255,248,220,0.45)'); sun.addColorStop(1, 'rgba(255,248,220,0)');
  x.fillStyle = sun; x.fillRect(0, 0, ow, oh);
  // 地面と家
  const land = this.landCv = makeCanvas(ow, oh);
  x = land.getContext('2d');
  const hz = oh * 0.6;
  const rr = mulberry(21);
  // 遠くの山
  x.fillStyle = '#a9c3d8';
  x.beginPath(); x.moveTo(0, hz);
  for (let i = 0; i <= 12; i++) x.lineTo(ow * i / 12, hz - oh * (0.06 + 0.07 * Math.abs(Math.sin(i * 1.3 + 0.4))));
  x.lineTo(ow, hz + 5); x.lineTo(0, hz + 5); x.fill();
  // 遠くの木々
  x.fillStyle = '#6f9a6a';
  for (let i = 0; i < 40; i++) {
    const tx = ow * i / 39, r = oh * (0.025 + rr() * 0.03);
    x.beginPath(); x.arc(tx, hz - r * 0.3, r, 0, TAU); x.fill();
  }
  x.fillStyle = '#7fa676'; x.fillRect(0, hz - 2, ow, oh * 0.06);
  // 家
  const houses = [[0.34, 0.16, '#f4efe6', '#5a6470'], [0.55, 0.13, '#e9e2d6', '#8a5a44'], [0.72, 0.17, '#f7f4ee', '#41556b'], [0.07, 0.12, '#ede6dc', '#6b6b6b']];
  for (const [hx, hw, wall, roof] of houses) drawHouse(x, ow * hx, hz + oh * 0.06, ow * hw, oh, wall, roof);
  // 芝生
  const lg = x.createLinearGradient(0, hz + oh * 0.08, 0, oh);
  lg.addColorStop(0, '#93bf6a'); lg.addColorStop(1, '#6e9e48');
  x.fillStyle = lg; x.fillRect(0, hz + oh * 0.1, ow, oh);
  // 生け垣
  x.fillStyle = '#4f7f3c';
  for (let i = 0; i < 60; i++) {
    const tx = ow * i / 59, r = oh * (0.03 + rr() * 0.02);
    x.beginPath(); x.arc(tx, hz + oh * 0.115, r, 0, TAU); x.fill();
  }
  // 木のさく
  const fy = this.fenceY = oh * 0.8;
  x.fillStyle = '#b08a64';
  for (let px = ow * 0.02; px < ow; px += oh * 0.06) {
    x.fillRect(px, fy - oh * 0.04, oh * 0.018, oh * 0.15);
  }
  x.fillStyle = '#c49c72'; x.fillRect(0, fy - oh * 0.012, ow, oh * 0.022);
  x.fillStyle = '#a57e58'; x.fillRect(0, fy + oh * 0.05, ow, oh * 0.02);
  x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(0, fy - oh * 0.012, ow, oh * 0.005);
  // 木（幹）
  this.trees = [makeTree(ow * 0.15, oh * 0.98, oh * 0.82, 1), makeTree(ow * 0.9, oh * 0.92, oh * 0.55, 2)];
  for (const tr of this.trees) {
    x.fillStyle = '#6b4a32';
    x.beginPath();
    x.moveTo(tr.x - tr.h * 0.035, tr.y); x.lineTo(tr.x - tr.h * 0.015, tr.y - tr.h * 0.6);
    x.lineTo(tr.x + tr.h * 0.015, tr.y - tr.h * 0.6); x.lineTo(tr.x + tr.h * 0.04, tr.y); x.fill();
    x.strokeStyle = '#6b4a32'; x.lineWidth = tr.h * 0.015;
    x.beginPath(); x.moveTo(tr.x, tr.y - tr.h * 0.4); x.lineTo(tr.x - tr.h * 0.12, tr.y - tr.h * 0.62); x.stroke();
    x.beginPath(); x.moveTo(tr.x, tr.y - tr.h * 0.48); x.lineTo(tr.x + tr.h * 0.1, tr.y - tr.h * 0.66); x.stroke();
  }
  // 雲
  this.clouds = [];
  for (let i = 0; i < 5; i++) {
    const w = ow * rand(0.22, 0.36), h = w * rand(0.38, 0.5);
    this.clouds.push({ cv: buildCloud(w, h, i), x: rand(0, ow), y: oh * rand(0.08, 0.38), w, h, v: ow * rand(0.004, 0.01), a: rand(0.85, 1) });
  }
  // すずめ
  if (!this.sparrows.length) {
    for (let i = 0; i < 3; i++) this.sparrows.push({ u: 0.3 + i * 0.17 + rand(-0.04, 0.04), dir: Math.random() < 0.5 ? -1 : 1, hop: 0, hopT: rand(1, 4), peck: 0, state: 'perch', x: 0, y: 0, vx: 0, vy: 0, wing: 0, away: 0 });
  }
};

function makeTree(x, y, h, seed) {
  const r = mulberry(seed * 77);
  const cl = [];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    const cx = x + Math.cos(a) * d * h * 0.3;
    const cy = y - h * 0.72 + Math.sin(a) * d * h * 0.24;
    cl.push({ x: cx, y: cy, r: h * (0.09 + r() * 0.07), k: (r() * 3) | 0, lt: (cy - (y - h)) / h, ph: r() * 10 });
  }
  cl.sort((p, q) => q.y - p.y);
  return { x, y, h, cl };
}

function drawHouse(x, cx, by, w, oh, wall, roof) {
  const h = w * 0.62;
  x.fillStyle = wall; x.fillRect(cx - w / 2, by - h, w, h);
  x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(cx + w * 0.15, by - h, w * 0.35, h);
  x.fillStyle = roof;
  x.beginPath(); x.moveTo(cx - w * 0.6, by - h); x.lineTo(cx - w * 0.2, by - h - w * 0.32); x.lineTo(cx + w * 0.2, by - h - w * 0.32); x.lineTo(cx + w * 0.6, by - h); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.15)';
  x.beginPath(); x.moveTo(cx - w * 0.6, by - h); x.lineTo(cx - w * 0.2, by - h - w * 0.32); x.lineTo(cx - w * 0.1, by - h - w * 0.32); x.lineTo(cx - w * 0.45, by - h); x.fill();
  x.fillStyle = '#5b7891';
  x.fillRect(cx - w * 0.32, by - h * 0.7, w * 0.18, h * 0.26);
  x.fillRect(cx + w * 0.1, by - h * 0.7, w * 0.18, h * 0.26);
  x.fillStyle = 'rgba(255,255,255,0.35)';
  x.fillRect(cx - w * 0.32, by - h * 0.7, w * 0.18, h * 0.05);
  x.fillRect(cx + w * 0.1, by - h * 0.7, w * 0.18, h * 0.05);
}

function buildCloud(w, h, seed) {
  const c = makeCanvas(w, h), x = c.getContext('2d');
  const r = mulberry(seed * 13 + 5);
  const blobs = [];
  for (let i = 0; i < 9; i++) {
    const bx = w * (0.18 + 0.64 * r()), br = h * (0.18 + 0.18 * r());
    const by = h * 0.68 - br * (0.4 + 0.8 * Math.sin(Math.PI * (bx / w)));
    blobs.push([bx, by, br]);
  }
  for (const [bx, by, br] of blobs) {
    const g = x.createRadialGradient(bx - br * 0.3, by - br * 0.4, br * 0.1, bx, by, br);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.7, 'rgba(246,249,252,0.95)'); g.addColorStop(1, 'rgba(220,230,240,0)');
    x.fillStyle = g; x.beginPath(); x.arc(bx, by, br, 0, TAU); x.fill();
  }
  const b = x.createLinearGradient(0, h * 0.5, 0, h);
  b.addColorStop(0, 'rgba(200,212,226,0)'); b.addColorStop(1, 'rgba(190,204,220,0.6)');
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = b; x.fillRect(0, 0, w, h);
  return c;
}

function buildLeafBlob(seed) {
  const s = 96, c = makeCanvas(s, s), x = c.getContext('2d');
  const r = mulberry(seed * 31 + 9);
  const cols = [['#2f6a2c', '#3f8236', '#5aa144'], ['#346f2f', '#4b8f3c', '#6db150'], ['#2a5f2a', '#3a7a34', '#57983f']][seed];
  for (let i = 0; i < 70; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * s * 0.4;
    const lx = s / 2 + Math.cos(a) * d, ly = s / 2 + Math.sin(a) * d;
    const top = (s / 2 - ly) / (s * 0.4);
    x.fillStyle = cols[top > 0.2 ? 2 : top > -0.3 ? 1 : 0];
    x.beginPath(); x.ellipse(lx, ly, s * 0.07, s * 0.045, r() * TAU, 0, TAU); x.fill();
  }
  return c;
}

function buildLace() {
  const s = 26, c = makeCanvas(s, s), x = c.getContext('2d');
  x.fillStyle = 'rgba(255,255,255,0.9)';
  const flower = (cx, cy, r) => {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU;
      x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.55, 0, TAU); x.fill();
    }
  };
  flower(6.5, 6.5, 2.2); flower(19.5, 19.5, 2.2);
  x.fillStyle = 'rgba(255,255,255,0.6)';
  x.fillRect(12, 6, 1, 1); x.fillRect(6, 19, 1, 1); x.fillRect(19, 6, 1, 1);
  return c;
}

// ---------- 外の動き（毎フレーム） ----------
Scene.updateOutside = function (t, dt) {
  const c = this.octx, ow = this.ow, oh = this.oh;
  c.globalAlpha = 1;
  c.drawImage(this.skyCv, 0, 0);
  for (const cl of this.clouds) {
    cl.x += cl.v * dt;
    if (cl.x - cl.w / 2 > ow) cl.x = -cl.w / 2;
    c.globalAlpha = cl.a; c.drawImage(cl.cv, cl.x - cl.w / 2, cl.y - cl.h / 2, cl.w, cl.h);
  }
  c.globalAlpha = 1;
  // 空を横切る鳥
  this.updateFlyer(c, t, dt);
  c.drawImage(this.landCv, 0, 0);
  // 木の葉ゆれ
  const wind = noise1(t * 0.45) * 0.6 + noise1(t * 1.9 + 3) * 0.25;
  for (const tr of this.trees) {
    for (const cl of tr.cl) {
      const sw = (1 - cl.lt) * tr.h * 0.035 * wind + Math.sin(t * 2.3 + cl.ph) * tr.h * 0.004;
      const s = cl.r * 2.2;
      c.drawImage(this.leafCv[cl.k], cl.x + sw - s / 2, cl.y - s / 2 + Math.cos(t * 1.7 + cl.ph) * tr.h * 0.002, s, s);
    }
  }
  this.updateSparrows(c, t, dt);
  // 日差しの強弱（雲のかげ）
  if (G.sun < 1) { c.fillStyle = `rgba(30,40,60,${(1 - G.sun) * 0.5})`; c.fillRect(0, 0, ow, oh); }
};

Scene.updateFlyer = function (c, t, dt) {
  const ow = this.ow, oh = this.oh;
  if (!this.flyer && t > this.nextFlyer) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    this.flyer = { x: dir > 0 ? -20 : ow + 20, y: oh * rand(0.1, 0.35), vx: dir * ow * rand(0.1, 0.16), ph: 0, s: oh * rand(0.012, 0.02) };
  }
  const f = this.flyer;
  if (!f) return;
  f.x += f.vx * dt; f.ph += dt * 11; f.y += Math.sin(t * 1.3) * dt * 6;
  const flap = Math.sin(f.ph);
  c.strokeStyle = 'rgba(50,55,65,0.8)'; c.lineWidth = Math.max(1, f.s * 0.25); c.lineCap = 'round';
  c.beginPath();
  c.moveTo(f.x - f.s, f.y - flap * f.s * 0.6); c.quadraticCurveTo(f.x - f.s * 0.4, f.y - f.s * 0.3, f.x, f.y);
  c.quadraticCurveTo(f.x + f.s * 0.4, f.y - f.s * 0.3, f.x + f.s, f.y - flap * f.s * 0.6);
  c.stroke();
  if (f.x < -40 || f.x > ow + 40) { this.flyer = null; this.nextFlyer = t + rand(10, 22); }
};

Scene.scareBirds = function (t) {
  this.scared = t;
  for (const b of this.sparrows) {
    if (b.state === 'perch') { b.state = 'fly'; b.vx = (b.u < 0.5 ? -1 : 1) * this.ow * rand(0.3, 0.5); b.vy = -this.oh * rand(0.5, 0.8); b.away = t; }
  }
};

Scene.updateSparrows = function (c, t, dt) {
  const ow = this.ow, oh = this.oh, s = oh * 0.03, fy = this.fenceY - oh * 0.012;
  for (const b of this.sparrows) {
    if (b.state === 'perch') {
      b.x = b.u * ow; b.y = fy;
      b.hopT -= dt;
      if (b.hopT < 0) {
        b.hopT = rand(1.2, 4);
        if (Math.random() < 0.5) { b.dir *= -1; }
        else { b.hop = 1; b.u = clamp(b.u + b.dir * rand(0.01, 0.03), 0.22, 0.85); }
        if (Math.random() < 0.3) Snd.chirp((b.u - 0.5) * 1.2);
      }
      b.hop = Math.max(0, b.hop - dt * 5);
      b.peck = Math.max(0, Math.sin(t * 3 + b.u * 20)) > 0.95 ? 1 : b.peck * 0.85;
      drawSparrow(c, b.x, b.y - Math.sin(b.hop * Math.PI) * s * 0.6, s, b.dir, b.peck, 0, false);
    } else if (b.state === 'fly') {
      b.vy += -oh * 0.1 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.wing += dt * 30;
      if (b.y > -20 && b.x > -20 && b.x < ow + 20) drawSparrow(c, b.x, b.y, s, Math.sign(b.vx), 0, b.wing, true);
      else if (t - b.away > 14) {
        b.state = 'back'; b.x = b.u < 0.5 ? -20 : ow + 20; b.y = oh * 0.3; b.wing = 0;
      }
    } else if (b.state === 'back') {
      const tx = b.u * ow;
      b.x = damp(b.x, tx, 1.6, dt); b.y = damp(b.y, fy, 1.6, dt); b.wing += dt * 28;
      drawSparrow(c, b.x, b.y, s, Math.sign(tx - b.x) || 1, 0, b.wing, true);
      if (Math.abs(b.x - tx) < 2 && Math.abs(b.y - fy) < 2) { b.state = 'perch'; Snd.chirp((b.u - 0.5) * 1.2); }
    }
  }
};

function drawSparrow(c, x, y, s, dir, peck, wing, flying) {
  c.save(); c.translate(x, y); c.scale(dir, 1);
  if (peck > 0.1) c.rotate(0.5 * peck);
  c.fillStyle = '#8a6a4a';
  c.beginPath(); c.ellipse(0, -s * 0.45, s * 0.55, s * 0.4, -0.2, 0, TAU); c.fill();
  c.fillStyle = '#5e4630';
  c.beginPath(); c.moveTo(-s * 0.4, -s * 0.5); c.lineTo(-s * 0.95, -s * 0.75); c.lineTo(-s * 0.85, -s * 0.4); c.fill();
  c.fillStyle = '#6e4b2e'; c.beginPath(); c.arc(s * 0.42, -s * 0.8, s * 0.27, 0, TAU); c.fill();
  c.fillStyle = '#efe7da'; c.beginPath(); c.arc(s * 0.46, -s * 0.7, s * 0.13, 0, TAU); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.moveTo(s * 0.66, -s * 0.82); c.lineTo(s * 0.82, -s * 0.76); c.lineTo(s * 0.66, -s * 0.72); c.fill();
  if (flying) {
    const f = Math.sin(wing);
    c.fillStyle = '#6a5038';
    c.beginPath(); c.moveTo(-s * 0.1, -s * 0.55); c.lineTo(-s * 0.3, -s * 0.55 - f * s * 0.9); c.lineTo(s * 0.25, -s * 0.55); c.fill();
  } else {
    c.strokeStyle = '#4a3a2a'; c.lineWidth = Math.max(0.8, s * 0.06);
    c.beginPath(); c.moveTo(0, -s * 0.12); c.lineTo(0, 0); c.stroke();
  }
  c.restore();
}
