// ハト：歩いてついばむ。大きく揺れると飛び立ち、しばらくして戻ってくる
(function () {
  'use strict';
  const B = window.B;
  const D = (B.birds = { list: [] });

  function target() {
    const VW = B.VW;
    return { x: B.cx + (Math.random() < 0.5 ? -1 : 1) * B.rand(VW * 0.1, VW * 0.32), y: B.rand(650, 800) };
  }

  D.init = function () {
    D.list = [];
    for (let i = 0; i < 3; i++) {
      const p = target();
      D.list.push({
        x: p.x, y: p.y, h: 0, vx: 0, vh: 0, dir: Math.random() < 0.5 ? -1 : 1, state: 'walk',
        t: Math.random() * 3, step: 0, peck: 0, flap: 0, wait: 0, goal: target(), tone: i,
        cooT: 6 + Math.random() * 14,
      });
    }
  };

  D.quake = function (n) {
    D.list.forEach((b) => {
      if (b.state !== 'walk' && b.state !== 'peck') return;
      if (n >= 2) {
        b.state = 'fly';
        b.dir = b.x < B.cx ? -1 : 1;
        b.vx = b.dir * B.rand(260, 380);
        b.vh = B.rand(260, 340);
        b.wait = B.rand(7, 12);
        setTimeout(() => B.audio.flap(), Math.random() * 120);
      } else {
        b.vh = 160; b.flap = 0.5; // びくっ
      }
    });
  };

  D.update = function (dt) {
    D.list.forEach((b) => {
      b.t += dt;
      b.flap = Math.max(0, b.flap - dt);
      if (b.state === 'walk' || b.state === 'peck') {
        if (b.h > 0 || b.vh > 0) {
          b.vh -= 1400 * dt; b.h += b.vh * dt;
          if (b.h <= 0) { b.h = 0; b.vh = 0; }
        }
        b.cooT -= dt;
        if (b.cooT <= 0) { b.cooT = 10 + Math.random() * 18; B.audio.coo(); }
        if (b.state === 'walk') {
          const dx = b.goal.x - b.x, dy = b.goal.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d < 8) {
            b.state = 'peck'; b.peckT = B.rand(1.5, B.state.rained ? 5 : 3);
          } else {
            const sp = 38 * B.ds(b.y);
            b.x += (dx / d) * sp * dt; b.y += (dy / d) * sp * 0.6 * dt;
            b.dir = dx > 0 ? 1 : -1;
            b.step += dt * 9;
          }
        } else {
          b.peckT -= dt;
          b.peck = Math.max(0, Math.sin(b.t * 7)) > 0.6 ? 1 : 0;
          if (b.peckT <= 0) {
            b.state = 'walk'; b.peck = 0;
            const p = target();
            b.goal = { x: B.lerp(b.x, p.x, 0.5), y: B.lerp(b.y, p.y, 0.5) };
          }
        }
      } else if (b.state === 'fly') {
        b.x += b.vx * dt; b.h += b.vh * dt; b.vh += 60 * dt;
        b.flap += dt * 30;
        if (b.x < -100 || b.x > B.VW + 100 || b.y - b.h < -60) b.state = 'away';
      } else if (b.state === 'away') {
        b.wait -= dt;
        if (b.wait <= 0) {
          const p = target();
          b.goal = p;
          b.y = p.y;
          b.x = p.x < B.cx ? -60 : B.VW + 60;
          b.h = B.rand(260, 380);
          b.dir = b.x < 0 ? 1 : -1;
          b.state = 'land';
        }
      } else if (b.state === 'land') {
        const dx = b.goal.x - b.x;
        const u = B.clamp(1 - Math.abs(dx) / (Math.abs(b.goal.x - (b.dir > 0 ? -60 : B.VW + 60)) + 1), 0, 1);
        b.x += Math.sign(dx) * Math.max(60, Math.abs(dx) * 1.2) * dt;
        b.h = Math.max(0, b.h - (b.h * 1.5 + 30) * dt);
        b.flap += dt * (b.h < 60 ? 26 : 6);
        if (Math.abs(dx) < 6 || (b.h < 1 && u > 0.6)) {
          b.h = 0; b.state = 'peck'; b.peckT = 2; b.flap = 0;
        }
      }
    });
  };

  function drawPigeon(g, b) {
    const s = B.ds(b.y) * 0.95 * B.L.ws;
    const flying = b.state === 'fly' || b.state === 'land' || b.h > 2;
    // 影
    if (b.state !== 'away') {
      const k = B.clamp(1 - b.h / 300, 0.15, 1);
      g.fillStyle = `rgba(35,30,15,${0.25 * k})`;
      g.beginPath(); g.ellipse(b.x, b.y + 2, 22 * s * k, 5 * s * k, 0, 0, Math.PI * 2); g.fill();
    }
    g.save();
    g.translate(b.x, b.y - b.h);
    g.scale(s * b.dir, s);
    const bob = b.state === 'walk' ? Math.sin(b.step) * 4 : 0;
    const peck = b.peck ? 1 : 0;
    // 足
    if (!flying) {
      g.strokeStyle = '#d0626a'; g.lineWidth = 3;
      const st = Math.sin(b.step) * 5;
      g.beginPath(); g.moveTo(-2, -14); g.lineTo(-4 + st, 0); g.moveTo(4, -14); g.lineTo(5 - st, 0); g.stroke();
    }
    // 尾
    g.fillStyle = '#5e6470';
    g.beginPath(); g.moveTo(-18, -24); g.lineTo(-40, -20 + (flying ? -4 : 6)); g.lineTo(-38, -14 + (flying ? -2 : 8)); g.lineTo(-14, -16); g.fill();
    // 体
    const bg = g.createLinearGradient(0, -40, 0, -8);
    bg.addColorStop(0, '#a3a9b5'); bg.addColorStop(1, '#7c8290');
    g.fillStyle = bg;
    g.beginPath(); g.ellipse(-2, -24, 24, 13, -0.12, 0, Math.PI * 2); g.fill();
    // 羽（閉じている時は黒い帯、飛ぶ時は羽ばたく）
    if (flying) {
      const a = Math.sin(b.flap) * 1.1;
      g.save();
      g.translate(-2, -30);
      g.rotate(-0.4 + a);
      g.fillStyle = '#8d93a0';
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-14, -34, -6, -48); g.quadraticCurveTo(10, -20, 12, 0); g.fill();
      g.fillStyle = '#4c515c';
      g.beginPath(); g.moveTo(-6, -48); g.quadraticCurveTo(0, -38, 4, -30); g.lineTo(-8, -34); g.fill();
      g.restore();
    } else {
      g.fillStyle = '#8b919e';
      g.beginPath(); g.ellipse(-6, -25, 16, 9, -0.15, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3f444e'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-14, -22); g.lineTo(-2, -20); g.moveTo(-15, -27); g.lineTo(-3, -25); g.stroke();
    }
    // 首（緑と紫に光る）
    g.save();
    g.translate(14 + bob * 0.5, -32);
    g.rotate(peck ? 1.1 : 0);
    const ng = g.createLinearGradient(-6, -10, 6, 10);
    ng.addColorStop(0, '#5f8a7a'); ng.addColorStop(0.5, '#8a6a9a'); ng.addColorStop(1, '#6f7686');
    g.fillStyle = ng;
    g.beginPath(); g.ellipse(0, 0, 9, 12, 0.3, 0, Math.PI * 2); g.fill();
    // 頭
    g.fillStyle = '#6f7684';
    g.beginPath(); g.arc(5 + bob, -12, 7.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e08a2e';
    g.beginPath(); g.arc(7 + bob, -14, 2.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#111';
    g.beginPath(); g.arc(7.4 + bob, -14, 1.1, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e9e6df';
    g.beginPath(); g.ellipse(12 + bob, -12.5, 2.4, 1.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3a3538';
    g.beginPath(); g.moveTo(12 + bob, -13); g.lineTo(19 + bob, -10.5); g.lineTo(12 + bob, -9.5); g.fill();
    g.restore();
    g.restore();
  }

  D.collect = function (arr) {
    D.list.forEach((b) => {
      if (b.state === 'away') return;
      arr.push({ y: b.y, draw: (g) => drawPigeon(g, b) });
    });
  };
})();
