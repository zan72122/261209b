'use strict';
// 人物：局所3Dリグ（右r・上u・前fw）を画面へ線形写像して描く
(function () {
  const B = window.B, cam = B.cam;
  const J = new Float64Array(6);
  const P0 = [0, 0, 0, 0];

  const SKIN = [[247, 214, 186], [236, 196, 160], [222, 178, 140], [198, 150, 110], [160, 112, 80]];
  const HAIR = ['#1d1612', '#2a1d15', '#3b2a1e', '#1a1a1a', '#5a3b22', '#7a5230', '#2b2420'];
  const SHIRT = ['#e85d5d', '#f2b134', '#4a90d9', '#5bb381', '#f07fb0', '#ffffff', '#8c6bd6', '#ff8a3d', '#3c4f7a', '#d9534f', '#74c7d8', '#f5e05a', '#9acd32', '#e0e0e0'];
  const PANTS = ['#3b5a85', '#2e3d58', '#4a4a4a', '#b49a6e', '#6b4f3a', '#24303f', '#7b8a99'];
  const SKIRT = ['#e86d8a', '#4a6fb5', '#f2c14e', '#7a4ca0', '#3a8a6a', '#d94f3d'];

  // 楽器の種類
  B.INST = ['bassdrum', 'snare', 'tuba', 'trumpet', 'cymbals', 'glock', 'trombone', 'clarinet', 'flute', 'sax', 'flag'];

  B.makeLook = function (opt) {
    opt = opt || {};
    const kid = opt.kid !== undefined ? opt.kid : B.rnd() < 0.45;
    const h = kid ? B.rr(1.05, 1.32) : B.rr(1.55, 1.82);
    const girl = B.rnd() < 0.5;
    const look = {
      h,
      kid,
      skin: B.pick(SKIN),
      hair: B.pick(HAIR),
      hairStyle: girl ? B.pick(['long', 'pony', 'bob', 'twin']) : B.pick(['short', 'short', 'bob']),
      shirt: B.hex2rgb(B.pick(SHIRT)),
      pants: B.hex2rgb(B.pick(PANTS)),
      skirt: girl && B.rnd() < 0.55 ? B.hex2rgb(B.pick(SKIRT)) : null,
      shoes: B.pick(['#222222', '#ffffff', '#6b3e26', '#d23c3c', '#2f4f8f']),
      hat: kid && B.rnd() < 0.35 ? 'yellow' : B.rnd() < 0.18 ? 'cap' : null,
      capCol: B.pick(['#d23c3c', '#2f4f8f', '#2a7a4a', '#222']),
      band: false,
    };
    if (opt.band) {
      look.band = true;
      look.shirt = [176, 28, 40];
      look.pants = [244, 244, 240];
      look.skirt = null;
      look.shoes = '#111';
      look.hat = 'shako';
      look.h = opt.h || 1.74;
      look.kid = false;
    }
    return look;
  };

  // IK: 2関節。s=肩/腰, t=目標, l1,l2, hint=曲げる方向
  function ik(s, t, l1, l2, hint, out) {
    let dx = t[0] - s[0], dy = t[1] - s[1], dz = t[2] - s[2];
    let d = Math.hypot(dx, dy, dz) || 1e-4;
    const maxd = (l1 + l2) * 0.999;
    if (d > maxd) {
      dx *= maxd / d;
      dy *= maxd / d;
      dz *= maxd / d;
      d = maxd;
    }
    const ux = dx / d, uy = dy / d, uz = dz / d;
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    // hint を u に直交化
    const hd = hint[0] * ux + hint[1] * uy + hint[2] * uz;
    let px = hint[0] - hd * ux, py = hint[1] - hd * uy, pz = hint[2] - hd * uz;
    const pl = Math.hypot(px, py, pz) || 1;
    px /= pl;
    py /= pl;
    pz /= pl;
    out[0] = s[0] + ux * a + px * hh;
    out[1] = s[1] + uy * a + py * hh;
    out[2] = s[2] + uz * a + pz * hh;
    out[3] = s[0] + dx;
    out[4] = s[1] + dy;
    out[5] = s[2] + dz;
    return out;
  }

  // 描画コンテキスト（1人ぶんの写像）
  const R = (B.rig = {
    ax: 0, ay: 0, L: new Float64Array(6), dR: 0, dU: 0, dF: 0, s: 1, ctx: null,
    // 局所点 → 画面
    x(r, u, f) {
      return this.ax + this.L[0] * r + this.L[1] * u + this.L[2] * f;
    },
    y(r, u, f) {
      return this.ay + this.L[3] * r + this.L[4] * u + this.L[5] * f;
    },
    depth(r, u, f) {
      return this.dR * r + this.dU * u + this.dF * f;
    },
  });

  function setRig(ctx, X, Y, Z, th) {
    B.jacobian(X, Y, Z, J);
    B.proj(X, Y, Z, P0);
    const c = Math.cos(th), s = Math.sin(th);
    // right=(c,0,-s), up=(0,1,0), fwd=(s,0,c)
    const L = R.L;
    L[0] = J[0] * c - J[2] * s;
    L[1] = J[1];
    L[2] = J[0] * s + J[2] * c;
    L[3] = J[3] * c - J[5] * s;
    L[4] = J[4];
    L[5] = J[3] * s + J[5] * c;
    R.ax = P0[0];
    R.ay = P0[1];
    R.s = P0[3];
    R.ctx = ctx;
    R.dR = -s * cam.cosp;
    R.dU = -cam.sinp;
    R.dF = c * cam.cosp;
  }
  B.setRig = setRig;

  // ---- 描画プリミティブ
  B.line3 = function (a, b, w, col) {
    const ctx = R.ctx;
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(0.8, w * R.s);
    ctx.beginPath();
    ctx.moveTo(R.x(a[0], a[1], a[2]), R.y(a[0], a[1], a[2]));
    ctx.lineTo(R.x(b[0], b[1], b[2]), R.y(b[0], b[1], b[2]));
    ctx.stroke();
  };
  B.poly3 = function (pts, col) {
    const ctx = R.ctx;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const x = R.x(p[0], p[1], p[2]), y = R.y(p[0], p[1], p[2]);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    if (col) {
      ctx.fillStyle = col;
      ctx.fill();
    }
  };
  // 円盤（中心c・法線n・半径r）のパス。表向き(カメラ側)なら true を返す
  B.disc3 = function (c, n, r) {
    const ctx = R.ctx;
    // 面内の軸
    let ax, ay, az;
    if (Math.abs(n[1]) < 0.9) {
      // a = n × up
      ax = -n[2];
      ay = 0;
      az = n[0];
    } else {
      ax = 1;
      ay = 0;
      az = 0;
    }
    let l = Math.hypot(ax, ay, az) || 1;
    ax /= l;
    ay /= l;
    az /= l;
    // b = n × a
    const bx = n[1] * az - n[2] * ay, by = n[2] * ax - n[0] * az, bz = n[0] * ay - n[1] * ax;
    const L = R.L;
    const ma = L[0] * ax + L[1] * ay + L[2] * az, mb = L[3] * ax + L[4] * ay + L[5] * az;
    const na = L[0] * bx + L[1] * by + L[2] * bz, nb = L[3] * bx + L[4] * by + L[5] * bz;
    const cx = R.x(c[0], c[1], c[2]), cy = R.y(c[0], c[1], c[2]);
    ctx.beginPath();
    ctx.ellipse; // noop
    // 楕円を 24 分割で
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * B.TAU, co = Math.cos(t) * r, si = Math.sin(t) * r;
      const x = cx + ma * co + na * si, y = cy + mb * co + nb * si;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    return R.depth(n[0], n[1], n[2]) < 0;
  };
  // 円柱（両端 a,b・半径 r）
  B.cyl3 = function (a, b, r, side, capCol, capCol2) {
    const ctx = R.ctx;
    const n = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ln = Math.hypot(n[0], n[1], n[2]) || 1;
    n[0] /= ln;
    n[1] /= ln;
    n[2] /= ln;
    const frontB = R.depth(n[0], n[1], n[2]) < 0; // b側の面がカメラ向き
    // 側面：画面上で軸に直角な方向へ r の幅（近似）
    const sxA = R.x(a[0], a[1], a[2]), syA = R.y(a[0], a[1], a[2]);
    const sxB = R.x(b[0], b[1], b[2]), syB = R.y(b[0], b[1], b[2]);
    let px = -(syB - syA), py = sxB - sxA;
    const pl = Math.hypot(px, py);
    const rs = r * R.s;
    if (pl > 0.01) {
      px = (px / pl) * rs;
      py = (py / pl) * rs;
      ctx.beginPath();
      ctx.moveTo(sxA + px, syA + py);
      ctx.lineTo(sxB + px, syB + py);
      ctx.lineTo(sxB - px, syB - py);
      ctx.lineTo(sxA - px, syA - py);
      ctx.closePath();
      if (typeof side === 'string') ctx.fillStyle = side;
      else {
        const g = ctx.createLinearGradient(sxA + px, syA + py, sxA - px, syA - py);
        g.addColorStop(0, side[0]);
        g.addColorStop(0.35, side[1]);
        g.addColorStop(1, side[2]);
        ctx.fillStyle = g;
      }
      ctx.fill();
    }
    // 見える方の端
    if (frontB) {
      B.disc3(b, n, r);
    } else {
      B.disc3(a, [-n[0], -n[1], -n[2]], r);
    }
    ctx.fillStyle = capCol;
    ctx.fill();
    if (capCol2) {
      ctx.strokeStyle = capCol2;
      ctx.lineWidth = Math.max(1, 0.025 * R.s);
      ctx.stroke();
    }
  };

  // 金属管（真鍮など）
  B.tube3 = function (pts, w, col, hi) {
    const ctx = R.ctx;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const x = R.x(p[0], p[1], p[2]), y = R.y(p[0], p[1], p[2]);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1, w * R.s);
    ctx.stroke();
    if (hi && R.s > 26) {
      ctx.save();
      ctx.translate(-w * R.s * 0.22, -w * R.s * 0.22);
      ctx.strokeStyle = hi;
      ctx.lineWidth = Math.max(0.6, w * R.s * 0.3);
      ctx.stroke();
      ctx.restore();
    }
  };

  // ---- 人物
  // p: {x,z,th, look, inst, phase(拍), moving(歩幅), lift, bounce, play}
  const items = [];
  const tmp = new Float64Array(6);
  B.drawPerson = function (ctx, p, beat, time) {
    const lk = p.look;
    const h = lk.h;
    const kf = lk.kid ? 1 : 0;
    const hop = p.hop || 0;
    // 足並み：2拍で一周（左→右）
    const ph = beat + p.offset;
    const step = ((ph % 2) + 2) % 2;
    const lifting = step < 1 ? 0 : 1; // 0=左足を上げる
    const lt = step % 1;
    const liftAmt = (p.march ? 0.16 + 0.04 * kf : 0.05) * h / 1.7;
    const lift = Math.pow(Math.sin(Math.PI * lt), 1.3) * liftAmt;
    const stride = p.stride || 0;
    const bob = -Math.abs(Math.cos(Math.PI * lt)) * 0.025 * h + hop;
    setRig(ctx, p.x, 0, p.z, p.th);

    const hipU = h * (0.5 - 0.04 * kf) + bob;
    const headR = h * (0.068 + 0.022 * kf);
    const neckU = h - headR * 2 - 0.01 + bob;
    const shU = neckU - 0.03 * h;
    const shW = h * (0.12 - 0.015 * kf);
    const hipW = h * 0.07;
    const legL = hipU - 0.04;
    const swayR = Math.sin(Math.PI * step) * 0.012 * h * (p.march ? 1 : 0.4);

    items.length = 0;
    // 脚
    for (let side = 0; side < 2; side++) {
      const sg = side === 0 ? -1 : 1;
      const up = side === lifting;
      // 足の前後位置
      let ff;
      if (up) ff = -stride / 2 + stride * B.smooth(lt);
      else ff = stride / 2 - stride * lt;
      const fu = up ? lift : 0;
      const hip = [sg * hipW + swayR, hipU, 0];
      const foot = [sg * hipW * 0.9, 0.06 + fu, ff + (up ? fu * 0.4 : 0)];
      ik(hip, foot, legL * 0.52, legL * 0.5, [0, 0, 1], tmp);
      const knee = [tmp[0], tmp[1], tmp[2]];
      const ft = [tmp[3], tmp[4], tmp[5]];
      items.push({ d: R.depth(hip[0], knee[1], knee[2]) + 0.01, f: drawLeg, a: [hip, knee, ft, side] });
    }
    // 胴
    items.push({ d: 0, f: drawTorso, a: [hipU, shU, shW, hipW, swayR] });
    // 頭
    items.push({ d: R.depth(0, neckU + headR, 0.02) - 0.02, f: drawHead, a: [neckU, headR] });
    // 楽器と腕
    const I = B.instruments[p.inst];
    if (I) I(items, p, { h, shU, shW, neckU, headR, hipU, beat, time, bob, ph });
    items.sort((a, b) => b.d - a.d);
    for (const it of items) it.f(ctx, p, it.a, time, beat);
  };

  function drawLeg(ctx, p, a) {
    const [hip, knee, ft, side] = a;
    const lk = p.look;
    const pc = lk.band ? B.shade(lk.pants, side ? 0.88 : 1) : B.shade(lk.pants, side ? 0.85 : 1);
    ctx.lineCap = 'round';
    const w = lk.h * 0.075;
    B.line3(hip, knee, w, pc);
    if (lk.skirt) B.line3(knee, ft, w * 0.75, B.shade(lk.skin, 0.95));
    else B.line3(knee, ft, w * 0.92, pc);
    // くつ
    B.line3([ft[0], ft[1] - 0.02, ft[2] - 0.04], [ft[0], ft[1] - 0.03, ft[2] + 0.12], w * 0.95, lk.shoes);
  }

  function drawTorso(ctx, p, a) {
    const [hipU, shU, shW, hipW, sw] = a;
    const lk = p.look;
    const ctxs = R.ctx;
    const pts = [
      [-shW + sw, shU, 0], [shW + sw, shU, 0], [hipW * 1.25 + sw, hipU - 0.02, 0], [-hipW * 1.25 + sw, hipU - 0.02, 0],
    ];
    ctxs.lineJoin = 'round';
    B.poly3(pts, null);
    const xl = R.x(-shW, shU, 0), xr = R.x(shW, shU, 0);
    let g;
    if (Math.abs(xr - xl) > 2 && R.s > 28) {
      g = ctxs.createLinearGradient(Math.min(xl, xr), 0, Math.max(xl, xr), 0);
      g.addColorStop(0, B.shade(lk.shirt, 1.08));
      g.addColorStop(1, B.shade(lk.shirt, 0.72));
    } else g = B.shade(lk.shirt, 0.9);
    ctxs.fillStyle = g;
    ctxs.fill();
    ctxs.strokeStyle = g;
    ctxs.lineWidth = Math.max(1, lk.h * 0.11 * R.s);
    ctxs.stroke();
    // スカート
    if (lk.skirt) {
      B.poly3([
        [-hipW * 1.4 + sw, hipU + 0.03, 0], [hipW * 1.4 + sw, hipU + 0.03, 0],
        [hipW * 2.3 + sw, hipU - lk.h * 0.2, 0.02], [-hipW * 2.3 + sw, hipU - lk.h * 0.2, 0.02],
      ], B.shade(lk.skirt, 1));
      ctxs.strokeStyle = B.shade(lk.skirt, 0.85);
      ctxs.lineWidth = Math.max(1, lk.h * 0.07 * R.s);
      ctxs.stroke();
    }
    // 制服：白い肩ひも・金ボタン
    if (lk.band && R.depth(0, 0, 1) < 0.2 && R.s > 10) {
      B.line3([-shW * 0.8, shU, 0.07], [hipW, hipU + 0.05, 0.07], 0.05, '#f4f1ea');
      B.line3([shW * 0.8, shU, 0.07], [-hipW, hipU + 0.05, 0.07], 0.05, '#f4f1ea');
      ctxs.fillStyle = '#e8c252';
      for (let i = 0; i < 3; i++) {
        const u = B.lerp(shU - 0.05, hipU + 0.08, i / 2);
        ctxs.beginPath();
        ctxs.arc(R.x(0, u, 0.1), R.y(0, u, 0.1), Math.max(0.8, 0.018 * R.s), 0, B.TAU);
        ctxs.fill();
      }
    }
  }

  function drawHead(ctx, p, a) {
    const [neckU, r] = a;
    const lk = p.look;
    const cU = neckU + r;
    const cx = R.x(0, cU, 0), cy = R.y(0, cU, 0);
    const rs = r * R.s * 1.05;
    // 首
    B.line3([0, neckU - 0.06, 0], [0, cU, 0], r * 0.8, B.shade(lk.skin, 0.88));
    // 顔の向き（画面上の前方ベクトル）
    const fx = R.L[0] * 0 + R.L[2], fy = R.L[5];
    const toward = -R.dF / cam.cosp; // 1=カメラ向き, -1=背中
    const fl = Math.hypot(fx, fy) || 1;
    const ofx = (fx / fl) * rs, ofy = (fy / fl) * rs;
    const facing = B.clamp(toward * 0.5 + 0.5, 0, 1);
    // 髪（後ろ側）
    const hairBack = lk.hairStyle === 'long' || lk.hairStyle === 'twin' || lk.hairStyle === 'pony';
    ctx.fillStyle = lk.hair;
    if (hairBack && toward < 0.6) {
      ctx.beginPath();
      ctx.ellipse(cx - ofx * 0.3, cy + rs * 0.5, rs * 0.9, rs * 1.1, 0, 0, B.TAU);
      ctx.fill();
    }
    // 頭
    if (!lk.skinC) {
      lk.skinC = B.shade(lk.skin, 0.9);
      lk.skinH = B.shade(lk.skin, 1.08);
    }
    ctx.fillStyle = lk.skinC;
    ctx.beginPath();
    ctx.arc(cx, cy, rs, 0, B.TAU);
    ctx.fill();
    ctx.fillStyle = lk.skinH;
    ctx.beginPath();
    ctx.arc(cx - rs * 0.12, cy - rs * 0.12, rs * 0.8, 0, B.TAU);
    ctx.fill();
    // 髪（上と後ろ）
    ctx.fillStyle = lk.hair;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rs * 1.04, 0, B.TAU);
    ctx.clip();
    ctx.beginPath();
    const back = 1 - facing; // 背中向きほど髪が多く見える
    ctx.ellipse(cx - ofx * (0.55 * facing), cy - rs * (0.45 + 0.6 * back) - ofy * 0.2, rs * 1.15, rs * (0.85 + back * 0.9), 0, 0, B.TAU);
    ctx.fill();
    ctx.restore();
    if (lk.hairStyle === 'twin' && R.s > 12) {
      const rx = R.L[0] * rs * 0.9 / Math.max(0.01, R.s) * 0.9 / 0.9;
      ctx.beginPath();
      ctx.arc(cx + R.L[0] / R.s * rs * 1.05, cy + rs * 0.2, rs * 0.38, 0, B.TAU);
      ctx.arc(cx - R.L[0] / R.s * rs * 1.05, cy + rs * 0.2, rs * 0.38, 0, B.TAU);
      ctx.fill();
    }
    // 顔
    if (toward > -0.25 && R.s > 9) {
      const ex = R.L[0] / R.s * rs * 0.36, ey = R.L[3] / R.s * rs * 0.36;
      const fcx = cx + ofx * 0.35 * (1 - facing * 0.6), fcy = cy + rs * 0.12;
      ctx.fillStyle = '#2a1d18';
      const er = Math.max(0.7, rs * 0.11);
      const blink = (Math.sin(p.seed * 7 + performance.now() * 0.0011) > 0.985) ? 0.2 : 1;
      ctx.beginPath();
      ctx.ellipse(fcx - ex, fcy - ey, er, er * blink, 0, 0, B.TAU);
      ctx.ellipse(fcx + ex, fcy + ey, er, er * blink, 0, 0, B.TAU);
      ctx.fill();
      if (R.s > 16) {
        ctx.fillStyle = 'rgba(240,120,120,0.35)';
        ctx.beginPath();
        ctx.arc(fcx - ex * 1.5, fcy + rs * 0.3, rs * 0.16, 0, B.TAU);
        ctx.arc(fcx + ex * 1.5, fcy + rs * 0.3, rs * 0.16, 0, B.TAU);
        ctx.fill();
        if (!p.mouthBusy && R.s > 26) {
          ctx.strokeStyle = '#8a3a30';
          ctx.lineWidth = Math.max(0.7, rs * 0.07);
          ctx.beginPath();
          ctx.arc(fcx, fcy + rs * 0.3, rs * 0.2, 0.2 * Math.PI, 0.8 * Math.PI);
          ctx.stroke();
        }
      }
    }
    // 帽子
    if (lk.hat === 'yellow') {
      ctx.fillStyle = '#f5cf1f';
      ctx.beginPath();
      ctx.ellipse(cx, cy - rs * 0.35, rs * 1.45, rs * 0.45, 0, 0, B.TAU);
      ctx.fill();
      ctx.fillStyle = '#ffdc3a';
      ctx.beginPath();
      ctx.ellipse(cx, cy - rs * 0.55, rs * 1.0, rs * 0.85, 0, Math.PI, B.TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx - rs * 0.35, cy - rs * 1.0, rs * 0.35, rs * 0.18, -0.3, 0, B.TAU);
      ctx.fill();
    } else if (lk.hat === 'cap') {
      ctx.fillStyle = lk.capCol;
      ctx.beginPath();
      ctx.ellipse(cx, cy - rs * 0.45, rs * 1.02, rs * 0.75, 0, Math.PI, B.TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + ofx * 0.75, cy - rs * 0.45 + ofy * 0.4, rs * 0.75, rs * 0.25, 0, 0, B.TAU);
      ctx.fill();
    } else if (lk.hat === 'shako') {
      // 筒形の帽子と白い羽根飾り
      const top = neckU + r * 2 + 0.24;
      B.cyl3([0, cU + r * 0.3, 0], [0, top, 0], r * 0.95, ['#2a2a40', '#14141f', '#08080d'], '#1a1a28', '#c9a23a');
      ctx.fillStyle = '#d9b343';
      B.disc3([0, cU + r * 0.32, 0.0], [0, 1, 0], r * 0.98);
      ctx.strokeStyle = '#d9b343';
      ctx.lineWidth = Math.max(1, 0.025 * R.s);
      ctx.stroke();
      // つば
      ctx.fillStyle = '#0d0d12';
      B.disc3([0, cU + r * 0.25, r * 0.75], [0, 1, 0.25], r * 0.5);
      ctx.fill();
      const pb = Math.sin(p.bounceT || 0) * 0.04;
      const px = R.x(0, top, 0), py = R.y(0, top, 0);
      const ph = 0.22 * R.s;
      ctx.fillStyle = '#fbfbf7';
      ctx.beginPath();
      ctx.ellipse(px + pb * R.s, py - ph * 0.55, ph * 0.22, ph * 0.6, pb * 3, 0, B.TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(200,200,210,0.6)';
      ctx.beginPath();
      ctx.ellipse(px + pb * R.s + ph * 0.06, py - ph * 0.45, ph * 0.1, ph * 0.45, pb * 3, 0, B.TAU);
      ctx.fill();
    }
  }

  // 腕（肩→手）を描くアイテムを追加
  B.addArm = function (items, p, o, side, hand, hint) {
    const sg = side ? 1 : -1;
    const sh = [sg * o.shW, o.shU - 0.02, 0];
    const l = o.h * 0.17;
    const out = new Float64Array(6);
    ik(sh, hand, l, l * 1.02, hint || [sg * 0.6, -0.6, -0.3], out);
    const el = [out[0], out[1], out[2]], hd = [out[3], out[4], out[5]];
    items.push({
      d: R.depth(sh[0] * 0.8 + hd[0] * 0.2, el[1], (el[2] + hd[2]) / 2) - 0.03,
      f: drawArm,
      a: [sh, el, hd, side],
    });
    return hd;
  };
  function drawArm(ctx, p, a) {
    const [sh, el, hd, side] = a;
    const lk = p.look;
    const w = lk.h * 0.055;
    ctx.lineCap = 'round';
    const col = B.shade(lk.shirt, side ? 0.82 : 0.95);
    B.line3(sh, el, w, col);
    B.line3(el, hd, w * 0.85, lk.band ? col : B.shade(lk.skin, 0.95));
    // 手
    const hc = lk.band ? '#f7f7f2' : B.shade(lk.skin, 0.98);
    ctx.fillStyle = hc;
    ctx.beginPath();
    ctx.arc(R.x(hd[0], hd[1], hd[2]), R.y(hd[0], hd[1], hd[2]), Math.max(1, w * 0.62 * R.s), 0, B.TAU);
    ctx.fill();
  }

  // 影
  B.personShadow = function (ctx, p, alpha) {
    const h = p.look.h;
    const L = h * 0.7;
    const dl = Math.hypot(B.SHADOW[0], B.SHADOW[1]);
    const ux = B.SHADOW[0] / dl, uz = B.SHADOW[1] / dl;
    B.groundEllipse(ctx, p.x + ux * L * 0.45, p.z + uz * L * 0.45, ux * L * 0.55, uz * L * 0.55, -uz * 0.2 * h / 1.7, ux * 0.2 * h / 1.7);
    ctx.fill();
    B.groundEllipse(ctx, p.x, p.z, 0.22 * h / 1.7, 0, 0, 0.16 * h / 1.7);
    ctx.fill();
  };

  // 画面上の大まかな当たり枠
  B.personBox = function (p) {
    B.proj(p.x, 0, p.z, P0);
    const hpx = p.look.h * P0[3] * cam.cosp * 1.1;
    return { x: P0[0], y: P0[1], top: P0[1] - hpx, w: Math.max(26, P0[3] * 0.9), s: P0[3] };
  };
})();
