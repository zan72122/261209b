'use strict';
// ---- 遠景：空・太陽・雲・山・まちなみ・電柱 ----
const BG = { clouds: [], sunCloud: null, ridges: [], rows: [], carpet: null, poles: [] };

function makeCloud(seed, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), r = mulberry32(seed);
  const base = h * 0.8, puffs = [];
  const n = 16 + (r() * 10 | 0);
  for (let i = 0; i < n; i++) {
    const u = 0.12 + 0.76 * r(), mid = 1 - Math.abs(u - 0.5) * 2;
    const pr = h * (0.1 + 0.16 * r()) * (0.55 + 0.7 * mid);
    const py = base - pr * 0.35 - (h * 0.42) * mid * r();
    puffs.push([u * w, py, pr]);
  }
  puffs.sort((a, b) => a[1] - b[1]);
  for (const p of puffs) {
    const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], p[2]);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.62, 'rgba(255,255,255,0.96)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], p[2], 0, TAU); c.fill();
  }
  // 下側の影と、左上からの光
  c.globalCompositeOperation = 'source-atop';
  const sh = c.createLinearGradient(0, h * 0.25, 0, base);
  sh.addColorStop(0, 'rgba(180,194,216,0)'); sh.addColorStop(0.6, 'rgba(178,192,216,0.35)'); sh.addColorStop(1, 'rgba(160,176,204,0.7)');
  c.fillStyle = sh; c.fillRect(0, 0, w, h);
  const sh2 = c.createLinearGradient(0, 0, w, 0);
  sh2.addColorStop(0, 'rgba(255,252,240,0.25)'); sh2.addColorStop(1, 'rgba(170,186,212,0.25)');
  c.fillStyle = sh2; c.fillRect(0, 0, w, h);
  // 底を平らに
  c.globalCompositeOperation = 'destination-out';
  const g2 = c.createLinearGradient(0, base - h * 0.04, 0, base + h * 0.08);
  g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)');
  c.fillStyle = g2; c.fillRect(0, base - h * 0.04, w, h);
  return cv;
}

function ridge(seed, base, amp, n) {
  const r = mulberry32(seed), p = [r() * 10, r() * 10, r() * 10, r() * 10], out = [];
  for (let i = 0; i <= n; i++) {
    const a = -3 + 6 * i / n;
    let v = 0.5 * Math.sin(a * 1.7 + p[0]) + 0.28 * Math.sin(a * 4.3 + p[1]) + 0.14 * Math.sin(a * 9.1 + p[2]) + 0.07 * Math.sin(a * 23 + p[3]);
    out.push(base + amp * v);
  }
  return out;
}

function makeCarpet() {
  // 遠くの家並みを上から見た模様（細い帯を8本）
  const w = 1024, sh = 24, cv = document.createElement('canvas'); cv.width = w; cv.height = sh * 8;
  const c = cv.getContext('2d'), r = mulberry32(77);
  const roofs = [[80, 84, 92], [70, 80, 104], [128, 88, 70], [96, 96, 98], [150, 72, 60], [188, 184, 176], [110, 112, 116]];
  for (let s = 0; s < 8; s++) {
    const y0 = s * sh;
    c.fillStyle = 'rgb(128,134,124)'; c.fillRect(0, y0, w, sh);
    for (let x = 0; x < w;) {
      const bw = 6 + r() * 12;
      if (r() < 0.16) { c.fillStyle = 'rgb(' + (70 + r() * 30 | 0) + ',' + (110 + r() * 30 | 0) + ',72)'; c.beginPath(); c.arc(x + bw / 2, y0 + sh * 0.5, bw * 0.55, 0, TAU); c.fill(); }
      else {
        const rc = roofs[r() * roofs.length | 0], bh = sh * (0.45 + r() * 0.45);
        c.fillStyle = col(rc); c.fillRect(x, y0 + sh - bh - 2, bw - 1.5, bh);
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, y0 + sh - bh - 2, bw - 1.5, bh * 0.4);
        c.fillStyle = 'rgba(232,228,218,0.9)'; c.fillRect(x, y0 + sh - 2 - bh * 0.25, bw - 1.5, bh * 0.25);
      }
      x += bw + r() * 3;
    }
  }
  return cv;
}

