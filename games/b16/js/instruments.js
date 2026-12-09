'use strict';
// 楽器と、それを持つ腕
(function () {
  const B = window.B, R = B.rig;
  const GOLD = '#d9ae45', GOLD_HI = 'rgba(255,246,200,0.9)', GOLD_DK = '#8f6a1f';
  const SILV = '#c9ced6', SILV_HI = 'rgba(255,255,255,0.95)';
  const I = (B.instruments = {});

  function item(items, d, f) {
    items.push({ d, f, a: null });
  }
  // 音の強さ（拍の頭で強く、すぐ減衰）
  const pulse = (frac, k) => Math.exp(-frac * (k || 6));

  function bell(c, n, r, depthCol) {
    // ベル：外側の輪＋内側の暗がり
    const ctx = R.ctx;
    const front = B.disc3(c, n, r);
    if (front && R.s < 22) {
      ctx.fillStyle = '#9a7428';
      ctx.fill();
    } else if (front) {
      const cx = R.x(c[0], c[1], c[2]), cy = R.y(c[0], c[1], c[2]);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, r * R.s));
      g.addColorStop(0, depthCol || '#5a3e10');
      g.addColorStop(0.55, '#b88a2c');
      g.addColorStop(0.85, '#f3d47a');
      g.addColorStop(1, '#fff1b8');
      ctx.fillStyle = g;
      ctx.fill();
    } else {
      ctx.fillStyle = GOLD;
      ctx.fill();
      ctx.strokeStyle = GOLD_DK;
      ctx.lineWidth = Math.max(0.6, 0.012 * R.s);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f7e3a0';
    ctx.lineWidth = Math.max(0.8, 0.02 * R.s);
    ctx.stroke();
  }
  // ベルの円錐部分（ノドから口へ）
  function flare(a, b, r0, r1, col) {
    const ctx = R.ctx;
    const ax = R.x(a[0], a[1], a[2]), ay = R.y(a[0], a[1], a[2]);
    const bx = R.x(b[0], b[1], b[2]), by = R.y(b[0], b[1], b[2]);
    let px = -(by - ay), py = bx - ax;
    const pl = Math.hypot(px, py) || 1;
    px /= pl;
    py /= pl;
    const s = R.s;
    ctx.beginPath();
    ctx.moveTo(ax + px * r0 * s, ay + py * r0 * s);
    ctx.lineTo(bx + px * r1 * s, by + py * r1 * s);
    ctx.lineTo(bx - px * r1 * s, by - py * r1 * s);
    ctx.lineTo(ax - px * r0 * s, ay - py * r0 * s);
    ctx.closePath();
    const g = ctx.createLinearGradient(ax + px * r1 * s, ay + py * r1 * s, ax - px * r1 * s, ay - py * r1 * s);
    g.addColorStop(0, '#fff0b0');
    g.addColorStop(0.3, col || GOLD);
    g.addColorStop(1, GOLD_DK);
    ctx.fillStyle = g;
    ctx.fill();
  }

  // ---- 大太鼓
  I.bassdrum = function (items, p, o) {
    const k = o.h / 1.7;
    const c = [0, o.hipU + 0.2 * k, 0.3 * k];
    const r = 0.3 * k, w = 0.19 * k;
    const fr = ((o.ph % 1) + 1) % 1;
    const sw = 0.16 * k * Math.pow(Math.sin(Math.PI * Math.min(1, fr * 1.05)), 0.7) * (1 + (p.fl || 0));
    const rightBeat = Math.floor(o.ph) % 2 === 0;
    const hr = [w + 0.05 + (rightBeat ? sw : 0.02), c[1] + 0.05, c[2]];
    const hl = [-w - 0.05 - (rightBeat ? 0.02 : sw), c[1] + 0.05, c[2]];
    item(items, R.depth(0, c[1], c[2]), () => {
      B.cyl3([-w, c[1], c[2]], [w, c[1], c[2]], r, ['#ffffff', '#e6e2da', '#9b958b'], 'rgba(248,246,240,0.96)', '#b31d2b');
      // 胴のひも模様
      if (R.s > 12) {
        const ctx = R.ctx;
        ctx.strokeStyle = 'rgba(200,40,50,0.85)';
        ctx.lineWidth = Math.max(0.8, 0.015 * R.s);
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) {
          const a = Math.PI * 0.5 + (i / 12) * Math.PI;
          const rr = [(i % 2 ? w : -w) * 0.92, c[1] + Math.sin(a) * r * 0.98, c[2] + Math.cos(a) * r * 0.98];
          i ? ctx.lineTo(R.x(...rr), R.y(...rr)) : ctx.moveTo(R.x(...rr), R.y(...rr));
        }
        ctx.stroke();
      }
    });
    // ばち
    const mallet = (h, d) => {
      const head = [h[0] + (h[0] > 0 ? -0.07 : 0.07), h[1] - 0.02, h[2]];
      item(items, R.depth(h[0], h[1], h[2]) + d, () => {
        B.line3(h, head, 0.025 * k, '#c9b08a');
        R.ctx.fillStyle = '#f4f4f0';
        R.ctx.beginPath();
        R.ctx.arc(R.x(...head), R.y(...head), Math.max(1.2, 0.05 * k * R.s), 0, B.TAU);
        R.ctx.fill();
      });
    };
    B.addArm(items, p, o, 1, hr, [0.5, -0.8, 0.1]);
    B.addArm(items, p, o, 0, hl, [-0.5, -0.8, 0.1]);
    mallet(hr, -0.04);
    mallet(hl, -0.04);
  };

  // ---- 小太鼓
  I.snare = function (items, p, o) {
    const k = o.h / 1.7;
    const c = [0.02, o.hipU + 0.02, 0.3 * k];
    const r = 0.18 * k;
    const sub = o.ph * 2;
    const fr = ((sub % 1) + 1) % 1;
    const up = 0.12 * k * Math.sin(Math.PI * fr) * (1 + (p.fl || 0) * 0.8);
    const alt = Math.floor(sub) % 2;
    const hr = [0.14 * k, c[1] + 0.12 * k + (alt ? up : 0.01), c[2] - 0.1];
    const hl = [-0.14 * k, c[1] + 0.12 * k + (alt ? 0.01 : up), c[2] - 0.1];
    item(items, R.depth(c[0], c[1], c[2]), () => {
      B.cyl3([c[0], c[1] - 0.15 * k, c[2]], [c[0], c[1], c[2]], r, ['#e8e8ea', '#b9bcc2', '#6f737a'], 'rgba(246,244,238,0.97)', '#9aa0a8');
      // 吊りひも
      B.line3([0, o.shU, 0.08], [c[0], c[1], c[2] - r * 0.8], 0.035 * k, '#f2f2ee');
    });
    B.addArm(items, p, o, 1, hr, [0.6, -0.5, -0.2]);
    B.addArm(items, p, o, 0, hl, [-0.6, -0.5, -0.2]);
    item(items, R.depth(0, c[1] + 0.1, c[2]) - 0.05, () => {
      B.line3(hr, [c[0] + 0.03, c[1] + 0.01 + (alt ? up * 0.5 : 0), c[2] + 0.02], 0.018 * k, '#d8c29a');
      B.line3(hl, [c[0] - 0.03, c[1] + 0.01 + (alt ? 0 : up * 0.5), c[2] + 0.02], 0.018 * k, '#d8c29a');
    });
  };

  // ---- スーザフォン（チューバ）
  I.tuba = function (items, p, o) {
    const k = o.h / 1.7;
    const fr = ((o.ph % 1) + 1) % 1;
    const bob = (Math.floor(o.ph) % 2 === 0 ? pulse(fr, 5) : 0) * 0.02;
    const bc = [0.08 * k, o.h + 0.12 * k + bob, 0.22 * k];
    const bn = [0, 0.18, 1];
    const nl = Math.hypot(...bn);
    bn[0] /= nl; bn[1] /= nl; bn[2] /= nl;
    // 体を巻く管
    const coil = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * B.TAU;
      coil.push([Math.cos(a) * 0.3 * k, o.shU - 0.12 * k + Math.cos(a) * 0.18 * k, Math.sin(a) * 0.24 * k + 0.02]);
    }
    const back = coil.filter((q) => q[2] > 0.02);
    const front = coil.filter((q) => q[2] <= 0.04);
    item(items, R.depth(0, o.shU, 0.25) + 0.12, () => B.tube3(back, 0.075 * k, GOLD, GOLD_HI));
    item(items, R.depth(0, o.shU, -0.25) - 0.2, () => {
      B.tube3(front, 0.075 * k, GOLD, GOLD_HI);
      B.tube3([[0.25 * k, o.shU, -0.05], [0.18 * k, o.neckU + 0.1, 0.05], [bc[0], bc[1] - 0.25 * k, bc[2] - 0.12]], 0.09 * k, GOLD, GOLD_HI);
      flare([bc[0], bc[1] - 0.26 * k, bc[2] - 0.14], bc, 0.06 * k, 0.33 * k);
      bell(bc, bn, 0.33 * k);
    });
    item(items, R.depth(0.15, o.shU - 0.15, 0.28) - 0.06, () => {
      // ピストン
      for (let i = 0; i < 3; i++) B.line3([0.12 * k + i * 0.04 * k, o.shU - 0.24, 0.22], [0.12 * k + i * 0.04 * k, o.shU - 0.08, 0.22], 0.035 * k, SILV);
      B.tube3([[0.05, o.neckU + o.headR * 0.4, o.headR * 0.9], [0.15 * k, o.shU - 0.05, 0.2]], 0.022 * k, SILV);
    });
    p.mouthBusy = true;
    B.addArm(items, p, o, 1, [0.15 * k, o.shU - 0.12, 0.24], [0.7, -0.6, -0.2]);
    B.addArm(items, p, o, 0, [-0.25 * k, o.shU - 0.05, 0.12], [-0.7, -0.6, -0.1]);
  };

  // ---- トランペット
  I.trumpet = function (items, p, o) {
    const k = o.h / 1.7;
    const lift = 0.06 * (p.fl || 0) + 0.02 * Math.sin(o.beat * Math.PI * 0.5);
    const mu = o.neckU + o.headR * 0.7;
    const m = [0, mu, o.headR * 0.95];
    const e = [0, mu + 0.08 * k + lift, 0.55 * k];
    const n = [0, 0.15 + lift, 1];
    p.mouthBusy = true;
    item(items, R.depth(0, mu, 0.35) - 0.08, () => {
      const mid = [0, mu + 0.02, 0.28 * k];
      B.tube3([m, mid, [0, mu - 0.05 * k, 0.3 * k], [0, mu - 0.05 * k, 0.12 * k], [0, mu + 0.0, 0.14 * k]], 0.03 * k, GOLD, GOLD_HI);
      for (let i = 0; i < 3; i++) B.line3([0, mu - 0.05, 0.19 * k + i * 0.035 * k], [0, mu + 0.06, 0.19 * k + i * 0.035 * k], 0.022 * k, SILV);
      flare(mid, e, 0.02 * k, 0.07 * k);
      bell(e, n, 0.07 * k);
    });
    B.addArm(items, p, o, 1, [0.03, mu - 0.03, 0.22 * k], [0.6, -0.7, -0.2]);
    B.addArm(items, p, o, 0, [-0.03, mu - 0.04, 0.3 * k], [-0.7, -0.6, -0.2]);
  };

  // ---- トロンボーン
  I.trombone = function (items, p, o) {
    const k = o.h / 1.7;
    const mu = o.neckU + o.headR * 0.65;
    const sl = (0.12 + 0.12 * Math.sin(o.beat * Math.PI * 0.5 + p.seed) + 0.1 * (p.fl || 0)) * k;
    p.mouthBusy = true;
    const m = [0.0, mu, o.headR * 0.95];
    item(items, R.depth(0, mu, 0.5) - 0.1, () => {
      // スライド
      B.tube3([m, [0, mu - 0.02, 0.75 * k + sl], [0, mu - 0.12 * k, 0.75 * k + sl], [0, mu - 0.12 * k, 0.25 * k]], 0.022 * k, GOLD, GOLD_HI);
      // ベル側
      B.tube3([[0.05 * k, mu + 0.02, 0.05], [0.05 * k, mu + 0.06 * k, -0.15 * k], [0.06 * k, mu + 0.1 * k, 0.05]], 0.028 * k, GOLD, GOLD_HI);
      const bc = [0.06 * k, mu + 0.09 * k, 0.62 * k];
      flare([0.06 * k, mu + 0.1 * k, 0.05], bc, 0.02 * k, 0.11 * k);
      bell(bc, [0, 0.12, 1], 0.11 * k);
    });
    B.addArm(items, p, o, 0, [-0.02, mu - 0.05, 0.15 * k], [-0.7, -0.6, -0.2]);
    B.addArm(items, p, o, 1, [0.0, mu - 0.07 * k, 0.72 * k + sl], [0.8, -0.5, 0]);
  };

  // ---- シンバル
  I.cymbals = function (items, p, o) {
    const k = o.h / 1.7;
    const fr = ((o.ph % 1) + 1) % 1;
    const on = Math.floor(o.ph) % 2 === 1; // 2拍目・4拍目に合わせる
    const open = on ? 0.03 + 0.25 * (1 - pulse(fr, 8)) : 0.28 - 0.25 * Math.pow(fr, 2);
    const sp = (0.04 + open * (1 + (p.fl || 0))) * k;
    const u = o.shU - 0.08 * k, f = 0.32 * k;
    const r = 0.2 * k;
    const cr = [sp, u, f], cl = [-sp, u, f];
    const tilt = 0.25;
    const draw = (c, sg) => () => {
      const n = [sg, 0, -tilt];
      const front = B.disc3(c, n, r);
      const ctx = R.ctx;
      const cx = R.x(...c), cy = R.y(...c);
      const g = ctx.createRadialGradient(cx - r * R.s * 0.3, cy - r * R.s * 0.3, 0, cx, cy, Math.max(1, r * R.s));
      g.addColorStop(0, '#fff6cf');
      g.addColorStop(0.3, '#e7c766');
      g.addColorStop(0.75, '#c69a35');
      g.addColorStop(1, '#8a6620');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,90,30,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (front && R.s > 12) {
        ctx.fillStyle = '#a57c2a';
        B.disc3(c, n, r * 0.22);
        ctx.fill();
      }
    };
    item(items, R.depth(sp, u, f) - 0.05, draw(cr, 1));
    item(items, R.depth(-sp, u, f) - 0.05, draw(cl, -1));
    B.addArm(items, p, o, 1, [sp + 0.03, u, f - 0.02], [0.7, -0.5, -0.2]);
    B.addArm(items, p, o, 0, [-sp - 0.03, u, f - 0.02], [-0.7, -0.5, -0.2]);
  };

  // ---- ベルリラ（鉄琴）
  I.glock = function (items, p, o) {
    const k = o.h / 1.7;
    const f = 0.3 * k, u0 = o.shU - 0.15 * k, u1 = o.shU + 0.38 * k;
    const sub = o.ph * 2;
    const fr = ((sub % 1) + 1) % 1;
    const bar = Math.floor(Math.abs(Math.sin(Math.floor(sub) * 12.9898 + p.seed)) * 8);
    const bu = B.lerp(u0 + 0.06, u1 - 0.08, bar / 7);
    const hit = 0.07 * Math.sin(Math.PI * fr) * k;
    const hr = [0.16 * k, bu + hit, f + 0.08 + hit];
    item(items, R.depth(0, (u0 + u1) / 2, f), () => {
      // 竪琴形の枠
      const ctx = R.ctx;
      ctx.lineCap = 'round';
      const L = [];
      const Rr = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const w = (0.15 - 0.05 * t + 0.05 * Math.sin(t * Math.PI)) * k;
        L.push([-w, B.lerp(u0, u1, t), f]);
        Rr.push([w, B.lerp(u0, u1, t), f]);
      }
      // 金属板
      for (let i = 0; i < 8; i++) {
        const t = (i + 0.5) / 8, uu = B.lerp(u0 + 0.04, u1 - 0.06, t);
        const w = (0.13 - 0.06 * t) * k;
        const lit = i === bar ? 1 - fr : 0;
        B.line3([-w, uu, f], [w, uu, f], 0.032 * k, lit > 0.2 ? '#ffffff' : SILV);
      }
      B.tube3(L, 0.025 * k, GOLD, GOLD_HI);
      B.tube3(Rr, 0.025 * k, GOLD, GOLD_HI);
      B.line3([0, u0 - 0.3 * k, f - 0.02], [0, u0, f], 0.03 * k, '#888');
      // 房飾り
      R.ctx.fillStyle = '#d7263d';
      const tp = [0, u1 + 0.03, f];
      R.ctx.beginPath();
      R.ctx.arc(R.x(...tp), R.y(...tp), Math.max(1, 0.035 * k * R.s), 0, B.TAU);
      R.ctx.fill();
    });
    B.addArm(items, p, o, 0, [-0.0, u0 - 0.2 * k, f - 0.02], [-0.6, -0.6, -0.2]);
    B.addArm(items, p, o, 1, hr, [0.8, -0.4, -0.2]);
    item(items, R.depth(hr[0], hr[1], hr[2] + 0.05) - 0.08, () => {
      const tip = [0.02 * k, bu + hit * 0.3, f + 0.03];
      B.line3(hr, tip, 0.014 * k, '#e9dcc2');
      R.ctx.fillStyle = '#f0f0f0';
      R.ctx.beginPath();
      R.ctx.arc(R.x(...tip), R.y(...tip), Math.max(1, 0.025 * k * R.s), 0, B.TAU);
      R.ctx.fill();
    });
  };

  // ---- クラリネット
  I.clarinet = function (items, p, o) {
    const k = o.h / 1.7;
    const mu = o.neckU + o.headR * 0.55;
    const sw = 0.04 * Math.sin(o.beat * Math.PI * 0.5 + p.seed) * k + 0.05 * (p.fl || 0);
    const m = [0, mu, o.headR * 0.95];
    const e = [sw, o.hipU + 0.15 * k, 0.4 * k];
    p.mouthBusy = true;
    item(items, R.depth(0, mu - 0.2, 0.3) - 0.08, () => {
      B.tube3([m, e], 0.035 * k, '#1d1d22', 'rgba(140,140,160,0.6)');
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        B.line3([B.lerp(m[0], e[0], t) - 0.02, B.lerp(m[1], e[1], t), B.lerp(m[2], e[2], t)], [B.lerp(m[0], e[0], t) + 0.02, B.lerp(m[1], e[1], t), B.lerp(m[2], e[2], t)], 0.01 * k, SILV);
      }
      const d = [e[0] - m[0], e[1] - m[1], e[2] - m[2]];
      const dl = Math.hypot(...d);
      const ee = [e[0] + (d[0] / dl) * 0.07 * k, e[1] + (d[1] / dl) * 0.07 * k, e[2] + (d[2] / dl) * 0.07 * k];
      R.ctx.lineCap = 'butt';
      const ctx = R.ctx;
      ctx.fillStyle = '#18181c';
      B.disc3(ee, [d[0] / dl, d[1] / dl, d[2] / dl], 0.045 * k);
      ctx.fill();
      R.ctx.lineCap = 'round';
    });
    B.addArm(items, p, o, 0, [B.lerp(m[0], e[0], 0.3), B.lerp(m[1], e[1], 0.3), B.lerp(m[2], e[2], 0.3)], [-0.7, -0.5, -0.2]);
    B.addArm(items, p, o, 1, [B.lerp(m[0], e[0], 0.65), B.lerp(m[1], e[1], 0.65), B.lerp(m[2], e[2], 0.65)], [0.7, -0.5, -0.2]);
  };

  // ---- フルート
  I.flute = function (items, p, o) {
    const k = o.h / 1.7;
    const mu = o.neckU + o.headR * 0.55;
    const sw = 0.03 * Math.sin(o.beat * Math.PI + p.seed) + 0.05 * (p.fl || 0);
    const a = [-0.05 * k, mu + 0.01, o.headR * 1.0];
    const b = [0.58 * k, mu - 0.07 * k + sw, o.headR * 0.6 + 0.05];
    p.mouthBusy = true;
    item(items, R.depth(0.2, mu, 0.2) - 0.1, () => {
      B.tube3([a, b], 0.026 * k, SILV, SILV_HI);
      for (let i = 1; i < 6; i++) {
        const t = 0.35 + i * 0.1;
        const q = [B.lerp(a[0], b[0], t), B.lerp(a[1], b[1], t) + 0.012, B.lerp(a[2], b[2], t)];
        R.ctx.fillStyle = '#9aa1ab';
        R.ctx.beginPath();
        R.ctx.arc(R.x(...q), R.y(...q), Math.max(0.6, 0.011 * k * R.s), 0, B.TAU);
        R.ctx.fill();
      }
    });
    B.addArm(items, p, o, 0, [B.lerp(a[0], b[0], 0.22), B.lerp(a[1], b[1], 0.22) - 0.02, B.lerp(a[2], b[2], 0.22)], [-0.6, -0.7, -0.2]);
    B.addArm(items, p, o, 1, [B.lerp(a[0], b[0], 0.7), B.lerp(a[1], b[1], 0.7) - 0.02, B.lerp(a[2], b[2], 0.7)], [0.6, -0.7, -0.2]);
  };

  // ---- サックス
  I.sax = function (items, p, o) {
    const k = o.h / 1.7;
    const mu = o.neckU + o.headR * 0.5;
    const sw = 0.03 * Math.sin(o.beat * Math.PI * 0.5 + p.seed) * k + 0.04 * (p.fl || 0);
    p.mouthBusy = true;
    const pts = [
      [0, mu, o.headR * 0.95],
      [0.02 * k, mu - 0.06 * k, 0.2 * k],
      [0.06 * k + sw, o.shU - 0.12 * k, 0.24 * k],
      [0.06 * k + sw, o.hipU + 0.12 * k, 0.24 * k],
      [0.1 * k + sw, o.hipU + 0.02 * k, 0.27 * k],
      [0.15 * k + sw, o.hipU + 0.1 * k, 0.3 * k],
    ];
    item(items, R.depth(0.08, o.shU - 0.2, 0.3) - 0.07, () => {
      B.tube3(pts.slice(0, 2), 0.025 * k, GOLD, GOLD_HI);
      B.tube3(pts.slice(1, 5), 0.06 * k, GOLD, GOLD_HI);
      const bc = [0.17 * k + sw, o.hipU + 0.22 * k, 0.32 * k];
      flare(pts[5], bc, 0.05 * k, 0.085 * k);
      bell(bc, [0.2, 0.9, 0.35], 0.085 * k);
      for (let i = 0; i < 4; i++) {
        const q = [0.06 * k + sw, B.lerp(o.shU - 0.15 * k, o.hipU + 0.15 * k, i / 3), 0.29 * k];
        R.ctx.fillStyle = '#efe0a8';
        R.ctx.beginPath();
        R.ctx.arc(R.x(...q), R.y(...q), Math.max(0.7, 0.016 * k * R.s), 0, B.TAU);
        R.ctx.fill();
      }
    });
    B.addArm(items, p, o, 0, [0.04 * k + sw, o.shU - 0.15 * k, 0.27 * k], [-0.7, -0.5, -0.2]);
    B.addArm(items, p, o, 1, [0.08 * k + sw, o.hipU + 0.15 * k, 0.28 * k], [0.7, -0.5, -0.1]);
  };

  // ---- 旗（カラーガード）
  I.flag = function (items, p, o) {
    const k = o.h / 1.7;
    const sw = Math.sin(o.beat * Math.PI * 0.5 + p.seed) * 0.25 * k;
    const base = [0.12 * k, o.hipU - 0.15 * k, 0.25 * k];
    const top = [0.12 * k + sw, o.h + 0.9 * k, 0.3 * k];
    const col = p.flagCol || '#d7263d';
    const col2 = p.flagCol2 || '#ffffff';
    item(items, R.depth(0.1, o.h, 0.3) - 0.12, () => {
      B.line3(base, top, 0.03 * k, '#d9d9d9');
      // 布：波打つ四角
      const ctx = R.ctx;
      const N = 8;
      const t = performance.now() * 0.001;
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const q = i / N;
        const wv = Math.sin(t * 5 + q * 4 + p.seed) * 0.08 * q * k;
        pts.push([top[0] + q * 0.6 * k + wv * 0.6, top[1] - 0.02 - q * 0.04, top[2] - q * 0.45 * k + wv * 0.8]);
      }
      for (let i = N; i >= 0; i--) {
        const q = i / N;
        const wv = Math.sin(t * 5 + q * 4 + p.seed + 0.5) * 0.08 * q * k;
        pts.push([top[0] + q * 0.6 * k + wv * 0.6, top[1] - 0.5 * k - q * 0.06, top[2] - q * 0.45 * k + wv * 0.8]);
      }
      B.poly3(pts, col);
      // 帯
      const mid = [];
      for (let i = 0; i <= N; i++) {
        const q = i / N;
        const wv = Math.sin(t * 5 + q * 4 + p.seed + 0.25) * 0.08 * q * k;
        mid.push([top[0] + q * 0.6 * k + wv * 0.6, top[1] - 0.25 * k - q * 0.05, top[2] - q * 0.45 * k + wv * 0.8]);
      }
      B.tube3(mid, 0.1 * k, col2);
      ctx.lineCap = 'round';
    });
    B.addArm(items, p, o, 1, [base[0] + sw * 0.4, B.lerp(base[1], top[1], 0.35), B.lerp(base[2], top[2], 0.35)], [0.7, -0.5, -0.2]);
    B.addArm(items, p, o, 0, [base[0] + sw * 0.1, base[1] + 0.12, base[2]], [-0.7, -0.5, -0.2]);
  };
})();
