'use strict';
/* ============================================================
   art.js — 起動時に一度だけ作る画像素材（すべてコードで描画）
   ============================================================ */
const ART = {};
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// タイル状にくり返す描画（端をまたぐ要素を4方向に複製）
function wrapDraw(size, x, y, r, fn) {
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const X = x + dx * size, Y = y + dy * size;
    if (X + r < 0 || X - r > size || Y + r < 0 || Y - r > size) continue;
    fn(X, Y);
  }
}

/* ---------- 地面テクスチャ ---------- */
function makeDirtTile() {
  const S = 256, c = mkCanvas(S, S), g = c.getContext('2d'), r = mulberry32(5);
  for (let i = 0; i < 26; i++) {
    const x = r() * S, y = r() * S, rad = 20 + r() * 50, dark = r() < 0.5;
    wrapDraw(S, x, y, rad, (X, Y) => {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, rad);
      gr.addColorStop(0, dark ? 'rgba(90,65,40,0.07)' : 'rgba(255,245,225,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(X - rad, Y - rad, rad * 2, rad * 2);
    });
  }
  for (let i = 0; i < 2600; i++) {
    const x = r() * S, y = r() * S, s = 0.4 + r() * 1.3, k = r();
    g.fillStyle = k < 0.55 ? 'rgba(95,70,45,' + (0.15 + r() * 0.3) + ')' : 'rgba(255,248,230,' + (0.12 + r() * 0.3) + ')';
    g.fillRect(x, y, s, s * (0.6 + r() * 0.6));
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * S, y = r() * S, w = 1.4 + r() * 3.4, h = w * (0.55 + r() * 0.35), tone = 120 + r() * 90;
    wrapDraw(S, x, y, w + 2, (X, Y) => {
      g.fillStyle = 'rgba(60,45,30,0.35)'; g.beginPath(); g.ellipse(X + 0.7, Y + 0.8, w, h, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgb(' + (tone | 0) + ',' + ((tone * 0.93) | 0) + ',' + ((tone * 0.85) | 0) + ')';
      g.beginPath(); g.ellipse(X, Y, w, h, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,250,0.45)'; g.beginPath(); g.ellipse(X - w * 0.3, Y - h * 0.35, w * 0.4, h * 0.3, 0, 0, TAU); g.fill();
    });
  }
  return c;
}
function makeGrassTile() {
  const S = 256, c = mkCanvas(S, S), g = c.getContext('2d'), r = mulberry32(9);
  for (let i = 0; i < 22; i++) {
    const x = r() * S, y = r() * S, rad = 24 + r() * 50, dark = r() < 0.55;
    wrapDraw(S, x, y, rad, (X, Y) => {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, rad);
      gr.addColorStop(0, dark ? 'rgba(20,60,10,0.12)' : 'rgba(200,230,120,0.1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(X - rad, Y - rad, rad * 2, rad * 2);
    });
  }
  g.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = r() * S, y = r() * S, len = 4 + r() * 9, a = -Math.PI / 2 + (r() - 0.5) * 0.9, k = r();
    g.strokeStyle = k < 0.45 ? 'rgba(25,70,15,' + (0.25 + r() * 0.3) + ')' : (k < 0.85 ? 'rgba(120,175,60,' + (0.25 + r() * 0.3) + ')' : 'rgba(205,230,130,' + (0.3 + r() * 0.3) + ')');
    g.lineWidth = 0.8 + r() * 0.9;
    wrapDraw(S, x, y, len, (X, Y) => {
      g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * len * 0.5 + (r() - 0.5) * 2, Y + Math.sin(a) * len * 0.5, X + Math.cos(a) * len, Y + Math.sin(a) * len); g.stroke();
    });
  }
  // クローバーの葉
  for (let i = 0; i < 26; i++) {
    const x = r() * S, y = r() * S, s = 2.2 + r() * 1.6;
    wrapDraw(S, x, y, s * 3, (X, Y) => {
      for (let k = 0; k < 3; k++) {
        const an = k * TAU / 3 + r();
        g.fillStyle = 'rgba(40,100,30,0.75)';
        g.beginPath(); g.ellipse(X + Math.cos(an) * s, Y + Math.sin(an) * s * 0.6, s, s * 0.75, an, 0, TAU); g.fill();
        g.fillStyle = 'rgba(190,220,160,0.35)';
        g.beginPath(); g.ellipse(X + Math.cos(an) * s * 1.1, Y + Math.sin(an) * s * 0.66, s * 0.35, s * 0.2, an, 0, TAU); g.fill();
      }
    });
  }
  return c;
}

/* ---------- 雲 ---------- */
function makePuff(inner, outer, size) {
  const c = mkCanvas(size, size), g = c.getContext('2d'), h = size / 2;
  const gr = g.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, inner); gr.addColorStop(0.45, inner); gr.addColorStop(0.75, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}
