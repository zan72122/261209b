'use strict';
// ---- トランポリン：マットのたわみ（メッシュ）・パッド・脚 ----
const TR = { RM: 1.55, RI: 1.5, RO: 1.98, H: 0.9, osc: 0, oscV: 0, contacts: [], ring: [] };
const NR = 7, NA = 32;
const TRv = { px: new Float32Array((NR + 1) * NA), py: new Float32Array((NR + 1) * NA), wy: new Float32Array((NR + 1) * NA) };

// 1点の荷重によるへこみ形状（ふちで0、足もとで1）
function dipShape(px, pz, cx, cz) {
  const vx = px - cx, vz = pz - cz, dist = Math.hypot(vx, vz), R = TR.RM;
  if (dist < 1e-4) return 1;
  const ux = vx / dist, uz = vz / dist, b = cx * ux + cz * uz;
  const t = -b + Math.sqrt(Math.max(0, b * b - (cx * cx + cz * cz) + R * R));
  let w = clamp(1 - dist / Math.max(t, 0.05), 0, 1);
  w = Math.min(1, w / 0.86);
  return w * (1.45 - 0.45 * w);
}
function matDip(x, z) {
  let tot = 0;
  for (const c of TR.contacts) tot += c.d * dipShape(x, z, c.x, c.z);
  const r = Math.hypot(x, z) / TR.RM;
  tot += TR.osc * Math.max(0, 1 - r * r);
  const M = 0.78;
  return tot > 0 ? M * Math.tanh(tot / M) : tot;
}
function matY(x, z) { return TR.H - matDip(x, z); }

function trampUpdate(dt) {
  // マット全体の余韻のゆれ（減衰振動）
  const w = 15, damp = 3.2;
  TR.oscV += (-w * w * TR.osc - 2 * damp * TR.oscV) * dt;
  TR.osc += TR.oscV * dt;
  for (const r of TR.ring) r.t += dt;
  TR.ring = TR.ring.filter(r => r.t < 0.9);
}
function trampKick(v) { TR.oscV += v; }

function trampBuildMesh() {
  for (let i = 0; i <= NR; i++) {
    const r = TR.RM * i / NR;
    for (let j = 0; j < NA; j++) {
      const a = TAU * j / NA, x = r * Math.cos(a), z = r * Math.sin(a), idx = i * NA + j;
      const y = matY(x, z), p = proj(x, y, z);
      TRv.px[idx] = p[0]; TRv.py[idx] = p[1]; TRv.wy[idx] = y;
    }
  }
}

const LIGHT = (() => { const v = [-0.45, 0.78, -0.45], l = Math.hypot(v[0], v[1], v[2]); return v.map(a => a / l); })();

// 描画アイテム（z順にならべて子どもと混ぜて描く）
function trampItems(list) {
  trampBuildMesh();
  const lf = G.light;
  // マット
  for (let i = 0; i < NR; i++) {
    const r0 = TR.RM * i / NR, r1 = TR.RM * (i + 1) / NR;
    for (let j = 0; j < NA; j++) {
      const j1 = (j + 1) % NA, a0 = TAU * j / NA, a1 = TAU * (j + 1) / NA;
      const zc = (r0 + r1) / 2 * Math.sin((a0 + a1) / 2);
      list.push({ z: zc, f: drawMatQuad, i, j, j1, r0, r1, a0, a1 });
    }
  }
  // パッド
  for (let j = 0; j < NA; j++) {
    const a0 = TAU * j / NA, a1 = TAU * (j + 1) / NA, am = (a0 + a1) / 2;
    list.push({ z: TR.RO * 0.92 * Math.sin(am) - 0.02, f: drawPadSeg, a0, a1 });
  }
  // 脚
  for (let l = 0; l < 6; l++) {
    const a = TAU * (l + 0.5) / 6;
    list.push({ z: TR.RO * Math.sin(a) + 0.01, f: drawLeg, a });
  }
  // 波紋（いっしょに跳ねた合図）
  for (const r of TR.ring) list.push({ z: -TR.RM, f: drawRing, r });
}

function drawMatQuad(ctx, it) {
  const { i, j, j1 } = it, A = i * NA + j, B = (i + 1) * NA + j, C = (i + 1) * NA + j1, D = i * NA + j1;
  // 法線（世界座標）
  const x0 = it.r0 * Math.cos(it.a0), z0 = it.r0 * Math.sin(it.a0);
  const x1 = it.r1 * Math.cos(it.a0), z1 = it.r1 * Math.sin(it.a0);
  const x2 = it.r1 * Math.cos(it.a1), z2 = it.r1 * Math.sin(it.a1);
  const e1 = [x1 - x0, TRv.wy[B] - TRv.wy[A], z1 - z0], e2 = [x2 - x1, TRv.wy[C] - TRv.wy[B], z2 - z1];
  let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  if (n[1] < 0) n = n.map(v => -v);
  const nl = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(v => v / nl);
  const dif = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
  const hv = [LIGHT[0], LIGHT[1] + 0.3, LIGHT[2] - 1], hl = Math.hypot(hv[0], hv[1], hv[2]);
  const spec = Math.pow(Math.max(0, (n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) / hl), 24);
  const lf = G.light, edge = i === NR - 1 ? 0.75 : 1;
  const v = (0.42 + 0.58 * dif) * lf * edge;
  const s = spec * (0.25 + 0.3 * G.sunOut) * 255;
  ctx.fillStyle = col([24 * v + s * 0.8, 26 * v + s * 0.85, 32 * v + s]);
  // 隣とのすき間が出ないよう、ほんの少し外へ広げて塗る
  const mx = (TRv.px[A] + TRv.px[B] + TRv.px[C] + TRv.px[D]) / 4, my = (TRv.py[A] + TRv.py[B] + TRv.py[C] + TRv.py[D]) / 4;
  const e = (q, m) => q + (q - m) * 0.06 + (q > m ? 0.35 : -0.35);
  ctx.beginPath();
  ctx.moveTo(e(TRv.px[A], mx), e(TRv.py[A], my)); ctx.lineTo(e(TRv.px[B], mx), e(TRv.py[B], my));
  ctx.lineTo(e(TRv.px[C], mx), e(TRv.py[C], my)); ctx.lineTo(e(TRv.px[D], mx), e(TRv.py[D], my));
  ctx.closePath(); ctx.fill();
  if (i === NR - 1) { // ふちの縫い目
    ctx.strokeStyle = 'rgba(200,200,210,' + (0.18 * lf) + ')'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo((TRv.px[A] + TRv.px[B]) / 2, (TRv.py[A] + TRv.py[B]) / 2); ctx.lineTo((TRv.px[C] + TRv.px[D]) / 2, (TRv.py[C] + TRv.py[D]) / 2); ctx.stroke();
  }
}

