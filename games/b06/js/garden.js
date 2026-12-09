'use strict';
// ---- 庭：芝生・フェンス・植え込み・大きな木・草・すずめ・いぬ ----
const TREE = { items: [], rustle: 0, snag: [0.15, 8.3, 0.65], top: 9.6 };
const GARDEN = { spots: [], shrubs: [], flowers: [], blades: [], sparrows: [], dog: null };

function treeSway(y, ph) {
  const f = Math.pow(clamp(y / 9.6, 0, 1), 1.5);
  return f * (G.wind * 0.13 + Math.sin(G.time * 1.1 + ph) * 0.035 + TREE.rustle * Math.sin(G.real * 23 + ph * 3) * 0.08);
}
function snagPos() {
  const s = TREE.snag; return [s[0] + treeSway(s[1], 0.7), s[1] + TREE.rustle * 0.02 * Math.sin(G.real * 19), s[2]];
}

function bakeClump(r, bright, seed) {
  const pxm = 110, S = Math.min(256, Math.ceil(r * 2.5 * pxm)), cv = document.createElement('canvas');
  cv.width = cv.height = S; const c = cv.getContext('2d'), rn = mulberry32(seed), R0 = S / 2.5, m = S / 2;
  const base = [64 + rn() * 14, 112 + rn() * 22, 46 + rn() * 10];
  const g = c.createRadialGradient(m - R0 * 0.3, m - R0 * 0.35, R0 * 0.1, m, m, R0 * 1.05);
  g.addColorStop(0, col(mulc(base, 0.95 * bright))); g.addColorStop(1, col(mulc(base, 0.5 * bright)));
  c.fillStyle = g; c.beginPath(); c.arc(m, m, R0, 0, TAU); c.fill();
  const n = 240;
  for (let i = 0; i < n; i++) {
    const a = rn() * TAU, d = Math.pow(rn(), 0.45) * R0 * 1.12;
    const px = Math.cos(a) * d, py = Math.sin(a) * d;
    const l = clamp(0.72 + 0.5 * (-px / R0 * 0.55 - py / R0 * 0.8) + (rn() - 0.5) * 0.25, 0.35, 1.35) * bright;
    let lc = mulc(base, l);
    if (rn() < 0.12) lc = mixc(lc, [190, 214, 120], 0.35);
    c.fillStyle = col(lc);
    c.save(); c.translate(m + px, m + py); c.rotate(rn() * TAU);
    const lw = R0 * (0.08 + rn() * 0.05);
    c.beginPath(); c.ellipse(0, 0, lw, lw * 0.52, 0, 0, TAU); c.fill(); c.restore();
  }
  return cv;
}

