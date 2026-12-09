// 共通ユーティリティ（数学・ノイズ・色・パス・スプライト）
(function () {
  'use strict';
  const B = (window.B14 = window.B14 || {});

  B.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  B.lerp = (a, b, t) => a + (b - a) * t;
  B.smoothstep = (a, b, x) => {
    const t = B.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  B.easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  B.easeOut = (t) => 1 - (1 - t) * (1 - t);

  B.rng = function (seed) {
    let s = seed | 0;
    const f = function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.gauss = () => (f() + f() + f() - 1.5) / 1.5;
    return f;
  };

  function hash2(ix, iy, seed) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 982451653);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  B.vnoise = function (x, y, seed) {
    seed = seed || 0;
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  B.fbm = function (x, y, oct, seed) {
    oct = oct || 4; seed = seed || 0;
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * B.vnoise(x * f, y * f, seed + i * 17);
      n += a; a *= 0.5; f *= 2.03;
    }
    return s / n;
  };

  // 色
  B.hex = function (h) {
    h = h.replace('#', '');
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  };
  B.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  B.rgba = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')';
  B.shade = (c, k) => (k >= 0 ? B.mix(c, [255, 255, 255], k) : B.mix(c, [0, 0, 0], -k));

  B.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  // Catmull-Rom で点列をなめらかな多角形に
  B.spline = function (pts, closed, seg) {
    seg = seg || 8;
    const n = pts.length, out = [];
    const get = (i) => (closed ? pts[(i + n) % n] : pts[B.clamp(i, 0, n - 1)]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      for (let k = 0; k < seg; k++) {
        const t = k / seg, t2 = t * t, t3 = t2 * t;
        const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        out.push([x, y]);
      }
    }
    if (!closed) out.push(pts[n - 1].slice());
    return out;
  };
  B.poly = function (ctx, pts, closed) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (closed !== false) ctx.closePath();
  };
  B.inPoly = function (pts, x, y) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  B.bbox = function (pts) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of pts) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
    }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  // 輪郭上の点と外向き法線
  B.outline = function (pts, step) {
    const out = [];
    const n = pts.length;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const sgn = area > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const L = Math.hypot(dx, dy);
      if (L < 1e-6) continue;
      const nx = (dy / L) * sgn, ny = (-dx / L) * sgn;
      const cnt = Math.max(1, Math.round(L / step));
      for (let k = 0; k < cnt; k++) {
        const t = k / cnt;
        out.push({ x: a[0] + dx * t, y: a[1] + dy * t, nx, ny });
      }
    }
    return out;
  };

  // スプライト：ローカル単位で描き、scale倍の解像度で保持
  B.sprite = function (x0, y0, w, h, scale, draw) {
    const c = B.canvas(w * scale, h * scale);
    const g = c.getContext('2d');
    g.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
    draw(g);
    return { c, x0, y0, w, h };
  };
  B.drawSprite = function (ctx, s) {
    ctx.drawImage(s.c, s.x0, s.y0, s.w, s.h);
  };

  // 毛並み・羽毛の塗り
  // o: { color(x,y)->[r,g,b], count, len, width, angle(x,y)->rad, rng, fuzz, fuzzLen, edgeDark, alpha }
  B.fur = function (ctx, pts, o) {
    const rng = o.rng || B.rng(7);
    const bb = B.bbox(pts);
    ctx.save();
    ctx.beginPath();
    B.poly(ctx, pts);
    ctx.clip();
    // 下地
    const N = 26;
    const cw = bb.w / N, ch = bb.h / N;
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j <= N; j++) {
        const x = bb.x0 + i * cw, y = bb.y0 + j * ch;
        ctx.fillStyle = B.rgba(o.color(x, y));
        ctx.fillRect(x - cw * 0.6, y - ch * 0.6, cw * 1.2 + 0.5, ch * 1.2 + 0.5);
      }
    }
    // 毛のストローク
    ctx.lineCap = 'round';
    const count = o.count || 800;
    for (let i = 0; i < count; i++) {
      const x = bb.x0 + rng() * bb.w, y = bb.y0 + rng() * bb.h;
      if (!B.inPoly(pts, x, y)) continue;
      const a = o.angle(x, y) + (rng() - 0.5) * (o.jitter || 0.5);
      const L = (o.len || 3) * (0.6 + rng() * 0.8);
      const c = o.color(x, y);
      const k = (rng() - 0.5) * (o.vary || 0.35);
      ctx.strokeStyle = B.rgba(B.shade(c, k), o.alpha || 0.55);
      ctx.lineWidth = (o.width || 0.6) * (0.6 + rng() * 0.8);
      ctx.beginPath();
      ctx.moveTo(x, y);
      const bend = (rng() - 0.5) * 0.6;
      ctx.quadraticCurveTo(x + Math.cos(a + bend) * L * 0.5, y + Math.sin(a + bend) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L);
      ctx.stroke();
    }
    // 縁の陰影（内側）
    if (o.edgeDark) {
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        B.poly(ctx, pts);
        ctx.lineWidth = o.edgeDark * (1 + k * 1.2);
        ctx.strokeStyle = 'rgba(' + (o.edgeColor || '20,15,10') + ',' + (0.07).toFixed(3) + ')';
        ctx.stroke();
      }
    }
    ctx.restore();
    // ふわふわの縁
    if (o.fuzz) {
      const ol = B.outline(pts, o.fuzzStep || 0.8);
      ctx.lineCap = 'round';
      for (const p of ol) {
        if (o.fuzzSkip && o.fuzzSkip(p)) continue;
        const a0 = Math.atan2(p.ny, p.nx);
        const flow = o.angle(p.x, p.y);
        // 法線と毛の流れの中間方向
        let d = flow - a0;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        const a = a0 + B.clamp(d, -1.0, 1.0) * 0.6 + (rng() - 0.5) * 0.5;
        const L = o.fuzz * (0.4 + rng() * 0.9);
        const c = o.color(p.x - p.nx * 1.5, p.y - p.ny * 1.5);
        ctx.strokeStyle = B.rgba(B.shade(c, (rng() - 0.5) * 0.2), o.fuzzAlpha || 0.5);
        ctx.lineWidth = (o.width || 0.6) * (0.5 + rng() * 0.6);
        ctx.beginPath();
        const sx = p.x - p.nx * L * 0.35, sy = p.y - p.ny * L * 0.35;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * L, sy + Math.sin(a) * L);
        ctx.stroke();
      }
    }
  };

  // やわらかい楕円の影
  B.softShadow = function (ctx, x, y, rx, ry, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, B.rgba(color, alpha));
    g.addColorStop(0.55, B.rgba(color, alpha * 0.5));
    g.addColorStop(1, B.rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
})();
