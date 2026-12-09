'use strict';
/* ============================================================
   render.js — 毎フレームの描画
   ============================================================ */
let cv, ctx, W = 0, H = 0, DPR = 1;
const cam = { x: 1500, y: -320, vh: 1500 };
let Z = 1; // 1ワールド単位あたりのピクセル

function setLayer(p, py) {
  if (py === undefined) py = p;
  ctx.setTransform(Z, 0, 0, Z, W / 2 - cam.x * p * Z, H / 2 - cam.y * py * Z);
}
function sx(x, p) { return (x - cam.x * (p === undefined ? 1 : p)) * Z + W / 2; }
function sy(y, p) { return (y - cam.y * (p === undefined ? 1 : p)) * Z + H / 2; }
function viewL() { return cam.x - W / Z / 2; }
function viewR() { return cam.x + W / Z / 2; }
function viewB() { return cam.y + H / Z / 2; }
function viewT() { return cam.y - H / Z / 2; }

// 光の境目（雲の影が去っていく線）: 画面x → 晴れ具合 0..1
function lightAt(px) {
  if (game.sunT >= 1) return 1;
  if (!game.sunOn) return 0;
  const f = game.front;
  return smooth((f - px) / (W * 0.28) + 0.5);
}

/* ---------- 空 ---------- */
const SKY_OC = [hex('#b3bbc4'), hex('#c9ced4'), hex('#dcdfe2')];
const SKY_SUN = [hex('#2f84d6'), hex('#78b6ec'), hex('#d6eaf7')];
function skyGradient(cols, hy) {
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(10, hy));
  g.addColorStop(0, rgba(cols[0])); g.addColorStop(0.6, rgba(cols[1])); g.addColorStop(1, rgba(cols[2]));
  return g;
}
function horizonY() { return sy(YH * 0.88, 0.12); }
function sunPos() { return [W * 0.17 - (cam.x - 1500) * 0.015 * Z, H * 0.13 + (cam.y + 300) * 0.01 * Z]; }

