'use strict';
// ===== 背景（あらかじめ描いておく層） =====
const layers = { far: null, bed: null, bank: null, S: 1 };

function streamPoly(ctx, pad, keep) {
  pad = pad || 0;
  if (!keep) ctx.beginPath();
  ctx.moveTo(leftEdge(STREAM_TOP) - pad, STREAM_TOP);
  for (let y = STREAM_TOP; y <= H + 30; y += 6) ctx.lineTo(leftEdge(y) - pad, y);
  for (let y = H + 30; y >= STREAM_TOP; y -= 6) ctx.lineTo(rightEdge(y) + pad, y);
  ctx.closePath();
}

function leafBlob(ctx, x, y, r, col, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.48, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTrunk(ctx, x, yTop, yBot, w, base, light, mist) {
  // 円柱らしい陰影＋樹皮のすじ
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, rgba(mixColor(base, [20, 18, 16], 0.5)));
  g.addColorStop(0.35, rgba(mixColor(base, light, 0.55)));
  g.addColorStop(0.6, rgba(base));
  g.addColorStop(1, rgba(mixColor(base, [10, 10, 10], 0.65)));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, yTop); ctx.lineTo(x + w * 0.5, yTop);
  ctx.quadraticCurveTo(x + w * 0.55, yBot - w * 0.6, x + w * 0.95, yBot);
  ctx.lineTo(x - w * 0.95, yBot);
  ctx.quadraticCurveTo(x - w * 0.55, yBot - w * 0.6, x - w * 0.5, yTop);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.lineCap = 'round';
  const n = Math.floor((yBot - yTop) / (w * 0.35));
  for (let i = 0; i < n * 2; i++) {
    const yy = rr(yTop, yBot), xx = x + rr(-0.5, 0.5) * w;
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,240,220,0.08)';
    ctx.lineWidth = rr(0.6, 1.6) * w / 30;
    ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + rr(-1, 1), yy + rr(8, 24) * w / 30); ctx.stroke();
  }
  // 根元の苔
  const mg = ctx.createLinearGradient(0, yBot - w * 2, 0, yBot);
  mg.addColorStop(0, 'rgba(80,110,40,0)'); mg.addColorStop(1, 'rgba(80,115,40,0.75)');
  ctx.fillStyle = mg; ctx.fillRect(x - w * 1.2, yBot - w * 2, w * 2.4, w * 2);
  ctx.restore();
  if (mist > 0) { ctx.fillStyle = 'rgba(190,205,200,' + mist + ')'; ctx.fillRect(x - w, yTop, w * 2, yBot - yTop); }
}

function canopyMass(ctx, cx, cy, rx, ry, dark, mid, lite, count) {
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand());
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    const up = clamp((cy - y) / ry * 0.5 + 0.5, 0, 1);
    const c = mixColor(dark, rand() < up * 0.7 ? lite : mid, rand() * 0.8 + up * 0.2);
    leafBlob(ctx, x, y, rr(5, 11), rgba(c, rr(0.75, 1)), rand() * Math.PI);
  }
}

