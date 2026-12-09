// 洗濯物のテクスチャ（布の柄・形）を手続き的に描く
// u: 横 0..1, v: 上 0..1下。アルファで形を切り抜く
'use strict';

const TEX = (() => {
  const R = U.rng(77);

  function make(w, h, draw, grain) {
    const c = U.makeCanvas(w, h);
    const g = c.getContext('2d');
    draw(g, w, h);
    addGrain(g, w, h, grain || {});
    return c;
  }

  // 織り目・パイル・ゆらぎを加える
  function addGrain(g, w, h, o) {
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    const amp = o.amp === undefined ? 0.06 : o.amp;
    const weave = o.weave === undefined ? 0.035 : o.weave;
    const pile = o.pile || 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] === 0) continue;
        let m = 1 + (R() - 0.5) * amp;
        m += ((x & 1) ^ (y & 1) ? 1 : -1) * weave * 0.5;
        if (pile) m += (U.noise3(x * 0.35, y * 0.35, 3.1) * 1.6 + (R() - 0.5)) * pile;
        d[i] = U.clamp(d[i] * m, 0, 255);
        d[i + 1] = U.clamp(d[i + 1] * m, 0, 255);
        d[i + 2] = U.clamp(d[i + 2] * m, 0, 255);
      }
    }
    g.putImageData(img, 0, 0);
  }

  function stitch(g, path, color, width) {
    g.save();
    g.setLineDash([3, 3]);
    g.strokeStyle = color; g.lineWidth = width || 1.2;
    g.stroke(path);
    g.restore();
  }

  // ---------- バスタオル ----------
  function towel(base, band) {
    return make(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      // 下のほうの帯（ドビー織り）
      for (const y0 of [h * 0.78]) {
        g.fillStyle = band; g.fillRect(0, y0, w, h * 0.1);
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.fillRect(0, y0 + h * 0.018, w, h * 0.012);
        g.fillRect(0, y0 + h * 0.07, w, h * 0.012);
      }
      g.fillStyle = band; g.fillRect(0, h * 0.06, w, h * 0.025);
      // 縁のふち（ヘム）
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h);
      g.fillRect(0, h - 6, w, 6); g.fillRect(0, 0, w, 3);
    }, { amp: 0.12, weave: 0.02, pile: 0.09 });
  }

  // ---------- フェイスタオル ----------
  function faceTowel(base, band) {
    return make(128, 128, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      g.fillStyle = band;
      g.fillRect(0, h * 0.12, w, h * 0.08);
      g.fillRect(0, h * 0.80, w, h * 0.08);
      g.fillStyle = 'rgba(0,0,0,0.08)';
      g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);
    }, { amp: 0.12, weave: 0.02, pile: 0.1 });
  }

  // ---------- Tシャツ ----------
  function tshirt(base, opts) {
    opts = opts || {};
    return make(256, 256, (g, w, h) => {
      const P = new Path2D();
      const sh = h * 0.05;          // 肩の高さ
      P.moveTo(w * 0.36, sh * 0.6);
      P.quadraticCurveTo(w * 0.5, h * 0.11, w * 0.64, sh * 0.6); // 前えり
      P.lineTo(w * 0.80, sh * 1.4);
      P.lineTo(w * 0.995, h * 0.26);  // 右そで
      P.lineTo(w * 0.86, h * 0.36);
      P.lineTo(w * 0.79, h * 0.31);
      P.lineTo(w * 0.80, h * 0.985);
      P.quadraticCurveTo(w * 0.5, h * 1.0, w * 0.20, h * 0.985);
      P.lineTo(w * 0.21, h * 0.31);
      P.lineTo(w * 0.14, h * 0.36);
      P.lineTo(w * 0.005, h * 0.26);  // 左そで
      P.lineTo(w * 0.20, sh * 1.4);
      P.closePath();
      g.fillStyle = base; g.fill(P);
      g.save(); g.clip(P);
      // そで口・すそのステッチ
      g.fillStyle = 'rgba(0,0,0,0.06)';
      g.fillRect(0, h * 0.95, w, h * 0.05);
      // 胸のプリント
      if (opts.print) opts.print(g, w, h);
      // えりの内側（後ろ身ごろが見える）
      const N = new Path2D();
      N.moveTo(w * 0.36, sh * 0.6);
      N.quadraticCurveTo(w * 0.5, h * 0.11, w * 0.64, sh * 0.6);
      N.quadraticCurveTo(w * 0.5, h * 0.045, w * 0.36, sh * 0.6);
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fill(N);
      g.lineWidth = 5; g.strokeStyle = opts.rib || 'rgba(0,0,0,0.12)';
      g.beginPath(); g.moveTo(w * 0.36, sh * 0.6);
      g.quadraticCurveTo(w * 0.5, h * 0.11, w * 0.64, sh * 0.6); g.stroke();
      // わきの影
      const sg = g.createLinearGradient(0, 0, w, 0);
      sg.addColorStop(0.2, 'rgba(0,0,0,0.08)'); sg.addColorStop(0.3, 'rgba(0,0,0,0)');
      sg.addColorStop(0.7, 'rgba(0,0,0,0)'); sg.addColorStop(0.8, 'rgba(0,0,0,0.08)');
      g.fillStyle = sg; g.fillRect(0, 0, w, h);
      g.restore();
      const hem = new Path2D();
      hem.moveTo(w * 0.205, h * 0.955); hem.lineTo(w * 0.795, h * 0.955);
      stitch(g, hem, 'rgba(0,0,0,0.25)');
    }, { amp: 0.05, weave: 0.04 });
  }

  // いちごのプリント
  function strawberryPrint(g, w, h) {
    const cx = w * 0.5, cy = h * 0.5;
    g.save(); g.translate(cx, cy);
    g.fillStyle = '#e2343f';
    g.beginPath();
    g.moveTo(0, 34);
    g.bezierCurveTo(-30, 14, -32, -18, -12, -22);
    g.quadraticCurveTo(0, -25, 12, -22);
    g.bezierCurveTo(32, -18, 30, 14, 0, 34);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.beginPath(); g.ellipse(-10, -8, 6, 10, -0.4, 0, 7); g.fill();
    g.fillStyle = '#f6e27a';
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, r = 6 + (i % 4) * 5;
      g.beginPath(); g.ellipse(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.7 + 4, 1.6, 2.4, a, 0, 7); g.fill();
    }
    g.fillStyle = '#3f9a3c';
    for (let i = 0; i < 5; i++) {
      g.save(); g.translate(0, -22); g.rotate(-1.2 + i * 0.6);
      g.beginPath(); g.ellipse(0, -8, 4, 10, 0, 0, 7); g.fill(); g.restore();
    }
    g.restore();
  }

  // ねこの顔のプリント（大人用ではなく子ども用シャツに）
  function boatPrint(g, w, h) {
    // ヨット：波と帆
    g.save(); g.translate(w * 0.5, h * 0.52);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(-2, -40); g.lineTo(-2, 8); g.lineTo(-34, 8); g.closePath(); g.fill();
    g.fillStyle = '#f2c14e';
    g.beginPath(); g.moveTo(3, -34); g.lineTo(3, 8); g.lineTo(26, 8); g.closePath(); g.fill();
    g.fillStyle = '#c0392b';
    g.beginPath(); g.moveTo(-38, 12); g.lineTo(38, 12); g.lineTo(28, 24); g.lineTo(-28, 24); g.closePath(); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3;
    g.beginPath();
    for (let x = -44; x <= 44; x += 2) g.lineTo(x, 32 + Math.sin(x * 0.25) * 3);
    g.stroke();
    g.restore();
  }

  // ---------- ワンピース ----------
  function dress(base, dot) {
    return make(256, 256, (g, w, h) => {
      const P = new Path2D();
      P.moveTo(w * 0.33, 0);
      P.quadraticCurveTo(w * 0.5, h * 0.09, w * 0.67, 0);
      P.lineTo(w * 0.78, h * 0.03);    // パフスリーブ
      P.quadraticCurveTo(w * 0.86, h * 0.10, w * 0.80, h * 0.15);
      P.lineTo(w * 0.70, h * 0.14);
      P.lineTo(w * 0.69, h * 0.36);    // ウエスト
      P.bezierCurveTo(w * 0.80, h * 0.6, w * 0.94, h * 0.85, w * 0.995, h * 0.99);
      P.quadraticCurveTo(w * 0.5, h * 1.02, w * 0.005, h * 0.99);
      P.bezierCurveTo(w * 0.06, h * 0.85, w * 0.20, h * 0.6, w * 0.31, h * 0.36);
      P.lineTo(w * 0.30, h * 0.14);
      P.lineTo(w * 0.20, h * 0.15);
      P.quadraticCurveTo(w * 0.14, h * 0.10, w * 0.22, h * 0.03);
      P.closePath();
      g.fillStyle = base; g.fill(P);
      g.save(); g.clip(P);
      // 水玉
      g.fillStyle = dot;
      for (let y = 0; y < h + 20; y += 22) {
        for (let x = (y / 22) % 2 ? 11 : 0; x < w + 20; x += 22) {
          g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill();
        }
      }
      // スカートのギャザー（たて方向の陰影）
      for (let i = 0; i < 16; i++) {
        const x = w * (0.06 + i * 0.06);
        const gg = g.createLinearGradient(x - 8, 0, x + 8, 0);
        gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(0.5, 'rgba(0,0,0,0.07)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gg; g.fillRect(x - 8, h * 0.4, 16, h * 0.6);
      }
      // ウエストのリボン
      g.fillStyle = '#ffffff';
      g.fillRect(0, h * 0.34, w, h * 0.04);
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, h * 0.375, w, h * 0.008);
      g.translate(w * 0.5, h * 0.36);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-16, -9); g.lineTo(-16, 9); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0, 0); g.lineTo(16, -9); g.lineTo(16, 9); g.closePath(); g.fill();
      g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
      g.restore();
      // えりの内側
      g.save(); g.clip(P);
      const N = new Path2D();
      N.moveTo(w * 0.33, 0); N.quadraticCurveTo(w * 0.5, h * 0.09, w * 0.67, 0); N.lineTo(w * 0.33, 0);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fill(N);
      g.restore();
      const hem = new Path2D();
      hem.moveTo(w * 0.02, h * 0.965); hem.quadraticCurveTo(w * 0.5, h * 0.995, w * 0.98, h * 0.965);
      stitch(g, hem, 'rgba(255,255,255,0.7)');
    }, { amp: 0.04, weave: 0.05 });
  }

  // ---------- くつした ----------
  function sock(base, accent, stripes, mirror) {
    return make(64, 128, (g, w, h) => {
      if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
      const P = new Path2D();
      P.moveTo(w * 0.08, 0);
      P.lineTo(w * 0.62, 0);
      P.lineTo(w * 0.64, h * 0.56);
      P.quadraticCurveTo(w * 0.70, h * 0.66, w * 0.86, h * 0.70);
      P.quadraticCurveTo(w * 1.0, h * 0.74, w * 0.99, h * 0.86);
      P.quadraticCurveTo(w * 0.97, h * 0.99, w * 0.80, h * 0.99);
      P.lineTo(w * 0.30, h * 0.995);
      P.quadraticCurveTo(w * 0.02, h * 0.99, w * 0.03, h * 0.80);
      P.closePath();
      g.fillStyle = base; g.fill(P);
      g.save(); g.clip(P);
      // ゴム口
      g.fillStyle = 'rgba(0,0,0,0.08)';
      for (let y = 2; y < h * 0.12; y += 4) g.fillRect(0, y, w, 1.5);
      if (stripes) {
        g.fillStyle = stripes;
        for (let y = h * 0.18; y < h * 0.58; y += h * 0.1) g.fillRect(0, y, w, h * 0.045);
      }
      // かかと・つま先
      g.fillStyle = accent;
      g.beginPath(); g.ellipse(w * 0.08, h * 0.86, w * 0.26, h * 0.13, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(w * 1.0, h * 0.86, w * 0.26, h * 0.15, 0, 0, 7); g.fill();
      g.restore();
    }, { amp: 0.07, weave: 0.06 });
  }

  // ---------- ハンカチ ----------
  function gingham(base) {
    return make(128, 128, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = U.rgb(base, 0.45);
      for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 8, h);
      for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 8);
      g.strokeStyle = U.rgb(base, 0.9); g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10);
    }, { amp: 0.04, weave: 0.05 });
  }
  function flowerHanky() {
    return make(128, 128, (g, w, h) => {
      g.fillStyle = '#fff7e8'; g.fillRect(0, 0, w, h);
      const r = U.rng(9);
      const cols = ['#f08aa6', '#f4b942', '#8cc0e8', '#b49be0'];
      for (let i = 0; i < 18; i++) {
        const x = r() * w, y = r() * h, s = 5 + r() * 4;
        g.fillStyle = cols[i % 4];
        for (let k = 0; k < 5; k++) {
          const a = k * 1.2566 + i;
          g.beginPath(); g.ellipse(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.7, s * 0.45, a, 0, 7); g.fill();
        }
        g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(x, y, s * 0.45, 0, 7); g.fill();
      }
      g.strokeStyle = '#f08aa6'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
    }, { amp: 0.04, weave: 0.05 });
  }

  // ---------- 半ズボン（デニム） ----------
  function shorts() {
    return make(256, 256, (g, w, h) => {
      const P = new Path2D();
      P.moveTo(w * 0.04, 0); P.lineTo(w * 0.96, 0);
      P.lineTo(w * 0.995, h * 0.98); P.lineTo(w * 0.55, h * 0.99);
      P.lineTo(w * 0.5, h * 0.50); P.lineTo(w * 0.45, h * 0.99);
      P.lineTo(w * 0.005, h * 0.98); P.closePath();
      g.fillStyle = '#4b6f9c'; g.fill(P);
      g.save(); g.clip(P);
      // 綾織りの斜め線
      g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
      for (let i = -h; i < w; i += 4) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
      // ウエスト
      g.fillStyle = '#3f6190'; g.fillRect(0, 0, w, h * 0.12);
      const s1 = new Path2D(); s1.moveTo(0, h * 0.12); s1.lineTo(w, h * 0.12);
      stitch(g, s1, '#e0a84a', 1.6);
      // ポケット
      const pk = new Path2D(); pk.moveTo(w * 0.1, h * 0.14); pk.quadraticCurveTo(w * 0.18, h * 0.36, w * 0.36, h * 0.40);
      stitch(g, pk, '#e0a84a', 1.6);
      const pk2 = new Path2D(); pk2.moveTo(w * 0.9, h * 0.14); pk2.quadraticCurveTo(w * 0.82, h * 0.36, w * 0.64, h * 0.40);
      stitch(g, pk2, '#e0a84a', 1.6);
      const fly = new Path2D(); fly.moveTo(w * 0.53, h * 0.13); fly.lineTo(w * 0.53, h * 0.40); fly.quadraticCurveTo(w * 0.52, h * 0.46, w * 0.5, h * 0.48);
      stitch(g, fly, '#e0a84a', 1.6);
      // すその折り返し
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, h * 0.9, w, h * 0.1);
      g.fillStyle = '#c9a24b'; g.beginPath(); g.arc(w * 0.5, h * 0.06, 6, 0, 7); g.fill();
      g.restore();
    }, { amp: 0.1, weave: 0.06 });
  }

  // ---------- シーツ ----------
  function sheet() {
    return make(256, 256, (g, w, h) => {
      g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(120,160,210,0.16)';
      for (let x = 10; x < w; x += 26) g.fillRect(x, 0, 3, h);
      g.fillStyle = 'rgba(0,0,0,0.05)';
      g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h); g.fillRect(0, h - 8, w, 8);
    }, { amp: 0.03, weave: 0.04 });
  }

  // ---------- レースのカーテン ----------
  function lace() {
    return make(128, 256, (g, w, h) => {
      g.fillStyle = 'rgba(255,255,255,0.52)'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.4;
      for (let y = 20; y < h; y += 40) {
        for (let x = (y / 40) % 2 ? 20 : 0; x < w + 20; x += 40) {
          for (let k = 0; k < 6; k++) {
            const a = k * 1.047;
            g.beginPath(); g.ellipse(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6, 3, a, 0, 7); g.stroke();
          }
          g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.stroke();
        }
      }
      // すそのスカラップ
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fillRect(0, h - 14, w, 6);
      // 上のヒダ（カーテンテープ）
      g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(0, 0, w, 10);
    }, { amp: 0.0, weave: 0.0 });
  }

  function build() {
    return {
      towelBlue: towel('#7fb6df', '#3f7fb6'),
      towelPink: towel('#f3a9b8', '#e07a93'),
      faceYellow: faceTowel('#f2dc78', '#e0a83c'),
      faceGreen: faceTowel('#a9d79b', '#5fa65a'),
      kidShirt: tshirt('#f7d55b', { print: strawberryPrint, rib: 'rgba(0,0,0,0.14)' }),
      bigShirt: tshirt('#5b7aa6', { print: boatPrint, rib: 'rgba(0,0,0,0.25)' }),
      dress: dress('#f39fb9', 'rgba(255,255,255,0.92)'),
      sockW: sock('#fbfbf8', '#f29ab0', null, false),
      sockW2: sock('#fbfbf8', '#f29ab0', null, true),
      sockN: sock('#4c5f8f', '#f4c04a', 'rgba(255,255,255,0.75)', false),
      sockN2: sock('#4c5f8f', '#f4c04a', 'rgba(255,255,255,0.75)', true),
      hankyBlue: gingham([90, 150, 220]),
      hankyFlower: flowerHanky(),
      shorts: shorts(),
      sheet: sheet(),
      lace: lace(),
    };
  }

  return { build };
})();