function gardenInit() {
  const r = mulberry32(4242);
  // 木の葉のかたまり
  const ells = [
    { c: [2.2, 6.3, 2.5], R: [2.3, 2.3, 1.1], n: 40, s: [0.6, 0.95] },
    { c: [0.85, 7.75, 1.7], R: [1.25, 0.95, 0.6], n: 16, s: [0.45, 0.75] },
    { c: [2.4, 8.55, 2.4], R: [1.5, 1.0, 0.8], n: 16, s: [0.5, 0.8] },
  ];
  const center = [2.0, 6.8, 2.3];
  for (const e of ells) for (let i = 0; i < e.n; i++) {
    let u = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]; const L = Math.hypot(u[0], u[1], u[2]) || 1; u = u.map(v => v / L);
    const s = 0.5 + 0.5 * Math.sqrt(r());
    const p = [e.c[0] + e.R[0] * u[0] * s, e.c[1] + e.R[1] * u[1] * s, e.c[2] + e.R[2] * u[2] * s];
    if (p[1] > TREE.top - 0.4) p[1] = TREE.top - 0.4 - r() * 0.3;
    const d = [p[0] - center[0], p[1] - center[1], p[2] - center[2]], dl = Math.hypot(d[0], d[1], d[2]) || 1;
    const bright = clamp(0.82 + 0.32 * (-d[0] / dl * 0.5 + d[1] / dl * 0.65 - d[2] / dl * 0.4) * Math.min(1, dl / 2), 0.55, 1.18);
    const rad = e.s[0] + (e.s[1] - e.s[0]) * r();
    TREE.items.push({ t: 'c', p, r: rad, spr: bakeClump(rad, bright, 100 + TREE.items.length), ph: r() * TAU, z: p[2] });
  }
  const limbs = [
    [[3.3, 0, 3.0, 0.3], [3.05, 1.6, 2.8, 0.26], [2.65, 3.2, 2.52, 0.22]],
    [[2.6, 3.2, 2.5, 0.17], [1.8, 4.8, 2.2, 0.13], [1.0, 6.3, 1.8, 0.1], [0.5, 7.5, 1.3, 0.07], [0.22, 8.15, 0.85, 0.045], [0.15, 8.3, 0.65, 0.03]],
    [[2.6, 3.2, 2.5, 0.15], [3.4, 5.0, 2.7, 0.11], [3.7, 6.8, 2.8, 0.08], [3.5, 8.4, 2.6, 0.05]],
    [[2.6, 3.4, 2.5, 0.13], [2.3, 5.6, 2.4, 0.1], [2.1, 7.6, 2.3, 0.07], [2.0, 9.1, 2.2, 0.04]],
    [[1.8, 4.8, 2.2, 0.07], [1.0, 5.1, 2.0, 0.05], [0.4, 5.5, 1.8, 0.03]],
    [[3.4, 5.0, 2.7, 0.06], [4.4, 5.7, 2.8, 0.04]],
  ];
  for (const L of limbs) for (let i = 0; i < L.length - 1; i++) TREE.items.push({ t: 'b', a: L[i], b: L[i + 1], z: (L[i][2] + L[i + 1][2]) / 2 + 0.05 });
  TREE.items.sort((a, b) => b.z - a.z);
  // 芝生のむら
  for (let i = 0; i < 70; i++) GARDEN.spots.push([rr(-14, 14), rr(-3, 5.2), rr(0.3, 0.9), r() < 0.5 ? 1 : -1]);
  // 植え込みと花
  for (let x = -22; x < 22; x += 0.75 + r() * 0.35) GARDEN.shrubs.push([x, 5.05 + r() * 0.15, 0.45 + r() * 0.25, 0.55 + r() * 0.45, r() < 0.18 ? 1 : 0, r()]);
  const fc = [[246, 150, 30], [250, 210, 40], [150, 90, 200], [232, 60, 70], [255, 255, 255], [240, 120, 170]];
  for (let i = 0; i < 160; i++) GARDEN.flowers.push([rr(-16, 16), rr(4.45, 4.75), rr(0.12, 0.3), fc[r() * fc.length | 0]]);
  // 手前の草
  for (let i = 0; i < 950; i++) {
    const x = rr(-8, 8), z = i < 700 ? rr(-3.6, -1.2) : rr(-5.6, -3.6);
    if (Math.abs(x) < 2.3 && z > -2.05) continue;
    GARDEN.blades.push([x, z, rr(0.05, 0.12), rr(-0.03, 0.03), r() * 4 | 0, r() * TAU]);
  }
  GARDEN.blades.sort((a, b) => b[1] - a[1]);
  // すずめ
  for (let i = 0; i < 2; i++) GARDEN.sparrows.push({ x: -1.4 + i * 0.6, z: -2.8 + i * 0.2, y: 0, dir: i ? -1 : 1, st: 'ground', t: r() * 2, peck: 0, hopv: 0, vx: 0, vy: 0, vz: 0, away: 0 });
  GARDEN.dog = { x: 1.35, z: -2.85, hop: 0, hv: 0, wag: 0, look: 0, ex: 0 };
}

function drawLawn(ctx) {
  const c = G.cam, W = G.W, H = G.H;
  const top = proj(0, 0, 5.5)[1];
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, 'rgb(122,160,78)'); g.addColorStop(0.35, 'rgb(104,152,62)'); g.addColorStop(1, 'rgb(84,140,50)');
  ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top + 2);
  // 刈り込みのしま
  ctx.fillStyle = 'rgba(255,255,240,0.05)';
  for (let x = -30; x < 30; x += 3) quad(ctx, proj(x, 0, 5.5), proj(x + 1.5, 0, 5.5), proj(x + 1.5, 0, -4.5), proj(x, 0, -4.5), ctx.fillStyle);
  for (const s of GARDEN.spots) {
    const p = proj(s[0], 0, s[1]);
    ctx.fillStyle = s[3] > 0 ? 'rgba(60,100,30,0.06)' : 'rgba(190,210,120,0.05)';
    ctx.beginPath(); ctx.ellipse(p[0], p[1], s[2] * p[2], s[2] * p[2] * G.cam.h / (s[1] + G.cam.D), 0, 0, TAU); ctx.fill();
  }
}