function buildFar(S) {
  const c = makeCanvas(W * S, H * S), ctx = c.getContext('2d');
  ctx.setTransform(S, 0, 0, S, 0, 0);
  rand = mulberry32(11);
  // 遠くの木立（霞む）
  const rows = [
    { y: 300, h: 60, col: [132, 156, 154], rs: 0.8 },
    { y: 322, h: 60, col: [100, 128, 112], rs: 1.0 },
    { y: 346, h: 50, col: [72, 100, 74], rs: 1.2 },
  ];
  for (const r of rows) {
    ctx.fillStyle = rgba(r.col);
    ctx.fillRect(0, r.y, W, H - r.y);
    let x = -20;
    while (x < W + 40) {
      const cr = rr(14, 30) * r.rs, top = r.y - rr(0.2, 1) * r.h * (0.6 + 0.5 * (fbm(x * 0.003, r.y, 2) + 0.5));
      ctx.beginPath(); ctx.ellipse(x, top + cr, cr, cr * 1.15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - cr * 0.9, top + cr, cr * 1.8, r.y - top);
      x += cr * rr(0.8, 1.4);
    }
  }
  // 森の床（遠く）
  const fg = ctx.createLinearGradient(0, 345, 0, 470);
  fg.addColorStop(0, '#6f8a6a'); fg.addColorStop(0.5, '#526b40'); fg.addColorStop(1, '#45602f');
  ctx.fillStyle = fg; ctx.fillRect(0, 345, W, 200);
  // 左の森：中景の幹
  for (let i = 0; i < 15; i++) {
    const x = rr(-20, 760), yb = rr(372, 430), w = rr(7, 15);
    drawTrunk(ctx, x, -20, yb, w, [74, 62, 50], [140, 130, 112], 0.5 - (yb - 372) / 58 * 0.3);
  }
  // 右奥の木立（草地の向こう）
  for (let i = 0; i < 10; i++) {
    const x = rr(1150, 1620), yb = rr(370, 410), w = rr(7, 12);
    drawTrunk(ctx, x, rr(150, 230), yb, w, [86, 74, 60], [150, 140, 120], 0.35);
    canopyMass(ctx, x, rr(150, 220), rr(50, 90), rr(40, 60), [40, 70, 40], [70, 105, 55], [130, 160, 80], 160);
  }
  // 霧
  const mist = ctx.createLinearGradient(0, 250, 0, 460);
  mist.addColorStop(0, 'rgba(210,225,215,0)'); mist.addColorStop(0.55, 'rgba(210,225,215,0.35)'); mist.addColorStop(1, 'rgba(210,225,215,0)');
  ctx.fillStyle = mist; ctx.fillRect(0, 250, W, 210);
  // 近い大木（左）
  drawTrunk(ctx, 70, -40, 600, 70, [70, 58, 46], [150, 136, 115], 0);
  drawTrunk(ctx, 330, -40, 470, 34, [78, 66, 52], [150, 136, 115], 0.06);
  drawTrunk(ctx, 610, -40, 430, 20, [82, 70, 56], [150, 140, 120], 0.12);
  drawTrunk(ctx, 1560, -40, 520, 44, [72, 60, 48], [150, 136, 115], 0);
  // 樹冠（左上に厚く、右上はひらけて空がみえる）
  const masses = [[60, 30, 260, 150], [300, 10, 240, 120], [540, 0, 220, 100], [760, -10, 200, 80], [170, 160, 140, 70], [440, 130, 130, 60], [940, -30, 160, 60], [1560, 40, 160, 150], [1430, -20, 140, 70]];
  for (const m of masses) canopyMass(ctx, m[0], m[1], m[2], m[3], [24, 48, 26], [46, 84, 38], [120, 160, 70], (m[2] * m[3]) / 18);
  return c;
}

function buildBed(S) {
  const c = makeCanvas(W * S, H * S), ctx = c.getContext('2d');
  ctx.setTransform(S, 0, 0, S, 0, 0);
  rand = mulberry32(23);
  ctx.save(); streamPoly(ctx, 30); ctx.clip();
  const g = ctx.createLinearGradient(0, STREAM_TOP, 0, H);
  g.addColorStop(0, '#5d6450'); g.addColorStop(1, '#8a8068');
  ctx.fillStyle = g; ctx.fillRect(0, STREAM_TOP - 10, W, H);
  const pebCols = [[150, 140, 120], [120, 115, 105], [170, 150, 120], [95, 92, 86], [140, 125, 100], [180, 170, 150]];
  for (let i = 0; i < 1400; i++) {
    const y = STREAM_TOP + Math.pow(rand(), 0.7) * (H - STREAM_TOP + 20);
    const x = rr(leftEdge(y) - 20, rightEdge(y) + 20), s = depthS(y);
    const r = rr(2, 9) * s, col = pick(pebCols);
    const pg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    pg.addColorStop(0, rgba(mixColor(col, [255, 255, 255], 0.25)));
    pg.addColorStop(1, rgba(mixColor(col, [40, 40, 40], 0.4)));
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, rr(-0.4, 0.4), 0, Math.PI * 2); ctx.fill();
  }
  // 深いところ（中央）を暗く
  for (let y = STREAM_TOP; y < H + 20; y += 4) {
    const cx = streamCX(y), hw = streamHW(y);
    const dg = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
    dg.addColorStop(0, 'rgba(20,50,45,0)'); dg.addColorStop(0.5, 'rgba(18,52,50,0.5)'); dg.addColorStop(1, 'rgba(20,50,45,0)');
    ctx.fillStyle = dg; ctx.fillRect(cx - hw, y, hw * 2, 4.5);
  }
  ctx.restore();
  return c;
}

