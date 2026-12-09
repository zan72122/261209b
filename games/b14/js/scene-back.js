// 遠景（家並み・団地・木）＋地面＋フェンス
(function () {
  'use strict';
  const B = window.B14;
  const CAM = B.CAM;

  // ---------- 形のデータ（一度だけ作る） ----------
  function buildFar() {
    const r = B.rng(11);
    const houses = [];
    const wallCols = ['#e9e3d6', '#d8d0c0', '#cdbda4', '#ececea', '#bfb6a6', '#e2d8c8', '#d2c9bd'];
    const roofCols = ['#47515c', '#5d4a3e', '#3c4859', '#565656', '#4e5a52', '#6a5646'];
    let X = -30;
    while (X < 31) {
      const w = 7.5 + r() * 4;
      const Z = 27 + r() * 11;
      houses.push({
        Xc: X + w / 2, w, Z,
        d: 7 + r() * 3,
        eave: 5.6 + r() * 0.9,
        roofH: 1.8 + r() * 0.8,
        type: r() < 0.45 ? 'gable' : 'side',
        wall: B.hex(r.pick(wallCols)),
        roof: B.hex(r.pick(roofCols)),
        seed: (r() * 1e6) | 0,
      });
      X += w + 0.8 + r() * 3.2;
    }
    houses.sort((a, b) => b.Z - a.Z);
    const trees = [];
    for (let i = 0; i < 9; i++) {
      trees.push({ X: -26 + i * 6.4 + r() * 3, Z: 23 + r() * 6, h: 4.5 + r() * 3, ever: r() < 0.55, seed: (r() * 1e6) | 0 });
    }
    trees.sort((a, b) => b.Z - a.Z);
    return { houses, trees };
  }

  function buildGround() {
    const r = B.rng(23);
    const leaves = [];
    const cols = [
      [184, 50, 42], [196, 70, 40], [200, 112, 48], [150, 64, 40], [128, 74, 46], [204, 150, 62], [170, 92, 48], [196, 52, 46], [118, 82, 56], [160, 110, 60],
    ];
    function addLeaf(X, Z) {
      if (Math.abs(X) < 0.2 && Z > 1.25 && Z < 1.52) return;
      const kind = r() < 0.16 ? 'ginkgo' : 'sakura';
      leaves.push({
        X, Z, kind,
        col: kind === 'ginkgo' ? [222, 182, 58] : r.pick(cols),
        rot: r() * Math.PI * 2,
        size: kind === 'ginkgo' ? 0.06 + r() * 0.02 : 0.08 + r() * 0.04,
        curl: r(),
        dust: r() < 0.45,
        seed: (r() * 1e6) | 0,
      });
    }
    // 木の下に多め
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 4.2;
      addLeaf(-3.6 + Math.cos(a) * d * 1.2, 6.5 + Math.sin(a) * d * 0.9);
    }
    // 手前にちらばる
    for (let i = 0; i < 70; i++) {
      const Z = 1.0 + Math.pow(r(), 1.4) * 6;
      const X = (r() - 0.5) * Z * 1.6;
      addLeaf(X, Z);
    }
    // 手袋のまわりの赤い葉（目立たなくする）
    const near = [[-0.3, 1.3], [0.32, 1.62], [0.26, 1.16], [-0.12, 1.85], [0.46, 1.32], [-0.42, 1.56], [0.05, 1.08], [-0.34, 1.1], [0.12, 1.6]];
    for (const [X, Z] of near) {
      leaves.push({ X, Z, kind: 'sakura', col: r.pick([[190, 38, 40], [204, 48, 44], [176, 40, 36], [212, 92, 40]]), rot: r() * 6.28, size: 0.09 + r() * 0.03, curl: r(), dust: r() < 0.3, seed: (r() * 1e6) | 0 });
    }
    leaves.sort((a, b) => b.Z - a.Z);
    const pebbles = [];
    for (let i = 0; i < 110; i++) {
      const Z = 1.0 + Math.pow(r(), 1.2) * 5;
      pebbles.push({ X: (r() - 0.5) * Z * 1.7, Z, s: 0.003 + r() * 0.008, c: r() });
    }
    const tufts = [];
    for (let i = 0; i < 70; i++) {
      const side = r() < 0.5 ? -1 : 1;
      const Z = 1.0 + r() * 8;
      const X = side * (Z * (0.55 + r() * 0.35));
      tufts.push({ X, Z, n: 6 + ((r() * 10) | 0), h: 0.08 + r() * 0.14, seed: (r() * 1e6) | 0 });
    }
    for (let i = 0; i < 30; i++) {
      tufts.push({ X: -14 + r() * 28, Z: 13.2 + r() * 1.6, n: 5 + ((r() * 6) | 0), h: 0.15 + r() * 0.15, seed: (r() * 1e6) | 0 });
    }
    tufts.sort((a, b) => b.Z - a.Z);
    return { leaves, pebbles, tufts };
  }

  let FAR = null, GRD = null;
  B.backGeo = function () {
    if (!FAR) { FAR = buildFar(); GRD = buildGround(); }
    return { FAR, GRD };
  };

  // ---------- 遠景 ----------
  function drawApartment(g, c) {
    const Z = 95, Xc = 9, w = 46, H = 21;
    const x0 = B.px(Xc - w / 2, Z), x1 = B.px(Xc + w / 2, Z);
    const yb = B.gy(Z), yt = B.gyh(Z, H);
    const wall = B.fogMix(B.hex('#d9d4c8'), Z, c);
    g.fillStyle = B.rgba(wall);
    g.fillRect(x0, yt, x1 - x0, yb - yt);
    const floors = 7;
    const fh = (yb - yt) / (floors + 0.3);
    for (let f = 0; f < floors; f++) {
      const y = yt + fh * (0.3 + f);
      // 奥の窓
      g.fillStyle = B.rgba(B.fogMix(B.hex('#5d6672'), Z, c));
      g.fillRect(x0 + 2, y + fh * 0.12, x1 - x0 - 4, fh * 0.5);
      // ベランダの手すり
      g.fillStyle = B.rgba(B.fogMix(B.hex('#c9c6bf'), Z, c));
      g.fillRect(x0, y + fh * 0.55, x1 - x0, fh * 0.45);
      if (c >= 1) {
        g.fillStyle = B.rgba(B.fogMix([250, 251, 253], Z, c));
        g.fillRect(x0 - 1, y + fh * 0.5, x1 - x0 + 2, fh * 0.12 * B.snowAmt(c));
      }
    }
    // 柱
    const cols = 13;
    g.fillStyle = B.rgba(B.fogMix(B.hex('#cfcac0'), Z, c));
    for (let i = 0; i <= cols; i++) {
      const x = x0 + ((x1 - x0) * i) / cols;
      g.fillRect(x - 1.2, yt + fh * 0.3, 2.4, yb - yt);
    }
    // 屋上
    g.fillStyle = B.rgba(B.fogMix(c >= 1 ? [250, 251, 253] : B.hex('#bdb8ae'), Z, c));
    g.fillRect(x0 - 1, yt - (c >= 1 ? 3 * B.snowAmt(c) : 1.5), x1 - x0 + 2, c >= 1 ? 3 * B.snowAmt(c) + 1 : 2.5);
  }

  function windowRects(h, store) {
    const out = [];
    const r = B.rng(h.seed);
    const floors = h.eave > 5.9 ? 2 : 2;
    for (let f = 0; f < floors; f++) {
      const hb = f === 0 ? 1.0 : 3.6;
      const ht = hb + 1.3;
      let n = Math.max(1, Math.floor(h.w / 3.2));
      for (let i = 0; i < n; i++) {
        if (r() < 0.22) continue;
        const cx = h.Xc - h.w / 2 + (h.w * (i + 0.5)) / n;
        const ww = 0.9 + r() * 0.9;
        out.push({ X0: cx - ww / 2, X1: cx + ww / 2, h0: hb, h1: ht, curtain: r() < 0.5, warm: r() });
      }
    }
    if (store) h.windows = out;
    return out;
  }

  function drawHouse(g, h, c) {
    const Z = h.Z;
    const xl = B.px(h.Xc - h.w / 2, Z), xr = B.px(h.Xc + h.w / 2, Z);
    const yb = B.gy(Z), ye = B.gyh(Z, h.eave);
    const r = B.rng(h.seed);
    const wall = B.fogMix(h.wall, Z, c);
    // 壁（少し陰影）
    const gr = g.createLinearGradient(xl, 0, xr, 0);
    gr.addColorStop(0, B.rgba(B.shade(wall, 0.04)));
    gr.addColorStop(1, B.rgba(B.shade(wall, -0.06)));
    g.fillStyle = gr;
    g.fillRect(xl, ye, xr - xl, yb - ye);
    // 窓
    const wins = h.windows || windowRects(h, true);
    for (const w of wins) {
      const x0 = B.px(w.X0, Z), x1 = B.px(w.X1, Z);
      const y0 = B.gyh(Z, w.h1), y1 = B.gyh(Z, w.h0);
      g.fillStyle = B.rgba(B.fogMix(B.hex('#cfd2d4'), Z, c));
      g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
      const gg = g.createLinearGradient(0, y0, 0, y1);
      gg.addColorStop(0, B.rgba(B.fogMix(B.hex('#7d8894'), Z, c)));
      gg.addColorStop(1, B.rgba(B.fogMix(B.hex('#3e4752'), Z, c)));
      g.fillStyle = gg;
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      if (w.curtain) {
        g.fillStyle = B.rgba(B.fogMix(B.hex('#d9ccb0'), Z, c), 0.85);
        g.fillRect(x0, y0, (x1 - x0) * 0.3, y1 - y0);
      }
      g.fillStyle = B.rgba(B.fogMix(B.hex('#c9ccd0'), Z, c));
      g.fillRect((x0 + x1) / 2 - 0.5, y0, 1, y1 - y0);
      // 窓の上のひさし
      g.fillStyle = B.rgba(B.fogMix(B.hex('#8a8a86'), Z, c));
      g.fillRect(x0 - 2, y0 - 2.5, x1 - x0 + 4, 1.6);
      if (c >= 1) {
        g.fillStyle = B.rgba(B.fogMix([250, 251, 253], Z, c));
        g.fillRect(x0 - 2.5, y0 - 2.5 - 1.6 * B.snowAmt(c), x1 - x0 + 5, 1.6 * B.snowAmt(c) + 0.6);
      }
    }
    // 屋根
    const roof = B.fogMix(h.roof, Z, c);
    const snow = B.fogMix([250, 251, 253], Z, c);
    const snowSh = B.fogMix([214, 222, 234], Z, c);
    const sn = B.snowAmt(c);
    const u = B.upm(Z);
    if (h.type === 'side') {
      const ov = 0.5;
      const Zf = Z - ov, Zr = Z + h.d / 2;
      const p = [
        [B.px(h.Xc - h.w / 2 - ov, Zf), B.gyh(Zf, h.eave - 0.15)],
        [B.px(h.Xc - h.w / 2 - ov, Zr), B.gyh(Zr, h.eave + h.roofH)],
        [B.px(h.Xc + h.w / 2 + ov, Zr), B.gyh(Zr, h.eave + h.roofH)],
        [B.px(h.Xc + h.w / 2 + ov, Zf), B.gyh(Zf, h.eave - 0.15)],
      ];
      g.beginPath();
      B.poly(g, p);
      if (c >= 1) {
        const gs = g.createLinearGradient(0, p[1][1], 0, p[0][1]);
        gs.addColorStop(0, B.rgba(snow));
        gs.addColorStop(1, B.rgba(B.mix(snow, snowSh, 0.6)));
        g.fillStyle = gs;
        g.fill();
        // 軒先のふくらみ
        const th = 0.32 * u * sn;
        B.snowCap(g, [[p[0][0], p[0][1] + th * 0.2], [(p[0][0] + p[3][0]) / 2, p[0][1] + th * 0.25], [p[3][0], p[3][1] + th * 0.2]], th * 0.9, r, { over: th * 0.4, lit: snow, dark: snowSh, shadow: 0.6 });
        g.fillStyle = B.rgba(B.fogMix(B.hex('#3a3632'), Z, c), 0.5);
        g.fillRect(p[0][0], p[0][1] + th * 0.25, p[3][0] - p[0][0], 1.2);
      } else {
        const gs = g.createLinearGradient(0, p[1][1], 0, p[0][1]);
        gs.addColorStop(0, B.rgba(B.shade(roof, 0.12)));
        gs.addColorStop(1, B.rgba(B.shade(roof, -0.1)));
        g.fillStyle = gs;
        g.fill();
        // 瓦の段
        g.save();
        g.clip();
        for (let k = 1; k < 9; k++) {
          const t = k / 9;
          const y = B.lerp(p[0][1], p[1][1], t);
          g.strokeStyle = B.rgba(B.shade(roof, -0.25), 0.5);
          g.lineWidth = 0.6;
          g.beginPath(); g.moveTo(p[0][0] - 5, y); g.lineTo(p[3][0] + 5, y); g.stroke();
          // うっすら雪
          g.strokeStyle = 'rgba(235,240,246,0.55)';
          g.lineWidth = 0.7;
          g.beginPath(); g.moveTo(p[0][0] - 5, y - 0.8); g.lineTo(p[3][0] + 5, y - 0.8); g.stroke();
        }
        g.restore();
        g.fillStyle = B.rgba(B.shade(roof, -0.35));
        g.fillRect(p[0][0], p[0][1] - 1, p[3][0] - p[0][0], 2.2);
      }
    } else {
      // 妻側（三角）
      const ov = 0.45;
      const ya = B.gyh(Z, h.eave + h.roofH);
      const xa = B.px(h.Xc, Z);
      const xlo = B.px(h.Xc - h.w / 2 - ov, Z), xro = B.px(h.Xc + h.w / 2 + ov, Z);
      const yeo = B.gyh(Z, h.eave - 0.25);
      // 妻壁
      g.fillStyle = B.rgba(B.shade(wall, -0.03));
      g.beginPath();
      g.moveTo(xl, ye); g.lineTo(xa, ya + 0.3 * u); g.lineTo(xr, ye); g.closePath(); g.fill();
      // 破風
      g.strokeStyle = B.rgba(B.shade(roof, -0.1));
      g.lineWidth = 0.28 * u;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(xlo, yeo); g.lineTo(xa, ya); g.lineTo(xro, yeo); g.stroke();
      if (c >= 1) {
        const th = 0.34 * u * sn;
        B.snowCap(g, [[xlo, yeo - 0.1 * u], [(xlo + xa) / 2, (yeo + ya) / 2 - 0.12 * u], [xa, ya - 0.12 * u]], th, r, { over: th * 0.3, lit: snow, dark: snowSh, shadow: 0.5, bumpy: 0.5 });
        B.snowCap(g, [[xa, ya - 0.12 * u], [(xro + xa) / 2, (yeo + ya) / 2 - 0.12 * u], [xro, yeo - 0.1 * u]], th, r, { over: th * 0.3, lit: snow, dark: snowSh, shadow: 0.5, bumpy: 0.5 });
      } else {
        g.strokeStyle = 'rgba(238,242,247,0.6)';
        g.lineWidth = 0.08 * u;
        g.beginPath();
        g.moveTo(xlo, yeo - 0.14 * u); g.lineTo(xa, ya - 0.14 * u); g.lineTo(xro, yeo - 0.14 * u); g.stroke();
      }
    }
  }

  function drawFarTree(g, t, c) {
    const r = B.rng(t.seed);
    const Z = t.Z, u = B.upm(Z);
    const x = B.px(t.X, Z), yb = B.gy(Z);
    const H = t.h * u;
    if (t.ever) {
      // 針葉樹（段になった枝に雪がのる）
      const trunk = B.fogMix(B.hex('#3b2f28'), Z, c);
      g.fillStyle = B.rgba(trunk);
      g.fillRect(x - 0.1 * u, yb - H * 0.2, 0.2 * u, H * 0.2);
      const leaf = B.fogMix(B.hex('#2f4236'), Z, c);
      const snow = B.fogMix([250, 251, 253], Z, c);
      const snowSh = B.fogMix([210, 219, 232], Z, c);
      const tiers = 7;
      for (let i = 0; i < tiers; i++) {
        const t = i / (tiers - 1);
        const ty = yb - H * (0.12 + t * 0.8);
        const hw = H * (0.3 * (1 - t) + 0.05) * (0.9 + r() * 0.2);
        const th = H * 0.16;
        // 枝の段（先が垂れる）
        g.fillStyle = B.rgba(B.shade(leaf, -0.05 + t * 0.08));
        g.beginPath();
        g.moveTo(x, ty - th * 0.7);
        g.quadraticCurveTo(x - hw * 0.55, ty - th * 0.2, x - hw, ty + th * 0.35);
        for (let k = 0; k <= 6; k++) {
          const xx = B.lerp(x - hw, x + hw, k / 6);
          g.lineTo(xx, ty + th * (0.32 + (k % 2 ? 0.12 : 0)) - Math.sin((k / 6) * Math.PI) * th * 0.1);
        }
        g.quadraticCurveTo(x + hw * 0.55, ty - th * 0.2, x, ty - th * 0.7);
        g.fill();
        // 下側の影
        g.fillStyle = B.rgba(B.shade(leaf, -0.3), 0.6);
        g.beginPath();
        g.ellipse(x, ty + th * 0.28, hw * 0.85, th * 0.12, 0, 0, Math.PI * 2);
        g.fill();
        // 雪
        const sth = c >= 1 ? th * 0.32 * B.snowAmt(c) : th * 0.06;
        if (c >= 1 || r() < 0.7) {
          B.snowCap(g, [[x - hw * 0.88, ty + th * 0.22], [x - hw * 0.45, ty - th * 0.25], [x, ty - th * 0.58], [x + hw * 0.45, ty - th * 0.25], [x + hw * 0.88, ty + th * 0.22]], sth, r, { over: sth * 0.4, bumpy: 0.6, lit: snow, dark: snowSh, shadow: 0.4 });
        }
      }
    } else {
      // 落葉樹のシルエット
      const col = B.fogMix(B.hex('#4a3e36'), Z, c);
      g.strokeStyle = B.rgba(col);
      g.lineCap = 'round';
      const br = (x0, y0, a, L, w, d) => {
        const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L;
        g.lineWidth = w;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        if (c >= 1 && w > 0.6) {
          g.strokeStyle = B.rgba(B.fogMix([248, 250, 253], Z, c), 0.9);
          g.lineWidth = w * 0.7 * Math.abs(Math.cos(a)) * B.snowAmt(c);
          g.beginPath(); g.moveTo(x0, y0 - w * 0.5); g.lineTo(x1, y1 - w * 0.5); g.stroke();
          g.strokeStyle = B.rgba(col);
        }
        if (d > 0) {
          const n = 2 + (r() < 0.4 ? 1 : 0);
          for (let i = 0; i < n; i++) br(x1, y1, a + (r() - 0.5) * 1.3, L * (0.62 + r() * 0.2), w * 0.62, d - 1);
        }
      };
      br(x, yb, -Math.PI / 2 + (r() - 0.5) * 0.2, H * 0.36, 0.3 * u, 5);
    }
  }

  function drawFence(g, c) {
    const Z = B.LAYOUT.fence.Z;
    const u = B.upm(Z), yb = B.gy(Z), yt = B.gyh(Z, 1.5);
    const col = B.fogMix(B.hex('#46644c'), Z, c);
    const r = B.rng(5);
    // 網
    const xa = B.WORLD.x0, xb = B.WORLD.x1;
    g.save();
    g.strokeStyle = B.rgba(col, 0.5);
    g.lineWidth = 0.7;
    const step = 0.16 * u;
    g.beginPath();
    for (let x = xa - (yb - yt); x < xb; x += step) {
      g.moveTo(x, yt); g.lineTo(x + (yb - yt), yb);
      g.moveTo(x + (yb - yt), yt); g.lineTo(x, yb);
    }
    g.stroke();
    g.restore();
    if (c >= 1) {
      // 網目にはりついた雪
      const sn = B.snowAmt(c);
      for (let i = 0; i < 2600 * sn; i++) {
        const x = xa + r() * (xb - xa), y = yt + r() * (yb - yt);
        if (B.vnoise(x * 0.03, y * 0.05, 8) < 0.42 - 0.08 * c) continue;
        g.fillStyle = B.rgba(B.fogMix([246, 248, 252], Z, c), 0.75);
        g.fillRect(x, y, 1.6 + r() * 1.6, 1.2 + r());
      }
    }
    // 柱と上の手すり
    g.fillStyle = B.rgba(B.shade(col, -0.1));
    for (let X = -16; X <= 16; X += 2.5) {
      const x = B.px(X, Z);
      g.fillRect(x - 0.03 * u, yt, 0.06 * u, yb - yt);
      if (c >= 1) B.plaster(g, x - 0.03 * u, yt, x - 0.03 * u, yb, 0.05 * u * B.snowAmt(c), 0.55, r);
    }
    g.fillRect(xa, yt - 0.02 * u, xb - xa, 0.05 * u);
    if (c >= 1) {
      const th = 0.07 * u * B.snowAmt(c);
      const top = [];
      for (let x = xa; x <= xb; x += 40) top.push([x, yt - 0.02 * u]);
      B.snowCap(g, top, th, r, { over: 0, shadow: 0.6, lit: B.fogMix([250, 251, 253], Z, c), dark: B.fogMix([212, 220, 232], Z, c) });
    }
  }

  // ---------- 地面 ----------
  const SNOW_LIT = [247, 249, 252], SNOW_MID = [226, 233, 242], SNOW_SH = [186, 200, 219];

  function groundBase(g, c, bx0, bx1, by0, by1, res) {
    // 低解像度で色を計算して拡大
    const y0 = Math.max(by0, CAM.HZ + 14);
    if (y0 >= by1) return;
    const step = res;
    const gw = Math.ceil((bx1 - bx0) / step) + 2, gh = Math.ceil((by1 - y0) / step) + 2;
    const cv = B.canvas(gw, gh);
    const cx = cv.getContext('2d');
    const img = cx.createImageData(gw, gh);
    const d = img.data;
    const amp = c === 2 ? 0.55 : 1;
    const hfun = (X, Z) => B.fbm(X * 0.42, Z * 0.42, 4, 21) * amp + B.fbm(X * 1.9, Z * 1.9, 2, 22) * 0.22 * amp;
    for (let j = 0; j < gh; j++) {
      const y = y0 + j * step;
      const Z = B.Zof(y);
      const fogA = 1 - Math.exp(-Z / (c >= 1 ? 34 : 55));
      const fog = c >= 1 ? [214, 220, 228] : [200, 207, 215];
      for (let i = 0; i < gw; i++) {
        const x = bx0 + i * step;
        const X = B.Xof(x, Z);
        let col;
        if (c === 0) {
          const n1 = B.fbm(X * 0.35, Z * 0.35, 4, 3);
          const n2 = B.fbm(X * 3.0, Z * 3.0, 3, 4);
          const wet = B.smoothstep(0.52, 0.68, B.fbm(X * 0.5 + 10, Z * 0.5, 3, 5));
          col = B.mix([118, 100, 80], [150, 128, 102], n1);
          col = B.mix(col, [84, 70, 58], wet * 0.55);
          col = B.shade(col, (n2 - 0.5) * 0.25);
          // 枯れ草
          const side = Math.abs(X) / Z;
          const grass = B.smoothstep(0.5, 0.75, side + (B.fbm(X * 0.8, Z * 0.8, 3, 6) - 0.5) * 0.5) + B.smoothstep(11, 13.5, Z);
          col = B.mix(col, B.shade([160, 146, 102], (n2 - 0.5) * 0.4), B.clamp(grass, 0, 1) * 0.75);
          // うっすら雪
          const nearM = Math.exp(-((X * X) / 0.5 + ((Z - 1.4) * (Z - 1.4)) / 0.35));
          const dust = B.smoothstep(0.6, 0.7, B.fbm(X * 1.4, Z * 1.4, 4, 8) + Z / 45 + grass * 0.05 - nearM * 0.35);
          col = B.mix(col, [232, 236, 242], dust * 0.85);
        } else {
          const e = 0.04;
          const h0 = hfun(X, Z), hx = hfun(X + e, Z), hz = hfun(X, Z + e);
          const dx = (hx - h0) / e, dz = (hz - h0) / e;
          let s = 0.62 - dx * 0.55 + dz * 0.35;
          // 木の根元・植え込みのきわ
          const tr = B.LAYOUT.tree;
          const dt = Math.hypot((X - tr.X) * 1.0, (Z - tr.Z) * 1.4);
          s -= Math.max(0, 0.9 - dt) * 0.35;
          s -= B.smoothstep(13.6, 14.9, Z) * 0.25;
          s = B.clamp(s, 0, 1.2);
          col = s < 0.6 ? B.mix(SNOW_SH, SNOW_MID, s / 0.6) : B.mix(SNOW_MID, SNOW_LIT, B.clamp((s - 0.6) / 0.4, 0, 1));
          if (c === 2) col = B.mix(col, SNOW_LIT, 0.25);
          // 手前ほどわずかに青く
          col = B.mix(col, [214, 224, 238], B.smoothstep(900, 1300, y) * 0.35);
        }
        col = B.mix(col, fog, fogA);
        const k = (j * gw + i) * 4;
        d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
      }
    }
    cx.putImageData(img, 0, 0);
    g.save();
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(cv, 0, 0, gw, gh, bx0, y0, gw * step, gh * step);
    g.restore();
    // 地平線のつなぎ
    if (by0 < y0) {
      const col = c >= 1 ? [214, 220, 228] : [200, 207, 215];
      g.fillStyle = B.rgba(col);
      g.fillRect(bx0, Math.max(by0, CAM.HZ - 2), bx1 - bx0, y0 - Math.max(by0, CAM.HZ - 2) + 1);
    }
  }

  function drawLeaf(g, L, c) {
    const Z = L.Z, u = B.upm(Z);
    const x = B.px(L.X, Z), y = B.gy(Z);
    const s = L.size * u;
    const flat = Math.max(0.3, CAM.HC / Z) * (1.1 + L.curl * 0.4);
    const r = B.rng(L.seed);
    const col = B.fogMix(L.col, Z, c);
    g.save();
    g.translate(x, y);
    // 影
    g.fillStyle = 'rgba(40,28,18,0.18)';
    g.beginPath(); g.ellipse(s * 0.06, s * flat * 0.12, s * 0.4, s * flat * 0.3, 0, 0, Math.PI * 2); g.fill();
    g.scale(1, flat);
    g.rotate(L.rot);
    if (L.kind === 'ginkgo') {
      g.beginPath();
      g.moveTo(0, s * 0.45);
      g.lineTo(-s * 0.06, s * 0.1);
      g.quadraticCurveTo(-s * 0.55, -s * 0.1, -s * 0.48, -s * 0.42);
      g.quadraticCurveTo(-s * 0.1, -s * 0.62, 0, -s * 0.48);
      g.quadraticCurveTo(s * 0.1, -s * 0.62, s * 0.48, -s * 0.42);
      g.quadraticCurveTo(s * 0.55, -s * 0.1, s * 0.06, s * 0.1);
      g.closePath();
    } else {
      // 桜の葉（ふちがぎざぎざ）
      const pts = [];
      const N = 26;
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * Math.PI * 2;
        const rx = s * 0.3, ry = s * 0.55;
        let px = Math.sin(t) * rx * (1 - 0.25 * Math.cos(t));
        let py = -Math.cos(t) * ry;
        if (py < -ry * 0.75) px *= 0.6;
        const z = i % 2 ? 1 : 0.93;
        pts.push([px * z, py * (i % 2 ? 1 : 0.97)]);
      }
      g.beginPath();
      B.poly(g, pts);
    }
    const gr = g.createLinearGradient(-s * 0.4, -s * 0.5, s * 0.4, s * 0.5);
    gr.addColorStop(0, B.rgba(B.shade(col, 0.15)));
    gr.addColorStop(0.6, B.rgba(col));
    gr.addColorStop(1, B.rgba(B.shade(col, -0.3)));
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = B.rgba(B.shade(col, -0.35), 0.6);
    g.lineWidth = Math.max(0.4, s * 0.03);
    g.stroke();
    // 葉脈
    if (L.kind !== 'ginkgo' && s > 8) {
      g.strokeStyle = B.rgba(B.shade(col, 0.25), 0.55);
      g.lineWidth = Math.max(0.4, s * 0.025);
      g.beginPath(); g.moveTo(0, s * 0.62); g.lineTo(0, -s * 0.5); g.stroke();
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        const yy = k * s * 0.12;
        g.beginPath(); g.moveTo(0, yy); g.lineTo((k > 0 ? 1 : -1) * 0 + s * 0.22, yy - s * 0.12); g.stroke();
        g.beginPath(); g.moveTo(0, yy); g.lineTo(-s * 0.22, yy - s * 0.12); g.stroke();
      }
      g.strokeStyle = B.rgba(B.shade(col, -0.3));
      g.lineWidth = Math.max(0.5, s * 0.04);
      g.beginPath(); g.moveTo(0, s * 0.55); g.lineTo(s * 0.02, s * 0.78); g.stroke();
    }
    if (L.dust) {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = 'rgba(240,244,249,0.8)';
        g.beginPath(); g.arc((r() - 0.5) * s * 0.5, (r() - 0.5) * s * 0.8, s * (0.02 + r() * 0.04), 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
  }

  function drawTuft(g, t, c) {
    const Z = t.Z, u = B.upm(Z);
    const x = B.px(t.X, Z), y = B.gy(Z);
    const r = B.rng(t.seed);
    if (c >= 1 && r() < (c === 1 ? 0.45 : 0.7)) return;
    const vis = c === 0 ? 1 : c === 1 ? 0.45 : 0.3;
    g.lineCap = 'round';
    for (let i = 0; i < t.n; i++) {
      const h = t.h * u * (0.5 + r() * 0.7);
      const a = -Math.PI / 2 + (r() - 0.5) * 1.1;
      const bx = x + (r() - 0.5) * t.h * u * 0.5;
      const col = B.fogMix(B.mix([150, 130, 88], [190, 172, 126], r()), Z, c);
      g.strokeStyle = B.rgba(col);
      g.lineWidth = Math.max(0.5, 0.006 * u);
      const ex = bx + Math.cos(a) * h, ey = y + Math.sin(a) * h;
      if (c === 0) {
        g.beginPath();
        g.moveTo(bx, y);
        g.quadraticCurveTo(bx + Math.cos(a) * h * 0.6 + h * 0.15, y + Math.sin(a) * h * 0.6, ex + h * 0.2 * (r() - 0.3), ey);
        g.stroke();
      } else {
        // 雪から先だけ出ている
        const sx = B.lerp(bx, ex, 1 - vis), sy = B.lerp(y, ey, 1 - vis);
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      }
      if (c >= 1 || r() < 0.3) {
        const rr = Math.max(0.5, 0.004 * u * (c + 0.6));
        g.fillStyle = 'rgba(246,248,252,0.9)';
        g.beginPath(); g.ellipse(ex, ey + rr * 0.3, rr * 1.3, rr * 0.7, 0, Math.PI, 0); g.fill();
      }
    }
  }

  function drawPuddle(g, c) {
    if (c !== 0) return;
    const X = 1.9, Z = 3.4, u = B.upm(Z);
    const x = B.px(X, Z), y = B.gy(Z);
    const rx = 0.55 * u, ry = 0.55 * u * (CAM.HC / Z) * 1.1;
    g.save();
    g.fillStyle = 'rgba(70,56,44,0.5)';
    g.beginPath(); g.ellipse(x, y, rx * 1.12, ry * 1.25, 0, 0, Math.PI * 2); g.fill();
    const gr = g.createLinearGradient(0, y - ry, 0, y + ry);
    gr.addColorStop(0, 'rgba(128,136,146,0.95)');
    gr.addColorStop(1, 'rgba(184,190,198,0.95)');
    g.fillStyle = gr;
    const pp = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, k = 0.75 + B.vnoise(i * 0.9, 2, 3) * 0.45;
      pp.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]);
    }
    g.beginPath(); B.poly(g, B.spline(pp, true, 6)); g.fill();
    // 木の枝の映りこみ
    g.strokeStyle = 'rgba(70,60,55,0.35)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x - rx * 0.6, y - ry * 0.2); g.lineTo(x - rx * 0.1, y + ry * 0.4); g.moveTo(x - rx * 0.3, y); g.lineTo(x - rx * 0.5, y + ry * 0.5); g.stroke();
    g.restore();
  }

  function drawPebbles(g, c) {
    if (c !== 0) return;
    for (const p of GRD.pebbles) {
      const u = B.upm(p.Z);
      const x = B.px(p.X, p.Z), y = B.gy(p.Z);
      const s = p.s * u;
      const f = CAM.HC / p.Z + 0.25;
      const col = B.mix([120, 110, 100], [170, 160, 146], p.c);
      g.fillStyle = 'rgba(40,30,22,0.35)';
      g.beginPath(); g.ellipse(x + s * 0.2, y + s * f * 0.4, s, s * f * 0.9, 0, 0, Math.PI * 2); g.fill();
      const gr = g.createRadialGradient(x - s * 0.3, y - s * f * 0.5, 0, x, y, s);
      gr.addColorStop(0, B.rgba(B.shade(col, 0.3)));
      gr.addColorStop(1, B.rgba(B.shade(col, -0.25)));
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(x, y, s, s * f * 1.4, 0, 0, Math.PI * 2); g.fill();
    }
  }

  // 手前の、ぼけた雪のふくらみ
  function drawNearLumps(g, c, by1) {
    if (c === 0) return;
    const r = B.rng(77);
    for (let i = 0; i < 9; i++) {
      const x = -200 + i * 260 + r() * 120;
      const y = 1010 + r() * 90;
      const rx = 180 + r() * 160, ry = 46 + r() * 30;
      const gr = g.createRadialGradient(x - rx * 0.2, y - ry * 0.6, 4, x, y, rx);
      gr.addColorStop(0, 'rgba(252,253,255,0.55)');
      gr.addColorStop(0.6, 'rgba(236,241,248,0.25)');
      gr.addColorStop(1, 'rgba(236,241,248,0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(x, y, rx, ry * 2, 0, 0, Math.PI * 2); g.fill();
    }
  }

  B.drawBack = function (g, c, info) {
    B.backGeo();
    const bx0 = info.x0, bx1 = info.x1, by0 = info.y0, by1 = info.y1;
    // 団地・家・木
    drawApartment(g, c);
    const items = [];
    for (const h of FAR.houses) items.push({ Z: h.Z, f: () => drawHouse(g, h, c) });
    for (const t of FAR.trees) items.push({ Z: t.Z, f: () => drawFarTree(g, t, c) });
    items.sort((a, b) => b.Z - a.Z);
    for (const it of items) it.f();
    // 地面
    groundBase(g, c, bx0, bx1, by0, by1, info.res || 3);
    // 粒
    const gy0 = Math.max(by0, CAM.HZ + 20);
    if (c >= 1) {
      g.save();
      g.fillStyle = B.grainPattern(g);
      g.globalAlpha = 0.55;
      g.fillRect(bx0, gy0 + 40, bx1 - bx0, by1 - gy0 - 40);
      g.restore();
    } else {
      g.save();
      g.fillStyle = B.grainPattern(g);
      g.globalAlpha = 0.35;
      g.fillRect(bx0, gy0 + 40, bx1 - bx0, by1 - gy0 - 40);
      g.restore();
    }
    drawPebbles(g, c);
    for (const t of GRD.tufts) drawTuft(g, t, c);
    if (c === 0) for (const L of GRD.leaves) drawLeaf(g, L, c);
    drawNearLumps(g, c, by1);
    drawFence(g, c);
  };

  // 夕方の窓あかり用
  B.windowList = function () {
    B.backGeo();
    const out = [];
    for (const h of FAR.houses) {
      const wins = h.windows || windowRects(h, true);
      for (const w of wins) {
        const o = { x0: B.px(w.X0, h.Z), x1: B.px(w.X1, h.Z), y0: B.gyh(h.Z, w.h1), y1: B.gyh(h.Z, w.h0), warm: w.warm, Z: h.Z, vis: 1 };
        // 手前の針葉樹にかくれる窓
        const cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2;
        for (const t of FAR.trees) {
          if (!t.ever || t.Z >= h.Z) continue;
          const u = B.upm(t.Z), x = B.px(t.X, t.Z), yb = B.gy(t.Z), H = t.h * u;
          const f = (yb - cy) / H;
          if (f < 0 || f > 0.95) continue;
          const tt = B.clamp((f - 0.12) / 0.8, 0, 1);
          const hw = H * (0.3 * (1 - tt) + 0.05) * 1.05;
          if (Math.abs(cx - x) < hw) o.vis = 0;
        }
        out.push(o);
      }
    }
    return out;
  };
})();
