// 人物と犬の絵（手続きで描く）
(function () {
  'use strict';
  const B = window.B;
  const F = (B.fig = {});

  const KID = { hip: 0.39, torso: 0.25, neck: 0.03, headR: 0.135, sw: 0.125, hw: 0.115, hipW: 0.055, footX: 0.065, legW: 0.075, arm: 0.27, armW: 0.06 };
  const ADULT = { hip: 0.47, torso: 0.3, neck: 0.035, headR: 0.088, sw: 0.115, hw: 0.1, hipW: 0.045, footX: 0.055, legW: 0.06, arm: 0.36, armW: 0.05 };

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    if (k < 0) { r *= 1 + k; gg *= 1 + k; b *= 1 + k; }
    else { r += (255 - r) * k; gg += (255 - gg) * k; b += (255 - b) * k; }
    return `rgb(${r | 0},${gg | 0},${b | 0})`;
  }
  F.shade = shade;

  function shadow(g, w, jh) {
    const k = 1 - Math.min(1, jh / 150);
    g.fillStyle = `rgba(35,30,15,${0.32 * (0.35 + 0.65 * k)})`;
    g.beginPath();
    g.ellipse(0, 2, w * (0.55 + 0.45 * k), w * 0.2 * (0.55 + 0.45 * k), 0, 0, Math.PI * 2);
    g.fill();
  }

  function limb(g, pts, w, col) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
  }

  // 人：d = 見た目の定義、P = ポーズ
  F.human = function (g, x, y, sc, d, P) {
    const H = d.h, pr = d.kid ? KID : ADULT;
    g.save();
    g.translate(x, y);
    g.scale(sc, sc);
    shadow(g, H * 0.2, P.jh);
    g.translate(0, -P.jh);
    g.rotate(P.lean || 0);

    const tuck = P.tuck || 0;
    const hipY = -pr.hip * H + P.crouch * H * 0.11;
    const shY = hipY - pr.torso * H + Math.sin(P.breath) * H * 0.004;
    const neckY = shY - pr.neck * H;
    const r = pr.headR * H;
    const hcY = neckY - r * 0.88;
    const legW = pr.legW * H;

    // 足
    const legs = [-1, 1].map((s) => {
      const lift = P.walk != null ? Math.max(0, Math.sin(P.walk + (s > 0 ? Math.PI : 0))) * H * 0.07 : 0;
      const fy = -lift - tuck * H * 0.1;
      const fx = s * (pr.footX * H + P.crouch * H * 0.03);
      const hx = s * pr.hipW * H;
      const kx = (hx + fx) / 2 + s * (P.crouch * H * 0.06 + tuck * H * 0.04 + lift * 0.3);
      const ky = (hipY + fy) / 2 - tuck * H * 0.03;
      return { hx, fx, fy, kx, ky, s };
    });
    legs.forEach((L) => {
      limb(g, [[L.hx, hipY], [L.kx, L.ky], [L.fx, L.fy - legW * 0.3]], legW, d.legs);
      if (d.bottomType === 'pants') limb(g, [[L.hx, hipY], [L.kx, L.ky], [L.fx, L.fy - legW * 0.5]], legW * 1.12, d.bottom);
      if (d.bottomType === 'shorts') limb(g, [[L.hx, hipY], [B.lerp(L.hx, L.kx, 0.7), B.lerp(hipY, L.ky, 0.7)]], legW * 1.35, d.bottom);
      if (d.socks) limb(g, [[B.lerp(L.kx, L.fx, 0.55), B.lerp(L.ky, L.fy, 0.55)], [L.fx, L.fy - legW * 0.3]], legW * 1.02, d.socks);
      // くつ
      const sg = g.createLinearGradient(L.fx - legW, L.fy - legW, L.fx + legW, L.fy);
      sg.addColorStop(0, shade(d.shoes, 0.3));
      sg.addColorStop(1, shade(d.shoes, -0.25));
      g.fillStyle = sg;
      g.beginPath();
      g.ellipse(L.fx + L.s * legW * 0.12, L.fy - legW * 0.22, legW * 0.72, legW * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillRect(L.fx - legW * 0.6 + L.s * legW * 0.12, L.fy - legW * 0.06, legW * 1.2, legW * 0.1);
    });

    // 胴
    const sw = pr.sw * H, hw = pr.hw * H;
    const botY = hipY + (d.bottomType === 'pants' ? H * 0.02 : H * 0.03);
    g.beginPath();
    g.moveTo(-sw * 0.8, shY - H * 0.008);
    g.quadraticCurveTo(0, shY - H * 0.03, sw * 0.8, shY - H * 0.008);
    g.quadraticCurveTo(sw * 1.05, shY + H * 0.01, sw, shY + H * 0.05);
    g.lineTo(hw * (d.coat ? 1.25 : 1.05), botY);
    g.quadraticCurveTo(0, botY + H * 0.015, -hw * (d.coat ? 1.25 : 1.05), botY);
    g.lineTo(-sw, shY + H * 0.05);
    g.quadraticCurveTo(-sw * 1.05, shY + H * 0.01, -sw * 0.8, shY - H * 0.008);
    g.closePath();
    const tg = g.createLinearGradient(-sw, 0, sw, 0);
    tg.addColorStop(0, shade(d.top, 0.18));
    tg.addColorStop(0.55, d.top);
    tg.addColorStop(1, shade(d.top, -0.28));
    g.fillStyle = tg;
    g.fill();
    // 服の細部
    if (d.collar) {
      g.fillStyle = d.collar;
      g.beginPath(); g.ellipse(-sw * 0.28, shY + H * 0.008, sw * 0.32, H * 0.02, 0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(sw * 0.28, shY + H * 0.008, sw * 0.32, H * 0.02, -0.25, 0, Math.PI * 2); g.fill();
    }
    if (d.pocket) {
      g.fillStyle = shade(d.top, -0.15);
      g.beginPath(); g.ellipse(0, hipY - H * 0.035, sw * 0.55, H * 0.03, 0, 0, Math.PI * 2); g.fill();
    }
    if (d.coat) {
      g.strokeStyle = shade(d.top, -0.3); g.lineWidth = H * 0.004;
      g.beginPath(); g.moveTo(0, shY + H * 0.01); g.lineTo(0, botY); g.stroke();
      g.fillStyle = shade(d.top, -0.45);
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(H * 0.012, shY + H * (0.05 + k * 0.07), H * 0.006, 0, 7); g.fill(); }
    }
    if (d.stripes) {
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = H * 0.008;
      for (let k = 1; k < 4; k++) { const yy = shY + (hipY - shY) * k / 4; g.beginPath(); g.moveTo(-sw * 0.95, yy); g.lineTo(sw * 0.95, yy); g.stroke(); }
    }
    if (d.bottomType === 'skirt') {
      const top = hipY - H * 0.035, bot = hipY + H * 0.12;
      g.beginPath();
      g.moveTo(-hw * 1.0, top); g.lineTo(hw * 1.0, top);
      g.lineTo(hw * 1.55, bot); g.quadraticCurveTo(0, bot + H * 0.02, -hw * 1.55, bot);
      g.closePath();
      const kg = g.createLinearGradient(-hw * 1.5, 0, hw * 1.5, 0);
      kg.addColorStop(0, shade(d.bottom, 0.2)); kg.addColorStop(1, shade(d.bottom, -0.3));
      g.fillStyle = kg; g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = H * 0.004;
      for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(k * hw * 0.35, top + H * 0.01); g.lineTo(k * hw * 0.55, bot); g.stroke(); }
    }

    // うで
    [-1, 1].forEach((s) => {
      let a = B.lerp(0.2, 2.7, P.armUp);
      let bend = 0.25 * (1 - P.armUp) - 0.15 * P.armUp;
      if (s > 0 && P.wave != null) { a = 2.45 + Math.sin(P.wave) * 0.32; bend = -0.5 + Math.sin(P.wave + 0.8) * 0.2; }
      if (P.walk != null && P.armUp < 0.1 && P.wave == null) a += Math.sin(P.walk + (s > 0 ? 0 : Math.PI)) * 0.25;
      const la = pr.arm * H * 0.5;
      const sx = s * sw * 0.9, sy = shY + H * 0.025;
      const ex = sx + s * Math.sin(a) * la, ey = sy + Math.cos(a) * la;
      const a2 = a + bend;
      const hx = ex + s * Math.sin(a2) * la, hy = ey + Math.cos(a2) * la;
      limb(g, [[sx, sy], [ex, ey], [hx, hy]], pr.armW * H, shade(d.top, s > 0 ? -0.12 : 0.05));
      g.fillStyle = d.skin;
      g.beginPath(); g.arc(hx, hy, pr.armW * H * 0.62, 0, Math.PI * 2); g.fill();
    });

    // 首
    g.fillStyle = shade(d.skin, -0.1);
    g.fillRect(-r * 0.22, neckY - r * 0.2, r * 0.44, r * 0.35);

    head(g, d, r, hcY, P);
    g.restore();
  };

  function head(g, d, r, cy, P) {
    const hair = d.hair;
    const swing = P.hairSwing || 0;
    // うしろ髪（ポニーテール・ふたつ結び）
    if (d.style === 'pony') {
      g.save();
      g.translate(r * 0.55, cy - r * 0.55);
      g.rotate(0.5 + swing * 0.6);
      g.fillStyle = shade(hair, -0.1);
      g.beginPath(); g.ellipse(r * 0.15, r * 0.65, r * 0.28, r * 0.75, 0.1, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    if (d.style === 'pig') {
      [-1, 1].forEach((s) => {
        g.save();
        g.translate(s * r * 0.92, cy - r * 0.12);
        g.rotate(s * (0.5 + swing * 0.7));
        g.fillStyle = hair;
        g.beginPath(); g.ellipse(0, r * 0.42, r * 0.22, r * 0.45, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.beginPath(); g.ellipse(-r * 0.06, r * 0.32, r * 0.06, r * 0.25, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#e03550';
        g.beginPath(); g.arc(0, 0, r * 0.13, 0, Math.PI * 2); g.fill();
        g.restore();
      });
    }
    // 耳
    g.fillStyle = shade(d.skin, -0.06);
    [-1, 1].forEach((s) => { g.beginPath(); g.ellipse(s * r * 0.98, cy + r * 0.08, r * 0.16, r * 0.22, 0, 0, Math.PI * 2); g.fill(); });
    // 顔
    const fg = g.createRadialGradient(-r * 0.3, cy - r * 0.35, r * 0.1, 0, cy, r * 1.05);
    fg.addColorStop(0, shade(d.skin, 0.25));
    fg.addColorStop(0.7, d.skin);
    fg.addColorStop(1, shade(d.skin, -0.12));
    g.fillStyle = fg;
    g.beginPath(); g.ellipse(0, cy, r, r * (d.kid ? 0.97 : 1.08), 0, 0, Math.PI * 2); g.fill();

    // 前髪
    const side = d.style === 'pig' ? 0.45 : d.style === 'pony' ? 0.3 : 0.05;
    g.fillStyle = hair;
    g.beginPath();
    g.moveTo(-r * 1.04, cy + r * side);
    g.bezierCurveTo(-r * 1.2, cy - r * 1.35, r * 1.2, cy - r * 1.35, r * 1.04, cy + r * side);
    if (d.style === 'short' && !d.kid) {
      g.quadraticCurveTo(r * 0.9, cy - r * 0.45, r * 0.4, cy - r * 0.55);
      g.quadraticCurveTo(-r * 0.4, cy - r * 0.7, -r * 1.04, cy + r * side);
    } else if (d.style === 'pony') {
      g.quadraticCurveTo(r * 0.85, cy - r * 0.2, r * 0.2, cy - r * 0.42);
      g.quadraticCurveTo(-r * 0.5, cy - r * 0.55, -r * 0.85, cy - r * 0.05);
      g.lineTo(-r * 1.04, cy + r * side);
    } else {
      g.quadraticCurveTo(r * 0.82, cy - r * 0.3, r * 0.48, cy - r * 0.3);
      g.quadraticCurveTo(r * 0.22, cy - r * 0.2, 0, cy - r * 0.36);
      g.quadraticCurveTo(-r * 0.24, cy - r * 0.2, -r * 0.5, cy - r * 0.32);
      g.quadraticCurveTo(-r * 0.85, cy - r * 0.28, -r * 1.04, cy + r * side);
    }
    g.fill();
    // 髪のつや
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = r * 0.1;
    g.beginPath(); g.arc(0, cy - r * 0.15, r * 0.78, Math.PI * 1.15, Math.PI * 1.45); g.stroke();

    if (d.hat) {
      // 黄色い通園帽
      const hg = g.createLinearGradient(-r, cy - r * 1.3, r, cy);
      hg.addColorStop(0, '#ffe066'); hg.addColorStop(1, '#d9a514');
      g.fillStyle = hg;
      g.beginPath();
      g.moveTo(-r * 1.0, cy - r * 0.25);
      g.bezierCurveTo(-r * 1.05, cy - r * 1.45, r * 1.05, cy - r * 1.45, r * 1.0, cy - r * 0.25);
      g.closePath(); g.fill();
      g.fillStyle = '#e8b81e';
      g.beginPath(); g.ellipse(0, cy - r * 0.27, r * 1.32, r * 0.2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.ellipse(-r * 0.4, cy - r * 0.85, r * 0.25, r * 0.12, -0.4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(40,40,40,0.6)'; g.lineWidth = r * 0.04;
      g.beginPath(); g.moveTo(-r * 0.95, cy - r * 0.2); g.quadraticCurveTo(0, cy + r * 1.25, r * 0.95, cy - r * 0.2); g.stroke();
    }

    // 目
    const ey = cy + r * 0.1, ex = r * 0.36;
    const erx = r * (d.kid ? 0.105 : 0.085), ery = r * (d.kid ? 0.145 : 0.11);
    if (P.blink) {
      g.strokeStyle = '#2a1a12'; g.lineWidth = r * 0.06; g.lineCap = 'round';
      [-1, 1].forEach((s) => { g.beginPath(); g.arc(s * ex, ey - ery * 0.2, erx * 1.1, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); });
    } else {
      [-1, 1].forEach((s) => {
        g.fillStyle = '#21150f';
        g.beginPath(); g.ellipse(s * ex, ey, erx, ery, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.beginPath(); g.arc(s * ex - erx * 0.3, ey - ery * 0.35, erx * 0.38, 0, Math.PI * 2); g.fill();
      });
    }
    // まゆ
    g.strokeStyle = shade(hair, 0.1); g.lineWidth = r * 0.05; g.lineCap = 'round';
    [-1, 1].forEach((s) => {
      g.beginPath(); g.moveTo(s * (ex - r * 0.13), ey - r * 0.3 - P.mouth * r * 0.05); g.lineTo(s * (ex + r * 0.12), ey - r * 0.33 - P.mouth * r * 0.05); g.stroke();
    });
    // ほっぺ
    g.fillStyle = 'rgba(240,110,110,0.28)';
    [-1, 1].forEach((s) => { g.beginPath(); g.ellipse(s * r * 0.58, cy + r * 0.36, r * 0.17, r * 0.11, 0, 0, Math.PI * 2); g.fill(); });
    // 鼻
    g.strokeStyle = shade(d.skin, -0.25); g.lineWidth = r * 0.04;
    g.beginPath(); g.arc(0, cy + r * 0.28, r * 0.06, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    // 口
    const my = cy + r * 0.45;
    if (P.mouth > 0.2) {
      const dep = r * 0.25 * P.mouth;
      g.fillStyle = '#8c2b2b';
      g.beginPath();
      g.moveTo(-r * 0.2, my);
      g.quadraticCurveTo(0, my - r * 0.04, r * 0.2, my);
      g.quadraticCurveTo(r * 0.18, my + dep * 1.4, 0, my + dep * 1.4);
      g.quadraticCurveTo(-r * 0.18, my + dep * 1.4, -r * 0.2, my);
      g.fill();
      g.fillStyle = '#e8828a';
      g.beginPath(); g.ellipse(0, my + dep * 1.05, r * 0.1, dep * 0.35, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.strokeStyle = '#7a3030'; g.lineWidth = r * 0.05;
      g.beginPath(); g.arc(0, my - r * 0.12, r * 0.18, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    }
  }

  // 柴犬（横向き）
  F.dog = function (g, x, y, sc, P, dir) {
    const H = 120;
    g.save();
    g.translate(x, y);
    g.scale(sc, sc);
    shadow(g, H * 0.42, P.jh);
    g.translate(0, -P.jh);
    g.scale(dir, 1);
    g.rotate(P.tilt || 0);
    const fur = '#cf8a46', furD = '#a9682e', cream = '#f6e6c8';
    const by = -H * 0.5 + P.crouch * H * 0.08;
    const tuck = P.tuck || 0;
    // 足（奥 → 手前）
    const legPos = [[-0.3, 0], [0.24, 0], [-0.22, 1], [0.32, 1]];
    legPos.forEach(([lx, near], i) => {
      let sw = P.walk != null ? Math.sin(P.walk + i * Math.PI * 0.5 + (i % 2) * Math.PI) * 0.35 : 0;
      sw += (lx < 0 ? 0.6 : -0.6) * tuck;
      const x0 = lx * H, y0 = by + H * 0.12;
      const len = H * 0.4 - P.crouch * H * 0.08;
      const x1 = x0 + Math.sin(sw) * len, y1 = y0 + Math.cos(sw) * len;
      limb(g, [[x0, y0], [x1, y1]], H * 0.09, near ? fur : furD);
      g.fillStyle = cream;
      g.beginPath(); g.ellipse(x1 + H * 0.02, y1, H * 0.055, H * 0.035, 0, 0, Math.PI * 2); g.fill();
    });
    // しっぽ（くるん）
    g.save();
    g.translate(-H * 0.4, by - H * 0.12);
    g.rotate(Math.sin(P.wag) * 0.35);
    g.strokeStyle = fur; g.lineWidth = H * 0.1; g.lineCap = 'round';
    g.beginPath(); g.arc(H * 0.05, -H * 0.1, H * 0.1, Math.PI * 0.6, Math.PI * 2.2); g.stroke();
    g.strokeStyle = cream; g.lineWidth = H * 0.04;
    g.beginPath(); g.arc(H * 0.05, -H * 0.1, H * 0.1, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.restore();
    // 胴
    const bg = g.createLinearGradient(0, by - H * 0.2, 0, by + H * 0.2);
    bg.addColorStop(0, shade(fur, 0.15)); bg.addColorStop(0.6, fur); bg.addColorStop(1, furD);
    g.fillStyle = bg;
    g.beginPath(); g.ellipse(0, by, H * 0.42, H * 0.19, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = cream;
    g.beginPath(); g.ellipse(H * 0.12, by + H * 0.1, H * 0.25, H * 0.08, 0, 0, Math.PI * 2); g.fill();
    // 首輪
    g.strokeStyle = '#d6303a'; g.lineWidth = H * 0.045;
    g.beginPath(); g.moveTo(H * 0.27, by - H * 0.2); g.lineTo(H * 0.36, by + H * 0.02); g.stroke();
    g.fillStyle = '#f2c230'; g.beginPath(); g.arc(H * 0.36, by + H * 0.05, H * 0.03, 0, 7); g.fill();
    // 頭
    const hx = H * 0.42, hy = by - H * 0.27;
    g.save();
    g.translate(hx, hy);
    g.rotate(P.headTilt || 0);
    // 耳
    g.fillStyle = furD;
    [[-0.12, 0], [0.06, 1]].forEach(([ox, k]) => {
      g.fillStyle = k ? fur : furD;
      g.beginPath(); g.moveTo(H * (ox - 0.07), -H * 0.1); g.lineTo(H * (ox + 0.01), -H * 0.27); g.lineTo(H * (ox + 0.09), -H * 0.1); g.fill();
    });
    g.fillStyle = fur;
    g.beginPath(); g.arc(0, 0, H * 0.16, 0, Math.PI * 2); g.fill();
    // 鼻づら
    g.fillStyle = cream;
    g.beginPath(); g.ellipse(H * 0.14, H * 0.05, H * 0.13, H * 0.085, 0.1, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(H * 0.02, H * 0.08, H * 0.1, H * 0.07, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1d1512';
    g.beginPath(); g.ellipse(H * 0.26, H * 0.02, H * 0.035, H * 0.028, 0, 0, Math.PI * 2); g.fill();
    // 目
    if (P.blink) {
      g.strokeStyle = '#1d1512'; g.lineWidth = H * 0.015;
      g.beginPath(); g.arc(H * 0.06, -H * 0.03, H * 0.025, 0.1, Math.PI - 0.1); g.stroke();
    } else {
      g.fillStyle = '#1d1512';
      g.beginPath(); g.arc(H * 0.06, -H * 0.03, H * 0.027, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(H * 0.052, -H * 0.04, H * 0.009, 0, Math.PI * 2); g.fill();
    }
    // 口（うれしいと舌）
    if (P.mouth > 0.2) {
      g.fillStyle = '#6b2626';
      g.beginPath(); g.ellipse(H * 0.17, H * 0.11, H * 0.06, H * 0.035 * P.mouth + H * 0.01, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ea7d88';
      g.beginPath(); g.ellipse(H * 0.16, H * 0.14, H * 0.035, H * 0.04 * P.mouth, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.strokeStyle = '#3a2a22'; g.lineWidth = H * 0.012;
      g.beginPath(); g.moveTo(H * 0.24, H * 0.06); g.quadraticCurveTo(H * 0.18, H * 0.12, H * 0.1, H * 0.08); g.stroke();
    }
    g.restore();
    g.restore();
  };
})();