function bankLip(ctx, side) {
  // 岸のふち：土の段・苔むした石・根
  for (let y = STREAM_TOP + 4; y < H + 30; y += 3) {
    const s = depthS(y), x = side < 0 ? leftEdge(y) : rightEdge(y);
    const w = 16 * s;
    const g = ctx.createLinearGradient(x - side * w * 0.2, 0, x + side * w, 0);
    g.addColorStop(0, 'rgba(70,55,38,0.0)'); g.addColorStop(0.3, 'rgba(78,60,40,0.95)'); g.addColorStop(1, 'rgba(40,32,24,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x - side * w * 0.2, x + side * w), y, Math.abs(w * 1.2), 3.4);
  }
  for (let i = 0; i < 90; i++) {
    const y = STREAM_TOP + 10 + Math.pow(rand(), 0.8) * (H - STREAM_TOP);
    const s = depthS(y), x = (side < 0 ? leftEdge(y) : rightEdge(y)) + side * rr(-4, 8) * s;
    const r = rr(6, 16) * s;
    const rg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.5, r * 0.1, x, y, r * 1.1);
    rg.addColorStop(0, '#9a9587'); rg.addColorStop(0.7, '#6b675c'); rg.addColorStop(1, '#3d3a33');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(x, y, r * 1.2, r * 0.75, rr(-0.3, 0.3), 0, Math.PI * 2); ctx.fill();
    // 苔
    ctx.fillStyle = 'rgba(96,130,48,0.85)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.1, y - r * 0.45, r * 0.9, r * 0.32, 0, Math.PI, Math.PI * 2); ctx.fill();
  }
}

