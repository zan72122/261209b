// 遠景：空・雲・太陽・街・街路樹・電線
'use strict';

const Far = (() => {
  let city = null, tree = null, treeBack = null;
  let cumulus = [], stratus = [];
  const cl = { cu: [], st: [] };

  function softCloud(w, h, seed, dark, puff) {
    const c = U.makeCanvas(w, h), g = c.getContext('2d');
    const r = U.rng(seed);
    const n = puff ? 34 : 26;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const x = w * (0.12 + 0.76 * r());
      const y = puff ? h * (0.35 + 0.45 * r() * (1 - Math.abs(x / w - 0.5))) : h * (0.3 + 0.45 * r());
      const rad = (puff ? 0.14 : 0.2) * w * (0.5 + r() * 0.7);
      const gg = g.createRadialGradient(x, y - rad * 0.2, 0, x, y, rad);
      const top = puff ? [255, 255, 255] : [dark[0] + 25, dark[1] + 25, dark[2] + 25];
      const bot = puff ? [214, 222, 236] : dark;
      const col = U.mix3(top, bot, U.clamp((y / h - 0.3) * 1.6 + t * 0.2, 0, 1));
      gg.addColorStop(0, U.rgb(col, puff ? 0.9 : 0.75));
      gg.addColorStop(0.6, U.rgb(col, puff ? 0.55 : 0.4));
      gg.addColorStop(1, U.rgb(col, 0));
      g.fillStyle = gg;
      g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    }
    return c;
  }

  function buildCity() {
    const W = Math.ceil(CAM.dw), H = 560; // y 300..860
    const s = 2;
    const c = U.makeCanvas(W * s, H * s), g = c.getContext('2d');
    g.scale(s, s); g.translate(0, -300);
    const r = U.rng(42);
    // 遠い山
    g.fillStyle = '#9fb3c6';
    g.beginPath(); g.moveTo(0, 560);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, 480 - 40 * (U.fbm(x * 0.0016, 0.3, 0.5, 3) + 0.35) - 18 * Math.sin(x * 0.0021));
    g.lineTo(W, 560); g.fill();
    g.fillStyle = '#8ea6bb';
    g.beginPath(); g.moveTo(0, 560);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, 505 - 22 * (U.fbm(x * 0.003 + 4, 0.8, 0.1, 3) + 0.3));
    g.lineTo(W, 560); g.fill();
    // 遠いビル群
    const bldg = (x, w, top, base, col, win, haze) => {
      g.fillStyle = col; g.fillRect(x, top, w, base - top);
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x + w * 0.7, top, w * 0.3, base - top);
      if (win) {
        g.fillStyle = win;
        const fh = win === 'bal' ? 11 : 9;
        for (let y = top + 6; y < base - 4; y += fh) {
          if (win === 'bal') {
            g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x + 2, y, w - 4, 2.2);
            g.fillStyle = 'rgba(60,80,100,0.25)'; g.fillRect(x + 2, y + 2.2, w - 4, 5);
          } else {
            for (let xx = x + 4; xx < x + w - 5; xx += 7) g.fillRect(xx, y, 3.5, 4.5);
          }
        }
      }
      if (haze) { g.fillStyle = `rgba(190,205,220,${haze})`; g.fillRect(x, top, w, base - top); }
    };
    for (let x = -20; x < W; x += 18 + r() * 30) {
      const w = 22 + r() * 40, top = 470 + r() * 60;
      bldg(x, w, top, 600, ['#c9d0d8', '#bfc8d2', '#d6d8da'][(r() * 3) | 0], 'rgba(120,140,160,0.35)', 0.35);
    }
    // 中くらいのマンション
    for (let x = -40; x < W; x += 90 + r() * 160) {
      const w = 60 + r() * 110, top = 420 + r() * 80;
      bldg(x, w, top, 680, ['#ece6dc', '#e2e4e6', '#d9d2c6', '#efe9e0'][(r() * 4) | 0], 'bal', 0.12);
    }
    // 木立
    const trees = (y0, n, col1, col2) => {
      for (let i = 0; i < n; i++) {
        const x = r() * W, rr = 14 + r() * 26;
        const base = r() < 0.5 ? col1 : col2;
        g.fillStyle = '#5b4a3c'; g.fillRect(x - rr * 0.08, y0 - rr * 0.6, rr * 0.16, rr * 1.4);
        for (let k = 0; k < 9; k++) {
          const bx = x + (r() - 0.5) * rr * 1.7, by = y0 - rr * 0.5 - r() * rr * 1.1, br = rr * (0.35 + r() * 0.35);
          const gg = g.createRadialGradient(bx - br * 0.35, by - br * 0.4, br * 0.1, bx, by, br);
          gg.addColorStop(0, 'rgba(210,230,170,0.9)'); gg.addColorStop(0.35, base); gg.addColorStop(1, 'rgba(40,70,40,0.85)');
          g.fillStyle = gg; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,0.10)';
        for (let k = 0; k < 18; k++) g.fillRect(x + (r() - 0.5) * rr * 1.6, y0 - rr * 0.4 - r() * rr * 1.3, 2, 2);
      }
    };
    trees(600, Math.ceil(W / 60), '#7f9e7a', '#8aa982');
    // 近くの家々（瓦屋根）
    for (let x = -30; x < W; x += 70 + r() * 70) {
      const w = 70 + r() * 60, top = 610 + r() * 40, roofH = 22 + r() * 14;
      const wall = ['#efe7d8', '#e6e0d6', '#d8cdbd', '#f2efe9'][(r() * 4) | 0];
      g.fillStyle = wall; g.fillRect(x, top, w, 260);
      g.fillStyle = 'rgba(80,100,120,0.35)';
      for (let k = 0; k < 2; k++) g.fillRect(x + 12 + k * w * 0.45, top + 22, w * 0.25, 18);
      const roof = ['#5b6573', '#6f5a4b', '#4f6a86', '#7a4f42'][(r() * 4) | 0];
      g.fillStyle = roof;
      g.beginPath(); g.moveTo(x - 10, top + 4); g.lineTo(x + w * 0.5, top - roofH); g.lineTo(x + w + 10, top + 4); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
      for (let k = 1; k < 4; k++) {
        g.beginPath(); g.moveTo(x - 10 + k * 4, top + 4 - k * roofH / 4); g.lineTo(x + w + 10 - k * 4, top + 4 - k * roofH / 4); g.stroke();
      }
    }
    trees(700, Math.ceil(W / 45), '#6b9163', '#5f8a5a');
    trees(780, Math.ceil(W / 40), '#638c5b', '#4f7a49');
    g.fillStyle = '#8b8f8e'; g.fillRect(0, 820, W, 60);
    return c;
  }

  function buildTree(seed, w, h, dark) {
    const s = 1.5;
    const c = U.makeCanvas(w * s, h * s), g = c.getContext('2d');
    g.scale(s, s);
    const r = U.rng(seed);
    // 幹と枝
    g.strokeStyle = '#5d4b3c'; g.lineCap = 'round';
    const br = (x, y, a, len, wd, d) => {
      if (d > 4 || len < 10) return;
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      br(x2, y2, a - 0.45 - r() * 0.2, len * 0.72, wd * 0.65, d + 1);
      br(x2, y2, a + 0.45 + r() * 0.2, len * 0.72, wd * 0.65, d + 1);
    };
    br(w / 2, h, -Math.PI / 2, h * 0.32, 16, 0);
    // 葉のかたまり
    const cols = dark ? ['#3f6b38', '#4a7a40', '#365f33'] : ['#5f9447', '#6fa451', '#4f8540', '#82b55e'];
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, rr = Math.sqrt(r());
      const x = w / 2 + Math.cos(a) * rr * w * 0.42, y = h * 0.42 + Math.sin(a) * rr * h * 0.34;
      const rad = 14 + r() * 22;
      const gg = g.createRadialGradient(x - rad * 0.3, y - rad * 0.4, 1, x, y, rad);
      const col = cols[(r() * cols.length) | 0];
      gg.addColorStop(0, dark ? '#55864a' : '#9ccf6e'); gg.addColorStop(0.45, col); gg.addColorStop(1, 'rgba(40,70,40,0.0)');
      g.fillStyle = gg; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    }
    return c;
  }

  function build() {
    city = buildCity();
    tree = buildTree(5, 420, 380, false);
    treeBack = buildTree(8, 360, 330, true);
    const r = U.rng(99);
    cl.cu = []; cl.st = [];
    if (!cumulus.length) for (let i = 0; i < 5; i++) cumulus.push(softCloud(420, 200, 10 + i, null, true));
    if (!stratus.length) for (let i = 0; i < 6; i++) stratus.push(softCloud(760, 260, 30 + i, [150, 158, 170], false));
    for (let i = 0; i < 6; i++) cl.cu.push({ x: r() * (CAM.dw + 500) - 250, y: 150 + r() * 200, k: i % 5, s: 0.6 + r() * 0.6, v: 4 + r() * 6 });
    for (let i = 0; i < 9; i++) cl.st.push({ x: (i / 9) * (CAM.dw + 700) - 380, y: 120 + r() * 230, k: i % 6, s: 1.0 + r() * 0.5, v: 6 + r() * 6 });
  }

  // 1 フレーム描く（g はデザイン座標の変換済み）
  function draw(g, dt) {
    const t = G.t, sun = G.sun, dw = CAM.dw;
    const yo = CAM.offY;
    // 空
    const sky = g.createLinearGradient(0, yo + 60, 0, yo + 560);
    sky.addColorStop(0, U.rgb(U.mix3([148, 158, 172], [66, 146, 226], sun)));
    sky.addColorStop(0.65, U.rgb(U.mix3([176, 184, 194], [150, 203, 242], sun)));
    sky.addColorStop(1, U.rgb(U.mix3([192, 198, 204], [214, 233, 246], sun)));
    g.fillStyle = sky; g.fillRect(0, 0, dw, CAM.dh);
    // 太陽の光（画面左上の上の方から）
    if (sun > 0.01) {
      const sx = dw * 0.18, sy = yo - 60;
      const gg = g.createRadialGradient(sx, sy, 10, sx, sy, 620);
      gg.addColorStop(0, `rgba(255,252,236,${0.95 * sun})`);
      gg.addColorStop(0.25, `rgba(255,246,214,${0.45 * sun})`);
      gg.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = gg; g.fillRect(0, 0, dw, yo + 600);
    }
    // 雲：もくもく（晴れると見える）
    const wv = 0.4 + G.windNow * 1.6;
    for (const c of cl.cu) {
      c.x += c.v * wv * dt;
      if (c.x > dw + 300) c.x = -500;
      const img = cumulus[c.k];
      g.globalAlpha = 0.25 + 0.75 * sun;
      g.drawImage(img, c.x, c.y + yo, img.width * c.s, img.height * c.s);
    }
    // 雲：くもり空の灰色の雲（大風で流れていく）
    const away = G.cloudAway || 0;
    for (const c of cl.st) {
      c.x += (c.v * wv + away * 900) * dt;
      if (c.x > dw + 400 && away < 0.05) c.x = -800;
      const img = stratus[c.k];
      g.globalAlpha = U.clamp(1 - sun * 1.05, 0, 1);
      if (g.globalAlpha > 0.01) g.drawImage(img, c.x, c.y + yo - 40, img.width * c.s, img.height * c.s);
    }
    g.globalAlpha = 1;
    // 街
    g.drawImage(city, 0, 300 + yo, dw, 560);
    g.fillStyle = `rgba(178,186,196,${0.32 * (1 - sun)})`;
    g.fillRect(0, 300 + yo, dw, 560);
    if (sun > 0.01) { g.fillStyle = `rgba(255,236,200,${0.08 * sun})`; g.fillRect(0, 300 + yo, dw, 560); }
    // 電柱と電線
    drawWires(g, t);
    // 街路樹（風でゆれる）
    drawTree(g, treeBack, dw * 0.86, 760 + yo, 360, 330, t, 0.7);
    drawTree(g, tree, dw * 0.08, 780 + yo, 420, 380, t + 1.3, 1.0);
  }

  function drawTree(g, img, x, y, w, h, t, k) {
    const sway = (0.04 + G.windNow * 0.16) * k * (0.6 + 0.4 * Math.sin(t * (1.1 + G.windNow * 2) + x)) + U.noise3(t * 0.8, x * 0.01, 0) * 0.05 * (0.3 + G.windNow * 2);
    g.save();
    g.translate(x, y);
    g.transform(1, 0, -sway, 1, 0, 0);
    g.drawImage(img, -w / 2, -h, w, h);
    g.restore();
  }

  function drawWires(g, t) {
    const dw = CAM.dw, yo = CAM.offY;
    const px = dw * 0.68;
    // 電柱
    g.fillStyle = '#a7a59f'; g.fillRect(px - 5, 300 + yo, 10, 420);
    g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(px + 1, 300 + yo, 4, 420);
    g.fillStyle = '#7c7b77'; g.fillRect(px - 34, 318 + yo, 68, 5); g.fillRect(px - 26, 346 + yo, 52, 4);
    g.fillStyle = '#5f6166'; g.fillRect(px - 12, 362 + yo, 24, 30);
    g.strokeStyle = 'rgba(40,44,50,0.75)'; g.lineWidth = 1.3;
    const lines = [[-32, 318, 1], [32, 318, 1], [-24, 346, 0.8], [24, 346, 0.8], [0, 300, 0.6]];
    for (const [ox, oy, w] of lines) {
      for (const side of [-1, 1]) {
        const x0 = px + ox, y0 = oy + yo, x1 = side < 0 ? -40 : dw + 40;
        const y1 = y0 + 34 + ox * 0.2;
        const sag = 26 + 10 * Math.sin(t * (0.8 + G.windNow) + ox) * (0.2 + G.windNow);
        const swing = U.noise3(t * 0.6, ox * 0.1, side) * 12 * (0.2 + G.windNow * 1.5);
        g.lineWidth = w * 1.3;
        g.beginPath(); g.moveTo(x0, y0);
        g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag + swing, x1, y1);
        g.stroke();
      }
    }
  }

  return { build, draw };
})();