function drawPadSeg(ctx, it) {
  const ri = TR.RI, ro = TR.RO, yt = TR.H + 0.045 - TR.osc * 0.04, yb = TR.H - 0.09;
  const c0 = Math.cos(it.a0), s0 = Math.sin(it.a0), c1 = Math.cos(it.a1), s1 = Math.sin(it.a1);
  const am = (it.a0 + it.a1) / 2, lf = G.light;
  const base = [28, 104, 196];
  // 外側の側面（手前だけ見える）
  if (Math.sin(am) < 0.2) {
    const sh = (0.55 + 0.25 * Math.max(0, -Math.cos(am) * 0.6 - Math.sin(am) * 0.4)) * lf;
    quad(ctx, proj(ro * c0, yt, ro * s0), proj(ro * c1, yt, ro * s1), proj(ro * c1, yb, ro * s1), proj(ro * c0, yb, ro * s0), col(mulc(base, sh)));
  }
  // 上面
  const sh = (0.85 + 0.18 * (-Math.cos(am) * 0.5 - Math.sin(am) * 0.3)) * lf;
  const p0 = proj(ri * c0, yt, ri * s0), p1 = proj(ro * c0, yt, ro * s0), p2 = proj(ro * c1, yt, ro * s1), p3 = proj(ri * c1, yt, ri * s1);
  ctx.fillStyle = col(mulc(base, sh)); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  // ふくらみの光
  const rm = (ri + ro) / 2, q0 = proj(rm * c0, yt + 0.01, rm * s0), q1 = proj(rm * c1, yt + 0.01, rm * s1);
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.12 + 0.12 * G.sunOut) + ')'; ctx.lineWidth = Math.max(1, q0[2] * 0.08);
  ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke();
}

function drawLeg(ctx, it) {
  const a = it.a, r = TR.RO - 0.03, x = r * Math.cos(a), z = r * Math.sin(a);
  const t = proj(x, TR.H - 0.09, z), b = proj(x, 0, z), k = t[2];
  const g = ctx.createLinearGradient(t[0] - 0.03 * k, 0, t[0] + 0.03 * k, 0);
  g.addColorStop(0, 'rgb(208,212,216)'); g.addColorStop(0.5, 'rgb(170,174,180)'); g.addColorStop(1, 'rgb(110,114,120)');
  ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.5, 0.045 * k); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(b[0], b[1]);
  // W字の足元
  const a2 = a + 0.28, x2 = r * Math.cos(a2), z2 = r * Math.sin(a2), b2 = proj(x2, 0.02, z2), t2 = proj(x2, TR.H - 0.09, z2);
  ctx.lineTo(b2[0], b2[1]); ctx.lineTo(t2[0], t2[1]); ctx.stroke();
}

function drawRing(ctx, it) {
  const r = it.r, s = r.t / 0.9, rad = 0.3 + s * 1.3, a = (1 - s) * 0.5 * r.n / 4;
  ctx.strokeStyle = 'rgba(255,255,255,' + a + ')'; ctx.lineWidth = 2 + 3 * (1 - s);
  ctx.beginPath();
  for (let j = 0; j <= 40; j++) {
    const an = TAU * j / 40, x = r.x + rad * Math.cos(an), z = rad * Math.sin(an);
    if (Math.hypot(x, z) > TR.RM) { const p = proj(x, matY(x, z), z); j === 0 ? ctx.moveTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); continue; }
    const p = proj(x, matY(x, z) + 0.01, z); ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
}

function drawTrampShadow(ctx) {
  const a = 0.22 + 0.2 * G.sunOut;
  const p = proj(0.35, 0, 0.55), k = p[2], c = proj(0.35, 0, 0.55 + 2.0), f = proj(0.35, 0, 0.55 - 2.0);
  const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 2.2 * k);
  g.addColorStop(0, 'rgba(18,40,10,' + a + ')'); g.addColorStop(0.75, 'rgba(18,40,10,' + a * 0.85 + ')'); g.addColorStop(1, 'rgba(18,40,10,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], (c[1] + f[1]) / 2, 2.15 * k, Math.abs(f[1] - c[1]) / 2 + 4, 0, 0, TAU); ctx.fill();
}
