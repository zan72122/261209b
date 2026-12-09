// 赤い毛糸の手袋（最後まで一切変えない）
(function () {
  'use strict';
  const B = window.B14;

  // 布の座標（指先が上、親指が左）
  function shapes() {
    const hand = B.spline([
      [-30, 18], [-31, -10], [-32, -45], [-28, -75], [-14, -93], [4, -96], [21, -88], [30, -68], [32, -40], [31, -8], [29, 18],
    ], true, 10);
    const thumb = B.spline([
      [-27, -6], [-38, -20], [-50, -40], [-55, -58], [-50, -70], [-40, -68], [-31, -55], [-24, -40], [-20, -22],
    ], true, 10);
    const cuff = B.spline([
      [-33, 14], [33, 14], [35, 33], [36, 52], [0, 55], [-36, 52], [-35, 33],
    ], true, 8);
    return { hand, thumb, cuff };
  }

  const KNIT_HI = [250, 86, 96];
  const KNIT_MID = [216, 28, 50];
  const GAP = [124, 10, 30];

  function knit(g, poly, rowH, colW, ang, rng, rib) {
    g.save();
    g.beginPath();
    B.poly(g, poly);
    g.clip();
    const bb = B.bbox(poly);
    g.fillStyle = B.rgba(GAP);
    g.fill();
    const cx = bb.cx, cy = bb.cy;
    const R = Math.max(bb.w, bb.h);
    g.translate(cx, cy);
    g.rotate(ang);
    let col = 0;
    for (let x = -R; x <= R; x += colW, col++) {
      const purl = rib && col % 2 === 1;
      for (let y = -R; y <= R; y += rowH) {
        const jx = (rng() - 0.5) * 0.5, jy = (rng() - 0.5) * 0.5;
        if (purl) {
          // くぼんだ裏目
          g.fillStyle = B.rgba(B.shade(GAP, 0.15 + rng() * 0.1));
          g.beginPath();
          g.ellipse(x + jx, y + jy, colW * 0.32, rowH * 0.32, 0, 0, Math.PI * 2);
          g.fill();
          continue;
        }
        for (const s of [-1, 1]) {
          const lx = x + s * colW * 0.22 + jx, ly = y + jy;
          const gr = g.createRadialGradient(lx - s * 0.3, ly - rowH * 0.15, 0.2, lx, ly, colW * 0.42);
          const k = (rng() - 0.5) * 0.18;
          gr.addColorStop(0, B.rgba(B.shade(KNIT_HI, k)));
          gr.addColorStop(0.55, B.rgba(B.shade(KNIT_MID, k)));
          gr.addColorStop(1, B.rgba(B.shade(KNIT_MID, -0.45 + k)));
          g.fillStyle = gr;
          g.beginPath();
          g.ellipse(lx, ly, colW * 0.26, rowH * 0.62, s * 0.52, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    g.restore();
  }

  function volume(g, poly, hiX, hiY, hiR, edge) {
    g.save();
    g.beginPath();
    B.poly(g, poly);
    g.clip();
    // ふくらみの陰影
    const bb = B.bbox(poly);
    const gr = g.createRadialGradient(hiX, hiY, 1, hiX, hiY, hiR);
    gr.addColorStop(0, 'rgba(255,190,190,0.22)');
    gr.addColorStop(0.5, 'rgba(255,150,150,0.06)');
    gr.addColorStop(1, 'rgba(40,0,8,0.0)');
    g.fillStyle = gr;
    g.fillRect(bb.x0 - 5, bb.y0 - 5, bb.w + 10, bb.h + 10);
    // ふちの暗がり
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      B.poly(g, poly);
      g.lineWidth = edge * (1 + k * 1.1);
      g.strokeStyle = 'rgba(50,0,10,0.09)';
      g.stroke();
    }
    g.restore();
  }

  function fuzz(g, poly, rng, n, len) {
    const ol = B.outline(poly, 0.8);
    g.lineCap = 'round';
    for (const p of ol) {
      if (rng() > n) continue;
      const a = Math.atan2(p.ny, p.nx) + (rng() - 0.5) * 1.6;
      const L = len * (0.3 + rng());
      g.strokeStyle = B.rgba(B.mix(KNIT_MID, KNIT_HI, rng()), 0.35 + rng() * 0.3);
      g.lineWidth = 0.35 + rng() * 0.3;
      g.beginPath();
      g.moveTo(p.x - p.nx * 0.8, p.y - p.ny * 0.8);
      g.quadraticCurveTo(p.x + Math.cos(a + 0.4) * L * 0.5, p.y + Math.sin(a + 0.4) * L * 0.5, p.x + Math.cos(a) * L, p.y + Math.sin(a) * L);
      g.stroke();
    }
  }

  // 布座標でのスプライト（上から見た手袋）
  function clothSprite(scale) {
    const S = shapes();
    const rng = B.rng(1207);
    return B.sprite(-70, -112, 120, 180, scale, (g) => {
      // 手の甲
      knit(g, S.hand, 5.0, 6.2, 0, rng, false);
      volume(g, S.hand, -8, -55, 60, 1.6);
      // 甲の中央の盛りあがり
      g.save();
      g.beginPath(); B.poly(g, S.hand); g.clip();
      const ridge = g.createLinearGradient(-30, 0, 30, 0);
      ridge.addColorStop(0, 'rgba(40,0,8,0.25)');
      ridge.addColorStop(0.35, 'rgba(255,170,170,0.08)');
      ridge.addColorStop(0.6, 'rgba(255,170,170,0.04)');
      ridge.addColorStop(1, 'rgba(40,0,8,0.32)');
      g.fillStyle = ridge;
      g.fillRect(-40, -100, 80, 125);
      g.restore();
      // 手首のゴム
      knit(g, S.cuff, 4.2, 5.2, 0, rng, true);
      volume(g, S.cuff, -6, 24, 45, 1.4);
      g.save();
      g.beginPath(); B.poly(g, S.cuff); g.clip();
      g.strokeStyle = 'rgba(60,0,12,0.55)';
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-40, 15.5); g.lineTo(40, 15.5); g.stroke();
      g.restore();
      // 親指
      g.save();
      g.beginPath(); B.poly(g, S.thumb);
      g.shadowColor = 'rgba(40,0,8,0.55)';
      g.shadowBlur = 5 * scale;
      g.shadowOffsetX = 1.5 * scale;
      g.fillStyle = B.rgba(GAP);
      g.fill();
      g.restore();
      knit(g, S.thumb, 4.8, 6.0, -0.45, rng, false);
      volume(g, S.thumb, -48, -58, 30, 1.3);
      // けば
      fuzz(g, S.hand, rng, 0.8, 2.2);
      fuzz(g, S.thumb, rng, 0.8, 2.0);
      fuzz(g, S.cuff, rng, 0.6, 1.6);
      // 表面の毛羽
      g.save();
      g.beginPath(); B.poly(g, S.hand); B.poly(g, S.thumb); B.poly(g, S.cuff); g.clip();
      for (let i = 0; i < 260; i++) {
        const x = -60 + rng() * 100, y = -100 + rng() * 155;
        const a = rng() * Math.PI * 2, L = 1 + rng() * 2.2;
        g.strokeStyle = B.rgba(B.mix(KNIT_HI, [255, 150, 150], rng() * 0.5), 0.18 + rng() * 0.2);
        g.lineWidth = 0.3;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
      }
      g.restore();
    });
  }

  // 地面に寝かせた手袋のスプライト（世界単位、原点は手袋の中心の接地点）
  B.makeMitten = function (scale) {
    const cs = clothSprite(scale * 1.25);
    const W = 240, H = 140;
    const rot = Math.PI / 2 - 0.2;
    const k = 1.12, squash = 0.6;
    const body = B.sprite(-W / 2, -H / 2 - 10, W, H, scale, (g) => {
      g.save();
      g.scale(k, k * squash);
      g.rotate(rot);
      g.translate(0, 38);
      B.drawSprite(g, cs);
      g.restore();
      // 画面の上から光が当たる陰影
      g.save();
      g.globalCompositeOperation = 'source-atop';
      const lg = g.createLinearGradient(0, -40, 0, 30);
      lg.addColorStop(0, 'rgba(255,220,220,0.10)');
      lg.addColorStop(1, 'rgba(30,0,10,0.28)');
      g.fillStyle = lg;
      g.fillRect(-W / 2, -H / 2 - 10, W, H);
      g.restore();
    });
    const spr = B.sprite(-W / 2, -H / 2 - 10, W, H, scale, (g) => {
      // 地面の上の影
      B.softShadow(g, 8, 12, 104, 36, [70, 84, 112], 0.42);
      B.softShadow(g, 3, 5, 84, 22, [50, 60, 86], 0.35);
      B.drawSprite(g, body);
    });
    return spr;
  };

  B.mittenPos = function () {
    const M = B.LAYOUT.mitten;
    return { x: B.px(M.X, M.Z), y: B.gy(M.Z), Z: M.Z };
  };

  // 手袋のあたり判定（世界座標）
  B.mittenHit = function (x, y) {
    const m = B.mittenPos();
    const dx = (x - m.x) / 130, dy = (y - m.y) / 75;
    return dx * dx + dy * dy < 1;
  };
})();