function makeOvercastPuff(seed, tone) {
  const S = 420, c = mkCanvas(S, S * 0.62), g = c.getContext('2d'), r = mulberry32(seed);
  const H = S * 0.62;
  for (let i = 0; i < 30; i++) {
    const rad = S * (0.09 + r() * 0.11);
    const x = rad + 2 + r() * (S - 2 * rad - 4), y = rad + 2 + r() * (H - 2 * rad - 4);
    const top = y < H * 0.5;
    const cl = top ? tone + 18 : tone - 6;
    const gr = g.createRadialGradient(x, y - rad * 0.2, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(' + cl + ',' + (cl + 4) + ',' + (cl + 9) + ',0.75)');
    gr.addColorStop(0.6, 'rgba(' + (cl - 6) + ',' + (cl - 2) + ',' + (cl + 4) + ',0.45)');
    gr.addColorStop(1, 'rgba(' + (cl - 10) + ',' + (cl - 6) + ',' + cl + ',0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  return c;
}
function makeOvercastLayer() {
  // 曇り空を一枚の横につながる絵にまとめる（毎フレームの負担を軽く）
  const TW = 1024, TH = 400, c = mkCanvas(TW, TH), g = c.getContext('2d'), r = mulberry32(55);
  for (let i = 0; i < 80; i++) {
    const img = ART.ocPuffs[Math.floor(r() * ART.ocPuffs.length)];
    const s = 0.6 + r() * 1.0, w = img.width * s, h = img.height * s;
    const x = r() * TW, y = -30 + r() * (TH * 0.92);
    g.globalAlpha = 0.65 + r() * 0.35;
    for (const dx of [-TW, 0, TW]) g.drawImage(img, x - w / 2 + dx, y - h / 2, w, h);
  }
  g.globalAlpha = 1;
  return c;
}
function makeCumulus(seed) {
  const r = mulberry32(seed), W = 700, H = 360, c = mkCanvas(W, H), g = c.getContext('2d');
  const base = H * 0.8, cx = W / 2;
  const wid = W * (0.28 + r() * 0.12), hgt = H * (0.32 + r() * 0.26);
  const puffs = [];
  for (let i = 0; i < 130; i++) {
    const u = r() * 2 - 1;
    const x = cx + u * wid * 0.95;
    const dome = Math.sqrt(Math.max(0, 1 - u * u));
    const yTop = base - dome * hgt * (0.65 + r() * 0.5);
    const y = lerp(base - 8, yTop, Math.pow(r(), 0.45));
    const rad = (12 + r() * 34) * (0.55 + 0.6 * dome);
    puffs.push({ x, y, rad });
  }
  puffs.sort((a, b) => b.y - a.y);
  for (const p of puffs) {
    const h = clamp((base - p.y) / hgt, 0, 1), lx = (p.x - cx) / wid;
    const light = clamp(0.42 + 0.6 * h - 0.18 * lx, 0, 1);
    const col = mix([170, 184, 206], [255, 255, 255], light);
    const gr = g.createRadialGradient(p.x - p.rad * 0.3, p.y - p.rad * 0.35, 0, p.x, p.y, p.rad);
    gr.addColorStop(0, rgba(shade(col, 0.12), 0.9)); gr.addColorStop(0.5, rgba(col, 0.7)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.rad, 0, TAU); g.fill();
  }
  // 底は平らに、やわらかく消える
  g.globalCompositeOperation = 'destination-in';
  const fg = g.createLinearGradient(0, base - 26, 0, base + 16);
  fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fg; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  return c;
}

/* ---------- バランスボール（1ピクセルずつ光を計算） ---------- */
function makeBallSprites(colHex) {
  const S = 264, C = S / 2, Rp = 128;
  const alb = hex(colHex).map(v => Math.pow(v / 255, 2.2));
  const out = {};
  const nrm = (a, b, c) => { const l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; };
  const LS = nrm(-0.52, 0.62, 0.58);
  const HV = nrm(LS[0], LS[1], LS[2] + 1);
  const tm = v => Math.pow(clamp(v / (1 + v * 0.22) * 1.22, 0, 1), 1 / 2.2) * 255;
  const nr = mulberry32(3);
  for (const mode of ['oc', 'sun']) {
    const base = mkCanvas(S, S), spec = mkCanvas(S, S);
    const bc = base.getContext('2d'), sc = spec.getContext('2d');
    const bi = bc.createImageData(S, S), si = sc.createImageData(S, S);
    const B = bi.data, P = si.data;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = (i + 0.5 - C) / Rp, y = (j + 0.5 - C) / Rp, r = Math.sqrt(x * x + y * y);
      if (r > 1 + 1.2 / Rp) continue;
      const a = clamp((1 - r) * Rp + 0.6, 0, 1);
      let nx, ny, nz;
      if (r >= 1) { nx = x / r; ny = -y / r; nz = 0; } else { nx = x; ny = -y; nz = Math.sqrt(1 - r * r); }
      // 反射ベクトル（視線 V=(0,0,1)）
      const rx = 2 * nz * nx, ry = 2 * nz * ny;
      const hemi = 0.5 + 0.5 * ny;
      const micro = 1 + (nr() - 0.5) * 0.025;
      let col = [0, 0, 0], sp = 0;
      if (mode === 'sun') {
        const ndl = Math.max(0, nx * LS[0] + ny * LS[1] + nz * LS[2]);
        const wrap = Math.max(0, (nx * LS[0] + ny * LS[1] + nz * LS[2] + 0.25) / 1.25) * 0.08;
        const amb = mix([0.13, 0.15, 0.09], [0.30, 0.38, 0.55], hemi);
        let env;
        if (ry > 0.1) env = mix([0.62, 0.78, 0.95], [0.22, 0.45, 0.88], clamp((ry - 0.1) / 0.9, 0, 1));
        else if (ry > -0.02) env = mix([0.16, 0.24, 0.14], [0.62, 0.78, 0.95], smooth((ry + 0.02) / 0.12));
        else env = mix([0.20, 0.26, 0.10], [0.10, 0.12, 0.06], clamp(-ry, 0, 1));
        const F = 0.04 + 0.62 * Math.pow(1 - nz, 5);
        for (let k = 0; k < 3; k++) {
          const sunc = [1.06, 1.0, 0.9][k];
          const dif = alb[k] * (amb[k] + sunc * (ndl * 1.02 + wrap)) * micro;
          col[k] = dif * (1 - F) + env[k] * F * 0.9;
        }
        const ndh = Math.max(0, nx * HV[0] + ny * HV[1] + nz * HV[2]);
        sp = Math.pow(ndh, 260) * 2.4 + Math.pow(ndh, 34) * 0.2 + Math.pow(ndh, 8) * 0.04;
      } else {
        const amb = mix([0.16, 0.16, 0.15], [0.80, 0.82, 0.86], hemi);
        const top = Math.max(0, ny) * 0.18;
        let env;
        if (ry > 0.12) env = mix([0.86, 0.88, 0.9], [0.96, 0.97, 0.98], clamp((ry - 0.12) / 0.88, 0, 1));
        else if (ry > -0.02) env = mix([0.22, 0.25, 0.22], [0.86, 0.88, 0.9], smooth((ry + 0.02) / 0.14));
        else env = mix([0.17, 0.17, 0.15], [0.09, 0.09, 0.08], clamp(-ry, 0, 1));
        const F = 0.045 + 0.6 * Math.pow(1 - nz, 4);
        for (let k = 0; k < 3; k++) {
          const dif = alb[k] * (amb[k] + top) * micro;
          col[k] = dif * (1 - F) + env[k] * F * 0.85;
        }
        sp = Math.pow(Math.max(0, ry), 5) * 0.26 * smooth(nz * 3);
      }
      const o = (j * S + i) * 4;
      B[o] = tm(col[0]); B[o + 1] = tm(col[1]); B[o + 2] = tm(col[2]); B[o + 3] = a * 255;
      if (sp > 0.003) { P[o] = 255; P[o + 1] = 253; P[o + 2] = 246; P[o + 3] = clamp(sp, 0, 1) * a * 255; }
    }
    bc.putImageData(bi, 0, 0); sc.putImageData(si, 0, 0);
    out[mode] = { base, spec };
  }
  return out;
}

/* ---------- 木 ---------- */
function drawTrunkPoly(g, pts, wBase, wTop, colL, colR) {
  // pts: 中心線 [ [x,y], ... ] を太さを補間して塗る
  const n = pts.length, L = [], Rr = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    let dx = q[0] - o[0], dy = q[1] - o[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = lerp(wBase, wTop, i / (n - 1)) / 2;
    L.push([p[0] + dy * w, p[1] - dx * w]); Rr.push([p[0] - dy * w, p[1] + dx * w]);
  }
  g.beginPath(); g.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) g.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) g.lineTo(Rr[i][0], Rr[i][1]);
  g.closePath();
  const minx = Math.min(...L.map(p => p[0]), ...Rr.map(p => p[0])), maxx = Math.max(...L.map(p => p[0]), ...Rr.map(p => p[0]));
  const gr = g.createLinearGradient(minx, 0, maxx, 0);
  gr.addColorStop(0, colL); gr.addColorStop(1, colR);
  g.fillStyle = gr; g.fill();
}
function branchPath(x0, y0, x1, y1, bend, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const mx = (x0 + x1) / 2 + bend * (y1 - y0) * 0.15, my = (y0 + y1) / 2 - bend * (x1 - x0) * 0.15;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1;
    pts.push([x, y]);
  }
  return pts;
}
function canopyClumps(g, r, cx, cy, rx, ry, n, palette, clumpR, leafN, leafS) {
  const cl = [];
  for (let i = 0; i < n; i++) {
    const th = r() * TAU, rho = 0.08 + 0.92 * Math.sqrt(r());
    const x = cx + Math.cos(th) * rx * rho, y = cy + Math.sin(th) * ry * rho * (Math.sin(th) > 0 ? 0.8 : 1);
    const ux = (x - cx) / rx, uy = (y - cy) / ry;
    const lit = (-0.6 * ux - 0.8 * uy) * 0.5 + 0.5;
    const tone = clamp(lit * 0.75 + rho * 0.35 - 0.12 + (r() - 0.5) * 0.15, 0, 1);
    cl.push({ x, y, rad: clumpR[0] + r() * (clumpR[1] - clumpR[0]), tone });
  }
  cl.sort((a, b) => a.tone - b.tone);
  // 葉の重なりのかたまり（影になる部分）
  for (const c of cl) {
    g.fillStyle = rgba(palette(c.tone * 0.5));
    g.beginPath(); g.arc(c.x, c.y + c.rad * 0.08, c.rad * 0.78, 0, TAU); g.fill();
  }
  // 一枚ずつの葉
  for (const c of cl) {
    for (let j = 0; j < leafN; j++) {
      const a = r() * TAU, d = Math.pow(r(), 0.55) * c.rad;
      const lx = c.x + Math.cos(a) * d, ly = c.y + Math.sin(a) * d * 0.9;
      const up = (-(lx - c.x) * 0.6 - (ly - c.y) * 0.8) / c.rad;
      const tone = clamp(c.tone * 0.85 + up * 0.32 + (r() - 0.5) * 0.2 + 0.05, 0, 1);
      g.fillStyle = rgba(palette(tone));
      const sz = leafS * (0.7 + r() * 0.6);
      g.beginPath(); g.ellipse(lx, ly, sz, sz * 0.5, r() * TAU, 0, TAU); g.fill();
    }
  }
}
function treePalette(t) {
  const stops = [[30, 52, 24], [52, 92, 36], [88, 140, 52], [150, 192, 86], [200, 226, 130]];
  const f = clamp(t, 0, 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(f));
  return mix(stops[i], stops[i + 1], f - i);
}
function makeHillTree() {
  const ppu = 1.35, Wu = 900, Hu = 980;
  const trunk = mkCanvas(Wu * ppu, Hu * ppu), canopy = mkCanvas(Wu * ppu, Hu * ppu);
  const ax = Wu / 2, ay = Hu - 20;
  const r = mulberry32(42);
  let g = trunk.getContext('2d');
  g.setTransform(ppu, 0, 0, ppu, ax * ppu, ay * ppu);
  const barkL = '#8f8273', barkR = '#463c33';
  // 根元のふくらみ
  g.fillStyle = '#5d5146';
  g.beginPath(); g.moveTo(-62, 4); g.quadraticCurveTo(-30, -6, -26, -60); g.lineTo(26, -60); g.quadraticCurveTo(30, -6, 66, 4); g.closePath();
  const rg = g.createLinearGradient(-62, 0, 66, 0); rg.addColorStop(0, barkL); rg.addColorStop(1, barkR); g.fillStyle = rg; g.fill();
  drawTrunkPoly(g, branchPath(0, 0, 4, -330, 0.15, 10), 64, 46, barkL, barkR);
  const mains = [[-300, -640, 0.5, 30], [-120, -760, 0.25, 28], [70, -780, -0.2, 26], [250, -680, -0.45, 28], [-20, -700, 0.05, 22]];
  for (const m of mains) {
    const pts = branchPath(2, -300, m[0], m[1], m[2], 10);
    drawTrunkPoly(g, pts, m[3], 9, barkL, barkR);
    for (let k = 0; k < 3; k++) {
      const p = pts[4 + k * 2];
      const ex = p[0] + (r() - 0.5) * 260, ey = p[1] - 60 - r() * 140;
      drawTrunkPoly(g, branchPath(p[0], p[1], ex, ey, (r() - 0.5), 6), 10, 3, barkL, barkR);
    }
  }
  // 樹皮の模様
  g.globalAlpha = 0.35;
  for (let i = 0; i < 160; i++) {
    const y = -r() * 320, x = (r() - 0.5) * 44;
    g.strokeStyle = r() < 0.5 ? '#2f2822' : '#b2a593'; g.lineWidth = 0.8 + r() * 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 8 - r() * 22); g.stroke();
  }
  g.globalAlpha = 1;
  g = canopy.getContext('2d');
  g.setTransform(ppu, 0, 0, ppu, ax * ppu, ay * ppu);
  canopyClumps(g, r, 0, -650, 390, 250, 320, treePalette, [34, 70], 70, 7.5);
  return { trunk, canopy, ppu, ax, ay, Wu, Hu };
}

