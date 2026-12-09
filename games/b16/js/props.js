'use strict';
// 木・街灯・ベンチ・噴水・旗飾り
(function () {
  const B = window.B, cam = B.cam, S = B.scene;
  const P = [0, 0, 0, 0], Q = [0, 0, 0, 0];
  const J = new Float64Array(6);
  const LIGHT = [-0.55, 0.7, -0.45];
  B.SHADOW = [0.62, 0.46]; // 影の伸びる向き（X,Z）/高さ1mあたり

  // ---- 地面の楕円（影など）
  B.groundEllipse = function (ctx, X, Z, ax, az, bx, bz) {
    B.jacobian(X, 0, Z, J);
    B.proj(X, 0, Z, P);
    ctx.save();
    ctx.transform(J[0] * ax + J[2] * az, J[3] * ax + J[5] * az, J[0] * bx + J[2] * bz, J[3] * bx + J[5] * bz, P[0], P[1]);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, B.TAU);
    ctx.restore();
  };

  // 地面のぼやけた影（中心が濃く、ふちが薄い）
  B.groundBlob = function (ctx, X, Z, ax, az, bx, bz, a) {
    B.jacobian(X, 0, Z, J);
    B.proj(X, 0, Z, P);
    ctx.save();
    ctx.transform(J[0] * ax + J[2] * az, J[3] * ax + J[5] * az, J[0] * bx + J[2] * bz, J[3] * bx + J[5] * bz, P[0], P[1]);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(0.55, `rgba(0,0,0,${a * 0.8})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, B.TAU);
    ctx.fill();
    ctx.restore();
  };

  // ---- 木
  function treeSprite(t) {
    const dpr = cam.dpr;
    B.proj(t.x, 0, t.z, P);
    B.jacobian(t.x, 0, t.z, J);
    const s = P[3], vy = Math.abs(J[4]);
    const rr = t.r * s;
    const cyc = vy * (t.h - t.r); // 樹冠中心の高さ(px)
    const pad = rr * 0.3;
    const W = Math.ceil((rr * 2.4 + pad) * dpr), H = Math.ceil((cyc + rr * 1.25 + pad) * dpr);
    if (W < 2 || H < 2 || W > 4000 || H > 4000) return null;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const ox = W / dpr / 2, oy = H / dpr - pad * 0.3;
    // 幹
    const tw = Math.max(2, 0.32 * s);
    const tg = g.createLinearGradient(ox - tw, 0, ox + tw, 0);
    tg.addColorStop(0, '#6b5444');
    tg.addColorStop(0.5, '#4a3a2f');
    tg.addColorStop(1, '#2e241d');
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(ox - tw * 0.7, oy);
    g.lineTo(ox - tw * 0.35, oy - cyc);
    g.lineTo(ox + tw * 0.35, oy - cyc);
    g.lineTo(ox + tw * 0.7, oy);
    g.closePath();
    g.fill();
    // 枝
    g.strokeStyle = '#43352b';
    g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.45;
      g.lineWidth = tw * 0.35;
      g.beginPath();
      g.moveTo(ox, oy - cyc * 0.75);
      g.lineTo(ox + Math.cos(a) * rr * 0.7, oy - cyc + Math.sin(a) * rr * 0.4);
      g.stroke();
    }
    // 樹冠：葉のかたまり
    const clumps = [];
    let sd = t.seed;
    const rn = () => {
      sd = (sd * 9301 + 49297) % 233280;
      return sd / 233280;
    };
    for (let i = 0; i < 46; i++) {
      let x, y, z;
      do {
        x = rn() * 2 - 1;
        y = rn() * 2 - 1;
        z = rn() * 2 - 1;
      } while (x * x + y * y + z * z > 1);
      clumps.push([x * 0.8, y * 0.62, z * 0.8, 0.28 + rn() * 0.14]);
    }
    // 奥から手前へ（カメラ方向 = -Z, 上から見下ろし）
    clumps.sort((a, b) => b[2] * cam.cosp - b[1] * cam.sinp - (a[2] * cam.cosp - a[1] * cam.sinp));
    const ccy = oy - cyc;
    for (const k of clumps) {
      const sx = ox + k[0] * rr, sy = ccy - k[1] * rr * cam.cosp + k[2] * rr * cam.sinp * 0.6;
      const len = Math.hypot(k[0], k[1], k[2]) || 1;
      const lit = (k[0] * LIGHT[0] + k[1] * LIGHT[1] + k[2] * LIGHT[2]) / len;
      const L = 0.55 + 0.45 * Math.max(-0.4, lit) + 0.12 * len;
      const r = k[3] * rr;
      const gr = g.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
      gr.addColorStop(0, B.rgb(120 * L, 160 * L, 70 * L));
      gr.addColorStop(0.6, B.rgb(70 * L, 112 * L, 48 * L));
      gr.addColorStop(1, B.rgb(36 * L, 66 * L, 32 * L));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(sx, sy, r, 0, B.TAU);
      g.fill();
    }
    // 葉の細かい質感
    for (let i = 0; i < 380; i++) {
      const a = rn() * B.TAU, d = Math.sqrt(rn()) * rr * 0.95;
      const sx = ox + Math.cos(a) * d, sy = ccy + Math.sin(a) * d * 0.85;
      const up = (ccy - sy) / rr - (sx - ox) / rr * 0.5;
      g.fillStyle = up > 0.1 ? 'rgba(190,215,120,0.45)' : 'rgba(20,45,20,0.35)';
      const lr = Math.max(0.8, rr * 0.035);
      g.beginPath();
      g.ellipse(sx, sy, lr, lr * 0.6, rn() * 3, 0, B.TAU);
      g.fill();
    }
    return { c, ox, oy, s, cyc, rr };
  }

  B.drawTree = function (ctx, t, time) {
    if (!t.sprite) t.sprite = treeSprite(t);
    const sp = t.sprite;
    if (!sp) return;
    B.proj(t.x, 0, t.z, P);
    const wind = Math.sin(time * 0.7 + t.seed) * 0.5 + Math.sin(time * 1.9 + t.seed * 3) * 0.2 + (B.noise1(time * 0.4 + t.seed) - 0.5) * 0.8;
    const k = wind * 0.025;
    const dw = sp.c.width / cam.dpr, dh = sp.c.height / cam.dpr;
    ctx.save();
    ctx.translate(P[0], P[1]);
    ctx.transform(1, 0, k, 1, 0, 0);
    ctx.drawImage(sp.c, -sp.ox, -sp.oy, dw, dh);
    ctx.restore();
  };
  B.treeShadow = function (ctx, t) {
    const L = t.h * 0.8;
    const cx = t.x + B.SHADOW[0] * L * 0.75, cz = t.z + B.SHADOW[1] * L * 0.75;
    const dl = Math.hypot(B.SHADOW[0], B.SHADOW[1]);
    const ux = B.SHADOW[0] / dl, uz = B.SHADOW[1] / dl;
    // 木もれ日のように、いくつかのぼやけた影を重ねる
    for (let i = 0; i < 4; i++) {
      const ox = Math.cos(t.seed + i * 1.9) * t.r * 0.35, oz = Math.sin(t.seed * 1.3 + i * 2.3) * t.r * 0.3;
      B.groundBlob(ctx, cx + ox, cz + oz, ux * t.r * 1.1, uz * t.r * 1.1, -uz * t.r * 0.85, ux * t.r * 0.85, 0.55);
    }
  };

  // ---- 街灯
  B.drawLamp = function (ctx, l, time) {
    const H = 3.7;
    const a = B.proj(l.x, 0, l.z), b = B.proj(l.x, H, l.z);
    const s = a[3];
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1f2a26';
    ctx.lineWidth = Math.max(2, 0.28 * s);
    const b1 = B.proj(l.x, 0.6, l.z);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b1[0], b1[1]);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, 0.12 * s);
    ctx.beginPath();
    ctx.moveTo(b1[0], b1[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    // 光沢
    ctx.strokeStyle = 'rgba(160,190,180,0.45)';
    ctx.lineWidth = Math.max(0.8, 0.03 * s);
    ctx.beginPath();
    ctx.moveTo(a[0] - 0.05 * s, a[1]);
    ctx.lineTo(b[0] - 0.03 * s, b[1]);
    ctx.stroke();
    // ランタン
    const c = B.proj(l.x, H + 0.45, l.z);
    const r = 0.22 * s;
    const glow = 0.25 + 0.1 * Math.sin(time * 2 + l.x);
    const gg = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], r * 2.5);
    gg.addColorStop(0, `rgba(255,240,190,${glow})`);
    gg.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(c[0], c[1], r * 2.5, 0, B.TAU);
    ctx.fill();
    ctx.fillStyle = '#f6efd8';
    ctx.beginPath();
    ctx.moveTo(c[0] - r, c[1] - r * 0.9);
    ctx.lineTo(c[0] + r, c[1] - r * 0.9);
    ctx.lineTo(c[0] + r * 0.7, c[1] + r * 1.1);
    ctx.lineTo(c[0] - r * 0.7, c[1] + r * 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1f2a26';
    ctx.lineWidth = Math.max(1, 0.04 * s);
    ctx.stroke();
    ctx.fillStyle = '#1f2a26';
    ctx.beginPath();
    ctx.moveTo(c[0] - r * 1.3, c[1] - r * 0.9);
    ctx.lineTo(c[0], c[1] - r * 1.8);
    ctx.lineTo(c[0] + r * 1.3, c[1] - r * 0.9);
    ctx.closePath();
    ctx.fill();
    l.top = [l.x, H + 0.1, l.z];
  };

  // ---- ベンチ
  B.drawBench = function (ctx, b) {
    const cs = Math.cos(b.rot), sn = Math.sin(b.rot);
    const pt = (r, y, f) => B.proj(b.x + r * cs + f * sn, y, b.z - r * sn + f * cs, [0, 0, 0, 0]);
    const s = B.proj(b.x, 0, b.z)[3];
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = Math.max(1, 0.06 * s);
    for (const r of [-0.7, 0.7]) {
      const a = pt(r, 0, -0.2), c = pt(r, 0.45, -0.2), d = pt(r, 0, 0.2), e = pt(r, 0.9, 0.25);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.moveTo(d[0], d[1]);
      ctx.lineTo(e[0], e[1]);
      ctx.stroke();
    }
    const slat = (y0, f0, y1, f1, col) => {
      const a = pt(-0.85, y0, f0), c = pt(0.85, y0, f0), d = pt(0.85, y1, f1), e = pt(-0.85, y1, f1);
      S.poly(ctx, [a[0], a[1], c[0], c[1], d[0], d[1], e[0], e[1]]);
      ctx.fillStyle = col;
      ctx.fill();
    };
    for (let i = 0; i < 3; i++) slat(0.45, -0.22 + i * 0.15, 0.45, -0.1 + i * 0.15, i % 2 ? '#9a6a42' : '#a8774c');
    for (let i = 0; i < 3; i++) slat(0.55 + i * 0.13, 0.22, 0.64 + i * 0.13, 0.24, '#93633e');
  };

  // ---- 噴水
  const drops = [];
  const ripples = [];
  const F = (B.fountain = { power: 0 });
  function spawnDrops(dt, time) {
    const pw = F.power;
    // 中央の噴き上げ
    const n = (14 + pw * 30) * dt * 30;
    for (let i = 0; i < n; i++) {
      if (drops.length > 900) break;
      const v = B.rr(2.3, 2.9) + pw * B.rr(2.6, 3.3);
      const a = B.rnd() * B.TAU, h = B.rr(0.15, 0.45) + pw * 0.3;
      drops.push({ x: 0, y: 1.95, z: 0, vx: Math.cos(a) * h, vy: v, vz: Math.sin(a) * h, life: 3 });
    }
    // お祭り：ふちから内側へアーチ
    if (pw > 0.05) {
      for (let k = 0; k < 10; k++) {
        if (B.rnd() > pw * 0.9) continue;
        const a = (k / 10) * B.TAU + 0.1;
        const R = B.W.fountainR - 0.35;
        drops.push({ x: Math.cos(a) * R, y: 0.45, z: Math.sin(a) * R, vx: -Math.cos(a) * 1.25 * B.rr(0.95, 1.05), vy: B.rr(3.3, 3.6), vz: -Math.sin(a) * 1.25 * B.rr(0.95, 1.05), life: 2 });
      }
    }
  }
  F.update = function (dt, time) {
    spawnDrops(dt, time);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.life -= dt;
      const r = Math.hypot(d.x, d.z);
      let dead = false;
      if (d.vy < 0 && r < 0.85 && d.y < 1.2 && d.y > 1.0) dead = true; // 上の皿
      if (d.y < 0.3) {
        dead = true;
        if (B.rnd() < 0.12 && ripples.length < 40) ripples.push({ x: d.x, z: d.z, t: 0 });
      }
      if (dead || d.life < 0) drops.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].t += dt;
      if (ripples[i].t > 1) ripples.splice(i, 1);
    }
  };

  function cylSide(ctx, r, y0, y1, colTop, colBot) {
    // 縦円柱の手前半分の側面
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI + (i / 24) * Math.PI; // 手前（-Z側）
      B.proj(Math.cos(a) * r, y0, Math.sin(a) * r, P);
      pts.push(P[0], P[1]);
    }
    for (let i = 24; i >= 0; i--) {
      const a = Math.PI + (i / 24) * Math.PI;
      B.proj(Math.cos(a) * r, y1, Math.sin(a) * r, P);
      pts.push(P[0], P[1]);
    }
    S.poly(ctx, pts);
    const a = B.proj(-r, 0, 0), b = B.proj(r, 0, 0);
    const g = ctx.createLinearGradient(a[0], 0, b[0], 0);
    g.addColorStop(0, colTop);
    g.addColorStop(0.35, colBot);
    g.addColorStop(1, 'rgba(60,55,50,1)');
    ctx.fillStyle = g;
    ctx.fill();
  }

  B.drawFountain = function (ctx, time) {
    const R = B.W.fountainR, rimH = 0.48, wY = 0.32, inR = R - 0.32;
    // 外壁
    cylSide(ctx, R, 0, rimH, '#d8d0c2', '#b8afa0');
    // ふちの上面
    S.ringPath(ctx, rimH, R);
    ctx.fillStyle = '#e2dbcd';
    ctx.fill();
    // 内側
    S.ringPath(ctx, rimH, inR);
    ctx.fillStyle = '#8b8478';
    ctx.fill();
    ctx.save();
    S.ringPath(ctx, rimH, inR);
    ctx.clip();
    S.ringPath(ctx, wY, inR);
    const top = B.proj(0, wY, inR), bot = B.proj(0, wY, -inR);
    const wg = ctx.createLinearGradient(0, top[1], 0, bot[1]);
    const f = S.fest;
    wg.addColorStop(0, B.rgb(150 + 40 * f, 185 + 25 * f, 200 + 30 * f));
    wg.addColorStop(0.5, B.rgb(70, 130 + 20 * f, 150 + 30 * f));
    wg.addColorStop(1, B.rgb(40, 95, 115));
    ctx.fillStyle = wg;
    ctx.fill();
    // 水面のきらめき
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + time * 0.3, rr = inR * (0.35 + 0.6 * ((i * 0.37) % 1));
      const X = Math.cos(a) * rr, Z = Math.sin(a) * rr;
      B.proj(X, wY, Z, P);
      const tw = 0.5 + 0.5 * Math.sin(time * 3 + i * 1.7);
      ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.45 * tw * (0.4 + f * 0.6)})`;
      ctx.beginPath();
      ctx.ellipse(P[0], P[1], P[3] * 0.18, P[3] * 0.04, 0, 0, B.TAU);
      ctx.fill();
    }
    // 波紋
    ctx.strokeStyle = 'rgba(230,245,255,0.5)';
    ctx.lineWidth = 1;
    for (const r of ripples) {
      B.groundEllipse(ctx, r.x, r.z, 0.1 + r.t * 0.5, 0, 0, 0.1 + r.t * 0.5);
      // groundEllipse は Y=0 基準なので水面の高さぶん上へ
      ctx.save();
      ctx.translate(0, -B.proj(r.x, 0, r.z)[3] * wY * cam.cosp);
      ctx.globalAlpha = 1 - r.t;
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // 中央の柱と皿
    cylSide(ctx, 0.32, wY, 1.05, '#d6cebf', '#b0a796');
    // 下の皿
    const bowl = (y, r, th) => {
      cylSide(ctx, r, y - th, y, '#ddd5c6', '#aaa190');
      S.ringPath(ctx, y, r);
      ctx.fillStyle = '#e4dccf';
      ctx.fill();
      S.ringPath(ctx, y, r - 0.08);
      ctx.fillStyle = B.rgb(110, 160 + f * 20, 180 + f * 20);
      ctx.fill();
    };
    bowl(1.12, 0.85, 0.16);
    // 皿からあふれる水のカーテン
    ctx.lineCap = 'round';
    for (let i = 0; i < 28; i++) {
      const a = Math.PI + (i / 27) * Math.PI;
      const x = Math.cos(a) * 0.86, z = Math.sin(a) * 0.86;
      const p1 = B.proj(x, 1.08, z), p2 = B.proj(x * 1.18, wY, z * 1.18);
      const ph = (time * 2.2 + i * 0.37) % 1;
      ctx.strokeStyle = `rgba(225,240,250,${0.25 + 0.2 * Math.sin(i * 1.3 + time * 4)})`;
      ctx.lineWidth = Math.max(1, p1[3] * 0.05);
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.quadraticCurveTo(p1[0] + (p2[0] - p1[0]) * 0.2, p1[1] + (p2[1] - p1[1]) * 0.15, p2[0], p2[1]);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      const yy = B.lerp(p1[1], p2[1], ph * ph), xx = B.lerp(p1[0], p2[0], ph);
      ctx.fillRect(xx - 1, yy - 1, 2, 2);
    }
    cylSide(ctx, 0.16, 1.12, 1.8, '#d6cebf', '#b0a796');
    bowl(1.9, 0.38, 0.1);
    // しぶき
    ctx.lineCap = 'round';
    for (const d of drops) {
      B.proj(d.x, d.y, d.z, P);
      B.proj(d.x - d.vx * 0.03, d.y - d.vy * 0.03, d.z - d.vz * 0.03, Q);
      ctx.strokeStyle = 'rgba(235,248,255,0.55)';
      ctx.lineWidth = Math.max(1, P[3] * 0.035);
      ctx.beginPath();
      ctx.moveTo(P[0], P[1]);
      ctx.lineTo(Q[0], Q[1]);
      ctx.stroke();
    }
  };
  B.fountainShadow = function (ctx) {
    const R = B.W.fountainR;
    B.groundEllipse(ctx, B.SHADOW[0] * 0.35, B.SHADOW[1] * 0.35, R * 1.05, 0, 0, R * 1.05);
    ctx.fill();
  };

  // ---- 旗飾り（万国旗風の三角旗）
  const flagCols = ['#d7263d', '#f4c430', '#1b6fc2', '#2a9d4b', '#ffffff', '#f2822c', '#8e44ad'];
  const BT = (B.bunting = { lines: [], drop: 0, vel: 0, on: false });
  BT.setup = function () {
    const L = S.lamps.map((l) => [l.x, 3.75, l.z]);
    if (L.length < 4) return;
    const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
    BT.lines = pairs.map(([i, j]) => ({ a: L[i], b: L[j], sag: 0.6 + Math.hypot(L[i][0] - L[j][0], L[i][2] - L[j][2]) * 0.035 }));
  };
  BT.update = function (dt) {
    if (!BT.on) return;
    // ばね
    const k = 40, d = 7;
    const acc = (1 - BT.drop) * k - BT.vel * d;
    BT.vel += acc * dt;
    BT.drop += BT.vel * dt;
  };
  BT.draw = function (ctx, time) {
    if (!BT.on) return;
    const lift = (1 - BT.drop) * 9;
    for (let li = 0; li < BT.lines.length; li++) {
      const ln = BT.lines[li];
      const dx = ln.b[0] - ln.a[0], dz = ln.b[2] - ln.a[2];
      const len = Math.hypot(dx, dz);
      const n = Math.floor(len / 0.55);
      const pos = (t) => {
        const y = B.lerp(ln.a[1], ln.b[1], t) - ln.sag * 4 * t * (1 - t) + lift * Math.sin(Math.PI * t);
        const sw = Math.sin(time * 1.3 + li) * 0.12 * Math.sin(Math.PI * t);
        return [ln.a[0] + dx * t - (dz / len) * sw, y, ln.a[2] + dz * t + (dx / len) * sw];
      };
      // ひも
      ctx.strokeStyle = 'rgba(250,250,245,0.9)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const p = pos(i / 24);
        B.proj(p[0], p[1], p[2], P);
        i ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]);
      }
      ctx.stroke();
      for (let i = 1; i < n; i++) {
        const t0 = (i - 0.32) / n, t1 = (i + 0.32) / n;
        const p0 = pos(t0), p1 = pos(t1), pm = pos(i / n);
        const fl = Math.sin(time * 4.2 + i * 0.9 + li * 2) * 0.12 + (B.noise1(time * 1.5 + i) - 0.5) * 0.15;
        const tip = [pm[0] - (dz / len) * fl, pm[1] - 0.36, pm[2] + (dx / len) * fl];
        const a = B.proj(p0[0], p0[1], p0[2], [0, 0, 0, 0]);
        const b = B.proj(p1[0], p1[1], p1[2], [0, 0, 0, 0]);
        const c = B.proj(tip[0], tip[1], tip[2], [0, 0, 0, 0]);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.lineTo(c[0], c[1]);
        ctx.closePath();
        const col = flagCols[(i + li * 3) % flagCols.length];
        ctx.fillStyle = col;
        ctx.fill();
        // 布の陰
        ctx.fillStyle = fl > 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        ctx.lineTo(b[0], b[1]);
        ctx.lineTo(c[0], c[1]);
        ctx.closePath();
        ctx.fill();
      }
    }
  };
})();
