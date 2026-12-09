// 動物の絵（部品ごとのスプライト。単位はcm、右向き、原点は足もとの地面）
(function () {
  'use strict';
  const B = window.B14;
  const ART = (B.ART = {});

  // 部品スプライト：pts（制御点）→ なめらかな輪郭 → 毛並み
  function part(res, ptsCtrl, o, extra, pad) {
    const poly = B.spline(ptsCtrl, true, o.seg || 8);
    const bb = B.bbox(poly);
    pad = pad === undefined ? (o.fuzz || 0.5) * 1.6 + 0.4 : pad;
    const spr = B.sprite(bb.x0 - pad, bb.y0 - pad, bb.w + pad * 2, bb.h + pad * 2, res, (g) => {
      if (o.pre) o.pre(g, poly);
      B.fur(g, poly, o);
      if (extra) extra(g, poly);
    });
    spr.poly = poly;
    return spr;
  }
  ART.part = part;

  // 背骨に沿った太い形（しっぽなど）
  function tube(spine, widthFn, seg) {
    const sp = B.spline(spine, false, seg || 6);
    const L = [], R = [];
    for (let i = 0; i < sp.length; i++) {
      const a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l;
      const w = widthFn(i / (sp.length - 1));
      L.push([sp[i][0] + nx * w, sp[i][1] + ny * w]);
      R.push([sp[i][0] - nx * w, sp[i][1] - ny * w]);
    }
    return { pts: L.concat(R.reverse()), spine: sp };
  }
  function spineAngle(spine) {
    // 一番近い背骨の向き
    return (x, y) => {
      let best = 1e9, a = 0;
      for (let i = 0; i < spine.length - 1; i++) {
        const p = spine[i], q = spine[i + 1];
        const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
        if (d < best) { best = d; a = Math.atan2(q[1] - p[1], q[0] - p[0]); }
      }
      return a;
    };
  }
  const light = (bb) => (x, y) => -((x - bb.cx) / bb.w) * 0.12 - ((y - bb.cy) / bb.h) * 0.22;

  function eye(g, x, y, r, col, ring) {
    if (ring) {
      g.fillStyle = B.rgba(ring);
      g.beginPath(); g.ellipse(x, y, r * 1.35, r * 1.25, 0, 0, Math.PI * 2); g.fill();
    }
    const gr = g.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    gr.addColorStop(0, B.rgba(col || [40, 30, 26]));
    gr.addColorStop(1, B.rgba([8, 6, 6]));
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.arc(x + r * 0.35, y + r * 0.35, r * 0.14, 0, Math.PI * 2); g.fill();
  }
  ART.eye = eye;

  // ================= スズメ =================
  ART.sparrow = function (res) {
    const r = B.rng(301);
    const BROWN = [132, 90, 58], BUFF = [206, 196, 180], CHEST = [184, 176, 164];
    const bodyPts = [[5.4, -8.6], [5.8, -6.6], [4.7, -4.3], [2.4, -2.9], [-0.8, -2.7], [-3.6, -3.6], [-5.5, -5.2], [-6.1, -6.7], [-4.8, -8.5], [-1.5, -9.7], [2.2, -10.1], [4.4, -9.7]];
    const bb = B.bbox(bodyPts), Lt = light(bb);
    const body = part(res, bodyPts, {
      rng: r, count: 1400, len: 0.9, width: 0.14, fuzz: 0.22, fuzzStep: 0.1, edgeDark: 0.25,
      angle: (x, y) => Math.PI + (y > -6 ? -0.35 : 0.15),
      color: (x, y) => {
        const back = B.smoothstep(-7.4, -8.6, y + x * 0.22);
        let c = B.mix(B.mix(BUFF, CHEST, B.smoothstep(-3, -7, y)), BROWN, back);
        return B.shade(c, Lt(x, y));
      },
    }, (g, poly) => {
      g.save(); g.beginPath(); B.poly(g, poly); g.clip();
      // 背中のすじ
      for (let i = 0; i < 26; i++) {
        const x = -4.5 + r() * 7, y = -9.6 + r() * 1.8;
        g.strokeStyle = 'rgba(40,26,18,0.7)';
        g.lineWidth = 0.28;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 0.9, y + 0.3); g.stroke();
      }
      g.restore();
    });
    const wingPts = [[3.2, -8.7], [1.0, -9.3], [-3.0, -8.7], [-6.4, -7.5], [-8.1, -6.6], [-6.5, -6.0], [-3.0, -5.6], [0.8, -5.9], [3.0, -6.9]];
    const wbb = B.bbox(wingPts), wL = light(wbb);
    const wing = part(res, wingPts, {
      rng: r, count: 500, len: 0.7, width: 0.12, fuzz: 0.2, edgeDark: 0.2,
      angle: () => Math.PI + 0.12,
      color: (x, y) => B.shade([128, 86, 54], wL(x, y)),
    }, (g, poly) => {
      g.save(); g.beginPath(); B.poly(g, poly); g.clip();
      // 雨覆（うろこもよう）
      for (let row = 0; row < 3; row++) {
        for (let k = 0; k < 6; k++) {
          const x = 2.2 - k * 1.05 - row * 0.5, y = -8.6 + row * 0.9;
          g.fillStyle = 'rgba(34,22,14,0.85)';
          g.beginPath(); g.ellipse(x, y, 0.5, 0.38, 0.2, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(214,170,120,0.85)';
          g.lineWidth = 0.16;
          g.beginPath(); g.ellipse(x - 0.1, y + 0.05, 0.58, 0.45, 0.2, 0.3, Math.PI * 1.2); g.stroke();
        }
      }
      // 白い帯
      g.strokeStyle = 'rgba(244,240,230,0.95)';
      g.lineWidth = 0.32;
      g.beginPath(); g.moveTo(2.6, -7.6); g.quadraticCurveTo(0, -7.4, -2.0, -7.9); g.stroke();
      // 風切羽
      for (let k = 0; k < 6; k++) {
        const y = -7.2 + k * 0.28;
        g.strokeStyle = k % 2 ? 'rgba(40,28,20,0.9)' : 'rgba(196,150,100,0.9)';
        g.lineWidth = 0.22;
        g.beginPath(); g.moveTo(-1.5 - k * 0.2, y); g.lineTo(-8.0, -6.6 + k * 0.05); g.stroke();
      }
      g.restore();
    });
    const tailPts = [[-5.4, -6.7], [-9.4, -5.8], [-10.9, -5.1], [-10.7, -4.4], [-9.2, -4.3], [-5.3, -5.3]];
    const tail = part(res, tailPts, {
      rng: r, count: 200, len: 0.8, width: 0.12, fuzz: 0.15,
      angle: () => Math.PI - 0.15,
      color: (x, y) => B.shade([88, 64, 46], (y + 5.2) * 0.12),
    }, (g, poly) => {
      g.strokeStyle = 'rgba(190,150,110,0.6)';
      g.lineWidth = 0.15;
      g.beginPath(); g.moveTo(-6, -6.2); g.lineTo(-10.5, -4.9); g.stroke();
    });
    // 頭
    const headPts = [[2.6, -9.0], [2.3, -11.0], [3.4, -12.9], [5.3, -13.6], [7.0, -12.9], [7.7, -11.2], [7.4, -9.6], [6.0, -8.4], [4.0, -8.3]];
    const hbb = B.bbox(headPts), hL = light(hbb);
    const head = part(res, headPts, {
      rng: r, count: 700, len: 0.55, width: 0.12, fuzz: 0.2, fuzzStep: 0.1,
      angle: (x, y) => Math.PI - 0.2,
      color: (x, y) => {
        const crown = B.smoothstep(-10.6, -11.4, y + (x - 5) * 0.12);
        let c = B.mix([232, 228, 220], [142, 78, 48], crown);
        if (x > 5.2 && y > -10.2) c = B.mix(c, [32, 26, 24], B.smoothstep(5.2, 6.0, x) * B.smoothstep(-10.2, -9.6, y));
        return B.shade(c, hL(x, y) * 0.8);
      },
    }, (g) => {
      // ほおの黒い点
      g.fillStyle = 'rgba(24,20,18,0.92)';
      g.beginPath(); g.ellipse(4.0, -9.9, 0.75, 0.62, -0.2, 0, Math.PI * 2); g.fill();
      // 目のすじ
      g.strokeStyle = 'rgba(30,24,20,0.9)';
      g.lineWidth = 0.5;
      g.beginPath(); g.moveTo(5.8, -10.9); g.lineTo(7.3, -10.7); g.stroke();
      eye(g, 6.0, -10.95, 0.5);
      // くちばし
      const bg = g.createLinearGradient(0, -11.2, 0, -10.0);
      bg.addColorStop(0, '#6a6460');
      bg.addColorStop(1, '#2c2826');
      g.fillStyle = bg;
      g.beginPath();
      g.moveTo(7.2, -11.3); g.quadraticCurveTo(8.4, -11.1, 9.2, -10.55); g.quadraticCurveTo(8.3, -10.0, 7.3, -10.0); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.08;
      g.beginPath(); g.moveTo(7.4, -10.6); g.lineTo(9.0, -10.55); g.stroke();
    });
    // 広げたつばさ（飛ぶとき）
    const swPts = [[0.5, 0], [-1.0, -3.5], [-2.8, -8], [-5.5, -12.5], [-8, -13.2], [-8.3, -11.6], [-7.2, -7], [-5.5, -2.5], [-3, 0.6]];
    const sw = part(res, swPts, {
      rng: r, count: 500, len: 0.9, width: 0.14, fuzz: 0.2,
      angle: () => -Math.PI / 2 - 0.4,
      color: (x, y) => B.mix([136, 94, 60], [54, 40, 30], B.smoothstep(-6, -12, y)),
    }, (g, poly) => {
      g.save(); g.beginPath(); B.poly(g, poly); g.clip();
      for (let k = 0; k < 8; k++) {
        g.strokeStyle = 'rgba(210,180,140,0.5)';
        g.lineWidth = 0.15;
        g.beginPath(); g.moveTo(-1 - k * 0.6, -2 - k * 0.6); g.lineTo(-4 - k * 0.55, -12 + k * 0.4); g.stroke();
      }
      g.restore();
    });
    return { body, wing, tail, head, spread: sw, headPivot: [3.6, -9.4], tailPivot: [-5.4, -6.0], legs: [[1.2, -3.2], [-0.4, -3.0]], legCol: '#a07a64', size: 14 };
  };

  // ================= シマエナガ =================
  ART.enaga = function (res) {
    const r = B.rng(401);
    const bodyPts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = 3.35 * (1 + 0.05 * Math.cos(a * 2) + 0.04 * Math.sin(a));
      bodyPts.push([Math.cos(a) * rr * 1.04, -4.3 + Math.sin(a) * rr * 0.98]);
    }
    const body = part(res, bodyPts, {
      rng: r, count: 1300, len: 0.75, width: 0.12, fuzz: 0.75, fuzzStep: 0.09, vary: 0.12, alpha: 0.5,
      angle: (x, y) => Math.atan2(y + 4.3, x) + 0.3,
      color: (x, y) => {
        let c = B.mix([250, 249, 246], [222, 216, 212], B.smoothstep(-4.5, -1.2, y) * 0.8);
        c = B.mix(c, [226, 206, 200], B.smoothstep(-2, -4, x) * B.smoothstep(-5, -2.5, y) * 0.5);
        return B.shade(c, -((x + 0.8) / 7) * 0.05 - ((y + 4.3) / 7) * 0.1);
      },
    }, (g) => {
      eye(g, 2.05, -5.25, 0.34, [20, 16, 16]);
      g.fillStyle = '#1e1a1a';
      g.beginPath(); g.moveTo(3.15, -5.15); g.lineTo(3.8, -4.92); g.lineTo(3.15, -4.72); g.closePath(); g.fill();
    });
    const wingPts = [[0.8, -5.6], [-1.2, -6.0], [-3.0, -5.2], [-3.9, -3.8], [-3.0, -3.2], [-0.8, -3.4], [0.6, -4.3]];
    const wing = part(res, wingPts, {
      rng: r, count: 300, len: 0.5, width: 0.1, fuzz: 0.25,
      angle: () => Math.PI + 0.3,
      color: (x, y) => (x > -0.6 && y < -4.6 ? [200, 150, 140] : [36, 32, 32]),
    }, (g, poly) => {
      g.save(); g.beginPath(); B.poly(g, poly); g.clip();
      g.strokeStyle = 'rgba(240,238,234,0.9)';
      g.lineWidth = 0.22;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-0.6 - k * 0.6, -4.1 + k * 0.1); g.lineTo(-2.6 - k * 0.4, -3.5); g.stroke(); }
      g.restore();
    });
    const tailPts = [[-2.2, -3.9], [-6.0, -2.9], [-10.2, -1.5], [-10.4, -0.9], [-6.0, -1.9], [-2.0, -2.9]];
    const tail = part(res, tailPts, {
      rng: r, count: 260, len: 0.8, width: 0.1, fuzz: 0.12,
      angle: () => Math.PI - 0.25,
      color: () => [30, 28, 28],
    }, (g) => {
      g.strokeStyle = 'rgba(236,234,230,0.95)';
      g.lineWidth = 0.22;
      g.beginPath(); g.moveTo(-3, -2.75); g.lineTo(-10.1, -0.95); g.stroke();
    });
    const swPts = [[0.4, 0], [-1, -2.5], [-3.2, -6], [-5.4, -6.4], [-5.4, -5], [-4, -1.6], [-2, 0.5]];
    const spread = part(res, swPts, { rng: r, count: 200, len: 0.6, width: 0.1, fuzz: 0.2, angle: () => -2, color: (x, y) => B.mix([60, 54, 52], [24, 22, 22], B.smoothstep(-2, -6, y)) });
    return { body, wing, tail, spread, tailPivot: [-2.2, -3.4], legs: [[0.4, -1.2], [-0.4, -1.1]], legCol: '#2a2626', size: 14 };
  };

  // ================= エゾリス（冬毛） =================
  ART.squirrel = function (res) {
    const r = B.rng(501);
    const BACK = [122, 108, 100], DARK = [80, 70, 66], BELLY = [238, 234, 228];
    const bodyPts = [[-5.6, -4.2], [-6.2, -8.6], [-4.8, -12.8], [-2.0, -16.2], [1.2, -17.2], [3.4, -15.0], [3.9, -11.0], [4.0, -6.8], [3.2, -2.6], [0.2, -1.1], [-3.8, -1.4]];
    const bb = B.bbox(bodyPts), Lt = light(bb);
    const body = part(res, bodyPts, {
      rng: r, count: 2200, len: 1.1, width: 0.16, fuzz: 0.6, fuzzStep: 0.1, fuzzAlpha: 0.4, edgeDark: 0.35,
      angle: (x, y) => Math.PI / 2 + 0.2,
      color: (x, y) => {
        const belly = B.smoothstep(0.6, 2.4, x + (y + 8) * 0.12);
        return B.shade(B.mix(BACK, BELLY, belly * 0.95), Lt(x, y));
      },
    });
    // 後ろ足
    const footPts = [[-3.4, -0.9], [-1.0, -1.7], [3.0, -1.2], [4.6, -0.4], [3.6, 0.1], [-2.8, 0.1]];
    const foot = part(res, footPts, { rng: r, count: 300, len: 0.6, width: 0.14, fuzz: 0.4, angle: () => 0, color: (x, y) => B.shade(BACK, -0.05 - (y + 1) * 0.1) });
    const haunchPts = [[-6.2, -4.5], [-5.6, -8.0], [-2.6, -9.2], [0.4, -7.8], [1.2, -4.4], [-0.6, -1.6], [-4.4, -1.4]];
    const haunch = part(res, haunchPts, { rng: r, count: 700, len: 1.0, width: 0.16, fuzz: 0.6, edgeDark: 0.3, angle: () => Math.PI / 2 + 0.6, color: (x, y) => B.shade(BACK, -0.02 - (y + 5) * 0.03 - x * 0.01) });
    // 頭
    const headPts = [[0.6, -18.4], [1.2, -21.2], [3.4, -22.6], [5.8, -21.8], [7.4, -19.6], [8.1, -18.6], [7.6, -17.7], [5.4, -16.9], [2.6, -16.6]];
    const hbb = B.bbox(headPts), hL = light(hbb);
    const head = part(res, headPts, {
      rng: r, count: 1100, len: 0.7, width: 0.13, fuzz: 0.5, fuzzStep: 0.12, edgeDark: 0.2,
      angle: (x, y) => Math.PI + 0.1,
      color: (x, y) => {
        let c = B.mix(BACK, [170, 160, 154], B.smoothstep(-18.2, -17.2, y) * B.smoothstep(4, 6, x));
        return B.shade(c, hL(x, y));
      },
    }, (g) => {
      eye(g, 5.0, -20.0, 0.85, [30, 22, 20], [210, 204, 196]);
      g.fillStyle = '#2a201e';
      g.beginPath(); g.ellipse(7.9, -18.6, 0.45, 0.36, 0.3, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(40,30,28,0.6)'; g.lineWidth = 0.12;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(7.2, -18.3); g.quadraticCurveTo(9, -18.6 + k * 0.5, 10.6, -18.9 + k * 0.9); g.stroke(); }
    });
    // 耳（房毛つき）
    const earPts = [[2.2, -21.4], [1.6, -24.0], [1.5, -26.6], [2.4, -25.2], [3.6, -23.0], [3.8, -21.6]];
    const ear = part(res, earPts, {
      rng: r, count: 300, len: 1.2, width: 0.12, fuzz: 1.1, fuzzStep: 0.1,
      angle: () => -Math.PI / 2 - 0.15,
      color: (x, y) => B.mix(BACK, DARK, B.smoothstep(-22.5, -25, y)),
    });
    // くるみと手
    const handsPts = [[3.8, -13.8], [5.6, -14.6], [7.0, -15.8], [7.0, -13.6], [5.4, -12.6], [3.8, -12.4]];
    const hands = part(res, handsPts, { rng: r, count: 200, len: 0.5, width: 0.12, fuzz: 0.3, angle: () => 0.3, color: () => [150, 136, 126] }, (g) => {
      const gr = g.createRadialGradient(6.6, -15.6, 0.1, 6.9, -15.2, 1.5);
      gr.addColorStop(0, '#a8825c'); gr.addColorStop(1, '#5a3e28');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(7.0, -15.3, 1.4, 1.25, 0.2, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(50,34,22,0.6)'; g.lineWidth = 0.1;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(7.0 + (r() - 0.5), -15.3 + (r() - 0.5), 0.5 + r() * 0.5, r() * 6, r() * 6 + 1.5); g.stroke(); }
      // 手
      g.fillStyle = '#8a7a72';
      g.beginPath(); g.ellipse(6.0, -14.4, 0.7, 0.5, 0.4, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(7.6, -14.2, 0.6, 0.45, -0.3, 0, Math.PI * 2); g.fill();
    }, 1);
    // しっぽ（S字のふさふさ）
    const tailSpine = [[-4.8, -3.0], [-8.6, -5.4], [-10.2, -10.5], [-9.4, -16.5], [-6.8, -21.5], [-3.8, -24.2], [-1.6, -24.0], [-2.0, -22.4]];
    const tb = tube(tailSpine, (t) => 1.2 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 3.8, 6);
    const tAng = spineAngle(tb.spine);
    const tail = part(res, tb.pts, {
      seg: 1, rng: r, count: 5200, len: 2.0, width: 0.16, fuzz: 1.0, fuzzStep: 0.07, fuzzAlpha: 0.32, jitter: 0.7, vary: 0.45, edgeDark: 0.6,
      angle: (x, y) => tAng(x, y),
      color: (x, y) => B.mix([128, 116, 108], DARK, B.vnoise(x * 0.9, y * 0.9, 7) * 0.6),
    });
    // 走る姿（体＋頭＋しっぽ）
    const runPts = [[-8.5, -6.0], [-6.0, -9.2], [-1.0, -10.4], [4.0, -10.2], [7.8, -9.4], [9.0, -7.2], [7.4, -4.8], [2.0, -3.8], [-4.0, -3.6], [-7.6, -4.2]];
    const run = part(res, runPts, {
      rng: r, count: 1500, len: 1.0, width: 0.16, fuzz: 0.8, edgeDark: 0.3,
      angle: () => Math.PI,
      color: (x, y) => B.shade(B.mix(BACK, BELLY, B.smoothstep(-5.2, -4.0, y) * 0.8), -(y + 7) * 0.04),
    });
    const runHeadPts = [[7.0, -9.6], [8.4, -12.0], [10.8, -12.4], [13.0, -10.8], [14.2, -9.4], [12.6, -8.4], [9.6, -7.6]];
    const runHead = part(res, runHeadPts, { rng: r, count: 500, len: 0.6, width: 0.13, fuzz: 0.4, angle: () => Math.PI, color: (x, y) => B.shade(BACK, -(y + 10) * 0.05) }, (g) => {
      eye(g, 11.0, -10.6, 0.7, [30, 22, 20], [210, 204, 196]);
      g.fillStyle = '#2a201e'; g.beginPath(); g.ellipse(14.1, -9.5, 0.4, 0.32, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = B.rgba(DARK);
      g.beginPath(); g.moveTo(9.0, -11.6); g.lineTo(8.2, -15.2); g.lineTo(10.0, -12.2); g.closePath(); g.fill();
    });
    const rtSpine = [[-7.8, -6.8], [-12.5, -9.5], [-17.0, -12.5], [-21.0, -13.0], [-23.5, -11.8]];
    const rtb = tube(rtSpine, (t) => 1.2 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 3.3, 6);
    const rtAng = spineAngle(rtb.spine);
    const runTail = part(res, rtb.pts, {
      seg: 1, rng: r, count: 3200, len: 1.8, width: 0.16, fuzz: 0.9, fuzzStep: 0.08, fuzzAlpha: 0.32, jitter: 0.7, vary: 0.45, edgeDark: 0.5,
      angle: (x, y) => rtAng(x, y),
      color: (x, y) => B.mix([128, 116, 108], DARK, B.vnoise(x * 0.9, y * 0.9, 8) * 0.6),
    });
    return { body, foot, haunch, head, ear, hands, tail, run, runHead, runTail, headPivot: [2.4, -17.2], tailPivot: [-4.8, -3.0], handsPivot: [4.4, -13.2], col: BACK, dark: DARK, size: 22 };
  };

  // ================= ユキウサギ（冬毛） =================
  ART.hare = function (res) {
    const r = B.rng(601);
    const W1 = [246, 246, 244], SH = [208, 214, 226];
    const bodyPts = [[-10.4, -2.4], [-12.3, -7.2], [-10.8, -13.0], [-5.4, -16.8], [0.8, -17.4], [5.4, -15.4], [7.2, -10.4], [6.8, -4.2], [4.6, -1.0], [-4.2, -0.5]];
    const bb = B.bbox(bodyPts);
    const shade = (x, y) => {
      const t = B.smoothstep(-14, -1, y) * 0.75 + B.smoothstep(2, 7, x) * 0.2 - B.smoothstep(-8, -16, y) * 0.1;
      return B.mix(W1, SH, B.clamp(t, 0, 1));
    };
    const body = part(res, bodyPts, {
      rng: r, count: 3400, len: 1.3, width: 0.16, fuzz: 1.1, fuzzStep: 0.16, vary: 0.14, alpha: 0.5,
      angle: (x, y) => Math.PI + 0.35 + (y > -6 ? 0.6 : 0),
      color: shade,
    }, (g) => {
      // 前足
      g.fillStyle = B.rgba([232, 234, 238]);
      g.beginPath(); g.ellipse(5.6, -0.9, 2.2, 1.0, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(180,186,200,0.6)'; g.lineWidth = 0.15;
      g.beginPath(); g.moveTo(6.4, -1.6); g.lineTo(6.6, -0.3); g.stroke();
    });
    const headPts = [[2.2, -18.0], [3.6, -21.6], [7.4, -23.2], [11.0, -21.8], [13.0, -18.8], [13.0, -16.6], [11.0, -15.2], [7.0, -14.6], [3.6, -15.6]];
    const hbb = B.bbox(headPts);
    const head = part(res, headPts, {
      rng: r, count: 1800, len: 0.85, width: 0.14, fuzz: 0.8, fuzzStep: 0.14, vary: 0.12, alpha: 0.5,
      angle: (x, y) => Math.PI + 0.25,
      color: (x, y) => B.mix(W1, SH, B.clamp(B.smoothstep(-19, -14.5, y) * 0.6 + B.smoothstep(11, 13.5, x) * 0.2, 0, 1)),
    }, (g) => {
      eye(g, 9.4, -19.6, 1.05, [60, 40, 30], [200, 200, 204]);
      // 鼻と口
      g.fillStyle = '#b89c9c';
      g.beginPath(); g.ellipse(12.85, -17.4, 0.45, 0.35, 0.3, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(150,130,130,0.8)'; g.lineWidth = 0.12;
      g.beginPath(); g.moveTo(12.8, -17.1); g.quadraticCurveTo(12.6, -16.4, 12.0, -16.2); g.stroke();
      g.strokeStyle = 'rgba(120,120,130,0.5)'; g.lineWidth = 0.08;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(12.2, -17.0); g.quadraticCurveTo(14.5, -17.4 + k * 0.5, 16.5, -18.0 + k * 1.0); g.stroke(); }
    });
    const earPts = [[4.6, -21.2], [3.8, -25.0], [2.6, -30.0], [2.0, -33.0], [2.9, -33.4], [4.6, -30.4], [6.4, -25.4], [6.8, -21.8]];
    const earCol = (x, y) => {
      const tip = B.smoothstep(-30.6, -32.0, y);
      return B.mix(B.mix(W1, SH, 0.15 + B.smoothstep(-22, -26, y) * 0.1), [26, 24, 26], tip);
    };
    const ear = part(res, earPts, { rng: r, count: 700, len: 0.7, width: 0.13, fuzz: 0.5, fuzzStep: 0.12, alpha: 0.5, angle: () => -Math.PI / 2 - 0.2, color: earCol }, (g, poly) => {
      g.save(); g.beginPath(); B.poly(g, poly); g.clip();
      g.fillStyle = 'rgba(200,170,170,0.25)';
      g.beginPath(); g.ellipse(4.6, -26, 0.8, 3.6, 0.15, 0, Math.PI * 2); g.fill();
      g.restore();
    });
    const ear2 = part(res, earPts.map(([x, y]) => [x - 1.6, y + 0.6]), { rng: r, count: 600, len: 0.7, width: 0.13, fuzz: 0.5, alpha: 0.5, angle: () => -Math.PI / 2 - 0.2, color: (x, y) => B.shade(earCol(x + 1.6, y - 0.6), -0.1) });
    // ジャンプの姿
    const hopPts = [[-14.0, -6.0], [-12.0, -10.8], [-5.0, -13.6], [3.0, -13.4], [7.6, -11.0], [8.0, -7.4], [5.0, -5.4], [-1.0, -4.6], [-9.0, -3.2], [-15.6, -1.6], [-16.2, -3.4]];
    const hop = part(res, hopPts, {
      rng: r, count: 2600, len: 1.2, width: 0.16, fuzz: 1.0, vary: 0.14, alpha: 0.5,
      angle: () => Math.PI + 0.1,
      color: (x, y) => B.mix(W1, SH, B.clamp(B.smoothstep(-11, -3, y) * 0.75, 0, 1)),
    }, (g) => {
      g.fillStyle = B.rgba([232, 234, 238]);
      g.beginPath(); g.ellipse(9.0, -4.0, 2.4, 0.9, -0.5, 0, Math.PI * 2); g.fill();
    });
    return { body, head, ear, ear2, hop, headPivot: [5.0, -16.0], earPivot: [5.6, -21.4], size: 40 };
  };

  // ================= キタキツネ（冬毛） =================
  ART.fox = function (res) {
    const r = B.rng(701);
    const ORG = [206, 124, 56], ORG2 = [226, 162, 96], WHITE = [242, 236, 226], BLACK = [40, 30, 26];
    const furCol = (x, y, belly) => {
      let c = B.mix(ORG, ORG2, B.vnoise(x * 0.3, y * 0.3, 3) * 0.5 + B.smoothstep(-36, -28, y) * 0.4);
      if (belly) c = B.mix(c, WHITE, belly);
      return c;
    };
    // 立ち姿の体
    const bodyPts = [[23.0, -41.0], [26.0, -34.0], [22.0, -26.5], [14.0, -24.5], [2.0, -27.5], [-10.0, -28.5], [-17.5, -31.0], [-20.5, -36.5], [-18.5, -43.5], [-8.0, -46.0], [8.0, -46.0], [19.0, -45.5]];
    const bb = B.bbox(bodyPts), Lt = light(bb);
    const body = part(res, bodyPts, {
      rng: r, count: 5200, len: 2.4, width: 0.3, fuzz: 1.3, fuzzStep: 0.2, fuzzAlpha: 0.4, edgeDark: 0.8, vary: 0.4,
      angle: (x, y) => Math.PI + (y > -32 ? -0.4 : 0.1),
      color: (x, y) => B.shade(furCol(x, y, B.smoothstep(18, 25, x) * B.smoothstep(-40, -32, y)), Lt(x, y)),
    });
    const headPts = [[22.0, -46.0], [24.5, -53.5], [30.0, -55.5], [35.0, -52.0], [41.0, -47.6], [43.4, -46.2], [42.6, -44.6], [36.0, -42.4], [30.0, -40.2], [24.4, -41.4]];
    const hL = light(B.bbox(headPts));
    const head = part(res, headPts, {
      rng: r, count: 2200, len: 1.3, width: 0.22, fuzz: 1.2, fuzzStep: 0.25, edgeDark: 0.4,
      angle: (x, y) => Math.PI + 0.15,
      color: (x, y) => {
        const cheek = B.smoothstep(-46.5, -44.5, y + (x - 34) * 0.18);
        return B.shade(B.mix(furCol(x, y), WHITE, cheek * 0.95), hL(x, y));
      },
    }, (g) => {
      // 目
      g.fillStyle = '#2a1c14';
      g.beginPath(); g.ellipse(33.4, -49.6, 1.25, 0.75, -0.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c88a2a';
      g.beginPath(); g.ellipse(33.5, -49.6, 0.9, 0.55, -0.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#140c08';
      g.beginPath(); g.ellipse(33.6, -49.6, 0.3, 0.5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.arc(33.1, -50.0, 0.22, 0, Math.PI * 2); g.fill();
      // 鼻
      g.fillStyle = '#1c1412';
      g.beginPath(); g.ellipse(42.9, -45.9, 0.9, 0.7, 0.3, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(30,20,16,0.7)'; g.lineWidth = 0.25;
      g.beginPath(); g.moveTo(42.4, -45.2); g.quadraticCurveTo(39.5, -43.6, 36.8, -43.8); g.stroke();
      g.strokeStyle = 'rgba(40,30,26,0.45)'; g.lineWidth = 0.12;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(40.5, -45.0); g.quadraticCurveTo(44, -45.5 + k * 0.6, 47, -46.5 + k * 1.3); g.stroke(); }
    });
    const earPts = [[24.8, -52.0], [25.4, -58.0], [26.4, -62.6], [28.8, -58.4], [31.2, -54.4]];
    const ear = part(res, earPts, { seg: 4, rng: r, count: 500, len: 1.0, width: 0.2, fuzz: 0.6, angle: () => -Math.PI / 2, color: (x, y) => B.mix(BLACK, [70, 44, 30], B.smoothstep(-58, -53, y)) }, (g) => {
      g.fillStyle = 'rgba(236,220,200,0.6)';
      g.beginPath(); g.moveTo(26.6, -53.5); g.lineTo(27.0, -58.6); g.lineTo(29.4, -54.2); g.closePath(); g.fill();
    });
    const ear2 = part(res, earPts.map(([x, y]) => [x + 4.2, y + 0.4]), { seg: 4, rng: r, count: 400, len: 1.0, width: 0.2, fuzz: 0.6, angle: () => -Math.PI / 2, color: () => [36, 26, 22] });
    const tailSpine = [[-18.0, -41.0], [-28.0, -40.0], [-38.0, -35.5], [-46.0, -29.0], [-49.0, -23.0]];
    const tb = tube(tailSpine, (t) => 2.6 + Math.sin(Math.min(1, t * 1.05) * Math.PI) * 6.4 + t * 1.5, 6);
    const tAng = spineAngle(tb.spine);
    const tail = part(res, tb.pts, {
      seg: 1, rng: r, count: 4200, len: 3.0, width: 0.28, fuzz: 2.2, fuzzStep: 0.3, jitter: 0.8, vary: 0.45,
      angle: (x, y) => tAng(x, y),
      color: (x, y) => {
        const tip = B.smoothstep(-26.5, -24.0, y) * B.smoothstep(-43, -47, x);
        return B.mix(B.mix(ORG, [120, 70, 40], B.vnoise(x * 0.25, y * 0.25, 5) * 0.5), WHITE, tip);
      },
    });
    // 寝そべった姿（まるくなって、しっぽで前をくるむ）
    const liePts = [[-28.0, -6.0], [-27.0, -15.0], [-19.0, -23.5], [-6.0, -26.0], [8.0, -24.0], [18.0, -19.0], [22.0, -11.0], [20.0, -3.0], [6.0, -0.4], [-14.0, -0.4], [-25.0, -1.6]];
    const lL = light(B.bbox(liePts));
    const lie = part(res, liePts, {
      rng: r, count: 5200, len: 2.4, width: 0.3, fuzz: 1.8, fuzzStep: 0.3, edgeDark: 0.8, vary: 0.4,
      angle: (x, y) => Math.atan2(y + 8, x) + Math.PI / 2 + 0.3,
      color: (x, y) => B.shade(furCol(x, y, B.smoothstep(14, 21, x) * B.smoothstep(-16, -8, y) * 0.9), lL(x, y)),
    }, (g) => {
      // 前足（黒い）
      g.fillStyle = '#2e221c';
      g.beginPath(); g.ellipse(16.0, -2.0, 6.0, 1.8, 0.05, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(80,60,50,0.6)';
      g.beginPath(); g.ellipse(15.0, -2.6, 4.0, 0.8, 0.05, 0, Math.PI * 2); g.fill();
    });
    const lieTailSpine = [[-25.0, -8.0], [-26.0, -2.5], [-18.0, 1.2], [-4.0, 2.0], [8.0, 1.2], [14.0, -0.6]];
    const ltb = tube(lieTailSpine, (t) => 2.8 + Math.sin(Math.min(1, t * 1.08) * Math.PI) * 4.2, 6);
    const ltAng = spineAngle(ltb.spine);
    const lieTail = part(res, ltb.pts, {
      seg: 1, rng: r, count: 3600, len: 2.6, width: 0.28, fuzz: 2.0, fuzzStep: 0.3, jitter: 0.8, vary: 0.45,
      angle: (x, y) => ltAng(x, y),
      color: (x, y) => {
        const tip = B.smoothstep(6, 11, x);
        return B.shade(B.mix(B.mix(ORG, [120, 70, 40], B.vnoise(x * 0.25, y * 0.25, 6) * 0.5), WHITE, tip), -0.05 + (y + 1) * 0.02);
      },
    });
    return {
      body, head, ear, ear2, tail, lie, lieTail,
      headPivot: [23.0, -44.0], tailPivot: [-18.0, -41.0],
      legs: { front: [[16, -30], [11, -30]], hind: [[-12, -32], [-16, -32]] },
      size: 60,
    };
  };
})();