/* ---------- 横長の背景（遠景・中景） ---------- */
function makeStrip(x0, x1, yTop, yBot, ppu, drawFn) {
  const tiles = [], tileW = 2048, total = Math.ceil((x1 - x0) * ppu), hPx = Math.ceil((yBot - yTop) * ppu);
  for (let px = 0; px < total; px += tileW) {
    const w = Math.min(tileW, total - px);
    const c = mkCanvas(w, hPx), g = c.getContext('2d');
    g.setTransform(ppu, 0, 0, ppu, -(x0 * ppu + px), -yTop * ppu);
    drawFn(g);
    tiles.push({ c, wx0: x0 + px / ppu, wx1: x0 + (px + w) / ppu });
  }
  return { tiles, x0, x1, yTop, yBot };
}
const HAZE = [205, 214, 224];
function hz(c, k) { return mix(c, HAZE, k); }

function simpleTree(g, r, x, by, h, w, haze, kind) {
  const trunkH = h * (kind === 1 ? 0.45 : 0.38);
  const tc = rgba(hz([92, 80, 68], haze)), tc2 = rgba(hz([60, 52, 44], haze));
  drawTrunkPoly(g, branchPath(x, by, x + (r() - 0.5) * 10, by - trunkH, 0.1, 6), w * 0.09, w * 0.05, tc, tc2);
  for (let k = 0; k < 3; k++) drawTrunkPoly(g, branchPath(x, by - trunkH * 0.8, x + (k - 1) * w * 0.28, by - trunkH - h * 0.25, (k - 1) * 0.3, 5), w * 0.04, w * 0.012, tc, tc2);
  const pal = t => hz(treePalette(t * 0.85 + 0.05), haze);
  const cy = by - trunkH - (h - trunkH) * 0.45;
  canopyClumps(g, r, x, cy, w * 0.5, (h - trunkH) * 0.55, 46, pal, [w * 0.09, w * 0.17], 34, Math.max(3, w * 0.022));
}