function drawFence(ctx) {
  const z = 5.5, W = G.W, c = G.cam;
  const xl = unproj(-20, 0, z)[0], xr = unproj(W + 20, 0, z)[0];
  const b = proj(0, 0, z)[1], t = proj(0, 1.85, z)[1], k = c.F / (z + c.D);
  for (let i = 0; i < 9; i++) {
    const y0 = proj(0, 0.05 + i * 0.2, z)[1], y1 = proj(0, 0.05 + i * 0.2 + 0.18, z)[1];
    const v = 0.92 + 0.08 * Math.sin(i * 7.3);
    const g = ctx.createLinearGradient(0, y1, 0, y0);
    g.addColorStop(0, col(mulc([186, 142, 98], v * 1.05))); g.addColorStop(1, col(mulc([160, 118, 78], v)));
    ctx.fillStyle = g; ctx.fillRect(0, y1, W, y0 - y1);
  }
  ctx.fillStyle = 'rgba(60,40,24,0.75)';
  for (let i = 0; i <= 9; i++) { const y = proj(0, 0.03 + i * 0.2, z)[1]; ctx.fillRect(0, y - Math.max(0.6, 0.012 * k), W, Math.max(0.8, 0.02 * k)); }
  for (let x = Math.floor(xl / 1.8) * 1.8; x < xr; x += 1.8) {
    const p = proj(x, 0, z)[0];
    ctx.fillStyle = 'rgba(96,66,40,0.55)'; ctx.fillRect(p - 0.045 * k, t, 0.09 * k, b - t);
  }
  ctx.fillStyle = 'rgb(140,104,70)'; ctx.fillRect(0, t - 0.05 * k, W, 0.06 * k);
  ctx.fillStyle = 'rgba(255,240,210,0.25)'; ctx.fillRect(0, t - 0.05 * k, W, 0.02 * k);
}

function drawHedge(ctx) {
  for (const s of GARDEN.shrubs) {
    const sw = Math.sin(G.time * 1.3 + s[5] * 9) * 0.015 + G.wind * 0.02;
    const p = proj(s[0] + sw, s[3] * 0.5, s[1]), k = p[2];
    if (p[0] < -80 || p[0] > G.W + 80) continue;
    const rx = s[2] * k, ry = s[3] * 0.55 * k;
    const base = s[4] ? [96, 120, 190] : [58, 104, 48];
    const g = ctx.createRadialGradient(p[0] - rx * 0.35, p[1] - ry * 0.4, rx * 0.1, p[0], p[1], rx * 1.1);
    g.addColorStop(0, col(mulc(base, 1.25))); g.addColorStop(1, col(mulc(base, 0.62)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1], rx, ry, 0, 0, TAU); ctx.fill();
    if (s[4]) { // あじさい
      ctx.fillStyle = 'rgba(170,190,250,0.7)';
      for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc(p[0] + (j - 1.5) * rx * 0.42, p[1] - ry * 0.35 + (j % 2) * ry * 0.3, rx * 0.22, 0, TAU); ctx.fill(); }
    }
  }
  for (const f of GARDEN.flowers) {
    const p = proj(f[0] + Math.sin(G.time * 2 + f[0] * 3) * 0.01, f[2], f[1]), k = p[2];
    if (p[0] < -10 || p[0] > G.W + 10) continue;
    ctx.strokeStyle = 'rgb(60,110,46)'; ctx.lineWidth = Math.max(0.6, 0.012 * k);
    const b = proj(f[0], 0, f[1]);
    ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    ctx.fillStyle = col(f[3]); ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.2, 0.05 * k), 0, TAU); ctx.fill();
  }
}

