'use strict';
// 鳩（くもりの日に芝をつつく→晴れると飛び立つ）とモンシロチョウ
(function () {
  const C = window.CRIT = {};
  const pigeons = [], butterflies = [];

  C.init = function () {
    const spots = [[1.6, -0.6], [2.6, 0.7], [5.0, -1.0], [6.1, 0.2], [8.6, -0.4], [-3.2, -1.0]];
    for (const [x, z] of spots) {
      pigeons.push({ x, z, y: G.groundY(x), face: Math.random() < 0.5 ? 1 : -1, t: Math.random() * 5, peck: 0, act: 'walk',
        goal: x, walkT: 0, state: 'ground', vx: 0, vy: 0, vz: 0, flap: 0, shade: 0.9 + Math.random() * 0.2 });
    }
    for (let i = 0; i < 2; i++) butterflies.push({ on: false, x: 0, y: 1, z: 0.8, ph: Math.random() * 6, hx: 0, hy: 1, seed: i * 3.1 });
  };

  C.scatter = function () {
    let n = 0;
    for (const p of pigeons) if (p.state === 'ground') { flyOff(p, n * 0.12); n++; }
    if (n && window.SND) SND.flutter();
  };
  function flyOff(p, delay) {
    p.state = 'fly'; p.delay = delay || 0;
    p.face = p.x < 4 ? -1 : 1;
    if (Math.random() < 0.6) p.face = 1;
    p.vx = p.face * (2.4 + Math.random() * 1.2); p.vy = 1.6 + Math.random() * 0.8; p.vz = -1.2 - Math.random();
  }

  C.update = function (dt, ball, kids, sun, view) {
    for (const p of pigeons) {
      p.t += dt;
      if (p.state === 'gone') continue;
      if (p.state === 'fly') {
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy += 0.6 * dt;
        p.flap += dt * 16;
        if (p.y > G.TOP_Y + 9) p.state = 'gone';
        continue;
      }
      // こわいもの（大玉・子ども）から離れる
      let threat = 0, tx = 0;
      if (ball) { const d = Math.abs(ball.x - p.x) + Math.abs(p.z) * 0.5; if (d < 1.7) { threat = Math.max(threat, 1.7 - d); tx = ball.x; } }
      for (const k of kids) {
        if (!k.active) continue;
        const d = Math.hypot(k.x - p.x, k.z - p.z);
        if (d < 1.0 && 1.0 - d > threat * 0.5) { threat = Math.max(threat, 1.0 - d); tx = k.x; }
      }
      const tr = G.treads[G.treadIndex(p.x)];
      if (threat > 0.9 && (tr.x1 - tr.x0 < 5)) { flyOff(p); p.vy = 1.4; continue; }
      if (threat > 0) {
        p.goal = p.x + (p.x >= tx ? 1 : -1) * 0.9; p.act = 'walk';
      } else if (p.walkT <= 0) {
        p.act = Math.random() < 0.55 ? 'peck' : 'walk';
        p.goal = p.x + (Math.random() - 0.5) * 0.8;
        p.walkT = 1 + Math.random() * 2.5;
      }
      p.walkT -= dt;
      p.goal = G.clamp(p.goal, tr.x0 + 0.3, tr.x1 - 0.35);
      const dx = p.goal - p.x;
      if (p.act === 'walk' && Math.abs(dx) > 0.03) {
        const sp = threat > 0 ? 1.1 : 0.35;
        p.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt);
        p.face = dx > 0 ? 1 : -1;
        p.peck = Math.max(0, p.peck - dt * 6);
      } else {
        p.peck = p.act === 'peck' ? (Math.sin(p.t * 7) > 0.3 ? 1 : 0.1) : 0;
      }
      p.y = G.groundY(p.x);
    }
    // チョウ：晴れたら子どものまわりを舞う
    for (const b of butterflies) {
      if (!b.on && sun > 0.6) { b.on = true; b.x = view.wx0 - 1; b.y = 1.6; b.z = 1.0; }
      if (!b.on) continue;
      b.ph += dt;
      const hx = (ball ? ball.x : 0) - 1.2 + Math.sin(b.ph * 0.31 + b.seed) * 2.6;
      const hy = (ball ? G.groundY(ball.x) : 0) + 1.25 + Math.sin(b.ph * 0.53 + b.seed * 2) * 0.45;
      b.x += (hx - b.x) * dt * 0.6 + Math.sin(b.ph * 3.1 + b.seed) * dt * 0.6;
      b.y += (hy - b.y) * dt * 0.8 + Math.sin(b.ph * 4.3) * dt * 0.5;
      b.z = 0.9 + Math.sin(b.ph * 0.4 + b.seed) * 0.4;
    }
  };

  C.groundObjects = function () {
    return pigeons.filter(p => p.state === 'ground');
  };

  C.drawPigeonShadow = function (ctx, p) {
    ctx.fillStyle = 'rgba(10,20,5,0.25)';
    ctx.beginPath(); ctx.ellipse(G.px(p.x, p.z), G.py(p.y, p.z), 0.16, 0.04, 0, 0, 7); ctx.fill();
  };

  C.drawPigeon = function (ctx, p, sun) {
    const lit = (0.85 + 0.2 * sun) * p.shade;
    const col = (h, f) => G.rgb(G.hex(h), lit * (f || 1));
    ctx.save();
    ctx.translate(G.px(p.x, p.z), G.py(p.y, p.z));
    const fly = p.state === 'fly';
    ctx.scale(p.face * 0.95, 0.95);
    if (fly) ctx.rotate(0.25);
    ctx.lineCap = 'round';
    // 足
    if (!fly) {
      ctx.strokeStyle = '#c9726f'; ctx.lineWidth = 0.012;
      const st = p.act === 'walk' ? Math.sin(p.t * 14) * 0.025 : 0;
      ctx.beginPath(); ctx.moveTo(0.0, 0.08); ctx.lineTo(0.01 + st, 0.0); ctx.moveTo(-0.02, 0.08); ctx.lineTo(-0.03 - st, 0.0); ctx.stroke();
    }
    // しっぽ
    ctx.fillStyle = col('#5c6170');
    ctx.beginPath(); ctx.moveTo(-0.1, 0.14); ctx.lineTo(-0.27, 0.085); ctx.lineTo(-0.26, 0.055); ctx.lineTo(-0.09, 0.1); ctx.closePath(); ctx.fill();
    // 体
    const g = ctx.createLinearGradient(0, 0.22, 0, 0.05);
    g.addColorStop(0, col('#9aa0ad')); g.addColorStop(1, col('#7a7f8c'));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0.135, 0.145, 0.078, -0.22, 0, 7); ctx.fill();
    // 首と頭（つつく・歩くたびに前後）
    const bob = p.act === 'walk' && !fly ? Math.sin(p.t * 14) * 0.02 : 0;
    const hx = 0.12 + bob + p.peck * 0.05, hy = 0.25 - p.peck * 0.17;
    ctx.strokeStyle = col('#6f7584'); ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.moveTo(0.08, 0.16); ctx.lineTo(hx - 0.01, hy - 0.02); ctx.stroke();
    ctx.strokeStyle = `rgba(110,170,130,${0.5 * lit})`; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.moveTo(0.085, 0.17); ctx.lineTo(hx - 0.02, hy - 0.035); ctx.stroke();
    ctx.strokeStyle = `rgba(160,110,170,${0.35 * lit})`; ctx.lineWidth = 0.03;
    ctx.beginPath(); ctx.moveTo(0.09, 0.15); ctx.lineTo(hx - 0.025, hy - 0.05); ctx.stroke();
    ctx.fillStyle = col('#727888');
    ctx.beginPath(); ctx.arc(hx, hy, 0.04, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath(); ctx.moveTo(hx + 0.035, hy + 0.008); ctx.lineTo(hx + 0.075, hy - 0.008); ctx.lineTo(hx + 0.034, hy - 0.014); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eee'; ctx.beginPath(); ctx.arc(hx + 0.038, hy + 0.004, 0.008, 0, 7); ctx.fill();
    ctx.fillStyle = '#e58a2e'; ctx.beginPath(); ctx.arc(hx + 0.012, hy + 0.01, 0.009, 0, 7); ctx.fill();
    // 翼
    if (fly) {
      const a = Math.sin(p.flap) * 0.9;
      for (const s of [0.85, 1]) {
        ctx.save(); ctx.translate(0.0, 0.17); ctx.rotate(0.5 + a * s);
        ctx.fillStyle = col('#868b98', s);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-0.05, 0.2, -0.2, 0.26); ctx.quadraticCurveTo(-0.1, 0.1, -0.12, 0.0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.fillStyle = col('#8b909d');
      ctx.beginPath(); ctx.ellipse(-0.03, 0.15, 0.11, 0.05, -0.25, 0, 7); ctx.fill();
      ctx.strokeStyle = col('#3f434d'); ctx.lineWidth = 0.012;
      ctx.beginPath(); ctx.moveTo(-0.07, 0.13); ctx.lineTo(0.0, 0.15); ctx.moveTo(-0.09, 0.15); ctx.lineTo(-0.02, 0.17); ctx.stroke();
    }
    ctx.restore();
  };

  C.drawFlyers = function (ctx, sun) {
    for (const p of pigeons) if (p.state === 'fly' && !(p.delay > 0)) C.drawPigeon(ctx, p, sun);
    for (const b of butterflies) {
      if (!b.on) continue;
      const x = G.px(b.x, b.z), y = G.py(b.y, b.z);
      const f = Math.abs(Math.sin(b.ph * 22));
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(30,30,30,0.8)';
      ctx.fillRect(-0.004, -0.02, 0.008, 0.04);
      for (const s of [-1, 1]) {
        ctx.save(); ctx.scale(s * (0.25 + 0.75 * f), 1);
        ctx.fillStyle = '#fbfbf2';
        ctx.beginPath(); ctx.ellipse(0.028, 0.012, 0.03, 0.022, 0.3, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0.022, -0.017, 0.022, 0.016, -0.4, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(60,60,60,0.6)';
        ctx.beginPath(); ctx.arc(0.034, 0.016, 0.005, 0, 7); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  };
})();
