'use strict';
// ---------------------------------------------------------------
//  空・山・雲
// ---------------------------------------------------------------
const Sky = (function () {
  const CLOUD_ALT = 600;          // 雲に届くジャンプの最高点（足の高さ）

  function skyColor(e, alt) {
    const hi = sstep(0, 650, alt);
    const zen = mixc([52, 122, 218], [34, 92, 200], hi);
    const mid = mixc([112, 172, 236], [92, 152, 228], hi);
    const hor = mixc([202, 224, 242], [214, 230, 244], hi);
    if (e <= 0) return hor;
    const t = Math.pow(sat(e / 1.25), 0.55);
    return t < 0.36 ? mixc(hor, mid, t / 0.36) : mixc(mid, zen, (t - 0.36) / 0.64);
  }

  function drawSky(ctx) {
    // 地平線より下は地面が塗るので、空は上だけ
    const bot = Math.min(Cam.H, Math.max(0, horizonY() + 4));
    if (bot <= 0) return;
    const g = ctx.createLinearGradient(0, 0, 0, Cam.H);
    const N = 10;
    for (let i = 0; i <= N; i++) {
      const y = i / N * Cam.H;
      const e = Cam.pitch + Math.atan((Cam.cy - y) / Cam.F);
      g.addColorStop(i / N, cs(skyColor(e, Cam.y)));
    }
    ctx.fillStyle = g; ctx.fillRect(0, 0, Cam.W, bot);
    // 太陽側（左）のあたたかい光
    const sg = ctx.createRadialGradient(-Cam.W * 0.2, Cam.H * 0.05, 0, -Cam.W * 0.2, Cam.H * 0.05, Math.max(Cam.W, Cam.H) * 0.95);
    sg.addColorStop(0, 'rgba(255,249,232,0.55)');
    sg.addColorStop(0.45, 'rgba(255,249,232,0.16)');
    sg.addColorStop(1, 'rgba(255,249,232,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, Math.min(Cam.W, Math.max(Cam.W, Cam.H) * 0.76), bot);
  }

  // ---------------- 山 ----------------
  const ridges = [];
  (function () {
    const defs = [
      { z: 26000, base: 300, amp: 1900, sc: 11000, seed: 3.3, col: [150, 174, 204], haze: 0.62 },
      { z: 15500, base: 120, amp: 950, sc: 6500, seed: 8.1, col: [104, 134, 150], haze: 0.45 },
      { z: 9500, base: 40, amp: 380, sc: 3000, seed: 1.7, col: [86, 116, 104], haze: 0.32 },
    ];
    for (const d of defs) {
      const pts = [];
      for (let x = -70000; x <= 70000; x += 350) {
        let h = d.base + d.amp * Math.pow(fbm1(x / d.sc + d.seed, 5), 1.6) * 1.6;
        // 遠い山並みに一つだけ大きな峰
        if (d.z === 26000) { const q = (x - 5200) / 5200; h += 1500 * Math.exp(-q * q * 3); }
        pts.push([x, h]);
      }
      ridges.push({ z: d.z, pts, col: d.col, haze: d.haze });
    }
  })();

  function drawMountains(ctx) {
    const hy = horizonY();
    if (hy > Cam.H + 40) return;
    for (const r of ridges) {
      const dz = r.z - Cam.z;
      const half = dz * (Cam.W / 2 / Cam.F) * 1.25 + 2000;
      const sp = [];
      let first = null, last = null;
      for (const p of r.pts) {
        if (p[0] < Cam.x - half || p[0] > Cam.x + half) continue;
        proj(p[0], p[1], r.z);
        sp.push([_P.x, _P.y]);
      }
      if (sp.length < 2) continue;
      proj(0, -30, r.z); const by = _P.y + 2;
      ctx.beginPath();
      ctx.moveTo(sp[0][0], by);
      for (const q of sp) ctx.lineTo(q[0], q[1]);
      ctx.lineTo(sp[sp.length - 1][0], by);
      ctx.closePath();
      let top = 1e9; for (const q of sp) top = Math.min(top, q[1]);
      const g = ctx.createLinearGradient(0, top, 0, by);
      const c = mixc(r.col, HAZE, r.haze * (0.75 + 0.25 * sstep(0, 600, Cam.y)));
      g.addColorStop(0, cs(addc(c, 6)));
      g.addColorStop(1, cs(mixc(c, HAZE, 0.55)));
      ctx.fillStyle = g; ctx.fill();
    }
  }

  // ---------------- 雲 ----------------
  let softPuff, softPuffShade, litPuff;
  // 輪郭のはっきりした、光の当たったかたまり
  function makeLitPuff() {
    const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
    const grd = g.createRadialGradient(S * 0.34, S * 0.31, S * 0.02, S * 0.5, S * 0.5, S * 0.5);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.5, 'rgba(250,251,254,1)');
    grd.addColorStop(0.72, 'rgba(232,238,246,1)');
    grd.addColorStop(0.86, 'rgba(214,223,237,0.92)');
    grd.addColorStop(0.94, 'rgba(208,218,233,0.35)');
    grd.addColorStop(1, 'rgba(208,218,233,0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    return c;
  }
  function makeSoftPuff(shade) {
    const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
    const grd = g.createRadialGradient(S * 0.4, S * 0.38, S * 0.02, S * 0.5, S * 0.5, S * 0.5);
    const c0 = shade ? [226, 232, 242] : [255, 255, 255], c1 = shade ? [206, 215, 230] : [242, 245, 251];
    grd.addColorStop(0, cs(c0, 0.95));
    grd.addColorStop(0.45, cs(c1, 0.8));
    grd.addColorStop(0.75, cs(c1, 0.38));
    grd.addColorStop(1, cs(c1, 0));
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    return c;
  }

  // 積雲をひとつ板として描き上げる（上は明るく、底は平らで少し灰色）
  function renderCumulus(seed, w, h, pxW) {
    const rng = rngOf(seed);
    const PX = pxW / w;
    const W = Math.ceil(w * 1.18 * PX), H = Math.ceil(h * 1.32 * PX);
    const baseY = H - h * 0.1 * PX;
    const X = (x) => W / 2 + x * PX, Y = (y) => baseY - y * PX;
    const puffs = [];
    // 底の列
    let x = -w * 0.44;
    while (x < w * 0.44) {
      const r = w * (0.07 + 0.045 * rng());
      puffs.push({ x: x + (rng() - 0.5) * r * 0.3, y: r * 0.62, r });
      x += r * (0.95 + rng() * 0.4);
    }
    // もくもくの塔
    const towers = 2 + ((rng() * 3) | 0);
    for (let t = 0; t < towers; t++) {
      const cx = (rng() - 0.5) * w * 0.55, th = h * (0.55 + 0.45 * rng()), tw = w * (0.16 + 0.12 * rng());
      let y = tw * 0.5;
      while (y < th) {
        const f = 1 - y / th;
        const r = tw * (0.45 + 0.55 * f) * (0.85 + rng() * 0.3);
        for (let k = 0; k < 2; k++) puffs.push({ x: cx + (rng() - 0.5) * tw * (0.6 + f * 0.8), y: y + (rng() - 0.5) * r * 0.3, r: r * (0.7 + rng() * 0.35) });
        y += r * 0.55;
      }
    }
    // 中ほどの埋め
    for (let i = 0; i < 10; i++) puffs.push({ x: (rng() - 0.5) * w * 0.7, y: h * (0.15 + rng() * 0.3), r: w * (0.08 + rng() * 0.06) });
    puffs.sort((a, b) => a.y - b.y);
    const c = makeCanvas(W, H), g = c.getContext('2d');
    for (const p of puffs) {
      const px = X(p.x), py = Y(p.y), r = p.r * PX;
      const grd = g.createRadialGradient(px - r * 0.42, py - r * 0.48, r * 0.05, px - r * 0.12, py - r * 0.12, r * 1.08);
      grd.addColorStop(0, 'rgb(255,255,255)');
      grd.addColorStop(0.5, 'rgb(250,251,254)');
      grd.addColorStop(0.78, 'rgb(229,235,244)');
      grd.addColorStop(0.94, 'rgb(212,221,235)');
      grd.addColorStop(1, 'rgb(206,216,232)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill();
    }
    // 陰：右側と下側
    g.globalCompositeOperation = 'source-atop';
    let sg = g.createLinearGradient(W * 0.35, 0, W, 0);
    sg.addColorStop(0, 'rgba(120,138,170,0)'); sg.addColorStop(1, 'rgba(120,138,170,0.28)');
    g.fillStyle = sg; g.fillRect(0, 0, W, H);
    sg = g.createLinearGradient(0, baseY - h * 0.5 * PX, 0, baseY);
    sg.addColorStop(0, 'rgba(116,132,166,0)'); sg.addColorStop(0.7, 'rgba(116,132,166,0.22)'); sg.addColorStop(1, 'rgba(116,132,166,0.42)');
    g.fillStyle = sg; g.fillRect(0, 0, W, H);
    // 平らな底
    g.globalCompositeOperation = 'destination-out';
    sg = g.createLinearGradient(0, baseY - 4, 0, baseY + 10);
    sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = sg; g.fillRect(0, baseY - 4, W, H - baseY + 4);
    g.globalCompositeOperation = 'source-over';
    return { c, wM: W / PX, hM: H / PX, baseM: (H - baseY) / PX };
  }

  const far = [];      // 遠景の雲
  const near = [];     // 上昇中にすれ違う雲
  let target = null;   // 手が届く雲

  function init() {
    softPuff = makeSoftPuff(false); softPuffShade = makeSoftPuff(true); litPuff = makeLitPuff();
    const rng = rngOf(7781);
    const variants = [];
    for (let i = 0; i < 8; i++) variants.push(renderCumulus(100 + i * 17, 100, 38 + rng() * 24, 360));
    for (let i = 0; i < 64; i++) {
      const z = 700 + Math.pow(rng(), 0.8) * 11000;
      const x = (rng() - 0.5) * (1800 + z * 1.7);
      const size = 160 + rng() * 520;
      far.push({ x, y: CLOUD_ALT - 30 + rng() * 140, z, size, v: variants[(rng() * variants.length) | 0], drift: 1.2 + rng() * 1.5 });
    }
    // 低い空の雲（地上からも見える）
    for (let i = 0; i < 10; i++) {
      const z = 260 + rng() * 900;
      far.push({ x: (rng() - 0.5) * 900, y: 250 + rng() * 140, z, size: 60 + rng() * 90, v: variants[(rng() * variants.length) | 0], drift: 2 + rng() });
    }
    // 上昇中にすれ違う小さな雲
    const nearDefs = [[-26, 230, 26, 20], [30, 300, 38, 24], [-38, 380, 52, 30], [18, 440, 30, 22], [-16, 512, 40, 18], [44, 548, 66, 34]];
    for (const d of nearDefs) near.push({ x: d[0], y: d[1], z: d[2], size: d[3], v: variants[(rng() * variants.length) | 0], drift: 0 });
    // 目標の雲：子どもの右うしろに大きく、手もとへ裾がのびる
    const body = renderCumulus(4242, 28, 16, 820);
    const HB = CLOUD_ALT + 0.86;            // 最高点での足の高さ
    target = { x: 12, y: HB - 0.6, z: 64, size: 28, v: body, drift: 0, fringe: [] };
    const fr = rngOf(99);
    // 手もとのかたまり（手は足から約1.45m上）
    const lump = [[0.15, 1.62, 0.8, 0.36], [0.55, 1.7, 1.0, 0.42], [-0.2, 1.74, 1.1, 0.34], [0.3, 1.95, 1.35, 0.5], [0.95, 1.95, 1.5, 0.52],
      [-0.45, 2.0, 1.6, 0.4], [0.6, 2.3, 2.0, 0.62], [1.5, 2.25, 2.3, 0.64], [0.1, 2.5, 2.6, 0.6], [1.1, 2.7, 3.0, 0.75]];
    for (const l of lump) target.fringe.push({ ox: l[0], oy: HB + l[1], oz: l[2], r: l[3], a: 1, kind: 2 });
    // 本体へつながる裾
    for (let i = 0; i < 18; i++) {
      const t = (i + 1) / 19;
      const x = lerp(1.6, 5.5, t) + (fr() - 0.5) * 2.2 * t, z = lerp(3.4, 56, Math.pow(t, 1.25));
      const y = HB + lerp(2.6, 3.6, t) + (fr() - 0.4) * 1.6 * t;
      target.fringe.push({ ox: x, oy: y, oz: z, r: lerp(0.85, 5.0, t) * (0.8 + fr() * 0.4), a: lerp(1, 0.7, t), kind: t < 0.45 ? 2 : (fr() < 0.5 ? 1 : 0) });
    }
    for (const p of target.fringe) { p.x = p.ox; p.y = p.oy; p.z = p.oz; }
  }

  const _q = { x: 0, y: 0, z: 0, s: 0 };
  function drawCloudBoard(ctx, c, time) {
    const x = c.drift ? c.x + ((time * c.drift + 3000) % 6000) - 3000 : c.x;
    const d = depthOf(x, c.y, c.z);
    if (d < 3) return;
    proj(x, c.y, c.z, _q);
    const s = _q.s, v = c.v;
    const sc = c.size / (v.wM / 1.18);
    const w = v.wM * sc * s, h = v.hM * sc * s;
    const sx = _q.x - w / 2, sy = _q.y - h + v.baseM * sc * s;
    if (sx > Cam.W || sx + w < 0 || sy > Cam.H || sy + h < 0) return;
    const hz = hazeAmount(d, Cam.y) * 0.85;
    let a = 1 - hz * 0.6;
    if (d < 40) a *= sat((d - 3) / 37);   // カメラに近すぎる雲は透かす
    ctx.globalAlpha = a;
    ctx.drawImage(v.c, sx, sy, w, h);
    ctx.globalAlpha = 1;
  }

  // 雲をすべて奥から順に
  function drawClouds(ctx, time) {
    const items = [];
    for (const c of far) items.push([depthOf(c.x, c.y, c.z), c]);
    for (const c of near) items.push([depthOf(c.x, c.y, c.z), c]);
    items.sort((a, b) => b[0] - a[0]);
    for (const it of items) drawCloudBoard(ctx, it[1], time);
  }

  function drawTarget(ctx, time) {
    if (Cam.y < CLOUD_ALT - 300) return;
    drawCloudBoard(ctx, target, time);
    const list = [];
    for (const p of target.fringe) {
      const wob = Math.sin(time * 0.5 + p.ox * 1.7 + p.oz) * 0.05 * p.r;
      const d = depthOf(p.x, p.y + wob, p.z);
      if (d > 0.5) list.push([d, p, wob]);
    }
    list.sort((a, b) => b[0] - a[0]);
    for (const it of list) {
      const p = it[1];
      proj(p.x, p.y + it[2], p.z, _q);
      const r = p.r * _q.s * 1.15;
      if (_q.x + r < 0 || _q.x - r > Cam.W || _q.y + r < 0 || _q.y - r > Cam.H) continue;
      ctx.globalAlpha = p.a * sat((it[0] - 0.5) / 3);
      ctx.drawImage(p.kind === 2 ? litPuff : p.kind === 1 ? softPuffShade : softPuff, _q.x - r, _q.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  // 手が雲にふれたとき、近くのかたまりを押し広げる
  function pokeTarget(hx, hy, hz, amount) {
    for (const p of target.fringe) {
      const dx = p.ox - hx, dy = p.oy - hy, dz = p.oz - hz;
      const dd = Math.hypot(dx, dy, dz) + 0.01;
      const f = amount * Math.exp(-dd / 1.2);
      p.x = p.ox + dx / dd * f * 0.5;
      p.y = p.oy + Math.max(0, dy / dd) * f * 0.6 + f * 0.25;
      p.z = p.oz + dz / dd * f * 0.3;
    }
  }

  return { init, drawSky, drawMountains, drawClouds, drawTarget, pokeTarget, skyColor, CLOUD_ALT, get target() { return target; }, puffSprites: () => [softPuff, softPuffShade] };
})();
