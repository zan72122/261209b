'use strict';
// 世界の寸法・投影・ボールの物理（すべてメートル・秒）
(function () {
  const G = window.G = {};
  G.R = 0.75;          // 大玉の半径（直径1.5m）
  G.g = 9.8;
  G.MEFF = 5 / 3;      // 中空球が転がるときの実効質量（m=1）
  G.RR = 0.35;         // 芝の転がり抵抗
  G.KX = 0.26;         // 斜投影：手前(z+)は右へ
  G.KZ = 0.24;         //          手前(z+)は下へ
  G.ZF = -2.3;         // 段の奥行き（奥）
  G.ZN = 1.5;          // 段の奥行き（手前）
  G.TREAD = 3.6;       // 段の踏み面の長さ
  G.HEIGHTS = [0.30, 0.40, 0.50, 0.60];
  G.NEED = [2, 3, 4, 5];
  G.VMAX = 1.2;        // 子どもが押しながら走れる速さ
  G.RUNUP = 0.6;       // 段の手前の助走距離
  G.REACH = 0.7;       // 上がるほど手が届きにくくなる割合
  G.TP = 1.5;          // ひと押しの長さ
  G.DT = 1 / 240;

  G.steps = [];
  G.treads = [{ k: 0, x0: -40, x1: 0, Y: 0 }];
  let x = 0, y = 0;
  for (let i = 0; i < 4; i++) {
    const h = G.HEIGHTS[i];
    const a0 = Math.acos((G.R - h) / G.R);
    const d = Math.sqrt(G.R * G.R - (G.R - h) * (G.R - h));
    G.steps.push({ i, X: x, h, Y0: y, Y1: y + h, a0, d });
    y += h;
    G.treads.push({ k: i + 1, x0: x, x1: i < 3 ? x + G.TREAD : 40, Y: y });
    x += G.TREAD;
  }
  G.TOP_Y = y;

  G.groundY = function (x) {
    let Y = 0;
    for (const s of G.steps) if (x >= s.X) Y = s.Y1;
    return Y;
  };
  G.treadIndex = function (x) {
    let k = 0;
    for (let i = 0; i < 4; i++) if (x >= G.steps[i].X) k = i + 1;
    return k;
  };
  // 投影（y上向きの画面用座標）
  G.px = (x, z) => x + G.KX * z;
  G.py = (y, z) => y - G.KZ * z;

  // ---- ボールの中心が通る道（平らな区間と、段の角を回る円弧） ----
  G.path = [];
  (function () {
    let s = 0;
    for (let i = 0; i <= 4; i++) {
      const t = G.treads[i];
      const xa = i === 0 ? -30 : t.x0;
      const xb = i < 4 ? G.steps[i].X - G.steps[i].d : 38;
      G.path.push({ type: 'flat', s0: s, len: xb - xa, x0: xa, y: t.Y + G.R, k: i });
      s += xb - xa;
      if (i < 4) {
        const st = G.steps[i];
        G.path.push({ type: 'arc', s0: s, len: G.R * st.a0, step: i, X: st.X, Yc: st.Y1, a0: st.a0 });
        st.kinkS = s;
        st.topS = s + G.R * st.a0;
        s += G.R * st.a0;
      }
    }
    G.pathLen = s;
  })();

  G.segAt = function (s) {
    for (let i = G.path.length - 1; i >= 0; i--) if (s >= G.path[i].s0) return G.path[i];
    return G.path[0];
  };
  G.pathAt = function (s) {
    const g = G.segAt(s);
    if (g.type === 'flat') return { x: g.x0 + (s - g.s0), y: g.y, tx: 1, ty: 0, seg: g, al: 0 };
    const al = g.a0 - (s - g.s0) / G.R;
    return { x: g.X - G.R * Math.sin(al), y: g.Yc + G.R * Math.cos(al), tx: Math.cos(al), ty: Math.sin(al), seg: g, al };
  };
  // 平らな区間上で x に対応する s
  G.sAtX = function (x) {
    const k = G.treadIndex(x);
    for (const g of G.path) if (g.type === 'flat' && g.k === k) return g.s0 + Math.max(0, Math.min(g.len, x - g.x0));
    return 0;
  };
  G.readyS = k => G.steps[k].kinkS - G.RUNUP;

  G.pushProfile = function (t) {
    if (t < 0.15) return t / 0.15;
    if (t < G.TP) return 1;
    if (t < G.TP + 0.35) return 1 - (t - G.TP) / 0.35;
    return 0;
  };

  // ひとコマ分の物理。push = {F, t, step} / catchBack = 押し手が受け止める
  G.physStep = function (b, dt, push, catchBack) {
    const p = G.pathAt(b.s);
    let F = 0;
    if (push) {
      const st = G.steps[push.step];
      let prog = 0;
      if (p.seg.type === 'arc' && p.seg.step === push.step) prog = (p.seg.a0 - p.al) / p.seg.a0;
      if (p.x < st.X + 0.01) {
        F = push.F * G.pushProfile(push.t) * Math.max(0, 1 - b.v / G.VMAX) * (1 - G.REACH * prog);
      }
    }
    const ext = (F * p.tx - G.g * p.ty) / G.MEFF;
    const rr = G.RR / G.MEFF;
    let a = ext;
    if (b.v > 1e-6) a -= rr;
    else if (b.v < -1e-6) a += rr;
    else { if (Math.abs(a) <= rr) a = 0; else a -= Math.sign(a) * rr; }
    if (catchBack && b.v < 0) a += 3.2;
    const v0 = b.v;
    b.v += a * dt;
    if (v0 !== 0 && Math.sign(b.v) !== Math.sign(v0)) {
      if (Math.abs(ext) <= rr || (catchBack && v0 < 0)) b.v = 0;
    }
    const s0 = b.s;
    b.s += b.v * dt;
    for (const st of G.steps) {
      if ((s0 < st.kinkS && b.s >= st.kinkS) || (s0 >= st.kinkS && b.s < st.kinkS)) b.v *= Math.cos(st.a0);
    }
    if (b.s < 0) { b.s = 0; b.v = 0; }
    if (b.s > G.pathLen - 0.01) { b.s = G.pathLen - 0.01; b.v = 0; }
    return b.s - s0;
  };

  // ひと押しの結果を試算（調整用・テスト用）
  G.simulateAttempt = function (k, F) {
    const b = { s: G.readyS(k), v: 0 };
    const push = { F, t: 0, step: k };
    const st = G.steps[k];
    let maxY = 0;
    for (let i = 0; i < 240 * 8; i++) {
      G.physStep(b, G.DT, push, false);
      push.t += G.DT;
      maxY = Math.max(maxY, G.pathAt(b.s).y);
      if (b.s >= st.topS) return { ok: true, v: b.v, t: push.t };
      if (push.t > G.TP + 0.4 && b.v <= 0 && b.s < st.kinkS) return { ok: false, rise: (maxY - (st.Y0 + G.R)) / st.h };
    }
    return { ok: false, rise: 0 };
  };

  // 「n人ちょうどで越えられる」ように、1人あたりの力を段ごとに決める
  G.forcePer = [];
  for (let k = 0; k < 4; k++) {
    let lo = 0, hi = 400;
    for (let j = 0; j < 50; j++) {
      const m = (lo + hi) / 2;
      if (G.simulateAttempt(k, m).ok) hi = m; else lo = m;
    }
    G.forcePer[k] = hi / (G.NEED[k] - 0.5);
  }

  // 便利関数
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smooth = t => { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  G.hex = function (h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  G.mix = function (a, b, t) {
    const A = typeof a === 'string' ? G.hex(a) : a, B = typeof b === 'string' ? G.hex(b) : b;
    return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  };
  G.rgb = function (c, f, al) {
    f = f === undefined ? 1 : f;
    const r = G.clamp(Math.round(c[0] * f), 0, 255), g = G.clamp(Math.round(c[1] * f), 0, 255), b = G.clamp(Math.round(c[2] * f), 0, 255);
    return al === undefined ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${al})`;
  };
  // 決まった乱数（毎回同じ景色）
  G.rng = function (seed) {
    let s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  };
})();
