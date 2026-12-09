'use strict';
// 紙吹雪・風船・ハト・きらめき
(function () {
  const B = window.B, cam = B.cam;
  const P = [0, 0, 0, 0], Q = [0, 0, 0, 0];
  const CONF = ['#e63946', '#f4c430', '#1d7fd1', '#2bb35a', '#ff7eb6', '#ffffff', '#ff8c1a', '#9b5de5', '#3fd0d4'];

  // ---- 紙吹雪
  const conf = (B.confetti = { list: [] });
  conf.burst = function (X, Y, Z, n, power) {
    let cc;
    for (let i = 0; i < n; i++) {
      if (conf.list.length > 1400) conf.list.shift();
      const a = B.rnd() * B.TAU, up = B.rr(0.6, 1);
      const sp = B.rr(2, 5) * (power || 1);
      conf.list.push({
        x: X, y: Y, z: Z,
        vx: Math.cos(a) * sp * 0.5, vy: sp * up * 1.4, vz: Math.sin(a) * sp * 0.5,
        rot: B.rnd() * B.TAU, spin: B.rr(-12, 12), flip: B.rnd() * B.TAU, fs: B.rr(6, 14),
        col: (cc = B.pick(CONF)), dk: B.shade(B.hex2rgb(cc), 0.78), w: B.rr(0.05, 0.08), h: B.rr(0.025, 0.04),
        ground: false, age: 0, ph: B.rnd() * 10,
      });
    }
  };
  conf.update = function (dt) {
    const L = conf.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i];
      c.age += dt;
      // 空気抵抗とひらひら
      const drag = 2.2;
      c.vx -= c.vx * drag * dt;
      c.vz -= c.vz * drag * dt;
      c.vy -= 9.8 * dt;
      const term = -0.9;
      if (c.vy < term) c.vy += (term - c.vy) * Math.min(1, 6 * dt);
      c.x += (c.vx + Math.sin(c.age * 3 + c.ph) * 0.4) * dt;
      c.y += c.vy * dt;
      c.z += (c.vz + Math.cos(c.age * 2.3 + c.ph) * 0.3) * dt;
      c.rot += c.spin * dt;
      c.flip += c.fs * dt;
      if (c.y <= 0.005) {
        // 地面に落ちた紙吹雪は地面の絵に焼きつける（軽くするため）
        conf.bake(c);
        L.splice(i, 1);
      }
    }
  };
  // 地面に落ちた紙吹雪は、地面の絵（静的レイヤー）に直接描きこむ
  conf.resetDecal = function () {};
  conf.bake = function (c) {
    const L = B.scene.layer;
    if (!L) return;
    const g = L.getContext('2d'), d = cam.dpr;
    B.proj(c.x, 0, c.z, P);
    const s = P[3];
    const a = Math.cos(c.rot), b = Math.sin(c.rot), k = 0.55 * cam.sinp / 0.5;
    g.setTransform(d * a, d * b, -d * b * k, d * a * k, d * P[0], d * P[1]);
    g.fillStyle = c.col;
    g.fillRect((-c.w / 2) * s, (-c.h / 2) * s, Math.max(1, c.w * s), Math.max(1, c.h * s));
    g.setTransform(d, 0, 0, d, 0, 0);
  };
  conf.drawGround = function () {};
  conf.drawAir = function (ctx) {
    const d = cam.dpr;
    for (const c of conf.list) {
      B.proj(c.x, c.y, c.z, P);
      if (P[0] < -10 || P[0] > cam.w + 10 || P[1] < -10 || P[1] > cam.h + 10) continue;
      const s = P[3];
      const fw = Math.cos(c.flip);
      const k = Math.abs(fw) * 0.9 + 0.1;
      const a = Math.cos(c.rot), b = Math.sin(c.rot);
      ctx.setTransform(d * a, d * b, -d * b * k, d * a * k, d * P[0], d * P[1]);
      ctx.fillStyle = fw < 0 ? c.dk : c.col;
      ctx.fillRect((-c.w / 2) * s, (-c.h / 2) * s, Math.max(1.5, c.w * s), Math.max(1.2, c.h * s) / k);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
  };

  // ---- 風船
  const BAL = ['#e63946', '#f4c430', '#1d7fd1', '#2bb35a', '#ff7eb6', '#ff8c1a', '#9b5de5', '#ffffff'];
  const bal = (B.balloons = { list: [] });
  bal.add = function (X, Y, Z) {
    bal.list.push({ x: X, y: Y, z: Z, vy: B.rr(0.9, 1.5), ph: B.rnd() * 10, col: B.hex2rgb(B.pick(BAL)), r: B.rr(0.24, 0.3), age: 0 });
  };
  bal.update = function (dt, t) {
    for (let i = bal.list.length - 1; i >= 0; i--) {
      const b = bal.list[i];
      b.age += dt;
      b.y += b.vy * dt;
      b.x += (Math.sin(t * 0.8 + b.ph) * 0.35 + 0.25) * dt;
      b.z += Math.cos(t * 0.6 + b.ph) * 0.25 * dt;
      if (b.y > 40) bal.list.splice(i, 1);
    }
  };
  bal.draw = function (ctx, b, t) {
    B.proj(b.x, b.y, b.z, P);
    const s = P[3], r = b.r * s;
    if (P[1] < -r * 6) return;
    // ひも
    const sx = P[0], sy = P[1] + r * 1.15;
    ctx.strokeStyle = 'rgba(240,240,240,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    for (let i = 1; i <= 6; i++) {
      ctx.lineTo(sx + Math.sin(t * 3 + b.ph + i * 0.9) * r * 0.25 * (i / 6), sy + (i / 6) * r * 3.2);
    }
    ctx.stroke();
    const g = ctx.createRadialGradient(P[0] - r * 0.35, P[1] - r * 0.45, r * 0.05, P[0], P[1], r * 1.15);
    const c = b.col;
    g.addColorStop(0, B.shade(c, 1.55));
    g.addColorStop(0.35, B.shade(c, 1.0));
    g.addColorStop(1, B.shade(c, 0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(P[0], P[1], r * 0.88, r * 1.05, Math.sin(t + b.ph) * 0.08, 0, B.TAU);
    ctx.fill();
    // 結び目
    ctx.fillStyle = B.shade(c, 0.7);
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 0.12);
    ctx.lineTo(sx - r * 0.12, sy + r * 0.05);
    ctx.lineTo(sx + r * 0.12, sy + r * 0.05);
    ctx.closePath();
    ctx.fill();
    // つや
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(P[0] - r * 0.35, P[1] - r * 0.45, r * 0.16, r * 0.26, -0.5, 0, B.TAU);
    ctx.fill();
  };

  // ---- ハト
  const pig = (B.pigeons = { list: [] });
  pig.init = function (n) {
    pig.list = [];
    for (let i = 0; i < n; i++) pig.list.push(newPigeon());
  };
  function landSpot() {
    const W = B.W;
    for (let k = 0; k < 20; k++) {
      const a = B.rnd() * B.TAU;
      const rr = B.rr(1.15, 1.5);
      const x = Math.cos(a) * W.RX * rr, z = Math.sin(a) * W.RZ * rr;
      if (Math.abs(x) < W.RX + 4 && z < W.backZ - 3 && z > -W.RZ - 4) return [x, z];
    }
    return [B.rr(-3, 3), -B.W.RZ - 2.5];
  }
  function newPigeon() {
    const s = landSpot();
    return {
      x: s[0], z: s[1], y: 0, th: B.rnd() * B.TAU, st: 'walk', t: B.rr(0, 3), peck: 0,
      vx: 0, vy: 0, vz: 0, tx: 0, tz: 0, flap: 0, col: B.rnd() < 0.2 ? [200, 196, 190] : [128, 132, 145], seed: B.rnd() * 10,
    };
  }
  pig.scare = function (x, z, r, all) {
    for (const p of pig.list) {
      if (p.st === 'fly') continue;
      if (all || Math.hypot(p.x - x, p.z - z) < r) takeOff(p, all);
    }
  };
  function takeOff(p, high) {
    p.st = 'fly';
    const s = landSpot();
    p.tx = s[0];
    p.tz = s[1];
    p.t = high ? B.rr(4, 7) : B.rr(1.2, 2.2);
    p.vy = B.rr(2.5, 3.5);
    p.high = high;
  }
  pig.update = function (dt, time, avoid) {
    for (const p of pig.list) {
      p.t -= dt;
      if (p.st === 'walk') {
        if (p.t < 0) {
          p.st = B.rnd() < 0.5 ? 'peck' : 'walk';
          p.t = B.rr(0.6, 2);
          p.th += B.rr(-1.2, 1.2);
        }
        if (p.st === 'walk') {
          p.x += Math.sin(p.th) * 0.35 * dt;
          p.z += Math.cos(p.th) * 0.35 * dt;
        }
        // 噴水と端をさける
        const r = Math.hypot(p.x, p.z);
        if (r < B.W.fountainR + 0.6) p.th = Math.atan2(p.x, p.z);
        // 行進が近づいたら飛ぶ
        for (const a of avoid) {
          if (Math.abs(a.x - p.x) < 1.6 && Math.abs(a.z - p.z) < 1.6) {
            takeOff(p, false);
            break;
          }
        }
      } else if (p.st === 'peck') {
        p.peck += dt;
        if (p.t < 0) {
          p.st = 'walk';
          p.t = B.rr(1, 3);
        }
      } else if (p.st === 'fly') {
        p.flap += dt * 14;
        const dx = p.tx - p.x, dz = p.tz - p.z;
        const d = Math.hypot(dx, dz) || 1;
        const cruise = p.high ? 7 : 1.6;
        if (p.t > 0) {
          // 上昇・旋回
          p.vy += ((p.y < cruise ? 2 : -0.5) - p.vy) * dt * 2;
          const sp = p.high ? 4 : 3;
          const ang = p.high ? time * 0.6 + p.seed : Math.atan2(dx, dz);
          p.vx += (Math.sin(ang) * sp - p.vx) * dt * 2;
          p.vz += (Math.cos(ang) * sp - p.vz) * dt * 2;
        } else {
          // 着地点へ
          p.vx += ((dx / d) * Math.min(3, d * 1.5) - p.vx) * dt * 3;
          p.vz += ((dz / d) * Math.min(3, d * 1.5) - p.vz) * dt * 3;
          p.vy += ((-p.y * 1.2) - p.vy) * dt * 3;
          if (d < 0.3 && p.y < 0.15) {
            p.st = 'walk';
            p.y = 0;
            p.t = B.rr(1, 3);
            p.vx = p.vy = p.vz = 0;
          }
        }
        p.x += p.vx * dt;
        p.y = Math.max(0, p.y + p.vy * dt);
        p.z += p.vz * dt;
        if (Math.hypot(p.vx, p.vz) > 0.2) p.th = Math.atan2(p.vx, p.vz);
      }
    }
  };
  pig.draw = function (ctx, p, time) {
    B.proj(p.x, p.y + 0.12, p.z, P);
    const s = P[3];
    const fx = Math.sin(p.th), fz = Math.cos(p.th);
    B.proj(p.x + fx * 0.14, p.y + 0.18 + (p.st === 'peck' ? -0.1 * Math.max(0, Math.sin(p.peck * 9)) : 0), p.z + fz * 0.14, Q);
    const c = p.col;
    // 体
    ctx.fillStyle = B.shade(c, 1);
    ctx.beginPath();
    ctx.ellipse(P[0], P[1], Math.max(2, 0.13 * s), Math.max(1.5, 0.08 * s), Math.atan2(Q[1] - P[1], Q[0] - P[0]) * 0.4, 0, B.TAU);
    ctx.fill();
    // 首のつや
    ctx.fillStyle = 'rgba(90,150,120,0.7)';
    ctx.beginPath();
    ctx.arc(B.lerp(P[0], Q[0], 0.6), B.lerp(P[1], Q[1], 0.6), Math.max(1, 0.05 * s), 0, B.TAU);
    ctx.fill();
    // 頭
    ctx.fillStyle = B.shade(c, 0.85);
    ctx.beginPath();
    ctx.arc(Q[0], Q[1], Math.max(1.2, 0.045 * s), 0, B.TAU);
    ctx.fill();
    ctx.fillStyle = '#d9a070';
    ctx.fillRect(Q[0] + fx * 0.04 * s - 0.5, Q[1] - 0.5, Math.max(1, 0.02 * s), Math.max(1, 0.015 * s));
    if (p.st === 'fly') {
      const fl = Math.sin(p.flap);
      ctx.fillStyle = B.shade(c, 0.95);
      for (const sg of [-1, 1]) {
        const rx = Math.cos(p.th) * sg, rz = -Math.sin(p.th) * sg;
        B.proj(p.x + rx * 0.3, p.y + 0.15 + fl * 0.18, p.z + rz * 0.3, Q);
        ctx.beginPath();
        ctx.moveTo(P[0] - fx * 0.05 * s, P[1]);
        ctx.lineTo(Q[0], Q[1]);
        ctx.lineTo(P[0] + fx * 0.06 * s, P[1] + 1);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // 足
      ctx.strokeStyle = '#d0706a';
      ctx.lineWidth = 1;
      B.proj(p.x, 0, p.z, Q);
      ctx.beginPath();
      ctx.moveTo(P[0], P[1]);
      ctx.lineTo(Q[0], Q[1]);
      ctx.stroke();
    }
  };
  pig.shadow = function (ctx, p) {
    const r = 0.12 * (1 / (1 + p.y * 0.3));
    B.groundEllipse(ctx, p.x + p.y * 0.4, p.z + p.y * 0.3, r, 0, 0, r * 0.6);
    ctx.fill();
  };

  // ---- 画面上のきらめき（タップの手ごたえ）
  const sp = (B.sparkles = { list: [] });
  sp.add = function (x, y, size, col) {
    sp.list.push({ x, y, t: 0, size, col: col || '255,240,170' });
  };
  sp.update = function (dt) {
    for (let i = sp.list.length - 1; i >= 0; i--) {
      sp.list[i].t += dt;
      if (sp.list[i].t > 0.8) sp.list.splice(i, 1);
    }
  };
  sp.draw = function (ctx) {
    for (const s of sp.list) {
      const k = s.t / 0.8;
      const a = 1 - k;
      ctx.strokeStyle = `rgba(${s.col},${a * 0.9})`;
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.3 + k * 1.2), 0, B.TAU);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * B.TAU + s.t * 2;
        const d = s.size * (0.4 + k * 1.4);
        const x = s.x + Math.cos(an) * d, y = s.y + Math.sin(an) * d;
        const r = s.size * 0.18 * (1 - k);
        ctx.beginPath();
        ctx.moveTo(x, y - r * 2);
        ctx.lineTo(x + r * 0.5, y);
        ctx.lineTo(x, y + r * 2);
        ctx.lineTo(x - r * 0.5, y);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x - r * 2, y);
        ctx.lineTo(x, y + r * 0.5);
        ctx.lineTo(x + r * 2, y);
        ctx.lineTo(x, y - r * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }
  };
})();