function drawSky() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const hy = horizonY(), bottom = Math.max(0, hy + 40);
  ctx.fillStyle = skyGradient(SKY_SUN, hy + 20);
  ctx.fillRect(0, 0, W, bottom);
  if (game.sunT < 1) {
    const g = skyGradient(SKY_OC, hy + 20);
    if (!game.sunOn) { ctx.fillStyle = g; ctx.fillRect(0, 0, W, bottom); }
    else drawSkyEdgeBlend(g, game.front, W * 0.3, hy);
  }
  // 太陽
  if (game.sunOn) {
    const [px, py] = sunPos();
    const k = lightAt(px) * (0.85 + 0.15 * Math.sin(game.t * 0.7));
    if (k > 0.01) {
      let g = ctx.createRadialGradient(px, py, 0, px, py, H * 0.75);
      g.addColorStop(0, 'rgba(255,250,232,' + (0.55 * k) + ')');
      g.addColorStop(0.18, 'rgba(255,246,220,' + (0.22 * k) + ')');
      g.addColorStop(1, 'rgba(255,246,220,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, bottom);
      g = ctx.createRadialGradient(px, py, 0, px, py, H * 0.045);
      g.addColorStop(0, 'rgba(255,255,255,' + k + ')'); g.addColorStop(0.55, 'rgba(255,255,250,' + k + ')'); g.addColorStop(1, 'rgba(255,252,235,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, H * 0.045, 0, TAU); ctx.fill();
    }
  }
}
function drawSkyEdgeBlend(g, f, soft, hy) {
  // 曇り空: 境目より右はそのまま、境目はなめらかに透明へ
  const x1 = f + soft * 0.2;
  if (x1 < W) { ctx.fillStyle = g; ctx.fillRect(Math.max(0, x1), 0, W - Math.max(0, x1), hy + 40); }
  const mid = SKY_OC[1];
  const lg = ctx.createLinearGradient(f - soft, 0, x1, 0);
  lg.addColorStop(0, rgba(mid, 0)); lg.addColorStop(1, rgba(mid, 1));
  ctx.fillStyle = lg; ctx.fillRect(f - soft, 0, x1 - (f - soft), hy + 40);
}

/* ---------- 雲 ---------- */
const clouds = { cu: [], oc: [] };
function initClouds() {
  const r = mulberry32(77);
  for (let i = 0; i < 7; i++) clouds.cu.push({ x: -1200 + i * 700 + r() * 300, y: -0.34 + r() * 0.14, s: 0.6 + r() * 0.6, k: i % ART.cumulus.length, v: 6 + r() * 6 });
}
function drawClouds(dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const hy = horizonY();
  // 晴れの積雲（ゆっくり流れる）
  const span = 5200;
  for (const c of clouds.cu) {
    c.x += c.v * dt;
    let x = ((c.x - cam.x * 0.05 + span * 10) % span) - 1400;
    const px = W / 2 + x * Z * 0.75, py = hy + c.y * H;
    const img = ART.cumulus[c.k], w = img.width * c.s * Z * 0.75, h = img.height * c.s * Z * 0.75;
    if (px + w < 0 || px - w > W) continue;
    const a = game.sunOn ? 0.25 + 0.75 * lightAt(px) : 0.25;
    ctx.globalAlpha = a;
    ctx.drawImage(img, px - w / 2, py - h * 0.78, w, h);
  }
  ctx.globalAlpha = 1;
  // 曇りの雲（空一面）: 横につながる一枚絵を流す。晴れていく所は細い帯ごとに薄く
  if (game.sunT < 1) {
    const img = ART.ocLayer, y0 = -H * 0.1, destH = Math.max(40, hy + 30 - y0);
    const destW = Math.max(W * 1.05, destH * img.width / img.height * 1.3);
    game.ocOff = (game.ocOff || 0) + (W * 0.008 + (game.sunOn ? W * 0.22 * smooth(game.sunT * 2.2) : 0)) * dt;
    const off = game.ocOff % destW;
    const slices = game.sunOn ? 32 : 1;
    for (let copy = -1; copy * destW + off < W; copy++) {
      const dx0 = copy * destW + off;
      for (let k = 0; k < slices; k++) {
        const a0 = Math.max(k * W / slices, dx0), a1 = Math.min((k + 1) * W / slices, dx0 + destW);
        if (a1 <= a0) continue;
        const alpha = game.sunOn ? 1 - lightAt((a0 + a1) / 2 - W * 0.04) : 1;
        if (alpha < 0.01) continue;
        ctx.globalAlpha = alpha;
        const u0 = (a0 - dx0) / destW * img.width, u1 = (a1 - dx0) / destW * img.width;
        ctx.drawImage(img, u0, 0, Math.max(0.5, u1 - u0), img.height, a0, y0, a1 - a0 + 0.5, destH);
      }
    }
    ctx.globalAlpha = 1;
  }
}

/* ---------- 背景の帯 ---------- */
function drawStrip(st, p) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const yT = sy(st.yTop, p), hgt = (st.yBot - st.yTop) * Z;
  for (const t of st.tiles) {
    const x0 = sx(t.wx0, p), x1 = sx(t.wx1, p);
    if (x1 < 0 || x0 > W) continue;
    ctx.drawImage(t.c, x0, yT, x1 - x0 + 0.6, hgt);
  }
}
function drawGroundBand() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const top = sy(0.88 * YH, 0.12) - 4, bot = sy(0, 1) + 2;
  if (bot <= top) return;
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, '#a5b28f'); g.addColorStop(0.18, '#9fb07e'); g.addColorStop(0.36, '#b9b48e');
  g.addColorStop(0.55, '#c9b893'); g.addColorStop(1, '#cdb58c');
  ctx.fillStyle = g; ctx.fillRect(0, top, W, bot - top);
  // ところどころ芝生のパッチ（奥）
  setLayer(0.5, 0.5);
}
const swings = [{ x: -60, ph: 0 }, { x: 60, ph: 1.3 }];
function drawSwings() {
  setLayer(PLAY.p);
  const base = PLAY.base, topY = base - PLAY.swingH, sx0 = PLAY.swingX;
  for (const s of swings) {
    const a = Math.sin(game.t * 1.9 + s.ph) * (0.05 + 0.06 * wind(sx0, game.t));
    const L = PLAY.swingH - 60;
    const px = sx0 + s.x, ex = px + Math.sin(a) * L, ey = topY + Math.cos(a) * L;
    ctx.strokeStyle = 'rgba(120,124,130,0.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px - 18, topY); ctx.lineTo(ex - 18, ey); ctx.moveTo(px + 18, topY); ctx.lineTo(ex + 18, ey); ctx.stroke();
    ctx.fillStyle = '#3f3a36'; ctx.fillRect(ex - 24, ey - 1, 48, 7);
    ctx.fillStyle = '#d9c64c'; ctx.fillRect(ex - 24, ey - 3, 48, 4);
  }
}