function hedge(g, r, x0, x1, base, h, haze) {
  const c = hz([58, 98, 44], haze);
  g.beginPath(); g.moveTo(x0, base + 2);
  for (let x = x0; x <= x1; x += 6) {
    const bump = Math.abs(Math.sin(x * 0.045 + Math.sin(x * 0.011) * 2)) * 0.35 + 0.65;
    g.lineTo(x, base - h * bump - Math.sin(x * 0.13) * 1.5);
  }
  g.lineTo(x1, base + 2); g.closePath();
  const gr = g.createLinearGradient(0, base - h, 0, base);
  gr.addColorStop(0, rgba(shade(c, 0.15))); gr.addColorStop(1, rgba(shade(c, -0.35)));
  g.fillStyle = gr; g.fill();
  const pal = t => hz(treePalette(t * 0.8 + 0.08), haze);
  for (let i = 0; i < (x1 - x0) * 0.9; i++) {
    const x = x0 + r() * (x1 - x0);
    const bump = Math.abs(Math.sin(x * 0.045 + Math.sin(x * 0.011) * 2)) * 0.35 + 0.65;
    const top = base - h * bump, y = top + Math.pow(r(), 1.5) * h * 0.95;
    const tone = clamp(0.75 - (y - top) / h * 0.7 + (r() - 0.5) * 0.25, 0, 1);
    g.fillStyle = rgba(pal(tone));
    g.beginPath(); g.ellipse(x, y, 2.6, 1.4, r() * TAU, 0, TAU); g.fill();
  }
}
function makeFarCity() {
  const p = 0.06, base = (1 - p) * YH;
  return makeStrip(-1900, 2100, base - 420, base + 4, 0.9, g => {
    const r = mulberry32(101);
    // 遠い山なみ
    const mg = g.createLinearGradient(0, base - 150, 0, base);
    mg.addColorStop(0, rgba(hz([140, 162, 190], 0.5))); mg.addColorStop(1, rgba(hz([170, 186, 204], 0.7)));
    g.fillStyle = mg;
    g.beginPath(); g.moveTo(-1900, base);
    for (let x = -1900; x <= 2100; x += 12) g.lineTo(x, base - 70 - 45 * Math.sin(x * 0.0023 + 1) - 22 * Math.sin(x * 0.0071) - 8 * Math.sin(x * 0.023));
    g.lineTo(2100, base); g.closePath(); g.fill();
    // 建物
    let x = -1900;
    while (x < 2100) {
      const w = 70 + r() * 170, h = 60 + r() * (r() < 0.25 ? 260 : 140);
      const tone = r() < 0.5 ? [214, 218, 222] : [222, 214, 200];
      const c = hz(tone, 0.4);
      g.fillStyle = rgba(c); g.fillRect(x, base - h, w, h);
      g.fillStyle = rgba(shade(c, -0.08)); g.fillRect(x + w * 0.82, base - h, w * 0.18, h);
      // ベランダの横線
      g.fillStyle = rgba(shade(c, -0.12), 0.7);
      for (let yy = base - h + 10; yy < base - 6; yy += 13) g.fillRect(x + 3, yy, w * 0.78, 2.2);
      g.fillStyle = rgba(shade(c, 0.12), 0.6);
      for (let yy = base - h + 8; yy < base - 6; yy += 13) g.fillRect(x + 3, yy, w * 0.78, 1.1);
      x += w + r() * 40;
    }
  });
}
function makeFarTrees() {
  const p = 0.12, base = (1 - p) * YH;
  return makeStrip(-1900, 2300, base - 220, base + 6, 0.9, g => {
    const r = mulberry32(202);
    for (let pass = 0; pass < 2; pass++) {
      for (let x = -1900; x < 2300; x += 22 + r() * 20) {
        const rad = 22 + r() * 30, y = base - (pass ? 18 : 36) - r() * 40;
        const c = hz(pass ? [70, 100, 62] : [96, 122, 100], pass ? 0.42 : 0.55);
        const gr = g.createRadialGradient(x - rad * 0.3, y - rad * 0.4, rad * 0.1, x, y, rad);
        gr.addColorStop(0, rgba(shade(c, 0.12))); gr.addColorStop(1, rgba(shade(c, -0.08)));
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
        for (let k = 0; k < 16; k++) {
          const a = r() * TAU, d = Math.sqrt(r()) * rad * 0.95, lx = x + Math.cos(a) * d, ly = y + Math.sin(a) * d;
          const up = (-(lx - x) * 0.5 - (ly - y) * 0.85) / rad;
          g.fillStyle = rgba(shade(c, up * 0.16 + (r() - 0.5) * 0.08), 0.8);
          g.beginPath(); g.ellipse(lx, ly, 3.2, 2, r() * TAU, 0, TAU); g.fill();
        }
      }
      g.fillStyle = rgba(hz(pass ? [70, 100, 62] : [96, 122, 100], pass ? 0.42 : 0.55));
      g.fillRect(-1900, base - (pass ? 20 : 36), 4200, 50);
    }
  });
}
function makeParkTrees() {
  const p = 0.35, base = (1 - p) * YH;
  return makeStrip(-1500, 2700, base - 520, base + 8, 0.8, g => {
    const r = mulberry32(303);
    let x = -1500;
    while (x < 2700) {
      simpleTree(g, r, x, base - 14, 170 + r() * 110, 150 + r() * 90, 0.34, 1);
      x += 150 + r() * 260;
    }
    // ツツジの植え込み（ひとつながり）
    hedge(g, r, -1500, 2700, base, 24, 0.28);
  });
}
// 遊具（ブランコ・すべり台・ジャングルジム）
const PLAY = { p: 0.62, base: (1 - 0.62) * YH, swingX: 260, swingW: 300, swingH: 215 };
function makePlayground() {
  const p = PLAY.p, base = PLAY.base;
  return makeStrip(-1500, 3500, base - 380, base + 6, 1.0, g => {
    const r = mulberry32(404);
    // 奥の木
    for (const tx of [-1300, -820, 1180, 1700, 2250, 2800, 3300]) simpleTree(g, r, tx, base, 260 + r() * 70, 210 + r() * 60, 0.18, 0);
    // 低い柵
    g.strokeStyle = rgba(hz([120, 104, 84], 0.15)); g.lineWidth = 4;
    for (let x = -1500; x < 3500; x += 46) { g.beginPath(); g.moveTo(x, base); g.lineTo(x, base - 34); g.stroke(); }
    g.lineWidth = 3; g.beginPath(); g.moveTo(-1500, base - 28); g.lineTo(3500, base - 28); g.stroke();
    // ブランコの枠
    const sx = PLAY.swingX, sw = PLAY.swingW, sh = PLAY.swingH;
    const pipe = (x0, y0, x1, y1, w, c1, c2) => {
      g.lineCap = 'round';
      g.strokeStyle = c2; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = c1; g.lineWidth = w * 0.45; g.beginPath(); g.moveTo(x0 - w * 0.15, y0); g.lineTo(x1 - w * 0.15, y1); g.stroke();
    };
    const blue1 = rgba(hz([110, 170, 220], 0.12)), blue2 = rgba(hz([40, 95, 160], 0.12));
    pipe(sx - sw / 2 - 40, base, sx - sw / 2, base - sh, 9, blue1, blue2);
    pipe(sx - sw / 2 + 40, base, sx - sw / 2, base - sh, 9, blue1, blue2);
    pipe(sx + sw / 2 - 40, base, sx + sw / 2, base - sh, 9, blue1, blue2);
    pipe(sx + sw / 2 + 40, base, sx + sw / 2, base - sh, 9, blue1, blue2);
    pipe(sx - sw / 2 - 6, base - sh, sx + sw / 2 + 6, base - sh, 10, blue1, blue2);
    // すべり台
    const dx = 760;
    const red1 = rgba(hz([235, 110, 90], 0.12)), red2 = rgba(hz([170, 55, 45], 0.12));
    pipe(dx, base, dx, base - 140, 7, red1, red2); pipe(dx + 50, base, dx + 50, base - 140, 7, red1, red2);
    for (let k = 1; k < 6; k++) pipe(dx, base - k * 24, dx + 50, base - k * 24, 4, red1, red2);
    g.fillStyle = rgba(hz([200, 205, 210], 0.1)); g.fillRect(dx - 4, base - 146, 60, 8);
    pipe(dx + 52, base - 150, dx + 52, base - 185, 5, red1, red2);
    // 滑る面（ステンレス）
    g.beginPath(); g.moveTo(dx + 54, base - 146); g.quadraticCurveTo(dx + 140, base - 120, dx + 210, base - 18); g.lineTo(dx + 250, base - 12);
    g.lineTo(dx + 250, base - 4); g.lineTo(dx + 204, base - 8); g.quadraticCurveTo(dx + 134, base - 108, dx + 54, base - 134); g.closePath();
    const sg = g.createLinearGradient(dx, base - 150, dx + 250, base);
    sg.addColorStop(0, rgba(hz([235, 238, 242], 0.1))); sg.addColorStop(0.5, rgba(hz([170, 178, 188], 0.1))); sg.addColorStop(1, rgba(hz([225, 230, 236], 0.1)));
    g.fillStyle = sg; g.fill();
    pipe(dx + 210, base - 14, dx + 210, base, 4, red1, red2);
    // ジャングルジム
    const jx = -420, js = 44;
    const y1c = rgba(hz([250, 205, 70], 0.12)), y2c = rgba(hz([190, 140, 30], 0.12));
    for (let i = 0; i <= 4; i++) pipe(jx + i * js, base, jx + i * js, base - 4 * js, 5, y1c, y2c);
    for (let k = 1; k <= 4; k++) pipe(jx, base - k * js, jx + 4 * js, base - k * js, 5, y1c, y2c);
    // 植え込み
    hedge(g, r, -1500, -620, base, 30, 0.15); hedge(g, r, -150, 80, base, 30, 0.15);
    hedge(g, r, 450, 700, base, 30, 0.15); hedge(g, r, 1040, 3500, base, 30, 0.15);
  });
}
// 手前のベンチ・街灯・水飲み場
const NEAR = { p: 0.85, base: (1 - 0.85) * YH };
function makeNearProps() {
  const base = NEAR.base;
  return makeStrip(-1500, 4200, base - 560, base + 8, 1.1, g => {
    const r = mulberry32(505);
    const bench = (x) => {
      // コンクリートの脚
      g.fillStyle = '#9a9690';
      g.fillRect(x + 18, base - 52, 16, 52); g.fillRect(x + 200, base - 52, 16, 52);
      g.fillStyle = '#7e7a74'; g.fillRect(x + 30, base - 52, 4, 52); g.fillRect(x + 212, base - 52, 4, 52);
      // 木の座面と背もたれ
      for (let k = 0; k < 3; k++) {
        const y = base - 58 - k * 0;
        g.fillStyle = '#9a6a42'; g.fillRect(x, y - k * 2, 236, 7);
      }
      g.fillStyle = '#b98454'; g.fillRect(x, base - 62, 236, 5);
      g.fillStyle = '#7a5232'; g.fillRect(x, base - 55, 236, 3);
      for (let k = 0; k < 3; k++) {
        const y = base - 80 - k * 13;
        g.fillStyle = '#a7744a'; g.fillRect(x + 2, y, 232, 9);
        g.fillStyle = '#c99566'; g.fillRect(x + 2, y, 232, 2.5);
      }
      g.fillStyle = '#5d5953'; g.fillRect(x + 22, base - 112, 7, 54); g.fillRect(x + 207, base - 112, 7, 54);
    };
    const lamp = (x) => {
      const h = 430;
      const lg = g.createLinearGradient(x - 6, 0, x + 6, 0); lg.addColorStop(0, '#4f6b5c'); lg.addColorStop(0.4, '#7c9a88'); lg.addColorStop(1, '#2c3d34');
      g.fillStyle = lg; g.fillRect(x - 6, base - h, 12, h);
      g.fillStyle = '#2f4238'; g.fillRect(x - 11, base - 18, 22, 18);
      g.fillStyle = '#34483d'; g.beginPath(); g.moveTo(x - 26, base - h); g.lineTo(x + 26, base - h); g.lineTo(x + 14, base - h - 16); g.lineTo(x - 14, base - h - 16); g.closePath(); g.fill();
      const gg = g.createLinearGradient(x - 18, 0, x + 18, 0); gg.addColorStop(0, '#f4f1e6'); gg.addColorStop(1, '#cfcabb');
      g.fillStyle = gg; g.fillRect(x - 18, base - h + 1, 36, 36);
      g.fillStyle = '#34483d'; g.fillRect(x - 22, base - h + 36, 44, 7);
    };
    const fountain = (x) => {
      g.fillStyle = '#b5b0a8'; g.fillRect(x - 16, base - 92, 32, 92);
      g.fillStyle = '#d0cbc2'; g.fillRect(x - 16, base - 92, 9, 92);
      g.fillStyle = '#a19c94'; g.beginPath(); g.ellipse(x, base - 94, 34, 9, 0, 0, TAU); g.fill();
      g.fillStyle = '#7f7a72'; g.beginPath(); g.ellipse(x, base - 95, 26, 5.5, 0, 0, TAU); g.fill();
      g.fillStyle = '#c8cdd2'; g.fillRect(x - 3, base - 112, 6, 14); g.fillRect(x - 3, base - 112, 14, 4);
    };
    bench(-560); bench(2860);
    lamp(-300); lamp(1500); lamp(3500);
    fountain(140);
    // 足元の草むら
    for (let x = -1500; x < 4200; x += 60 + r() * 120) {
      g.strokeStyle = 'rgba(80,120,50,0.6)'; g.lineWidth = 1.5;
      for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(x + k * 3, base + 2); g.lineTo(x + k * 3 + (r() - 0.5) * 8, base - 8 - r() * 10); g.stroke(); }
    }
  });
}

