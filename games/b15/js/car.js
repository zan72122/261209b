// エレベーターのかご
'use strict';
(function () {
  const W = G.W, C = G.cam, P = G.P, T = G.tex;

  // 小さなほこり（光の筋の中でゆっくり漂う）
  const motes = [];
  for (let i = 0; i < 40; i++) motes.push({ x: Math.random(), y: Math.random(), z: Math.random(), ph: Math.random() * 6 });

  W.drawCar = function (ctx, carY, o, t) {
    const xi = W.carIn, xo = W.carOut, D = W.carD;
    const y0 = carY, y1 = carY + W.carH;
    // --- 上部の枠（クロスヘッド）とロープ止め ---
    {
      const a = G.rectZ(-0.72, y1 + 0.17, 0.72, y1 + 0.3, 0.5);
      ctx.fillStyle = '#4a4c50'; ctx.fillRect(a.x, a.y, a.w, a.h);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(a.x, a.y, a.w, Math.max(1, a.h * 0.2));
      const h = G.rectZ(-0.1, y1 + 0.3, 0.1, y1 + 0.42, 0.6);
      ctx.fillStyle = '#3a3c40'; ctx.fillRect(h.x, h.y, h.w, h.h);
      for (const sx of [-0.72, 0.66]) {
        const s = G.rectZ(sx, y0 - 0.25, sx + 0.06, y1 + 0.3, 0.55);
        ctx.fillStyle = '#44464a'; ctx.fillRect(s.x, s.y, s.w, s.h);
      }
      const b = G.rectZ(-0.74, y0 - 0.26, 0.74, y0 - 0.12, 0.45);
      ctx.fillStyle = '#4a4c50'; ctx.fillRect(b.x, b.y, b.w, b.h);
      // 安全装置のガイドシュー
      for (const sx of [-0.8, 0.74]) {
        const g = G.rectZ(sx, y0 - 0.22, sx + 0.06, y0 - 0.02, 0.62);
        ctx.fillStyle = '#c8a028'; ctx.fillRect(g.x, g.y, g.w, g.h);
      }
    }

    // かごの中は前の開口部からしか見えない
    const cr = G.rectZ(-xi, y0, xi, y1, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(cr.x, cr.y, cr.w, cr.h); ctx.clip();
    // --- 奥の壁 ---
    T.fillRectZ(ctx, T.carpanel, -xi, y0, xi, y1, D, 110);
    const bw = G.rectZ(-xi, y0, xi, y1, D);
    ctx.strokeStyle = 'rgba(120,96,64,0.35)'; ctx.lineWidth = 1;
    for (const sx of [-0.38, 0, 0.38]) {
      const p = P(sx, y0, D);
      ctx.beginPath(); ctx.moveTo(p.x, bw.y); ctx.lineTo(p.x, bw.y + bw.h); ctx.stroke();
    }
    // 蹴込み板（ステンレス）
    const kp = G.rectZ(-xi, y0, xi, y0 + 0.12, D);
    const kg = ctx.createLinearGradient(0, kp.y, 0, kp.y + kp.h);
    kg.addColorStop(0, '#c4c6c8'); kg.addColorStop(1, '#8e9094');
    ctx.fillStyle = kg; ctx.fillRect(kp.x, kp.y, kp.w, kp.h);

    // --- 床 ---
    if (C.y > y0) {
      const q = G.quadY(-xi, xi, y0, 0, D);
      const g = ctx.createLinearGradient(0, q[3].y, 0, q[0].y);
      g.addColorStop(0, '#7e7a74'); g.addColorStop(1, '#9a958c');
      G.fillPts(ctx, q, g);
      ctx.save(); G.path(ctx, q); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      const r = G.rng(7);
      for (let i = 0; i < 70; i++) {
        const p = P(-xi + r() * xi * 2, y0, r() * D);
        ctx.fillRect(p.x, p.y, 2, 1);
      }
      // 天井灯の光だまり
      const lp = P(0, y0, D * 0.55);
      ctx.translate(lp.x, lp.y); ctx.scale(1, 0.35);
      const lg = ctx.createRadialGradient(0, 0, 0, 0, 0, lp.s * 0.9);
      lg.addColorStop(0, 'rgba(255,248,226,0.28)'); lg.addColorStop(1, 'rgba(255,248,226,0)');
      ctx.fillStyle = lg; ctx.fillRect(-lp.s, -lp.s, lp.s * 2, lp.s * 2);
      ctx.restore();
    }
    // --- 天井 ---
    if (C.y < y1) {
      const q = G.quadY(-xi, xi, y1, 0, D);
      G.fillPts(ctx, q, '#ece9e2');
      for (const lx of [-0.3, 0.3]) {
        const p = P(lx, y1, D * 0.5);
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.32);
        ctx.fillStyle = '#fffdf2'; ctx.beginPath(); ctx.arc(0, 0, p.s * 0.1, 0, 7); ctx.fill();
        ctx.restore();
        G.glow(ctx, p.x, p.y + 2, p.s * 0.35, [255, 250, 230], 0.7);
      }
    }
    // --- 左の壁（操作盤） ---
    {
      const q = G.quadX(-xi, y0, y1, 0, D);
      T.fillPolyPat(ctx, q, T.carpanel, D * 0.5, 110);
      const g = ctx.createLinearGradient(q[0].x, 0, q[3].x, 0);
      g.addColorStop(0, 'rgba(60,40,20,0.22)'); g.addColorStop(1, 'rgba(60,40,20,0.06)');
      G.fillPts(ctx, q, g);
      // 操作盤
      const pq = G.quadX(-xi + 0.005, y0 + 0.82, y0 + 1.5, 0.12, 0.34);
      const pg = ctx.createLinearGradient(pq[0].x, pq[0].y, pq[3].x, pq[2].y);
      pg.addColorStop(0, '#d8dadc'); pg.addColorStop(0.5, '#b0b3b6'); pg.addColorStop(1, '#c8cacc');
      G.fillPts(ctx, pq, pg);
      ctx.strokeStyle = 'rgba(60,60,60,0.5)'; ctx.lineWidth = 1; G.path(ctx, pq); ctx.stroke();
      // ボタン 4 つ（いまの階が光る）
      for (let i = 0; i < 4; i++) {
        const by = y0 + 0.92 + i * 0.15;
        const p = P(-xi + 0.01, by, 0.23);
        const lit = G.clamp(1 - Math.abs(o.level - i) * 1.6, 0, 1);
        const top = i === 3;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(0.55, 1);
        ctx.fillStyle = '#8a8c90'; ctx.beginPath(); ctx.arc(0, 0, p.s * 0.045, 0, 7); ctx.fill();
        const col = top ? [120, 200, 255] : [255, 186, 80];
        ctx.fillStyle = G.rgb(G.mixColor([236, 234, 228], col, lit));
        ctx.beginPath(); ctx.arc(0, 0, p.s * 0.034, 0, 7); ctx.fill();
        ctx.restore();
        if (lit > 0.05) G.glow(ctx, p.x, p.y, p.s * 0.12, col, 0.6 * lit);
      }
    }
    // --- 右の壁（扉） ---
    {
      const q = G.quadX(xi, y0, y1, 0, D);
      T.fillPolyPat(ctx, q, T.carpanel, D * 0.5, 110);
      const g = ctx.createLinearGradient(q[0].x, 0, q[3].x, 0);
      g.addColorStop(0, 'rgba(60,40,20,0.22)'); g.addColorStop(1, 'rgba(60,40,20,0.06)');
      G.fillPts(ctx, q, g);
      const dz0 = 0.16, dz1 = 1.06, dh = 2.0;
      const open = o.door;
      // 開口部（明るい外）
      if (open > 0.001) {
        const oz1 = G.lerp(dz0, dz1, open);
        const oq = G.quadX(xi, y0, y0 + dh, dz0, oz1);
        const og = ctx.createLinearGradient(oq[0].x, 0, oq[3].x, 0);
        const sky = G.mixColor([255, 252, 240], W.sky.hor, 0.25);
        og.addColorStop(0, G.rgb(sky)); og.addColorStop(1, G.rgb(G.mixColor(sky, W.sky.top, 0.3)));
        G.fillPts(ctx, oq, og);
      }
      // 扉の枠
      const fq = G.quadX(xi - 0.004, y0, y0 + dh + 0.06, dz0 - 0.04, dz1 + 0.04);
      ctx.strokeStyle = '#8e9094'; ctx.lineWidth = Math.max(2, G.sc(0.6) * 0.03); G.path(ctx, fq); ctx.stroke();
      // 扉パネル（奥へスライド）
      const pz0 = G.lerp(dz0, dz1, open), pz1 = dz1 + (dz1 - dz0) * open;
      if (pz0 < dz1) {
        const dq = G.quadX(xi - 0.008, y0, y0 + dh, pz0, Math.min(pz1, dz1));
        const dg = ctx.createLinearGradient(dq[0].x, 0, dq[3].x, 0);
        dg.addColorStop(0, '#b8babc'); dg.addColorStop(0.5, '#d4d6d8'); dg.addColorStop(1, '#a8aaae');
        G.fillPts(ctx, dq, dg);
        // 細い窓
        const wz0 = pz0 + 0.38, wz1 = pz0 + 0.5;
        if (wz1 < dz1) {
          const wq = G.quadX(xi - 0.01, y0 + 0.9, y0 + 1.7, wz0, wz1);
          const passing = o.window;
          G.fillPts(ctx, wq, G.rgb(G.mixColor([40, 42, 46], [255, 236, 190], passing)));
          ctx.strokeStyle = '#7a7c80'; ctx.lineWidth = 1; G.path(ctx, wq); ctx.stroke();
        }
      }
    }
    // --- 折りたたみ椅子（奥の壁・右） ---
    if (o.seat) {
      G.box(ctx, 0.2, 0.68, y0 + 0.75, y0 + 1.15, D - 0.04, D, '#7a6a5a', null, '#6a5a4a');
      G.box(ctx, 0.18, 0.7, y0 + 0.42, y0 + 0.5, D - 0.42, D, '#8a7868', '#9a8878', '#6a5a4a');
      G.box(ctx, 0.22, 0.26, y0 + 0.12, y0 + 0.42, D - 0.38, D - 0.34, '#9a9c9e', null, '#7a7c7e');
      G.box(ctx, 0.62, 0.66, y0 + 0.12, y0 + 0.42, D - 0.38, D - 0.34, '#9a9c9e', null, '#7a7c7e');
    }
    // --- 手すり（奥の壁・左） ---
    {
      const a = P(-0.68, y0 + 0.86, D - 0.07), b = P(0.08, y0 + 0.86, D - 0.07);
      for (const bx of [-0.6, 0.0]) {
        const p = P(bx, y0 + 0.86, D - 0.035);
        ctx.fillStyle = '#9a9ca0'; ctx.fillRect(p.x - p.s * 0.012, p.y - p.s * 0.01, p.s * 0.024, p.s * 0.04);
      }
      const g = ctx.createLinearGradient(0, a.y - a.s * 0.025, 0, a.y + a.s * 0.025);
      g.addColorStop(0, '#d2a874'); g.addColorStop(0.5, '#a87a48'); g.addColorStop(1, '#7a5430');
      ctx.fillStyle = g; G.rrect(ctx, a.x, a.y - a.s * 0.025, b.x - a.x, a.s * 0.05, a.s * 0.025); ctx.fill();
    }
    // --- 天井灯の光（上から） ---
    {
      const p = P(0, y1, D * 0.5);
      const bwr = G.rectZ(-xi, y0, xi, y1, D);
      const g = ctx.createLinearGradient(0, bwr.y, 0, bwr.y + bwr.h);
      g.addColorStop(0, 'rgba(255,250,232,0.22)'); g.addColorStop(0.5, 'rgba(255,250,232,0.05)'); g.addColorStop(1, 'rgba(40,30,20,0.12)');
      ctx.fillStyle = g; ctx.fillRect(bwr.x, bwr.y, bwr.w, bwr.h);
      void p;
    }
    // --- 開いた扉からの光の筋 ---
    if (o.door > 0.02) {
      const a = o.door;
      const fl = [P(xi, y0 + 0.001, 0.16), P(xi, y0 + 0.001, G.lerp(0.16, 1.06, a)), P(-0.2, y0 + 0.001, G.lerp(0.4, 1.2, a)), P(-0.5, y0 + 0.001, 0.3)];
      ctx.save();
      G.path(ctx, fl);
      const lg = ctx.createLinearGradient(fl[0].x, 0, fl[3].x, 0);
      lg.addColorStop(0, `rgba(255,246,214,${0.75 * a})`); lg.addColorStop(1, 'rgba(255,246,214,0)');
      ctx.fillStyle = lg; ctx.fill();
      ctx.restore();
      // 空気中の光
      const op = P(xi, y0 + 1.0, 0.6);
      G.glow(ctx, op.x, op.y, op.s * 2.2 * (0.5 + a), [255, 246, 220], 0.55 * a);
      G.glow(ctx, op.x, op.y + op.s * 0.6, op.s * 1.2, [255, 252, 240], 0.45 * a);
      ctx.fillStyle = `rgba(255,250,235,${0.8 * a})`;
      for (const m of motes) {
        m.x += Math.sin(t * 0.3 + m.ph) * 0.0008;
        m.y += 0.0004 + Math.sin(t * 0.5 + m.ph * 2) * 0.0005;
        if (m.y > 1) m.y -= 1;
        const p = P(G.lerp(xi, -0.3, m.x), y0 + m.y * 2.0, 0.25 + m.z * 0.8);
        const tw = 0.5 + 0.5 * Math.sin(t * 2 + m.ph);
        ctx.globalAlpha = a * tw * (1 - m.x * 0.8);
        ctx.fillRect(p.x, p.y, Math.max(1, p.s * 0.006), Math.max(1, p.s * 0.006));
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  // かごの前面の切り口（キャラクターより手前）
  W.drawCarFront = function (ctx, carY) {
    const xi = W.carIn, xo = W.carOut;
    const y0 = carY, y1 = carY + W.carH;
    const band = (x0, ya, x1, yb, col) => {
      const r = G.rectZ(x0, ya, x1, yb, 0);
      ctx.fillStyle = col; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = 'rgba(40,40,44,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    };
    band(-xo, y0 - 0.12, xo, y0, '#b4b6b8');
    band(-xo, y1, xo, y1 + 0.17, '#d8d6d0');
    band(-xo, y0 - 0.12, -xi, y1 + 0.17, '#dedad2');
    band(xi, y0 - 0.12, xo, y1 + 0.17, '#dedad2');
    // 床のふち（金属の敷居）
    const s = G.rectZ(-xi, y0 - 0.02, xi, y0, 0);
    ctx.fillStyle = '#d0d2d4'; ctx.fillRect(s.x, s.y, s.w, Math.max(2, s.h));
  };
})();