/* ---------- 地形 ---------- */
let dirtPat = null, grassPat = null;
function makePatterns() {
  dirtPat = ctx.createPattern(ART.dirt, 'repeat');
  grassPat = ctx.createPattern(ART.grass, 'repeat');
  const m = (k) => { try { return new DOMMatrix([k, 0, 0, k, 0, 0]); } catch (e) { return null; } };
  const md = m(0.62), mg = m(0.5);
  if (md && dirtPat.setTransform) dirtPat.setTransform(md);
  if (mg && grassPat.setTransform) grassPat.setTransform(mg);
}
function grassBoundary(y) { return HB - 40 - y * 1.05 + 14 * Math.sin(y * 0.05) + 8 * Math.sin(y * 0.13 + 1); }
function terrainPath(x0, x1, yb, step) {
  ctx.beginPath(); ctx.moveTo(x0, yb);
  for (let x = x0; x <= x1; x += step) ctx.lineTo(x, ground(x));
  ctx.lineTo(x1, ground(x1)); ctx.lineTo(x1, yb); ctx.closePath();
}
const patches = [];
function initTerrainDeco() {
  const r = mulberry32(606);
  for (let i = 0; i < 90; i++) {
    const x = HB - 400 + r() * (TE + 900 - HB + 400), d = r();
    patches.push({ x, d, rx: 40 + r() * 110, ry: 10 + r() * 26, dark: r() < 0.55 });
  }
}
function drawTerrain() {
  const x0 = viewL() - 60, x1 = viewR() + 60, yb = viewB() + 60;
  const step = Math.max(4, 6 / Z * 2);
  setLayer(1);
  // 土の広場（手前）
  if (x0 < HB + 200) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(Math.min(x1, HB + 40), 0);
    ctx.lineTo(grassBoundary(yb - 0), yb); ctx.lineTo(x0, yb); ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(60, yb));
    g.addColorStop(0, '#cdb58c'); g.addColorStop(0.5, '#c2a77d'); g.addColorStop(1, '#a98f68');
    ctx.fillStyle = g; ctx.fill();
    ctx.globalAlpha = 0.9; ctx.fillStyle = dirtPat; ctx.fill(); ctx.globalAlpha = 1;
    ctx.restore();
  }
  // 芝生の丘
  ctx.save();
  ctx.beginPath();
  const gx0 = Math.max(x0, HB - 60);
  ctx.moveTo(grassBoundary(0), 0);
  for (let x = Math.max(gx0, grassBoundary(0)); x <= x1; x += step) ctx.lineTo(x, ground(x));
  ctx.lineTo(x1, ground(x1)); ctx.lineTo(x1, yb);
  for (let y = yb; y >= 0; y -= 20) ctx.lineTo(grassBoundary(y), y);
  ctx.closePath();
  const gg = ctx.createLinearGradient(0, -HH - 20, 0, Math.max(yb, 50));
  gg.addColorStop(0, '#9cc261'); gg.addColorStop(0.25, '#86b34d'); gg.addColorStop(0.55, '#6f9f3d'); gg.addColorStop(1, '#4f7f2c');
  ctx.fillStyle = gg; ctx.fill();
  ctx.clip();
  ctx.globalAlpha = 0.85; ctx.fillStyle = grassPat; ctx.fillRect(x0, -HH - 60, x1 - x0, yb + HH + 60); ctx.globalAlpha = 1;
  // まだら模様
  for (const p of patches) {
    if (p.x + p.rx < x0 || p.x - p.rx > x1) continue;
    const y = ground(p.x) + 30 + p.d * p.d * 520;
    const gr = ctx.createRadialGradient(p.x, y, 0, p.x, y, p.rx);
    gr.addColorStop(0, p.dark ? 'rgba(40,80,20,0.16)' : 'rgba(210,235,140,0.13)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(p.x, y); ctx.scale(1, p.ry / p.rx); ctx.translate(-p.x, -y);
    ctx.fillStyle = gr; ctx.fillRect(p.x - p.rx, y - p.rx, p.rx * 2, p.rx * 2); ctx.restore();
  }
  // 丘の裏側（日の当たらない斜面）
  if (x1 > TE) {
    const sg = ctx.createLinearGradient(TE - 100, 0, TE + 500, 0);
    sg.addColorStop(0, 'rgba(20,50,20,0)'); sg.addColorStop(1, 'rgba(20,50,20,0.22)');
    ctx.fillStyle = sg; ctx.fillRect(TE - 100, -HH - 50, 2000, yb + HH + 50);
  }
  // 稜線の近くの明るさ
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let x = Math.max(gx0, HB - 40); x <= x1; x += step) { const y = ground(x); if (x === Math.max(gx0, HB - 40)) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.strokeStyle = 'rgba(225,240,160,0.35)'; ctx.lineWidth = 7; ctx.stroke();
  ctx.restore();
}
function shadowClipPath() {
  const x0 = viewL() - 60, x1 = viewR() + 60, yb = viewB() + 60;
  ctx.beginPath(); ctx.moveTo(x0, yb);
  for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, ground(x));
  ctx.lineTo(x1, yb); ctx.closePath();
  if (x0 < HB) { ctx.rect(x0, YH - 400, HB - x0, 400 - YH); }
}

