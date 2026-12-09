'use strict';
// 空・遠景・芝の段・石垣・植え込み・木・ベンチ
(function () {
  const E = window.ENV = {};
  const KX = G.KX, KZ = G.KZ, ZF = G.ZF, ZN = G.ZN;
  let grassPat = null, stonePat = null, dirtPat = null;
  let clouds = { grey: [], white: [] };
  let canopy = null;
  const blades = [];      // 芝の葉先
  const hedges = [];      // 植え込みの丸い塊
  const bgTrees = [], bgBlds = [];

  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }
  const P = (x, y, z) => [x + KX * z, y - KZ * z];
  E.P = P; E.poly = poly;
  function setPat(pat, m) {
    if (pat && pat.setTransform && window.DOMMatrix) pat.setTransform(new DOMMatrix(m));
  }

  // ---------- テクスチャ ----------
  function makeGrass() {
    const c = mk(256, 256), x = c.getContext('2d');
    const r = G.rng(7);
    for (let i = 0; i < 4200; i++) {
      const px = r() * 256, py = r() * 256, l = 2 + r() * 6, a = (r() - 0.5) * 1.2;
      const light = r() < 0.5;
      x.strokeStyle = light ? `rgba(${190 + r() * 40},${225 + r() * 30},${120 + r() * 50},${0.18 + r() * 0.22})`
        : `rgba(${20 + r() * 30},${50 + r() * 30},${15 + r() * 20},${0.16 + r() * 0.2})`;
      x.lineWidth = 0.8 + r() * 1.2;
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        if (px + ox < -10 || px + ox > 266 || py + oy < -10 || py + oy > 266) continue;
        x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + Math.sin(a) * l, py + oy - Math.cos(a) * l); x.stroke();
      }
    }
    // クローバーの小さな葉
    for (let i = 0; i < 40; i++) {
      x.fillStyle = `rgba(70,120,40,${0.25 + r() * 0.2})`;
      const px = r() * 256, py = r() * 256;
      for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(px + Math.cos(j * 2.1) * 2.2, py + Math.sin(j * 2.1) * 2.2, 2, 0, 7); x.fill(); }
    }
    return c;
  }
  function makeStone() {
    const c = mk(256, 256), x = c.getContext('2d');
    const r = G.rng(11);
    x.fillStyle = '#6c665c'; x.fillRect(0, 0, 256, 256);
    let y = 0;
    const rows = [36, 30, 34, 28, 32, 34, 30, 32];
    for (let ri = 0; ri < rows.length; ri++) {
      const h = rows[ri] * 256 / 256;
      let xx = -r() * 60;
      while (xx < 256) {
        const w = 48 + r() * 62;
        const base = 150 + r() * 45, warm = r() * 14;
        for (const ox of [0, 256, -256]) {
          const sx = xx + ox + 2, sy = y + 2, sw = w - 4, sh = h - 4;
          if (sx > 256 || sx + sw < 0) continue;
          const gr = x.createLinearGradient(sx, sy, sx + sw * 0.4, sy + sh);
          gr.addColorStop(0, `rgb(${base + 22 + warm},${base + 18 + warm * 0.6},${base + 8})`);
          gr.addColorStop(1, `rgb(${base - 22 + warm},${base - 25 + warm * 0.6},${base - 32})`);
          x.fillStyle = gr;
          x.beginPath();
          if (x.roundRect) x.roundRect(sx, sy, sw, sh, 6); else x.rect(sx, sy, sw, sh);
          x.fill();
          for (let k = 0; k < 18; k++) {
            x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
            x.fillRect(sx + r() * sw, sy + r() * sh, 2 + r() * 3, 1 + r() * 2);
          }
        }
        xx += w;
      }
      y += h;
    }
    return c;
  }
  function makeDirt() {
    const c = mk(256, 256), x = c.getContext('2d');
    const r = G.rng(23);
    for (let i = 0; i < 2600; i++) {
      const v = r();
      x.fillStyle = v < 0.5 ? `rgba(90,70,45,${0.12 + r() * 0.15})` : `rgba(255,240,215,${0.1 + r() * 0.15})`;
      const s = 1 + r() * 2.5;
      x.beginPath(); x.ellipse(r() * 256, r() * 256, s, s * 0.7, r() * 3, 0, 7); x.fill();
    }
    return c;
  }
  function makeCloud(w, h, seed, white) {
    const c = mk(w, h), x = c.getContext('2d');
    const r = G.rng(seed);
    const n = 46;
    for (let i = 0; i < n; i++) {
      const u = r(), cx = w * (0.12 + 0.76 * u);
      const top = Math.sin(u * Math.PI);
      const cy = h * (0.72 - 0.38 * top * r());
      const rad = h * (0.14 + 0.2 * top * (0.5 + r() * 0.5));
      const g = x.createRadialGradient(cx - rad * 0.2, cy - rad * 0.35, rad * 0.1, cx, cy, rad);
      if (white) {
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.6, 'rgba(244,247,252,0.85)');
        g.addColorStop(1, 'rgba(215,226,240,0)');
      } else {
        g.addColorStop(0, 'rgba(214,217,222,0.95)');
        g.addColorStop(0.6, 'rgba(178,184,193,0.85)');
        g.addColorStop(1, 'rgba(160,166,176,0)');
      }
      x.fillStyle = g;
      x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill();
    }
    // 底を少し暗く
    x.globalCompositeOperation = 'source-atop';
    const gb = x.createLinearGradient(0, h * 0.4, 0, h);
    gb.addColorStop(0, 'rgba(0,0,0,0)');
    gb.addColorStop(1, white ? 'rgba(120,140,170,0.35)' : 'rgba(70,78,92,0.35)');
    x.fillStyle = gb; x.fillRect(0, 0, w, h);
    return c;
  }
  function makeCanopy() {
    const W = 760, H = 640;
    const c = mk(W, H), x = c.getContext('2d');
    const r = G.rng(31);
    // 1) 輪郭：小さな葉の房を重ねたシルエット
    const pts = [];
    for (let i = 0; i < 520; i++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 0.6);
      const px = W / 2 + Math.cos(a) * d * W * 0.42, py = H * 0.5 + Math.sin(a) * d * H * 0.4;
      pts.push([px, py, 18 + r() * 34 * (1 - d * 0.5)]);
    }
    x.fillStyle = '#3f6e2c';
    for (const [px, py, pr] of pts) { x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill(); }
    // 2) 全体の光（左上から）と奥の陰
    x.globalCompositeOperation = 'source-atop';
    const lg = x.createRadialGradient(W * 0.32, H * 0.22, 20, W * 0.5, H * 0.5, W * 0.62);
    lg.addColorStop(0, 'rgba(170,215,110,0.75)'); lg.addColorStop(0.5, 'rgba(90,150,60,0.25)'); lg.addColorStop(1, 'rgba(15,40,15,0.7)');
    x.fillStyle = lg; x.fillRect(0, 0, W, H);
    // 3) 葉の房の陰影（上が明るく、下が暗い）
    for (let i = 0; i < 900; i++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7);
      const px = W / 2 + Math.cos(a) * d * W * 0.42, py = H * 0.5 + Math.sin(a) * d * H * 0.4;
      const pr = 10 + r() * 22;
      const g = x.createLinearGradient(px, py - pr, px, py + pr);
      const up = 1 - (py / H) * 0.6 - (px / W) * 0.2;
      g.addColorStop(0, `rgba(${150 + up * 60 | 0},${190 + up * 40 | 0},${90 + up * 30 | 0},${0.35 + r() * 0.2})`);
      g.addColorStop(1, `rgba(20,50,20,${0.25 + r() * 0.2})`);
      x.fillStyle = g;
      x.beginPath(); x.ellipse(px, py, pr * 1.2, pr, r() * 0.6 - 0.3, 0, 7); x.fill();
    }
    // 4) すきまの暗がり
    for (let i = 0; i < 60; i++) {
      x.fillStyle = 'rgba(15,35,15,0.35)';
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.75;
      x.beginPath(); x.ellipse(W / 2 + Math.cos(a) * d * W * 0.4, H * 0.55 + Math.sin(a) * d * H * 0.35, 6 + r() * 10, 4 + r() * 6, r() * 3, 0, 7); x.fill();
    }
    x.globalCompositeOperation = 'source-over';
    return c;
  }

  E.init = function () {
    const ctx = mk(1, 1).getContext('2d');
    grassPat = ctx.createPattern(makeGrass(), 'repeat');
    stonePat = ctx.createPattern(makeStone(), 'repeat');
    dirtPat = ctx.createPattern(makeDirt(), 'repeat');
    for (let i = 0; i < 4; i++) clouds.grey.push(makeCloud(640, 260, 100 + i, false));
    for (let i = 0; i < 3; i++) clouds.white.push(makeCloud(520, 240, 200 + i, true));
    canopy = makeCanopy();
    const r = G.rng(5);
    // 芝の葉先：各段の手前の縁と、段の角
    for (const t of G.treads) {
      const xa = Math.max(t.x0, -22), xb = Math.min(t.x1, 26);
      for (let x = xa; x < xb; x += 0.035) {
        blades.push({ x: x + r() * 0.03, y: t.Y, z: ZN - r() * 0.06, h: 0.03 + r() * 0.05, c: r() * 3 | 0, ph: r() * 6 });
      }
    }
    for (const s of G.steps) {
      for (let z = ZF; z < ZN; z += 0.05) blades.push({ x: s.X + 0.14 + r() * 0.05, y: s.Y1, z: z + r() * 0.04, h: 0.025 + r() * 0.04, c: r() * 3 | 0, ph: r() * 6 });
    }
    // 手前の芝生（道の向こう側）
    for (let x = -22; x < 26; x += 0.05) blades.push({ x: x + r() * 0.04, y: 0, z: ZN + 1.95 + r() * 0.05, h: 0.03 + r() * 0.04, c: r() * 3 | 0, ph: r() * 6 });
    // 植え込み（段の奥のふち）
    for (const t of G.treads) {
      const xa = Math.max(t.x0, -24), xb = Math.min(t.x1, 28);
      for (let x = xa + 0.1; x < xb - 0.05; x += 0.28 + r() * 0.18) {
        hedges.push({ k: t.k, x, y: t.Y, z: ZF + 0.2 + r() * 0.15, r: 0.26 + r() * 0.14, sh: 0.85 + r() * 0.3, fl: false });
      }
    }
    // 遠景の並木と建物
    for (let x = -26; x < 34; x += 1.1 + r() * 1.3) bgTrees.push({ x, h: 1.3 + r() * 1.3, w: 0.75 + r() * 0.6, s: r() });
    for (let x = -30; x < 40; x += 1.6 + r() * 3.4) bgBlds.push({ x, w: 0.8 + r() * 1.0, h: 1.0 + r() * 1.4, s: r(), rows: 0 });
  };

  // ---------- 空 ----------
  E.drawSky = function (ctx, v, sun, sunT, t) {
    const { W, H } = v;
    const top = G.mix('#a7afb9', '#3f8fdc', sun), mid = G.mix('#c4c9cf', '#8cc4f0', sun), bot = G.mix('#d8dadc', '#d6ecfa', sun);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, G.rgb(top)); g.addColorStop(0.55, G.rgb(mid)); g.addColorStop(1, G.rgb(bot));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const m = Math.min(W, H);
    const sx = W * 0.14 - v.camX * 2, sy = H * 0.12;
    v.sunX = sx; v.sunY = sy;
    if (sun > 0.01) {
      const gl = ctx.createRadialGradient(sx, sy, 0, sx, sy, m * 0.75);
      gl.addColorStop(0, `rgba(255,250,225,${0.85 * sun})`);
      gl.addColorStop(0.12, `rgba(255,243,200,${0.45 * sun})`);
      gl.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = `rgba(255,255,245,${sun})`;
      ctx.beginPath(); ctx.arc(sx, sy, m * 0.045, 0, 7); ctx.fill();
    }
    // 晴れの雲
    const e = G.smooth(sunT);
    if (e > 0.01) {
      ctx.globalAlpha = e;
      for (let i = 0; i < 4; i++) {
        const img = clouds.white[i % 3];
        const cw = m * (0.55 + 0.12 * (i % 2)), chh = cw * img.height / img.width;
        let x = ((i * 0.37 + 0.2) * (W + cw * 2) + t * (6 + i * 2) - v.camX * 4) % (W + cw * 2);
        if (x < 0) x += W + cw * 2;
        ctx.drawImage(img, x - cw, H * (0.04 + 0.11 * (i % 3)) + v.camY * 3, cw, chh);
      }
      ctx.globalAlpha = 1;
    }
    // くもり空：灰色の雲が空をおおい、晴れるときに左右へ流れて消える
    if (e < 0.999) {
      ctx.globalAlpha = 1 - e;
      const hz = ctx.createLinearGradient(0, 0, 0, H * 0.75);
      hz.addColorStop(0, 'rgba(150,156,166,0.75)'); hz.addColorStop(1, 'rgba(190,194,200,0.0)');
      ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      const N = 9;
      for (let i = 0; i < N; i++) {
        const img = clouds.grey[i % 4];
        const cw = Math.max(W, H) * 0.62, chh = cw * img.height / img.width;
        const row = i % 3;
        let base = ((i / N) * (W + cw) - cw * 0.5 + t * 4 * (row + 1)) % (W + cw);
        if (base < -cw * 0.6) base += W + cw;
        const side = (base + cw / 2) < W / 2 ? -1 : 1;
        const x = base + side * e * (W * 0.9 + cw * 0.5) - v.camX * 3;
        ctx.globalAlpha = (1 - e) * 0.95;
        ctx.drawImage(img, x - cw * 0.1, -chh * 0.25 + row * H * 0.12 + v.camY * 3, cw, chh);
      }
      ctx.globalAlpha = 1;
    }
  };

  // 光の筋（晴れる瞬間）
  E.drawRays = function (ctx, v, sun, sunT, t) {
    const k = Math.sin(Math.min(1, sunT * 1.1) * Math.PI) * 0.9 + sun * 0.12;
    if (k < 0.01) return;
    const { W, H } = v;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const L = Math.hypot(W, H) * 1.3;
    for (let i = 0; i < 7; i++) {
      const a = 0.35 + i * 0.13 + Math.sin(t * 0.3 + i * 1.7) * 0.02 + (1 - sunT) * 0.25;
      const w = 0.03 + (i % 3) * 0.014;
      const al = k * (0.035 + 0.02 * ((i * 7) % 3));
      // やわらかい縁：太さを変えて重ねる
      for (let j = 0; j < 3; j++) {
        const ww = w * (0.45 + j * 0.45);
        const g = ctx.createLinearGradient(v.sunX, v.sunY, v.sunX + Math.cos(a) * L * 0.8, v.sunY + Math.sin(a) * L * 0.8);
        g.addColorStop(0, `rgba(255,246,215,${al})`);
        g.addColorStop(0.5, `rgba(255,246,215,${al * 0.45})`);
        g.addColorStop(1, 'rgba(255,246,215,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(v.sunX, v.sunY);
        ctx.lineTo(v.sunX + Math.cos(a - ww) * L, v.sunY + Math.sin(a - ww) * L);
        ctx.lineTo(v.sunX + Math.cos(a + ww) * L, v.sunY + Math.sin(a + ww) * L);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  };

  // ---------- 遠景 ----------
  E.drawBackground = function (ctx, v, sun, t) {
    // 建物（遠い）
    v.world(ctx, 0.18, 0.35);
    const haze = G.mix('#b7bcc3', '#a9c8e4', sun);
    for (const b of bgBlds) {
      const c = G.mix(haze, G.mix('#9aa3ad', '#8eaecb', sun), 0.4 + b.s * 0.4);
      ctx.fillStyle = G.rgb(c);
      const y0 = 1.0;
      ctx.fillRect(b.x, y0, b.w, b.h);
      ctx.fillStyle = G.rgb(c, 1.06);
      ctx.fillRect(b.x, y0, b.w * 0.18, b.h);
      // 窓のならび（ベランダの線）
      ctx.fillStyle = G.rgb(c, 0.9, 0.6);
      for (let yy = y0 + 0.2; yy < y0 + b.h - 0.12; yy += 0.24) ctx.fillRect(b.x + 0.06, yy, b.w - 0.12, 0.03);
    }
    // 並木（中景）
    v.world(ctx, 0.5, 0.62);
    const dark = G.mix('#4f6247', '#2f6a35', sun), light = G.mix('#66785b', '#5e9a43', sun);
    ctx.fillStyle = G.rgb(dark, 0.8);
    ctx.fillRect(-40, -30, 90, 31.1);
    // 木々のかたまり（すき間をうめる）
    for (const tr of bgTrees) {
      const cx = tr.x + Math.sin(t * 0.7 + tr.x) * 0.02;
      const g = ctx.createLinearGradient(0, 1.0, 0, 1.2 + tr.h);
      g.addColorStop(0, G.rgb(dark, 0.78)); g.addColorStop(1, G.rgb(light, 0.95));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, 1.1 + tr.h * 0.3, tr.w * 1.5, tr.h * 0.5, 0, 0, 7);
      ctx.fill();
    }
    // 手前の木（葉の質感）
    bgTrees.forEach((tr, i) => {
      if (i % 2) return;
      const sway = Math.sin(t * 0.7 + tr.x) * 0.03;
      const cw = tr.w * 2.1, chh = cw * canopy.height / canopy.width * (0.8 + tr.s * 0.35);
      ctx.fillStyle = G.rgb(G.mix('#4a4239', '#5a4a3a', sun), 0.9);
      ctx.fillRect(tr.x - 0.05, 0.9, 0.1, 0.9 + tr.h * 0.2);
      ctx.save();
      ctx.translate(tr.x + sway, 1.15 + tr.h * 0.18 - chh * 0.1);
      ctx.scale(tr.s < 0.5 ? 1 : -1, -1);
      ctx.drawImage(canopy, -cw / 2, -chh, cw, chh);
      ctx.restore();
    });
    // 遠景のかすみ
    v.screen(ctx);
    const hz = ctx.createLinearGradient(0, 0, 0, v.H);
    const hc = G.mix('#c9ccd0', '#cfe6f7', sun);
    hz.addColorStop(0, G.rgb(hc, 1, 0)); hz.addColorStop(0.55, G.rgb(hc, 1, 0.26)); hz.addColorStop(1, G.rgb(hc, 1, 0.12));
    ctx.fillStyle = hz; ctx.fillRect(0, 0, v.W, v.H);
  };

  // ---------- 段（踏み面） ----------
  function lawnColor(k, sun) {
    const over = G.mix('#6b8456', '#71895a', (k % 2) * 0.5), sunny = G.mix('#6aa443', '#74ad47', (k % 2) * 0.5);
    return G.mix(over, sunny, sun);
  }
  E.drawTread = function (ctx, k, v, sun, t) {
    const tr = G.treads[k];
    if (k === 0) drawNear(ctx, v, sun);
    const xa = Math.max(tr.x0, v.wx0 - 3), xb = Math.min(tr.x1, v.wx1 + 3);
    if (xb <= xa) return;
    const Y = tr.Y;
    const pts = [P(xa, Y, ZF), P(xb, Y, ZF), P(xb, Y, ZN), P(xa, Y, ZN)];
    const base = lawnColor(k, sun);
    poly(ctx, pts);
    const gr = ctx.createLinearGradient(0, Y - KZ * ZN, 0, Y - KZ * ZF);
    gr.addColorStop(0, G.rgb(base, 1.08)); gr.addColorStop(1, G.rgb(base, 0.88));
    ctx.fillStyle = gr; ctx.fill();
    // 芝刈りのしま模様
    ctx.save();
    poly(ctx, pts); ctx.clip();
    for (let x = Math.floor(xa / 0.9) * 0.9; x < xb; x += 1.8) {
      poly(ctx, [P(x, Y, ZF), P(x + 0.9, Y, ZF), P(x + 0.9, Y, ZN), P(x, Y, ZN)]);
      ctx.fillStyle = `rgba(255,255,230,${0.035 + 0.03 * sun})`; ctx.fill();
    }
    setPat(grassPat, [1 / 320, 0, KX / 320, -KZ / 320, 0, Y]);
    ctx.fillStyle = grassPat;
    poly(ctx, pts); ctx.fill();
    // 段の根元の陰（次の石垣の足元）
    if (k < 4) {
      const X = G.steps[k].X;
      const g2 = ctx.createLinearGradient(X - 0.35, 0, X, 0);
      g2.addColorStop(0, 'rgba(20,35,10,0)'); g2.addColorStop(1, `rgba(20,35,10,${0.35 - 0.1 * sun})`);
      ctx.fillStyle = g2;
      poly(ctx, [P(X - 0.6, Y, ZF), P(X, Y, ZF), P(X, Y, ZN), P(X - 0.6, Y, ZN)]); ctx.fill();
    }
    // 奥の植え込みの足元の陰
    const g3 = ctx.createLinearGradient(0, Y - KZ * (ZF + 0.7), 0, Y - KZ * ZF);
    g3.addColorStop(0, 'rgba(20,35,10,0)'); g3.addColorStop(1, 'rgba(20,35,10,0.3)');
    ctx.fillStyle = g3; poly(ctx, pts); ctx.fill();
    ctx.restore();
    // 段のふちの笠石
    if (k >= 1) {
      const X = tr.x0;
      const cs = G.mix('#a29d93', '#e0d8c8', sun);
      poly(ctx, [P(X, Y, ZF), P(X + 0.14, Y, ZF), P(X + 0.14, Y, ZN), P(X, Y, ZN)]);
      ctx.fillStyle = G.rgb(cs); ctx.fill();
      ctx.strokeStyle = G.rgb(cs, 0.75); ctx.lineWidth = 0.008;
      for (let z = ZF + 0.5; z < ZN; z += 0.55) {
        ctx.beginPath(); const a = P(X, Y, z), b = P(X + 0.14, Y, z); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
    drawHedges(ctx, k, v, sun, t);
  };

  function drawHedges(ctx, k, v, sun, t) {
    const dark = G.mix('#3b5233', '#2f5a28', sun), light = G.mix('#6f8761', '#7db456', sun);
    for (const h of hedges) {
      if (h.k !== k) continue;
      const p = P(h.x, h.y, h.z);
      if (p[0] < v.wx0 - 1 || p[0] > v.wx1 + 1) continue;
      const rr = h.r, sw = Math.sin(t * 1.3 + h.x * 2) * 0.006;
      const cy = p[1] + rr * 0.8 * h.sh;
      const g = ctx.createRadialGradient(p[0] - rr * 0.35 + sw, cy + rr * 0.45, rr * 0.05, p[0], cy, rr * 1.15);
      g.addColorStop(0, G.rgb(light)); g.addColorStop(0.7, G.rgb(G.mix(light, dark, 0.6))); g.addColorStop(1, G.rgb(dark, 0.85));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p[0] + sw, cy, rr * 1.05, rr * 0.9 * h.sh, 0, 0, 7); ctx.fill();
      if (h.fl) {
        ctx.fillStyle = `rgba(255,${200 + 40 * sun | 0},${225},${0.55 + 0.35 * sun})`;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.arc(p[0] + Math.cos(i * 1.9 + h.x) * rr * 0.6, cy + Math.sin(i * 2.3 + h.x) * rr * 0.4 + rr * 0.2, 0.022, 0, 7); ctx.fill();
        }
      }
    }
  }

  // 手前の道と芝生
  function drawNear(ctx, v, sun) {
    const xa = v.wx0 - 6, xb = v.wx1 + 6;
    // 道
    const pd = [P(xa, 0, ZN), P(xb, 0, ZN), P(xb, 0, ZN + 1.9), P(xa, 0, ZN + 1.9)];
    poly(ctx, pd);
    ctx.fillStyle = G.rgb(G.mix('#9a8c78', '#cdb28a', sun)); ctx.fill();
    setPat(dirtPat, [1 / 300, 0, KX / 300, -KZ / 300, 0, 0]);
    ctx.fillStyle = dirtPat; ctx.fill();
    // 手前の芝生
    const pl = [P(xa, 0, ZN + 1.9), P(xb, 0, ZN + 1.9), P(xb + 12, 0, ZN + 40), P(xa - 14, 0, ZN + 40)];
    poly(ctx, pl);
    const base = lawnColor(1, sun);
    ctx.fillStyle = G.rgb(base, 1.04); ctx.fill();
    setPat(grassPat, [1 / 320, 0, KX / 320, -KZ / 320, 0, 0]);
    ctx.fillStyle = grassPat; ctx.fill();
    // 縁石（いちばん下の段と道のさかい）
    const cb = G.mix('#a6a39c', '#ddd8cc', sun);
    poly(ctx, [P(xa, 0, ZN - 0.02), P(Math.min(xb, 0), 0, ZN - 0.02), P(Math.min(xb, 0), 0, ZN + 0.1), P(xa, 0, ZN + 0.1)]);
    ctx.fillStyle = G.rgb(cb); ctx.fill();
  }

  // ---------- 石垣（段の立ち上がりと手前の側面） ----------
  E.drawWalls = function (ctx, k, v, sun) {
    if (k < 1) return;
    const st = G.steps[k - 1];
    const tr = G.treads[k];
    // 段の立ち上がり（左向きの面）
    const rp = [P(st.X, st.Y0, ZF), P(st.X, st.Y1, ZF), P(st.X, st.Y1, ZN), P(st.X, st.Y0, ZN)];
    poly(ctx, rp);
    ctx.fillStyle = '#8e877b'; ctx.fill();
    setPat(stonePat, [KX / 220, -KZ / 220, 0, 1 / 220, st.X, 0.03]);
    ctx.fillStyle = stonePat; ctx.fill();
    const lit = 0.72 + 0.3 * sun;
    ctx.fillStyle = lit < 1 ? `rgba(30,32,40,${1 - lit})` : `rgba(255,236,200,${(lit - 1) * 0.6})`;
    ctx.fill();
    // 根元のくぼみ陰
    const ao = ctx.createLinearGradient(0, st.Y0 - KZ * ZN, 0, st.Y0 - KZ * ZN + 0.12);
    ao.addColorStop(0, 'rgba(0,0,0,0.25)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ao; ctx.fill();
    // 手前の側面（ZN）
    const xa = Math.max(tr.x0, v.wx0 - 3), xb = Math.min(tr.x1, v.wx1 + 3);
    if (xb > xa) {
      const fp = [P(xa, 0, ZN), P(xb, 0, ZN), P(xb, tr.Y, ZN), P(xa, tr.Y, ZN)];
      poly(ctx, fp);
      ctx.fillStyle = '#857e72'; ctx.fill();
      setPat(stonePat, [1 / 220, 0, 0, 1 / 220, KX * ZN, -KZ * ZN + 0.07 * k]);
      ctx.fillStyle = stonePat; ctx.fill();
      const lf = 0.64 + 0.3 * sun;
      ctx.fillStyle = `rgba(30,32,40,${1 - lf})`; ctx.fill();
      // 上のふち（笠石）
      const cs = G.mix('#a29d93', '#ded6c6', sun);
      poly(ctx, [P(xa, tr.Y - 0.045, ZN), P(xb, tr.Y - 0.045, ZN), P(xb, tr.Y, ZN), P(xa, tr.Y, ZN)]);
      ctx.fillStyle = G.rgb(cs, 0.95); ctx.fill();
    }
  };

  // ---------- 芝の葉先（ゆれる） ----------
  E.drawBlades = function (ctx, v, sun, t, filterK) {
    const cols = [G.mix('#5f7a4b', '#5e9a3a', sun), G.mix('#7b9467', '#8cc25a', sun), G.mix('#4c6640', '#467e2e', sun)];
    const wind = 0.012 + 0.006 * Math.sin(t * 0.4);
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      for (const b of blades) {
        if (b.c !== c) continue;
        if (filterK !== undefined && G.treadIndex(b.x + 0.001) !== filterK && !(filterK === 0 && b.z > ZN + 1)) continue;
        if (filterK !== 0 && b.z > ZN + 1) continue;
        const p = P(b.x, b.y, b.z);
        if (p[0] < v.wx0 - 0.5 || p[0] > v.wx1 + 0.5) continue;
        const sw = Math.sin(t * 1.8 + b.x * 1.3 + b.ph) * wind;
        ctx.moveTo(p[0] - 0.006, p[1]);
        ctx.quadraticCurveTo(p[0] + sw * 0.5, p[1] + b.h * 0.6, p[0] + sw, p[1] + b.h);
      }
      ctx.strokeStyle = G.rgb(cols[c]); ctx.lineWidth = 0.009; ctx.stroke();
    }
  };

  // ---------- 置き物（木・ベンチ・街灯） ----------
  E.props = [];
  function addProp(o) { o.k = G.treadIndex(o.x); o.y = G.groundY(o.x); E.props.push(o); }
  E.initProps = function () {
    addProp({ type: 'tree', x: 16.8, z: -1.55, s: 1.0, flip: 1 });
    addProp({ type: 'tree', x: -8.5, z: -1.7, s: 0.85, flip: -1 });
    addProp({ type: 'bench', x: -4.8, z: -1.45 });
    addProp({ type: 'lamp', x: 12.4, z: -1.9 });
    addProp({ type: 'lamp', x: -12.5, z: -1.9 });
  };
  E.drawProp = function (ctx, o, sun, t) {
    if (o.type === 'tree') drawTree(ctx, o, sun, t);
    else if (o.type === 'bench') drawBench(ctx, o, sun);
    else if (o.type === 'lamp') drawLamp(ctx, o, sun);
  };
  E.propShadow = function (ctx, o, sun) {
    const p = P(o.x, o.y, o.z);
    if (o.type === 'tree') {
      ctx.fillStyle = `rgba(20,40,10,${0.18 + 0.22 * sun})`;
      ctx.beginPath(); ctx.ellipse(p[0] + 0.9 * sun, p[1] + 0.25 * sun, 2.4 * o.s, 0.55 * o.s, 0, 0, 7); ctx.fill();
    }
  };
  function drawTree(ctx, o, sun, t) {
    const p = P(o.x, o.y, o.z), s = o.s;
    // 幹
    const tw = 0.36 * s, th = 2.9 * s;
    const g = ctx.createLinearGradient(p[0] - tw, 0, p[0] + tw, 0);
    g.addColorStop(0, G.rgb(G.mix('#6d6255', '#8b7a62', sun))); g.addColorStop(1, G.rgb(G.mix('#4a4239', '#4f4234', sun)));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p[0] - tw * 0.9, p[1]);
    ctx.quadraticCurveTo(p[0] - tw * 0.45, p[1] + th * 0.5, p[0] - tw * 0.35, p[1] + th);
    ctx.lineTo(p[0] + tw * 0.35, p[1] + th);
    ctx.quadraticCurveTo(p[0] + tw * 0.45, p[1] + th * 0.5, p[0] + tw * 0.9, p[1]);
    ctx.closePath(); ctx.fill();
    // 枝
    ctx.strokeStyle = G.rgb(G.mix('#574d42', '#6a5945', sun)); ctx.lineCap = 'round';
    ctx.lineWidth = 0.14 * s;
    ctx.beginPath(); ctx.moveTo(p[0], p[1] + th * 0.8); ctx.lineTo(p[0] - 1.0 * s, p[1] + th * 1.25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p[0], p[1] + th * 0.85); ctx.lineTo(p[0] + 1.1 * s, p[1] + th * 1.3); ctx.stroke();
    // 葉（ゆれる）
    const sway = Math.sin(t * 0.8 + o.x) * 0.025 + Math.sin(t * 1.9 + o.x * 2) * 0.008;
    ctx.save();
    ctx.translate(p[0], p[1] + th * 0.9);
    ctx.rotate(sway);
    ctx.scale(o.flip, -1);
    const cw = 5.8 * s, ch = cw * canopy.height / canopy.width;
    ctx.drawImage(canopy, -cw / 2, -ch * 0.92, cw, ch);
    ctx.restore();
  }
  function drawBench(ctx, o, sun) {
    const wood = G.mix('#8a6b4c', '#b0804f', sun), metal = G.mix('#3a3d40', '#2f3336', sun);
    const x0 = o.x - 0.75, x1 = o.x + 0.75, z0 = o.z - 0.18, z1 = o.z + 0.18;
    const Y = o.y;
    ctx.strokeStyle = G.rgb(metal); ctx.lineWidth = 0.045; ctx.lineCap = 'round';
    for (const x of [x0 + 0.1, x1 - 0.1]) {
      for (const z of [z0, z1]) {
        const a = P(x, Y, z), b = P(x, Y + 0.42, z);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      const a = P(x, Y + 0.42, z0), b = P(x, Y + 0.85, z0 - 0.06);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    // 背もたれ
    for (let i = 0; i < 3; i++) {
      const yy = Y + 0.55 + i * 0.11;
      poly(ctx, [P(x0, yy, z0 - 0.03), P(x1, yy, z0 - 0.03), P(x1, yy + 0.08, z0 - 0.045), P(x0, yy + 0.08, z0 - 0.045)]);
      ctx.fillStyle = G.rgb(wood, 0.92 - i * 0.02); ctx.fill();
    }
    // 座面
    for (let i = 0; i < 3; i++) {
      const za = z0 + i * 0.13, zb = za + 0.1;
      poly(ctx, [P(x0, Y + 0.44, za), P(x1, Y + 0.44, za), P(x1, Y + 0.44, zb), P(x0, Y + 0.44, zb)]);
      ctx.fillStyle = G.rgb(wood, 1.05); ctx.fill();
      poly(ctx, [P(x0, Y + 0.44, zb), P(x1, Y + 0.44, zb), P(x1, Y + 0.41, zb), P(x0, Y + 0.41, zb)]);
      ctx.fillStyle = G.rgb(wood, 0.7); ctx.fill();
    }
  }
  function drawLamp(ctx, o, sun) {
    const p = P(o.x, o.y, o.z);
    const c = G.mix('#3c4a44', '#2e4a3d', sun);
    ctx.fillStyle = G.rgb(c);
    ctx.fillRect(p[0] - 0.05, p[1], 0.1, 3.3);
    ctx.fillRect(p[0] - 0.09, p[1], 0.18, 0.35);
    ctx.beginPath();
    ctx.moveTo(p[0] - 0.22, p[1] + 3.3); ctx.lineTo(p[0] + 0.22, p[1] + 3.3);
    ctx.lineTo(p[0] + 0.13, p[1] + 3.75); ctx.lineTo(p[0] - 0.13, p[1] + 3.75); ctx.closePath();
    ctx.fillStyle = G.rgb(G.mix('#d7d9d2', '#f4f1e4', sun)); ctx.fill();
    ctx.fillStyle = G.rgb(c);
    ctx.beginPath(); ctx.moveTo(p[0] - 0.27, p[1] + 3.75); ctx.lineTo(p[0] + 0.27, p[1] + 3.75); ctx.lineTo(p[0], p[1] + 3.95); ctx.closePath(); ctx.fill();
  }
})();
