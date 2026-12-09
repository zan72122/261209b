'use strict';
// 大玉（布ばりの赤い玉）。縫い目が回って転がりが見える
(function () {
  const B = window.BALLDRAW = {};
  const R = G.R;
  const NP = 8; // パネル数
  // 玉の中の向き：極を少し手前・上に傾ける
  const tiltX = 0.55, tiltY = -0.35;
  function rot(p, rz) {
    // 傾け（x軸回り→y軸回り）してから転がり回転（z軸回り）
    let [x, y, z] = p;
    let c = Math.cos(tiltX), s = Math.sin(tiltX);
    [y, z] = [y * c - z * s, y * s + z * c];
    c = Math.cos(tiltY); s = Math.sin(tiltY);
    [x, z] = [x * c + z * s, -x * s + z * c];
    c = Math.cos(rz); s = Math.sin(rz);
    [x, y] = [x * c - y * s, x * s + y * c];
    return [x, y, z];
  }
  function lunePts(i, rz) {
    const pts = [];
    const a0 = (i / NP) * Math.PI * 2, a1 = ((i + 1) / NP) * Math.PI * 2;
    const N = 18;
    for (let j = 0; j <= N; j++) {
      const th = (j / N) * Math.PI;
      pts.push(rot([Math.sin(th) * Math.cos(a0), Math.sin(th) * Math.sin(a0), Math.cos(th)], rz));
    }
    for (let j = N; j >= 0; j--) {
      const th = (j / N) * Math.PI;
      pts.push(rot([Math.sin(th) * Math.cos(a1), Math.sin(th) * Math.sin(a1), Math.cos(th)], rz));
    }
    return pts;
  }

  // b: {x, y, rot, sq}  sun:0..1
  B.draw = function (ctx, b, sun, t, glow) {
    ctx.save();
    ctx.translate(b.x, b.y - R);
    const sq = b.sq || 0;
    ctx.scale(1 + sq * 0.6, 1 - sq);
    ctx.translate(0, R);
    // 下地
    const base = G.mix('#b8343a', '#dc2a30', sun);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, 7);
    ctx.fillStyle = G.rgb(base); ctx.fill();
    ctx.save();
    ctx.clip();
    // パネル（交互にわずかに色違い）
    for (let i = 0; i < NP; i++) {
      const pts = lunePts(i, b.rot);
      ctx.beginPath();
      let first = true;
      for (const p of pts) {
        let x = p[0], y = p[1];
        if (p[2] < 0) { const l = Math.hypot(x, y) || 1; x /= l; y /= l; }
        if (first) { ctx.moveTo(x * R, y * R); first = false; } else ctx.lineTo(x * R, y * R);
      }
      ctx.closePath();
      ctx.fillStyle = i % 2 ? G.rgb(G.mix(base, [255, 255, 255], 0.1)) : G.rgb(base, 0.96);
      ctx.fill();
    }
    // 縫い目
    ctx.lineCap = 'round';
    for (let i = 0; i < NP; i++) {
      const a0 = (i / NP) * Math.PI * 2;
      ctx.beginPath();
      let pen = false;
      for (let j = 0; j <= 28; j++) {
        const th = (j / 28) * Math.PI;
        const p = rot([Math.sin(th) * Math.cos(a0), Math.sin(th) * Math.sin(a0), Math.cos(th)], b.rot);
        if (p[2] > -0.02) { if (!pen) { ctx.moveTo(p[0] * R, p[1] * R); pen = true; } else ctx.lineTo(p[0] * R, p[1] * R); }
        else pen = false;
      }
      ctx.strokeStyle = G.rgb(base, 0.62); ctx.lineWidth = 0.018; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,220,0.18)'; ctx.lineWidth = 0.006; ctx.stroke();
    }
    // 極の丸い当て布
    for (const sgn of [1, -1]) {
      const p = rot([0, 0, sgn], b.rot);
      if (p[2] > 0.05) {
        ctx.save();
        ctx.translate(p[0] * R, p[1] * R);
        const sc = Math.max(0.15, p[2]);
        const ang = Math.atan2(p[1], p[0]);
        ctx.rotate(ang);
        ctx.scale(sc, 1);
        ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, 7);
        ctx.fillStyle = G.rgb(base, 0.9); ctx.fill();
        ctx.strokeStyle = G.rgb(base, 0.6); ctx.lineWidth = 0.012; ctx.stroke();
        ctx.restore();
      }
    }
    // 陰影（左上から光）
    const lx = -0.38 * R, ly = 0.42 * R;
    const sh = ctx.createRadialGradient(lx, ly, R * 0.05, -0.1 * R, 0.1 * R, R * 1.25);
    sh.addColorStop(0, `rgba(255,235,225,${0.18 + 0.2 * sun})`);
    sh.addColorStop(0.35, 'rgba(255,255,255,0)');
    sh.addColorStop(0.75, `rgba(40,0,10,${0.25 + 0.15 * sun})`);
    sh.addColorStop(1, `rgba(30,0,8,${0.5 + 0.15 * sun})`);
    ctx.fillStyle = sh; ctx.fillRect(-R, -R, 2 * R, 2 * R);
    // 下からの照り返し（芝の緑）
    const bounce = ctx.createLinearGradient(0, -R, 0, -R * 0.4);
    bounce.addColorStop(0, `rgba(120,170,80,${0.16 + 0.08 * sun})`); bounce.addColorStop(1, 'rgba(120,170,80,0)');
    ctx.fillStyle = bounce; ctx.fillRect(-R, -R, 2 * R, R);
    // 布の質感
    ctx.restore();
    // つやの点（晴れると強く）
    const hl = ctx.createRadialGradient(lx * 0.95, ly * 0.95, 0, lx * 0.95, ly * 0.95, R * 0.32);
    hl.addColorStop(0, `rgba(255,250,245,${0.18 + 0.4 * sun})`); hl.addColorStop(1, 'rgba(255,250,245,0)');
    ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
    // ふちの輪郭
    ctx.strokeStyle = 'rgba(60,0,10,0.35)'; ctx.lineWidth = 0.012; ctx.stroke();
    if (glow > 0.01) {
      ctx.strokeStyle = `rgba(255,250,210,${glow * 0.8})`;
      ctx.lineWidth = 0.05 + glow * 0.03;
      ctx.beginPath(); ctx.arc(0, 0, R + 0.06 + glow * 0.05, 0, 7); ctx.stroke();
    }
    ctx.restore();
  };

  // 影（地面の高さ gy の上）
  B.shadow = function (ctx, b, gy, sun) {
    const h = b.y - gy;
    const lift = Math.max(0, h - R);
    const k = 1 / (1 + lift * 0.8);
    // 接地のやわらかい陰
    const p = [b.x, gy];
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * 0.95);
    g.addColorStop(0, `rgba(10,20,5,${0.45 * k})`); g.addColorStop(1, 'rgba(10,20,5,0)');
    ctx.save();
    ctx.translate(p[0], p[1]); ctx.scale(1, 0.32); ctx.translate(-p[0], -p[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], R * 0.95, 0, 7); ctx.fill();
    ctx.restore();
    // 日なたの影（右奥へのびる）
    if (sun > 0.02) {
      const ox = 0.55 * h, oz = -0.45 * h;
      const sx = b.x + ox + G.KX * oz, sy = gy - G.KZ * oz;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.12);
      ctx.scale(1.25, 0.42);
      const g2 = ctx.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 1.05);
      g2.addColorStop(0, `rgba(15,30,10,${0.38 * sun * k})`); g2.addColorStop(1, 'rgba(15,30,10,0)');
      ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, R * 1.05, 0, 7); ctx.fill();
      ctx.restore();
    }
  };
})();