/* ---------- 草（稜線の手前にゆれる葉） ---------- */
function drawCrestGrass(t) {
  const x0 = Math.max(viewL() - 20, HB - 60), x1 = viewR() + 20;
  if (x1 <= x0) return;
  setLayer(1);
  const sp = 4.2;
  const i0 = Math.ceil(x0 / sp), i1 = Math.floor(x1 / sp);
  const paths = [new Path2D(), new Path2D(), new Path2D()];
  for (let i = i0; i <= i1; i++) {
    const h = hash1(i), x = i * sp + (h - 0.5) * 3;
    if (x < HB - 40 + hash1(i * 3) * 60) continue;
    const y = ground(x) + 3 + hash1(i * 7) * 4;
    const n = gnormal(x);
    const len = 7 + hash1(i * 11) * 11;
    const w = wind(x, t);
    const lean = 0.25 * w + (hash1(i * 5) - 0.5) * 0.6;
    const tx = x + n[0] * len + lean * len * 0.9, ty = y + n[1] * len + Math.abs(lean) * len * 0.15;
    const cx = x + n[0] * len * 0.5 + lean * len * 0.2, cy = y + n[1] * len * 0.55;
    const p = paths[i % 3];
    p.moveTo(x - 1.2, y); p.quadraticCurveTo(cx, cy, tx, ty); p.quadraticCurveTo(cx + 1.2, cy, x + 1.2, y);
  }
  ctx.fillStyle = '#4d7f2b'; ctx.fill(paths[0]);
  ctx.fillStyle = '#7fae47'; ctx.fill(paths[1]);
  ctx.fillStyle = '#a9cc66'; ctx.fill(paths[2]);
}

/* ---------- 花 ---------- */
const flowers = [], dirtDeco = [];
function initFlowers() {
  const r = mulberry32(808);
  for (let i = 0; i < 90; i++) {
    const x = -500 + r() * (HB + 300), d = 25 + Math.pow(r(), 0.8) * 520;
    if (x > grassBoundary(d) - 15) continue;
    const k = r();
    dirtDeco.push({ x, y: d, s: 0.7 + d / 450, kind: k < 0.45 ? 0 : (k < 0.8 ? 1 : 2), a: r() * TAU, ph: r() * TAU, c: r() });
  }
  dirtDeco.sort((a, b) => a.y - b.y);
  for (let i = 0; i < 260; i++) {
    const x = HB - 300 + r() * (TE + 800 - HB + 300), d = r();
    const off = 14 + d * d * 560;
    const y0 = ground(x) + off;
    if (x < grassBoundary(off) + 20) continue;
    const k = r();
    flowers.push({ x, y: y0, s: 0.5 + d * 1.1, kind: k < 0.5 ? 0 : (k < 0.72 ? 1 : 2), ph: r() * TAU, seeds: 1 });
  }
  flowers.sort((a, b) => a.y - b.y);
}
function drawFlowers(t) {
  setLayer(1);
  const x0 = viewL() - 40, x1 = viewR() + 40, yb = viewB() + 40;
  for (const d of dirtDeco) {
    if (d.x < x0 || d.x > x1 || d.y > yb) continue;
    if (d.kind === 0) {
      // 小さな草
      ctx.strokeStyle = d.c < 0.5 ? '#6f8f3c' : '#87a24a'; ctx.lineWidth = 1.1 * d.s; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const bx = d.x + (k - 2.5) * 1.6 * d.s, lean = (k - 2.5) * 0.18 + wind(d.x, t) * 0.25 + Math.sin(t * 2 + d.ph + k) * 0.04;
        const h = (5 + (k % 3) * 2.5) * d.s;
        ctx.moveTo(bx, d.y); ctx.quadraticCurveTo(bx + lean * h * 0.4, d.y - h * 0.6, bx + lean * h, d.y - h);
      }
      ctx.stroke();
    } else if (d.kind === 1) {
      // 落ち葉
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); ctx.scale(d.s, d.s * 0.55);
      ctx.fillStyle = d.c < 0.5 ? '#b08a4a' : '#9a7a3e';
      ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(80,60,30,0.6)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(6, 0); ctx.stroke();
      ctx.restore();
    } else {
      // 小石
      ctx.fillStyle = 'rgba(70,55,40,0.35)'; ctx.beginPath(); ctx.ellipse(d.x + 0.8 * d.s, d.y + 0.6, 3.2 * d.s, 1.4 * d.s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = d.c < 0.5 ? '#a89f92' : '#bdb2a0'; ctx.beginPath(); ctx.ellipse(d.x, d.y - 0.6 * d.s, 2.8 * d.s, 1.7 * d.s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,250,0.4)'; ctx.beginPath(); ctx.ellipse(d.x - 0.8 * d.s, d.y - 1.2 * d.s, 1 * d.s, 0.5 * d.s, 0, 0, TAU); ctx.fill();
    }
  }
  for (const f of flowers) {
    if (f.x < x0 || f.x > x1 || f.y > yb) continue;
    const sway = Math.sin(t * 1.7 + f.ph) * 0.06 + wind(f.x, t) * 0.12;
    const stem = 16 * f.s;
    const hx = f.x + Math.sin(sway) * stem, hy = f.y - Math.cos(sway) * stem;
    ctx.strokeStyle = '#5e8a34'; ctx.lineWidth = 1.2 * f.s;
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo(f.x + Math.sin(sway) * stem * 0.3, f.y - stem * 0.5, hx, hy); ctx.stroke();
    let img, sz;
    if (f.kind === 0) { img = ART.clover; sz = 9 * f.s; }
    else if (f.kind === 1) { img = ART.dandelion; sz = 11 * f.s; }
    else { if (f.seeds <= 0.02) continue; img = ART.seedHead; sz = 13 * f.s * (0.5 + 0.5 * f.seeds); }
    ctx.globalAlpha = f.kind === 2 ? f.seeds : 1;
    ctx.drawImage(img, hx - sz, hy - sz * 0.85, sz * 2, sz * 1.8);
    ctx.globalAlpha = 1;
  }
}

