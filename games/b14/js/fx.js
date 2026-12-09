// 雪の粒・粉雪のけむり・雪のかたまり・きらめき
(function () {
  'use strict';
  const B = window.B14;
  const CAM = B.CAM;
  const rnd = Math.random;

  // 雪の粒のスプライト
  function flakeSprite(size, blur) {
    const c = B.canvas(size, size);
    const g = c.getContext('2d');
    const r = size / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    if (blur) {
      gr.addColorStop(0, 'rgba(255,255,255,0.55)');
      gr.addColorStop(0.6, 'rgba(255,255,255,0.35)');
      gr.addColorStop(0.85, 'rgba(255,255,255,0.12)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.45, 'rgba(255,255,255,0.9)');
      gr.addColorStop(0.75, 'rgba(245,248,255,0.35)');
      gr.addColorStop(1, 'rgba(240,245,255,0)');
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }
  function glintSprite(size) {
    const c = B.canvas(size, size);
    const g = c.getContext('2d');
    const r = size / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r * 0.35);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    g.globalCompositeOperation = 'lighter';
    for (const a of [0, Math.PI / 2]) {
      const lg = g.createLinearGradient(r - Math.cos(a) * r, r - Math.sin(a) * r, r + Math.cos(a) * r, r + Math.sin(a) * r);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.5, 'rgba(255,255,255,0.9)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = lg;
      g.lineWidth = size * 0.05;
      g.beginPath();
      g.moveTo(r - Math.cos(a) * r, r - Math.sin(a) * r);
      g.lineTo(r + Math.cos(a) * r, r + Math.sin(a) * r);
      g.stroke();
    }
    return c;
  }
  function puffSprite(size) {
    const c = B.canvas(size, size);
    const g = c.getContext('2d');
    const r = size / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.8)');
    gr.addColorStop(0.5, 'rgba(250,252,255,0.45)');
    gr.addColorStop(1, 'rgba(245,248,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }
  function clumpSprite(size, seed) {
    const c = B.canvas(size, size);
    const g = c.getContext('2d');
    const r = B.rng(seed);
    const R = size / 2;
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, d = r() * R * 0.4;
      const rr = R * (0.3 + r() * 0.25);
      const x = R + Math.cos(a) * d, y = R + Math.sin(a) * d;
      const gr = g.createRadialGradient(x - rr * 0.3, y - rr * 0.4, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.7, 'rgba(232,238,246,1)');
      gr.addColorStop(1, 'rgba(210,220,234,0.9)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
    return c;
  }

  const FX = (B.FX = {
    flakes: [],
    puffs: [],
    clumps: [],
    glints: [],
    ripples: [],
    target: 220,
    wind: 0.25, // m/s（右向き）
    gust: 0,
    sprites: null,
    onLand: null, // (flake) プレイヤーの雪が地面についたとき
    onClumpLand: null,
  });

  FX.init = function () {
    FX.sprites = {
      flake: flakeSprite(32, false),
      blur: flakeSprite(48, true),
      glint: glintSprite(48),
      puff: puffSprite(64),
      clumps: [clumpSprite(48, 1), clumpSprite(48, 2), clumpSprite(48, 3)],
    };
  };

  function sampleZ() {
    // 遠くの粒を多めに
    const u = rnd();
    return 0.75 + Math.pow(u, 1.7) * 26;
  }

  function spawnAmbient(view, anywhere) {
    const Z = sampleZ();
    const f = {
      Z,
      x: view.x0 - 80 + rnd() * (view.x1 - view.x0 + 160),
      y: anywhere ? view.y0 + rnd() * (view.y1 - view.y0) : view.y0 - 20 - rnd() * 60,
      d: (0.004 + rnd() * 0.007) * (FX.big || 1),
      vf: 0.7 + rnd() * 0.5,
      ph: rnd() * 6.28,
      fr: 0.6 + rnd() * 1.2,
      amp: 0.15 + rnd() * 0.25,
      vx: 0, vy: 0,
      kind: 0,
      a: 1,
    };
    // 風上側から入るように
    if (FX.wind > 0.4 && rnd() < 0.3 && !anywhere) {
      f.x = view.x0 - 40;
      f.y = view.y0 + rnd() * (view.y1 - view.y0) * 0.7;
    }
    FX.flakes.push(f);
  }

  // プレイヤーが降らせる雪
  FX.burst = function (x, y, n, opts) {
    opts = opts || {};
    let Zt;
    const onGround = y > CAM.HZ + 30;
    if (onGround) Zt = B.clamp(B.Zof(y), 0.95, 14);
    for (let i = 0; i < n; i++) {
      const Z = onGround ? Zt * (0.9 + rnd() * 0.2) : 2.2 + rnd() * 5.5;
      const u = CAM.F / Z;
      const a = rnd() * Math.PI * 2;
      const sp = (0.25 + rnd() * 0.55) * (opts.power || 1);
      const f = {
        Z,
        x: x + (rnd() - 0.5) * 10,
        y: onGround ? y - (0.18 + rnd() * 0.35) * u * 0.6 : y + (rnd() - 0.5) * 10,
        d: 0.009 + rnd() * 0.01,
        vf: 0.55 + rnd() * 0.35,
        ph: rnd() * 6.28,
        fr: 0.8 + rnd() * 1.2,
        amp: 0.2 + rnd() * 0.25,
        vx: Math.cos(a) * sp * u,
        vy: (Math.sin(a) * sp - (onGround ? 0.35 : 0.15)) * u,
        kind: 1,
        a: 1,
      };
      FX.flakes.push(f);
    }
  };

  FX.puff = function (x, y, r, n, up) {
    for (let i = 0; i < n; i++) {
      FX.puffs.push({
        x: x + (rnd() - 0.5) * r, y: y + (rnd() - 0.5) * r * 0.4,
        r: r * (0.3 + rnd() * 0.4), vr: r * (0.6 + rnd() * 0.8),
        vx: (rnd() - 0.5) * r * 1.2, vy: -(up || 0.4) * r * (0.5 + rnd()),
        life: 0, max: 0.7 + rnd() * 0.6,
      });
    }
  };

  FX.clump = function (x, y, size, Z, landY) {
    FX.clumps.push({
      x, y, s: size, Z, vx: (rnd() - 0.5) * 20, vy: 0, rot: rnd() * 6, vr: (rnd() - 0.5) * 3,
      land: landY, spr: (rnd() * 3) | 0,
    });
  };

  FX.glint = function (x, y, size, life) {
    FX.glints.push({ x, y, s: size, life: 0, max: life || 0.5 + rnd() * 0.4 });
  };

  FX.ripple = function (x, y, r0) {
    FX.ripples.push({ x, y, t: 0, r0: r0 || 26 });
  };

  FX.update = function (dt, view, time) {
    // 風（ゆっくり変わる）
    const w = FX.wind + Math.sin(time * 0.13) * 0.15 + Math.sin(time * 0.31 + 1) * 0.1 + FX.gust;
    FX.curWind = w;
    const fl = FX.flakes;
    // 数の調整
    let n = fl.length;
    const amb = fl.reduce((s, f) => s + (f.kind === 0 ? 1 : 0), 0);
    let need = FX.target - amb;
    if (need > 0) {
      const k = Math.min(need, Math.ceil(FX.target * dt * 0.9) + 1);
      for (let i = 0; i < k; i++) spawnAmbient(view, FX._first);
    }
    FX._first = false;
    for (let i = fl.length - 1; i >= 0; i--) {
      const f = fl[i];
      const u = CAM.F / f.Z;
      f.ph += dt * f.fr;
      if (f.kind === 1) {
        // はじけた勢いが落ちていく
        const k = Math.exp(-dt * 2.2);
        f.vx *= k; f.vy *= k;
        f.vy += f.vf * u * (1 - k);
      } else {
        f.vx = 0;
        f.vy = f.vf * u;
      }
      const flutter = Math.sin(f.ph) * f.amp * u;
      f.x += (f.vx + (w * (f.kind === 1 ? 0.5 : 1)) * u + flutter) * dt;
      f.y += (f.kind === 1 ? f.vy : f.vy + Math.cos(f.ph * 0.7) * f.amp * u * 0.3) * dt;
      const gy = B.gy(f.Z);
      if (f.y >= gy) {
        if (f.kind === 1 && FX.onLand) FX.onLand(f);
        fl.splice(i, 1);
        continue;
      }
      if (f.y > view.y1 + 30 || f.x > view.x1 + 120 || f.x < view.x0 - 160) {
        // 地面より手前で画面の外へ
        if (f.kind === 1 && FX.onLand && f.y > view.y1) FX.onLand(f);
        fl.splice(i, 1);
        continue;
      }
      // ちらつき減衰：数が多すぎるときは遠くから消す
      if (f.kind === 0 && amb > FX.target * 1.15 && f.Z > 10 && rnd() < dt * 0.8) {
        fl.splice(i, 1);
      }
    }
    // けむり
    for (let i = FX.puffs.length - 1; i >= 0; i--) {
      const p = FX.puffs[i];
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy *= Math.exp(-dt * 2); p.vx *= Math.exp(-dt * 2);
      p.r += p.vr * dt; p.vr *= Math.exp(-dt * 2.5);
      if (p.life > p.max) FX.puffs.splice(i, 1);
    }
    // かたまり
    for (let i = FX.clumps.length - 1; i >= 0; i--) {
      const c = FX.clumps[i];
      const u = CAM.F / c.Z;
      c.vy += 9.8 * u * dt * 0.8;
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      if (c.y >= c.land) {
        FX.puff(c.x, c.land, c.s * 1.6, 3, 0.5);
        for (let k = 0; k < 4; k++) FX.glint(c.x + (rnd() - 0.5) * c.s * 2, c.land - rnd() * c.s, c.s * 0.8, 0.4);
        if (FX.onClumpLand) FX.onClumpLand(c);
        FX.clumps.splice(i, 1);
      }
    }
    for (let i = FX.glints.length - 1; i >= 0; i--) {
      const g = FX.glints[i];
      g.life += dt;
      if (g.life > g.max) FX.glints.splice(i, 1);
    }
    for (let i = FX.ripples.length - 1; i >= 0; i--) {
      const r = FX.ripples[i];
      r.t += dt;
      if (r.t > 0.7) FX.ripples.splice(i, 1);
    }
  };

  // 雪の粒を描く（near: 手前の粒だけ / far: 奥の粒だけ）
  FX.drawFlakes = function (ctx, which, light, zmin, zmax) {
    const S = FX.sprites;
    const li = light || 1;
    for (const f of FX.flakes) {
      if (f.Z < zmin || f.Z >= zmax) continue;
      const near = f.Z < 1.6;
      const u = CAM.F / f.Z;
      let sz = f.d * u * (f.kind === 1 ? 1.2 : 1);
      let a = f.kind === 1 ? 0.95 : 0.85;
      if (sz < 1.1) { a *= sz / 1.1; sz = 1.1; }
      a *= li;
      if (B.lampLight) a *= 1 + B.lampLight(f.x, f.y) * 1.5;
      if (near && f.kind === 0) {
        const s2 = sz * 2.6;
        ctx.globalAlpha = Math.min(1, a * 0.7);
        ctx.drawImage(S.blur, f.x - s2 / 2, f.y - s2 / 2, s2, s2);
      } else {
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(S.flake, f.x - sz, f.y - sz, sz * 2, sz * 2);
      }
    }
    ctx.globalAlpha = 1;
  };

  FX.drawPuffs = function (ctx) {
    const S = FX.sprites;
    for (const p of FX.puffs) {
      const t = p.life / p.max;
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.drawImage(S.puff, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    for (const c of FX.clumps) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = 1;
      ctx.drawImage(S.clumps[c.spr], -c.s, -c.s, c.s * 2, c.s * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };

  FX.drawGlints = function (ctx) {
    const S = FX.sprites;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const g of FX.glints) {
      const t = g.life / g.max;
      const a = Math.sin(t * Math.PI);
      ctx.globalAlpha = a * 0.9;
      const s = g.s * (0.6 + a * 0.6);
      ctx.drawImage(S.glint, g.x - s, g.y - s, s * 2, s * 2);
    }
    ctx.restore();
  };

  FX.drawRipples = function (ctx, scale) {
    ctx.save();
    for (const r of FX.ripples) {
      const t = r.t / 0.7;
      ctx.globalAlpha = Math.min(1, t * 8) * (1 - t) * (1 - t) * 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (4 * (1 - t) + 1) / scale;
      // 地面の上では、雪の面にそってひらたく広がる
      const flat = r.y > CAM.HZ + 20 ? 0.42 : 1;
      const R = (r.r0 + t * (60 + r.r0 * 0.5)) / scale;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, R, R * flat, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };
})();
