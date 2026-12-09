// ベランダ：天井・壁・手すり・床・物干し竿・室外機・サンダル・朝顔・風鈴
'use strict';

const Balcony = (() => {
  let spriteDim = null, spriteSun = null;
  const P = (x, y, z) => [CAM.px(x, z), CAM.py(y, z)];
  function poly(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }

  function makeSprite(sunny) {
    const c = U.makeCanvas(CAM.w * CAM.dpr, CAM.h * CAM.dpr), g = c.getContext('2d');
    const s = CAM.scale * CAM.dpr;
    g.setTransform(s, 0, 0, s, 0, 0);
    const W = WORLD, dw = CAM.dw;
    const xl = 40, xr = dw - 40, zr = W.railZ, zn = W.sashZ, zf = 1180;
    const L = sunny ? 1 : 0;
    const tone = (a, b) => U.rgb(U.mix3(a, b, L));

    // --- 床（長尺シート） ---
    const fl = g.createLinearGradient(0, CAM.py(W.floorY, zr), 0, CAM.py(W.floorY, zn));
    fl.addColorStop(0, tone([128, 134, 136], [160, 164, 160]));
    fl.addColorStop(1, tone([104, 110, 114], [128, 130, 130]));
    g.fillStyle = fl;
    poly(g, [P(xl, W.floorY, zr), P(xr, W.floorY, zr), P(xr, W.floorY, zn), P(xl, W.floorY, zn)]); g.fill();
    // 床の継ぎ目と粒
    g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 1;
    for (let z = zr + 90; z < zn; z += 90) { const a = P(xl, W.floorY, z), b = P(xr, W.floorY, z); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    const r = U.rng(5);
    for (let i = 0; i < 900; i++) {
      const z = zr + r() * (zn - zr), x = xl + r() * (xr - xl), p = P(x, W.floorY, z);
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      g.fillRect(p[0], p[1], 1.6, 1.2);
    }
    // 排水みぞ
    g.fillStyle = 'rgba(60,64,70,0.35)';
    poly(g, [P(xl, W.floorY, zr), P(xr, W.floorY, zr), P(xr, W.floorY, zr + 22), P(xl, W.floorY, zr + 22)]); g.fill();

    // --- 日なた（晴れ）：手すりの影のしま ---
    if (sunny) {
      g.save();
      poly(g, [P(xl, W.floorY, zr + 22), P(xr, W.floorY, zr + 22), P(xr, W.floorY, W.litZ), P(xl, W.floorY, W.litZ)]); g.clip();
      const lit = g.createLinearGradient(0, CAM.py(W.floorY, zr), 0, CAM.py(W.floorY, W.litZ));
      lit.addColorStop(0, 'rgba(255,236,196,0.42)'); lit.addColorStop(1, 'rgba(255,230,190,0.30)');
      g.fillStyle = lit; g.fillRect(0, 0, dw, CAM.dh + 400);
      // 手すり子の影
      const zEnd = zr + (W.floorY - W.railY) * 0.30, xs = (W.floorY - W.railY) * 0.30;
      g.fillStyle = 'rgba(70,70,90,0.30)';
      for (let x = xl; x < xr; x += 16) {
        poly(g, [P(x, W.floorY, zr), P(x + 4, W.floorY, zr), P(x + 4 + xs, W.floorY, zEnd), P(x + xs, W.floorY, zEnd)]); g.fill();
      }
      poly(g, [P(xl, W.floorY, zr), P(xr, W.floorY, zr), P(xr + 14, W.floorY, zr + 18), P(xl + 14, W.floorY, zr + 18)]); g.fill();
      const zt = zEnd, zt2 = zEnd + 9;
      poly(g, [P(xl, W.floorY, zt - 5), P(xr, W.floorY, zt - 5), P(xr, W.floorY, zt2), P(xl, W.floorY, zt2)]); g.fill();
      g.restore();
    }

    // --- サッシのレールと部屋の床 ---
    g.fillStyle = '#c59a6a';
    poly(g, [P(xl - 400, W.roomFloorY, zn + 26), P(xr + 400, W.roomFloorY, zn + 26), P(xr + 400, W.roomFloorY, zf), P(xl - 400, W.roomFloorY, zf)]); g.fill();
    g.strokeStyle = 'rgba(90,60,30,0.25)';
    for (let x = xl - 400; x < xr + 400; x += 34) { const a = P(x, W.roomFloorY, zn + 26), b = P(x, W.roomFloorY, zf); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    g.fillStyle = tone([150, 154, 160], [190, 194, 198]);
    poly(g, [P(xl - 400, W.roomFloorY, zn), P(xr + 400, W.roomFloorY, zn), P(xr + 400, W.roomFloorY, zn + 26), P(xl - 400, W.roomFloorY, zn + 26)]); g.fill();
    g.fillStyle = tone([118, 122, 128], [150, 154, 160]);
    poly(g, [P(xl - 400, W.roomFloorY, zn), P(xr + 400, W.roomFloorY, zn), P(xr + 400, W.floorY, zn), P(xl - 400, W.floorY, zn)]); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
    for (const dz of [8, 18]) { const a = P(xl - 400, W.roomFloorY, zn + dz), b = P(xr + 400, W.roomFloorY, zn + dz); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }

    // --- 天井 ---
    const cg = g.createLinearGradient(0, CAM.py(W.ceilY, zf), 0, CAM.py(W.ceilY, zr));
    cg.addColorStop(0, tone([150, 150, 148], [176, 170, 160]));
    cg.addColorStop(1, tone([182, 182, 180], [212, 206, 196]));
    g.fillStyle = cg;
    poly(g, [P(xl - 300, W.ceilY, zr), P(xr + 300, W.ceilY, zr), P(xr + 300, W.ceilY, zf), P(xl - 300, W.ceilY, zf)]); g.fill();
    // はりの内側の面
    g.fillStyle = tone([168, 168, 166], [196, 190, 180]);
    poly(g, [P(xl - 300, -400, zr), P(xr + 300, -400, zr), P(xr + 300, 74, zr), P(xl - 300, 74, zr)]); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.10)';
    poly(g, [P(xl - 300, 66, zr), P(xr + 300, 66, zr), P(xr + 300, 74, zr), P(xl - 300, 74, zr)]); g.fill();
    // 天井の照明（丸いブラケットライト）
    const lp = P(dw * 0.5, W.ceilY, 120);
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(lp[0], lp[1] + 4, 26, 7, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.stroke();

    // --- 左右の壁 ---
    // 左：隔て板
    g.fillStyle = tone([196, 196, 190], [214, 212, 204]);
    poly(g, [P(xl, W.ceilY, zr), P(xl, W.ceilY, zf), P(xl, W.floorY, zf), P(xl, W.floorY, zr)]); g.fill();
    g.strokeStyle = 'rgba(120,120,120,0.5)'; g.lineWidth = 3;
    poly(g, [P(xl, W.ceilY + 40, zr + 20), P(xl, W.ceilY + 40, zn - 20), P(xl, W.floorY - 30, zn - 20), P(xl, W.floorY - 30, zr + 20)]); g.stroke();
    // 右：コンクリートの壁
    const rg = g.createLinearGradient(CAM.px(xr, zr), 0, CAM.px(xr, zn), 0);
    rg.addColorStop(0, tone([200, 196, 188], [236, 226, 208]));
    rg.addColorStop(1, tone([170, 166, 160], [196, 188, 176]));
    g.fillStyle = rg;
    poly(g, [P(xr, W.ceilY, zr), P(xr, W.ceilY, zf), P(xr, W.floorY, zf), P(xr, W.floorY, zr)]); g.fill();

    // --- 手すり ---
    const tz = zr;
    // 立ち上がり（コンクリート）
    g.fillStyle = tone([176, 176, 172], [214, 210, 200]);
    poly(g, [P(xl, 842, tz), P(xr, 842, tz), P(xr, W.floorY, tz), P(xl, W.floorY, tz)]); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.08)';
    poly(g, [P(xl, 842, tz), P(xr, 842, tz), P(xr, 848, tz), P(xl, 848, tz)]); g.fill();
    // 手すり子
    const barC = tone([150, 152, 152], [196, 196, 192]);
    for (let x = xl + 8; x < xr; x += 16) {
      const a = P(x, 628, tz), b = P(x, 842, tz);
      g.fillStyle = barC; g.fillRect(a[0] - 2, a[1], 4 * CAM.s(tz), b[1] - a[1]);
      g.fillStyle = sunny ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.18)';
      g.fillRect(a[0] - 2, a[1], 1.2, b[1] - a[1]);
    }
    // 下の横桟
    g.fillStyle = tone([140, 142, 142], [176, 176, 172]);
    poly(g, [P(xl, 830, tz), P(xr, 830, tz), P(xr, 838, tz), P(xl, 838, tz)]); g.fill();
    // 笠木（上の手すり）
    const tr = g.createLinearGradient(0, CAM.py(W.railY - 6, tz), 0, CAM.py(632, tz));
    tr.addColorStop(0, tone([196, 196, 194], [244, 242, 236]));
    tr.addColorStop(0.5, tone([160, 162, 162], [198, 196, 190]));
    tr.addColorStop(1, tone([120, 122, 124], [150, 150, 148]));
    g.fillStyle = tr;
    poly(g, [P(xl, W.railY - 6, tz + 14), P(xr, W.railY - 6, tz + 14), P(xr, 632, tz), P(xl, 632, tz)]); g.fill();

    // --- 室外機 ---
    if (dw > 900) {
      const ax0 = xr - 150, ax1 = xr - 8, az = zr + 30, ay = 758;
      const f0 = P(ax0, ay, az + 70), f1 = P(ax1, W.floorY, az + 70);
      // 上面
      g.fillStyle = tone([214, 214, 208], [236, 232, 222]);
      poly(g, [P(ax0, ay, az), P(ax1, ay, az), P(ax1, ay, az + 70), P(ax0, ay, az + 70)]); g.fill();
      g.fillStyle = tone([200, 200, 194], [226, 222, 212]);
      g.fillRect(f0[0], f0[1], f1[0] - f0[0], f1[1] - f0[1]);
      const fc = P(ax0 + 52, (ay + W.floorY) / 2, az + 70), fr = 40 * CAM.s(az + 70);
      g.fillStyle = 'rgba(60,64,70,0.55)'; g.beginPath(); g.arc(fc[0], fc[1], fr, 0, 7); g.fill();
      g.strokeStyle = 'rgba(230,230,226,0.8)'; g.lineWidth = 1.4;
      for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(fc[0] - fr, fc[1] + k * fr / 5); g.lineTo(fc[0] + fr, fc[1] + k * fr / 5); g.stroke(); }
      g.beginPath(); g.arc(fc[0], fc[1], fr, 0, 7); g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.07)';
      for (let k = 0; k < 7; k++) g.fillRect(f1[0] - 36 + k * 4.5, f0[1] + 14, 2, (f1[1] - f0[1]) - 28);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      poly(g, [P(ax0, W.floorY, az + 70), P(ax1, W.floorY, az + 70), P(ax1 + 10, W.floorY, az + 80), P(ax0 + 10, W.floorY, az + 80)]); g.fill();
    }

    // --- サンダル（床の上に透視で置く） ---
    const sandal = (x, z, len, wid, rot, col, strap) => {
      const ca = Math.cos(rot), sa = Math.sin(rot);
      const at = (u, v, y) => P(x + u * ca - v * sa, W.floorY - (y || 0), z + u * sa + v * ca);
      const outline = (sc, y) => {
        const pts = [];
        for (let i = 0; i < 28; i++) {
          const a = i / 28 * Math.PI * 2;
          const v = Math.sin(a) * len * 0.5 * sc;
          const ww = wid * 0.5 * sc * (Math.sin(a) < 0 ? 1.0 : 0.82);
          pts.push(at(Math.cos(a) * ww, v, y));
        }
        return pts;
      };
      g.fillStyle = 'rgba(0,0,0,0.22)'; poly(g, outline(1.08, -1).map(p => [p[0] + 2, p[1] + 1])); g.fill();
      g.fillStyle = U.rgb(col.map(c => c * 0.75)); poly(g, outline(1, 0)); g.fill();
      g.fillStyle = U.rgb(col); poly(g, outline(0.96, 5)); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)'; poly(g, outline(0.7, 5.5)); g.fill();
      // ストラップ（つま先側のアーチ）
      g.strokeStyle = U.rgb(strap); g.lineWidth = 6 * CAM.s(z); g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI * i / 12;
        const q = at(Math.cos(a) * wid * 0.48, -len * 0.18, 5 + Math.sin(a) * wid * 0.45);
        i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
      }
      g.stroke();
      return at;
    };
    const kx = dw * 0.40;
    const a1 = sandal(kx, 220, 66, 30, 0.15, [244, 128, 166], [250, 170, 196]);
    sandal(kx + 44, 216, 66, 30, -0.05, [244, 128, 166], [250, 170, 196]);
    const fl1 = a1(0, -12, 34);
    g.fillStyle = '#ffe36e'; g.beginPath(); g.arc(fl1[0], fl1[1], 5, 0, 7); g.fill();
    sandal(kx + 130, 236, 100, 40, 0.08, [92, 100, 112], [70, 78, 90]);
    sandal(kx + 188, 230, 100, 40, -0.1, [92, 100, 112], [70, 78, 90]);

    // --- 物干し金物と竿 ---
    for (const hx of [Math.max(150, dw * 0.12), Math.min(dw - 120, dw * 0.88)]) {
      const a = P(hx, W.ceilY, 0), b = P(hx, W.poleY + 6, 0);
      g.fillStyle = tone([150, 152, 156], [200, 200, 198]);
      g.fillRect(a[0] - 4, a[1], 8, b[1] - a[1]);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(a[0] + 1, a[1], 3, b[1] - a[1]);
      g.fillStyle = tone([170, 172, 176], [214, 214, 212]);
      g.fillRect(a[0] - 14, a[1] - 2, 28, 8);
      g.beginPath(); g.ellipse(b[0], b[1] + 2, 14, 10, 0, 0, Math.PI); g.fill();
    }
    const p0 = P(-50, W.poleY, 0), p1 = P(dw + 50, W.poleY, 0);
    const pg = g.createLinearGradient(0, p0[1] - 7, 0, p0[1] + 7);
    pg.addColorStop(0, tone([170, 172, 176], [235, 236, 236]));
    pg.addColorStop(0.35, tone([230, 232, 236], [255, 255, 255]));
    pg.addColorStop(0.6, tone([140, 142, 148], [160, 162, 166]));
    pg.addColorStop(1, tone([96, 98, 104], [110, 110, 114]));
    g.fillStyle = pg; g.fillRect(p0[0], p0[1] - 7, p1[0] - p0[0], 14);
    return c;
  }

  function build() {
    spriteDim = makeSprite(false);
    spriteSun = makeSprite(true);
    Plant.build();
  }

  function draw(g) {
    // スプライトは端末ピクセルで作ってあるので、いったん変換を外して描く
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (G.sun < 0.999) { g.globalAlpha = 1; g.drawImage(spriteDim, 0, 0); }
    if (G.sun > 0.001) { g.globalAlpha = G.sun; g.drawImage(spriteSun, 0, 0); }
    g.restore();
    Plant.draw(g);
    Chime.draw(g);
    drawHangerHooks(g);
  }

  function drawHangerHooks(g) {
    const tmp = [0, 0, 0];
    for (const h of Laundry.hangers) {
      const top = P(h.x, WORLD.poleY, 0);
      h.point(0, tmp); const mid = P(tmp[0], tmp[1] - 10, tmp[2]);
      g.strokeStyle = '#c9cdd2'; g.lineWidth = 3.2; g.lineCap = 'round';
      g.beginPath();
      g.arc(top[0], top[1] - 1, 9, Math.PI * 1.05, Math.PI * 2.15);
      g.quadraticCurveTo(top[0] + 4, top[1] + 14, mid[0], mid[1]);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1;
      g.beginPath(); g.arc(top[0], top[1] - 1, 9, Math.PI * 1.15, Math.PI * 1.7); g.stroke();
      // 首の部分（色つきプラスチック）
      g.fillStyle = h.color;
      g.beginPath(); g.ellipse(mid[0], mid[1] + 6, 6, 9, h.th, 0, 7); g.fill();
    }
  }

  return { build, draw, P };
})();