function drawTreeShadow(ctx) {
  const p = proj(4.3, 0, 4.0), k = p[2];
  const a = 0.08 + 0.16 * G.sunOut;
  const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 2.8 * k);
  g.addColorStop(0, 'rgba(20,50,10,' + a + ')'); g.addColorStop(1, 'rgba(20,50,10,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1], 2.8 * k, 2.2 * k * G.cam.h / (4.0 + G.cam.D), 0, 0, TAU); ctx.fill();
}

function drawTree(ctx) {
  for (const it of TREE.items) {
    if (it.t === 'c') {
      const p = it.p, dx = treeSway(p[1], it.ph);
      const q = proj(p[0] + dx, p[1], p[2]), s = it.r * 2.5 * q[2];
      ctx.drawImage(it.spr, q[0] - s / 2, q[1] - s / 2, s, s);
    } else {
      const a = it.a, b = it.b;
      const pa = proj(a[0] + treeSway(a[1], 0.7), a[1], a[2]), pb = proj(b[0] + treeSway(b[1], 0.7), b[1], b[2]);
      const ra = a[3] * pa[2], rb = b[3] * pb[2];
      const ang = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
      ctx.fillStyle = 'rgb(88,74,62)';
      ctx.beginPath();
      ctx.moveTo(pa[0] + nx * ra, pa[1] + ny * ra); ctx.lineTo(pb[0] + nx * rb, pb[1] + ny * rb);
      ctx.arc(pb[0], pb[1], rb, ang + Math.PI / 2, ang - Math.PI / 2, true);
      ctx.lineTo(pa[0] - nx * ra, pa[1] - ny * ra);
      ctx.arc(pa[0], pa[1], ra, ang - Math.PI / 2, ang + Math.PI / 2, true);
      ctx.fill();
      // 光の当たる側
      ctx.strokeStyle = 'rgba(190,172,150,0.45)'; ctx.lineWidth = Math.max(0.8, (ra + rb) * 0.28);
      const s = nx > 0 ? -1 : 1;
      ctx.beginPath(); ctx.moveTo(pa[0] + s * nx * ra * 0.5, pa[1] + s * ny * ra * 0.5); ctx.lineTo(pb[0] + s * nx * rb * 0.5, pb[1] + s * ny * rb * 0.5); ctx.stroke();
    }
  }
}

function drawGrass(ctx, front) {
  const cols = ['rgb(70,128,42)', 'rgb(96,152,56)', 'rgb(122,170,70)', 'rgb(58,112,38)'];
  for (let ci = 0; ci < 4; ci++) {
    ctx.strokeStyle = cols[ci]; ctx.beginPath();
    let lw = 1;
    for (const b of GARDEN.blades) {
      if (b[4] !== ci || (b[1] <= -2.75) !== front) continue;
      const p = proj(b[0], 0, b[1]), k = p[2];
      if (p[0] < -10 || p[0] > G.W + 10 || p[1] > G.H + 20) continue;
      const lean = b[3] + G.wind * 0.035 + Math.sin(G.time * 2.4 + b[5] + b[0] * 0.8) * 0.014;
      const t = proj(b[0] + lean, b[2], b[1]);
      ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[0] + (t[0] - p[0]) * 0.2, (p[1] + t[1]) / 2, t[0], t[1]);
      lw = Math.max(1, 0.013 * k);
    }
    ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
  }
}

