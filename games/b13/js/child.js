'use strict';
// ---------------------------------------------------------------
//  トランポリンで跳ぶ女の子（正面）
//  ローカル座標：原点＝足の裏の中央、単位メートル、上が負
// ---------------------------------------------------------------
const Child = (function () {
  const SKIN = [250, 214, 188], HAIR = [70, 45, 32], SHIRT = [255, 124, 110], SHORTS = [70, 112, 182], TIE = [255, 206, 64];
  const LITDIR = [-0.82, -0.57];

  function limbGrad(ctx, x1, y1, x2, y2, r, base, skin) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    let nx = -dy / L, ny = dx / L;
    if (nx * LITDIR[0] + ny * LITDIR[1] < 0) { nx = -nx; ny = -ny; }
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const g = ctx.createLinearGradient(mx + nx * r, my + ny * r, mx - nx * r, my - ny * r);
    g.addColorStop(0, cs(addc(scalec(base, 1.04), 14)));
    g.addColorStop(0.35, cs(base));
    g.addColorStop(0.78, cs(skin ? mixc(scalec(base, 0.84), [230, 140, 120], 0.12) : scalec(base, 0.8)));
    g.addColorStop(1, cs(skin ? mixc(scalec(base, 0.7), [200, 110, 100], 0.15) : scalec(base, 0.66)));
    return g;
  }
  function capsule(ctx, x1, y1, r1, x2, y2, r2, base, skin) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    if (L < 1e-5) { ctx.beginPath(); ctx.arc(x1, y1, Math.max(r1, r2), 0, TAU); ctx.fillStyle = cs(base); ctx.fill(); return; }
    const a = Math.atan2(dy, dx);
    const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
    ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
    ctx.arc(x2, y2, r2, a + Math.PI / 2, a - Math.PI / 2, true);
    ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
    ctx.arc(x1, y1, r1, a - Math.PI / 2, a + Math.PI / 2, true);
    ctx.closePath();
    ctx.fillStyle = limbGrad(ctx, x1, y1, x2, y2, Math.max(r1, r2), base, skin);
    ctx.fill();
  }

  // 姿勢から骨格（y上向き）を計算
  function skeleton(P) {
    const c = P.crouch, sp = P.spread, st = P.stretch;
    const al = c * 1.3, be = c * 0.8;
    const thigh = 0.25, shin = 0.245;
    let ankleY, kneeY, hipY;
    if (P.air) {
      hipY = 0.56 + 0.02 * st;
      kneeY = hipY - thigh * Math.cos(al) * (1 - 0.15 * sp);
      ankleY = kneeY - shin * Math.cos(be) * (1 - 0.1 * sp);
    } else {
      ankleY = 0.062 + 0.035 * st;
      kneeY = ankleY + shin * Math.cos(be);
      hipY = kneeY + thigh * Math.cos(al);
    }
    const lean = c * 0.42;
    const shY = hipY + 0.31 * Math.cos(lean) + 0.004 * Math.sin(P.breath);
    return {
      hipY, kneeY, ankleY, shY,
      hipX: 0.062, kneeX: 0.07 + 0.05 * c + 0.12 * sp, ankleX: 0.066 + 0.02 * c + 0.21 * sp,
      headY: shY + 0.048 + 0.098,
    };
  }

  function drawFoot(ctx, x, y, side, P) {
    // y: 足首（ローカル、上が負）
    const point = P.air ? sat(0.4 + P.stretch * 0.6) : P.stretch * 0.7;
    const w = 0.04, h = lerp(0.05, 0.085, point);
    ctx.save(); ctx.translate(x, y); ctx.rotate(side * (0.18 - point * 0.1));
    const g = ctx.createLinearGradient(-w, 0, w, 0);
    g.addColorStop(0, cs(addc(SKIN, 6))); g.addColorStop(0.6, cs(SKIN)); g.addColorStop(1, cs(scalec(SKIN, 0.78)));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w * 0.75, -0.012);
    ctx.quadraticCurveTo(-w * 1.15, h * 0.75, -w * 0.4, h);
    ctx.quadraticCurveTo(0, h * 1.08, w * 0.45, h);
    ctx.quadraticCurveTo(w * 1.15, h * 0.75, w * 0.75, -0.012);
    ctx.closePath(); ctx.fill();
    // 足の指
    ctx.strokeStyle = 'rgba(200,130,110,0.45)'; ctx.lineWidth = 0.003;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) { ctx.moveTo(i * w * 0.32, h * 0.82); ctx.lineTo(i * w * 0.32, h * 0.98); }
    ctx.stroke();
    ctx.restore();
  }

  function drawPigtail(ctx, x, y, ang, side) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(side * ang);
    const L = 0.16, W = 0.03;
    const g = ctx.createLinearGradient(-W, 0, W, 0);
    g.addColorStop(0, cs(addc(HAIR, 34))); g.addColorStop(0.45, cs(HAIR)); g.addColorStop(1, cs(scalec(HAIR, 0.6)));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-0.012, 0);
    ctx.bezierCurveTo(-W * 1.5, L * 0.3, -W * 1.1, L * 0.75, side * 0.006, L);
    ctx.bezierCurveTo(W * 1.1, L * 0.75, W * 1.5, L * 0.3, 0.012, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,120,90,0.35)'; ctx.lineWidth = 0.003;
    ctx.beginPath(); ctx.moveTo(-0.005, 0.02); ctx.quadraticCurveTo(-0.02, L * 0.5, 0.0, L * 0.9); ctx.stroke();
    ctx.restore();
  }

  function drawEye(ctx, x, y, P, side) {
    const mode = P.eyes;
    ctx.lineCap = 'round';
    if (mode === 'happy') {
      ctx.strokeStyle = 'rgb(56,34,26)'; ctx.lineWidth = 0.0055;
      ctx.beginPath(); ctx.moveTo(x - 0.014, y + 0.003); ctx.quadraticCurveTo(x, y - 0.016, x + 0.014, y + 0.003); ctx.stroke();
      return;
    }
    if (P.blink > 0.5) {
      ctx.strokeStyle = 'rgb(56,34,26)'; ctx.lineWidth = 0.0045;
      ctx.beginPath(); ctx.moveTo(x - 0.013, y); ctx.quadraticCurveTo(x, y + 0.006, x + 0.013, y); ctx.stroke();
      return;
    }
    const squint = mode === 'squint' ? 0.62 : mode === 'wide' ? 1.12 : 1;
    const rx = 0.0122, ry = 0.0158 * squint;
    // 白目
    ctx.fillStyle = 'rgb(252,250,248)';
    ctx.beginPath(); ctx.ellipse(x, y, rx * 1.08, ry * 1.05, 0, 0, TAU); ctx.fill();
    // 黒目
    const lx = P.look * 0.003;
    const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
    g.addColorStop(0, 'rgb(30,18,14)'); g.addColorStop(0.6, 'rgb(64,38,26)'); g.addColorStop(1, 'rgb(118,72,44)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x + lx, y + ry * 0.04, rx * 0.86, ry * 0.95, 0, 0, TAU); ctx.fill();
    // ハイライト
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(x + lx - 0.0042, y - ry * 0.38, 0.0042, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(x + lx + 0.0036, y + ry * 0.4, 0.0019, 0, TAU); ctx.fill();
    // まぶたのライン
    ctx.strokeStyle = 'rgb(48,30,22)'; ctx.lineWidth = 0.0042;
    ctx.beginPath(); ctx.ellipse(x, y + 0.001, rx * 1.12, ry * 1.08, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.lineWidth = 0.003;
    ctx.beginPath(); ctx.moveTo(x + side * rx * 1.05, y - ry * 0.55); ctx.lineTo(x + side * rx * 1.45, y - ry * 0.85); ctx.stroke();
  }

  function drawMouth(ctx, y, P) {
    const m = P.mouth;
    ctx.lineCap = 'round';
    if (m === 'smile') {
      ctx.strokeStyle = 'rgb(176,82,76)'; ctx.lineWidth = 0.0048;
      ctx.beginPath(); ctx.moveTo(-0.018, y - 0.002); ctx.quadraticCurveTo(0, y + 0.012, 0.018, y - 0.002); ctx.stroke();
    } else if (m === 'grin') {
      ctx.fillStyle = 'rgb(150,48,50)';
      ctx.beginPath(); ctx.moveTo(-0.025, y - 0.004); ctx.quadraticCurveTo(0, y - 0.0, 0.025, y - 0.004); ctx.quadraticCurveTo(0.012, y + 0.02, 0, y + 0.02); ctx.quadraticCurveTo(-0.012, y + 0.02, -0.025, y - 0.004); ctx.fill();
      ctx.fillStyle = 'rgb(252,250,246)';
      ctx.beginPath(); ctx.moveTo(-0.021, y - 0.002); ctx.quadraticCurveTo(0, y + 0.001, 0.021, y - 0.002); ctx.lineTo(0.017, y + 0.006); ctx.quadraticCurveTo(0, y + 0.009, -0.017, y + 0.006); ctx.closePath(); ctx.fill();
    } else if (m === 'open' || m === 'laugh') {
      const k = m === 'laugh' ? 1.15 : 0.85;
      ctx.fillStyle = 'rgb(128,36,44)';
      ctx.beginPath(); ctx.moveTo(-0.022 * k, y - 0.004); ctx.quadraticCurveTo(0, y - 0.002, 0.022 * k, y - 0.004); ctx.quadraticCurveTo(0.018 * k, y + 0.03 * k, 0, y + 0.032 * k); ctx.quadraticCurveTo(-0.018 * k, y + 0.03 * k, -0.022 * k, y - 0.004); ctx.fill();
      ctx.fillStyle = 'rgb(240,120,130)';
      ctx.beginPath(); ctx.ellipse(0, y + 0.024 * k, 0.012 * k, 0.007 * k, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgb(252,250,246)';
      ctx.beginPath(); ctx.moveTo(-0.018 * k, y - 0.002); ctx.quadraticCurveTo(0, y, 0.018 * k, y - 0.002); ctx.lineTo(0.015 * k, y + 0.004); ctx.quadraticCurveTo(0, y + 0.006, -0.015 * k, y + 0.004); ctx.closePath(); ctx.fill();
    } else if (m === 'o') {
      ctx.fillStyle = 'rgb(128,36,44)';
      ctx.beginPath(); ctx.ellipse(0, y + 0.006, 0.01, 0.013, 0, 0, TAU); ctx.fill();
    }
  }

  // P: crouch, stretch, spread, air, armA:[l,r], elbow:[l,r], armBack, breath, eyes, mouth, blink, look, hair:[l,r], tilt
  function draw(ctx, sx, sy, s, P) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(s, s);
    const K = skeleton(P);
    const Y = (v) => -v;
    const hy = K.headY;

    // ---- おさげ（頭のうしろ）----
    drawPigtail(ctx, -0.086, Y(hy - 0.004), P.hair[0], -1);
    drawPigtail(ctx, 0.086, Y(hy - 0.004), P.hair[1], 1);
    // ---- うしろ髪 ----
    ctx.save(); ctx.translate(0, Y(K.shY + 0.045)); ctx.rotate(P.tilt); ctx.translate(0, -Y(K.shY + 0.045));
    ctx.fillStyle = cs(scalec(HAIR, 0.85));
    ctx.beginPath(); ctx.ellipse(0, Y(hy + 0.012), 0.104, 0.108, 0, 0, TAU); ctx.fill();
    ctx.restore();

    // ---- 脚 ----
    for (const sd of [-1, 1]) {
      capsule(ctx, sd * K.hipX, Y(K.hipY - 0.02), 0.05, sd * K.kneeX, Y(K.kneeY), 0.04, SKIN, true);
      capsule(ctx, sd * K.kneeX, Y(K.kneeY), 0.039, sd * K.ankleX, Y(K.ankleY), 0.027, SKIN, true);
      // ひざの丸み
      ctx.fillStyle = 'rgba(240,170,150,0.25)';
      ctx.beginPath(); ctx.ellipse(sd * K.kneeX, Y(K.kneeY) - 0.006, 0.03, 0.022, 0, 0, TAU); ctx.fill();
    }
    drawFoot(ctx, -K.ankleX, Y(K.ankleY), -1, P);
    drawFoot(ctx, K.ankleX, Y(K.ankleY), 1, P);

    // ---- ショートパンツ ----
    {
      const wy = Y(K.hipY + 0.075);
      const legPt = (sd, t, out) => {
        const hx = sd * K.hipX, hyy = K.hipY - 0.02, kx = sd * K.kneeX, ky = K.kneeY;
        const px = lerp(hx, kx, t), py = lerp(hyy, ky, t);
        const dx = kx - hx, dy = ky - hyy, L = Math.hypot(dx, dy) || 1;
        let nx = -dy / L, ny = dx / L; if (nx * sd < 0) { nx = -nx; ny = -ny; }
        const r = 0.058 * (out ? 1 : -1);
        return [px + nx * r, Y(py + ny * r)];
      };
      const t = 0.42;
      const Lo = legPt(-1, t, true), Li = legPt(-1, t, false), Ro = legPt(1, t, true), Ri = legPt(1, t, false);
      const crotch = Y(Math.min(K.hipY - 0.05, (K.hipY + K.kneeY) / 2 + 0.03));
      const g = ctx.createLinearGradient(-0.12, 0, 0.12, 0);
      g.addColorStop(0, cs(addc(SHORTS, 26))); g.addColorStop(0.4, cs(SHORTS)); g.addColorStop(1, cs(scalec(SHORTS, 0.68)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-0.112, wy);
      ctx.lineTo(0.112, wy);
      ctx.quadraticCurveTo(0.125, (wy + Ro[1]) / 2, Ro[0], Ro[1]);
      ctx.lineTo(Ri[0], Ri[1]);
      ctx.quadraticCurveTo(0.012, crotch, 0, crotch);
      ctx.quadraticCurveTo(-0.012, crotch, Li[0], Li[1]);
      ctx.lineTo(Lo[0], Lo[1]);
      ctx.quadraticCurveTo(-0.125, (wy + Lo[1]) / 2, -0.112, wy);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(30,50,90,0.35)'; ctx.lineWidth = 0.004;
      ctx.beginPath(); ctx.moveTo(0, wy + 0.01); ctx.lineTo(0, crotch - 0.01); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,160,0.55)'; ctx.lineWidth = 0.003;
      ctx.beginPath(); ctx.moveTo(Lo[0] + 0.004, Lo[1] - 0.01); ctx.lineTo(Li[0] - 0.004, Li[1] - 0.01); ctx.moveTo(Ro[0] - 0.004, Ro[1] - 0.01); ctx.lineTo(Ri[0] + 0.004, Ri[1] - 0.01); ctx.stroke();
    }

    // ---- Tシャツ ----
    const shy = Y(K.shY), hemY = Y(K.hipY + 0.05);
    {
      const g = ctx.createLinearGradient(-0.13, shy, 0.13, hemY);
      g.addColorStop(0, cs(addc(SHIRT, 10))); g.addColorStop(0.45, cs(SHIRT)); g.addColorStop(1, cs(mixc(scalec(SHIRT, 0.72), [180, 60, 80], 0.15)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-0.042, shy - 0.022);
      ctx.quadraticCurveTo(-0.08, shy - 0.012, -0.104, shy + 0.006);
      ctx.lineTo(-0.104, shy + 0.08);
      ctx.quadraticCurveTo(-0.112, (shy + hemY) / 2 + 0.04, -0.118, hemY);
      ctx.quadraticCurveTo(0, hemY + 0.016, 0.118, hemY);
      ctx.quadraticCurveTo(0.112, (shy + hemY) / 2 + 0.04, 0.104, shy + 0.08);
      ctx.lineTo(0.104, shy + 0.006);
      ctx.quadraticCurveTo(0.08, shy - 0.012, 0.042, shy - 0.022);
      ctx.quadraticCurveTo(0, shy + 0.012, -0.042, shy - 0.022);
      ctx.closePath(); ctx.fill();
      // しわ
      ctx.strokeStyle = 'rgba(170,60,60,0.22)'; ctx.lineWidth = 0.004;
      ctx.beginPath(); ctx.moveTo(-0.07, hemY - 0.02); ctx.quadraticCurveTo(-0.04, (shy + hemY) / 2, -0.06, shy + 0.06); ctx.moveTo(0.075, hemY - 0.015); ctx.quadraticCurveTo(0.05, (shy + hemY) / 2 + 0.02, 0.07, shy + 0.07); ctx.stroke();
      // えり
      ctx.strokeStyle = 'rgba(255,220,210,0.7)'; ctx.lineWidth = 0.006;
      ctx.beginPath(); ctx.moveTo(-0.042, shy - 0.02); ctx.quadraticCurveTo(0, shy + 0.012, 0.042, shy - 0.02); ctx.stroke();
      // 胸の小さな花
      const fx = -0.04, fy = shy + 0.075;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - 0.3; ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 0.011, fy + Math.sin(a) * 0.011, 0.008, 0.0055, a, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgb(255,214,70)'; ctx.beginPath(); ctx.arc(fx, fy, 0.0055, 0, TAU); ctx.fill();
    }

    // ---- 首 ----
    capsule(ctx, 0, shy, 0.03, 0, Y(K.shY + 0.06), 0.028, scalec(SKIN, 0.92), true);

    // ---- 腕 ----
    const bk = 1 - 0.32 * P.armBack;
    for (let i = 0; i < 2; i++) {
      const sd = i === 0 ? -1 : 1;
      const a = P.armA[i], e = P.elbow[i];
      const sx0 = sd * 0.096, sy0 = K.shY - 0.026;
      const Lu = 0.165 * bk, Lf = 0.15 * bk;
      const ex = sx0 + sd * Math.sin(a) * Lu, ey = sy0 - Math.cos(a) * Lu;
      const hx = ex + sd * Math.sin(a + e) * Lf, hyy = ey - Math.cos(a + e) * Lf;
      capsule(ctx, sx0, Y(sy0), 0.036, ex, Y(ey), 0.03, SKIN, true);
      capsule(ctx, ex, Y(ey), 0.029, hx, Y(hyy), 0.024, SKIN, true);
      // 手
      const ha = Math.atan2(Y(hyy) - Y(ey), hx - ex);
      ctx.save(); ctx.translate(hx, Y(hyy)); ctx.rotate(ha);
      const hg = ctx.createRadialGradient(-0.005, -0.008, 0.004, 0.01, 0, 0.04);
      hg.addColorStop(0, cs(addc(SKIN, 8))); hg.addColorStop(1, cs(scalec(SKIN, 0.82)));
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.ellipse(0.022, 0, 0.034, 0.027, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0.012, sd * -0.022, 0.016, 0.009, sd * -0.6, 0, TAU); ctx.fill();
      ctx.restore();
      // 袖
      const sl = 0.5;
      capsule(ctx, sx0 - sd * 0.006, Y(sy0 + 0.006), 0.05, lerp(sx0, ex, sl), Y(lerp(sy0, ey, sl)), 0.044, SHIRT, false);
    }

    // ---- 頭 ----
    ctx.save();
    ctx.translate(0, Y(K.shY + 0.045)); ctx.rotate(P.tilt); ctx.translate(0, -Y(K.shY + 0.045));
    const H0 = Y(hy);
    // 耳
    for (const sd of [-1, 1]) {
      ctx.fillStyle = cs(scalec(SKIN, 0.92));
      ctx.beginPath(); ctx.ellipse(sd * 0.088, H0 + 0.012, 0.017, 0.025, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(220,140,120,0.45)';
      ctx.beginPath(); ctx.ellipse(sd * 0.09, H0 + 0.014, 0.008, 0.014, 0, 0, TAU); ctx.fill();
    }
    // 顔
    {
      const g = ctx.createRadialGradient(-0.03, H0 - 0.03, 0.01, 0.01, H0 + 0.01, 0.12);
      g.addColorStop(0, cs(addc(SKIN, 6))); g.addColorStop(0.6, cs(SKIN)); g.addColorStop(1, cs(mixc(scalec(SKIN, 0.84), [230, 140, 120], 0.15)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-0.087, H0 - 0.01);
      ctx.bezierCurveTo(-0.088, H0 + 0.06, -0.048, H0 + 0.1, 0, H0 + 0.102);
      ctx.bezierCurveTo(0.048, H0 + 0.1, 0.088, H0 + 0.06, 0.087, H0 - 0.01);
      ctx.bezierCurveTo(0.086, H0 - 0.075, 0.048, H0 - 0.1, 0, H0 - 0.1);
      ctx.bezierCurveTo(-0.048, H0 - 0.1, -0.086, H0 - 0.075, -0.087, H0 - 0.01);
      ctx.closePath(); ctx.fill();
    }
    // ほっぺ
    for (const sd of [-1, 1]) {
      const g = ctx.createRadialGradient(sd * 0.054, H0 + 0.042, 0, sd * 0.054, H0 + 0.042, 0.024);
      g.addColorStop(0, 'rgba(255,128,128,0.5)'); g.addColorStop(1, 'rgba(255,128,128,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sd * 0.054, H0 + 0.042, 0.024, 0, TAU); ctx.fill();
    }
    // 目・まゆ
    drawEye(ctx, -0.034, H0 + 0.016, P, -1);
    drawEye(ctx, 0.034, H0 + 0.016, P, 1);
    ctx.strokeStyle = 'rgba(80,52,38,0.85)'; ctx.lineWidth = 0.0045; ctx.lineCap = 'round';
    const browUp = P.eyes === 'wide' ? -0.006 : P.eyes === 'squint' ? 0.004 : 0;
    for (const sd of [-1, 1]) {
      const tilt = P.eyes === 'squint' ? 0.006 : 0;
      ctx.beginPath(); ctx.moveTo(sd * 0.02, H0 - 0.016 + browUp + tilt); ctx.quadraticCurveTo(sd * 0.036, H0 - 0.024 + browUp, sd * 0.05, H0 - 0.016 + browUp - tilt * 0.3); ctx.stroke();
    }
    // 鼻
    ctx.strokeStyle = 'rgba(210,130,110,0.6)'; ctx.lineWidth = 0.0035;
    ctx.beginPath(); ctx.moveTo(-0.005, H0 + 0.044); ctx.quadraticCurveTo(0, H0 + 0.048, 0.005, H0 + 0.044); ctx.stroke();
    drawMouth(ctx, H0 + 0.064, P);

    // 前髪と頭頂
    {
      const g = ctx.createLinearGradient(-0.1, H0 - 0.11, 0.08, H0 + 0.02);
      g.addColorStop(0, cs(addc(HAIR, 26))); g.addColorStop(0.5, cs(HAIR)); g.addColorStop(1, cs(scalec(HAIR, 0.66)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-0.094, H0 + 0.012);
      ctx.bezierCurveTo(-0.104, H0 - 0.07, -0.06, H0 - 0.118, 0, H0 - 0.116);
      ctx.bezierCurveTo(0.06, H0 - 0.118, 0.104, H0 - 0.07, 0.094, H0 + 0.012);
      // 前髪のふち（右から左へ）
      ctx.quadraticCurveTo(0.085, H0 - 0.02, 0.07, H0 - 0.03);
      ctx.quadraticCurveTo(0.06, H0 - 0.012, 0.046, H0 - 0.024);
      ctx.quadraticCurveTo(0.03, H0 - 0.016, 0.018, H0 - 0.028);
      ctx.quadraticCurveTo(0.004, H0 - 0.016, -0.01, H0 - 0.026);
      ctx.quadraticCurveTo(-0.026, H0 - 0.014, -0.038, H0 - 0.028);
      ctx.quadraticCurveTo(-0.054, H0 - 0.014, -0.068, H0 - 0.03);
      ctx.quadraticCurveTo(-0.086, H0 - 0.02, -0.094, H0 + 0.012);
      ctx.closePath(); ctx.fill();
      // つや
      ctx.strokeStyle = 'rgba(255,236,210,0.32)'; ctx.lineWidth = 0.011;
      ctx.beginPath(); ctx.ellipse(0, H0 - 0.04, 0.072, 0.05, 0, Math.PI * 1.15, Math.PI * 1.62); ctx.stroke();
      ctx.strokeStyle = 'rgba(40,24,16,0.35)'; ctx.lineWidth = 0.003;
      ctx.beginPath(); ctx.moveTo(-0.01, H0 - 0.112); ctx.quadraticCurveTo(-0.02, H0 - 0.07, -0.03, H0 - 0.035); ctx.moveTo(0.02, H0 - 0.11); ctx.quadraticCurveTo(0.03, H0 - 0.07, 0.04, H0 - 0.035); ctx.stroke();
    }
    // 髪ゴム
    for (const sd of [-1, 1]) {
      const g = ctx.createRadialGradient(sd * 0.086 - 0.004, H0 + 0.0, 0.002, sd * 0.086, H0 + 0.004, 0.016);
      g.addColorStop(0, 'rgb(255,246,190)'); g.addColorStop(0.5, cs(TIE)); g.addColorStop(1, 'rgb(214,150,30)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sd * 0.087, H0 + 0.004, 0.015, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    return K;
  }

  // 手の位置（ワールドの高さ計算用）
  function handHeight(P) {
    const K = skeleton(P);
    const a = Math.max(P.armA[0], P.armA[1]);
    return K.shY - 0.026 - Math.cos(a) * 0.165 - Math.cos(a + 0.2) * 0.15 + 0.03;
  }

  return { draw, skeleton, handHeight };
})();
