'use strict';
// ---------------------------------------------------------------
//  まち：道路網・区画・家（近くは3D、遠くは地面テクスチャ）
// ---------------------------------------------------------------
const Town = (function () {
  const RW = 4.5;
  function xRoadZ(k) { return 7.55 + 41 * k + ((k >= 2 || k <= -2) ? (hash1(k * 7.31 + 0.5) - 0.5) * 10 : 0); }
  function zRoadX(j) { return -28.75 + 49.5 * j + ((j >= 2 || j <= -2) ? (hash1(j * 3.17 + 9.1) - 0.5) * 12 : 0); }
  function findK(z) { let k = Math.floor((z - 7.55) / 41); for (let t = 0; t < 4; t++) { if (z < xRoadZ(k)) k--; else if (z >= xRoadZ(k + 1)) k++; else break; } return k; }
  function findJ(x) { let j = Math.floor((x + 28.75) / 49.5); for (let t = 0; t < 4; t++) { if (x < zRoadX(j)) j--; else if (x >= zRoadX(j + 1)) j++; else break; } return j; }
  function riverZ(x) { return 1250 + 160 * Math.sin(x / 620 + 0.7) + 70 * Math.sin(x / 233 + 2.1); }
  function railZ(x) { return 395 + 25 * Math.sin(x / 900); }

  // 遠くの特別な場所
  const SPECIALS = [
    { kind: 'school', x0: 150, x1: 300, z0: 560, z1: 660 },
    { kind: 'park', x0: -340, x1: -205, z0: 250, z1: 345 },
    { kind: 'store', x0: 420, x1: 560, z0: 175, z1: 265 },
    { kind: 'shrine', x0: -130, x1: -50, z0: 820, z1: 905 },
    { kind: 'danchi', x0: -680, x1: -450, z0: 520, z1: 720 },
    { kind: 'school', x0: -880, x1: -740, z0: 980, z1: 1080 },
  ];

  const WALLS = [[238, 233, 222], [224, 216, 200], [246, 243, 236], [208, 202, 190], [232, 224, 208], [190, 176, 156], [222, 228, 232], [204, 190, 164], [240, 236, 228], [214, 206, 196]];
  const ROOFS = [[74, 78, 86], [60, 74, 98], [106, 76, 60], [54, 54, 58], [132, 86, 62], [124, 130, 138], [86, 98, 82], [148, 72, 56], [92, 92, 98]];
  const CARS = [[240, 240, 240], [196, 200, 206], [40, 42, 48], [62, 90, 150], [176, 40, 40], [228, 228, 222], [120, 124, 128]];

  const useCache = new Map();
  function blockUse(k, j) {
    const key = k * 100003 + j;
    let u = useCache.get(key);
    if (u === undefined) { u = computeUse(k, j); useCache.set(key, u); }
    return u;
  }
  function computeUse(k, j) {
    if (k === 0 && j === 0) return 'field';
    if (k === -1 && j === 0) return 'home';
    if (k >= -1 && k <= 2 && j >= -2 && j <= 1) return 'urban';
    const zA = xRoadZ(k), zB = xRoadZ(k + 1), xA = zRoadX(j), xB = zRoadX(j + 1);
    const cx = (xA + xB) / 2, cz = (zA + zB) / 2;
    if (Math.abs(cz - riverZ(cx)) < 82) return 'river';
    if (Math.abs(cz - railZ(cx)) < 21) return 'rail';
    for (const sp of SPECIALS) if (cx > sp.x0 - 20 && cx < sp.x1 + 20 && cz > sp.z0 - 20 && cz < sp.z1 + 20) return 'special';
    const d = Math.hypot(cx * 0.85, cz - 650);
    const n = fbm2(cx / 900 + 3, cz / 900 - 1, 3);
    if (d > 1500 + 1300 * n) return n > 0.57 ? 'forest' : (hash2(k * 0.71, j * 1.37) < 0.06 ? 'hamlet' : 'paddy');
    const h = hash2(k * 1.31 + 0.2, j * 2.77 + 0.9);
    if (h < 0.035) return 'park';
    if (h < 0.06) return 'parking';
    if (h < 0.08) return 'fieldb';
    if (h < 0.11 && d < 1000) return 'mansion';
    return 'urban';
  }
  function isBuilt(u) { return u === 'urban' || u === 'home' || u === 'field' || u === 'park' || u === 'parking' || u === 'fieldb' || u === 'mansion' || u === 'special' || u === 'rail'; }

  // ---------- 区画と家（決定的に生成） ----------
  const lotCache = new Map();
  function blockLots(k, j) {
    const key = k * 100003 + j;
    let L = lotCache.get(key);
    if (L) return L;
    L = [];
    const zA = xRoadZ(k) + RW / 2, zB = xRoadZ(k + 1) - RW / 2, xA = zRoadX(j) + RW / 2, xB = zRoadX(j + 1) - RW / 2;
    const rng = rngOf(((k + 700) * 7919 + (j + 700) * 104729) >>> 0);
    const depth = zB - zA;
    const rows = depth > 26 ? 2 : 1;
    for (let r = 0; r < rows; r++) {
      const lz0 = rows === 2 ? (r === 0 ? zA : zA + depth / 2) : zA;
      const lz1 = rows === 2 ? (r === 0 ? zA + depth / 2 : zB) : zB;
      const facing = r === 0 ? -1 : 1;
      let x = xA;
      while (x < xB - 6) {
        let w = 9.5 + rng() * 4;
        if (xB - (x + w) < 7.5) w = xB - x;
        L.push(makeLot(rng, x, x + w, lz0, lz1, facing));
        x += w;
      }
    }
    lotCache.set(key, L);
    return L;
  }
  function makeLot(rng, x0, x1, z0, z1, facing) {
    const t = rng();
    const lot = { x0, x1, z0, z1, facing, type: t < 0.84 ? 'house' : t < 0.89 ? 'parking' : t < 0.95 ? 'garden' : 'apt' };
    const lw = x1 - x0, ld = z1 - z0;
    lot.ground = rng() < 0.5 ? [118, 140, 88] : [176, 170, 156];
    if (lot.type === 'house' || lot.type === 'apt') {
      const apt = lot.type === 'apt';
      const hw = Math.min(lw - 1.8, apt ? lw - 2 : 7 + rng() * 2.8);
      const hd = Math.min(ld - 4.5, apt ? ld - 5 : 7 + rng() * 2.4);
      const setback = 2.0 + rng() * 1.4;
      const left = rng() < 0.5;
      const hx0 = left ? x0 + 0.8 : x1 - 0.8 - hw;
      const hz0 = facing < 0 ? z0 + setback : z1 - setback - hd;
      const floors = apt ? 3 : (rng() < 0.86 ? 2 : 1);
      const flat = apt || rng() < 0.07;
      lot.house = {
        x0: hx0, x1: hx0 + hw, z0: hz0, z1: hz0 + hd, h: floors * 2.85 + 0.35, roofH: flat ? 0 : 1.3 + rng() * 1.1,
        ridge: rng() < 0.55 ? 'x' : 'z', wall: WALLS[(rng() * WALLS.length) | 0], roof: flat ? [150, 150, 150] : ROOFS[(rng() * ROOFS.length) | 0],
        floors, flat, seed: (rng() * 100000) | 0, balcony: !apt && floors === 2 && rng() < 0.6, apt,
      };
      const gap = lw - hw - 1.6;
      if (gap > 2.6 && rng() < 0.75) {
        const cxm = left ? (hx0 + hw + 0.8 + (x1 - (hx0 + hw + 0.8)) / 2) : (x0 + (hx0 - 0.8 - x0) / 2 + 0.4);
        const cz = facing < 0 ? z0 + 2.6 + 0.2 : z1 - 2.6 - 0.2;
        lot.car = { x: cxm, z: cz, col: CARS[(rng() * CARS.length) | 0], rot: 'z' };
        lot.drive = { x0: cxm - 1.5, x1: cxm + 1.5 };
      }
      if (rng() < 0.5) {
        const tx = left ? x1 - 1.6 : x0 + 1.6;
        const tz = facing < 0 ? z1 - 2.0 : z0 + 2.0;
        lot.tree = { x: tx, z: tz, h: 3 + rng() * 3.5, r: 1.1 + rng() * 1.3, v: (rng() * 3) | 0 };
      }
      lot.bwall = rng() < 0.72;
    } else if (lot.type === 'parking') {
      lot.ground = [150, 150, 148];
      lot.cars = [];
      const n = Math.floor((lw - 1) / 2.6);
      for (let i = 0; i < n; i++) if (rng() < 0.6) lot.cars.push({ x: x0 + 1.4 + i * 2.6, z: facing < 0 ? z0 + 3 : z1 - 3, col: CARS[(rng() * CARS.length) | 0], rot: 'z' });
    } else {
      lot.ground = [112, 138, 80];
      if (rng() < 0.8) lot.tree = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, h: 4 + rng() * 3, r: 1.6 + rng() * 1.4, v: (rng() * 3) | 0 };
    }
    return lot;
  }

  // ---------- 木の樹冠スプライト ----------
  const crowns = [];
  function makeCrown(base, seed) {
    const S = 160, c = makeCanvas(S, S), g = c.getContext('2d');
    const rng = rngOf(seed);
    const dark = scalec(base, 0.55), light = mixc(base, [235, 245, 170], 0.35);
    // 全体の丸み
    let grd = g.createRadialGradient(S * 0.4, S * 0.38, S * 0.05, S * 0.5, S * 0.52, S * 0.48);
    grd.addColorStop(0, cs(mixc(base, light, 0.5))); grd.addColorStop(0.7, cs(base)); grd.addColorStop(1, cs(dark));
    g.fillStyle = grd;
    g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = i / 24 * TAU, rr = S * (0.42 + 0.05 * Math.sin(a * 5 + seed) + 0.03 * Math.sin(a * 9));
      const x = S / 2 + Math.cos(a) * rr, y = S * 0.52 + Math.sin(a) * rr * 0.95;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.fill();
    // 葉のかたまり
    for (let i = 0; i < 70; i++) {
      const a = rng() * TAU, rr = Math.sqrt(rng()) * S * 0.4;
      const x = S / 2 + Math.cos(a) * rr, y = S * 0.52 + Math.sin(a) * rr * 0.95;
      const lit = sat(0.55 - (x - S / 2) / S * 0.9 - (y - S / 2) / S * 0.9 + (rng() - 0.5) * 0.3);
      const col = lit > 0.5 ? mixc(base, light, (lit - 0.5) * 1.6) : mixc(dark, base, lit * 2);
      g.fillStyle = cs(col, 0.85);
      g.beginPath(); g.arc(x, y, S * (0.035 + rng() * 0.05), 0, TAU); g.fill();
    }
    return c;
  }

  // ---------- 近く（3D）のオブジェクト ----------
  const ZONE = { x0: -80, x1: 75, z0: 4, z1: 140 };
  const near = { houses: [], trees: [], cars: [], walls: [], poles: [], wires: [], lots: [], sheds: [] };
  function inZone(x, z) { return x > ZONE.x0 && x < ZONE.x1 && z > ZONE.z0 && z < ZONE.z1; }

  function buildNear() {
    for (let k = 0; k <= 2; k++) for (let j = -2; j <= 1; j++) {
      const u = blockUse(k, j);
      if (u === 'field') continue;
      for (const lot of blockLots(k, j)) {
        if (!inZone((lot.x0 + lot.x1) / 2, (lot.z0 + lot.z1) / 2)) continue;
        near.lots.push(lot);
        if (lot.house) near.houses.push(lot.house);
        if (lot.tree) near.trees.push(lot.tree);
        if (lot.car) near.cars.push(lot.car);
        if (lot.cars) for (const c of lot.cars) near.cars.push(c);
        if (lot.bwall && lot.house) {
          const zf = lot.facing < 0 ? lot.z0 + 0.1 : lot.z1 - 0.1;
          const segs = lot.drive ? [[lot.x0, lot.drive.x0], [lot.drive.x1, lot.x1]] : [[lot.x0, lot.x0 + (lot.x1 - lot.x0) * 0.42], [lot.x0 + (lot.x1 - lot.x0) * 0.58, lot.x1]];
          for (const s of segs) if (s[1] - s[0] > 0.6) near.walls.push({ x0: s[0], x1: s[1], z: zf, h: 1.15, n: lot.facing });
        }
      }
    }
    // 畑の物置
    near.sheds.push({ x0: 12.5, x1: 15.0, z0: 39.5, z1: 41.6, h: 2.1, wall: [150, 160, 150], roof: [120, 128, 120] });
    // 電柱と電線（道路ぞい）
    for (let k = 0; k <= 2; k++) {
      const zc = xRoadZ(k) + 2.75;
      const poles = [];
      for (let x = -76 + (k * 11 % 17); x < 74; x += 31) {
        const px = (k === 0 && Math.abs(x - 7) < 14) ? 7.2 : x;
        const p = { x: px, z: zc, h: 10.4, tr: hash1(px * 0.37 + k) < 0.35 };
        poles.push(p); near.poles.push(p);
      }
      for (let i = 0; i + 1 < poles.length; i++) {
        const a = poles[i], b = poles[i + 1];
        for (const w of [[9.75, -0.65, 0.5, 1], [9.75, 0, 0.45, 1], [9.75, 0.65, 0.5, 1], [6.3, 0.1, 0.7, 2.2], [5.6, 0.1, 0.8, 1.6]]) {
          near.wires.push({ ax: a.x, bx: b.x, z: a.z + w[1], y: w[0], sag: w[2], w: w[3] });
        }
      }
    }
    // 遠景のスカイラインに少し高い建物
    near.houses.push({ x0: -70, x1: -40, z0: 168, z1: 180, h: 15.5, roofH: 0, ridge: 'x', wall: [226, 222, 214], roof: [150, 150, 150], floors: 5, flat: true, seed: 77, apt: true, far: true });
    near.houses.push({ x0: 38, x1: 62, z0: 205, z1: 216, h: 18.5, roofH: 0, ridge: 'x', wall: [214, 214, 210], roof: [150, 150, 150], floors: 6, flat: true, seed: 91, apt: true, far: true });
  }

  // ---------- 3D描画のヘルパー ----------
  function quad(ctx, a, b, c, d, col) { return fillPoly(ctx, [a, b, c, d], col); }
  function facing(nx, ny, nz, px, py, pz) { return nx * (Cam.x - px) + ny * (Cam.y - py) + nz * (Cam.z - pz) > 0; }

  function drawHouse(ctx, hs, time) {
    const { x0, x1, z0, z1, h } = hs;
    const dep = depthOf((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    const hz = hazeAmount(dep, Cam.y);
    const wallC = (n) => cs(mixc(shadeCol(hs.wall, n, 0.6), HAZE, hz));
    const lod = dep < 95 ? 2 : dep < (hs.apt ? 420 : 220) ? 1 : 0;
    const rf = hs.roofH, o = hs.flat ? 0.1 : 0.42;
    const xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
    // 壁
    const faces = [];
    if (Cam.z < z0) faces.push(['f', [[x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0]], [0, 0, -1]]);
    if (Cam.z > z1) faces.push(['b', [[x1, 0, z1], [x0, 0, z1], [x0, h, z1], [x1, h, z1]], [0, 0, 1]]);
    if (Cam.x < x0) faces.push(['l', [[x0, 0, z1], [x0, 0, z0], [x0, h, z0], [x0, h, z1]], [-1, 0, 0]]);
    if (Cam.x > x1) faces.push(['r', [[x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h, z0]], [1, 0, 0]]);
    for (const f of faces) {
      const pts = f[1].slice();
      if (!hs.flat) {
        if (hs.ridge === 'x' && (f[0] === 'l' || f[0] === 'r')) pts.splice(3, 0, [f[0] === 'l' ? x0 : x1, h + rf, zc]);
        if (hs.ridge === 'z' && (f[0] === 'f' || f[0] === 'b')) pts.splice(3, 0, [xc, h + rf, f[0] === 'f' ? z0 : z1]);
      }
      fillPoly(ctx, pts, wallC(f[2]));
      if (lod >= 1) drawWindows(ctx, hs, f[0], hz, lod);
    }
    // 屋根
    if (hs.flat) {
      if (Cam.y > h) {
        fillPoly(ctx, [[x0 - o, h, z0 - o], [x1 + o, h, z0 - o], [x1 + o, h, z1 + o], [x0 - o, h, z1 + o]], cs(mixc(shadeCol(hs.roof, [0, 1, 0], 0.6), HAZE, hz)));
      }
      // パラペット
      fillPoly(ctx, [[x0 - o, h, z0 - o], [x1 + o, h, z0 - o], [x1 + o, h + 0.6, z0 - o], [x0 - o, h + 0.6, z0 - o]], cs(mixc(scalec(hs.wall, 0.9), HAZE, hz)));
    } else {
      const planes = [];
      if (hs.ridge === 'x') {
        const half = (z1 - z0) / 2, sl = rf / half, ye = h - o * sl;
        const nA = norm3(0, half, -rf), nB = norm3(0, half, rf);
        planes.push([[[x0 - o, ye, z0 - o], [x1 + o, ye, z0 - o], [x1 + o, h + rf, zc], [x0 - o, h + rf, zc]], nA]);
        planes.push([[[x1 + o, ye, z1 + o], [x0 - o, ye, z1 + o], [x0 - o, h + rf, zc], [x1 + o, h + rf, zc]], nB]);
      } else {
        const half = (x1 - x0) / 2, sl = rf / half, ye = h - o * sl;
        const nA = norm3(-rf, half, 0), nB = norm3(rf, half, 0);
        planes.push([[[x0 - o, ye, z1 + o], [x0 - o, ye, z0 - o], [xc, h + rf, z0 - o], [xc, h + rf, z1 + o]], nA]);
        planes.push([[[x1 + o, ye, z0 - o], [x1 + o, ye, z1 + o], [xc, h + rf, z1 + o], [xc, h + rf, z0 - o]], nB]);
      }
      const vis = planes.filter(p => { const q = p[0][0]; return facing(p[1][0], p[1][1], p[1][2], q[0], q[1], q[2]); });
      vis.sort((a, b) => depthOf(...centroid(b[0])) - depthOf(...centroid(a[0])));
      for (const p of vis) {
        const col = mixc(shadeCol(hs.roof, p[1], 0.55), HAZE, hz);
        const sp = fillPoly(ctx, p[0], cs(col));
        if (sp && lod >= 2) {
          // 瓦の筋
          ctx.save(); tracePoly(ctx, sp); ctx.clip();
          ctx.strokeStyle = cs(scalec(col, 0.82), 0.5); ctx.lineWidth = 1;
          const a = p[0][0], b = p[0][1], c = p[0][2], d = p[0][3];
          const N = 9;
          ctx.beginPath();
          for (let i = 1; i < N; i++) {
            const t = i / N;
            proj(lerp(a[0], d[0], t), lerp(a[1], d[1], t), lerp(a[2], d[2], t));
            const sx = _P.x, sy = _P.y;
            proj(lerp(b[0], c[0], t), lerp(b[1], c[1], t), lerp(b[2], c[2], t));
            ctx.moveTo(sx, sy); ctx.lineTo(_P.x, _P.y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    if (hs.balcony && lod >= 1 && faces.some(f => f[0] === 'f' || f[0] === 'b')) drawBalcony(ctx, hs, hz, time);
  }
  function norm3(x, y, z) { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }
  function centroid(pts) { let x = 0, y = 0, z = 0; for (const p of pts) { x += p[0]; y += p[1]; z += p[2]; } const n = pts.length; return [x / n, y / n, z / n]; }

  function drawWindows(ctx, hs, face, hz, lod) {
    const rng = rngOf(hs.seed * 13 + face.charCodeAt(0));
    const { x0, x1, z0, z1 } = hs;
    const along = (face === 'f' || face === 'b');
    const len = along ? x1 - x0 : z1 - z0;
    const eps = 0.04;
    const glassBase = mixc([118, 148, 172], HAZE, hz);
    const frame = cs(mixc([214, 216, 218], HAZE, hz));
    for (let fl = 0; fl < hs.floors; fl++) {
      const n = Math.max(1, Math.floor(len / (hs.apt ? 2.6 : 3.3)));
      for (let i = 0; i < n; i++) {
        if (!hs.apt && rng() < 0.22) continue;
        const big = fl === 0 && !hs.apt && rng() < 0.5;
        const ww = hs.apt ? 1.5 : big ? 1.7 : 0.9 + rng() * 0.7;
        const wh = big ? 1.9 : hs.apt ? 1.4 : 1.0 + rng() * 0.35;
        const c = (i + 0.5) / n * len;
        const ya = fl * 2.85 + (big ? 0.25 : 0.95), yb = ya + wh;
        let A, B, C, D;
        if (face === 'f') { const x = x0 + c; A = [x - ww / 2, ya, z0 - eps]; B = [x + ww / 2, ya, z0 - eps]; C = [x + ww / 2, yb, z0 - eps]; D = [x - ww / 2, yb, z0 - eps]; }
        else if (face === 'b') { const x = x1 - c; A = [x + ww / 2, ya, z1 + eps]; B = [x - ww / 2, ya, z1 + eps]; C = [x - ww / 2, yb, z1 + eps]; D = [x + ww / 2, yb, z1 + eps]; }
        else if (face === 'l') { const z = z1 - c; A = [x0 - eps, ya, z + ww / 2]; B = [x0 - eps, ya, z - ww / 2]; C = [x0 - eps, yb, z - ww / 2]; D = [x0 - eps, yb, z + ww / 2]; }
        else { const z = z0 + c; A = [x1 + eps, ya, z - ww / 2]; B = [x1 + eps, ya, z + ww / 2]; C = [x1 + eps, yb, z + ww / 2]; D = [x1 + eps, yb, z - ww / 2]; }
        const sp = polyScreen([A, B, C, D]);
        if (sp.length < 3) continue;
        tracePoly(ctx, sp);
        const top = Math.min(sp[2][1], sp[3][1]), bot = Math.max(sp[0][1], sp[1][1]);
        if (lod >= 2 && bot - top > 4) {
          const g = ctx.createLinearGradient(0, top, 0, bot);
          g.addColorStop(0, cs(mixc(glassBase, [215, 232, 245], 0.55)));
          g.addColorStop(0.45, cs(glassBase));
          g.addColorStop(1, cs(scalec(glassBase, 0.62)));
          ctx.fillStyle = g;
        } else ctx.fillStyle = cs(glassBase);
        ctx.fill();
        if (lod >= 2) {
          if (rng() < 0.55) { // カーテン
            const k = rng() < 0.5 ? 0.3 : 0.45;
            const L = [lerp(A[0], B[0], 0), lerp(A[1], C[1], 0), lerp(A[2], B[2], 0)];
            const cur = [[A[0], A[1], A[2]], [lerp(A[0], B[0], k), A[1], lerp(A[2], B[2], k)], [lerp(D[0], C[0], k), D[1], lerp(D[2], C[2], k)], [D[0], D[1], D[2]]];
            fillPoly(ctx, cur, cs(mixc(rng() < 0.5 ? [236, 228, 206] : [226, 232, 236], HAZE, hz), 0.9));
          }
          ctx.strokeStyle = frame; ctx.lineWidth = Math.max(1, 0.06 * Cam.F / Math.max(3, depthOf(A[0], A[1], A[2])));
          tracePoly(ctx, sp); ctx.stroke();
        }
      }
    }
  }

  const LAUNDRY = [[250, 250, 250], [120, 170, 220], [250, 190, 200], [255, 230, 120], [160, 210, 170], [230, 120, 100]];
  function drawBalcony(ctx, hs, hz, time) {
    const rng = rngOf(hs.seed + 5);
    const front = Cam.z < hs.z0;
    const zf = front ? hs.z0 - 0.95 : hs.z1 + 0.95, zw = front ? hs.z0 : hs.z1;
    const w = (hs.x1 - hs.x0) * (0.45 + rng() * 0.3);
    const bx0 = hs.x0 + 0.3 + rng() * ((hs.x1 - hs.x0) - w - 0.6), bx1 = bx0 + w;
    const y0 = 2.95, y1 = 3.95;
    // 洗濯物
    const n = 2 + ((rng() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const cx = bx0 + (i + 0.5) / n * w, ww = 0.5 + rng() * 0.3, hh = 0.6 + rng() * 0.4;
      const sw = Math.sin(time * 1.6 + i * 1.7 + hs.seed) * 0.08;
      const zz = lerp(zw, zf, 0.5);
      fillPoly(ctx, [[cx - ww / 2, 5.2 - hh, zz + sw], [cx + ww / 2, 5.2 - hh, zz + sw], [cx + ww / 2, 5.2, zz], [cx - ww / 2, 5.2, zz]], cs(mixc(scalec(LAUNDRY[(rng() * LAUNDRY.length) | 0], 0.95), HAZE, hz)));
    }
    const railC = cs(mixc(shadeCol([228, 228, 226], [0, 0, front ? -1 : 1], 0.65), HAZE, hz));
    const sideC = cs(mixc(shadeCol([210, 210, 208], [-1, 0, 0], 0.6), HAZE, hz));
    if (Cam.x < bx0) fillPoly(ctx, [[bx0, y0, zw], [bx0, y0, zf], [bx0, y1, zf], [bx0, y1, zw]], sideC);
    if (Cam.x > bx1) fillPoly(ctx, [[bx1, y0, zf], [bx1, y0, zw], [bx1, y1, zw], [bx1, y1, zf]], sideC);
    if (Cam.y > y1) fillPoly(ctx, [[bx0, y1, zf], [bx1, y1, zf], [bx1, y1, zw], [bx0, y1, zw]], cs(mixc([190, 190, 188], HAZE, hz)));
    fillPoly(ctx, [[bx0, y0 - 0.15, zf], [bx1, y0 - 0.15, zf], [bx1, y1, zf], [bx0, y1, zf]], railC);
  }

  function drawBox(ctx, x0, x1, y0, y1, z0, z1, col, hz, topCol) {
    if (Cam.z < z0) fillPoly(ctx, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], cs(mixc(shadeCol(col, [0, 0, -1]), HAZE, hz)));
    if (Cam.z > z1) fillPoly(ctx, [[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]], cs(mixc(shadeCol(col, [0, 0, 1]), HAZE, hz)));
    if (Cam.x < x0) fillPoly(ctx, [[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], cs(mixc(shadeCol(col, [-1, 0, 0]), HAZE, hz)));
    if (Cam.x > x1) fillPoly(ctx, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], cs(mixc(shadeCol(col, [1, 0, 0]), HAZE, hz)));
    if (Cam.y > y1) fillPoly(ctx, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], cs(mixc(shadeCol(topCol || col, [0, 1, 0]), HAZE, hz)));
  }
  function drawCar(ctx, c) {
    const dep = depthOf(c.x, 0.7, c.z);
    if (dep > 160) return;
    const hz = hazeAmount(dep, Cam.y);
    const L = 4.1, Wd = 1.7;
    const x0 = c.x - Wd / 2, x1 = c.x + Wd / 2, z0 = c.z - L / 2, z1 = c.z + L / 2;
    drawBox(ctx, x0, x1, 0.18, 0.85, z0, z1, c.col, hz);
    drawBox(ctx, x0 + 0.12, x1 - 0.12, 0.85, 1.42, z0 + 0.9, z1 - 0.6, [70, 82, 96], hz, c.col);
  }
  function drawBWall(ctx, w) {
    const dep = depthOf((w.x0 + w.x1) / 2, 0.5, w.z);
    if (dep > 140) return;
    const hz = hazeAmount(dep, Cam.y);
    const n = [0, 0, w.n];
    if (facing(0, 0, w.n, w.x0, 0, w.z)) fillPoly(ctx, [[w.x0, 0, w.z], [w.x1, 0, w.z], [w.x1, w.h, w.z], [w.x0, w.h, w.z]], cs(mixc(shadeCol([178, 176, 168], n, 0.6), HAZE, hz)));
    if (Cam.y > w.h) fillPoly(ctx, [[w.x0, w.h, w.z - 0.08], [w.x1, w.h, w.z - 0.08], [w.x1, w.h, w.z + 0.08], [w.x0, w.h, w.z + 0.08]], cs(mixc([196, 194, 188], HAZE, hz)));
  }
  function drawTree(ctx, t, time) {
    const dep = depthOf(t.x, t.h * 0.6, t.z);
    if (dep < 1) return;
    const hz = hazeAmount(dep, Cam.y);
    proj(t.x, 0, t.z); const bx = _P.x, by = _P.y, s = _P.s;
    const cy = t.h - t.r * 0.8;
    proj(t.x, cy, t.z); const tx = _P.x, ty = _P.y;
    ctx.strokeStyle = cs(mixc([96, 74, 56], HAZE, hz)); ctx.lineWidth = Math.max(1, 0.22 * s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
    proj(t.x + Math.sin(time * 0.8 + t.x) * 0.05, t.h - t.r, t.z);
    const r = t.r * _P.s * 1.08;
    if (r < 0.6) return;
    ctx.globalAlpha = 1 - hz * 0.9;
    ctx.drawImage(crowns[t.v], _P.x - r, _P.y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function drawPole(ctx, p) {
    const dep = depthOf(p.x, 5, p.z);
    if (dep < 1) return;
    const hz = hazeAmount(dep, Cam.y);
    proj(p.x, 0, p.z); const bx = _P.x, by = _P.y, s = _P.s;
    proj(p.x, p.h, p.z); const tx = _P.x, ty = _P.y;
    const w = Math.max(1.2, 0.3 * s);
    const g = ctx.createLinearGradient(bx - w / 2, 0, bx + w / 2, 0);
    g.addColorStop(0, cs(mixc([214, 212, 204], HAZE, hz))); g.addColorStop(0.5, cs(mixc([176, 174, 168], HAZE, hz))); g.addColorStop(1, cs(mixc([118, 118, 116], HAZE, hz)));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(bx - w / 2, by); ctx.lineTo(bx + w / 2, by); ctx.lineTo(tx + w * 0.3, ty); ctx.lineTo(tx - w * 0.3, ty); ctx.closePath(); ctx.fill();
    // 腕木
    ctx.strokeStyle = cs(mixc([98, 98, 98], HAZE, hz)); ctx.lineWidth = Math.max(1, 0.1 * s);
    proj(p.x, 9.75, p.z - 0.8); const a1 = [_P.x, _P.y]; proj(p.x, 9.75, p.z + 0.8);
    ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(_P.x, _P.y); ctx.stroke();
    if (p.tr) { // 変圧器
      proj(p.x - 0.42, 7.6, p.z); const r = 0.28 * _P.s;
      ctx.fillStyle = cs(mixc([150, 154, 158], HAZE, hz));
      ctx.fillRect(_P.x - r, _P.y - r * 2.4, r * 2, r * 2.6);
    }
  }
  function drawWire(ctx, w) {
    const N = 10;
    ctx.beginPath();
    let ok = false;
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = lerp(w.ax, w.bx, t), y = w.y - w.sag * 4 * t * (1 - t);
      proj(x, y, w.z);
      if (_P.z < 0.5) { ok = false; continue; }
      if (!ok) { ctx.moveTo(_P.x, _P.y); ok = true; } else ctx.lineTo(_P.x, _P.y);
    }
    proj((w.ax + w.bx) / 2, w.y, w.z);
    ctx.lineWidth = Math.max(0.7, 0.025 * w.w * _P.s);
    ctx.strokeStyle = 'rgba(40,42,46,0.85)';
    ctx.stroke();
  }

  // 近景の地面（道路・区画・畑）
  function drawNearGround(ctx, time) {
    // 区画全体の土台
    groundRect(ctx, ZONE.x0 - 20, ZONE.z0, ZONE.x1 + 20, ZONE.z1, cs(mixc([132, 140, 116], HAZE, hazeAmount(60, Cam.y))));
    // 区画
    for (const lot of near.lots) {
      const dep = depthOf((lot.x0 + lot.x1) / 2, 0, (lot.z0 + lot.z1) / 2);
      const hz = hazeAmount(dep, Cam.y);
      groundRect(ctx, lot.x0 + 0.15, lot.z0 + 0.15, lot.x1 - 0.15, lot.z1 - 0.15, cs(mixc(lot.ground, HAZE, hz)));
      if (lot.drive) {
        const za = lot.facing < 0 ? lot.z0 : lot.z0 + (lot.z1 - lot.z0) * 0.55;
        const zb = lot.facing < 0 ? lot.z0 + (lot.z1 - lot.z0) * 0.45 : lot.z1;
        groundRect(ctx, lot.drive.x0, za, lot.drive.x1, zb, cs(mixc([188, 184, 174], HAZE, hz)));
      }
      if (lot.type === 'parking') {
        ctx.strokeStyle = cs(mixc([235, 235, 230], HAZE, hz)); ctx.lineWidth = 1;
        for (let x = lot.x0 + 0.1; x < lot.x1; x += 2.6) {
          proj(x, 0, lot.facing < 0 ? lot.z0 + 0.5 : lot.z1 - 0.5); const a = [_P.x, _P.y];
          proj(x, 0, lot.facing < 0 ? lot.z0 + 5.2 : lot.z1 - 5.2);
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(_P.x, _P.y); ctx.stroke();
        }
      }
    }
    // 畑
    const fx0 = zRoadX(0) + RW / 2, fx1 = zRoadX(1) - RW / 2, fz0 = xRoadZ(0) + RW / 2, fz1 = xRoadZ(1) - RW / 2;
    groundRect(ctx, fx0, fz0, fx1, fz1, cs([142, 112, 82]));
    let row = 0;
    for (let z = fz0 + 1.2; z < fz1 - 3.5; z += 1.15) {
      const sec = Math.floor((z - fz0) / 9);
      const col = sec % 3 === 0 ? [96, 150, 70] : sec % 3 === 1 ? [128, 168, 84] : [84, 128, 64];
      const dep = depthOf(0, 0, z);
      const hz = hazeAmount(dep, Cam.y);
      groundRect(ctx, fx0 + 1.5, z, fx1 - 6 - (row % 4), z + 0.32, cs(mixc([160, 128, 94], HAZE, hz)));
      groundRect(ctx, fx0 + 1.6, z + 0.36, fx1 - 6.2 - (row % 4), z + 0.78, cs(mixc(col, HAZE, hz)));
      row++;
    }
    // 道路
    for (let k = 0; k <= 3; k++) {
      const zc = xRoadZ(k);
      groundRect(ctx, ZONE.x0 - 20, zc - RW / 2, ZONE.x1 + 20, zc + RW / 2, cs(mixc([96, 98, 102], HAZE, hazeAmount(depthOf(0, 0, zc), Cam.y))));
      const wl = cs(mixc([228, 228, 222], HAZE, hazeAmount(depthOf(0, 0, zc), Cam.y)));
      groundRect(ctx, ZONE.x0 - 20, zc - RW / 2 + 0.25, ZONE.x1 + 20, zc - RW / 2 + 0.37, wl);
      groundRect(ctx, ZONE.x0 - 20, zc + RW / 2 - 0.37, ZONE.x1 + 20, zc + RW / 2 - 0.25, wl);
    }
    for (let j = -2; j <= 2; j++) {
      const xc = zRoadX(j);
      groundRect(ctx, xc - RW / 2, ZONE.z0 + 1, xc + RW / 2, ZONE.z1, cs(mixc([98, 100, 104], HAZE, hazeAmount(60, Cam.y))));
    }
    // 影
    ctx.fillStyle = 'rgba(30,40,30,0.26)';
    for (const hs of near.houses) {
      const top = hs.h + (hs.flat ? 0.6 : hs.roofH * 0.6);
      const pts = [];
      for (const p of [[hs.x0, hs.z0], [hs.x1, hs.z0], [hs.x1, hs.z1], [hs.x0, hs.z1]]) { pts.push(p); pts.push([p[0] + SHADOW_DX * top, p[1] + SHADOW_DZ * top]); }
      const hull = convexHull(pts);
      const sp = polyScreen(hull.map(p => [p[0], 0, p[1]]));
      if (sp.length >= 3) { tracePoly(ctx, sp); ctx.fill(); }
    }
    for (const t of near.trees) {
      const cx = t.x + SHADOW_DX * (t.h - t.r), cz = t.z + SHADOW_DZ * (t.h - t.r);
      const pts = [];
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pts.push([cx + Math.cos(a) * t.r * 1.1, 0, cz + Math.sin(a) * t.r]); }
      const sp = polyScreen(pts);
      if (sp.length >= 3) { tracePoly(ctx, sp); ctx.fill(); }
    }
  }

  // 近景の立体物を返す（描画順ソート用）
  function collectNear(list, time) {
    for (const h of near.houses) list.push({ d: depthOf((h.x0 + h.x1) / 2, h.h / 2, (h.z0 + h.z1) / 2) + (h.far ? 0 : 0), f: (ctx) => drawHouse(ctx, h, time) });
    for (const s of near.sheds) list.push({ d: depthOf((s.x0 + s.x1) / 2, 1, (s.z0 + s.z1) / 2), f: (ctx) => drawBox(ctx, s.x0, s.x1, 0, s.h, s.z0, s.z1, s.wall, hazeAmount(30, Cam.y), s.roof) });
    for (const t of near.trees) list.push({ d: depthOf(t.x, t.h / 2, t.z), f: (ctx) => drawTree(ctx, t, time) });
    for (const c of near.cars) list.push({ d: depthOf(c.x, 0.8, c.z), f: (ctx) => drawCar(ctx, c) });
    for (const w of near.walls) list.push({ d: depthOf((w.x0 + w.x1) / 2, 0.6, w.z) + 0.3, f: (ctx) => drawBWall(ctx, w) });
    for (const p of near.poles) list.push({ d: depthOf(p.x, 5, p.z), f: (ctx) => drawPole(ctx, p) });
    // 電線は道路ごとにまとめる
    const byZ = new Map();
    for (const w of near.wires) { const k = Math.round(w.z); if (!byZ.has(k)) byZ.set(k, []); byZ.get(k).push(w); }
    for (const [z, ws] of byZ) list.push({ d: depthOf(0, 8, z) - 0.6, f: (ctx) => { for (const w of ws) drawWire(ctx, w); } });
  }

  // ---------------------------------------------------------------
  //  地面テクスチャ（遠景）とモード7描画
  // ---------------------------------------------------------------
  const MID = { x0: -960, x1: 960, z0: 40, z1: 1960, N: 2048, canvas: null, ready: false };
  const FAR = { x0: -6400, x1: 6400, z0: -400, z1: 12400, N: 2048, canvas: null, ready: false };
  MID.S = (MID.x1 - MID.x0) / MID.N; FAR.S = (FAR.x1 - FAR.x0) / FAR.N;

  function roofHalfColors(col) { return [cs(scalec(col, 1.08)), cs(scalec(col, 0.78))]; }

  function drawBlockTex(g, T, k, j) {
    const u = blockUse(k, j);
    const S = T.S;
    const zA = xRoadZ(k) + RW / 2, zB = xRoadZ(k + 1) - RW / 2, xA = zRoadX(j) + RW / 2, xB = zRoadX(j + 1) - RW / 2;
    const X = (x) => (x - T.x0) / S, Y = (z) => (T.z1 - z) / S;
    const rect = (x0, z0, x1, z1, col) => { g.fillStyle = col; g.fillRect(X(x0), Y(z1), (x1 - x0) / S, (z1 - z0) / S); };
    const rng = rngOf(((k + 900) * 4931 + (j + 900) * 7717) >>> 0);
    if (u === 'urban' || u === 'home') {
      for (const lot of blockLots(k, j)) {
        if (T === MID && inZone((lot.x0 + lot.x1) / 2, (lot.z0 + lot.z1) / 2)) { rect(lot.x0, lot.z0, lot.x1, lot.z1, cs(lot.ground)); continue; }
        rect(lot.x0 + 0.2, lot.z0 + 0.2, lot.x1 - 0.2, lot.z1 - 0.2, cs(lot.ground));
        if (lot.tree) { g.fillStyle = cs([62, 96, 52]); g.beginPath(); g.arc(X(lot.tree.x), Y(lot.tree.z), lot.tree.r / S, 0, TAU); g.fill(); }
        if (lot.house) {
          const h = lot.house, top = h.h + h.roofH * 0.5;
          g.fillStyle = 'rgba(40,50,40,0.35)';
          g.fillRect(X(h.x0 + SHADOW_DX * top * 0.5), Y(h.z1 + SHADOW_DZ * top), (h.x1 - h.x0) / S + SHADOW_DX * top / S, (h.z1 - h.z0) / S);
          if (h.flat) rect(h.x0, h.z0, h.x1, h.z1, cs(h.apt ? [204, 204, 200] : h.roof));
          else {
            const c2 = roofHalfColors(h.roof);
            if (h.ridge === 'x') { const zc = (h.z0 + h.z1) / 2; rect(h.x0 - 0.3, zc, h.x1 + 0.3, h.z1 + 0.3, c2[1]); rect(h.x0 - 0.3, h.z0 - 0.3, h.x1 + 0.3, zc, c2[0]); }
            else { const xc = (h.x0 + h.x1) / 2; rect(h.x0 - 0.3, h.z0 - 0.3, xc, h.z1 + 0.3, c2[0]); rect(xc, h.z0 - 0.3, h.x1 + 0.3, h.z1 + 0.3, c2[1]); }
          }
        }
        if (lot.car) rect(lot.car.x - 0.85, lot.car.z - 2, lot.car.x + 0.85, lot.car.z + 2, cs(lot.car.col));
        if (lot.cars) for (const c of lot.cars) rect(c.x - 0.85, c.z - 2, c.x + 0.85, c.z + 2, cs(c.col));
      }
    } else if (u === 'park') {
      rect(xA, zA, xB, zB, cs([108, 150, 80]));
      rect(xA + 6, zA + 6, xB - 18, zB - 10, cs([176, 160, 120]));
      for (let i = 0; i < 26; i++) { g.fillStyle = cs([58 + rng() * 20, 96 + rng() * 20, 52]); g.beginPath(); g.arc(X(lerp(xA + 2, xB - 2, rng())), Y(lerp(zA + 2, zB - 2, rng())), (2 + rng() * 2.5) / S, 0, TAU); g.fill(); }
    } else if (u === 'parking') {
      rect(xA, zA, xB, zB, cs([150, 150, 148]));
      for (let x = xA + 1; x < xB - 2.5; x += 2.6) for (const zz of [zA + 1, zB - 5.5]) if (rng() < 0.65) rect(x + 0.4, zz, x + 2.1, zz + 4.2, cs(CARS[(rng() * CARS.length) | 0]));
    } else if (u === 'fieldb' || u === 'field') {
      rect(xA, zA, xB, zB, cs([142, 114, 84]));
      for (let z = zA + 1; z < zB - 1; z += 1.2) rect(xA + 1, z, xB - 1, z + 0.6, cs(rng() < 0.5 ? [104, 150, 72] : [128, 164, 86]));
    } else if (u === 'mansion') {
      rect(xA, zA, xB, zB, cs([170, 168, 160]));
      const bz = zA + (zB - zA) * 0.35;
      g.fillStyle = 'rgba(40,50,40,0.35)'; g.fillRect(X(xA + 4), Y(bz + 9 + 16), (xB - xA - 8) / S + 14 / S, 10 / S);
      rect(xA + 4, bz, xB - 4, bz + 10, cs([214, 212, 206]));
      rect(xA + 6, zA + 2, xA + 20, zA + 8, cs([120, 150, 90]));
    } else if (u === 'paddy') {
      const cw = 30, ch = 95;
      for (let x = xA; x < xB; x += cw) for (let z = zA; z < zB; z += ch) {
        const hue = rng();
        rect(x + 0.6, z + 0.6, Math.min(xB, x + cw) - 0.6, Math.min(zB, z + ch) - 0.6, cs(hue < 0.6 ? [112 + rng() * 20, 156 + rng() * 16, 70] : hue < 0.85 ? [150, 170, 84] : [160, 140, 96]));
      }
    } else if (u === 'forest') {
      rect(xA - 3, zA - 3, xB + 3, zB + 3, cs([58, 86, 52]));
      for (let i = 0; i < 40; i++) { g.fillStyle = cs([44 + rng() * 30, 72 + rng() * 30, 44]); g.beginPath(); g.arc(X(lerp(xA, xB, rng())), Y(lerp(zA, zB, rng())), (3 + rng() * 4) / S, 0, TAU); g.fill(); }
    } else if (u === 'hamlet') {
      rect(xA, zA, xB, zB, cs([120, 140, 90]));
      for (let i = 0; i < 4; i++) { const x = lerp(xA + 4, xB - 14, rng()), z = lerp(zA + 4, zB - 12, rng()); rect(x, z, x + 10, z + 8, cs(ROOFS[(rng() * ROOFS.length) | 0])); }
    } else if (u === 'river' || u === 'rail' || u === 'special') {
      rect(xA - 2.3, zA - 2.3, xB + 2.3, zB + 2.3, cs([126, 142, 104]));
    }
  }

  function drawLinesTex(g, T) {
    const S = T.S;
    const X = (x) => (x - T.x0) / S, Y = (z) => (T.z1 - z) / S;
    // 川（土手→水面）
    const band = (half, col) => {
      g.fillStyle = col; g.beginPath();
      for (let x = T.x0 - 50; x <= T.x1 + 50; x += 20) { const z = riverZ(x) + half; x === T.x0 - 50 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z)); }
      for (let x = T.x1 + 50; x >= T.x0 - 50; x -= 20) g.lineTo(X(x), Y(riverZ(x) - half));
      g.closePath(); g.fill();
    };
    band(72, cs([150, 176, 104])); band(52, cs([170, 160, 130])); band(30, cs([84, 124, 150]));
    band(14, cs([96, 138, 166]));
    // 橋
    for (let j = -140; j <= 140; j += 4) {
      const x = zRoadX(j); if (x < T.x0 || x > T.x1) continue;
      const zc = riverZ(x);
      g.fillStyle = cs([170, 170, 166]); g.fillRect(X(x - 4), Y(zc + 60), 8 / S, 120 / S);
    }
    // 線路
    g.strokeStyle = cs([150, 140, 126]); g.lineWidth = 12 / S; g.beginPath();
    for (let x = T.x0 - 50; x <= T.x1 + 50; x += 20) { const z = railZ(x); x === T.x0 - 50 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z)); }
    g.stroke();
    g.strokeStyle = cs([90, 84, 80]); g.lineWidth = Math.max(0.6, 1.2 / S);
    for (const off of [-2.2, 2.2]) { g.beginPath(); for (let x = T.x0 - 50; x <= T.x1 + 50; x += 20) { const z = railZ(x) + off; x === T.x0 - 50 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z)); } g.stroke(); }
    // 大通り
    g.strokeStyle = cs([88, 90, 96]); g.lineWidth = 11 / S;
    g.beginPath(); g.moveTo(X(-7000), Y(xRoadZ(16))); g.lineTo(X(7000), Y(xRoadZ(16))); g.stroke();
    g.beginPath(); g.moveTo(X(zRoadX(9)), Y(-1000)); g.lineTo(X(zRoadX(9)), Y(13000)); g.stroke();
    g.beginPath(); g.moveTo(X(-5200), Y(3000)); g.lineTo(X(1800), Y(-200)); g.stroke();
    // 特別な場所
    for (const sp of SPECIALS) drawSpecialTex(g, T, sp);
  }

  function drawSpecialTex(g, T, sp) {
    const S = T.S;
    const X = (x) => (x - T.x0) / S, Y = (z) => (T.z1 - z) / S;
    const rect = (x0, z0, x1, z1, col) => { g.fillStyle = col; g.fillRect(X(x0), Y(z1), (x1 - x0) / S, (z1 - z0) / S); };
    const { x0, x1, z0, z1 } = sp;
    if (sp.kind === 'school') {
      rect(x0, z0, x1, z1, cs([150, 156, 140]));
      rect(x0 + 6, z0 + 6, x0 + (x1 - x0) * 0.62, z1 - 6, cs([186, 160, 118])); // 校庭
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.2 / S;
      g.beginPath(); g.ellipse(X(x0 + (x1 - x0) * 0.33), Y((z0 + z1) / 2), (x1 - x0) * 0.2 / S, (z1 - z0) * 0.3 / S, 0, 0, TAU); g.stroke();
      rect(x0 + (x1 - x0) * 0.66, z0 + 8, x1 - 6, z0 + 22, cs([232, 230, 224]));     // 校舎
      rect(x0 + (x1 - x0) * 0.66, z0 + 30, x0 + (x1 - x0) * 0.82, z0 + 52, cs([90, 120, 150])); // 体育館
      rect(x0 + (x1 - x0) * 0.85, z0 + 32, x1 - 8, z0 + 48, cs([80, 184, 210]));     // プール
      rect(x0 + (x1 - x0) * 0.66, z1 - 20, x1 - 6, z1 - 8, cs([230, 228, 220]));
    } else if (sp.kind === 'park') {
      rect(x0, z0, x1, z1, cs([104, 150, 78]));
      g.fillStyle = cs([92, 140, 170]); g.beginPath(); g.ellipse(X((x0 + x1) / 2), Y((z0 + z1) / 2), (x1 - x0) * 0.2 / S, (z1 - z0) * 0.18 / S, 0.3, 0, TAU); g.fill();
      const rng = rngOf(55);
      for (let i = 0; i < 60; i++) { g.fillStyle = cs([54 + rng() * 24, 92 + rng() * 26, 48]); g.beginPath(); g.arc(X(lerp(x0, x1, rng())), Y(lerp(z0, z1, rng())), (3 + rng() * 3) / S, 0, TAU); g.fill(); }
    } else if (sp.kind === 'store') {
      rect(x0, z0, x1, z1, cs([140, 142, 144]));
      g.strokeStyle = 'rgba(240,240,235,0.6)'; g.lineWidth = 0.8 / S;
      for (let x = x0 + 4; x < x1 - 4; x += 2.6) { g.beginPath(); g.moveTo(X(x), Y(z0 + 4)); g.lineTo(X(x), Y(z0 + 30)); g.stroke(); }
      const rng = rngOf(66);
      for (let x = x0 + 4; x < x1 - 4; x += 2.6) for (const zz of [z0 + 5, z0 + 24]) if (rng() < 0.6) rect(x + 0.4, zz, x + 2.1, zz + 4.2, cs(CARS[(rng() * CARS.length) | 0]));
      rect(x0 + 10, z0 + 42, x1 - 10, z1 - 6, cs([200, 202, 206]));
    } else if (sp.kind === 'shrine') {
      rect(x0, z0, x1, z1, cs([52, 84, 50]));
      const rng = rngOf(77);
      for (let i = 0; i < 50; i++) { g.fillStyle = cs([38 + rng() * 22, 68 + rng() * 26, 40]); g.beginPath(); g.arc(X(lerp(x0, x1, rng())), Y(lerp(z0, z1, rng())), (3 + rng() * 4) / S, 0, TAU); g.fill(); }
      rect((x0 + x1) / 2 - 6, (z0 + z1) / 2 - 4, (x0 + x1) / 2 + 6, (z0 + z1) / 2 + 4, cs([110, 80, 62]));
    } else if (sp.kind === 'danchi') {
      rect(x0, z0, x1, z1, cs([128, 146, 108]));
      for (let z = z0 + 10; z < z1 - 14; z += 34) for (let x = x0 + 8; x < x1 - 60; x += 72) {
        g.fillStyle = 'rgba(40,50,40,0.35)'; g.fillRect(X(x + 8), Y(z + 10 + 6), 62 / S, 10 / S);
        rect(x, z, x + 60, z + 10, cs([226, 224, 216]));
      }
    }
  }

  function farPixel(x, z, rnd) {
    // 道路の近く
    const k = findK(z), j = findJ(x);
    const u = blockUse(k, j);
    const dzr = Math.min(z - xRoadZ(k), xRoadZ(k + 1) - z), dxr = Math.min(x - zRoadX(j), zRoadX(j + 1) - x);
    let c;
    if (u === 'urban' || u === 'home' || u === 'mansion' || u === 'parking') {
      const r = rnd();
      c = r < 0.32 ? ROOFS[(rnd() * ROOFS.length) | 0] : r < 0.55 ? WALLS[(rnd() * 4) | 0] : r < 0.8 ? [118, 140, 88] : [170, 166, 156];
      if (u === 'parking') c = [150, 150, 148];
    } else if (u === 'park') c = [96 + rnd() * 20, 142, 76];
    else if (u === 'fieldb' || u === 'field') c = [138, 132, 92];
    else if (u === 'paddy' || u === 'forest') {
      const fn = fbm2(x / 520 + 7.7, z / 520 - 2.2, 4) + (u === 'forest' ? 0.12 : 0);
      if (fn > 0.6) { const n = vnoise2(x / 14, z / 14); c = [44 + n * 30, 74 + n * 30, 46]; }
      else { const cell = hash2(Math.floor(x / 30), Math.floor(z / 95)); c = cell < 0.6 ? [116, 158, 72] : cell < 0.85 ? [150, 170, 86] : [158, 140, 98]; if (fn > 0.56) c = mixc(c, [60, 90, 56], (fn - 0.56) / 0.04); }
    }
    else if (u === 'hamlet') c = rnd() < 0.2 ? ROOFS[(rnd() * ROOFS.length) | 0] : [120, 142, 90];
    else c = [126, 142, 104];
    const roadW = (u === 'paddy' || u === 'forest') ? 0 : RW / 2 + 1;
    if (dzr < roadW || dxr < roadW) c = mixc(c, [110, 112, 116], 0.75);
    // 川
    const dr = Math.abs(z - riverZ(x));
    if (dr < 72) c = dr < 30 ? [86 + (dr < 14 ? 10 : 0), 126 + (dr < 14 ? 12 : 0), 152 + (dr < 14 ? 14 : 0)] : dr < 52 ? [170, 160, 130] : [150, 176, 104];
    const dl = Math.abs(z - railZ(x));
    if (dl < 6) c = [150, 140, 126];
    return c;
  }

  let texJob = null;
  function startTextures() {
    // 遠景の生成は最初の描画のあとで少しずつ
    crowns.push(makeCrown([84, 128, 62], 11), makeCrown([70, 116, 58], 23), makeCrown([102, 140, 70], 37));
    buildNear();
    MID.canvas = makeCanvas(MID.N, MID.N);
    FAR.canvas = makeCanvas(FAR.N, FAR.N);
    const steps = [];
    // FAR: 1ピクセルずつ
    const fg = FAR.canvas.getContext('2d');
    const ROWS = 64;
    for (let r0 = 0; r0 < FAR.N; r0 += ROWS) steps.push(() => {
      const img = fg.createImageData(FAR.N, ROWS);
      const d = img.data, rnd = rngOf(r0 + 3);
      for (let r = 0; r < ROWS; r++) {
        const z = FAR.z1 - (r0 + r + 0.5) * FAR.S;
        for (let cI = 0; cI < FAR.N; cI++) {
          const x = FAR.x0 + (cI + 0.5) * FAR.S;
          const c = farPixel(x, z, rnd);
          const o = (r * FAR.N + cI) * 4;
          d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
        }
      }
      fg.putImageData(img, 0, r0);
    });
    steps.push(() => { drawLinesTex(fg, FAR); FAR.ready = true; });
    // MID: ブロックごとに
    const mg = MID.canvas.getContext('2d');
    steps.push(() => { mg.fillStyle = cs([128, 140, 112]); mg.fillRect(0, 0, MID.N, MID.N); });
    const k0 = findK(MID.z0) - 1, k1 = findK(MID.z1) + 1, j0 = findJ(MID.x0) - 1, j1 = findJ(MID.x1) + 1;
    steps.push(() => { // 道路
      const S = MID.S;
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
        const u = blockUse(k, j), ud = blockUse(k - 1, j), ul = blockUse(k, j - 1);
        mg.fillStyle = cs([100, 102, 106]);
        if (isBuilt(u) || isBuilt(ud)) { const z = xRoadZ(k); mg.fillRect((zRoadX(j) - MID.x0) / S, (MID.z1 - z - RW / 2) / S, (zRoadX(j + 1) - zRoadX(j) + RW) / S, RW / S); }
        if (isBuilt(u) || isBuilt(ul)) { const x = zRoadX(j); mg.fillRect((x - RW / 2 - MID.x0) / S, (MID.z1 - xRoadZ(k + 1)) / S, RW / S, (xRoadZ(k + 1) - xRoadZ(k) + RW / 2) / S); }
      }
    });
    for (let k = k0; k <= k1; k += 3) steps.push(() => {
      for (let kk = k; kk < k + 3 && kk <= k1; kk++) for (let j = j0; j <= j1; j++) drawBlockTex(mg, MID, kk, j);
    });
    steps.push(() => { drawLinesTex(mg, MID); MID.ready = true; });
    texJob = steps;
  }
  function stepTextures(budgetMs) {
    if (!texJob || !texJob.length) return;
    const t0 = performance.now();
    while (texJob.length && performance.now() - t0 < budgetMs) texJob.shift()();
  }
  function texturesDone() { return !texJob || !texJob.length; }

  // 行ごとに地面テクスチャを貼る（カメラは平行移動とピッチのみ）
  function mode7(ctx, T, band, zClipMin) {
    if (!T.ready) return;
    const hy = horizonY();
    const y0 = Math.max(0, Math.floor(hy + 1));
    for (let sy = y0; sy < Cam.H; sy += band) {
      const a = (Cam.cy - (sy + band * 0.5)) / Cam.F;
      const dy = a * Cam.cp + Cam.sp;
      if (dy >= -1e-5) continue;
      const dz = -a * Cam.sp + Cam.cp;
      const t = Cam.y / -dy;
      const zw = Cam.z + t * dz;
      if (zw < T.z0 || zw > T.z1 || zw < zClipMin) continue;
      // 帯の厚み（奥行き方向）
      const a2 = (Cam.cy - (sy + band)) / Cam.F;
      const dy2 = a2 * Cam.cp + Cam.sp;
      const t2 = Cam.y / -dy2, zw2 = Cam.z + t2 * (-a2 * Cam.sp + Cam.cp);
      const vh = Math.max(0.35, Math.abs(zw - zw2) / T.S);
      const xw0 = Cam.x - t * Cam.cx / Cam.F, xw1 = Cam.x + t * (Cam.W - Cam.cx) / Cam.F;
      const u0 = (xw0 - T.x0) / T.S, u1 = (xw1 - T.x0) / T.S;
      let ua = u0, ub = u1;
      if (ua < 0) ua = 0; if (ub > T.N) ub = T.N;
      if (ub <= ua) continue;
      const v = (T.z1 - zw) / T.S - vh * 0.5;
      const dx = (ua - u0) / (u1 - u0) * Cam.W, dw = (ub - ua) / (u1 - u0) * Cam.W;
      ctx.drawImage(T.canvas, ua, clamp(v, 0, T.N - vh), ub - ua, vh, dx, sy, dw, band + 0.6);
    }
  }

  function drawFarGround(ctx) {
    const hy = horizonY();
    if (hy >= Cam.H) return;
    const top = Math.max(0, hy);
    // 下地
    const g = ctx.createLinearGradient(0, top, 0, Cam.H);
    g.addColorStop(0, cs(HAZE));
    g.addColorStop(Math.min(1, 0.08 + 0.002 * Cam.y), cs(mixc([150, 160, 136], HAZE, 0.5)));
    g.addColorStop(1, cs([132, 142, 116]));
    ctx.fillStyle = g; ctx.fillRect(0, top, Cam.W, Cam.H - top);
    if (Cam.y > 3.5) {
      const band = Cam.y > 120 ? 2 : 2;
      mode7(ctx, FAR, band, 0);
      mode7(ctx, MID, band, 0);
      // 空気遠近（もや）
      const hz = ctx.createLinearGradient(0, top, 0, Cam.H);
      const N = 8;
      for (let i = 0; i <= N; i++) {
        const f = i / N, sy = top + (Cam.H - top) * f;
        const a = (Cam.cy - sy) / Cam.F, dy = a * Cam.cp + Cam.sp;
        let dist = 1e6;
        if (dy < -1e-5) dist = Cam.y / -dy;
        hz.addColorStop(f, cs(HAZE, hazeAmount(dist, Cam.y)));
      }
      ctx.fillStyle = hz; ctx.fillRect(0, top, Cam.W, Cam.H - top);
    }
  }

  return { startTextures, stepTextures, texturesDone, drawFarGround, drawNearGround, collectNear, xRoadZ, zRoadX, near, crowns, MID, FAR };
})();
