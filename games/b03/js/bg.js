// 背景：空・遠くの街と並木・地面・遊具
(function () {
  'use strict';
  const B = window.B;
  const G = (B.bg = {});

  function sky(g) {
    const VW = B.VW;
    const lg = g.createLinearGradient(0, 0, 0, B.HZ);
    lg.addColorStop(0, '#5f9fd8');
    lg.addColorStop(0.55, '#8fc0e6');
    lg.addColorStop(1, '#d4e6ef');
    g.fillStyle = lg;
    g.fillRect(0, 0, VW, B.HZ + 20);
    // 左上の太陽のにじみ
    const sg = g.createRadialGradient(-40, -60, 10, -40, -60, 620);
    sg.addColorStop(0, 'rgba(255,250,225,0.95)');
    sg.addColorStop(0.25, 'rgba(255,245,215,0.45)');
    sg.addColorStop(1, 'rgba(255,245,215,0)');
    g.fillStyle = sg;
    g.fillRect(0, 0, VW, B.HZ);
  }

  function buildings(g, rnd) {
    const VW = B.VW;
    let x = -40;
    while (x < VW + 40) {
      const w = 110 + rnd() * 170;
      const h = 60 + rnd() * 95;
      const top = 545 - h;
      const tone = 222 + rnd() * 22;
      g.fillStyle = `rgb(${tone - 6},${tone - 2},${tone + 4})`;
      g.fillRect(x, top, w, h + 20);
      // 影側
      g.fillStyle = 'rgba(120,140,170,0.18)';
      g.fillRect(x + w * 0.82, top, w * 0.18, h + 20);
      // 窓とベランダの列
      g.fillStyle = 'rgba(120,145,175,0.35)';
      for (let yy = top + 8; yy < 540; yy += 12) {
        for (let xx = x + 6; xx < x + w * 0.8 - 6; xx += 11) g.fillRect(xx, yy, 6, 5);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(x + 3, yy + 6, w * 0.78, 1.5);
        g.fillStyle = 'rgba(120,145,175,0.35)';
      }
      x += w + 20 + rnd() * 120;
    }
  }

  function treeLine(g, rnd) {
    const VW = B.VW;
    // 奥の並木（濃い緑、ところどころ黄色いイチョウ）
    for (let pass = 0; pass < 2; pass++) {
      let x = -30;
      while (x < VW + 40) {
        const r = 26 + rnd() * 30;
        const ginkgo = rnd() < 0.18;
        const base = 562 - pass * 4;
        if (ginkgo) {
          const h = r * 2.6;
          const gg = g.createLinearGradient(x - r, base - h, x + r, base);
          gg.addColorStop(0, pass ? '#f2d257' : '#e8c64e');
          gg.addColorStop(1, pass ? '#c9a234' : '#b99332');
          g.fillStyle = gg;
          g.beginPath();
          g.moveTo(x, base - h);
          g.quadraticCurveTo(x + r * 1.15, base - h * 0.35, x + r * 0.8, base);
          g.lineTo(x - r * 0.8, base);
          g.quadraticCurveTo(x - r * 1.15, base - h * 0.35, x, base - h);
          g.fill();
        } else {
          const col = pass ? ['#5d7f45', '#6b8a49', '#7d8f45', '#8a8a3e'] : ['#4f6e3f', '#567847', '#62773f'];
          g.fillStyle = col[(rnd() * col.length) | 0];
          for (let k = 0; k < 4; k++) {
            g.beginPath();
            g.arc(x + (rnd() - 0.5) * r, base - r * (0.7 + rnd() * 0.6), r * (0.55 + rnd() * 0.35), 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = 'rgba(255,255,230,0.12)';
          g.beginPath();
          g.arc(x - r * 0.25, base - r * 1.2, r * 0.45, 0, Math.PI * 2);
          g.fill();
        }
        x += r * (pass ? 1.4 : 1.1) + rnd() * 30;
      }
    }
    // うすいもや
    const hz = g.createLinearGradient(0, 440, 0, 575);
    hz.addColorStop(0, 'rgba(210,228,240,0)');
    hz.addColorStop(1, 'rgba(210,228,240,0.35)');
    g.fillStyle = hz;
    g.fillRect(0, 440, VW, 140);
  }

  function ground(g, rnd) {
    const VW = B.VW, cx = B.cx;
    const lg = g.createLinearGradient(0, B.HZ, 0, 1000);
    lg.addColorStop(0, '#aab86c');
    lg.addColorStop(0.35, '#93a957');
    lg.addColorStop(1, '#6b8f38');
    g.fillStyle = lg;
    g.fillRect(0, B.HZ - 2, VW, 1000 - B.HZ + 4);

    // 植え込み（奥のツツジの生け垣）
    for (let x = -20; x < VW + 20; x += 38 + rnd() * 20) {
      const y = 572 + rnd() * 4;
      const r = 20 + rnd() * 9;
      const hg = g.createRadialGradient(x - r * 0.3, y - r * 0.5, 2, x, y, r * 1.2);
      hg.addColorStop(0, '#5f8a3e');
      hg.addColorStop(1, '#2f5026');
      g.fillStyle = hg;
      g.beginPath();
      g.ellipse(x, y, r * 1.3, r * 0.8, 0, Math.PI, 0);
      g.lineTo(x + r * 1.3, y + 6);
      g.lineTo(x - r * 1.3, y + 6);
      g.fill();
    }

    // 芝生のすじ
    for (let i = 0; i < 2600; i++) {
      const y = B.HZ + 20 + Math.pow(rnd(), 0.8) * (1000 - B.HZ);
      const x = rnd() * VW;
      const s = B.ds(y);
      g.strokeStyle = rnd() < 0.5 ? 'rgba(70,100,35,0.35)' : 'rgba(200,215,130,0.3)';
      g.lineWidth = 1.2 * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 5 * s, y - (4 + rnd() * 7) * s);
      g.stroke();
    }

    // 木の下の土（みんなが遊んで草がはげたところ）
    const dy = 815, drx = Math.min(VW * 0.48, 820), dry = 185;
    g.save();
    g.translate(cx, dy);
    g.scale(1, dry / drx);
    const sg = g.createRadialGradient(0, 0, drx * 0.3, 0, 0, drx);
    sg.addColorStop(0, 'rgba(184,156,112,1)');
    sg.addColorStop(0.72, 'rgba(176,152,106,0.95)');
    sg.addColorStop(1, 'rgba(160,145,95,0)');
    g.fillStyle = sg;
    g.beginPath();
    g.arc(0, 0, drx, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // 小石と土のつぶ
    for (let i = 0; i < 1400; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.9;
      const x = cx + Math.cos(a) * drx * rr, y = dy + Math.sin(a) * dry * rr;
      const s = B.ds(y);
      const k = rnd();
      g.fillStyle = k < 0.4 ? 'rgba(120,95,60,0.35)' : k < 0.75 ? 'rgba(225,205,165,0.5)' : 'rgba(150,150,140,0.45)';
      g.beginPath();
      g.ellipse(x, y, (0.8 + rnd() * 2.2) * s, (0.6 + rnd() * 1.2) * s, 0, 0, Math.PI * 2);
      g.fill();
    }

    // 樹冠の影（地面がうす暗い）
    g.save();
    const rx = B.L.canopyRX * 0.98, ry = 160;
    g.translate(cx + 30, 790);
    g.scale(1, ry / rx);
    const shg = g.createRadialGradient(0, 0, rx * 0.35, 0, 0, rx);
    shg.addColorStop(0, 'rgba(40,45,20,0.32)');
    shg.addColorStop(0.7, 'rgba(40,45,20,0.22)');
    shg.addColorStop(1, 'rgba(40,45,20,0)');
    g.fillStyle = shg;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // すべり台（奥の左）
  function slide(g, x, y) {
    const s = B.ds(y);
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    // 影
    g.fillStyle = 'rgba(30,40,20,0.25)';
    g.beginPath(); g.ellipse(40, 4, 170, 16, 0, 0, Math.PI * 2); g.fill();
    // はしご
    g.strokeStyle = '#d9473a'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(-70, 0); g.lineTo(-40, -200); g.moveTo(-30, 0); g.lineTo(-2, -200); g.stroke();
    g.lineWidth = 4; g.strokeStyle = '#c8c8c0';
    for (let k = 1; k < 7; k++) {
      const yy = -k * 28;
      g.beginPath(); g.moveTo(-70 + k * 4.2, yy); g.lineTo(-30 + k * 4, yy); g.stroke();
    }
    // 踊り場
    g.fillStyle = '#e9e4d6'; g.fillRect(-48, -212, 62, 12);
    g.strokeStyle = '#2f7fc1'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-46, -212); g.lineTo(-46, -260); g.lineTo(12, -260); g.lineTo(12, -212); g.stroke();
    // すべる面
    const lg = g.createLinearGradient(0, -210, 0, 0);
    lg.addColorStop(0, '#f2f4f5'); lg.addColorStop(0.5, '#b9c2c8'); lg.addColorStop(1, '#e8ecee');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(10, -212); g.lineTo(30, -212);
    g.quadraticCurveTo(120, -120, 200, -12); g.lineTo(215, -12); g.lineTo(215, 0); g.lineTo(186, 0);
    g.quadraticCurveTo(105, -110, 10, -198); g.closePath(); g.fill();
    g.strokeStyle = '#f0c43a'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(14, -222); g.quadraticCurveTo(110, -128, 196, -20); g.stroke();
    // 支柱
    g.strokeStyle = '#2f7fc1'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(-40, -205); g.lineTo(-40, 0); g.moveTo(10, -205); g.lineTo(10, 0); g.stroke();
    g.restore();
  }

  // ブランコの枠（座面は動くので別に描く）
  function swingFrame(g, x, y) {
    const s = B.ds(y);
    g.save();
    g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(30,40,20,0.25)';
    g.beginPath(); g.ellipse(0, 4, 200, 16, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3f8f5a'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-190, 0); g.lineTo(-160, -260); g.lineTo(-130, 0);
    g.moveTo(190, 0); g.lineTo(160, -260); g.lineTo(130, 0);
    g.stroke();
    g.strokeStyle = '#d6d6d0'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(-170, -258); g.lineTo(170, -258); g.stroke();
    g.restore();
  }

  function bench(g, x, y) {
    const s = B.ds(y);
    g.save();
    g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(30,40,20,0.28)';
    g.beginPath(); g.ellipse(0, 4, 120, 13, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3d3d3d';
    g.fillRect(-92, -48, 8, 50); g.fillRect(84, -48, 8, 50);
    g.fillRect(-92, -105, 7, 60); g.fillRect(85, -105, 7, 60);
    const wood = ['#b07a45', '#a06c3a', '#b5834f'];
    for (let k = 0; k < 3; k++) {
      g.fillStyle = wood[k];
      g.fillRect(-110, -54 + k * 7, 220, 6);
      g.fillStyle = 'rgba(255,230,190,0.25)';
      g.fillRect(-110, -54 + k * 7, 220, 1.5);
    }
    for (let k = 0; k < 3; k++) {
      g.fillStyle = wood[(k + 1) % 3];
      g.fillRect(-108, -104 + k * 15, 216, 11);
      g.fillStyle = 'rgba(255,230,190,0.25)';
      g.fillRect(-108, -104 + k * 15, 216, 2);
    }
    g.restore();
  }

  function sandbox(g, x, y) {
    const s = B.ds(y);
    g.save();
    g.translate(x, y); g.scale(s, s);
    // 砂
    g.fillStyle = '#d9c497';
    g.beginPath(); g.moveTo(-150, -40); g.lineTo(150, -40); g.lineTo(175, 30); g.lineTo(-175, 30); g.closePath(); g.fill();
    for (let i = 0; i < 160; i++) {
      g.fillStyle = i % 2 ? 'rgba(160,135,90,0.35)' : 'rgba(255,245,215,0.45)';
      const yy = -36 + Math.random() * 62, xx = (Math.random() - 0.5) * (300 + (yy + 40) * 0.7);
      g.fillRect(xx, yy, 2, 1.5);
    }
    // 砂山
    g.fillStyle = '#ccb27e';
    g.beginPath(); g.ellipse(-40, -8, 50, 18, 0, Math.PI, 0); g.fill();
    // 木の枠
    g.fillStyle = '#9a6b3c';
    g.beginPath(); g.moveTo(-160, -46); g.lineTo(160, -46); g.lineTo(162, -38); g.lineTo(-162, -38); g.fill();
    g.fillStyle = '#b07d47';
    g.beginPath(); g.moveTo(-177, 30); g.lineTo(177, 30); g.lineTo(177, 44); g.lineTo(-177, 44); g.fill();
    g.fillStyle = '#8a5e33';
    g.beginPath(); g.moveTo(-160, -46); g.lineTo(-177, 30); g.lineTo(-177, 44); g.lineTo(-168, 44); g.lineTo(-152, -38); g.fill();
    g.beginPath(); g.moveTo(160, -46); g.lineTo(177, 30); g.lineTo(177, 44); g.lineTo(168, 44); g.lineTo(152, -38); g.fill();
    // 赤いバケツと青いシャベル
    g.fillStyle = '#d9372f';
    g.beginPath(); g.moveTo(60, -30); g.lineTo(92, -30); g.lineTo(87, 2); g.lineTo(65, 2); g.closePath(); g.fill();
    g.fillStyle = '#ef6a5c'; g.fillRect(58, -33, 36, 5);
    g.strokeStyle = '#2f6fbf'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(110, -2); g.lineTo(135, -30); g.stroke();
    g.fillStyle = '#2f6fbf';
    g.beginPath(); g.ellipse(106, 2, 9, 6, -0.7, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  G.build = function () {
    const rnd = B.seeded(7);
    const sk = B.layer();
    sky(sk.g);
    G.sky = sk.c;
    const ld = B.layer();
    const g = ld.g;
    buildings(g, rnd);
    treeLine(g, rnd);
    ground(g, rnd);
    const VW = B.VW, cx = B.cx;
    G.items = {
      slide: { x: cx - VW * 0.33 - 60, y: 640 },
      swing: { x: cx + VW * 0.33, y: 632 },
      bench: { x: Math.max(cx + VW * 0.41, cx + 250), y: 735 },
      sandbox: { x: Math.min(cx - VW * 0.36, cx - 270), y: 790 },
    };
    const it = G.items;
    if (VW > 760) slide(g, it.slide.x, it.slide.y);
    swingFrame(g, it.swing.x, it.swing.y);
    bench(g, it.bench.x, it.bench.y);
    sandbox(g, it.sandbox.x, it.sandbox.y);
    G.land = ld.c;
    // 雲の初期位置
    if (!G.cloudList) {
      G.cloudList = [0, 1, 2, 3, 4].map((i) => ({
        i, x: Math.random() * 1.2 - 0.1, y: 60 + i * 70 + Math.random() * 40,
        sc: 0.7 + Math.random() * 0.6, v: 0.004 + Math.random() * 0.004,
      }));
    }
  };

  // 雲（空と街のあいだ）
  G.drawClouds = function (g, dt) {
    const S = B.spr;
    G.cloudList.forEach((c) => {
      c.x += c.v * dt * 0.6;
      if (c.x > 1.25) { c.x = -0.3; c.y = 50 + Math.random() * 300; }
      const img = S.clouds[c.i];
      const w = (img.width / S.R) * c.sc, h = (img.height / S.R) * c.sc;
      g.globalAlpha = 0.95;
      g.drawImage(img, c.x * B.VW - w / 2, c.y - h / 2, w, h);
    });
    g.globalAlpha = 1;
  };

  // ブランコの座面（風でゆらゆら）
  G.drawSwing = function (g, t) {
    const it = G.items.swing;
    const s = B.ds(it.y);
    g.save();
    g.translate(it.x, it.y); g.scale(s, s);
    [-80, 80].forEach((ox, k) => {
      const a = Math.sin(t * (1.3 + k * 0.17) + k * 2) * (0.07 + 0.04 * Math.sin(t * 0.21 + k));
      g.save();
      g.translate(ox, -255);
      g.rotate(a);
      g.strokeStyle = '#9aa0a4'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-28, 0); g.lineTo(-28, 190); g.moveTo(28, 0); g.lineTo(28, 190); g.stroke();
      g.fillStyle = k ? '#2b6bb5' : '#e0a030';
      g.fillRect(-36, 188, 72, 10);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(-36, 196, 72, 3);
      g.restore();
    });
    g.restore();
  };
})();