/* ---------- 丘の上の木とベンチ ---------- */
function drawHillTree(t) {
  const T = ART.tree, x = TREE_X, by = ground(TREE_X) + 6;
  if (x + T.Wu / 2 < viewL() || x - T.Wu / 2 > viewR()) return;
  setLayer(1);
  const L = lightAt(sx(x));
  // 木の影
  if (L > 0) {
    ctx.save(); ctx.translate(x + 160, by + 4); ctx.scale(1, 0.12);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 380);
    g.addColorStop(0, 'rgba(20,40,10,' + 0.35 * L + ')'); g.addColorStop(1, 'rgba(20,40,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 380, 0, TAU); ctx.fill(); ctx.restore();
  }
  const w = T.Wu, h = T.Hu;
  ctx.drawImage(T.trunk, x - T.ax, by - T.ay, w, h);
  const sway = 0.006 * Math.sin(t * 0.8) + 0.008 * wind(x, t);
  ctx.save(); ctx.translate(x, by - 320); ctx.rotate(sway); ctx.translate(-x, -(by - 320));
  ctx.drawImage(T.canopy, x - T.ax, by - T.ay, w, h);
  ctx.restore();
  // 木もれ日（晴れてから）
  if (L > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const ph = i * 1.7;
      const lx = x - 200 + i * 52 + Math.sin(t * 0.6 + ph) * 10, ly = ground(lx) + 6 + (i % 3) * 5;
      const a = (0.06 + 0.05 * Math.sin(t * 1.3 + ph * 2)) * L;
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 14);
      g.addColorStop(0, 'rgba(255,250,200,' + a + ')'); g.addColorStop(1, 'rgba(255,250,200,0)');
      ctx.fillStyle = g; ctx.save(); ctx.translate(lx, ly); ctx.scale(1.6, 0.4); ctx.translate(-lx, -ly);
      ctx.fillRect(lx - 14, ly - 14, 28, 28); ctx.restore();
    }
    ctx.restore();
  }
}
function drawHillBench() {
  const x = TS + 700, by = ground(x) - 4;
  if (x + 200 < viewL() || x - 50 > viewR()) return;
  setLayer(1);
  ctx.fillStyle = '#8f8a84'; ctx.fillRect(x + 14, by - 50, 14, 50); ctx.fillRect(x + 170, by - 50, 14, 50);
  ctx.fillStyle = '#9a6a42'; ctx.fillRect(x, by - 56, 200, 8);
  ctx.fillStyle = '#c08a58'; ctx.fillRect(x, by - 58, 200, 3);
  for (let k = 0; k < 3; k++) { ctx.fillStyle = '#a7744a'; ctx.fillRect(x + 2, by - 78 - k * 12, 196, 8); ctx.fillStyle = '#c99566'; ctx.fillRect(x + 2, by - 78 - k * 12, 196, 2); }
  ctx.fillStyle = '#5d5953'; ctx.fillRect(x + 20, by - 106, 6, 52); ctx.fillRect(x + 176, by - 106, 6, 52);
}