// ---- すずめ ----
function updateSparrows(dt, scare) {
  for (const s of GARDEN.sparrows) {
    s.t -= dt;
    if (s.st === 'ground') {
      if (scare) { s.st = 'fly'; s.vx = (s.x < 0 ? -1 : 1) * rr(2.5, 3.5); s.vy = rr(2.5, 3.5); s.vz = rr(1, 3); s.dir = Math.sign(s.vx); AU.chirp(); continue; }
      s.peck = Math.max(0, s.peck - dt * 4);
      if (s.y > 0 || s.hopv > 0) { s.hopv -= 18 * dt; s.y += s.hopv * dt; s.x += s.dir * 0.5 * dt; if (s.y <= 0) { s.y = 0; s.hopv = 0; } }
      if (s.t < 0) {
        const r = RND();
        if (r < 0.45) { s.hopv = 1.6; if (Math.abs(s.x) > 1.6) s.dir = -Math.sign(s.x); }
        else if (r < 0.8) s.peck = 1;
        else s.dir *= -1;
        if (RND() < 0.08) AU.chirp();
        s.t = rr(0.25, 1.1);
      }
    } else if (s.st === 'fly') {
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy += 0.5 * dt;
      if (s.y > 7) { s.st = 'away'; s.away = rr(8, 13); }
    } else if (s.st === 'away') {
      s.away -= dt;
      if (s.away < 0) { s.st = 'land'; s.x = (RND() < 0.5 ? -1 : 1) * 4.5; s.y = 3.5; s.z = -2.8 + RND() * 0.3; s.dir = -Math.sign(s.x); }
    } else if (s.st === 'land') {
      const tx = s.dir > 0 ? -0.9 : 0.3;
      s.x += (tx - s.x) * 1.6 * dt; s.y = Math.max(0, s.y - 2.4 * dt);
      if (s.y <= 0) { s.st = 'ground'; s.t = 0.5; }
    }
  }
}
function drawSparrow(ctx, s) {
  if (s.st === 'away') return;
  const p = proj(s.x, s.y, s.z), k = p[2] * 0.95, d = s.dir;
  const flying = s.st !== 'ground';
  ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(d * k, k);
  if (!flying) { ctx.fillStyle = 'rgba(20,40,10,0.22)'; ctx.beginPath(); ctx.ellipse(0, 0, 0.07, 0.015, 0, 0, TAU); ctx.fill(); }
  const pk = s.peck > 0 ? Math.sin(s.peck * Math.PI) : 0;
  ctx.rotate(flying ? -0.2 : pk * 0.5);
  // 足
  ctx.strokeStyle = 'rgb(120,90,70)'; ctx.lineWidth = 0.006;
  if (!flying) { ctx.beginPath(); ctx.moveTo(-0.01, -0.03); ctx.lineTo(-0.012, 0); ctx.moveTo(0.012, -0.03); ctx.lineTo(0.015, 0); ctx.stroke(); }
  // 尾
  ctx.fillStyle = 'rgb(84,60,42)'; ctx.beginPath(); ctx.moveTo(-0.05, -0.07); ctx.lineTo(-0.115, -0.1); ctx.lineTo(-0.11, -0.08); ctx.lineTo(-0.04, -0.05); ctx.fill();
  // 体
  ctx.fillStyle = 'rgb(214,204,186)'; ctx.beginPath(); ctx.ellipse(0, -0.06, 0.06, 0.035, -0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgb(142,98,62)'; ctx.beginPath(); ctx.ellipse(-0.01, -0.072, 0.055, 0.026, -0.2, Math.PI, TAU); ctx.fill();
  // 羽
  const flap = flying ? Math.sin(G.real * 40) : 0;
  ctx.fillStyle = 'rgb(112,76,48)';
  ctx.beginPath(); ctx.ellipse(-0.015, -0.075 - flap * 0.03, 0.042, 0.018 + Math.abs(flap) * 0.02, -0.25 - flap * 0.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(245,235,215,0.8)'; ctx.lineWidth = 0.004; ctx.beginPath(); ctx.moveTo(-0.04, -0.072); ctx.lineTo(0.0, -0.08); ctx.stroke();
  // 頭
  ctx.fillStyle = 'rgb(226,220,210)'; ctx.beginPath(); ctx.arc(0.05, -0.098, 0.026, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgb(122,70,44)'; ctx.beginPath(); ctx.arc(0.05, -0.1, 0.026, Math.PI * 1.05, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = 'rgb(30,26,24)'; ctx.beginPath(); ctx.arc(0.047, -0.087, 0.007, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0.066, -0.1, 0.004, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.073, -0.098); ctx.lineTo(0.09, -0.094); ctx.lineTo(0.073, -0.09); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0.062, -0.075, 0.01, 0.008, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---- いぬ（柴犬、ふせ） ----
function updateDog(dt, excite, lookY) {
  const d = GARDEN.dog;
  d.ex = Math.max(d.ex - dt * 0.35, excite ? 1 : 0, 0);
  d.wag += dt * (5 + 14 * d.ex);
  d.look += (clamp(lookY / 7, 0, 1) - d.look) * (1 - Math.exp(-dt * 3));
  if (d.hop <= 0 && d.ex > 0.6 && RND() < dt * 2) d.hv = 1.6;
  if (d.hv !== 0 || d.hop > 0) { d.hv -= 9.8 * dt; d.hop += d.hv * dt; if (d.hop <= 0) { d.hop = 0; d.hv = 0; } }
}
function drawDog(ctx) {
  const d = GARDEN.dog, p = proj(d.x, d.hop, d.z), k = p[2], g0 = proj(d.x, 0, d.z);
  const tan = [200, 124, 62], cream = [246, 234, 212], br = 0.82 + 0.18 * G.light;
  const T = c => col(mulc(c, br));
  ctx.save(); ctx.translate(g0[0], g0[1]); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(20,40,10,' + (0.18 + 0.12 * G.sunOut) + ')'; ctx.beginPath(); ctx.ellipse(0.12, 0, 0.42, 0.06, 0, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(-k, k);
  const breath = Math.sin(G.real * 2.2) * 0.006;
  // しっぽ（くるん）
  ctx.save(); ctx.translate(0.36, -0.3); ctx.rotate(Math.sin(d.wag) * 0.35);
  ctx.strokeStyle = T(tan); ctx.lineWidth = 0.07; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -0.04, 0.06, Math.PI * 0.6, Math.PI * 2.3); ctx.stroke();
  ctx.strokeStyle = T(cream); ctx.lineWidth = 0.025; ctx.beginPath(); ctx.arc(0, -0.04, 0.045, Math.PI * 0.9, Math.PI * 2.0); ctx.stroke();
  ctx.restore();
  // 胴
  ctx.fillStyle = T(tan); ctx.beginPath(); ctx.ellipse(0.16, -0.17 - breath, 0.3, 0.14 + breath, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = T(cream); ctx.beginPath(); ctx.ellipse(0.12, -0.08, 0.24, 0.06, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = T(mulc(tan, 0.92)); ctx.beginPath(); ctx.ellipse(0.34, -0.13, 0.13, 0.11, 0, 0, TAU); ctx.fill();
  // 前足
  ctx.fillStyle = T(cream);
  ctx.beginPath(); ctx.ellipse(-0.17, -0.03, 0.13, 0.035, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-0.13, -0.02, 0.13, 0.035, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = T(cream); ctx.beginPath(); ctx.ellipse(-0.06, -0.17, 0.1, 0.12, 0, 0, TAU); ctx.fill();
  // 頭
  ctx.save(); ctx.translate(-0.1, -0.36); ctx.rotate(-0.45 * d.look + Math.sin(G.real * 0.7) * 0.05);
  ctx.fillStyle = T(tan);
  ctx.beginPath(); ctx.moveTo(-0.08, -0.06); ctx.lineTo(-0.06, -0.17); ctx.lineTo(0.0, -0.08); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.02, -0.07); ctx.lineTo(0.07, -0.17); ctx.lineTo(0.1, -0.05); ctx.fill();
  ctx.fillStyle = 'rgb(230,170,150)';
  ctx.beginPath(); ctx.moveTo(-0.065, -0.075); ctx.lineTo(-0.058, -0.14); ctx.lineTo(-0.02, -0.08); ctx.fill();
  ctx.fillStyle = T(tan); ctx.beginPath(); ctx.ellipse(0, 0, 0.115, 0.1, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = T(cream);
  ctx.beginPath(); ctx.ellipse(-0.08, 0.035, 0.08, 0.055, 0.1, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-0.03, -0.035, 0.022, 0.012, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgb(28,22,20)';
  ctx.beginPath(); ctx.ellipse(-0.155, 0.02, 0.022, 0.017, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-0.05, -0.012, 0.016, 0.02, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(-0.055, -0.02, 0.005, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgb(60,40,36)'; ctx.lineWidth = 0.008;
  ctx.beginPath(); ctx.moveTo(-0.15, 0.045); ctx.quadraticCurveTo(-0.12, 0.07, -0.09, 0.055); ctx.stroke();
  if (d.ex > 0.3) { ctx.fillStyle = 'rgb(226,100,110)'; ctx.beginPath(); ctx.ellipse(-0.12, 0.075, 0.017, 0.025, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
  ctx.restore();
}