/* ---------- 小物 ---------- */
function makeDandelion() {
  const S = 64, c = mkCanvas(S, S), g = c.getContext('2d'), h = S / 2, r = mulberry32(7);
  for (let ring = 0; ring < 3; ring++) {
    const n = 26 - ring * 6, len = h * (0.92 - ring * 0.25);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + ring * 0.2 + r() * 0.1;
      g.fillStyle = ring === 2 ? '#e8a400' : (ring ? '#f7c41a' : '#fbd636');
      g.beginPath(); g.ellipse(h + Math.cos(a) * len * 0.55, h + Math.sin(a) * len * 0.55 * 0.8, len * 0.45, 2.2, a, 0, TAU); g.fill();
    }
  }
  g.fillStyle = 'rgba(255,255,220,0.5)'; g.beginPath(); g.ellipse(h - 6, h - 6, 8, 5, -0.6, 0, TAU); g.fill();
  return c;
}
function makeSeedHead() {
  const S = 64, c = mkCanvas(S, S), g = c.getContext('2d'), h = S / 2, r = mulberry32(8);
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.7;
  for (let i = 0; i < 90; i++) {
    const a = r() * TAU, l = h * (0.75 + r() * 0.2);
    g.beginPath(); g.moveTo(h, h); g.lineTo(h + Math.cos(a) * l, h + Math.sin(a) * l); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(h + Math.cos(a) * l, h + Math.sin(a) * l, 1.6, 0, TAU); g.fill();
  }
  const gr = g.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.fillStyle = '#9c9277'; g.beginPath(); g.arc(h, h, 3.5, 0, TAU); g.fill();
  return c;
}
function makeClover() {
  const S = 40, c = mkCanvas(S, S), g = c.getContext('2d'), h = S / 2, r = mulberry32(9);
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = r() * h * 0.6;
    const x = h + Math.cos(a) * d, y = h + Math.sin(a) * d * 0.9;
    g.fillStyle = y > h + 4 ? '#e6dccb' : (r() < 0.3 ? '#fbe9ee' : '#ffffff');
    g.beginPath(); g.ellipse(x, y, 3.2, 1.6, a, 0, TAU); g.fill();
  }
  return c;
}
function makeLeaf() {
  const c = mkCanvas(24, 14), g = c.getContext('2d');
  g.fillStyle = '#5d8f35'; g.beginPath(); g.ellipse(12, 7, 10, 5, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(30,60,20,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(2, 7); g.lineTo(22, 7); g.stroke();
  return c;
}
function makeHand() {
  // 子どもの手（人差し指で押す）
  const W = 220, H = 300, c = mkCanvas(W, H), g = c.getContext('2d');
  g.translate(W / 2, 20);
  const skin = g.createLinearGradient(-60, 0, 70, 0);
  skin.addColorStop(0, '#ffe2cc'); skin.addColorStop(0.55, '#f6c6a6'); skin.addColorStop(1, '#dca184');
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath(); g.ellipse(8, 160, 70, 90, 0, 0, TAU); g.fill();
  g.fillStyle = skin; g.strokeStyle = 'rgba(160,100,80,0.55)'; g.lineWidth = 3;
  // 手のひら・こぶし
  g.beginPath(); g.moveTo(-58, 20); g.bezierCurveTo(-70, 90, -60, 150, -26, 170); g.lineTo(34, 170); g.bezierCurveTo(70, 150, 72, 80, 60, 20); g.closePath(); g.fill(); g.stroke();
  // 曲げた指
  for (let k = 0; k < 3; k++) {
    g.beginPath(); g.ellipse(-4 + k * 22, 170, 13, 18, 0, 0, TAU); g.fill(); g.stroke();
  }
  // 親指
  g.beginPath(); g.ellipse(-52, 130, 14, 30, 0.5, 0, TAU); g.fill(); g.stroke();
  // 人差し指
  g.beginPath(); g.moveTo(-40, 150); g.lineTo(-40, 248); g.quadraticCurveTo(-40, 272, -24, 272); g.quadraticCurveTo(-8, 272, -8, 248); g.lineTo(-8, 150); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,240,235,0.85)'; g.beginPath(); g.ellipse(-24, 256, 9, 11, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(170,110,90,0.4)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-36, 205); g.quadraticCurveTo(-24, 209, -12, 205); g.stroke();
  // 袖口
  g.fillStyle = '#f3a9c0'; g.beginPath(); g.moveTo(-64, -20); g.lineTo(66, -20); g.lineTo(62, 26); g.lineTo(-60, 26); g.closePath(); g.fill();
  g.fillStyle = '#f7c3d3'; g.fillRect(-60, 14, 122, 10);
  return { c, tipX: W / 2 - 24, tipY: 20 + 272 };
}

function buildArt() {
  ART.dirt = makeDirtTile();
  ART.grass = makeGrassTile();
  ART.ocPuffs = [makeOvercastPuff(1, 182), makeOvercastPuff(2, 196), makeOvercastPuff(3, 170), makeOvercastPuff(4, 204)];
  ART.ocLayer = makeOvercastLayer();
  ART.cumulus = [1, 2, 3, 4, 5, 6].map(s => makeCumulus(s * 17));
  ART.balls = BALL_COLORS.map(c => makeBallSprites(c));
  ART.tree = makeHillTree();
  ART.farCity = makeFarCity();
  ART.farTrees = makeFarTrees();
  ART.parkTrees = makeParkTrees();
  ART.playground = makePlayground();
  ART.nearProps = makeNearProps();
  ART.dandelion = makeDandelion();
  ART.seedHead = makeSeedHead();
  ART.clover = makeClover();
  ART.leaf = makeLeaf();
  ART.hand = makeHand();
}
const BALL_COLORS = ['#e9608f', '#3fa2df', '#f2c12e', '#3fb78a', '#8c6ad0'];
