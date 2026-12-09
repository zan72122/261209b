'use strict';
// ---------------------------------------------------------------
//  トランポリン（張られた膜のたわみ・ばね・フレーム・脚）
// ---------------------------------------------------------------
const Tramp = (function () {
  const Rf = 1.52, HF = 0.80, Rm = 1.27, DMAX = 0.64, NSEG = 48;
  const RINGS = [0, 0.065, 0.13, 0.2, 0.29, 0.39, 0.5, 0.62, 0.75, 0.88, 1.0, 1.1, 1.17, 1.22, 1.27];
  const R0 = 0.13;
  const NR = RINGS.length;

  // 膜の形（中心荷重を受ける張力膜：対数形と放物形の中間）
  function shape(r, Re) {
    if (r <= R0) return 1;
    if (r >= Re) return 0;
    const u = (r - R0) / (Re - R0);
    const lg = Math.log(Re / r) / Math.log(Re / R0);
    return 0.6 * lg + 0.4 * (1 - u * u);
  }

  // 頂点
  const V = [];
  for (let i = 0; i < NR; i++) { const row = []; for (let j = 0; j < NSEG; j++) row.push({ x: 0, y: 0, z: 0, sx: 0, sy: 0, s: 0 }); V.push(row); }
  const COS = [], SIN = [];
  for (let j = 0; j < NSEG; j++) { const a = j / NSEG * TAU; COS.push(Math.cos(a)); SIN.push(Math.sin(a)); }
  let curRe = Rm, curHE = HF;

  function build(D, wob) {
    const Dn = D / DMAX, pos = Math.max(0, Dn);
    const Re = Rm - 0.06 * pos;
    const hE = HF - 0.06 * pos - Math.min(0, Dn) * 0.02;
    curRe = Re; curHE = hE;
    for (let i = 0; i < NR; i++) {
      const r = RINGS[i] / Rm * Re;
      const dy = D * shape(r, Re);
      for (let j = 0; j < NSEG; j++) {
        const v = V[i][j];
        // ごく小さな波（揺れの余韻）
        const w = wob ? wob * Math.sin(r * 9 - j * 0.0) * (1 - r / Re) * 0.6 : 0;
        v.x = r * COS[j]; v.z = r * SIN[j]; v.y = hE - dy + w;
        proj(v.x, v.y, v.z);
        v.sx = _P.x; v.sy = _P.y; v.s = _P.s;
      }
    }
  }
  function centerY(D) { return HF - 0.06 * Math.max(0, D / DMAX) - Math.min(0, D / DMAX) * 0.02 - D; }

  // 膜のパッチ
  const patches = [];
  for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NSEG; j++) patches.push({ i, j, d: 0, col: '', near: false });

  function preparePatches() {
    const cx = Cam.x, cy = Cam.y, cz = Cam.z;
    for (const p of patches) {
      const a = V[p.i][p.j], b = V[p.i + 1][p.j], c = V[p.i + 1][(p.j + 1) % NSEG], d = V[p.i][(p.j + 1) % NSEG];
      // 法線（対角線の外積、上向き）
      const ux = c.x - a.x, uy = c.y - a.y, uz = c.z - a.z;
      const vx = d.x - b.x, vy = d.y - b.y, vz = d.z - b.z;
      let nx = -(uy * vz - uz * vy), ny = -(uz * vx - ux * vz), nz = -(ux * vy - uy * vx);
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const mx = (a.x + b.x + c.x + d.x) / 4, my = (a.y + b.y + c.y + d.y) / 4, mz = (a.z + b.z + c.z + d.z) / 4;
      let ex = cx - mx, ey = cy - my, ez = cz - mz; const el = Math.hypot(ex, ey, ez); ex /= el; ey /= el; ez /= el;
      const top = nx * ex + ny * ey + nz * ez > 0;
      const web = p.i >= NR - 3;
      let col;
      if (top) {
        const dif = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
        let hx = LIGHT[0] + ex, hy = LIGHT[1] + ey, hz = LIGHT[2] + ez; const hl = Math.hypot(hx, hy, hz); hx /= hl; hy /= hl; hz /= hl;
        const sp = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), 18);
        const k = web ? 34 + dif * 58 + sp * 50 : 16 + dif * 40 + sp * 78;
        col = web ? [k + 2, k + 4, k + 8] : [k, k + 1, k + 6];
      } else {
        const bounce = Math.max(0, -ny) * 10;
        col = web ? [36 + bounce, 40 + bounce, 38] : [14 + bounce, 18 + bounce * 1.3, 14 + bounce];
      }
      p.col = cs(col);
      p.d = depthOf(mx, my, mz);
      p.near = mz < -0.02 && RINGS[p.i + 1] > R0 + 0.01;
    }
    patches.sort((a, b) => b.d - a.d);
  }

  function drawPatches(ctx, nearGroup) {
    const g = 0.55;   // 継ぎ目が見えないよう、四角をわずかに外へ広げる（画素）
    for (const p of patches) {
      if (p.near !== nearGroup) continue;
      const a = V[p.i][p.j], b = V[p.i + 1][p.j], c = V[p.i + 1][(p.j + 1) % NSEG], d = V[p.i][(p.j + 1) % NSEG];
      const mx = (a.sx + b.sx + c.sx + d.sx) * 0.25, my = (a.sy + b.sy + c.sy + d.sy) * 0.25;
      ctx.beginPath();
      let first = true;
      for (const v of [a, b, c, d]) {
        const ex = v.sx - mx, ey = v.sy - my, el = Math.hypot(ex, ey) || 1;
        const x = v.sx + ex / el * g, y = v.sy + ey / el * g;
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = p.col;
      ctx.fill();
    }
    // 縫い目のステッチ
    ctx.strokeStyle = 'rgba(190,196,204,0.35)'; ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    const ri = NR - 3;
    let started = false;
    for (let j = 0; j <= NSEG; j++) {
      const v = V[ri][j % NSEG];
      const isNear = v.z < 0;
      if (isNear !== nearGroup) { started = false; continue; }
      if (!started) { ctx.moveTo(v.sx, v.sy); started = true; } else ctx.lineTo(v.sx, v.sy);
    }
    ctx.stroke(); ctx.setLineDash([]);
  }

  // ばね
  const _spr = [];
  function drawSprings(ctx, nearGroup) {
    // 手前・奥それぞれ、太さの近いものをまとめて一度に描く
    _spr.length = 0;
    let sMin = 1e9, sMax = 0;
    for (let j = 0; j < NSEG; j++) {
      if ((SIN[j] < 0) !== nearGroup) continue;
      proj(Rf * COS[j], HF, Rf * SIN[j]);
      const m = V[NR - 1][j];
      _spr.push([_P.x, _P.y, _P.s, m.sx, m.sy]);
      sMin = Math.min(sMin, _P.s); sMax = Math.max(sMax, _P.s);
    }
    if (!_spr.length) return;
    const NB = 3;
    ctx.lineCap = 'round';
    for (let b = 0; b < NB; b++) {
      const lo = sMin + (sMax - sMin) * b / NB, hi = sMin + (sMax - sMin) * (b + 1) / NB + (b === NB - 1 ? 1 : 0);
      const sm = (lo + hi) / 2, w = Math.max(1, 0.022 * sm);
      ctx.strokeStyle = 'rgb(66,70,78)'; ctx.lineWidth = w;
      ctx.beginPath();
      let any = false;
      for (const q of _spr) if (q[2] >= lo && q[2] < hi) { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[3], q[4]); any = true; }
      if (!any) continue;
      ctx.stroke();
      // コイル
      ctx.strokeStyle = 'rgb(160,166,176)'; ctx.lineWidth = Math.max(0.6, w * 0.36);
      ctx.beginPath();
      for (const q of _spr) {
        if (!(q[2] >= lo && q[2] < hi)) continue;
        const ax = q[0], ay = q[1], dx = q[3] - ax, dy = q[4] - ay, L = Math.hypot(dx, dy) || 1;
        const nx = -dy / L, ny = dx / L, amp = 0.0105 * q[2], N = 11;
        for (let k = 0; k <= N * 2; k++) {
          const t = 0.12 + 0.76 * k / (N * 2), o = (k % 2 ? 1 : -1) * amp;
          const x = ax + dx * t + nx * o, y = ay + dy * t + ny * o;
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    }
  }

  // フレーム（亜鉛メッキの鋼管）
  function drawFrame(ctx, nearGroup) {
    // 96分割を8本ずつのひと続きの線にして描く（遠近で太さが変わる）
    const N = 96, CH = 8;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let k0 = 0; k0 < N; k0 += CH) {
      const am = (k0 + CH / 2) / N * TAU;
      if ((Math.sin(am) < 0) !== nearGroup) continue;
      proj(Rf * Math.cos(am), HF, Rf * Math.sin(am));
      const w = Math.max(1.5, 0.046 * _P.s);
      const pts = [];
      for (let k = k0; k <= k0 + CH; k++) { const a = k / N * TAU; proj(Rf * Math.cos(a), HF, Rf * Math.sin(a)); pts.push(_P.x, _P.y); }
      ctx.strokeStyle = 'rgb(128,134,142)'; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke();
      ctx.strokeStyle = 'rgb(214,220,226)'; ctx.lineWidth = w * 0.35;
      const o = w * 0.22;
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1] - o); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1] - o); ctx.stroke();
    }
  }

  function tube(ctx, pts, wM) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const sp = pts.map(p => { proj(p[0], p[1], p[2]); return [_P.x, _P.y, _P.s]; });
    let s = 0; for (const p of sp) s += p[2]; s /= sp.length;
    const w = Math.max(1.4, wM * s);
    ctx.strokeStyle = 'rgb(118,124,132)'; ctx.lineWidth = w;
    ctx.beginPath(); sp.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.strokeStyle = 'rgb(206,212,218)'; ctx.lineWidth = w * 0.33;
    ctx.beginPath(); sp.forEach((p, i) => i ? ctx.lineTo(p[0] - w * 0.2, p[1]) : ctx.moveTo(p[0] - w * 0.2, p[1])); ctx.stroke();
  }
  function drawLegs(ctx, nearGroup, shake) {
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2;
      if ((Math.sin(a) < 0) !== nearGroup) continue;
      const a1 = a - 0.17, a2 = a + 0.17;
      const p1 = [Rf * Math.cos(a1), Rf * Math.sin(a1)], p2 = [Rf * Math.cos(a2), Rf * Math.sin(a2)];
      const bend = shake * 0.02;
      tube(ctx, [[p1[0], HF, p1[1]], [p1[0] * (1 + bend), HF * 0.5, p1[1] * (1 + bend)], [p1[0] * 1.02, 0.03, p1[1] * 1.02]], 0.04);
      tube(ctx, [[p2[0], HF, p2[1]], [p2[0] * (1 + bend), HF * 0.5, p2[1] * (1 + bend)], [p2[0] * 1.02, 0.03, p2[1] * 1.02]], 0.04);
      const pts = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8, aa = lerp(a1, a2, t), rr = Rf * (1.02 + 0.07 * Math.sin(t * Math.PI)); pts.push([rr * Math.cos(aa), 0.03, rr * Math.sin(aa)]); }
      tube(ctx, pts, 0.04);
    }
  }

  // 地面の影
  function drawShadow(ctx, D) {
    const ox = SHADOW_DX * HF, oz = SHADOW_DZ * HF;
    const ring = (R, cx, cz) => { const p = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; p.push([cx + R * Math.cos(a), 0, cz + R * Math.sin(a)]); } return p; };
    fillPoly(ctx, ring(Rf + 0.05, ox, oz), 'rgba(24,46,12,0.16)');
    const Dn = Math.max(0, D / DMAX);
    const mo = SHADOW_DX * (HF - D * 0.5), mz = SHADOW_DZ * (HF - D * 0.5);
    fillPoly(ctx, ring(Rm, mo, mz), 'rgba(18,36,8,0.26)');
    fillPoly(ctx, ring(Rm * 0.7, mo, mz), 'rgba(18,36,8,0.12)');
    // 沈み込んだ膜が地面に近づくほど濃くなる影
    if (Dn > 0.2) {
      const k = sstep(0.2, 1, Dn);
      fillPoly(ctx, ring(0.25 + 0.55 * k, SHADOW_DX * (HF - D) * 0.6, SHADOW_DZ * (HF - D) * 0.6), cs([14, 26, 6], 0.32 * k));
      fillPoly(ctx, ring(0.12 + 0.25 * k, 0.05, 0.02), cs([10, 20, 4], 0.3 * k));
    }
  }

  // 本体の描画。中央に子どもを挟む
  function draw(ctx, D, wob, drawMiddle, shake) {
    build(D, wob);
    preparePatches();
    drawLegs(ctx, false, shake);
    drawFrame(ctx, false);
    drawSprings(ctx, false);
    drawPatches(ctx, false);
    if (drawMiddle) drawMiddle(ctx);
    drawPatches(ctx, true);
    drawSprings(ctx, true);
    drawFrame(ctx, true);
    drawLegs(ctx, true, shake);
  }

  return { draw, drawShadow, centerY, HF, DMAX, Rf, Rm, get edgeY() { return curHE; } };
})();
