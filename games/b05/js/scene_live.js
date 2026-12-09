'use strict';
// 毎フレーム描く部屋のもの：ガラス・跡・カーテン・光
Scene.drawWall = function (ctx) {
  ctx.drawImage(this.wallCv, 0, 0, G.W, G.H);
};

Scene.drawGlass = function (ctx) {
  const g = G.glass;
  ctx.drawImage(this.outCv, g.x, g.y, g.w, g.h);
  ctx.fillStyle = 'rgba(185,212,232,0.07)';
  ctx.fillRect(g.x, g.y, g.w, g.h);
};

// 吸盤ごしに見える外（すこし拡大＝レンズ）
Scene.lens = function (ctx, cx, cy, r, mag) {
  const g = G.glass;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
  ctx.drawImage(this.outCv, cx - (cx - g.x) * mag, cy - (cy - g.y) * mag, g.w * mag, g.h * mag);
  ctx.restore();
};

// 吸盤の跡（くもりの輪）
Scene.drawMarks = function (ctx, marks, t) {
  const g = G.glass;
  for (const m of marks) {
    const x = g.x + m.u * g.w, y = g.y + m.v * g.h, r = m.r;
    const age = t - m.t0;
    const a = m.a;
    if (a <= 0.003) continue;
    // 取れた直後の白いくもり
    const fog = Math.exp(-age / (m.big ? 2.2 : 1.3));
    if (fog > 0.01) {
      const fg = ctx.createRadialGradient(x, y, 0, x, y, r * 1.04);
      fg.addColorStop(0, `rgba(250,252,255,${0.42 * fog})`);
      fg.addColorStop(0.85, `rgba(248,250,253,${0.55 * fog})`);
      fg.addColorStop(1, 'rgba(248,250,253,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, y, r * 1.05, 0, TAU); ctx.fill();
    }
    // ずっと残る輪
    const rg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.01);
    rg.addColorStop(0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.5, `rgba(255,255,255,${0.05 * a})`);
    rg.addColorStop(0.72, `rgba(255,255,255,${0.30 * a})`);
    rg.addColorStop(0.83, `rgba(255,255,255,${0.12 * a})`);
    rg.addColorStop(0.9, `rgba(110,120,135,${0.16 * a})`);
    rg.addColorStop(1, 'rgba(110,120,135,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r * 1.01, 0, TAU); ctx.fill();
    // 光をうける弧
    ctx.strokeStyle = `rgba(255,255,255,${0.35 * a})`;
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.beginPath(); ctx.arc(x, y, r * 0.86, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  }
};

// ガラスの映りこみ
Scene.drawReflections = function (ctx, t) {
  const g = G.glass;
  const shift = noise1(t * 0.05) * g.w * 0.03;
  const bands = [[0.16, 0.1, 0.09], [0.29, 0.035, 0.07], [0.7, 0.16, 0.045], [0.86, 0.04, 0.05]];
  const slope = g.h * 0.45;
  ctx.save();
  for (const [p, w, a] of bands) {
    const x0 = g.x + p * g.w + shift, bw = w * g.w;
    const gr = ctx.createLinearGradient(x0, 0, x0 + bw, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr;
    ctx.save();
    ctx.transform(1, 0, -slope / g.h, 1, slope * (g.y / g.h), 0);
    ctx.fillRect(x0, g.y, bw, g.h);
    ctx.restore();
  }
  // 枠ぎわの影
  const e = G.ft * 0.9;
  let s = ctx.createLinearGradient(0, g.y, 0, g.y + e);
  s.addColorStop(0, 'rgba(30,40,50,0.22)'); s.addColorStop(1, 'rgba(30,40,50,0)');
  ctx.fillStyle = s; ctx.fillRect(g.x, g.y, g.w, e);
  s = ctx.createLinearGradient(g.x, 0, g.x + e, 0);
  s.addColorStop(0, 'rgba(30,40,50,0.18)'); s.addColorStop(1, 'rgba(30,40,50,0)');
  ctx.fillStyle = s; ctx.fillRect(g.x, g.y, e, g.h);
  ctx.restore();
};

Scene.drawFrame = function (ctx) {
  ctx.drawImage(this.fgCv, 0, 0, G.W, G.H);
};

// 窓台にさす日だまり と 吸盤ごしの色の光
Scene.drawSillLight = function (ctx, cups) {
  const s = G.sill, g = G.glass, sun = G.sun;
  const y0 = s.top + 1, y1 = s.top + s.depth;
  const shiftX = -s.depth * 1.2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(g.x + g.w * 0.05, y0); ctx.lineTo(g.x + g.w * 0.98, y0);
  ctx.lineTo(g.x + g.w * 0.98 + shiftX, y1); ctx.lineTo(g.x + g.w * 0.05 + shiftX, y1); ctx.closePath();
  ctx.fillStyle = `rgba(255,236,190,${0.28 * sun})`;
  ctx.fill();
  ctx.clip();
  for (const c of cups) {
    if (c.state !== 'stuck' && c.state !== 'sticking') continue;
    const dy = s.top - c.y;
    const x = c.x - dy * 0.35 + shiftX * 0.5;
    const rx = c.R * 0.95, ry = s.depth * (c.tier === 2 ? 0.5 : 0.32);
    ctx.fillStyle = rgba(c.col, (c.tier === 2 ? 0.32 : 0.24) * sun);
    ctx.beginPath(); ellipsePath(ctx, x, s.top + s.depth * 0.55, rx, ry, 0); ctx.fill();
  }
  ctx.restore();
};

// レースのカーテン
Scene.drawCurtains = function (ctx, t) {
  const { S, win } = G;
  const rodY = win.y - S * 0.045;
  // カーテンレール
  const rx0 = win.x - S * 0.11, rx1 = win.x + win.w + S * 0.11, rh = Math.max(5, S * 0.014);
  const rg = ctx.createLinearGradient(0, rodY - rh, 0, rodY + rh);
  rg.addColorStop(0, '#a77b52'); rg.addColorStop(0.5, '#c79a6c'); rg.addColorStop(1, '#7d5634');
  ctx.fillStyle = rg; ctx.fillRect(rx0, rodY - rh / 2, rx1 - rx0, rh);
  ctx.fillStyle = '#8a613c';
  ctx.beginPath(); ctx.arc(rx0, rodY, rh * 0.9, 0, TAU); ctx.arc(rx1, rodY, rh * 0.9, 0, TAU); ctx.fill();
  this.curtain(ctx, -1, t, rodY);
  this.curtain(ctx, 1, t, rodY);
};

Scene.curtain = function (ctx, side, t, rodY) {
  const { S, win, sill } = G;
  const top = rodY, bot = sill.top + sill.depth + sill.front + S * 0.035;
  const outer = side < 0 ? win.x - S * 0.07 : win.x + win.w + S * 0.07;
  const width = G.curtainW;
  const sway = noise1(t * 0.31 + (side > 0 ? 5 : 0));
  const breeze = noise1(t * 0.93 + side * 2);
  const inner = y => {
    const k = (y - top) / (bot - top);
    return outer - side * (width + Math.sin(y * 0.03 + t * 0.8 + side) * S * 0.006 + k * (sway * S * 0.02 + breeze * S * 0.007) + k * k * S * 0.012);
  };
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(outer, top);
  const N = 22;
  for (let i = 0; i <= N; i++) { const y = lerp(top, bot, i / N); ctx.lineTo(inner(y), y); }
  const ib = inner(bot);
  for (let i = 0; i <= 10; i++) {
    const x = lerp(ib, outer, i / 10);
    ctx.lineTo(x, bot + Math.sin(i * 1.7 + t * 0.9) * S * 0.004);
  }
  ctx.closePath();
  const minX = Math.min(outer, ib) - 10, maxX = Math.max(outer, ib) + 10;
  const fg = ctx.createLinearGradient(minX, 0, maxX, 0);
  const folds = 9;
  for (let i = 0; i <= folds; i++) {
    const ph = Math.sin(i * 2.1 + t * 0.4 + side) * 0.5 + 0.5;
    fg.addColorStop(i / folds, `rgba(252,250,244,${0.5 + 0.28 * ph})`);
  }
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.clip();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ctx.createPattern(this.laceCv, 'repeat');
  ctx.fillRect(minX, top, maxX - minX, bot - top + 10);
  ctx.globalAlpha = 1;
  // ひだの影
  for (let i = 1; i < 5; i++) {
    const fx = lerp(outer, inner(top), i / 5) + Math.sin(t * 0.7 + i) * 2;
    const sg = ctx.createLinearGradient(fx - 8, 0, fx + 8, 0);
    sg.addColorStop(0, 'rgba(150,140,120,0)'); sg.addColorStop(0.5, 'rgba(150,140,120,0.12)'); sg.addColorStop(1, 'rgba(150,140,120,0)');
    ctx.fillStyle = sg; ctx.fillRect(fx - 8, top, 16, bot - top + 10);
  }
  ctx.restore();
  // ふちの線
  ctx.strokeStyle = 'rgba(160,150,130,0.25)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const y = lerp(top, bot, i / N); if (i) ctx.lineTo(inner(y), y); else ctx.moveTo(inner(y), y); }
  ctx.stroke();
  // ランナー
  ctx.fillStyle = 'rgba(240,236,228,0.95)';
  for (let i = 0; i < 6; i++) {
    const x = lerp(outer, inner(top), i / 5.5);
    ctx.beginPath(); ctx.arc(x, top, S * 0.006 + 1, 0, TAU); ctx.fill();
  }
};

// 部屋に入る光の帯 と ほこり
Scene.initMotes = function () {
  const g = G.glass;
  this.shafts = [];
  const r = mulberry(99);
  for (let i = 0; i < 5; i++) this.shafts.push({ u: 0.12 + i * 0.19 + r() * 0.05, w: 0.05 + r() * 0.07, a: 0.035 + r() * 0.03, ph: r() * 10 });
  this.motes = [];
  for (let i = 0; i < 46; i++) {
    this.motes.push({ x: g.x + Math.random() * g.w, y: g.y + Math.random() * (G.H - g.y), r: rand(0.6, 1.8), ph: Math.random() * 20, sp: rand(0.5, 1.2) });
  }
};

Scene.drawShafts = function (ctx, t, tint) {
  const g = G.glass, sun = G.sun;
  const col = mix([255, 244, 214], [255, 120, 150], tint);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const len = G.H - g.y;
  for (const sh of this.shafts) {
    const x0 = g.x + sh.u * g.w, w = sh.w * g.w;
    const a = sh.a * sun * (0.75 + 0.25 * noise1(t * 0.25 + sh.ph));
    const gr = ctx.createLinearGradient(0, g.y, 0, g.y + len);
    gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.15, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(x0, g.y); ctx.lineTo(x0 + w, g.y);
    ctx.lineTo(x0 + w * 1.6 - len * 0.32, g.y + len); ctx.lineTo(x0 - len * 0.32, g.y + len);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
};

Scene.drawMotes = function (ctx, t, dt) {
  const g = G.glass;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const m of this.motes) {
    m.x += (noise1(t * 0.21 + m.ph) * 7 - 1.5) * m.sp * dt;
    m.y += (noise1(t * 0.17 + m.ph * 1.7) * 6 - 1.2) * m.sp * dt;
    if (m.x < g.x - 40) m.x = g.x + g.w; if (m.x > g.x + g.w + 40) m.x = g.x;
    if (m.y < g.y) m.y = G.H - 10; if (m.y > G.H) m.y = g.y + 10;
    const a = (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.3 * m.sp + m.ph))) * G.sun;
    ctx.fillStyle = `rgba(255,248,225,${a})`;
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
};

Scene.drawVignette = function (ctx) {
  const { W, H } = G;
  const v = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.45, W / 2, H * 0.45, Math.max(W, H) * 0.8);
  v.addColorStop(0, 'rgba(60,40,20,0)'); v.addColorStop(1, 'rgba(60,40,20,0.2)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
};
