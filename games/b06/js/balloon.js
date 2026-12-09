'use strict';
// ---- 風船：木にひっかかった4つ → とったら1人に1つずつ ----
const BAL = { list: [], caught: false };

function balloonInit() {
  const cols = [[222, 36, 50], [250, 192, 28], [38, 124, 230], [60, 178, 92]];
  const offs = [[-0.45, 0.8, 0.05], [0.3, 1.0, -0.05], [-0.06, 1.28, 0.08], [0.55, 0.72, 0.1]];
  const s = TREE.snag;
  for (let i = 0; i < 4; i++) {
    const o = offs[i];
    BAL.list.push({ c: cols[i], p: [s[0] + o[0], s[1] + o[1], s[2] + o[2]], v: [0, 0, 0], L: Math.hypot(o[0], o[1], o[2]), kid: -1, tr: 1, from: null, ph: RND() * TAU, A: s.slice(), tail: 0.45 + i * 0.05 });
  }
}

function balloonUpdate(dt, kids, rdt) {
  const list = BAL.list;
  for (const b of list) {
    let A;
    if (b.kid < 0) A = snagPos();
    else {
      const k = kids[b.kid], h = kidHandWorld(k);
      if (b.tr < 1) { b.tr = Math.min(1, b.tr + rdt / 0.8); const e = sstep(0, 1, b.tr); A = [lerp(b.from[0], h[0], e), lerp(b.from[1], h[1], e), lerp(b.from[2], h[2], e)]; }
      else A = h;
    }
    b.A = A;
    const v = b.v;
    v[1] += 3.6 * dt;
    v[0] += (G.wind * 0.9 + Math.sin(G.time * 0.9 + b.ph) * 0.3) * dt;
    v[2] += Math.sin(G.time * 0.7 + b.ph * 2) * 0.15 * dt;
    for (const o of list) {
      if (o === b) continue;
      const dx = b.p[0] - o.p[0], dy = b.p[1] - o.p[1], dz = b.p[2] - o.p[2], d = Math.hypot(dx, dy, dz);
      if (d < 0.52 && d > 1e-4) { const f = (0.52 - d) * 6; v[0] += dx / d * f * dt * 10; v[1] += dy / d * f * dt * 4; v[2] += dz / d * f * dt * 4; }
    }
    // 頭にぶつからない
    if (b.kid >= 0) {
      for (const k of kids) {
        const hy = kidFootY(k) + k.J.headY * KS, dx = b.p[0] - k.x, dy = b.p[1] - hy, dz = b.p[2] - k.z, d = Math.hypot(dx, dy, dz);
        if (d < 0.38 && d > 1e-4) { const push = 0.38 - d; b.p[0] += dx / d * push; b.p[1] += dy / d * push; b.p[2] += dz / d * push; const vn = (v[0] * dx + v[1] * dy + v[2] * dz) / d; if (vn < 0) { v[0] -= vn * dx / d; v[1] -= vn * dy / d; v[2] -= vn * dz / d; } }
      }
    }
    const damp = Math.exp(-1.5 * dt); v[0] *= damp; v[1] *= damp; v[2] *= damp;
    b.p[0] += v[0] * dt; b.p[1] += v[1] * dt; b.p[2] += v[2] * dt;
    if (b.kid >= 0) b.p[2] = clamp(b.p[2], -0.6, 0.6);
    const dx = b.p[0] - A[0], dy = b.p[1] - A[1], dz = b.p[2] - A[2], d = Math.hypot(dx, dy, dz);
    if (d > b.L) {
      b.p[0] = A[0] + dx / d * b.L; b.p[1] = A[1] + dy / d * b.L; b.p[2] = A[2] + dz / d * b.L;
      const vn = (v[0] * dx + v[1] * dy + v[2] * dz) / d;
      if (vn > 0) { v[0] -= vn * dx / d; v[1] -= vn * dy / d; v[2] -= vn * dz / d; }
    }
  }
}

function drawBalloonString(ctx, b) {
  const p = proj(b.p[0], b.p[1], b.p[2]), A = proj(b.A[0], b.A[1], b.A[2]), k = p[2];
  const tilt = clamp(Math.atan2(p[0] - A[0], A[1] - p[1]), -0.7, 0.7);
  const kx = p[0] - Math.sin(tilt) * 0.31 * k, ky = p[1] + Math.cos(tilt) * 0.31 * k;
  const dw = Math.hypot(b.p[0] - b.A[0], b.p[1] - b.A[1], b.p[2] - b.A[2]);
  const slack = Math.sqrt(Math.max(0, b.L * b.L - dw * dw)) * 0.6 * k;
  ctx.strokeStyle = 'rgba(248,248,244,0.9)'; ctx.lineWidth = Math.max(1, 0.012 * k);
  ctx.beginPath(); ctx.moveTo(kx, ky);
  ctx.quadraticCurveTo((kx + A[0]) / 2 + slack * 0.6 * Math.sin(G.time * 2 + b.ph), (ky + A[1]) / 2 + slack, A[0], A[1]);
  if (b.kid < 0) { // ひっかかった余りのひも
    const sw = Math.sin(G.time * 1.6 + b.ph) * 0.06 + G.wind * 0.05;
    const e = proj(b.A[0] + sw + (b.ph - 3) * 0.03, b.A[1] - b.tail, b.A[2]);
    ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(A[0] + (e[0] - A[0]) * 0.2, (A[1] + e[1]) / 2, e[0], e[1]);
  }
  ctx.stroke();
  b._t = tilt; b._s = p;
}

function drawBalloon(ctx, b) {
  const p = b._s || proj(b.p[0], b.p[1], b.p[2]), k = p[2], tilt = b._t || 0;
  const c = mulc(b.c, 0.82 + 0.18 * G.light);
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(tilt + Math.sin(G.time * 1.3 + b.ph) * 0.04);
  const rx = 0.25 * k, ry = 0.3 * k;
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.bezierCurveTo(rx * 1.38, -ry, rx * 1.25, ry * 0.55, 0, ry);
  ctx.bezierCurveTo(-rx * 1.25, ry * 0.55, -rx * 1.38, -ry, 0, -ry);
  const g = ctx.createRadialGradient(-rx * 0.35, -ry * 0.4, rx * 0.05, 0, 0, ry * 1.15);
  g.addColorStop(0, col(mixc(c, [255, 255, 255], 0.5))); g.addColorStop(0.35, col(c)); g.addColorStop(1, col(mulc(c, 0.5)));
  ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.3 * G.sunOut) + ')';
  ctx.beginPath(); ctx.ellipse(-rx * 0.38, -ry * 0.45, rx * 0.16, ry * 0.24, -0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = col(mulc(c, 0.7));
  ctx.beginPath(); ctx.moveTo(0, ry * 0.96); ctx.lineTo(rx * 0.14, ry * 1.1); ctx.lineTo(-rx * 0.14, ry * 1.1); ctx.closePath(); ctx.fill();
  ctx.restore();
}