function bgInit() {
  const r = mulberry32(99);
  for (let i = 0; i < 7; i++) {
    BG.clouds.push({ az: -1.6 + i * 0.5 + r() * 0.2, el: 0.2 + r() * 0.42, w: 0.28 + r() * 0.3, spr: makeCloud(10 + i, 420, 190), sp: 0.6 + r() * 0.6 });
  }
  BG.sunCloud = { spr: makeCloud(55, 560, 250), off: 0 };
  BG.ridges = [
    { d: 6000, c: [160, 184, 208], v: ridge(3, 0.052, 0.03, 300) },
    { d: 2800, c: [132, 160, 176], v: ridge(5, 0.032, 0.016, 300) },
    { d: 1200, c: [116, 148, 134], v: ridge(8, 0.017, 0.009, 300) },
  ];
  BG.carpet = makeCarpet();
  const walls = [[238, 233, 222], [226, 214, 194], [212, 208, 202], [244, 243, 238], [204, 188, 164], [186, 176, 168], [222, 200, 176]];
  const roofs = [[72, 76, 86], [62, 72, 98], [122, 84, 62], [92, 92, 94], [54, 58, 64], [140, 66, 54], [104, 100, 92]];
  const zs = [12, 23, 35, 48, 63, 80, 99, 121, 146];
  for (const z of zs) {
    const row = { z, h: [] }, span = 1.75 * (z + 24);
    for (let x = -span; x < span;) {
      const apt = r() < (z > 40 ? 0.12 : 0.05);
      const w = apt ? 14 + r() * 10 : 7.5 + r() * 3;
      const two = r() < 0.8;
      row.h.push({
        x: x + w / 2, w, apt,
        hw: apt ? 9 + r() * 6 : (two ? 5.4 + r() * 0.9 : 3.2 + r() * 0.4),
        hr: apt ? 0.3 : 1.3 + r() * 0.9, dep: apt ? 10 : 8,
        hip: r() < 0.55, wc: walls[r() * walls.length | 0], rc: roofs[r() * roofs.length | 0],
        win: 2 + (r() * 2 | 0), tree: r() < 0.3 ? 2 + r() * 3 : 0,
      });
      x += w + 2.2 + r() * 3.5;
    }
    row.h.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
    BG.rows.push(row);
  }
  BG.rows.reverse();
  BG.poles = [-34.5, -9.5, 17.5, 44.5];
}

