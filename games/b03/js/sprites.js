// スプライト：どんぐり・帽子（殻斗）・落ち葉・雲
(function () {
  'use strict';
  const B = window.B;
  const S = (B.spr = { acorns: [], caps: [], leaves: [], clouds: [] });
  const R = 3; // 高解像度で作って縮小して描く

  // どんぐり（コナラ型：細長い楕円、先がとがる、うろこ状の帽子）
  // 基準サイズ：幅 15 × 高さ 22（仮想単位）。原点は中心。
  function acorn(body, dark, light, withCap, green) {
    const w = 15 * R, h = 22 * R, pad = 4 * R;
    const c = B.makeCanvas(w + pad * 2, h + pad * 2);
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    const top = -h / 2, bot = h / 2;
    // 実の本体
    g.beginPath();
    g.moveTo(0, bot);                                  // 先端
    g.bezierCurveTo(w * 0.42, bot - h * 0.12, w * 0.55, top + h * 0.35, w * 0.47, top + h * 0.2);
    g.bezierCurveTo(w * 0.4, top + h * 0.02, w * 0.2, top, 0, top);
    g.bezierCurveTo(-w * 0.2, top, -w * 0.4, top + h * 0.02, -w * 0.47, top + h * 0.2);
    g.bezierCurveTo(-w * 0.55, top + h * 0.35, -w * 0.42, bot - h * 0.12, 0, bot);
    g.closePath();
    const rg = g.createRadialGradient(-w * 0.18, -h * 0.05, w * 0.05, 0, h * 0.05, w * 0.75);
    rg.addColorStop(0, light);
    rg.addColorStop(0.45, body);
    rg.addColorStop(1, dark);
    g.fillStyle = rg;
    g.fill();
    g.save();
    g.clip();
    // うっすら縦すじ
    g.globalAlpha = 0.18;
    g.strokeStyle = dark;
    g.lineWidth = R * 0.6;
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(i * w * 0.1, top);
      g.quadraticCurveTo(i * w * 0.16, 0, i * w * 0.03, bot);
      g.stroke();
    }
    if (green) {
      g.globalAlpha = 0.35;
      const gg = g.createLinearGradient(0, bot, 0, top);
      gg.addColorStop(0, 'rgba(0,0,0,0)');
      gg.addColorStop(1, '#7d8a35');
      g.fillStyle = gg;
      g.fillRect(-w, top, w * 2, h);
    }
    // つや（光沢）
    g.globalAlpha = 0.55;
    const sg = g.createRadialGradient(-w * 0.2, -h * 0.02, 0, -w * 0.2, -h * 0.02, w * 0.28);
    sg.addColorStop(0, 'rgba(255,248,230,0.95)');
    sg.addColorStop(1, 'rgba(255,248,230,0)');
    g.fillStyle = sg;
    g.beginPath();
    g.ellipse(-w * 0.2, -h * 0.02, w * 0.13, h * 0.24, 0.12, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // 先端の小さな突起
    g.fillStyle = dark;
    g.beginPath();
    g.ellipse(0, bot - R * 0.5, R * 1.1, R * 1.6, 0, 0, Math.PI * 2);
    g.fill();
    if (withCap) {
      capShape(g, 0, top + h * 0.17, w * 1.06, h * 0.34, true);
    } else {
      // 帽子のとれた跡（ざらっとした明るい丸）
      g.fillStyle = '#c9ad7f';
      g.beginPath();
      g.ellipse(0, top + h * 0.06, w * 0.33, h * 0.07, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(120,90,50,0.5)';
      g.beginPath();
      g.ellipse(0, top + h * 0.06, w * 0.12, h * 0.03, 0, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  // 帽子（おわん形＋うろこ）
  function capShape(g, x, y, w, h, onAcorn) {
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.moveTo(-w / 2, h * 0.05);
    g.bezierCurveTo(-w / 2, -h * 0.75, w / 2, -h * 0.75, w / 2, h * 0.05);
    g.quadraticCurveTo(0, h * (onAcorn ? 0.5 : 0.35), -w / 2, h * 0.05);
    g.closePath();
    const lg = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    lg.addColorStop(0, '#a99470');
    lg.addColorStop(0.5, '#7f6b4a');
    lg.addColorStop(1, '#4f4029');
    g.fillStyle = lg;
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(60,45,25,0.55)';
    g.lineWidth = R * 0.5;
    const rows = 4, cols = 7;
    for (let r = 0; r < rows; r++) {
      const yy = -h * 0.55 + r * h * 0.24;
      for (let k = 0; k < cols; k++) {
        const xx = -w / 2 + (k + (r % 2) * 0.5) * (w / (cols - 1));
        g.beginPath();
        g.arc(xx, yy, w * 0.085, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(255,240,210,0.18)';
    g.beginPath();
    g.ellipse(-w * 0.2, -h * 0.3, w * 0.18, h * 0.15, -0.3, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // ふちの影
    g.strokeStyle = 'rgba(50,38,20,0.6)';
    g.lineWidth = R * 0.7;
    g.beginPath();
    g.moveTo(-w / 2, h * 0.05);
    g.quadraticCurveTo(0, h * (onAcorn ? 0.5 : 0.35), w / 2, h * 0.05);
    g.stroke();
    // 小さな柄
    g.fillStyle = '#5a4a30';
    g.fillRect(-R * 0.8, -h * 0.72, R * 1.6, h * 0.22);
    g.restore();
  }

  function cap() {
    const w = 16 * R, h = 8 * R, pad = 4 * R;
    const c = B.makeCanvas(w + pad * 2, h * 2 + pad * 2);
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    capShape(g, 0, 0, w, h, false);
    // 内側の明るい面（上向きに転がった時に見える）
    g.fillStyle = 'rgba(214,190,140,0.55)';
    g.beginPath();
    g.ellipse(0, h * 0.12, w * 0.4, h * 0.14, 0, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  // 落ち葉（コナラの葉：倒卵形、あらいギザギザ）
  // 基準サイズ：長さ 30（仮想単位）
  function leaf(col, edge, vein) {
    const L = 30 * R, Wd = 13 * R, pad = 3 * R;
    const c = B.makeCanvas(Wd + pad * 2, L + pad * 2 + 4 * R);
    const g = c.getContext('2d');
    g.translate(c.width / 2, pad);
    const pts = [];
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      let w = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.85) * (Wd / 2);
      w *= 1 + 0.11 * Math.max(0, Math.sin(u * Math.PI * 14)) * (u > 0.15 && u < 0.92 ? 1 : 0);
      pts.push([w, u * L]);
    }
    g.beginPath();
    g.moveTo(0, 0);
    pts.forEach((p) => g.lineTo(p[0], p[1]));
    for (let i = pts.length - 1; i >= 0; i--) g.lineTo(-pts[i][0], pts[i][1]);
    g.closePath();
    const lg = g.createLinearGradient(-Wd / 2, 0, Wd / 2, L);
    lg.addColorStop(0, edge);
    lg.addColorStop(0.45, col);
    lg.addColorStop(1, edge);
    g.fillStyle = lg;
    g.fill();
    // 葉脈
    g.strokeStyle = vein;
    g.lineWidth = R * 0.7;
    g.beginPath();
    g.moveTo(0, -0.0);
    g.lineTo(0, L + 3 * R); // 葉柄まで
    g.stroke();
    g.lineWidth = R * 0.4;
    for (let k = 1; k <= 7; k++) {
      const y = L * (0.12 + k * 0.105);
      const span = Math.pow(Math.sin(Math.PI * Math.pow(y / L, 0.75)), 0.85) * Wd * 0.42;
      g.beginPath();
      g.moveTo(0, y + 2 * R);
      g.quadraticCurveTo(span * 0.5, y + R, span, y - 2 * R);
      g.moveTo(0, y + 2 * R);
      g.quadraticCurveTo(-span * 0.5, y + R, -span, y - 2 * R);
      g.stroke();
    }
    return c;
  }

  // 雲（やわらかい積雲）
  function cloud(seed) {
    const rnd = B.seeded(seed);
    const w = 260 * R, h = 110 * R;
    const c = B.makeCanvas(w, h);
    const g = c.getContext('2d');
    const puffs = [];
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const x = w * (0.15 + u * 0.7) + (rnd() - 0.5) * 20 * R;
      const r = (24 + rnd() * 22) * R * (1 - Math.abs(u - 0.5) * 0.8);
      const y = h * 0.62 - r * 0.45 + (rnd() - 0.5) * 6 * R;
      puffs.push([x, y, r]);
    }
    // 影の面 → 明るい面
    puffs.forEach(([x, y, r]) => {
      const rg = g.createRadialGradient(x, y + r * 0.25, r * 0.2, x, y + r * 0.2, r * 1.05);
      rg.addColorStop(0, 'rgba(214,224,238,0.95)');
      rg.addColorStop(0.75, 'rgba(214,224,238,0.7)');
      rg.addColorStop(1, 'rgba(214,224,238,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(x, y + r * 0.2, r * 1.05, 0, Math.PI * 2); g.fill();
    });
    puffs.forEach(([x, y, r]) => {
      const rg = g.createRadialGradient(x - r * 0.25, y - r * 0.35, r * 0.1, x, y, r);
      rg.addColorStop(0, 'rgba(255,255,255,1)');
      rg.addColorStop(0.7, 'rgba(250,252,255,0.85)');
      rg.addColorStop(1, 'rgba(250,252,255,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    });
    return c;
  }

  // やわらかい光の丸（木漏れ日・土ぼこり用）
  function glow(rgb) {
    const c = B.makeCanvas(64, 64);
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, `rgba(${rgb},1)`);
    rg.addColorStop(0.5, `rgba(${rgb},0.55)`);
    rg.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    return c;
  }

  S.build = function () {
    const ac = [
      ['#8f5b2a', '#4a2a10', '#d9a868', true, false],
      ['#7a4a20', '#3c210b', '#c99558', true, false],
      ['#9c6a33', '#55331a', '#e2b878', false, false],
      ['#6e4420', '#35200c', '#b8864f', false, false],
      ['#8a6a32', '#4c3a17', '#d2b678', true, true],
      ['#875528', '#43270f', '#d6a262', false, false],
    ];
    S.acorns = ac.map((a) => acorn(a[0], a[1], a[2], a[3], a[4]));
    S.caps = [cap(), cap()];
    const lv = [
      ['#7f9a3e', '#55702a', 'rgba(220,230,170,0.6)'],
      ['#a9a93c', '#7b7a25', 'rgba(240,235,170,0.6)'],
      ['#d8ad3a', '#a77a1f', 'rgba(250,230,160,0.6)'],
      ['#cf7f30', '#93501d', 'rgba(250,210,150,0.55)'],
      ['#9a6534', '#6a4220', 'rgba(220,190,140,0.5)'],
      ['#c69a3c', '#8e6a26', 'rgba(250,225,160,0.55)'],
    ];
    S.leaves = lv.map((l) => leaf(l[0], l[1], l[2]));
    S.clouds = [11, 23, 37, 41, 59].map(cloud);
    S.glow = glow('255,236,180');
    S.dust = glow('205,185,145');
    S.R = R;
  };

  // 中心をそろえて回転描画（scale は仮想単位での倍率）
  S.draw = function (g, img, x, y, rot, scale, flipY) {
    const k = scale / R;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(k, flipY ? -k : k);
    g.drawImage(img, -img.width / 2, -img.height / 2);
    g.restore();
  };
})();
