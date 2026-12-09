/* 窓にかくれている「まえに だれかが指でかいた絵」。
   ふだんは見えないが、曇るとその線だけが透明なまま浮かび上がる（指のあぶらで曇りにくいため）。 */
'use strict';

const Picture = (() => {
  const TAU = Math.PI * 2;

  function circle(cx, cy, r, a0 = -Math.PI / 2, sweep = TAU * 1.03) {
    const n = Math.max(20, Math.round(r * 0.6));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + sweep * i / n;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }

  function arc(cx, cy, r, a0, a1) {
    return circle(cx, cy, r, a0, a1 - a0);
  }

  // keep を満たす円周上のひとつながりの点列
  function arcRun(cx, cy, rx, ry, rot, keep) {
    const N = 200;
    const pt = (i) => {
      const a = i / N * TAU;
      const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
    };
    const ks = [];
    for (let i = 0; i < N; i++) ks.push(keep(...pt(i)));
    let start = -1;
    for (let i = 0; i < N; i++) if (ks[i] && !ks[(i - 1 + N) % N]) { start = i; break; }
    if (start < 0) {
      if (ks[0]) { const all = []; for (let i = 0; i <= N; i++) all.push(pt(i % N)); return all; }
      return [];
    }
    const out = [];
    for (let j = 0; j < N; j++) {
      const i = (start + j) % N;
      if (!ks[i]) break;
      out.push(pt(i));
    }
    return out;
  }

  function crescent(cx, cy, r) {
    const c2x = cx + r * 0.55, c2y = cy - r * 0.2, r2 = r * 0.8;
    const outer = arcRun(cx, cy, r, r, 0, (x, y) => Math.hypot(x - c2x, y - c2y) > r2);
    let inner = arcRun(c2x, c2y, r2, r2, 0, (x, y) => Math.hypot(x - cx, y - cy) < r);
    const e = outer[outer.length - 1];
    if (Math.hypot(e[0] - inner[0][0], e[1] - inner[0][1]) > Math.hypot(e[0] - inner[inner.length - 1][0], e[1] - inner[inner.length - 1][1])) inner = inner.reverse();
    return outer.concat(inner, [outer[0], outer[1]]);
  }

  function star(cx, cy, R) {
    const pts = [];
    for (let i = 0; i <= 11; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? R * 0.5 : R;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }

  function heart(cx, cy, s) {
    const pts = [];
    const n = 60;
    for (let i = 0; i <= n + 2; i++) {
      const t = i / n * TAU;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push([cx + x * s / 16, cy + y * s / 16]);
    }
    return pts;
  }

  function build(gw, gh, lineW) {
    const strokes = [];
    const add = (p) => { if (p && p.length > 1) strokes.push(p); };
    const dot = (x, y) => add([[x - 0.7, y - 0.4], [x + 0.7, y + 0.4]]);
    const land = gw / gh >= 1.05;
    let u, P;
    if (land) {
      u = Math.min(gh, gw / 1.45);
      P = {
        snow: [0.5 * gw, 0.63 * gh, 0.17 * u, 0.115 * u],
        moon: [0.105 * gw, 0.22 * gh, 0.1 * u],
        heart: [0.875 * gw, 0.2 * gh, 0.095 * u],
        house: [0.165 * gw, 0.715 * gh, 0.26 * u],
        bunny: [0.835 * gw, 0.74 * gh, 0.12 * u],
        stars: [[0.255 * gw, 0.12 * gh, 0.075 * u], [0.7 * gw, 0.13 * gh, 0.07 * u]],
        flakes: [[0.34 * gw, 0.87 * gh, 0.045 * u], [0.66 * gw, 0.88 * gh, 0.042 * u], [0.955 * gw, 0.5 * gh, 0.038 * u], [0.045 * gw, 0.5 * gh, 0.038 * u], [0.635 * gw, 0.31 * gh, 0.036 * u]],
        demo: [0.36 * gw, 0.29 * gh],
      };
    } else {
      u = Math.min(gw, gh / 1.4);
      P = {
        snow: [0.5 * gw, 0.565 * gh, 0.2 * u, 0.135 * u],
        moon: [0.2 * gw, 0.1 * gh, 0.11 * u],
        heart: [0.8 * gw, 0.105 * gh, 0.1 * u],
        house: [0.26 * gw, 0.79 * gh, 0.26 * u],
        bunny: [0.75 * gw, 0.80 * gh, 0.12 * u],
        stars: [[0.5 * gw, 0.07 * gh, 0.07 * u], [0.88 * gw, 0.31 * gh, 0.065 * u]],
        flakes: [[0.09 * gw, 0.6 * gh, 0.045 * u], [0.91 * gw, 0.6 * gh, 0.045 * u], [0.1 * gw, 0.46 * gh, 0.04 * u], [0.5 * gw, 0.95 * gh, 0.035 * u]],
        demo: [0.29 * gw, 0.29 * gh],
      };
    }

    // ゆきだるま
    {
      const [bx, by, br, hr] = P.snow;
      const hy = by - br - hr * 0.8;
      add(circle(bx, by, br));
      add(circle(bx, hy, hr));
      dot(bx - hr * 0.4, hy - hr * 0.2);
      dot(bx + hr * 0.4, hy - hr * 0.2);
      add(arc(bx, hy + hr * 0.02, hr * 0.52, Math.PI * 0.2, Math.PI * 0.8));
      dot(bx, by - br * 0.35);
      dot(bx, by + br * 0.15);
      // バケツのぼうし
      add([[bx - hr * 0.72, hy - hr * 0.72], [bx - hr * 0.52, hy - hr * 1.55], [bx + hr * 0.52, hy - hr * 1.55], [bx + hr * 0.72, hy - hr * 0.72], [bx - hr * 0.72, hy - hr * 0.72]]);
      // 枝のうで
      for (const sd of [-1, 1]) {
        add([[bx + sd * br * 0.96, by - br * 0.3], [bx + sd * br * 1.8, by - br * 0.92]]);
        add([[bx + sd * br * 1.5, by - br * 0.7], [bx + sd * br * 1.56, by - br * 1.15]]);
        add([[bx + sd * br * 1.55, by - br * 0.74], [bx + sd * br * 1.98, by - br * 0.7]]);
      }
    }
    // 月
    {
      const [mx, my, mr] = P.moon;
      add(crescent(mx, my, mr));
    }
    // ハート
    {
      const [hx, hy, hs] = P.heart;
      add(heart(hx, hy, hs));
    }
    // 星
    for (const s of P.stars) add(star(s[0], s[1], s[2]));
    // 雪の結晶
    for (const f of P.flakes) {
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3 + Math.PI / 2;
        add([[f[0] - Math.cos(a) * f[2], f[1] - Math.sin(a) * f[2]], [f[0] + Math.cos(a) * f[2], f[1] + Math.sin(a) * f[2]]]);
      }
    }
    // おうち
    {
      const [cx, cy, s] = P.house;
      const x0 = cx - s / 2, x1 = cx + s / 2, y0 = cy - s * 0.38, y1 = cy + s * 0.5;
      add([[x0, y0 + s * 0.02], [x0, y1], [x1, y1], [x1, y0 + s * 0.02]]);
      add([[x0 - s * 0.14, y0], [cx, y0 - s * 0.5], [x1 + s * 0.14, y0], [x0 - s * 0.14, y0]]);
      add([[x0 + s * 0.16, y1], [x0 + s * 0.16, y1 - s * 0.46], [x0 + s * 0.42, y1 - s * 0.46], [x0 + s * 0.42, y1]]);
      add([[x0 + s * 0.58, y0 + s * 0.2], [x0 + s * 0.84, y0 + s * 0.2], [x0 + s * 0.84, y0 + s * 0.44], [x0 + s * 0.58, y0 + s * 0.44], [x0 + s * 0.58, y0 + s * 0.2]]);
      // えんとつとけむり
      const sl = (xx) => y0 - s * 0.5 + (xx - cx) / (s * 0.64) * s * 0.5;
      const c0 = cx + s * 0.2, c1 = cx + s * 0.38;
      add([[c0, sl(c0)], [c0, y0 - s * 0.55], [c1, y0 - s * 0.55], [c1, sl(c1)]]);
      const smoke = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        smoke.push([(c0 + c1) / 2 + t * s * 0.16 + Math.sin(t * TAU * 1.5) * s * 0.09, y0 - s * 0.68 - t * s * 0.3 - Math.cos(t * TAU * 1.5) * s * 0.05]);
      }
      add(smoke);
    }
    // うさぎ
    {
      const [cx, cy, r] = P.bunny;
      add(circle(cx, cy, r));
      for (const sd of [-1, 1]) {
        const ear = arcRun(cx + sd * r * 0.42, cy - r * 1.35, r * 0.27, r * 0.75, sd * 0.2, (x, y) => Math.hypot(x - cx, y - cy) > r * 1.0);
        add(ear);
        dot(cx + sd * r * 0.4, cy - r * 0.12);
        add([[cx + sd * r * 0.62, cy + r * 0.2], [cx + sd * r * 1.45, cy + r * 0.08]]);
        add([[cx + sd * r * 0.6, cy + r * 0.38], [cx + sd * r * 1.38, cy + r * 0.48]]);
      }
      dot(cx, cy + r * 0.22);
    }

    // 手がきらしいゆらぎ
    let seed = 1;
    const out = strokes.map((pts) => {
      seed++;
      const p1 = seed * 1.7, p2 = seed * 3.1;
      let l = 0;
      return pts.map((p, i) => {
        if (i) l += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
        const a = lineW * 0.09;
        return [p[0] + a * (Math.sin(l * 0.021 + p1) + 0.5 * Math.sin(l * 0.053 + p2)), p[1] + a * (Math.sin(l * 0.019 + p2) + 0.5 * Math.sin(l * 0.047 + p1))];
      });
    });
    return { strokes: out, demo: P.demo, u };
  }

  // 絵をテクスチャ用キャンバスにかく
  function render(strokes, gw, gh, cw, ch, lineW) {
    const c = Scene.mk(cw, ch);
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, cw, ch);
    const sx = cw / gw, sy = ch / gh;
    x.scale(sx, sy);
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.strokeStyle = '#fff';
    const pass = (w, a) => {
      x.globalAlpha = a;
      x.lineWidth = w;
      for (const s of strokes) {
        x.beginPath();
        x.moveTo(s[0][0], s[0][1]);
        for (let i = 1; i < s.length; i++) x.lineTo(s[i][0], s[i][1]);
        x.stroke();
      }
    };
    pass(lineW * 1.3, 0.35);
    pass(lineW, 1);
    return c;
  }

  // きらめき用に線の上の点をひろう
  function samplePoints(strokes, step) {
    const pts = [];
    for (const s of strokes) {
      let acc = step;
      for (let i = 1; i < s.length; i++) {
        const [x0, y0] = s[i - 1], [x1, y1] = s[i];
        const d = Math.hypot(x1 - x0, y1 - y0);
        acc += d;
        while (acc >= step) {
          acc -= step;
          const t = d > 0 ? 1 - acc / d : 0;
          pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
        }
      }
    }
    return pts;
  }

  return { build, render, samplePoints };
})();
