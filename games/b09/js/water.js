'use strict';
// ===== 小川の水面・丸太 =====
const LOGBOX = { x: 300, y: 500, w: 1060, h: 280 };
let logSprite = null, causticImg = null;
const ripples = [];      // 波紋
const streaks = [];      // 流れのすじ
const floaters = [];     // 流れる葉っぱ
const ROCKS = [[790, 470, 10], [905, 560, 16], [690, 840, 30], [1010, 905, 34], [860, 760, 18]];

function buildCaustic() {
  const N = 192, c = makeCanvas(N, N), ctx = c.getContext('2d');
  const img = ctx.createImageData(N, N), r = mulberry32(5), pts = [];
  for (let i = 0; i < 22; i++) pts.push([r() * N, r() * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let d1 = 1e9, d2 = 1e9;
    for (const p of pts) for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const d = Math.hypot(x - p[0] - ox * N, y - p[1] - oy * N);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const e = Math.max(0, 1 - (d2 - d1) / 11);
    const v = Math.pow(e, 1.6) * 200, k = (y * N + x) * 4;
    img.data[k] = 255; img.data[k + 1] = 250; img.data[k + 2] = 220; img.data[k + 3] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function drawStump(ctx, x, y) {
  // 折れた切り株（倒れ木の根もと）
  const w = 46, h = 70;
  const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
  g.addColorStop(0, '#3a2e22'); g.addColorStop(0.4, '#7a6650'); g.addColorStop(1, '#2e241a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x - w * 1.25, y); ctx.lineTo(x - w * 0.9, y - h * 0.8);
  ctx.lineTo(x - w * 0.6, y - h); ctx.lineTo(x - w * 0.35, y - h * 0.78); ctx.lineTo(x - w * 0.1, y - h * 1.18);
  ctx.lineTo(x + w * 0.2, y - h * 0.85); ctx.lineTo(x + w * 0.5, y - h * 1.05); ctx.lineTo(x + w * 0.9, y - h * 0.7);
  ctx.lineTo(x + w * 1.25, y); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  for (let i = 0; i < 40; i++) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = rr(0.8, 2); const xx = x + rr(-w, w);
    ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + rr(-3, 3), y - rr(20, 70)); ctx.stroke(); }
  // 割れ口の明るい木肌
  ctx.fillStyle = 'rgba(214,186,140,0.85)';
  ctx.beginPath(); ctx.moveTo(x - w * 0.6, y - h * 0.97); ctx.lineTo(x - w * 0.1, y - h * 1.14); ctx.lineTo(x + w * 0.5, y - h * 1.0); ctx.lineTo(x + w * 0.1, y - h * 0.9); ctx.closePath(); ctx.fill();
  const mg = ctx.createLinearGradient(0, y - 30, 0, y);
  mg.addColorStop(0, 'rgba(90,125,45,0)'); mg.addColorStop(1, 'rgba(90,125,45,0.9)');
  ctx.fillStyle = mg; ctx.fillRect(x - w * 1.3, y - 30, w * 2.6, 30);
  ctx.restore();
}

function buildLogSprite(S) {
  const B = LOGBOX, c = makeCanvas(B.w * S, B.h * S), ctx = c.getContext('2d');
  ctx.setTransform(S, 0, 0, S, -B.x * S, -B.y * S);
  rand = mulberry32(91);
  drawStump(ctx, 400, 690);
  // 先の枝（向こう岸の側）
  ctx.lineCap = 'round';
  const branches = [[1170, 640, 1290, 570, 9], [1195, 650, 1300, 668, 7], [1150, 628, 1200, 540, 7], [1240, 600, 1300, 590, 4], [1180, 560, 1215, 525, 3.5]];
  for (const b of branches) {
    ctx.strokeStyle = '#5a4734'; ctx.lineWidth = b[4];
    ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo((b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - 10, b[2], b[3]); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,180,150,0.35)'; ctx.lineWidth = b[4] * 0.35;
    ctx.beginPath(); ctx.moveTo(b[0], b[1] - b[4] * 0.25); ctx.quadraticCurveTo((b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - 10 - b[4] * 0.25, b[2], b[3] - b[4] * 0.2); ctx.stroke();
  }
  for (let i = 0; i < 70; i++) { // 枝先の葉
    const b = pick(branches), t = rr(0.5, 1);
    const x = lerp(b[0], b[2], t) + rr(-10, 10), y = lerp(b[1], b[3], t) + rr(-12, 8);
    leafBlob(ctx, x, y, rr(4, 7), rgba(mixColor([80, 120, 50], [150, 140, 60], rand()), 0.9), rand() * 3);
  }
  // 幹（輪切りに陰影）
  for (let x = LOG.x0; x <= LOG.x1; x += 2) {
    const cy = logCY(x), r = logR(x);
    const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, '#a89275'); g.addColorStop(0.12, '#8c7559'); g.addColorStop(0.45, '#6b5640');
    g.addColorStop(0.8, '#3e3124'); g.addColorStop(1, '#241c14');
    ctx.fillStyle = g; ctx.fillRect(x, cy - r, 2.6, r * 2);
  }
  // 樹皮の割れ目（幹にそって）
  ctx.save();
  ctx.beginPath();
  for (let x = LOG.x0; x <= LOG.x1; x += 10) ctx.lineTo(x, logCY(x) - logR(x));
  for (let x = LOG.x1; x >= LOG.x0; x -= 10) ctx.lineTo(x, logCY(x) + logR(x));
  ctx.closePath(); ctx.clip();
  for (let i = 0; i < 520; i++) {
    const x = rr(LOG.x0, LOG.x1), v = rr(-0.95, 0.95), len = rr(20, 90);
    const y = logCY(x) + v * logR(x);
    ctx.strokeStyle = v < -0.4 ? 'rgba(60,45,30,0.35)' : 'rgba(20,14,8,0.45)';
    ctx.lineWidth = rr(0.6, 1.8);
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + len * 0.3, y + rr(-2, 2), x + len * 0.6, y + rr(-2, 2), x + len, y + rr(-1.5, 1.5) - len * 0.04);
    ctx.stroke();
  }
  for (let i = 0; i < 160; i++) { // 明るいはだ
    const x = rr(LOG.x0, LOG.x1), v = rr(-0.9, 0.1), y = logCY(x) + v * logR(x);
    ctx.fillStyle = 'rgba(190,170,140,0.18)';
    ctx.beginPath(); ctx.ellipse(x, y, rr(6, 20), rr(1.5, 4), -0.04, 0, Math.PI * 2); ctx.fill();
  }
  // 苔（上の面）
  for (let i = 0; i < 900; i++) {
    const x = rr(LOG.x0, LOG.x1 - 40), cl = fbm(x * 0.012, 2, 3);
    if (cl < -0.05 && rand() < 0.7) continue;
    const r = logR(x), y = logCY(x) - r * rr(0.55, 1.0);
    ctx.fillStyle = rgba(mixColor([70, 105, 35], [150, 175, 70], rand()), rr(0.6, 0.95));
    ctx.beginPath(); ctx.arc(x, y, rr(1.2, 3.2), 0, Math.PI * 2); ctx.fill();
  }
  // 歩くところはすこしすり減って明るい
  ctx.strokeStyle = 'rgba(200,185,155,0.16)'; ctx.lineWidth = 6;
  ctx.beginPath(); for (let x = PATH.ux0; x <= PATH.ux1; x += 10) ctx.lineTo(x, logCY(x) - logR(x) * 0.9); ctx.stroke();
  ctx.restore();
  // 折れ口（根もと側の切り口）
  const r0 = LOG.r0, x0 = LOG.x0, y0 = LOG.y0;
  ctx.fillStyle = '#c9ad84';
  ctx.beginPath(); ctx.ellipse(x0, y0, r0 * 0.32, r0, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,90,60,0.6)'; ctx.lineWidth = 1;
  for (let k = 1; k < 6; k++) { ctx.beginPath(); ctx.ellipse(x0, y0, r0 * 0.32 * k / 6, r0 * k / 6, 0, 0, Math.PI * 2); ctx.stroke(); }
  // 先の切り口
  const tg = ctx.createLinearGradient(0, LOG.y1 - LOG.r1, 0, LOG.y1 + LOG.r1);
  tg.addColorStop(0, '#9c866a'); tg.addColorStop(0.45, '#6b5640'); tg.addColorStop(1, '#241c14');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.ellipse(LOG.x1, LOG.y1, LOG.r1 * 0.55, LOG.r1, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
  logSprite = c;
  causticImg = buildCaustic();
}

function drawLog(ctx, alphaShadow) {
  const B = LOGBOX, S = layers.S, sw = 16;
  // 水面の影
  ctx.save(); streamPoly(ctx, 0); ctx.clip();
  const sy0 = logCY(LOG.sa) + logR(LOG.sa) + 14, sg = ctx.createLinearGradient(0, sy0 - 10, 0, sy0 + 60);
  const sa = 0.24 + alphaShadow * 0.18;
  sg.addColorStop(0, 'rgba(10,25,20,0)'); sg.addColorStop(0.25, 'rgba(10,25,20,' + sa + ')'); sg.addColorStop(0.6, 'rgba(10,25,20,' + sa * 0.6 + ')'); sg.addColorStop(1, 'rgba(10,25,20,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  for (let x = LOG.sa - 20; x <= LOG.sb + 20; x += 20) ctx.lineTo(x, logCY(x) + logR(x) + 6 + logDefl(x));
  for (let x = LOG.sb + 20; x >= LOG.sa - 20; x -= 20) ctx.lineTo(x + 30, logCY(x) + logR(x) + 70);
  ctx.fill();
  // 映りこみ：丸太にそった傾いた水面で上下を反転（一枚で描くので継ぎ目なし）
  const ya = LOG.y0 + LOG.r0 + 24, yb2 = LOG.y1 + LOG.r1 + 24;
  const bS = (yb2 - ya) / (LOG.x1 - LOG.x0), aS = ya - bS * LOG.x0;
  ctx.globalAlpha = 0.16;
  ctx.save();
  ctx.beginPath(); ctx.rect(LOG.sa - 30, B.y, LOG.sb - LOG.sa + 60, H); ctx.clip();
  ctx.transform(1, 2 * bS, 0, -1, 0, 2 * aS + Math.sin(performance.now() / 700) * 1.2);
  ctx.drawImage(logSprite, B.x, B.y, B.w, B.h);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.restore();
  // 丸太本体（たわみに合わせて縦にずらす）
  ctx.drawImage(logSprite, 0, 0, (LOG.sa - B.x) * S, B.h * S, B.x, B.y, LOG.sa - B.x, B.h);
  for (let x = LOG.sa; x < LOG.sb; x += sw) {
    const w = Math.min(sw, LOG.sb - x), d = logDefl(x + w / 2);
    ctx.drawImage(logSprite, (x - B.x) * S, 0, w * S + 1, B.h * S, x, B.y + d, w + 0.5, B.h);
  }
  ctx.drawImage(logSprite, (LOG.sb - B.x) * S, 0, (B.x + B.w - LOG.sb) * S, B.h * S, LOG.sb, B.y, B.x + B.w - LOG.sb, B.h);
}

// ---- 水面 ----
function initWater() {
  for (let i = 0; i < 170; i++) streaks.push({ u: rand(), v: rand(), sp: rr(0.03, 0.06), len: rr(8, 22), a: rr(0.08, 0.3), ph: rand() * 6 });
}
function vToY(v) { return STREAM_TOP + 4 + Math.pow(v, 1.6) * (H + 20 - STREAM_TOP); }
function flowSpeedAt(y) { return 18 + 70 * depthS(y); }

function addRipple(x, y, size) { ripples.push({ x, y, r: 0, max: (size || 40) * depthS(y), a: 0.6, age: 0 }); }

function updateWater(dt) {
  for (const s of streaks) { s.v += s.sp * dt; if (s.v > 1) { s.v = 0; s.u = rand(); } }
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i]; r.age += dt; r.r += dt * r.max * 1.4; r.y += flowSpeedAt(r.y) * dt * 0.3;
    r.a = 0.6 * (1 - r.r / r.max); if (r.a <= 0) ripples.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.y += flowSpeedAt(f.y) * dt * 0.55; f.rot += f.spin * dt;
    const cx = streamCX(f.y), hw = streamHW(f.y); f.x = cx + f.u * hw * 0.8 + Math.sin(f.y * 0.03) * 6;
    if (f.y > H + 30) floaters.splice(i, 1);
  }
}

function drawWater(ctx, t, sun) {
  ctx.save(); streamPoly(ctx, 0); ctx.clip();
  // 反射と透明感：奥は空を映し、手前は底が透ける
  const g = ctx.createLinearGradient(0, STREAM_TOP, 0, H);
  const sky = mixColor([150, 168, 165], [200, 215, 210], sun);
  g.addColorStop(0, rgba(sky, 0.92)); g.addColorStop(0.18, rgba(mixColor(sky, [70, 110, 100], 0.5), 0.7));
  g.addColorStop(0.55, 'rgba(40,95,90,0.38)'); g.addColorStop(1, 'rgba(30,80,78,0.22)');
  ctx.fillStyle = g; ctx.fillRect(0, STREAM_TOP, W, H);
  // 光のゆらめき（コースティクス）
  ctx.globalCompositeOperation = 'lighter';
  const bands = [[560, 700, 0.6], [700, 860, 0.9], [860, H + 20, 1.25]];
  for (const b of bands) {
    const ts = 150 * b[2];
    for (let k = 0; k < 2; k++) {
      ctx.globalAlpha = (0.05 + 0.09 * sun) * (k ? 0.8 : 1);
      const ox = ((t * (k ? -9 : 7)) % ts + ts) % ts, oy = ((t * (k ? 26 : 34) * b[2]) % ts + ts) % ts;
      for (let y = b[0] - ts + oy; y < b[1]; y += ts) {
        for (let x = 250 - ts + ox; x < 1350; x += ts) {
          ctx.drawImage(causticImg, x + k * 40, y + k * 55, ts, ts * 0.55);
        }
      }
    }
  }
  ctx.globalAlpha = 1;
  // 流れのすじ
  ctx.lineCap = 'round';
  for (const s of streaks) {
    const y = vToY(s.v), cx = streamCX(y), hw = streamHW(y), sc = depthS(y);
    const x = cx + (s.u * 2 - 1) * hw * 0.92 + Math.sin(t * 1.3 + s.ph) * 2 * sc;
    const fade = Math.sin(Math.PI * s.v);
    ctx.strokeStyle = 'rgba(235,245,240,' + (s.a * fade * (0.7 + sun * 0.5)) + ')';
    ctx.lineWidth = 0.9 * sc;
    const hl = s.len * sc * 0.9, bend = (2 + Math.sin(s.ph + t * 2)) * sc;
    ctx.beginPath(); ctx.moveTo(x - hl, y); ctx.quadraticCurveTo(x, y + bend, x + hl, y); ctx.stroke();
  }
  // きらめき
  for (let i = 0; i < 40; i++) {
    const ph = i * 12.9898, v = ((t * 0.05 + (Math.sin(ph) * 0.5 + 0.5)) % 1);
    const y = vToY(v), x = streamCX(y) + Math.sin(ph * 3.1) * streamHW(y) * 0.85;
    const tw = Math.max(0, Math.sin(t * 3 + ph * 7)); const sc = depthS(y);
    ctx.fillStyle = 'rgba(255,250,230,' + (tw * (0.25 + sun * 0.6)) + ')';
    ctx.beginPath(); ctx.ellipse(x, y, 3.5 * sc * tw, 0.9 * sc, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // 波紋
  for (const r of ripples) {
    ctx.strokeStyle = 'rgba(240,250,245,' + r.a + ')'; ctx.lineWidth = 1.6 * depthS(r.y);
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    if (r.r > 8) { ctx.strokeStyle = 'rgba(240,250,245,' + r.a * 0.5 + ')';
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 0.6, r.r * 0.22, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
  // 水の中の石と白い泡
  for (const rk of ROCKS) {
    const [x, y, s] = rk, sc = depthS(y);
    const rg = ctx.createRadialGradient(x - s * 0.3, y - s * 0.4, 1, x, y, s * 1.2);
    rg.addColorStop(0, '#8f8b80'); rg.addColorStop(0.7, '#56534b'); rg.addColorStop(1, '#2e2c27');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(x, y, s * 1.3, s * 0.7, 0, Math.PI, 0); ctx.ellipse(x, y, s * 1.3, s * 0.3, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = 'rgba(90,125,50,0.7)'; ctx.beginPath(); ctx.ellipse(x - s * 0.2, y - s * 0.55, s * 0.7, s * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 3; k++) {
      const ph = (t * 1.6 + k / 3) % 1;
      ctx.strokeStyle = 'rgba(245,250,248,' + (0.55 * (1 - ph)) + ')'; ctx.lineWidth = 1.4 * sc;
      ctx.beginPath(); ctx.ellipse(x, y + s * 0.1 + ph * s * 0.9, s * (1.35 + ph * 0.6), s * (0.32 + ph * 0.3), 0, 0.15, Math.PI - 0.15); ctx.stroke();
    }
  }
  // 流れる葉っぱ
  for (const f of floaters) {
    const sc = depthS(f.y);
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.scale(sc, sc * 0.55);
    drawLeafShape(ctx, f.size, f.col); ctx.restore();
  }
  ctx.restore();
}

function drawLeafShape(ctx, s, col) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.7, s, 0); ctx.quadraticCurveTo(0, s * 0.7, -s, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = s * 0.08;
  ctx.beginPath(); ctx.moveTo(-s * 1.2, 0); ctx.lineTo(s * 0.9, 0); ctx.stroke();
}
