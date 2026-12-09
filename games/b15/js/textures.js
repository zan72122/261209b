// 手続き的に作る質感（壁紙・コンクリ・土・外壁など）
'use strict';
(function () {
  const T = G.tex = {};

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // 値ノイズ
  function makeNoise(w, h, seed, cell) {
    const r = G.rng(seed);
    const gw = Math.ceil(w / cell) + 1, gh = Math.ceil(h / cell) + 1;
    const grid = [];
    for (let i = 0; i < gw * gh; i++) grid.push(r());
    // タイル可能にする
    for (let y = 0; y < gh; y++) grid[y * gw + gw - 1] = grid[y * gw];
    for (let x = 0; x < gw; x++) grid[(gh - 1) * gw + x] = grid[x];
    return function (x, y) {
      const fx = x / cell, fy = y / cell;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = grid[iy * gw + ix], b = grid[iy * gw + ix + 1];
      const c = grid[(iy + 1) * gw + ix], d = grid[(iy + 1) * gw + ix + 1];
      return G.lerp(G.lerp(a, b, sx), G.lerp(c, d, sx), sy);
    };
  }

  function noiseCanvas(w, h, seed, base, amp, cells, grain) {
    const c = canvas(w, h), x = c.getContext('2d');
    const img = x.createImageData(w, h);
    const ns = cells.map((cl, i) => makeNoise(w, h, seed + i * 17, cl));
    const r = G.rng(seed + 999);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let n = 0, wsum = 0;
      for (let k = 0; k < ns.length; k++) { const wt = 1 / (k + 1); n += ns[k](i, j) * wt; wsum += wt; }
      n = n / wsum - 0.5;
      const g = (r() - 0.5) * grain;
      const p = (j * w + i) * 4;
      img.data[p] = G.clamp(base[0] + (n * amp + g) * 255, 0, 255);
      img.data[p + 1] = G.clamp(base[1] + (n * amp + g) * 255, 0, 255);
      img.data[p + 2] = G.clamp(base[2] + (n * amp + g) * 255, 0, 255);
      img.data[p + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  T.init = function (ctx) {
    // 壁紙（白・織物調）
    const wp = noiseCanvas(128, 128, 3, [236, 231, 220], 0.05, [32, 8], 0.035);
    {
      const x = wp.getContext('2d');
      x.globalAlpha = 0.05;
      x.strokeStyle = '#8a7a60';
      for (let i = 0; i < 128; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); }
    }
    T.wallpaper = ctx.createPattern(wp, 'repeat');

    // 子ども部屋の壁紙（淡い黄色に小花の水玉）
    const kp = noiseCanvas(128, 128, 5, [246, 236, 205], 0.04, [32], 0.03);
    {
      const x = kp.getContext('2d');
      const r = G.rng(77);
      for (let i = 0; i < 6; i++) {
        const px = (i % 3) * 43 + 10 + (i > 2 ? 21 : 0), py = i > 2 ? 85 : 22;
        x.fillStyle = 'rgba(240,170,170,0.55)';
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * Math.PI * 2;
          x.beginPath(); x.arc(px + Math.cos(a) * 3.2, py + Math.sin(a) * 3.2, 2.4, 0, 7); x.fill();
        }
        x.fillStyle = 'rgba(250,215,120,0.9)';
        x.beginPath(); x.arc(px, py, 1.8, 0, 7); x.fill();
        r();
      }
    }
    T.kidpaper = ctx.createPattern(kp, 'repeat');

    // かごの内装（クリーム色の化粧パネル・細かい木目）
    const cp = canvas(128, 128);
    {
      const x = cp.getContext('2d');
      x.drawImage(noiseCanvas(128, 128, 9, [228, 214, 190], 0.05, [64, 16], 0.02), 0, 0);
      const r = G.rng(11);
      x.globalAlpha = 0.08;
      for (let i = 0; i < 40; i++) {
        x.strokeStyle = r() < 0.5 ? '#a48a62' : '#fff6e0';
        x.lineWidth = 0.6 + r();
        const px = r() * 128;
        x.beginPath(); x.moveTo(px, 0);
        x.bezierCurveTo(px + r() * 4 - 2, 40, px + r() * 4 - 2, 90, px, 128);
        x.stroke();
      }
    }
    T.carpanel = ctx.createPattern(cp, 'repeat');

    // コンクリート
    T.concrete = ctx.createPattern(noiseCanvas(128, 128, 21, [118, 116, 110], 0.12, [48, 12, 4], 0.06), 'repeat');
    // 土
    const sc = noiseCanvas(128, 128, 31, [104, 78, 54], 0.16, [40, 10], 0.08);
    {
      const x = sc.getContext('2d');
      const r = G.rng(41);
      for (let i = 0; i < 26; i++) {
        const px = r() * 128, py = r() * 128, rr = 1 + r() * 4;
        x.fillStyle = `rgba(${150 + r() * 50},${135 + r() * 40},${115 + r() * 30},0.85)`;
        x.beginPath(); x.ellipse(px, py, rr * 1.3, rr, r() * 3, 0, 7); x.fill();
        x.fillStyle = 'rgba(40,25,15,0.35)';
        x.beginPath(); x.ellipse(px + rr * 0.3, py + rr * 0.5, rr * 1.2, rr * 0.5, 0, 0, 7); x.fill();
      }
    }
    T.soil = ctx.createPattern(sc, 'repeat');

    // 外壁（横張りサイディング）
    const sd = canvas(128, 128);
    {
      const x = sd.getContext('2d');
      x.drawImage(noiseCanvas(128, 128, 51, [226, 214, 196], 0.05, [64, 8], 0.03), 0, 0);
      for (let i = 0; i < 128; i += 16) {
        const g = x.createLinearGradient(0, i, 0, i + 16);
        g.addColorStop(0, 'rgba(255,255,255,0.18)');
        g.addColorStop(0.85, 'rgba(0,0,0,0.0)');
        g.addColorStop(0.94, 'rgba(60,40,20,0.22)');
        g.addColorStop(1, 'rgba(60,40,20,0.35)');
        x.fillStyle = g; x.fillRect(0, i, 128, 16);
      }
    }
    T.siding = ctx.createPattern(sd, 'repeat');

    // 漆喰（白い壁）
    T.plaster = ctx.createPattern(noiseCanvas(128, 128, 61, [240, 236, 228], 0.06, [48, 12], 0.04), 'repeat');
    // 台所のタイル
    const tl = canvas(64, 64);
    {
      const x = tl.getContext('2d');
      x.fillStyle = '#e9ece6'; x.fillRect(0, 0, 64, 64);
      x.fillStyle = '#c9ccc4';
      x.fillRect(0, 31, 64, 2); x.fillRect(31, 0, 2, 64);
      x.fillStyle = 'rgba(255,255,255,0.5)';
      x.fillRect(2, 2, 26, 3); x.fillRect(35, 35, 26, 3);
    }
    T.tile = ctx.createPattern(tl, 'repeat');
    // 和室の土壁（聚楽壁）
    T.jurakw = ctx.createPattern(noiseCanvas(128, 128, 71, [206, 188, 150], 0.1, [16, 4, 2], 0.08), 'repeat');
    // 屋上の床（防水シート）
    T.deck = ctx.createPattern(noiseCanvas(128, 128, 81, [150, 152, 148], 0.08, [32, 6], 0.05), 'repeat');
  };

  // 正面向きの面に模様を貼る（世界座標に固定）
  T.fillRectZ = function (ctx, pat, x0, y0, x1, y1, z, texPerM) {
    const r = G.rectZ(x0, y0, x1, y1, z);
    if (r.x > G.cam.W || r.y > G.cam.H || r.x + r.w < 0 || r.y + r.h < 0) return r;
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    const o = G.P(0, 0, z);
    const k = o.s / texPerM;
    ctx.translate(o.x, o.y);
    ctx.scale(k, k);
    ctx.fillStyle = pat;
    // 画面内の部分だけ塗る
    const ix0 = (Math.max(r.x, 0) - o.x) / k, iy0 = (Math.max(r.y, 0) - o.y) / k;
    const ix1 = (Math.min(r.x + r.w, G.cam.W) - o.x) / k, iy1 = (Math.min(r.y + r.h, G.cam.H) - o.y) / k;
    ctx.fillRect(ix0, iy0, ix1 - ix0, iy1 - iy0);
    ctx.restore();
    return r;
  };

  // 多角形の内側を模様で塗る（遠近は無視・質感だけ）
  T.fillPolyPat = function (ctx, pts, pat, z, texPerM) {
    ctx.save();
    G.path(ctx, pts);
    ctx.clip();
    const o = G.P(0, 0, z);
    const k = o.s / texPerM;
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (const p of pts) { minx = Math.min(minx, p.x); miny = Math.min(miny, p.y); maxx = Math.max(maxx, p.x); maxy = Math.max(maxy, p.y); }
    ctx.translate(o.x, o.y);
    ctx.scale(k, k);
    ctx.fillStyle = pat;
    ctx.fillRect((minx - o.x) / k, (miny - o.y) / k, (maxx - minx) / k, (maxy - miny) / k);
    ctx.restore();
  };
})();