/* ---------- ボール ---------- */
function ballDrawPos(b) {
  if (b.mode === 'air' || b.mode === 'contact') return [b.x, b.y];
  // 地面に乗っている: つぶれた分だけ中心を下げる
  const n = gnormal(b.x);
  return [b.x - n[0] * R * b.sq, b.y - n[1] * R * b.sq];
}
function drawBallShadow(b) {
  const gx = b.x, gy = ground(gx);
  const h = Math.max(0, gdist(b.x, b.y) - R);
  const ang = Math.atan(slope(gx));
  const L = lightAt(sx(gx));
  // 接地の影
  const k = 1 / (1 + h / 90);
  ctx.save(); ctx.translate(gx, gy - 1); ctx.rotate(ang); ctx.scale(R * (0.9 + h / 500), R * 0.2 * (1 + h / 700));
  let g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(25,20,15,' + 0.5 * k + ')'); g.addColorStop(0.55, 'rgba(25,20,15,' + 0.22 * k + ')'); g.addColorStop(1, 'rgba(25,20,15,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
  ctx.restore();
  // 日なたの影（右うしろへ）
  if (L > 0.01) {
    const k2 = L / (1 + h / 260);
    ctx.save(); ctx.translate(gx + R * 0.55 + h * 0.5, gy - 5 - h * 0.05); ctx.rotate(ang); ctx.scale(R * 1.08 + h * 0.06, R * 0.3);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(30,30,40,' + 0.36 * k2 + ')'); g.addColorStop(0.72, 'rgba(30,30,40,' + 0.3 * k2 + ')'); g.addColorStop(1, 'rgba(30,30,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
// 縫い目（3D の球面上の線を投影。転がると回る）
function seamPaths(b) {
  const rot = b.rotDraw, tilt = b.tilt, yaw = b.yaw;
  const ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(rot), sr = Math.sin(rot);
  const cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const tf = (x, y, z) => {
    // yaw(極軸まわり) → tilt(x軸) → rot(z軸=視線)
    let x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw, y1 = y;
    let y2 = y1 * ct - z1 * st, z2 = y1 * st + z1 * ct, x2 = x1;
    return [x2 * cr - y2 * sr, x2 * sr + y2 * cr, z2];
  };
  const lines = [];
  const M = 6;
  for (let m = 0; m < M; m++) {
    const ph = m / M * Math.PI;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * TAU;
      // 極を通る大円
      const x = Math.cos(ph) * Math.sin(a), z = Math.sin(ph) * Math.sin(a), y = Math.cos(a);
      pts.push(tf(x, y, z));
    }
    lines.push(pts);
  }
  // 極のキャップ
  for (const sgn of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = i / 24 * TAU, rr = Math.sin(0.2);
      pts.push(tf(Math.cos(a) * rr, sgn * Math.cos(0.2), Math.sin(a) * rr));
    }
    lines.push(pts);
  }
  return { lines, valve: tf(0, -1, 0) };
}
function drawBall(b) {
  const [cx, cy] = ballDrawPos(b);
  if (cx + R * 2 < viewL() || cx - R * 2 > viewR()) return;
  const spr = ART.balls[b.i];
  const L = lightAt(sx(cx));
  setLayer(1);
  ctx.save();
  ctx.translate(cx, cy);
  const a = b.sqAng, s = clamp(b.sq + b.hintSq, -0.25, 0.42);
  ctx.rotate(a); ctx.scale(1 - s, 1 + 0.5 * s); ctx.rotate(-a);
  const D = R * 2 * 264 / 256;
  if (L < 0.999) ctx.drawImage(spr.oc.base, -D / 2, -D / 2, D, D);
  if (L > 0.001) { ctx.globalAlpha = L; ctx.drawImage(spr.sun.base, -D / 2, -D / 2, D, D); ctx.globalAlpha = 1; }
  // 縫い目
  const sp = seamPaths(b);
  const dk = rgba(shade(b.color, -0.45), 0.32), lt = rgba(shade(b.color, 0.5), 0.22);
  ctx.lineWidth = 0.9; ctx.lineCap = 'round';
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass ? lt : dk;
    const off = pass ? -0.7 : 0;
    ctx.beginPath();
    for (const pts of sp.lines) {
      let pen = false;
      for (const p of pts) {
        if (p[2] > 0.08) {
          const px = p[0] * R * 0.985 + off * 0.4, py = p[1] * R * 0.985 + off;
          if (!pen) { ctx.moveTo(px, py); pen = true; } else ctx.lineTo(px, py);
        } else pen = false;
      }
    }
    ctx.stroke();
  }
  // 空気の栓
  const v = sp.valve;
  if (v[2] > 0.15) {
    const ang = Math.atan2(v[1], v[0]);
    ctx.save(); ctx.translate(v[0] * R * 0.98, v[1] * R * 0.98); ctx.rotate(ang);
    ctx.fillStyle = rgba(shade(b.color, -0.18), 0.45);
    ctx.beginPath(); ctx.ellipse(0, 0, 3.4 * v[2], 3.8, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (L < 0.999) { ctx.globalAlpha = 1 - L; ctx.drawImage(spr.oc.spec, -D / 2, -D / 2, D, D); }
  if (L > 0.001) { ctx.globalAlpha = L; ctx.drawImage(spr.sun.spec, -D / 2, -D / 2, D, D); }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ---------- ハト ---------- */
function drawPigeon(p, t) {
  setLayer(1);
  ctx.save();
  ctx.translate(p.x, p.y);
  const sc = p.scale;
  ctx.scale(p.dir * sc, sc);
  const flying = p.state === 'fly' || p.state === 'land';
  if (flying) ctx.rotate(-0.12 + clamp(p.vy / 900, -0.3, 0.3));
  // 体の色
  const body = '#8b929c', belly = '#a4aab2', wing = '#a9afb7', dark = '#3a3d44', head = '#6d7482';
  if (!flying) {
    // 足
    const st = p.state === 'walk' ? Math.sin(p.step * TAU) : 0;
    ctx.strokeStyle = '#c9605a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(-2 + st * 4, 0); ctx.moveTo(3, -8); ctx.lineTo(3 - st * 4, 0); ctx.stroke();
  }
  // 尾
  ctx.fillStyle = '#6b717b';
  ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(-30, -16 + (flying ? 0 : 3)); ctx.lineTo(-29, -11); ctx.lineTo(-12, -11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark; ctx.fillRect(-30, -15.5 + (flying ? 0 : 3), 4, 4);
  // 胴
  const g = ctx.createLinearGradient(0, -28, 0, -6);
  g.addColorStop(0, belly); g.addColorStop(0.45, body); g.addColorStop(1, '#7a818b');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -17, 17, 10.5, -0.1, 0, TAU); ctx.fill();
  // 翼
  if (flying) {
    const fl = Math.sin(p.flap * TAU);
    ctx.save(); ctx.translate(-2, -22); ctx.rotate(-0.4 - fl * 1.1);
    ctx.fillStyle = wing; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14, -6, 30, -2); ctx.quadraticCurveTo(16, 6, 0, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(22, -3); ctx.quadraticCurveTo(28, -3, 30, -2); ctx.quadraticCurveTo(26, 1, 20, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = wing; ctx.beginPath(); ctx.ellipse(-4, -18, 12, 6.5, -0.15, 0, TAU); ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(-11, -18, 2.2, 6); ctx.fillRect(-7, -18.5, 2.2, 6.5);
  }
  // 首と頭
  const pk = p.state === 'peck' ? Math.max(0, Math.sin(p.peck * Math.PI)) : 0;
  const bob = p.state === 'walk' ? (p.step % 1 < 0.5 ? 3 : -1) : 0;
  const hx = 14 + bob + pk * 4, hy = -27 + pk * 22;
  const ng = ctx.createLinearGradient(8, -26, 16, -14);
  ng.addColorStop(0, '#5f8a74'); ng.addColorStop(0.5, '#7a6a92'); ng.addColorStop(1, body);
  ctx.fillStyle = ng; ctx.beginPath(); ctx.moveTo(6, -24); ctx.quadraticCurveTo(hx - 4, hy + 2, hx, hy); ctx.lineTo(hx + 2, hy + 6); ctx.quadraticCurveTo(12, -12, 8, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = head; ctx.beginPath(); ctx.arc(hx, hy, 5.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e2e2e0'; ctx.beginPath(); ctx.ellipse(hx + 4.3, hy - 0.4, 1.6, 1.1, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3b3436'; ctx.beginPath(); ctx.moveTo(hx + 4.8, hy - 0.6); ctx.lineTo(hx + 9.5, hy + 0.6); ctx.lineTo(hx + 4.6, hy + 1.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e27a2a'; ctx.beginPath(); ctx.arc(hx + 1.6, hy - 1.2, 1.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(hx + 1.8, hy - 1.2, 0.7, 0, TAU); ctx.fill();
  if (flying) {
    const fl = Math.sin(p.flap * TAU);
    ctx.save(); ctx.translate(2, -22); ctx.rotate(-0.2 - fl * 1.25);
    ctx.fillStyle = '#b9bec6'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(15, -7, 33, -3); ctx.quadraticCurveTo(18, 7, 0, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(25, -4); ctx.quadraticCurveTo(31, -4, 33, -3); ctx.quadraticCurveTo(29, 1, 22, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawPigeonShadow(p) {
  if (p.state === 'fly') return;
  setLayer(1);
  const L = lightAt(sx(p.x));
  ctx.fillStyle = 'rgba(30,25,20,' + (0.22 + 0.1 * L) + ')';
  ctx.beginPath(); ctx.ellipse(p.x + L * 8 * p.scale, p.gy - 1, 18 * p.scale, 3.5 * p.scale, 0, 0, TAU); ctx.fill();
}

/* ---------- チョウ ---------- */
function drawButterfly(b, t) {
  // モンシロチョウ（横から見た羽ばたき）
  setLayer(1);
  const f = 0.15 + 0.85 * Math.abs(Math.sin(b.ph * TAU));
  ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.dir * 1.25, 1.25);
  ctx.fillStyle = 'rgba(236,236,226,0.95)';
  // 後ろ羽
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5, -5 * f, -2, -8 * f); ctx.quadraticCurveTo(2, -6 * f, 1, 0); ctx.closePath(); ctx.fill();
  // 前羽
  ctx.fillStyle = 'rgba(252,252,246,0.97)';
  ctx.beginPath(); ctx.moveTo(1, 0); ctx.quadraticCurveTo(0, -9 * f, 4, -12 * f); ctx.quadraticCurveTo(8, -9 * f, 3, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(120,120,115,0.55)';
  ctx.beginPath(); ctx.ellipse(4.6, -11 * f, 1.8, 1.2 * f + 0.3, 0.4, 0, TAU); ctx.fill();
  // 体
  ctx.strokeStyle = 'rgba(70,70,60,0.85)'; ctx.lineWidth = 1; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-3, 0.5); ctx.lineTo(4, -0.5); ctx.stroke();
  ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(4, -0.5); ctx.lineTo(7, -3); ctx.stroke();
  ctx.restore();
}

/* ---------- 粒子 ---------- */
function drawParticles(list) {
  setLayer(1);
  for (const p of list) {
    const k = 1 - p.age / p.life;
    if (p.kind === 'dust') {
      const rr = p.r * (1 + p.age * 1.6);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, 'rgba(205,185,150,' + 0.35 * k + ')'); g.addColorStop(1, 'rgba(205,185,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.fill();
    } else if (p.kind === 'grass') {
      ctx.strokeStyle = 'rgba(90,140,50,' + k + ')'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(p.a) * 5, p.y + Math.sin(p.a) * 5); ctx.stroke();
    } else if (p.kind === 'seed') {
      const a = Math.min(1, k * 3) * Math.min(1, p.age * 2);
      ctx.strokeStyle = 'rgba(255,255,255,' + 0.85 * a + ')'; ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) { const an = -Math.PI / 2 + (i - 3) * 0.32 + p.a * 0.2; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(an) * 5, p.y + Math.sin(an) * 5); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(150,140,110,' + a + ')'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + 6); ctx.stroke();
    } else if (p.kind === 'leaf') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(Math.cos(p.age * 5 + p.r), 1);
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.drawImage(ART.leaf, -6, -3.5, 12, 7);
      ctx.restore(); ctx.globalAlpha = 1;
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = 'rgba(255,255,255,' + 0.5 * k + ')'; ctx.lineWidth = 3 / Z * 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + p.age * 120, 0, TAU); ctx.stroke();
    }
  }
}

/* ---------- 光のベール（曇りの間） ---------- */
function drawVeil() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (game.sunT >= 1) {
    // 晴れ: 太陽側からうっすら光
    const [px, py] = sunPos();
    ctx.globalCompositeOperation = 'soft-light';
    const g = ctx.createRadialGradient(px, py, 0, px, py, Math.max(W, H) * 1.1);
    g.addColorStop(0, 'rgba(255,240,200,0.35)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    return;
  }
  const layers = [['saturation', [128, 128, 128], 0.5], ['multiply', [196, 202, 212], 1], ['source-over', [214, 218, 224], 0.1]];
  for (const [op, c, a] of layers) {
    ctx.globalCompositeOperation = op;
    if (!game.sunOn) { ctx.fillStyle = rgba(c, a); }
    else {
      const f = game.front, soft = W * 0.28;
      const g = ctx.createLinearGradient(f - soft / 2, 0, f + soft / 2, 0);
      g.addColorStop(0, rgba(c, 0)); g.addColorStop(1, rgba(c, a));
      ctx.fillStyle = g;
    }
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalCompositeOperation = 'source-over';
  if (game.sunOn) {
    // 光の境目のきらめき（雲の切れ目から差す光）
    const f = game.front;
    const g = ctx.createLinearGradient(f - W * 0.25, 0, f + W * 0.05, 0);
    const k = Math.sin(clamp(game.sunT, 0, 1) * Math.PI) * 0.22;
    g.addColorStop(0, 'rgba(255,248,220,0)'); g.addColorStop(0.8, 'rgba(255,248,220,' + k + ')'); g.addColorStop(1, 'rgba(255,248,220,0)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }
}
function drawVignette() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.45, W / 2, H * 0.5, Math.max(W, H) * 0.8);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,20,10,0.22)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

/* ---------- 手のヒント ---------- */
function drawHand(h) {
  if (h.alpha <= 0.01) return;
  const b = h.ball; if (!b) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const [bx, by] = ballDrawPos(b);
  const px = sx(bx), py = sy(by - R * (1 - b.sq - b.hintSq)) ;
  const sc = clamp(R * Z / 75, 0.35, 1.3);
  const lift = h.lift * 70 * sc;
  ctx.globalAlpha = h.alpha * 0.92;
  const hd = ART.hand;
  ctx.drawImage(hd.c, px - hd.tipX * sc, py - hd.tipY * sc - lift, hd.c.width * sc, hd.c.height * sc);
  ctx.globalAlpha = 1;
  if (h.ring > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - h.ring)) + ')';
    ctx.lineWidth = 4 * sc;
    ctx.beginPath(); ctx.ellipse(px, py, (20 + h.ring * 60) * sc, (8 + h.ring * 22) * sc, 0, 0, TAU); ctx.stroke();
  }
}
