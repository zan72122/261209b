/* 景色と部屋を手描きする（キャンバス2D）。
   外：雪のふる夕暮れの住宅街（ブルーアワー）。
   内：あたたかい部屋のかべ、白い窓わく、木の窓台、マグカップ、ポインセチア、カーテン。 */
'use strict';

const Scene = (() => {
  const TAU = Math.PI * 2;

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function softEllipse(x, cx, cy, rx, ry, inner, outer) {
    x.save();
    x.translate(cx, cy);
    x.scale(1, ry / rx);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, rx, 0, TAU);
    x.fill();
    x.restore();
  }

  function grain(x, w, h, alpha, seed) {
    const n = mk(128, 128);
    const nx = n.getContext('2d');
    const id = nx.createImageData(128, 128);
    const R = rng(seed);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = (R() * 255) | 0;
      id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v; id.data[i + 3] = 255;
    }
    nx.putImageData(id, 0, 0);
    x.save();
    x.globalAlpha = alpha;
    x.fillStyle = x.createPattern(n, 'repeat');
    x.fillRect(0, 0, w, h);
    x.restore();
  }

  /* ───────────────────────── そと ───────────────────────── */

  function sky(x, w, h, k, R) {
    const g = x.createLinearGradient(0, 0, 0, 640 * k);
    g.addColorStop(0, '#141d34');
    g.addColorStop(0.3, '#212f52');
    g.addColorStop(0.6, '#36466d');
    g.addColorStop(0.85, '#5a6288');
    g.addColorStop(1, '#827795');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    // くもりぞらのむら
    for (let i = 0; i < 34; i++) {
      const light = R() < 0.6;
      softEllipse(x, R() * w, R() * 540 * k, (160 + R() * 380) * k, (40 + R() * 90) * k,
        light ? 'rgba(150,160,210,0.075)' : 'rgba(6,10,26,0.11)', 'rgba(0,0,0,0)');
    }
    // 町あかりで地平線がほんのりあたたかい
    const hg = x.createLinearGradient(0, 420 * k, 0, 610 * k);
    hg.addColorStop(0, 'rgba(210,150,140,0)');
    hg.addColorStop(1, 'rgba(220,165,150,0.24)');
    x.fillStyle = hg;
    x.fillRect(0, 420 * k, w, 190 * k);
  }

  function farTown(x, w, h, k, R) {
    const base = 640 * k;
    const layers = [
      { col: ['#566085', '#5d6689'], top: 548, vary: 40, win: 0.35 },
      { col: ['#47506f', '#4d5576'], top: 575, vary: 32, win: 0.55 },
    ];
    for (const L of layers) {
      const top = [];
      const blds = [];
      let px = -30 * k;
      top.push([px, base]);
      while (px < w + 60 * k) {
        const bw = (45 + R() * 115) * k;
        const ry = (L.top + (R() - 0.3) * L.vary) * k;
        const t = R();
        if (t < 0.45) {
          const peak = (12 + R() * 16) * k;
          top.push([px, ry], [px + bw * 0.5, ry - peak], [px + bw, ry]);
        } else if (t < 0.8) {
          top.push([px, ry], [px + bw * 0.15, ry - 8 * k], [px + bw * 0.85, ry - 8 * k], [px + bw, ry]);
        } else {
          const ry2 = ry - (30 + R() * 50) * k; // マンション
          top.push([px, ry2], [px + bw, ry2]);
          blds.push([px, ry2, bw, true]);
          px += bw;
          continue;
        }
        blds.push([px, ry, bw, false]);
        px += bw;
      }
      top.push([px, base]);
      const g = x.createLinearGradient(0, (L.top - 80) * k, 0, base);
      g.addColorStop(0, L.col[0]);
      g.addColorStop(1, L.col[1]);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(top[0][0], top[0][1]);
      for (const p of top) x.lineTo(p[0], p[1]);
      x.closePath();
      x.fill();
      // 屋根の雪
      x.strokeStyle = 'rgba(205,214,240,0.55)';
      x.lineWidth = 3.2 * k;
      x.lineJoin = 'round';
      x.beginPath();
      for (let i = 1; i < top.length - 1; i++) {
        const p = top[i];
        if (i === 1) x.moveTo(p[0], p[1] + 1.2 * k); else x.lineTo(p[0], p[1] + 1.2 * k);
      }
      x.stroke();
      // 遠くの窓あかり
      for (const b of blds) {
        const [bx, by, bw, tall] = b;
        const n = tall ? 6 + ((R() * 10) | 0) : (R() < L.win ? 1 + ((R() * 2) | 0) : 0);
        for (let i = 0; i < n; i++) {
          const wx = bx + 6 * k + R() * Math.max(1, bw - 14 * k);
          const wy = by + 8 * k + R() * Math.max(1, base - by - 30 * k);
          if (wy > 625 * k) continue;
          const warm = R() < 0.8;
          x.fillStyle = warm ? `rgba(255,${190 + ((R() * 40) | 0)},120,${0.45 + R() * 0.4})` : 'rgba(200,220,255,0.45)';
          x.fillRect(wx, wy, 4.5 * k, 5.5 * k);
        }
      }
    }
    // 雪けむり
    const hz = x.createLinearGradient(0, 470 * k, 0, 650 * k);
    hz.addColorStop(0, 'rgba(120,126,165,0)');
    hz.addColorStop(0.7, 'rgba(128,132,170,0.38)');
    hz.addColorStop(1, 'rgba(128,132,170,0.2)');
    x.fillStyle = hz;
    x.fillRect(0, 470 * k, w, 180 * k);
  }

  function wires(x, w, k, poleX, topY) {
    const att = [[-50, 34], [50, 34], [-30, 92], [30, 92]];
    x.lineCap = 'round';
    for (let i = 0; i < att.length; i++) {
      const ax = poleX + att[i][0] * k, ay = topY + att[i][1] * k;
      const ends = [[-40 * k, ay + (60 + i * 25) * k], [w + 40 * k, ay + (40 + i * 30) * k]];
      for (const e of ends) {
        const sag = (55 + i * 10) * k;
        x.strokeStyle = '#11162a';
        x.lineWidth = 2.2 * k;
        x.beginPath();
        x.moveTo(ax, ay);
        x.quadraticCurveTo((ax + e[0]) / 2, Math.max(ay, e[1]) + sag, e[0], e[1]);
        x.stroke();
        x.strokeStyle = 'rgba(210,220,245,0.32)';
        x.lineWidth = 1.1 * k;
        x.beginPath();
        x.moveTo(ax, ay - 1.4 * k);
        x.quadraticCurveTo((ax + e[0]) / 2, Math.max(ay, e[1]) + sag - 1.4 * k, e[0], e[1] - 1.4 * k);
        x.stroke();
      }
    }
  }

  function pole(x, px, baseY, topY, k) {
    const g = x.createLinearGradient(px - 10 * k, 0, px + 10 * k, 0);
    g.addColorStop(0, '#262b3c');
    g.addColorStop(0.45, '#3e4458');
    g.addColorStop(1, '#232838');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(px - 10 * k, baseY);
    x.lineTo(px - 6.5 * k, topY);
    x.lineTo(px + 6.5 * k, topY);
    x.lineTo(px + 10 * k, baseY);
    x.closePath();
    x.fill();
    x.fillStyle = '#20253a';
    x.fillRect(px - 58 * k, topY + 30 * k, 116 * k, 7 * k);
    x.fillRect(px - 36 * k, topY + 88 * k, 72 * k, 6 * k);
    // 変圧器
    const tg = x.createLinearGradient(px + 10 * k, 0, px + 40 * k, 0);
    tg.addColorStop(0, '#4a5068');
    tg.addColorStop(1, '#2c3146');
    x.fillStyle = tg;
    x.fillRect(px + 10 * k, topY + 120 * k, 30 * k, 52 * k);
    // 雪
    x.fillStyle = 'rgba(220,228,246,0.85)';
    x.fillRect(px - 58 * k, topY + 27 * k, 116 * k, 3.5 * k);
    x.fillRect(px - 36 * k, topY + 85.5 * k, 72 * k, 3 * k);
    x.fillRect(px + 10 * k, topY + 117 * k, 30 * k, 4 * k);
    softEllipse(x, px, topY - 1 * k, 8 * k, 4 * k, 'rgba(225,232,248,0.95)', 'rgba(225,232,248,0)');
    for (const dx of [-50, -18, 18, 50]) {
      x.fillStyle = '#5b6172';
      x.fillRect(px + dx * k - 3 * k, topY + 22 * k, 6 * k, 8 * k);
    }
  }

  function litWindow(x, wx, wy, ww, wh, k, R, lit, curtain, glows) {
    x.fillStyle = '#23283a';
    x.fillRect(wx - 4 * k, wy - 4 * k, ww + 8 * k, wh + 8 * k);
    if (lit) {
      const g = x.createRadialGradient(wx + ww * 0.5, wy + wh * 0.35, 0, wx + ww * 0.5, wy + wh * 0.35, Math.max(ww, wh) * 0.75);
      g.addColorStop(0, '#ffe6ae');
      g.addColorStop(0.55, '#f8bb6a');
      g.addColorStop(1, '#d8863f');
      x.fillStyle = g;
      x.fillRect(wx, wy, ww, wh);
      // カーテンのかげ
      if (curtain) {
        x.fillStyle = curtain;
        const cw = ww * (0.18 + R() * 0.1);
        x.fillRect(wx, wy, cw, wh);
        x.fillRect(wx + ww - cw * (0.8 + R() * 0.4), wy, cw * 1.2, wh);
        x.fillStyle = 'rgba(0,0,0,0.12)';
        for (let i = 1; i < 4; i++) {
          x.fillRect(wx + cw * i / 4, wy, 1.2 * k, wh);
          x.fillRect(wx + ww - cw * i / 4, wy, 1.2 * k, wh);
        }
      }
      // レースのもや
      if (R() < 0.5) {
        x.fillStyle = 'rgba(255,245,230,0.18)';
        x.fillRect(wx, wy, ww, wh);
      }
      glows.push([wx + ww / 2, wy + wh / 2, Math.max(ww, wh)]);
    } else {
      const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
      g.addColorStop(0, '#2b3657');
      g.addColorStop(1, '#1a2140');
      x.fillStyle = g;
      x.fillRect(wx, wy, ww, wh);
      x.fillStyle = 'rgba(160,175,220,0.12)';
      x.beginPath();
      x.moveTo(wx + ww * 0.2, wy);
      x.lineTo(wx + ww * 0.45, wy);
      x.lineTo(wx + ww * 0.15, wy + wh);
      x.lineTo(wx - ww * 0.1, wy + wh);
      x.closePath();
      x.fill();
    }
    // 引きちがい窓のさん
    x.fillStyle = '#2a2f40';
    x.fillRect(wx + ww / 2 - 1.8 * k, wy, 3.6 * k, wh);
    // 窓の下の雪
    x.fillStyle = 'rgba(222,230,246,0.9)';
    x.fillRect(wx - 6 * k, wy + wh + 3 * k, ww + 12 * k, 4 * k);
  }

  function snowLip(x, x0, x1, y, th, k, R) {
    // 屋根やへいのふちに積もった、まるい雪のへり
    x.beginPath();
    x.moveTo(x0, y);
    let px = x0;
    while (px < x1) {
      const step = (14 + R() * 26) * k;
      const nx = Math.min(x1, px + step);
      x.quadraticCurveTo((px + nx) / 2, y + th * (0.7 + R() * 0.8), nx, y + th * (0.15 + R() * 0.3));
      px = nx;
    }
    x.lineTo(x1, y - th * 0.6);
    x.lineTo(x0, y - th * 0.6);
    x.closePath();
    x.fill();
  }

  function house(x, cx, baseY, hw, k, R, glows, opts) {
    const wallH = opts.wallH * k;
    const x0 = cx - hw, x1 = cx + hw, y0 = baseY - wallH;
    // かべ
    const wg = x.createLinearGradient(0, y0, 0, baseY);
    wg.addColorStop(0, opts.wall[0]);
    wg.addColorStop(1, opts.wall[1]);
    x.fillStyle = wg;
    x.fillRect(x0, y0, hw * 2, wallH);
    x.fillStyle = 'rgba(0,0,0,0.07)';
    for (let y = y0 + 7 * k; y < baseY; y += 9 * k) x.fillRect(x0, y, hw * 2, 1.1 * k);
    // かべの角のかげ
    const sg = x.createLinearGradient(x0, 0, x0 + hw * 0.4, 0);
    sg.addColorStop(0, 'rgba(10,14,30,0.25)');
    sg.addColorStop(1, 'rgba(10,14,30,0)');
    x.fillStyle = sg;
    x.fillRect(x0, y0, hw * 0.4, wallH);

    const midY = baseY - wallH * 0.47;
    // 窓
    const n2 = opts.n2;
    for (let i = 0; i < n2; i++) {
      const ww = hw * (n2 === 2 ? 0.52 : 0.38), wh = wallH * 0.2;
      const wx = x0 + (hw * 2) * (i + 0.5) / n2 - ww / 2;
      const wy = y0 + wallH * 0.12;
      litWindow(x, wx, wy, ww, wh, k, R, R() < 0.6, opts.curtains[i % opts.curtains.length], glows);
    }
    // 1階の大きな窓
    {
      const ww = hw * 0.85, wh = wallH * 0.27;
      const wx = x0 + hw * 0.18, wy = baseY - wallH * 0.36;
      litWindow(x, wx, wy, ww, wh, k, R, R() < 0.75, opts.curtains[0], glows);
    }
    // 玄関
    {
      const dw = hw * 0.36, dh = wallH * 0.36;
      const dx = x1 - hw * 0.15 - dw, dy = baseY - dh;
      x.fillStyle = '#3a3346';
      x.fillRect(dx, dy, dw, dh);
      x.fillStyle = 'rgba(255,210,150,0.25)';
      x.fillRect(dx + dw * 0.15, dy + dh * 0.1, dw * 0.25, dh * 0.6);
      // ひさし
      x.fillStyle = '#2b2f3f';
      x.fillRect(dx - 8 * k, dy - 14 * k, dw + 16 * k, 6 * k);
      x.fillStyle = 'rgba(226,233,248,0.95)';
      snowLip(x, dx - 10 * k, dx + dw + 10 * k, dy - 14 * k, 6 * k, k, R);
      // 玄関灯
      x.fillStyle = '#fff1cf';
      x.beginPath();
      x.arc(dx - 10 * k, dy + 10 * k, 4.5 * k, 0, TAU);
      x.fill();
      glows.push([dx - 10 * k, dy + 10 * k, 40 * k, 0.4]);
    }
    // 1階のひさし（下屋）
    x.fillStyle = '#2a2e3e';
    x.fillRect(x0 - 10 * k, midY - 6 * k, hw * 2 + 20 * k, 8 * k);
    x.fillStyle = '#dfe6f4';
    snowLip(x, x0 - 12 * k, x1 + 12 * k, midY - 6 * k, 9 * k, k, R);

    // 屋根
    const ov = 22 * k, rh = opts.roofH * k;
    const roof = opts.gable
      ? [[x0 - ov, y0 + 6 * k], [cx, y0 - rh * 1.25], [x1 + ov, y0 + 6 * k]]
      : [[x0 - ov, y0 + 6 * k], [x0 + hw * 0.35, y0 - rh], [x1 - hw * 0.35, y0 - rh], [x1 + ov, y0 + 6 * k]];
    x.fillStyle = '#272b3b';
    x.beginPath();
    roof.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
    x.closePath();
    x.fill();
    // 屋根の雪（あつく、まるく）
    const top = Math.min(...roof.map(p => p[1])) - 12 * k;
    const sg2 = x.createLinearGradient(0, top, 0, y0 + 8 * k);
    sg2.addColorStop(0, '#eef2fa');
    sg2.addColorStop(0.7, '#cdd6ea');
    sg2.addColorStop(1, '#a9b5d2');
    x.fillStyle = sg2;
    x.beginPath();
    if (opts.gable) {
      x.moveTo(x0 - ov - 4 * k, y0 + 2 * k);
      x.quadraticCurveTo(cx - hw * 0.5, y0 - rh * 0.7 - 16 * k, cx, y0 - rh * 1.25 - 13 * k);
      x.quadraticCurveTo(cx + hw * 0.5, y0 - rh * 0.7 - 16 * k, x1 + ov + 4 * k, y0 + 2 * k);
    } else {
      x.moveTo(x0 - ov - 4 * k, y0 + 2 * k);
      x.quadraticCurveTo(x0, y0 - rh * 0.6, x0 + hw * 0.35, y0 - rh - 13 * k);
      x.lineTo(x1 - hw * 0.35, y0 - rh - 13 * k);
      x.quadraticCurveTo(x1, y0 - rh * 0.6, x1 + ov + 4 * k, y0 + 2 * k);
    }
    x.closePath();
    x.fill();
    // 片側の屋根面はすこしかげ
    x.fillStyle = 'rgba(40,50,90,0.14)';
    x.beginPath();
    x.moveTo(cx, top);
    x.lineTo(x1 + ov + 4 * k, y0 + 2 * k);
    x.lineTo(cx, y0 + 2 * k);
    x.closePath();
    x.fill();
    // のきの雪のへりとつらら
    x.fillStyle = '#dde5f3';
    snowLip(x, x0 - ov - 6 * k, x1 + ov + 6 * k, y0 + 4 * k, 9 * k, k, R);
    x.fillStyle = 'rgba(140,152,190,0.55)';
    x.fillRect(x0 - ov, y0 + 9 * k, hw * 2 + ov * 2, 2 * k);
    x.fillStyle = 'rgba(215,228,250,0.75)';
    for (let i = 0; i < 9; i++) {
      if (R() < 0.45) continue;
      const ix = x0 - ov + R() * (hw * 2 + ov * 2), il = (6 + R() * 16) * k;
      x.beginPath();
      x.moveTo(ix - 2 * k, y0 + 10 * k);
      x.lineTo(ix + 2 * k, y0 + 10 * k);
      x.lineTo(ix, y0 + 10 * k + il);
      x.closePath();
      x.fill();
    }
    // 屋根の上の雪の光
    x.strokeStyle = 'rgba(255,255,255,0.35)';
    x.lineWidth = 2 * k;
    x.beginPath();
    if (opts.gable) {
      x.moveTo(x0 - ov, y0 - 2 * k);
      x.quadraticCurveTo(cx - hw * 0.5, y0 - rh * 0.7 - 18 * k, cx, y0 - rh * 1.25 - 14 * k);
    } else {
      x.moveTo(x0 + hw * 0.35, y0 - rh - 14 * k);
      x.lineTo(x1 - hw * 0.35, y0 - rh - 14 * k);
    }
    x.stroke();
    // エアコンの室外機
    if (opts.ac) {
      const ax = x0 + hw * 0.05, ay = baseY - 30 * k;
      x.fillStyle = '#7d8295';
      x.fillRect(ax, ay, 40 * k, 28 * k);
      x.fillStyle = '#5b6074';
      x.beginPath();
      x.arc(ax + 15 * k, ay + 14 * k, 9 * k, 0, TAU);
      x.fill();
      x.fillStyle = '#e3e9f6';
      x.fillRect(ax - 1 * k, ay - 4 * k, 42 * k, 5 * k);
    }
  }

  function midHouses(x, w, h, k, R, glows) {
    const baseY = 708 * k;
    const palette = [
      { wall: ['#8a8798', '#6c6a7c'] },
      { wall: ['#7a8299', '#5e6680'] },
      { wall: ['#958b8f', '#736b73'] },
      { wall: ['#828aa0', '#646b84'] },
    ];
    const curtains = [
      ['rgba(170,90,50,0.55)'],
      ['rgba(255,240,215,0.35)', 'rgba(120,140,90,0.45)'],
      ['rgba(190,110,120,0.5)'],
      ['rgba(150,100,60,0.5)', 'rgba(255,240,215,0.3)'],
    ];
    let px = -R() * 120 * k;
    let i = 0;
    while (px < w + 40 * k) {
      const hw = (150 + R() * 55) * k;
      const cx = px + hw;
      const pal = palette[i % palette.length];
      house(x, cx, baseY, hw, k, R, glows, {
        wallH: 250 + R() * 40,
        roofH: 62 + R() * 26,
        gable: R() < 0.4,
        n2: R() < 0.5 ? 2 : 3,
        wall: pal.wall,
        curtains: curtains[i % curtains.length],
        ac: R() < 0.5,
      });
      px = cx + hw + (50 + R() * 110) * k;
      i++;
    }
    // いけがきとへいの雪
    const hy = 690 * k;
    x.fillStyle = '#26303f';
    x.beginPath();
    x.moveTo(0, baseY + 6 * k);
    for (let xx = 0; xx <= w + 20 * k; xx += 18 * k) x.lineTo(xx, hy + Math.sin(xx * 0.05 / k) * 4 * k + R() * 4 * k);
    x.lineTo(w, baseY + 6 * k);
    x.closePath();
    x.fill();
    x.fillStyle = '#d6deee';
    snowLip(x, -10 * k, w + 10 * k, hy - 3 * k, 8 * k, k, R);
  }

  function road(x, w, k, R, lampX) {
    const y0 = 706 * k, y1 = 800 * k;
    const g = x.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#7f88aa');
    g.addColorStop(1, '#939dbd');
    x.fillStyle = g;
    x.fillRect(0, y0, w, y1 - y0);
    // わだち
    for (const ty of [732, 748, 766, 784]) {
      x.fillStyle = 'rgba(55,62,95,0.22)';
      x.beginPath();
      x.moveTo(0, ty * k);
      for (let xx = 0; xx <= w + 30 * k; xx += 30 * k) x.lineTo(xx, ty * k + Math.sin(xx * 0.01 / k + ty) * 2 * k);
      for (let xx = w + 30 * k; xx >= 0; xx -= 30 * k) x.lineTo(xx, ty * k + 5 * k + Math.sin(xx * 0.01 / k + ty) * 2 * k);
      x.closePath();
      x.fill();
    }
    // 街灯のあかりだまり
    x.save();
    x.globalCompositeOperation = 'lighter';
    softEllipse(x, lampX - 52 * k, 760 * k, 250 * k, 42 * k, 'rgba(255,205,140,0.42)', 'rgba(255,205,140,0)');
    x.restore();
  }

  function lampPost(x, lx, k) {
    const top = 318 * k;
    x.strokeStyle = '#1c2132';
    x.lineCap = 'round';
    x.lineWidth = 7 * k;
    x.beginPath();
    x.moveTo(lx, 800 * k);
    x.lineTo(lx, top + 30 * k);
    x.quadraticCurveTo(lx, top, lx - 30 * k, top);
    x.lineTo(lx - 46 * k, top);
    x.stroke();
    x.fillStyle = '#272c3e';
    x.beginPath();
    x.ellipse(lx - 52 * k, top + 4 * k, 20 * k, 7 * k, 0, 0, TAU);
    x.fill();
    x.fillStyle = 'rgba(228,235,250,0.9)';
    x.beginPath();
    x.ellipse(lx - 52 * k, top - 2 * k, 17 * k, 4.5 * k, 0, Math.PI, TAU);
    x.fill();
    x.fillStyle = '#fff8e6';
    x.beginPath();
    x.ellipse(lx - 52 * k, top + 10 * k, 13 * k, 4 * k, 0, 0, TAU);
    x.fill();
  }

  function lampGlow(x, lx, k) {
    const hx = lx - 52 * k, hy = 330 * k;
    x.save();
    x.globalCompositeOperation = 'lighter';
    // 光のすじ（雪をてらす円すい）
    const cg = x.createLinearGradient(0, hy, 0, 790 * k);
    cg.addColorStop(0, 'rgba(255,225,170,0.16)');
    cg.addColorStop(1, 'rgba(255,225,170,0.02)');
    x.fillStyle = cg;
    x.beginPath();
    x.moveTo(hx - 12 * k, hy);
    x.lineTo(hx + 12 * k, hy);
    x.lineTo(hx + 210 * k, 790 * k);
    x.lineTo(hx - 210 * k, 790 * k);
    x.closePath();
    x.fill();
    const g = x.createRadialGradient(hx, hy, 0, hx, hy, 300 * k);
    g.addColorStop(0, 'rgba(255,240,205,0.85)');
    g.addColorStop(0.06, 'rgba(255,225,170,0.45)');
    g.addColorStop(0.3, 'rgba(255,200,140,0.12)');
    g.addColorStop(1, 'rgba(255,200,140,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(hx, hy, 300 * k, 0, TAU);
    x.fill();
    x.restore();
  }

  function blockWall(x, w, k, R) {
    const y0 = 800 * k, y1 = 868 * k;
    const g = x.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#5c6177');
    g.addColorStop(1, '#4a4e63');
    x.fillStyle = g;
    x.fillRect(0, y0, w, y1 - y0);
    x.fillStyle = 'rgba(20,22,35,0.28)';
    const bh = 21 * k, bw = 44 * k;
    for (let row = 0; row * bh < y1 - y0; row++) {
      const yy = y0 + row * bh;
      x.fillRect(0, yy, w, 1.3 * k);
      const off = (row % 2) * bw / 2;
      for (let xx = -off; xx < w; xx += bw) x.fillRect(xx, yy, 1.3 * k, bh);
    }
    // へいの上の雪
    const sg = x.createLinearGradient(0, y0 - 26 * k, 0, y0 + 8 * k);
    sg.addColorStop(0, '#e8edf8');
    sg.addColorStop(1, '#a9b4d0');
    x.fillStyle = sg;
    x.beginPath();
    x.moveTo(-10 * k, y0 + 6 * k);
    let px = -10 * k;
    while (px < w + 10 * k) {
      const nx = px + (30 + R() * 50) * k;
      x.quadraticCurveTo((px + nx) / 2, y0 - (22 + R() * 14) * k, nx, y0 - (8 + R() * 6) * k);
      px = nx;
    }
    x.lineTo(w + 10 * k, y0 + 6 * k);
    x.closePath();
    x.fill();
    x.fillStyle = '#dbe2f1';
    snowLip(x, -10 * k, w + 10 * k, y0 + 2 * k, 7 * k, k, R);
  }

  function yard(x, w, h, k, R) {
    const y0 = 866 * k;
    const g = x.createLinearGradient(0, y0, 0, h);
    g.addColorStop(0, '#9aa5c4');
    g.addColorStop(1, '#c2cbe1');
    x.fillStyle = g;
    x.fillRect(0, y0, w, h - y0);
    // ゆるやかな雪のでこぼこ
    for (let i = 0; i < 22; i++) {
      softEllipse(x, R() * w, y0 + R() * (h - y0), (60 + R() * 160) * k, (10 + R() * 22) * k,
        R() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(60,70,120,0.08)', 'rgba(0,0,0,0)');
    }
    // へいのかげ
    const sg = x.createLinearGradient(0, y0, 0, y0 + 28 * k);
    sg.addColorStop(0, 'rgba(40,46,80,0.32)');
    sg.addColorStop(1, 'rgba(40,46,80,0)');
    x.fillStyle = sg;
    x.fillRect(0, y0, w, 28 * k);
  }

  function footprints(x, sx, k) {
    x.fillStyle = 'rgba(70,82,128,0.24)';
    let fx = sx - 70 * k, fy = 965 * k;
    for (let i = 0; i < 9; i++) {
      x.beginPath();
      x.ellipse(fx + (i % 2 ? 9 : -9) * k, fy, 7 * k, 3.6 * k, -0.15, 0, TAU);
      x.fill();
      fx -= 34 * k;
      fy += 5 * k;
    }
  }

  function snowman(x, sx, by, k) {
    const r1 = 54 * k, r2 = 36 * k;
    const c1 = by - r1 * 0.95, c2 = c1 - r1 - r2 * 0.8;
    softEllipse(x, sx + 8 * k, by, r1 * 1.25, 12 * k, 'rgba(50,60,105,0.38)', 'rgba(50,60,105,0)');
    for (const [cy, r] of [[c1, r1], [c2, r2]]) {
      const g = x.createRadialGradient(sx - r * 0.3, cy - r * 0.35, r * 0.1, sx, cy, r);
      g.addColorStop(0, '#f4f1ee');
      g.addColorStop(0.55, '#c9cfe2');
      g.addColorStop(1, '#8d98ba');
      x.fillStyle = g;
      x.beginPath();
      x.arc(sx, cy, r, 0, TAU);
      x.fill();
    }
    // うでの枝
    x.strokeStyle = '#3a2c26';
    x.lineCap = 'round';
    x.lineWidth = 3.2 * k;
    x.beginPath();
    x.moveTo(sx - r1 * 0.75, c1 - r1 * 0.4);
    x.lineTo(sx - r1 * 1.55, c1 - r1 * 0.95);
    x.moveTo(sx - r1 * 1.3, c1 - r1 * 0.8);
    x.lineTo(sx - r1 * 1.4, c1 - r1 * 1.2);
    x.moveTo(sx + r1 * 0.75, c1 - r1 * 0.4);
    x.lineTo(sx + r1 * 1.5, c1 - r1 * 0.8);
    x.moveTo(sx + r1 * 1.25, c1 - r1 * 0.68);
    x.lineTo(sx + r1 * 1.42, c1 - r1 * 1.05);
    x.stroke();
    // 目・ボタン
    x.fillStyle = '#1c1a22';
    for (const [dx, dy, rr] of [[-0.35, -0.2, 0.09], [0.3, -0.22, 0.09], [0, 0.2, 0.08], [0, 0.55, 0.08]]) {
      const isFace = dy < 0;
      const cy = isFace ? c2 + dy * r2 : c1 - r1 * 0.55 + dy * r1;
      const rad = (isFace ? r2 : r1) * rr * (isFace ? 1 : 0.8);
      x.beginPath();
      x.arc(sx + dx * (isFace ? r2 : r1), cy, rad, 0, TAU);
      x.fill();
    }
    // にんじんの鼻
    x.fillStyle = '#e07a2e';
    x.beginPath();
    x.moveTo(sx - 2 * k, c2 + 1 * k);
    x.lineTo(sx + 26 * k, c2 + 6 * k);
    x.lineTo(sx - 1 * k, c2 + 8 * k);
    x.closePath();
    x.fill();
    // バケツの帽子
    x.fillStyle = '#b83a3e';
    x.beginPath();
    x.moveTo(sx - r2 * 0.7, c2 - r2 * 0.65);
    x.lineTo(sx - r2 * 0.5, c2 - r2 * 1.55);
    x.lineTo(sx + r2 * 0.55, c2 - r2 * 1.5);
    x.lineTo(sx + r2 * 0.75, c2 - r2 * 0.6);
    x.closePath();
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.fillRect(sx - r2 * 0.45, c2 - r2 * 1.45, r2 * 0.18, r2 * 0.75);
    x.fillStyle = '#e6ecf7';
    x.beginPath();
    x.ellipse(sx + 2 * k, c2 - r2 * 1.55, r2 * 0.55, r2 * 0.14, 0.04, 0, TAU);
    x.fill();
  }

  function tree(x, tx, by, k, R) {
    const segs = [], tips = [];
    function br(px, py, ang, len, wid, depth) {
      const ex = px + Math.cos(ang) * len, ey = py + Math.sin(ang) * len;
      const bend = (R() - 0.5) * 0.6;
      const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
      const mx = (px + ex) / 2 + nx * len * bend * 0.3, my = (py + ey) / 2 + ny * len * bend * 0.3;
      segs.push([px, py, mx, my, ex, ey, wid, ang]);
      if (depth <= 0) { tips.push([ex, ey]); return; }
      const n = depth >= 5 ? 2 : (R() < 0.5 ? 2 : 3);
      for (let i = 0; i < n; i++) {
        let a = ang + (i - (n - 1) / 2) * (0.55 + R() * 0.35) + (R() - 0.5) * 0.4;
        a = Math.max(-Math.PI + 0.3, Math.min(-0.3, a));
        br(ex, ey, a, len * (0.66 + R() * 0.16), wid * (0.6 + R() * 0.1), depth - 1);
      }
    }
    br(tx, by, -Math.PI / 2 + 0.06, 250 * k, 30 * k, 6);
    x.lineCap = 'round';
    x.strokeStyle = '#25212c';
    for (const s of segs) {
      x.lineWidth = s[6];
      x.beginPath();
      x.moveTo(s[0], s[1]);
      x.quadraticCurveTo(s[2], s[3], s[4], s[5]);
      x.stroke();
    }
    // 枝の上の雪
    x.strokeStyle = '#d8dfee';
    for (const s of segs) {
      const hor = Math.abs(Math.cos(s[7]));
      if (s[6] < 1.6 * k) continue;
      x.globalAlpha = 0.3 + 0.65 * hor;
      x.lineWidth = s[6] * 0.5;
      const o = s[6] * 0.42;
      x.beginPath();
      x.moveTo(s[0], s[1] - o);
      x.quadraticCurveTo(s[2], s[3] - o, s[4], s[5] - o);
      x.stroke();
    }
    x.globalAlpha = 1;
    // 柿の実
    const fruits = tips.filter((t, i) => t[1] > by - 620 * k && i % 7 === 3).slice(0, 12);
    for (const t of fruits) {
      const fx = t[0], fy = t[1] + 10 * k, fr = (10 + R() * 4) * k;
      x.strokeStyle = '#25212c';
      x.lineWidth = 1.5 * k;
      x.beginPath();
      x.moveTo(t[0], t[1]);
      x.lineTo(fx, fy - fr);
      x.stroke();
      const g = x.createRadialGradient(fx - fr * 0.35, fy - fr * 0.35, fr * 0.1, fx, fy, fr);
      g.addColorStop(0, '#f6a35a');
      g.addColorStop(0.6, '#d8692a');
      g.addColorStop(1, '#93401c');
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(fx, fy, fr, fr * 0.88, 0, 0, TAU);
      x.fill();
      x.fillStyle = '#3c3a24';
      x.beginPath();
      x.ellipse(fx, fy - fr * 0.82, fr * 0.45, fr * 0.16, 0, 0, TAU);
      x.fill();
      if (R() < 0.6) {
        x.fillStyle = 'rgba(232,238,250,0.95)';
        x.beginPath();
        x.ellipse(fx, fy - fr * 0.88, fr * 0.5, fr * 0.22, 0, Math.PI, TAU);
        x.fill();
      }
    }
    // 根もとの雪
    softEllipse(x, tx, by - 8 * k, 70 * k, 14 * k, 'rgba(230,236,248,0.9)', 'rgba(230,236,248,0)');
  }

  function ledgeSnow(x, w, h, k, R) {
    const y = 968 * k;
    const g = x.createLinearGradient(0, y - 12 * k, 0, h);
    g.addColorStop(0, '#f6ece0');
    g.addColorStop(0.35, '#dfe2ee');
    g.addColorStop(1, '#a6b2cf');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, h);
    x.lineTo(0, y);
    let px = 0;
    while (px < w) {
      const nx = Math.min(w, px + (40 + R() * 90) * k);
      x.quadraticCurveTo((px + nx) / 2, y - (8 + R() * 12) * k, nx, y + (R() - 0.5) * 6 * k);
      px = nx;
    }
    x.lineTo(w, h);
    x.closePath();
    x.fill();
    // きらきら
    for (let i = 0; i < 120; i++) {
      x.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.6})`;
      x.fillRect(R() * w, y + R() * (h - y), 1.4 * k, 1.4 * k);
    }
  }

  function paintOutside(w, h, portrait) {
    const c = mk(w, h);
    const x = c.getContext('2d');
    const k = h / 1000;
    const R = rng(20261209);
    const glows = [];
    sky(x, w, h, k, R);
    farTown(x, w, h, k, R);
    const poleX = w * (portrait ? 0.34 : 0.37);
    wires(x, w, k, poleX, 140 * k);
    midHouses(x, w, h, k, R, glows);
    pole(x, poleX, 712 * k, 140 * k, k);
    // 雪のかすみ（遠くほどぼんやり）
    x.fillStyle = 'rgba(100,110,150,0.16)';
    x.fillRect(0, 0, w, 712 * k);
    const lampX = w * (portrait ? 0.72 : 0.66);
    road(x, w, k, R, lampX);
    lampPost(x, lampX, k);
    blockWall(x, w, k, R);
    yard(x, w, h, k, R);
    const smX = w * (portrait ? 0.76 : 0.79);
    footprints(x, smX, k);
    snowman(x, smX, 958 * k, k);
    tree(x, w * (portrait ? 0.15 : 0.12), 990 * k, k, R);
    // 窓あかり
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (const gl of glows) {
      const r = gl[2] * 1.3;
      const a = gl[3] || 0.22;
      const g = x.createRadialGradient(gl[0], gl[1], 0, gl[0], gl[1], r);
      g.addColorStop(0, `rgba(255,190,110,${a})`);
      g.addColorStop(1, 'rgba(255,190,110,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(gl[0], gl[1], r, 0, TAU);
      x.fill();
    }
    // この部屋の窓からこぼれる光が雪をてらす
    softEllipse(x, w * 0.5, 1015 * k, w * 0.48, 190 * k, 'rgba(255,186,120,0.24)', 'rgba(255,186,120,0)');
    x.restore();
    lampGlow(x, lampX, k);
    ledgeSnow(x, w, h, k, R);
    grain(x, w, h, 0.035, 77);
    return { canvas: c, lamp: [(lampX - 52 * k) / w, 0.33] };
  }

  /* ───────────────────────── ぼかし ───────────────────────── */

  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(w * h * 3);
    const out = src;
    const div = 2 * r + 1;
    // 横
    for (let y = 0; y < h; y++) {
      let sr = 0, sg = 0, sb = 0;
      for (let i = -r; i <= r; i++) {
        const xx = Math.min(w - 1, Math.max(0, i));
        const p = (y * w + xx) * 4;
        sr += out[p]; sg += out[p + 1]; sb += out[p + 2];
      }
      for (let xx = 0; xx < w; xx++) {
        const q = (y * w + xx) * 3;
        tmp[q] = sr / div; tmp[q + 1] = sg / div; tmp[q + 2] = sb / div;
        const a = (y * w + Math.min(w - 1, xx + r + 1)) * 4;
        const b = (y * w + Math.max(0, xx - r)) * 4;
        sr += out[a] - out[b]; sg += out[a + 1] - out[b + 1]; sb += out[a + 2] - out[b + 2];
      }
    }
    // 縦
    for (let xx = 0; xx < w; xx++) {
      let sr = 0, sg = 0, sb = 0;
      for (let i = -r; i <= r; i++) {
        const yy = Math.min(h - 1, Math.max(0, i));
        const q = (yy * w + xx) * 3;
        sr += tmp[q]; sg += tmp[q + 1]; sb += tmp[q + 2];
      }
      for (let y = 0; y < h; y++) {
        const p = (y * w + xx) * 4;
        out[p] = sr / div; out[p + 1] = sg / div; out[p + 2] = sb / div; out[p + 3] = 255;
        const a = (Math.min(h - 1, y + r + 1) * w + xx) * 3;
        const b = (Math.max(0, y - r) * w + xx) * 3;
        sr += tmp[a] - tmp[b]; sg += tmp[a + 1] - tmp[b + 1]; sb += tmp[a + 2] - tmp[b + 2];
      }
    }
  }

  function blurred(src, scale, r, passes) {
    let cur = src;
    let cw = src.width, ch = src.height;
    const tw = Math.max(8, Math.round(src.width * scale)), th = Math.max(8, Math.round(src.height * scale));
    while (cw / 2 > tw) {
      const t = mk(cw / 2, ch / 2);
      const tx = t.getContext('2d');
      tx.imageSmoothingQuality = 'high';
      tx.drawImage(cur, 0, 0, t.width, t.height);
      cur = t; cw = t.width; ch = t.height;
    }
    const c = mk(tw, th);
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(cur, 0, 0, tw, th);
    const id = x.getImageData(0, 0, tw, th);
    for (let i = 0; i < passes; i++) boxBlur(id.data, tw, th, r);
    x.putImageData(id, 0, 0);
    return c;
  }

  /* ───────────────────────── へや ───────────────────────── */

  function paintRoom(x, L) {
    const { W, H, m, frame, glass, sill, ft } = L;
    let g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#e7dbc6');
    g.addColorStop(1, '#cdbca1');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    // かべ紙のしま
    x.fillStyle = 'rgba(255,255,255,0.045)';
    const sw = Math.max(10, m * 0.022);
    for (let xx = 0; xx < W; xx += sw * 2) x.fillRect(xx, 0, sw, H);
    // へやの電気（左上）
    g = x.createRadialGradient(W * 0.02, -H * 0.05, 0, W * 0.02, -H * 0.05, Math.hypot(W, H));
    g.addColorStop(0, 'rgba(255,238,210,0.5)');
    g.addColorStop(0.45, 'rgba(255,228,195,0.12)');
    g.addColorStop(1, 'rgba(70,50,30,0.28)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    grain(x, W, H, 0.03, 5);

    // 窓わくのかげ
    x.save();
    x.shadowColor = 'rgba(70,48,26,0.35)';
    x.shadowBlur = m * 0.05;
    x.shadowOffsetY = m * 0.014;
    x.shadowOffsetX = m * 0.006;
    x.fillStyle = '#ede8de';
    x.fillRect(frame.x, frame.y, frame.w, frame.h);
    x.restore();
    // わく
    g = x.createLinearGradient(frame.x, frame.y, frame.x + frame.w * 0.6, frame.y + frame.h);
    g.addColorStop(0, '#faf7f1');
    g.addColorStop(1, '#e3dccf');
    x.fillStyle = g;
    x.fillRect(frame.x, frame.y, frame.w, frame.h);
    // わくのみぞ
    const gi = ft * 0.38;
    x.strokeStyle = 'rgba(150,128,100,0.22)';
    x.lineWidth = Math.max(1, ft * 0.06);
    x.strokeRect(frame.x + gi, frame.y + gi, frame.w - gi * 2, frame.h - gi * 2);
    x.strokeStyle = 'rgba(255,255,255,0.7)';
    x.strokeRect(frame.x + gi + 1.2, frame.y + gi + 1.2, frame.w - gi * 2, frame.h - gi * 2);
    // 外ふちのハイライトとかげ
    x.fillStyle = 'rgba(255,255,255,0.7)';
    x.fillRect(frame.x, frame.y, frame.w, 1.5);
    x.fillRect(frame.x, frame.y, 1.5, frame.h);
    x.fillStyle = 'rgba(110,90,70,0.25)';
    x.fillRect(frame.x + frame.w - 1.5, frame.y, 1.5, frame.h);

    // 内側の見こみ（ガラスまでの奥行き）
    const d = ft * 0.34;
    const gx0 = glass.x, gy0 = glass.y, gx1 = glass.x + glass.w, gy1 = glass.y + glass.h;
    const quad = (pts, fill) => {
      x.fillStyle = fill;
      x.beginPath();
      pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
      x.closePath();
      x.fill();
    };
    quad([[gx0 - d, gy0 - d], [gx1 + d, gy0 - d], [gx1, gy0], [gx0, gy0]], '#b7ad9e');
    quad([[gx0 - d, gy0 - d], [gx0, gy0], [gx0, gy1], [gx0 - d, gy1 + d]], '#ddd5c8');
    quad([[gx1 + d, gy0 - d], [gx1 + d, gy1 + d], [gx1, gy1], [gx1, gy0]], '#c9c0b2');
    quad([[gx0 - d, gy1 + d], [gx0, gy1], [gx1, gy1], [gx1 + d, gy1 + d]], '#f3eee5');
    x.fillStyle = '#151a2b';
    x.fillRect(gx0 - 1, gy0 - 1, glass.w + 2, glass.h + 2);

    // 窓台
    const sy = sill.y;
    x.save();
    x.shadowColor = 'rgba(60,40,20,0.4)';
    x.shadowBlur = m * 0.035;
    x.shadowOffsetY = m * 0.02;
    x.fillStyle = '#b08d62';
    x.fillRect(sill.x, sy, sill.w, sill.top + sill.front);
    x.restore();
    g = x.createLinearGradient(0, sy, 0, sy + sill.top);
    g.addColorStop(0, '#c5a379');
    g.addColorStop(1, '#e6c9a0');
    x.fillStyle = g;
    x.fillRect(sill.x, sy, sill.w, sill.top);
    // 木目
    const R = rng(31);
    x.strokeStyle = 'rgba(120,80,40,0.14)';
    x.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const yy = sy + R() * sill.top;
      x.beginPath();
      x.moveTo(sill.x, yy);
      for (let xx = sill.x; xx <= sill.x + sill.w; xx += 40) x.lineTo(xx, yy + Math.sin(xx * 0.01 + i) * 1.2);
      x.stroke();
    }
    // 窓わくとの境目のかげ
    g = x.createLinearGradient(0, sy, 0, sy + sill.top * 0.4);
    g.addColorStop(0, 'rgba(70,45,20,0.35)');
    g.addColorStop(1, 'rgba(70,45,20,0)');
    x.fillStyle = g;
    x.fillRect(sill.x, sy, sill.w, sill.top * 0.4);
    // 前のふち
    x.fillStyle = 'rgba(255,245,225,0.75)';
    x.fillRect(sill.x, sy + sill.top - 1.5, sill.w, 1.5);
    g = x.createLinearGradient(0, sy + sill.top, 0, sy + sill.top + sill.front);
    g.addColorStop(0, '#b8946a');
    g.addColorStop(1, '#94714c');
    x.fillStyle = g;
    x.fillRect(sill.x, sy + sill.top, sill.w, sill.front);
    x.strokeStyle = 'rgba(80,50,25,0.15)';
    for (let i = 0; i < 4; i++) {
      const yy = sy + sill.top + sill.front * (0.2 + i * 0.2);
      x.beginPath();
      x.moveTo(sill.x, yy);
      x.lineTo(sill.x + sill.w, yy + 0.5);
      x.stroke();
    }
  }

  function poinsettia(x, cx, by, s) {
    const R = rng(404);
    softEllipse(x, cx + s * 0.08, by + s * 0.02, s * 0.62, s * 0.12, 'rgba(70,40,15,0.35)', 'rgba(70,40,15,0)');
    // はち
    const top = by - s, bw = s * 0.32, tw = s * 0.45;
    let g = x.createLinearGradient(cx - tw, 0, cx + tw, 0);
    g.addColorStop(0, '#8a3c20');
    g.addColorStop(0.32, '#d77b4c');
    g.addColorStop(0.6, '#c0603a');
    g.addColorStop(1, '#7c341b');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(cx - tw * 0.92, top + s * 0.18);
    x.lineTo(cx - bw, by);
    x.quadraticCurveTo(cx, by + s * 0.05, cx + bw, by);
    x.lineTo(cx + tw * 0.92, top + s * 0.18);
    x.closePath();
    x.fill();
    x.fillStyle = g;
    x.fillRect(cx - tw, top, tw * 2, s * 0.2);
    x.fillStyle = 'rgba(255,220,190,0.25)';
    x.fillRect(cx - tw, top, tw * 2, s * 0.035);
    x.fillStyle = 'rgba(60,20,5,0.25)';
    x.fillRect(cx - tw, top + s * 0.18, tw * 2, s * 0.025);
    // 葉
    const c = [cx, top - s * 0.05];
    const leaf = (ang, len, wid, c0, c1) => {
      const tx = c[0] + Math.cos(ang) * len, ty = c[1] + Math.sin(ang) * len;
      const nx = -Math.sin(ang) * wid, ny = Math.cos(ang) * wid;
      const mx = c[0] + Math.cos(ang) * len * 0.5, my = c[1] + Math.sin(ang) * len * 0.5;
      const lg = x.createLinearGradient(c[0], c[1], tx, ty);
      lg.addColorStop(0, c0);
      lg.addColorStop(1, c1);
      x.fillStyle = lg;
      x.beginPath();
      x.moveTo(c[0], c[1]);
      x.quadraticCurveTo(mx + nx, my + ny, tx, ty);
      x.quadraticCurveTo(mx - nx, my - ny, c[0], c[1]);
      x.fill();
      x.strokeStyle = 'rgba(40,0,0,0.25)';
      x.lineWidth = Math.max(0.8, wid * 0.08);
      x.beginPath();
      x.moveTo(c[0], c[1]);
      x.lineTo(c[0] + Math.cos(ang) * len * 0.85, c[1] + Math.sin(ang) * len * 0.85);
      x.stroke();
    };
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.05 + 0.9 * i / 8) + (R() - 0.5) * 0.2;
      leaf(Math.PI + a * 1.0 - Math.PI * 0.02, s * (0.62 + R() * 0.15), s * 0.16, '#24482a', '#3f7043');
    }
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.02 - Math.PI * (i / 7) * 1.04 + (R() - 0.5) * 0.25;
      leaf(a, s * (0.58 + R() * 0.22), s * 0.15, '#8e0f22', '#d72a3d');
    }
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.1 - Math.PI * (i / 5) * 0.8 + (R() - 0.5) * 0.3;
      leaf(a, s * (0.34 + R() * 0.1), s * 0.1, '#a3132a', '#e5404f');
    }
    x.fillStyle = '#c9c348';
    for (let i = 0; i < 7; i++) {
      x.beginPath();
      x.arc(c[0] + (R() - 0.5) * s * 0.14, c[1] + (R() - 0.5) * s * 0.1, s * 0.022, 0, TAU);
      x.fill();
    }
  }

  function mug(x, cx, by, s) {
    const rx = s * 0.4, ry = rx * 0.28;
    const top = by - s;
    softEllipse(x, cx + s * 0.1, by + s * 0.01, rx * 1.35, ry * 1.1, 'rgba(70,40,15,0.35)', 'rgba(70,40,15,0)');
    // とって
    x.lineCap = 'round';
    x.lineWidth = s * 0.12;
    x.strokeStyle = '#d4a1a9';
    x.beginPath();
    x.arc(cx + rx * 0.98, top + s * 0.48, s * 0.22, -1.25, 1.25);
    x.stroke();
    x.lineWidth = s * 0.04;
    x.strokeStyle = 'rgba(255,255,255,0.45)';
    x.beginPath();
    x.arc(cx + rx * 0.98, top + s * 0.48, s * 0.24, -1.0, 0.2);
    x.stroke();
    // 本体
    const body = () => {
      x.beginPath();
      x.moveTo(cx - rx, top);
      x.lineTo(cx - rx, by - ry);
      x.ellipse(cx, by - ry, rx, ry, 0, Math.PI, 0, true);
      x.lineTo(cx + rx, top);
      x.closePath();
    };
    let g = x.createLinearGradient(cx - rx, 0, cx + rx, 0);
    g.addColorStop(0, '#d79ea8');
    g.addColorStop(0.28, '#fbe6e9');
    g.addColorStop(0.55, '#f2cfd5');
    g.addColorStop(1, '#b67c87');
    x.fillStyle = g;
    body();
    x.fill();
    // 水玉
    x.save();
    body();
    x.clip();
    for (let row = 0; row < 4; row++) {
      for (let i = -3; i <= 3; i++) {
        const a = (i + (row % 2) * 0.5) * 0.42;
        if (Math.abs(a) > 1.45) continue;
        const dx = Math.sin(a) * rx, sc = Math.cos(a);
        x.fillStyle = `rgba(255,255,255,${0.55 * sc + 0.2})`;
        x.beginPath();
        x.ellipse(cx + dx, top + s * (0.22 + row * 0.2), s * 0.045 * sc, s * 0.045, 0, 0, TAU);
        x.fill();
      }
    }
    x.restore();
    // 口
    x.fillStyle = '#fff2f3';
    x.beginPath();
    x.ellipse(cx, top, rx, ry, 0, 0, TAU);
    x.fill();
    g = x.createLinearGradient(0, top - ry, 0, top + ry);
    g.addColorStop(0, '#3f2318');
    g.addColorStop(1, '#6e4330');
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(cx, top + ry * 0.08, rx * 0.86, ry * 0.76, 0, 0, TAU);
    x.fill();
    // マシュマロ
    for (const [dx, dy, r] of [[-0.25, 0.05, 0.11], [0.18, -0.1, 0.1], [0.3, 0.25, 0.08]]) {
      x.fillStyle = '#fbf6ef';
      x.beginPath();
      x.ellipse(cx + dx * rx, top + dy * ry, r * s, r * s * 0.45, 0.2, 0, TAU);
      x.fill();
      x.fillStyle = 'rgba(200,170,150,0.5)';
      x.beginPath();
      x.ellipse(cx + dx * rx + r * s * 0.2, top + dy * ry + r * s * 0.15, r * s * 0.7, r * s * 0.22, 0.2, 0, Math.PI);
      x.fill();
    }
  }

  function paintCurtain(cw, ch, side, dpr) {
    const c = mk(cw * dpr, ch * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const R = rng(side < 0 ? 7 : 13);
    const folds = Math.max(3, Math.round(cw / 30));
    const ph = R() * 6;
    const base = [226, 168, 172];
    const g = x.createLinearGradient(0, 0, cw, 0);
    for (let i = 0; i <= 90; i++) {
      const f = i / 90;
      let s = Math.cos(f * folds * TAU + ph + Math.sin(f * 9 + ph) * 0.7);
      s = 0.5 + 0.5 * s;
      const l = 0.66 + 0.4 * Math.pow(s, 0.85);
      g.addColorStop(f, `rgb(${Math.min(255, base[0] * l) | 0},${Math.min(255, base[1] * l) | 0},${Math.min(255, base[2] * l) | 0})`);
    }
    // 内がわのふちは少しなみうつ
    const inner = side < 0 ? cw : 0;
    const outer = side < 0 ? 0 : cw;
    x.beginPath();
    x.moveTo(outer, 0);
    x.lineTo(inner, 0);
    for (let y = 0; y <= ch; y += 20) {
      const dx = Math.sin(y * 0.012 + ph) * 3 + (y / ch) * 6;
      x.lineTo(side < 0 ? inner - dx : inner + dx, y);
    }
    x.lineTo(outer, ch);
    x.closePath();
    x.fillStyle = g;
    x.fill();
    x.save();
    x.clip();
    // 上はポールのかげ、下はすこし暗く
    let v = x.createLinearGradient(0, 0, 0, ch);
    v.addColorStop(0, 'rgba(60,20,25,0.35)');
    v.addColorStop(0.05, 'rgba(60,20,25,0.0)');
    v.addColorStop(0.75, 'rgba(60,20,25,0.0)');
    v.addColorStop(1, 'rgba(60,20,25,0.22)');
    x.fillStyle = v;
    x.fillRect(0, 0, cw, ch);
    // へやの電気は左から
    v = x.createLinearGradient(0, 0, cw, 0);
    if (side < 0) {
      v.addColorStop(0, 'rgba(255,240,220,0.12)');
      v.addColorStop(1, 'rgba(70,80,140,0.12)');
    } else {
      v.addColorStop(0, 'rgba(70,80,140,0.16)');
      v.addColorStop(1, 'rgba(40,15,20,0.22)');
    }
    x.fillStyle = v;
    x.fillRect(0, 0, cw, ch);
    // 布目
    x.fillStyle = 'rgba(255,255,255,0.05)';
    for (let xx = 0; xx < cw; xx += 2.5) x.fillRect(xx, 0, 0.8, ch);
    x.fillStyle = 'rgba(0,0,0,0.035)';
    for (let yy = 0; yy < ch; yy += 3) x.fillRect(0, yy, cw, 0.8);
    // ひだの上のギャザー
    x.fillStyle = 'rgba(255,255,255,0.12)';
    x.fillRect(0, 4, cw, 3);
    x.restore();
    return c;
  }

  function paintRod(W, rodY, m, dpr) {
    const h = Math.max(10, m * 0.022);
    const c = mk(W * dpr, (h + 12) * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#a88360');
    g.addColorStop(0.35, '#e0c39f');
    g.addColorStop(1, '#6c4c33');
    x.fillStyle = g;
    x.fillRect(h * 0.6, 2, W - h * 1.2, h * 0.7);
    for (const ex of [h * 0.6, W - h * 0.6]) {
      const rg = x.createRadialGradient(ex - h * 0.15, h * 0.2, 1, ex, h * 0.4, h * 0.7);
      rg.addColorStop(0, '#f2dcc0');
      rg.addColorStop(1, '#6a4a30');
      x.fillStyle = rg;
      x.beginPath();
      x.arc(ex, h * 0.4, h * 0.62, 0, TAU);
      x.fill();
    }
    return { canvas: c, h: h + 12 };
  }

  return { mk, rng, paintOutside, blurred, paintRoom, poinsettia, mug, paintCurtain, paintRod, softEllipse };
})();