function buildBank(S) {
  const c = makeCanvas(W * S, H * S), ctx = c.getContext('2d');
  ctx.setTransform(S, 0, 0, S, 0, 0);
  rand = mulberry32(37);
  // 地面の領域（水の外）
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 340, W, H); streamPoly(ctx, -2, true); ctx.clip('evenodd');
  // 手前の岸（森の土・落ち葉・苔）
  const ng = ctx.createLinearGradient(0, 400, 0, H);
  ng.addColorStop(0, '#56603a'); ng.addColorStop(0.5, '#5e5a36'); ng.addColorStop(1, '#634f34');
  const cxTop = streamCX(STREAM_TOP);
  ctx.fillStyle = ng; ctx.beginPath(); ctx.moveTo(-10, 330); ctx.lineTo(cxTop, 330);
  for (let y = STREAM_TOP; y <= H + 30; y += 6) ctx.lineTo(leftEdge(y) + 6, y);
  ctx.lineTo(-10, H + 30); ctx.fill();
  // 向こう岸（草地）
  const mg = ctx.createLinearGradient(0, 380, 0, H);
  mg.addColorStop(0, '#6f8f45'); mg.addColorStop(0.5, '#5f8a3a'); mg.addColorStop(1, '#4f7a30');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.moveTo(W + 10, 330); ctx.lineTo(cxTop, 330);
  for (let y = STREAM_TOP; y <= H + 30; y += 6) ctx.lineTo(rightEdge(y) - 6, y);
  ctx.lineTo(W + 10, H + 30); ctx.fill();
  // ゆるい起伏（明暗）
  for (let i = 0; i < 260; i++) {
    const y = rr(390, H), x = rr(0, W), s = depthS(y);
    ctx.fillStyle = (rand() < 0.5) ? 'rgba(255,240,200,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.beginPath(); ctx.ellipse(x, y, rr(40, 120) * s, rr(10, 30) * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 落ち葉（左）
  const litter = [[140, 96, 50], [168, 120, 60], [110, 80, 46], [120, 110, 50], [150, 70, 40], [90, 70, 40]];
  for (let i = 0; i < 5200; i++) {
    const y = 380 + Math.pow(rand(), 0.75) * (H - 380), x = rr(-10, leftEdge(y) + 10), s = depthS(y);
    leafBlob(ctx, x, y, rr(2.2, 4.6) * s, rgba(mixColor(pick(litter), [0, 0, 0], rr(0, 0.35)), rr(0.6, 1)), rr(-0.6, 0.6));
  }
  // 苔の島
  for (let i = 0; i < 160; i++) {
    const y = rr(400, H), x = rr(0, leftEdge(y) - 10), s = depthS(y);
    for (let k = 0; k < 60; k++) {
      ctx.fillStyle = rgba(mixColor([70, 110, 40], [140, 170, 70], rand()), 0.8);
      ctx.beginPath(); ctx.arc(x + rr(-30, 30) * s, y + rr(-8, 8) * s, rr(1.5, 4) * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 草地のすじ
  ctx.lineCap = 'round';
  for (let i = 0; i < 16000; i++) {
    const y = 385 + Math.pow(rand(), 0.8) * (H - 380), x = rr(rightEdge(y) - 10, W + 10), s = depthS(y);
    const len = rr(4, 11) * s;
    ctx.strokeStyle = rgba(mixColor([60, 100, 36], [150, 185, 80], rand()), rr(0.5, 0.95));
    ctx.lineWidth = rr(0.6, 1.4) * s;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rr(-2, 2) * s, y - len); ctx.stroke();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'destination-out';
  const fade = ctx.createLinearGradient(0, 336, 0, 440);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade; ctx.fillRect(0, 330, W, 112);
  ctx.globalCompositeOperation = 'source-over';
  bankLip(ctx, -1); bankLip(ctx, 1);
  // 奥の霧（川の奥は霧と茂みに消える）
  const mist = ctx.createLinearGradient(0, 300, 0, 500);
  mist.addColorStop(0, 'rgba(200,214,208,0)'); mist.addColorStop(0.35, 'rgba(200,214,208,0.55)'); mist.addColorStop(1, 'rgba(200,214,208,0)');
  ctx.fillStyle = mist; ctx.fillRect(0, 300, W, 200);
  // 奥の茂み
  for (let i = 0; i < 16; i++) {
    const y = i < 4 ? rr(378, 392) : rr(380, 440), x = i < 4 ? streamCX(385) + rr(-50, 50) : rr(0, W), s = depthS(y) * rr(1.2, 2);
    if (i >= 4 && (inWater(x, y + 6) || inWater(x - 40 * s, y) || inWater(x + 40 * s, y))) continue;
    const sh = ctx.createRadialGradient(x, y, 0, x, y, 70 * s);
    sh.addColorStop(0, 'rgba(20,35,15,0.45)'); sh.addColorStop(1, 'rgba(20,35,15,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(x, y, 70 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
    canopyMass(ctx, x, y - 10 * s, 55 * s, 14 * s, [34, 58, 30], [58, 90, 46], [110, 142, 74], 70);
    canopyMass(ctx, x + rr(-15, 15) * s, y - 20 * s, 35 * s, 12 * s, [44, 70, 36], [70, 104, 54], [130, 160, 84], 40);
  }
  // 中くらいの距離の幹（森の奥行き）
  const mids = [[120, 470, 22], [235, 440, 15], [470, 455, 16], [40, 520, 30], [540, 420, 11], [380, 430, 12], [1480, 455, 20], [1290, 425, 12]];
  for (const m of mids) drawTrunk(ctx, m[0], -30, m[1], m[2], [76, 64, 50], [150, 138, 118], 0.18 - (m[1] - 420) / 100 * 0.15);
  // 手前の岸の小石・踏み石（女の子のスタート）
  for (let i = 0; i < 40; i++) {
    const y = rr(460, H), x = rr(20, leftEdge(y) - 30), s = depthS(y), r = rr(3, 9) * s;
    const rg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
    rg.addColorStop(0, '#a8a397'); rg.addColorStop(1, '#55524a');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(x, y, r * 1.3, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 踏み跡の小道
  ctx.fillStyle = 'rgba(120,96,64,0.45)';
  ctx.beginPath(); ctx.ellipse(470, 735, 110, 22, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(330, 790, 120, 26, -0.25, 0, Math.PI * 2); ctx.fill();
  return c;
}

function buildLayers(S) {
  layers.S = S;
  layers.far = buildFar(S);
  layers.bed = buildBed(S);
  layers.bank = buildBank(S);
  buildLogSprite(S);
  buildSprites(S);
  rand = mulberry32((Date.now() & 0xffff) + 5);
}