function drawSky(ctx) {
  const c = G.cam, W = G.W, H = G.H, hy = c.cy;
  const g = ctx.createLinearGradient(0, hy - 1.25 * c.F, 0, hy);
  g.addColorStop(0, 'rgb(58,128,214)'); g.addColorStop(0.55, 'rgb(118,178,236)'); g.addColorStop(1, 'rgb(208,229,243)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 太陽
  const sx = c.cx - 0.37 * W, sy = hy - 0.66 * c.F, so = G.sunOut;
  const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, c.F * (0.35 + 0.25 * so));
  gr.addColorStop(0, 'rgba(255,250,225,' + (0.55 + 0.4 * so) + ')'); gr.addColorStop(0.25, 'rgba(255,244,210,' + (0.25 + 0.2 * so) + ')'); gr.addColorStop(1, 'rgba(255,244,210,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, c.F * 0.6, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,253,240,0.97)'; ctx.beginPath(); ctx.arc(sx, sy, c.F * 0.028, 0, TAU); ctx.fill();
  // 雲（ゆっくり流れる）
  const lim = W / c.F / 2 + 0.5;
  for (const cl of BG.clouds) {
    cl.az += G.dtReal * 0.004 * cl.sp * (1 + G.wind);
    if (cl.az > lim) cl.az = -lim;
    const w = cl.w * c.F, h = w * cl.spr.height / cl.spr.width;
    ctx.drawImage(cl.spr, c.cx + cl.az * c.F - w / 2, hy - cl.el * c.F - h, w, h);
  }
  // 太陽にかかる雲（風船をとると流れていく）
  const sc = BG.sunCloud, sw = 0.62 * c.F, shh = sw * sc.spr.height / sc.spr.width;
  ctx.globalAlpha = 1 - 0.5 * so;
  ctx.drawImage(sc.spr, sx - sw * 0.42 - sc.off * c.F, sy - shh * 0.55, sw, shh);
  ctx.globalAlpha = 1;
}

function drawMountains(ctx) {
  const c = G.cam, hy = c.cy, F = c.F, W = G.W;
  for (const L of BG.ridges) {
    const v = L.v, n = v.length - 1, drop = c.h / L.d;
    const g = ctx.createLinearGradient(0, hy - 0.08 * F, 0, hy);
    g.addColorStop(0, col(mixc(L.c, [255, 255, 255], 0.08))); g.addColorStop(1, col(mixc(L.c, G.haze, 0.45)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, hy + 0.05 * F);
    const a0 = (0 - c.cx) / F, a1 = (W - c.cx) / F;
    const i0 = Math.max(0, Math.floor((a0 + 3) / 6 * n)), i1 = Math.min(n, Math.ceil((a1 + 3) / 6 * n));
    for (let i = i0; i <= i1; i++) { const a = -3 + 6 * i / n; ctx.lineTo(c.cx + a * F, hy - (v[i] - drop) * F); }
    ctx.lineTo(W, hy + 0.05 * F); ctx.closePath(); ctx.fill();
  }
}

function drawTown(ctx) {
  const c = G.cam, W = G.W, H = G.H, hy = c.cy;
  // まちの地面
  const g = ctx.createLinearGradient(0, hy, 0, H);
  g.addColorStop(0, col(mixc([150, 162, 150], G.haze, 0.6))); g.addColorStop(0.3, 'rgb(128,140,124)'); g.addColorStop(1, 'rgb(118,132,112)');
  ctx.fillStyle = g; ctx.fillRect(0, hy - 1, W, H);
  // 遠くの家並み（帯）
  if (c.h > 3.2) {
    const cp = BG.carpet, tileM = 420;
    let z1 = 150;
    for (let s = 0; s < 14; s++) {
      const z2 = z1 * 1.32;
      const y1 = proj(0, 3, z1)[1], y2 = proj(0, 3, z2)[1];
      const top = Math.min(y1, y2), hh = Math.abs(y1 - y2);
      if (hh > 0.4) {
        const k = c.F / ((z1 + z2) / 2 + c.D), tw = tileM * k;
        let x = c.cx - (c.x * k) % tw - tw * Math.ceil(c.cx / tw);
        for (; x < W; x += tw) ctx.drawImage(cp, 0, (s % 8) * 24, cp.width, 24, x, top, tw + 1, hh + 0.6);
        ctx.fillStyle = col(G.haze, 1 - Math.exp(-((z1 + z2) / 2) / 420)); ctx.fillRect(0, top, W, hh + 0.6);
      }
      z1 = z2;
    }
  }
  // 近くの家
  for (const row of BG.rows) drawRow(ctx, row);
  // 電柱と電線
  drawPoles(ctx);
}

function drawRow(ctx, row) {
  const c = G.cam, z = row.z, W = G.W;
  const k = c.F / (z + c.D);
  const hz = 1 - Math.exp(-z / 420);
  for (const h of row.h) {
    const sx = c.cx + (h.x - c.x) * k, hw = h.w * k / 2;
    if (sx + hw + 40 < 0 || sx - hw - 40 > W) continue;
    const wc = mixc(h.wc, G.haze, hz), rc = mixc(h.rc, G.haze, hz);
    const xl = h.x - h.w / 2, xr = h.x + h.w / 2, zb = z + h.dep;
    // 側面の壁
    if (xl > c.x + 0.5) quad(ctx, proj(xl, 0, z), proj(xl, h.hw, z), proj(xl, h.hw, zb), proj(xl, 0, zb), col(mulc(wc, 0.78)));
    if (xr < c.x - 0.5) quad(ctx, proj(xr, 0, z), proj(xr, h.hw, z), proj(xr, h.hw, zb), proj(xr, 0, zb), col(mulc(wc, 0.78)));
    // 正面の壁
    const p0 = proj(xl, 0, z), p1 = proj(xr, h.hw, z);
    ctx.fillStyle = col(wc); ctx.fillRect(p0[0], p1[1], p1[0] - p0[0], p0[1] - p1[1]);
    // 窓
    const pw = p1[0] - p0[0];
    if (pw > 14) {
      ctx.fillStyle = col(mixc([84, 104, 126], G.haze, hz));
      const floors = h.apt ? Math.floor(h.hw / 2.8) : (h.hw > 4.5 ? 2 : 1);
      const nw = h.apt ? Math.max(3, Math.round(h.w / 3)) : h.win;
      for (let f = 0; f < floors; f++) {
        const fy = (h.apt ? 0.9 + f * 2.8 : 1.0 + f * 2.7);
        const a = proj(0, fy + 1.3, z)[1], b = proj(0, fy, z)[1];
        for (let i = 0; i < nw; i++) {
          const wx = xl + h.w * (i + 0.5) / nw;
          const q0 = proj(wx - 0.55, 0, z)[0], q1 = proj(wx + 0.55, 0, z)[0];
          ctx.fillRect(q0, a, q1 - q0, b - a);
        }
      }
      if (h.apt) { ctx.fillStyle = col(mulc(wc, 0.86)); for (let f = 1; f < floors; f++) { const y = proj(0, 0.5 + f * 2.8, z)[1]; ctx.fillRect(p0[0], y, pw, Math.max(1, 0.25 * k)); } }
    }
    // 屋根
    if (h.apt) {
      ctx.fillStyle = col(mulc(wc, 0.7));
      ctx.fillRect(p0[0] - 0.2 * k, p1[1] - 0.4 * k, pw + 0.4 * k, 0.45 * k);
      if (c.h > h.hw) quad(ctx, proj(xl, h.hw, z), proj(xr, h.hw, z), proj(xr, h.hw, zb), proj(xl, h.hw, zb), col(mixc([150, 150, 148], G.haze, hz)));
    } else {
      const o = 0.45, ez = z - o, ry = h.hw + h.hr, rz = z + h.dep / 2, ins = h.hip ? h.hr * 1.1 : -o;
      const eL = proj(xl - o, h.hw, ez), eR = proj(xr + o, h.hw, ez), rL = proj(xl + ins, ry, rz), rR = proj(xr - ins, ry, rz);
      if (h.hip) {
        const bL = proj(xl - o, h.hw, zb + o), bR = proj(xr + o, h.hw, zb + o);
        tri(ctx, eL, rL, bL, col(mulc(rc, 0.72))); tri(ctx, eR, rR, bR, col(mulc(rc, 0.62)));
      } else {
        // 切妻の三角の壁
        if (xl > c.x) tri(ctx, proj(xl, h.hw, z), proj(xl, ry, rz), proj(xl, h.hw, zb), col(mulc(wc, 0.8)));
        if (xr < c.x) tri(ctx, proj(xr, h.hw, z), proj(xr, ry, rz), proj(xr, h.hw, zb), col(mulc(wc, 0.8)));
      }
      quad(ctx, eL, eR, rR, rL, col(rc));
      // 屋根の光沢
      ctx.strokeStyle = col(mixc(rc, [255, 255, 255], 0.25)); ctx.lineWidth = Math.max(0.6, 0.12 * k);
      ctx.beginPath(); ctx.moveTo(rL[0], rL[1]); ctx.lineTo(rR[0], rR[1]); ctx.stroke();
    }
    // 庭木
    if (h.tree && k * 2 > 3) {
      const tp = proj(xr + 0.6, h.tree, z - 1.5), tk = tp[2];
      const tc = mixc([70, 112, 58], G.haze, hz), tg = ctx.createRadialGradient(tp[0] - 0.5 * tk, tp[1] - 0.6 * tk, 0.1 * tk, tp[0], tp[1], 1.7 * tk);
      tg.addColorStop(0, col(mulc(tc, 1.3))); tg.addColorStop(1, col(mulc(tc, 0.7)));
      ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(tp[0], tp[1], 1.4 * tk, 1.6 * tk, 0, 0, TAU); ctx.fill();
    }
  }
}
function quad(ctx, a, b, c2, d, fs) { ctx.fillStyle = fs; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c2[0], c2[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); }
function tri(ctx, a, b, c2, fs) { ctx.fillStyle = fs; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c2[0], c2[1]); ctx.closePath(); ctx.fill(); }

function drawPoles(ctx) {
  const z = 8.6, P = BG.poles;
  // 電線
  ctx.strokeStyle = 'rgba(40,44,50,0.75)';
  for (let w = 0; w < 3; w++) {
    const wy = 8.7 + w * 0.32;
    ctx.lineWidth = Math.max(0.7, 0.02 * G.cam.F / (z + G.cam.D));
    ctx.beginPath();
    for (let i = 0; i < P.length - 1; i++) {
      const a = proj(P[i], wy, z), b = proj(P[i + 1], wy, z), m = proj((P[i] + P[i + 1]) / 2, wy - 0.9, z);
      if (i === 0) ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]);
    }
    ctx.stroke();
  }
  for (const x of P) {
    const b = proj(x, 0, z), t = proj(x, 10, z), k = b[2];
    if (b[0] < -40 || b[0] > G.W + 40) continue;
    const g = ctx.createLinearGradient(b[0] - 0.16 * k, 0, b[0] + 0.16 * k, 0);
    g.addColorStop(0, 'rgb(196,196,190)'); g.addColorStop(0.45, 'rgb(170,170,166)'); g.addColorStop(1, 'rgb(118,118,116)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(b[0] - 0.17 * k, b[1]); ctx.lineTo(t[0] - 0.11 * k, t[1]); ctx.lineTo(t[0] + 0.11 * k, t[1]); ctx.lineTo(b[0] + 0.17 * k, b[1]); ctx.fill();
    const a = proj(x, 9.3, z);
    ctx.fillStyle = 'rgb(92,92,96)'; ctx.fillRect(a[0] - 0.9 * k, a[1], 1.8 * k, 0.12 * k);
    ctx.fillStyle = 'rgb(150,154,150)'; ctx.fillRect(a[0] + 0.12 * k, a[1] + 1.1 * k, 0.5 * k, 0.75 * k);
  }
}

// カメラが止まっている間は、山とまちなみを画像にためて使い回す（軽くするため）
const BGC = { cv: null, key: '', pend: '' };
function drawBackLayer(ctx) {
  const c = G.cam;
  const key = [G.W, G.H, G.dpr, c.h.toFixed(3), c.D.toFixed(3), c.cy.toFixed(1), c.x.toFixed(3), c.F.toFixed(1)].join(',');
  if (key === BGC.key) { ctx.drawImage(BGC.cv, 0, 0, G.W, G.H); return; }
  if (key === BGC.pend) {
    if (!BGC.cv) BGC.cv = document.createElement('canvas');
    const cv = BGC.cv; cv.width = Math.round(G.W * G.dpr); cv.height = Math.round(G.H * G.dpr);
    const x = cv.getContext('2d'); x.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    drawMountains(x); drawTown(x);
    BGC.key = key; ctx.drawImage(cv, 0, 0, G.W, G.H); return;
  }
  BGC.pend = key;
  drawMountains(ctx); drawTown(ctx);
}
