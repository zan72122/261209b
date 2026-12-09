// 家族（パパ・おばあちゃん・柴犬）と、3階のねこ
'use strict';
(function () {
  const P = G.P;

  // ---------- 描画の小道具 ----------
  function tube(ctx, x1, y1, x2, y2, w, col, hi) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = G.rgb(G.shade(col, 0.78));
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = G.rgb(col);
    ctx.lineWidth = w * 0.72;
    ctx.beginPath(); ctx.moveTo(x1 - w * 0.1, y1 - w * 0.05); ctx.lineTo(x2 - w * 0.1, y2 - w * 0.05); ctx.stroke();
    if (hi) {
      ctx.strokeStyle = G.rgb(G.mixColor(col, [255, 255, 255], 0.18));
      ctx.lineWidth = w * 0.25;
      ctx.beginPath(); ctx.moveTo(x1 - w * 0.22, y1); ctx.lineTo(x2 - w * 0.22, y2); ctx.stroke();
    }
  }
  // 2 関節の腕：肩→ひじ→手
  function arm(ctx, sx, sy, ex, ey, hx, hy, w, sleeve, skin, cuff) {
    tube(ctx, sx, sy, ex, ey, w, sleeve, true);
    tube(ctx, ex, ey, hx, hy, w * 0.9, sleeve, true);
    if (cuff) {
      const dx = hx - ex, dy = hy - ey, l = Math.hypot(dx, dy) || 1;
      tube(ctx, hx - dx / l * w * 0.55, hy - dy / l * w * 0.55, hx - dx / l * w * 0.2, hy - dy / l * w * 0.2, w * 0.95, cuff, false);
    }
    // 手
    const g = ctx.createRadialGradient(hx - w * 0.2, hy - w * 0.2, 0.5, hx, hy, w * 0.62);
    g.addColorStop(0, G.rgb(G.mixColor(skin, [255, 255, 255], 0.1)));
    g.addColorStop(1, G.rgb(G.shade(skin, 0.85)));
    ctx.fillStyle = g;
    G.ellipse(ctx, hx, hy, w * 0.55, w * 0.6); ctx.fill();
  }

  function eye(ctx, x, y, open, size, gx, gy, col) {
    col = col || '#2a1a12';
    if (open > 0.28) {
      ctx.fillStyle = col;
      G.ellipse(ctx, x + gx * size * 0.25, y + gy * size * 0.2, size * 0.9, size * 1.1 * open); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(x + gx * size * 0.25 - size * 0.32, y + gy * size * 0.2 - size * 0.38 * open, size * 0.3, 0, 7); ctx.fill();
    } else {
      // にっこり閉じた目（∩）
      ctx.strokeStyle = col;
      ctx.lineWidth = size * 0.55;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - size * 1.3, y + size * 0.35);
      ctx.quadraticCurveTo(x, y - size * 1.25, x + size * 1.3, y + size * 0.35);
      ctx.stroke();
    }
  }

  function mouth(ctx, x, y, w, h, opts) {
    opts = opts || {};
    if (h < 0.6) {
      ctx.strokeStyle = opts.line || '#8a3a30';
      ctx.lineWidth = opts.lw || 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - w, y - w * 0.15);
      ctx.quadraticCurveTo(x, y + w * 0.55, x + w, y - w * 0.15);
      ctx.stroke();
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - w, y - w * 0.18);
    ctx.quadraticCurveTo(x, y + w * 0.12, x + w, y - w * 0.18);
    ctx.quadraticCurveTo(x + w * 0.7, y + h * 1.2, x, y + h * 1.3);
    ctx.quadraticCurveTo(x - w * 0.7, y + h * 1.2, x - w, y - w * 0.18);
    ctx.closePath();
    ctx.fillStyle = opts.inside || '#6a2422';
    ctx.fill();
    ctx.clip();
    if (opts.teeth) {
      ctx.fillStyle = '#fbf8f2';
      ctx.fillRect(x - w, y - w * 0.3, w * 2, Math.min(h * 0.32, w * 0.35) + w * 0.12);
    }
    ctx.fillStyle = opts.tongue || '#e06a70';
    G.ellipse(ctx, x, y + h * 1.25, w * 0.62, h * 0.55); ctx.fill();
    ctx.restore();
  }

  function blush(ctx, x, y, r, a) {
    if (a <= 0.01) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(240,110,110,${a})`);
    g.addColorStop(1, 'rgba(240,110,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function tearDrop(ctx, x, y, s) {
    ctx.fillStyle = 'rgba(200,232,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 1.4);
    ctx.quadraticCurveTo(x + s, y, x, y + s * 0.8);
    ctx.quadraticCurveTo(x - s, y, x, y - s * 1.4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(x - s * 0.25, y - s * 0.1, s * 0.25, 0, 7); ctx.fill();
  }

  function skinGrad(ctx, cx, cy, r, skin) {
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.1);
    g.addColorStop(0, G.rgb(G.mixColor(skin, [255, 250, 240], 0.25)));
    g.addColorStop(0.7, G.rgb(skin));
    g.addColorStop(1, G.rgb(G.shade(skin, 0.86)));
    return g;
  }

  // ---------- 人物 ----------
  class Person {
    constructor(kind, opts) {
      this.kind = kind;
      this.x = opts.x; this.y = opts.y || 0; this.z = opts.z;
      this.E = 0; this.L = 0; this.pulse = 0;
      this.tickleAge = 99;
      this.sylT = 0; this.bout = 0; this.pause = 0; this.sylIdx = 0;
      this.seed = opts.seed || Math.random() * 10;
      this.blinkT = G.rand(1, 4); this.blink = 0;
      this.gx = 0; this.gy = 0; this.gtx = 0; this.gty = 0; this.gazeT = 0;
      this.walk = 0; this.walking = 0;
      this.sit = opts.sit || 0;
      this.hit = { x: 0, y: 0, rx: 1, ry: 1 };
      this.tears = [];
      this.surprise = 0;
      this.hop = 0; this.hopV = 0;
      this.idle = 0; this.idleKind = 0;
      this.look = null; // 画面上の注視点
      this.move = null;
      this.rub = 0; // くすぐられている強さ
      this.sneeze = 0;
      this.wiggle = 0;
    }

    tickle(amount, sx, sy) {
      const wasQuiet = this.E < 0.08;
      this.E = Math.min(1.6, this.E + amount);
      this.tickleAge = 0;
      this.rub = Math.min(1, this.rub + amount * 3);
      if (sx !== undefined) this.look = { x: sx, y: sy, t: 1.2 };
      if (wasQuiet && this.sylT > 0.06) { this.sylT = 0.03; this.bout = 0; this.pause = 0; }
    }

    update(dt, t, others, onSyl) {
      this.tickleAge += dt;
      this.rub *= Math.exp(-dt * 5);
      // 伝染
      let cont = 0;
      for (const o of others) if (o !== this) cont += Math.max(0, o.E - 0.35);
      this.E += cont * 0.22 * dt;
      // 減衰（笑いが大きいほど早くおさまる）
      if (this.tickleAge > 0.35) this.E -= dt * (0.12 + 0.3 * this.E * this.E);
      this.E = G.clamp(this.E, 0, 1.6);
      const targetL = G.clamp(this.E * 2.1, 0, 3);
      this.L += (targetL - this.L) * Math.min(1, dt * (targetL > this.L ? 8 : 2.5));
      this.pulse *= Math.exp(-dt * 10);
      this.surprise *= Math.exp(-dt * 4);
      this.sneeze = Math.max(0, this.sneeze - dt);

      // 笑い声の音節
      const base = this.kind === 'papa' ? 0.215 : this.kind === 'granny' ? 0.18 : 0.15;
      if (this.E > 0.09) {
        this.sylT -= dt;
        if (this.sylT <= 0) {
          if (this.bout <= 0 && this.pause <= 0) {
            this.bout = 3 + Math.floor(Math.random() * (2 + this.E * 4));
            this.sylIdx = 0;
          }
          if (this.bout > 0) {
            const inten = G.clamp(this.E, 0.15, 1.3);
            this.pulse = 1;
            onSyl(this, inten, this.sylIdx, this.bout);
            this.sylIdx++;
            this.bout--;
            this.sylT = base / (0.75 + 0.45 * Math.min(this.E, 1.2)) * G.rand(0.88, 1.12);
            if (this.bout <= 0) {
              this.pause = G.rand(0.22, 0.5) / (0.6 + this.E * 0.5);
              this.sylT = this.pause;
              this.pause = 0;
              if (Math.random() < 0.6) onSyl(this, inten, -1, 0); // 息つぎ
            }
          }
        }
      } else {
        this.bout = 0;
        this.sylT = Math.max(this.sylT, 0.05);
      }

      // まばたき・視線
      this.blinkT -= dt;
      if (this.blinkT <= 0) { this.blink = 0.14; this.blinkT = G.rand(1.8, 5); }
      this.blink = Math.max(0, this.blink - dt);
      this.gazeT -= dt;
      if (this.look) {
        this.look.t -= dt;
        if (this.look.t <= 0) this.look = null;
      }
      if (this.gazeT <= 0) {
        this.gazeT = G.rand(1.2, 3.5);
        const r = Math.random();
        if (r < 0.4) { this.gtx = 0; this.gty = 0; }
        else if (r < 0.7) { this.gtx = G.rand(-1, 1); this.gty = G.rand(-0.6, 0.3); }
        else { this.gtx = G.rand(-0.4, 0.4); this.gty = -0.8; }
      }
      if (this.look) {
        const dx = this.look.x - this.hit.x, dy = this.look.y - (this.hit.y - this.hit.ry * 0.5);
        const l = Math.hypot(dx, dy) || 1;
        this.gtx = dx / l; this.gty = G.clamp(dy / l, -1, 0.6);
      }
      this.gx += (this.gtx - this.gx) * Math.min(1, dt * 6);
      this.gy += (this.gty - this.gy) * Math.min(1, dt * 6);

      // ぴょんと跳ねる（犬）
      if (this.hop > 0 || this.hopV !== 0) {
        this.hopV -= 9.8 * dt * 60;
        this.hop += this.hopV * dt;
        if (this.hop <= 0) { this.hop = 0; this.hopV = 0; }
      }

      // 移動
      if (this.move) {
        const m = this.move;
        m.t += dt;
        const u = G.clamp((m.t - m.delay) / m.dur, 0, 1);
        if (m.t >= m.delay) {
          const e = G.smooth(u);
          this.x = G.lerp(m.x0, m.x1, e);
          this.z = G.lerp(m.z0, m.z1, e);
          this.walking = u < 1 ? 1 : 0;
          if (m.y0 !== undefined) this.y = G.lerp(m.y0, m.y1, e);
          if (m.sit0 !== undefined) {
            const su = G.clamp(u * 4, 0, 1), eu = G.clamp((u - 0.75) * 4, 0, 1);
            this.sit = u < 0.5 ? G.lerp(m.sit0, 0, su) : G.lerp(0, m.sit1, eu);
          }
        }
        if (u >= 1) { this.move = null; this.walking = 0; if (m.done) m.done(); }
      }
      if (this.walking) this.walk += dt * 7;

      // 涙
      if (this.L > 2.3 && Math.random() < dt * 1.2) {
        this.tears.push({ side: Math.random() < 0.5 ? -1 : 1, y: 0, vy: 0, life: 1.2 });
      }
      for (let i = this.tears.length - 1; i >= 0; i--) {
        const d = this.tears[i];
        d.vy += 60 * dt; d.y += d.vy * dt; d.life -= dt;
        if (d.life <= 0) this.tears.splice(i, 1);
      }
    }

    moveTo(x, z, dur, delay, extra) {
      this.move = Object.assign({ x0: this.x, z0: this.z, x1: x, z1: z, dur, delay: delay || 0, t: 0 }, extra || {});
    }

    draw(ctx, t, bright) {
      const p = P(this.x, this.y, this.z);
      const k = p.s / 100;
      if (bright !== undefined && bright < 0.985) ctx.filter = `brightness(${bright.toFixed(3)})`;
      // 床の影
      const shw = this.kind === 'papa' ? 26 : this.kind === 'granny' ? 26 : 24;
      G.softShadow(ctx, p.x, p.y, shw * k, shw * k * 0.28, 0.32);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(k, k);
      if (this.kind === 'papa') drawPapa(ctx, this, t);
      else if (this.kind === 'granny') drawGranny(ctx, this, t);
      else drawDog(ctx, this, t);
      ctx.restore();
      ctx.filter = 'none';
      // 当たり判定（画面上）
      const H = this.kind === 'papa' ? 175 : this.kind === 'granny' ? (this.sit > 0.5 ? 125 : 150) : 64;
      const Wd = this.kind === 'papa' ? 50 : this.kind === 'granny' ? 48 : 46;
      this.hit = { x: p.x, y: p.y - H * k * 0.5, rx: Wd * k * 0.75 + 10, ry: H * k * 0.55 + 10, top: p.y - H * k, k };
    }
  }
  G.Person = Person;

  // ---------- パパ ----------
  const SKIN = [242, 202, 170];
  function drawPapa(ctx, me, t) {
    const L = me.L, pu = me.pulse;
    const br = Math.sin(t * 1.6 + me.seed) * 0.8;
    const walkB = me.walking ? Math.abs(Math.sin(me.walk)) * 2.5 : 0;
    const bounce = pu * 2.6 * Math.min(1, L) + walkB;
    const big = G.clamp((L - 1.8) / 1.0, 0, 1);
    const mid = G.clamp((L - 0.6) / 1.0, 0, 1);
    // 体の傾き：大笑いでのけぞる / 揺れる
    const lean = -0.07 * big + Math.sin(t * 13) * 0.025 * mid + Math.sin(t * 1.1 + me.seed) * 0.012 + me.rub * Math.sin(t * 30) * 0.03;
    const bend = big * Math.sin(t * 3.2) * 0.06;
    const SW = [70, 104, 156], PANTS = [78, 74, 70], SL = [146, 104, 74];

    // 足（スリッパ）
    const legSw = me.walking ? Math.sin(me.walk) * 6 : 0;
    const kneeB = pu * 1.6 * mid;
    for (const s of [-1, 1]) {
      const lift = me.walking ? Math.max(0, Math.sin(me.walk + (s > 0 ? Math.PI : 0))) * 5 : 0;
      ctx.fillStyle = G.rgb(SL);
      G.ellipse(ctx, s * 10 + (s < 0 ? -legSw : legSw) * 0.3, -3 - lift, 12, 5); ctx.fill();
      ctx.fillStyle = G.rgb(G.shade(SL, 0.75));
      G.ellipse(ctx, s * 10 + (s < 0 ? -legSw : legSw) * 0.3, -1.5 - lift, 12, 2.5); ctx.fill();
      // 脚
      const lg = ctx.createLinearGradient(s * 10 - 9, 0, s * 10 + 9, 0);
      lg.addColorStop(0, G.rgb(G.shade(PANTS, s < 0 ? 1.15 : 0.95)));
      lg.addColorStop(1, G.rgb(G.shade(PANTS, s < 0 ? 0.92 : 0.75)));
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(s * 2, -86 + kneeB);
      ctx.lineTo(s * 19, -86 + kneeB);
      ctx.lineTo(s * 16 + (s < 0 ? -legSw : legSw) * 0.3, -6 - lift);
      ctx.lineTo(s * 4 + (s < 0 ? -legSw : legSw) * 0.3, -6 - lift);
      ctx.closePath(); ctx.fill();
    }
    // 上半身（腰を中心に傾ける）
    ctx.save();
    ctx.translate(0, -86 - bounce + br * 0.3 + kneeB);
    ctx.rotate(lean + bend);
    // 胴（セーター）
    const tg = ctx.createLinearGradient(-22, 0, 22, 0);
    tg.addColorStop(0, G.rgb(G.shade(SW, 1.12)));
    tg.addColorStop(0.55, G.rgb(SW));
    tg.addColorStop(1, G.rgb(G.shade(SW, 0.74)));
    ctx.fillStyle = tg;
    const chest = 1 + br * 0.006;
    ctx.beginPath();
    ctx.moveTo(-19, 4);
    ctx.lineTo(19, 4);
    ctx.quadraticCurveTo(22 * chest, -28, 21 * chest, -50);
    ctx.quadraticCurveTo(20, -58, 10, -59);
    ctx.lineTo(-10, -59);
    ctx.quadraticCurveTo(-20, -58, -21 * chest, -50);
    ctx.quadraticCurveTo(-22 * chest, -28, -19, 4);
    ctx.fill();
    // 編み目
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = -16; x <= 16; x += 4) { ctx.moveTo(x, 2); ctx.lineTo(x * 1.05, -54); }
    ctx.stroke();
    ctx.fillStyle = G.rgb(G.shade(SW, 0.82));
    ctx.fillRect(-19, -2, 38, 6);
    // 肩の光
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    G.ellipse(ctx, -8, -55, 12, 4); ctx.fill();
    // 襟（シャツ）
    ctx.fillStyle = '#f6f4ee';
    ctx.beginPath(); ctx.moveTo(-7, -59); ctx.lineTo(0, -52); ctx.lineTo(7, -59); ctx.lineTo(4, -62); ctx.lineTo(-4, -62); ctx.fill();

    // 頭（首を中心に）
    const headTilt = -big * 0.22 * (0.6 + 0.4 * Math.sin(t * 2.5)) + mid * 0.04 * Math.sin(t * 7) + me.gx * 0.05;
    ctx.save();
    ctx.translate(0, -60);
    ctx.rotate(headTilt);
    // 首
    ctx.fillStyle = G.rgb(G.shade(SKIN, 0.88));
    ctx.fillRect(-5, -10, 10, 12);
    drawPapaHead(ctx, me, t, L, pu, big, mid);
    ctx.restore();

    // 腕
    const shY = -54;
    let lh, rh, le, re;
    if (me.walking) {
      const sw = Math.sin(me.walk) * 8;
      le = [-23, -30]; lh = [-22 + sw * 0.4, -6 + Math.abs(sw) * 0.2];
      re = [23, -30]; rh = [22 - sw * 0.4, -6 + Math.abs(sw) * 0.2];
    } else {
      // 待機: 腕を下ろす → 笑い: お腹を押さえる → 大笑い: ひざを叩く
      const slap = Math.max(0, Math.sin(t * 9)) * big;
      lh = [G.lerp(-22, -9, mid), G.lerp(-4, -18, mid)];
      le = [G.lerp(-24, -27, mid), G.lerp(-28, -32, mid)];
      rh = [G.lerp(G.lerp(22, 9, mid), 22, big), G.lerp(G.lerp(-4, -16, mid), 12 + slap * 10, big)];
      re = [G.lerp(24, 28, mid), G.lerp(-28, -24, mid)];
      if (me.idleKind === 1 && L < 0.3) { // 腕時計を見る
        const u = G.smooth(Math.min(1, me.idle * 2));
        lh = [G.lerp(lh[0], 2, u), G.lerp(lh[1], -34, u)];
        le = [G.lerp(le[0], -22, u), G.lerp(le[1], -24, u)];
      }
      if (me.idleKind === 2 && L < 0.3) { // 頭をかく
        const u = G.smooth(Math.min(1, me.idle * 2));
        rh = [G.lerp(rh[0], 10, u), G.lerp(rh[1], -100 + Math.sin(t * 14) * 2 * u, u)];
        re = [G.lerp(re[0], 28, u), G.lerp(re[1], -70, u)];
      }
    }
    arm(ctx, -18, shY, le[0], le[1], lh[0], lh[1], 11, G.shade(SW, 1.05), SKIN, G.shade(SW, 0.8));
    arm(ctx, 18, shY, re[0], re[1], rh[0], rh[1], 11, G.shade(SW, 0.88), SKIN, G.shade(SW, 0.7));
    ctx.restore();
  }

  function drawPapaHead(ctx, me, t, L, pu, big, mid) {
    const cy = -16;
    // 耳
    for (const s of [-1, 1]) {
      ctx.fillStyle = G.rgb(G.shade(SKIN, 0.92));
      G.ellipse(ctx, s * 13, cy, 2.8, 4.2); ctx.fill();
      ctx.fillStyle = 'rgba(180,110,90,0.35)';
      G.ellipse(ctx, s * 13.3, cy, 1.3, 2.4); ctx.fill();
    }
    // 顔
    ctx.fillStyle = skinGrad(ctx, 0, cy, 15, SKIN);
    ctx.beginPath();
    ctx.moveTo(-13, cy - 4);
    ctx.quadraticCurveTo(-13.5, cy - 17, 0, cy - 17.5);
    ctx.quadraticCurveTo(13.5, cy - 17, 13, cy - 4);
    ctx.quadraticCurveTo(12.5, cy + 9, 6, cy + 13);
    ctx.quadraticCurveTo(0, cy + 15.5, -6, cy + 13);
    ctx.quadraticCurveTo(-12.5, cy + 9, -13, cy - 4);
    ctx.fill();
    // 髪
    const hg = ctx.createLinearGradient(-10, cy - 20, 10, cy - 8);
    hg.addColorStop(0, '#3a3430'); hg.addColorStop(0.5, '#1e1a18'); hg.addColorStop(1, '#141210');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-13.8, cy - 2);
    ctx.quadraticCurveTo(-15.5, cy - 15, -8, cy - 19.5);
    ctx.quadraticCurveTo(0, cy - 23, 9, cy - 19.5);
    ctx.quadraticCurveTo(15.5, cy - 15, 13.8, cy - 3);
    ctx.quadraticCurveTo(12.5, cy - 9, 10, cy - 11);
    ctx.quadraticCurveTo(3, cy - 13.5, -4, cy - 11.5);
    ctx.quadraticCurveTo(-9, cy - 10.5, -12, cy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-7, cy - 18.5); ctx.quadraticCurveTo(0, cy - 21, 6, cy - 18.5); ctx.stroke();

    // 表情
    const open = Math.max(0, (me.blink > 0 ? 0.05 : 1) * G.clamp(1 - (L - 0.35) / 1.1, 0, 1));
    const ey = cy - 2;
    // 眉
    ctx.strokeStyle = '#2a2220'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    const browUp = mid * 1.5 + me.surprise * 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 2.5, ey - 5 - browUp * 0.6 + big * 1);
      ctx.quadraticCurveTo(s * 6, ey - 7.5 - browUp, s * 9.5, ey - 5.5 - browUp * 0.5);
      ctx.stroke();
    }
    eye(ctx, -5.6, ey, open, 1.55, me.gx, me.gy);
    eye(ctx, 5.6, ey, open, 1.55, me.gx, me.gy);
    // めがね
    ctx.strokeStyle = 'rgba(40,36,34,0.95)'; ctx.lineWidth = 0.9;
    for (const s of [-1, 1]) { G.rrect(ctx, s * 5.6 - 4.6, ey - 3.3, 9.2, 6.6, 2.4); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-1, ey - 1); ctx.quadraticCurveTo(0, ey - 2, 1, ey - 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10.2, ey - 1.5); ctx.lineTo(-13, ey - 2.5); ctx.moveTo(10.2, ey - 1.5); ctx.lineTo(13, ey - 2.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.7;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 5.6 - 2.6, ey + 1.6); ctx.lineTo(s * 5.6 - 0.6, ey - 2); ctx.stroke(); }
    // 鼻
    ctx.fillStyle = 'rgba(190,120,95,0.45)';
    G.ellipse(ctx, 0.6, cy + 3.6, 2.2, 1.2); ctx.fill();
    // ほお
    blush(ctx, -8.5, cy + 4.5, 5, 0.12 + L * 0.1);
    blush(ctx, 8.5, cy + 4.5, 5, 0.12 + L * 0.1);
    // 口
    const mw = 3.6 + L * 1.1;
    const mh = L < 0.25 && !me.sneeze ? 0 : (0.9 + L * 1.4) * (0.55 + 0.6 * pu);
    mouth(ctx, 0, cy + 7.5, mw, mh, { teeth: true });
    // うれし涙
    if (L > 2.1) {
      tearDrop(ctx, -10.5, ey + 1.5, 1.4);
      tearDrop(ctx, 10.5, ey + 1.5, 1.4);
    }
    for (const d of me.tears) tearDrop(ctx, d.side * 11, ey + 3 + d.y, 1.2);
  }

  // ---------- おばあちゃん ----------
  const GSKIN = [240, 206, 180];
  function drawGranny(ctx, me, t) {
    const L = me.L, pu = me.pulse;
    const big = G.clamp((L - 1.8) / 1.0, 0, 1);
    const mid = G.clamp((L - 0.6) / 1.0, 0, 1);
    const br = Math.sin(t * 1.4 + me.seed) * 0.7;
    const sit = me.sit;
    const CARD = [178, 112, 132], SKIRT = [104, 96, 118], STOCK = [222, 192, 166], SHOE = [92, 62, 46];
    const walkB = me.walking ? Math.abs(Math.sin(me.walk)) * 2 : 0;
    // 腰の高さ
    const hipY = G.lerp(-80, -50, sit);
    // 足
    const legSw = me.walking ? Math.sin(me.walk) * 5 : 0;
    for (const s of [-1, 1]) {
      const lift = me.walking ? Math.max(0, Math.sin(me.walk + (s > 0 ? Math.PI : 0))) * 4 : 0;
      ctx.fillStyle = G.rgb(SHOE);
      G.ellipse(ctx, s * 7 + legSw * s * 0.2, -2.5 - lift, 6.5, 3.4); ctx.fill();
      tube(ctx, s * 6.5, -4 - lift, s * 7 + legSw * s * 0.2, G.lerp(-46, -40, sit), 8, STOCK, true);
    }
    // スカート
    if (sit > 0.5) {
      // ひざ（手前に出ている）
      const sg = ctx.createLinearGradient(0, -54, 0, -38);
      sg.addColorStop(0, G.rgb(G.shade(SKIRT, 1.15))); sg.addColorStop(1, G.rgb(G.shade(SKIRT, 0.85)));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-19, -52); ctx.quadraticCurveTo(-21, -40, -14, -37);
      ctx.lineTo(14, -37); ctx.quadraticCurveTo(21, -40, 19, -52);
      ctx.quadraticCurveTo(0, -58, -19, -52);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -55); ctx.lineTo(0, -38); ctx.stroke();
    } else {
      const sg = ctx.createLinearGradient(-18, 0, 18, 0);
      sg.addColorStop(0, G.rgb(G.shade(SKIRT, 1.12))); sg.addColorStop(1, G.rgb(G.shade(SKIRT, 0.8)));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-15, hipY); ctx.lineTo(15, hipY);
      ctx.lineTo(19 + legSw * 0.2, -40); ctx.quadraticCurveTo(0, -37, -19 - legSw * 0.2, -40);
      ctx.closePath(); ctx.fill();
    }
    // 上半身
    ctx.save();
    const lean = big * 0.12 * (0.7 + 0.3 * Math.sin(t * 3)) + Math.sin(t * 11) * 0.02 * mid + me.rub * Math.sin(t * 28) * 0.03 + Math.sin(t * 0.9 + me.seed) * 0.01;
    ctx.translate(0, hipY - pu * 1.6 * Math.min(1, L) + br * 0.2 - walkB);
    ctx.rotate(lean);
    const cg = ctx.createLinearGradient(-19, 0, 19, 0);
    cg.addColorStop(0, G.rgb(G.shade(CARD, 1.12))); cg.addColorStop(0.5, G.rgb(CARD)); cg.addColorStop(1, G.rgb(G.shade(CARD, 0.75)));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-18, 2); ctx.lineTo(18, 2);
    ctx.quadraticCurveTo(19.5, -25, 17, -42);
    ctx.quadraticCurveTo(14, -47, 7, -47);
    ctx.lineTo(-7, -47);
    ctx.quadraticCurveTo(-14, -47, -17, -42);
    ctx.quadraticCurveTo(-19.5, -25, -18, 2);
    ctx.fill();
    // ブラウス（V字）
    ctx.fillStyle = '#f6efe2';
    ctx.beginPath(); ctx.moveTo(-6.5, -47); ctx.lineTo(0, -26); ctx.lineTo(6.5, -47); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath(); ctx.moveTo(-6.5, -47); ctx.lineTo(0, -26); ctx.lineTo(-1, -26); ctx.lineTo(-7.5, -47); ctx.fill();
    // ボタン
    ctx.fillStyle = '#efe6d6';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(1.8, -20 + i * 7, 1.1, 0, 7); ctx.fill(); }
    // ブローチ
    ctx.fillStyle = '#d8b050'; ctx.beginPath(); ctx.arc(-9, -38, 1.6, 0, 7); ctx.fill();
    // 頭
    ctx.save();
    const tilt = -big * 0.1 + mid * Math.sin(t * 6) * 0.05 + me.gx * 0.06 + (big > 0 ? 0.12 * big : 0);
    ctx.translate(0, -48);
    ctx.rotate(tilt);
    ctx.fillStyle = G.rgb(G.shade(GSKIN, 0.88));
    ctx.fillRect(-4.5, -8, 9, 10);
    drawGrannyHead(ctx, me, t, L, pu, big, mid);
    ctx.restore();
    // 腕
    const shY = -42;
    let lh, le, rh, re;
    if (me.walking) {
      const sw = Math.sin(me.walk) * 5;
      lh = [-17 + sw * 0.3, 0]; le = [-20, -22];
      rh = [17 - sw * 0.3, 0]; re = [20, -22];
    } else if (sit > 0.5) {
      // ひざの上で編み物 → 口に手 → ひざをたたく
      const knit = L < 0.4 ? Math.sin(t * 6) * 1.2 : 0;
      lh = [G.lerp(-5 + knit, -6, mid), G.lerp(-2, -2, mid)];
      le = [-19, -18];
      rh = [G.lerp(5 - knit, 3, mid), G.lerp(-2, -55, mid)];
      re = [G.lerp(19, 15, mid), G.lerp(-18, -28, mid)];
      if (big > 0) {
        const pat = Math.max(0, Math.sin(t * 8));
        lh = [G.lerp(lh[0], -12, big), G.lerp(lh[1], 6 + pat * 5, big)];
      }
    } else {
      lh = [-14, 2]; le = [-20, -20];
      rh = [G.lerp(14, 3, mid), G.lerp(2, -55, mid)]; re = [G.lerp(20, 15, mid), G.lerp(-20, -28, mid)];
    }
    // 編み物（ひざの上）
    if (sit > 0.5 && mid < 0.5 && !me.walking) {
      ctx.strokeStyle = '#c8c0b0'; ctx.lineWidth = 1; ctx.lineCap = 'round';
      const kk = Math.sin(t * 6) * 1.2;
      ctx.beginPath(); ctx.moveTo(-14, -9 + kk); ctx.lineTo(4, 4); ctx.moveTo(14, -9 - kk); ctx.lineTo(-4, 4); ctx.stroke();
      ctx.fillStyle = '#d8404a';
      G.rrect(ctx, -6, -4, 12, 7, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      for (let i = -5; i < 6; i += 2) { ctx.beginPath(); ctx.moveTo(i, -3.5); ctx.lineTo(i + 1, 2.5); ctx.stroke(); }
    }
    arm(ctx, -16, shY, le[0], le[1], lh[0], lh[1], 9, G.shade(CARD, 1.05), GSKIN, null);
    arm(ctx, 16, shY, re[0], re[1], rh[0], rh[1], 9, G.shade(CARD, 0.88), GSKIN, null);
    ctx.restore();
    // 毛糸玉（座っているとき足元）
    if (sit > 0.5) {
      const yg = ctx.createRadialGradient(-22, -7, 1, -20, -5, 6);
      yg.addColorStop(0, '#f06a70'); yg.addColorStop(1, '#b02a34');
      ctx.fillStyle = yg; ctx.beginPath(); ctx.arc(-20, -5, 5.5, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.arc(-20, -5, 3.5, 0.3, 2.6); ctx.stroke();
    }
  }

  function drawGrannyHead(ctx, me, t, L, pu, big, mid) {
    const cy = -14;
    // 後ろ髪のボリューム
    ctx.fillStyle = '#c9c7c4';
    for (const [x, y, r] of [[-12, -6, 5], [12, -6, 5], [-13, -13, 5.5], [13, -13, 5.5]]) { ctx.beginPath(); ctx.arc(x, cy + y + 6, r, 0, 7); ctx.fill(); }
    // 耳
    for (const s of [-1, 1]) {
      ctx.fillStyle = G.rgb(G.shade(GSKIN, 0.92));
      G.ellipse(ctx, s * 12, cy + 1, 2.4, 3.6); ctx.fill();
      ctx.fillStyle = '#e8e0d0'; ctx.beginPath(); ctx.arc(s * 12.2, cy + 4.5, 1, 0, 7); ctx.fill(); // 真珠のイヤリング
    }
    ctx.fillStyle = skinGrad(ctx, 0, cy, 14, GSKIN);
    ctx.beginPath();
    ctx.moveTo(-12, cy - 3);
    ctx.quadraticCurveTo(-12.5, cy - 15, 0, cy - 15.5);
    ctx.quadraticCurveTo(12.5, cy - 15, 12, cy - 3);
    ctx.quadraticCurveTo(11.5, cy + 9, 5.5, cy + 12);
    ctx.quadraticCurveTo(0, cy + 14, -5.5, cy + 12);
    ctx.quadraticCurveTo(-11.5, cy + 9, -12, cy - 3);
    ctx.fill();
    // ふんわりパーマの白髪
    const curls = [[-11, -9, 4.2], [-8, -14, 4.6], [-3, -17, 4.8], [3, -17, 4.8], [8, -14, 4.6], [11, -9, 4.2], [-12.5, -3, 3.4], [12.5, -3, 3.4], [0, -19, 4]];
    for (const [x, y, r] of curls) {
      const g = ctx.createRadialGradient(x - r * 0.3, cy + y - r * 0.4, 0.5, x, cy + y, r);
      g.addColorStop(0, '#fbfaf8'); g.addColorStop(1, '#bdbab6');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy + y, r, 0, 7); ctx.fill();
    }
    const open = Math.max(0, (me.blink > 0 ? 0.05 : 1) * G.clamp(1 - (L - 0.25) / 1.0, 0, 1));
    const ey = cy - 1;
    // 眉
    ctx.strokeStyle = '#9a8a80'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 2.5, ey - 4.6 - mid); ctx.quadraticCurveTo(s * 5.5, ey - 6.2 - mid * 1.4, s * 8.5, ey - 4.6 - mid * 0.6); ctx.stroke();
    }
    eye(ctx, -5, ey, open * 0.85, 1.35, me.gx, me.gy, '#3a2a22');
    eye(ctx, 5, ey, open * 0.85, 1.35, me.gx, me.gy, '#3a2a22');
    // 目じりのしわ（笑うと深く）
    ctx.strokeStyle = `rgba(170,120,100,${0.25 + mid * 0.4})`; ctx.lineWidth = 0.6;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 8.5, ey + 0.5); ctx.lineTo(s * 10.2, ey + 1.6); ctx.moveTo(s * 8.6, ey - 0.5); ctx.lineTo(s * 10.3, ey - 1.2); ctx.stroke(); }
    // 丸めがね
    ctx.strokeStyle = '#b89448'; ctx.lineWidth = 0.75;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 5, ey + 0.2, 3.9, 0, 7); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-1.1, ey); ctx.quadraticCurveTo(0, ey - 1, 1.1, ey); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.6;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 5, ey + 0.2, 3.1, 3.6, 4.3); ctx.stroke(); }
    ctx.fillStyle = 'rgba(190,130,110,0.4)';
    G.ellipse(ctx, 0.4, cy + 4, 1.8, 1.1); ctx.fill();
    blush(ctx, -7.5, cy + 5, 4.6, 0.16 + L * 0.1);
    blush(ctx, 7.5, cy + 5, 4.6, 0.16 + L * 0.1);
    const mw = 3 + L * 0.9;
    const mh = L < 0.25 ? 0 : (0.7 + L * 1.1) * (0.55 + 0.6 * pu);
    mouth(ctx, 0, cy + 7.5, mw, mh, { teeth: true, line: '#a0504a' });
    if (L > 2.1) { tearDrop(ctx, -9.5, ey + 2, 1.2); tearDrop(ctx, 9.5, ey + 2, 1.2); }
    for (const d of me.tears) tearDrop(ctx, d.side * 9.8, ey + 3 + d.y, 1.1);
  }

  // ---------- 柴犬 ----------
  const OR = [214, 134, 62], ORD = [176, 98, 40], CR = [250, 240, 222];
  function drawDog(ctx, me, t) {
    const L = me.L, pu = me.pulse;
    const big = G.clamp((L - 1.8) / 1.0, 0, 1);
    const mid = G.clamp((L - 0.5) / 1.0, 0, 1);
    const wagSpeed = 3 + L * 9 + (me.walking ? 6 : 0);
    const wag = Math.sin(t * wagSpeed + me.seed);
    const wig = Math.sin(t * 12) * 0.07 * mid + me.rub * Math.sin(t * 26) * 0.05;
    const hop = me.hop;
    const pant = L > 0.15 ? 1 : (Math.sin(t * 0.4 + me.seed) > 0.6 ? 0.6 : 0);
    const stand = me.walking ? 1 : 0;
    ctx.save();
    ctx.translate(0, -hop);
    // しっぽ（くるん・体の後ろ）
    ctx.save();
    ctx.translate(10 + wag * 4, -34 - stand * 6);
    ctx.rotate(wag * 0.25);
    ctx.strokeStyle = G.rgb(OR); ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(4, -6, 6, Math.PI * 0.9, Math.PI * 2.6); ctx.stroke();
    ctx.strokeStyle = G.rgb(CR); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(4, -6, 5, Math.PI * 1.6, Math.PI * 2.4); ctx.stroke();
    ctx.restore();
    // 後ろ足（おしり）
    ctx.save();
    ctx.rotate(wig * 0.5);
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(s * 13 - 3, -14, 2, s * 13, -11, 13);
      g.addColorStop(0, G.rgb(G.mixColor(OR, [255, 220, 170], 0.25))); g.addColorStop(1, G.rgb(ORD));
      ctx.fillStyle = g;
      G.ellipse(ctx, s * 13, -10 - stand * 6, 10, 12 - stand * 3); ctx.fill();
      ctx.fillStyle = G.rgb(CR);
      G.ellipse(ctx, s * 15, -2, 6, 3); ctx.fill();
    }
    // 胴
    const bg = ctx.createLinearGradient(-16, 0, 16, 0);
    bg.addColorStop(0, G.rgb(G.mixColor(OR, [255, 220, 170], 0.2))); bg.addColorStop(1, G.rgb(ORD));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-14, -4 - stand * 8); ctx.quadraticCurveTo(-17, -26, -10, -40);
    ctx.lineTo(10, -40); ctx.quadraticCurveTo(17, -26, 14, -4 - stand * 8); ctx.closePath(); ctx.fill();
    // 胸の白
    const cg = ctx.createRadialGradient(-2, -30, 1, 0, -24, 14);
    cg.addColorStop(0, '#fffdf8'); cg.addColorStop(1, G.rgb(G.shade(CR, 0.92)));
    ctx.fillStyle = cg;
    G.ellipse(ctx, 0, -24 - stand * 3, 9, 15); ctx.fill();
    // 前足（うれしいと交互に足踏み）
    for (const s of [-1, 1]) {
      const step = mid > 0.3 ? Math.max(0, Math.sin(t * 10 + (s > 0 ? Math.PI : 0))) * 6 * mid : 0;
      const ws = me.walking ? Math.max(0, Math.sin(me.walk * 1.4 + (s > 0 ? Math.PI : 0))) * 5 : 0;
      const lift = Math.max(step, ws);
      ctx.fillStyle = G.rgb(OR);
      ctx.fillRect(s * 6 - 3.8, -30, 7.6, 28 - lift);
      ctx.fillStyle = G.rgb(CR);
      ctx.fillRect(s * 6 - 2.4, -26, 4.8, 24 - lift);
      G.ellipse(ctx, s * 6, -2 - lift, 4.4, 2.6); ctx.fill();
    }
    ctx.restore();
    // 頭
    ctx.save();
    const tilt = wig + Math.sin(t * 0.7 + me.seed) * 0.06 * (1 - mid) + me.gx * 0.1 + (me.idleKind === 1 && L < 0.3 ? 0.3 * G.smooth(Math.min(1, me.idle * 3)) : 0);
    ctx.translate(0, -42);
    ctx.rotate(tilt);
    ctx.translate(0, -pu * 1.5);
    const earBack = mid * 0.5 + me.rub * 0.3;
    const earTw = (me.idleKind === 2 ? Math.sin(t * 20) * 0.1 : 0);
    // 耳
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 8, -9);
      ctx.rotate(s * (0.25 + earBack) + (s > 0 ? earTw : 0));
      ctx.fillStyle = G.rgb(ORD);
      ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(0, -12 + earBack * 3); ctx.lineTo(5, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2d8b8';
      ctx.beginPath(); ctx.moveTo(-2.6, 1); ctx.lineTo(0, -8 + earBack * 2); ctx.lineTo(2.6, 1); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // 顔の毛
    const hg = ctx.createRadialGradient(-4, -6, 2, 0, -2, 16);
    hg.addColorStop(0, G.rgb(G.mixColor(OR, [255, 220, 170], 0.3))); hg.addColorStop(1, G.rgb(ORD));
    ctx.fillStyle = hg;
    G.ellipse(ctx, 0, -2, 14.5, 12.5); ctx.fill();
    // ほっぺの白（裏白）
    ctx.fillStyle = G.rgb(CR);
    G.ellipse(ctx, -7, 4, 7.5, 6); ctx.fill();
    G.ellipse(ctx, 7, 4, 7.5, 6); ctx.fill();
    G.ellipse(ctx, 0, 3, 6.5, 6.5); ctx.fill();
    // まろ眉
    ctx.fillStyle = G.rgb(CR);
    G.ellipse(ctx, -5.5, -8.5, 2, 1.3); ctx.fill();
    G.ellipse(ctx, 5.5, -8.5, 2, 1.3); ctx.fill();
    // 目
    const open = (me.blink > 0 ? 0.05 : 1) * G.clamp(1 - (L - 0.4) / 1.2, 0, 1);
    eye(ctx, -5.6, -4.5, open, 1.6, me.gx, me.gy, '#1a120c');
    eye(ctx, 5.6, -4.5, open, 1.6, me.gx, me.gy, '#1a120c');
    // 鼻
    ctx.fillStyle = '#1e1816';
    ctx.beginPath(); ctx.moveTo(-2.6, 0.5); ctx.quadraticCurveTo(0, -0.6, 2.6, 0.5); ctx.quadraticCurveTo(1.5, 3, 0, 3.2); ctx.quadraticCurveTo(-1.5, 3, -2.6, 0.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; G.ellipse(ctx, -0.8, 0.8, 0.9, 0.5); ctx.fill();
    // 口
    const mo = pant * (1.6 + L * 1.4) * (0.65 + 0.5 * pu + 0.25 * Math.sin(t * 14) * pant);
    if (mo < 0.5 && !me.sneeze) {
      ctx.strokeStyle = '#3a2a24'; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 3.2); ctx.lineTo(0, 5);
      ctx.moveTo(-3.5, 4.6); ctx.quadraticCurveTo(-1.5, 6.4, 0, 5); ctx.quadraticCurveTo(1.5, 6.4, 3.5, 4.6); ctx.stroke();
    } else {
      const m = Math.max(mo, me.sneeze ? 3 : 0);
      ctx.fillStyle = '#5a2224';
      ctx.beginPath();
      ctx.moveTo(-5.5, 4.2); ctx.quadraticCurveTo(0, 6, 5.5, 4.2);
      ctx.quadraticCurveTo(3.5, 5 + m * 1.6, 0, 5.5 + m * 1.7);
      ctx.quadraticCurveTo(-3.5, 5 + m * 1.6, -5.5, 4.2); ctx.fill();
      // 舌
      ctx.fillStyle = '#ec7a86';
      G.ellipse(ctx, 0, 6 + m * 1.6, 2.8, 1.8 + m * 0.6); ctx.fill();
      ctx.strokeStyle = 'rgba(160,40,60,0.5)'; ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.moveTo(0, 5 + m); ctx.lineTo(0, 7 + m * 1.8); ctx.stroke();
      ctx.strokeStyle = '#3a2a24'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(0, 3.2); ctx.lineTo(0, 4.6); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  // ---------- ねこ（3階の座布団で寝ている） ----------
  G.cat = { awake: 0, wakeT: 0, look: 0 };
  G.drawCat = function (ctx, p, t) {
    const cat = G.cat;
    const k = p.s / 100;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(k, k);
    const br = 1 + Math.sin(t * 1.3) * 0.03;
    const aw = G.smooth(cat.awake);
    const WHT = [246, 242, 236], ORG = [226, 150, 70], BLK = [50, 44, 42];
    // しっぽ
    const tw = Math.sin(t * 2.2) * 0.3;
    ctx.strokeStyle = G.rgb(ORG); ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(18, -6); ctx.quadraticCurveTo(26, -2, 18 + Math.cos(tw) * 6, 2 + Math.sin(tw) * 4); ctx.stroke();
    // 体（丸まって）
    const g = ctx.createRadialGradient(-4, -16, 2, 0, -10, 24);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, G.rgb(G.shade(WHT, 0.86)));
    ctx.fillStyle = g;
    G.ellipse(ctx, 2, -10 * br, 22, 11 * br); ctx.fill();
    // 三毛の模様
    ctx.fillStyle = G.rgb(ORG);
    G.ellipse(ctx, 8, -14 * br, 9, 6, 0.3); ctx.fill();
    ctx.fillStyle = G.rgb(BLK);
    G.ellipse(ctx, 15, -9 * br, 6, 5, -0.4); ctx.fill();
    // 頭
    ctx.save();
    ctx.translate(-14, -8 - aw * 9);
    ctx.rotate(-0.2 + aw * 0.2 + (aw > 0.5 ? Math.sin(t * 0.8) * 0.05 : 0));
    ctx.fillStyle = G.rgb(WHT);
    G.ellipse(ctx, 0, 0, 9, 7.5); ctx.fill();
    ctx.fillStyle = G.rgb(BLK);
    G.ellipse(ctx, -3, -4, 5, 3.5, -0.3); ctx.fill();
    for (const s of [-1, 1]) {
      ctx.fillStyle = s < 0 ? G.rgb(BLK) : G.rgb(ORG);
      ctx.beginPath(); ctx.moveTo(s * 2.5, -5.5); ctx.lineTo(s * 7, -12 + (1 - aw) * 2); ctx.lineTo(s * 8.5, -3); ctx.closePath(); ctx.fill();
    }
    if (aw > 0.5) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#c8d060'; G.ellipse(ctx, s * 3.6, -0.5, 1.9, 1.7); ctx.fill();
        ctx.fillStyle = '#111'; G.ellipse(ctx, s * 3.6 + cat.look * 0.5, -0.5, 0.6, 1.5); ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#3a3030'; ctx.lineWidth = 0.7;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 3.6, -1, 1.8, 0.2, Math.PI - 0.2); ctx.stroke(); }
    }
    ctx.fillStyle = '#e89a9a'; ctx.beginPath(); ctx.arc(0, 1.5, 0.9, 0, 7); ctx.fill();
    ctx.restore();
    // 前足
    ctx.fillStyle = G.rgb(WHT);
    G.ellipse(ctx, -8, -2, 5, 2.5); ctx.fill();
    ctx.restore();
  };
})();