// ---------------- 朝顔の鉢（あんどん仕立て） ----------------
const Plant = (() => {
  let leaves = [], flowers = [], base = null;
  function build() {
    const r = U.rng(31);
    const x = Math.min(CAM.dw - 200, CAM.dw * 0.72), z = 150;
    base = { x, z };
    leaves = []; flowers = [];
    for (let i = 0; i < 34; i++) {
      const a = i * 0.9 + r() * 0.5, h = 30 + i * 5.6 + r() * 10;
      leaves.push({ a, h, s: 13 + r() * 8, ph: r() * 6.28, tilt: r() - 0.5 });
    }
    for (let i = 0; i < 6; i++) {
      flowers.push({ a: i * 1.7 + 0.4, h: 70 + r() * 130, s: 13 + r() * 4, col: i % 3 === 2 ? '#d86bb0' : (i % 3 ? '#4a6fd8' : '#7a5ae0'), ph: r() * 6 });
    }
  }
  function draw(g) {
    if (!base) return;
    const P = Balcony.P, t = G.t, W = WORLD;
    const k = CAM.s(base.z);
    const b = P(base.x, W.floorY, base.z);
    const wind = 0.1 + G.windNow * 0.9;
    // 鉢
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(b[0] + 6 * k, b[1], 46 * k, 10 * k, 0, 0, 7); g.fill();
    g.fillStyle = '#e9e3d6';
    g.beginPath(); g.moveTo(b[0] - 44 * k, b[1] - 70 * k); g.lineTo(b[0] + 44 * k, b[1] - 70 * k);
    g.lineTo(b[0] + 34 * k, b[1]); g.lineTo(b[0] - 34 * k, b[1]); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(b[0] + 10 * k, b[1] - 70 * k, 30 * k, 70 * k);
    g.fillStyle = '#5a4532'; g.beginPath(); g.ellipse(b[0], b[1] - 70 * k, 44 * k, 8 * k, 0, 0, 7); g.fill();
    // 支柱
    const topY = b[1] - 300 * k;
    const sway = (U.noise3(t * 0.7, 2, 0) * 0.5 + 0.5) * wind * 10 * k;
    g.strokeStyle = '#7a8f5a'; g.lineWidth = 2.6 * k;
    for (const dx of [-30, 0, 30]) { g.beginPath(); g.moveTo(b[0] + dx * k, b[1] - 72 * k); g.lineTo(b[0] + dx * k * 0.9 + sway * 0.3, topY); g.stroke(); }
    g.lineWidth = 2 * k;
    for (const hy of [0.45, 0.85]) {
      g.beginPath(); g.ellipse(b[0] + sway * 0.3 * hy, b[1] - 72 * k - (230 * hy) * k, 32 * k, 9 * k, 0, 0, 7); g.stroke();
    }
    // つる・葉
    const pos = (a, h) => {
      const sw = sway * (h / 230) + U.noise3(t * 1.6, h * 0.02, 1) * wind * 6 * k;
      return [b[0] + Math.cos(a) * 32 * k + sw, b[1] - 72 * k - h * k + Math.sin(a) * 9 * k, Math.sin(a)];
    };
    g.strokeStyle = '#6e9a4a'; g.lineWidth = 1.6 * k;
    g.beginPath();
    for (let h = 0; h < 230; h += 4) { const p = pos(h * 0.16, h); h ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
    g.stroke();
    const sorted = leaves.slice().sort((A, B) => Math.sin(A.a) - Math.sin(B.a));
    for (const L of sorted) {
      const p = pos(L.a, L.h);
      const flut = U.noise3(t * (1.5 + wind * 4), L.ph, L.h * 0.05) * (0.3 + wind * 1.3);
      const s = L.s * k;
      g.save(); g.translate(p[0], p[1]); g.rotate(L.tilt + flut + wind * 0.5);
      g.scale(1, 0.75 + 0.25 * Math.cos(flut * 2));
      const shade = 0.75 + 0.25 * (p[2] + 1) / 2;
      g.fillStyle = U.rgb([84 * shade, 150 * shade, 70 * shade]);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-s * 0.9, -s * 0.2, -s * 0.7, s * 1.0, 0, s * 1.25);
      g.bezierCurveTo(s * 0.7, s * 1.0, s * 0.9, -s * 0.2, 0, 0);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(0, s * 0.1); g.lineTo(0, s * 1.1); g.stroke();
      g.restore();
    }
    for (const F of flowers) {
      const p = pos(F.a, F.h);
      if (p[2] < -0.3) continue;
      const s = F.s * k * (1 + 0.15 * G.sun);
      const nod = U.noise3(t * (1.2 + wind * 3), F.ph, 4) * wind * 0.8;
      g.save(); g.translate(p[0], p[1]); g.rotate(nod);
      const gg = g.createRadialGradient(0, 0, 1, 0, 0, s);
      gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.28, '#f3f1ff'); gg.addColorStop(0.42, F.col); gg.addColorStop(1, F.col);
      g.fillStyle = gg; g.beginPath(); g.ellipse(0, 0, s, s * 0.82, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 0.9;
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * s, Math.sin(a) * s * 0.82); g.stroke(); }
      g.restore();
    }
  }
  return { build, draw };
})();

// ---------------- 風鈴 ----------------
const Chime = {
  a1: 0, v1: 0, a2: 0, v2: 0, ring: 0,
  pos() { return [Math.min(CAM.dw - 70, CAM.dw * 0.93), -40]; },
  update(dt) {
    const [x] = this.pos();
    const w = Wind.at(x, 120, -60, [0, 0, 0]);
    const f = w[0] * 0.0016;
    // 鈴本体
    this.v1 += (-9 * Math.sin(this.a1) - 1.6 * this.v1 + f * 0.6) * dt;
    this.a1 += this.v1 * dt;
    // 短冊（よく動く）
    const tgt = Math.atan(f * 0.25) * 1.1;
    this.v2 += (-14 * Math.sin(this.a2 - this.a1) - 1.2 * (this.v2 - this.v1) + f * 2.2 + (tgt - this.a2) * 4) * dt;
    this.a2 += this.v2 * dt;
    this.a2 = U.clamp(this.a2, -1.3, 1.3);
    const hit = Math.abs(this.v2 - this.v1);
    this.ring = hit;
    return hit;
  },
  draw(g) {
    const [x, z] = this.pos();
    const P = Balcony.P;
    const top = P(x, 74, z);
    const k = CAM.s(z);
    const L1 = 46 * k;
    const bx = top[0] + Math.sin(this.a1) * L1, by = top[1] + Math.cos(this.a1) * L1;
    g.strokeStyle = 'rgba(80,80,80,0.8)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(bx, by); g.stroke();
    // 舌と短冊
    const L2 = 40 * k, sx = bx + Math.sin(this.a2) * L2, sy = by + Math.cos(this.a2) * L2;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(sx, sy); g.stroke();
    g.save(); g.translate(sx, sy); g.rotate(-this.a2 * 0.9);
    const sk = Math.sin(G.t * 3 + this.a2 * 2) * 0.12 * (0.3 + G.windNow);
    g.transform(1, 0, sk, 1, 0, 0);
    g.fillStyle = '#5aa6d6'; g.fillRect(-9 * k, 0, 18 * k, 66 * k);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-9 * k, 0, 4 * k, 66 * k);
    g.restore();
    // ガラスの鈴
    g.save(); g.translate(bx, by); g.rotate(-this.a1);
    const r = 17 * k;
    const gg = g.createRadialGradient(-r * 0.3, -r * 0.2, 1, 0, 0, r * 1.2);
    gg.addColorStop(0, 'rgba(255,255,255,0.85)'); gg.addColorStop(0.6, 'rgba(210,235,250,0.45)'); gg.addColorStop(1, 'rgba(160,200,230,0.55)');
    g.fillStyle = gg;
    g.beginPath(); g.arc(0, r * 0.25, r, Math.PI, 0); g.lineTo(r, r * 0.7); g.lineTo(-r, r * 0.7); g.closePath(); g.fill();
    // 金魚の絵
    g.fillStyle = '#e8453c';
    g.beginPath(); g.ellipse(-r * 0.35, r * 0.1, r * 0.22, r * 0.13, 0.3, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-r * 0.15, r * 0.15); g.lineTo(0, r * 0.0); g.lineTo(0, r * 0.32); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(r * 0.4, -r * 0.1, r * 0.18, r * 0.11, -0.4, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(0, r * 0.25, r * 0.8, Math.PI * 1.2, Math.PI * 1.45); g.stroke();
    g.restore();
  },
};
