'use strict';
// 子ども（横向き）。歩く・押す・せーのでかがむ・ばんざい・手をふる
(function () {
  const R = G.R;
  const HIP = 0.52, TORSO = 0.30, HEADR = 0.118, UA = 0.165, FA = 0.165, TH = 0.255, SH = 0.255;

  function ik(ax, ay, bx, by, l1, l2, bend) {
    let dx = bx - ax, dy = by - ay;
    let d = Math.hypot(dx, dy);
    const maxd = l1 + l2 - 1e-4, mind = Math.abs(l1 - l2) + 1e-3;
    if (d > maxd) { bx = ax + dx / d * maxd; by = ay + dy / d * maxd; d = maxd; }
    if (d < mind) d = mind;
    const base = Math.atan2(by - ay, bx - ax);
    const c = G.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const ang = base + bend * Math.acos(c);
    return [ax + Math.cos(ang) * l1, ay + Math.sin(ang) * l1, bx, by];
  }
  const pol = (r, deg) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];

  class Kid {
    constructor(look, x, z) {
      this.look = look;
      this.sc = look.H / 1.1;
      this.x = x; this.z = z; this.y = G.groundY(x);
      this.tx = x; this.tz = z; this.speed = 2.2;
      this.face = 1; this.faceWant = 1;
      this.mode = 'free';
      this.act = 'hold';
      this.active = false;
      this.hop = null;
      this.vx = 0; this.vz = 0; this.spd = 0;
      this.phase = Math.random() * 6;
      this.t = Math.random() * 10;
      this.modeT = 0;
      this.blinkT = 1 + Math.random() * 3; this.blink = 0;
      this.pose = { lean: 0, crouch: 0, jump: 0, walk: 0 };
      this.hands = null; this.feet = null;
      this.pony = { a: -0.4, v: 0 };
      this.lookAround = 0;
      this.mouth = 'smile'; this.eyes = 'open';
      this.pushInfo = null;
      this.cheerJump = 0;
      this.drag = null;
      this.fallV = 0;
      this.stepAcc = 0;
      this.idleFidget = Math.random() * 5;
    }
    get sc2() { return this.sc; }
    goto(x, z, speed) { this.tx = x; this.tz = z; if (speed) this.speed = speed; }
    setMode(m) { if (this.mode !== m) { this.mode = m; this.modeT = 0; } }
    arrived() { return !this.hop && Math.abs(this.tx - this.x) < 0.06 && Math.abs(this.tz - this.z) < 0.06 && this.mode !== 'dragged' && this.mode !== 'fall'; }
    center() { return [G.px(this.x, this.z), G.py(this.y + 0.58 * this.look.H, this.z)]; }

    // 段の中に立たないように目標を直す
    fixTarget() {
      for (const st of G.steps) {
        if (this.tx > st.X - 0.2 && this.tx < st.X + 0.12) this.tx = this.tx < st.X - 0.04 ? st.X - 0.2 : st.X + 0.12;
      }
    }

    update(dt, ball) {
      this.t += dt; this.modeT += dt;
      // まばたき
      this.blinkT -= dt;
      if (this.blinkT < 0) { this.blink = 0.14; this.blinkT = 2.2 + Math.random() * 3.5; }
      if (this.blink > 0) this.blink -= dt;

      if (this.mode === 'dragged') {
        const d = this.drag;
        this.x += (d.x - this.x) * Math.min(1, dt * 18);
        this.y += (d.y - this.y) * Math.min(1, dt * 18);
        this.z += (d.z - this.z) * Math.min(1, dt * 10);
        this.spd = 0;
      } else if (this.mode === 'fall') {
        this.fallV -= 9.8 * dt;
        this.y += this.fallV * dt;
        const gy = G.groundY(this.x);
        if (this.y <= gy) {
          this.y = gy; this.fallV = 0; this.setMode('free');
          this.pose.crouch = 0.8;
          if (window.SND) SND.step(1.5);
          if (this.onLand) { const f = this.onLand; this.onLand = null; f(this); }
        }
      } else if (this.hop) {
        const h = this.hop;
        h.t += dt;
        const u = Math.min(1, h.t / h.T);
        const e = u * u * (3 - 2 * u);
        this.x = G.lerp(h.x0, h.x1, e);
        this.y = G.lerp(h.y0, h.y1, u) + 4 * h.ap * u * (1 - u);
        this.z += (this.tz - this.z) * Math.min(1, dt * 3);
        this.face = h.x1 > h.x0 ? 1 : -1;
        if (u >= 1) { this.hop = null; this.y = h.y1; this.pose.crouch = 0.6; if (window.SND) SND.step(1.2); }
      } else {
        this.fixTarget();
        let dx = this.tx - this.x, dz = this.tz - this.z;
        const dist = Math.hypot(dx, dz);
        let vx = 0, vz = 0;
        if (dist > 0.025) {
          // 押しているときは大玉にぴったりついていく
          const sp = this.mode === 'push' && dist < 0.9 ? Math.min(4, dist * 14 + 0.1) : Math.min(this.speed, dist * 5 + 0.15);
          vx = dx / dist * sp; vz = dz / dist * sp;
        }
        // 大玉をよける（押しているときは除く）
        if (ball && this.mode !== 'push' && dist > 0.05) {
          const bx = ball.x - this.x, bz = 0 - this.z;
          const bd = Math.hypot(bx, bz);
          if (bd < R + 0.45 && Math.abs(ball.y - R - this.y) < 0.4) {
            const push = (R + 0.45 - bd) * 6;
            vx -= bx / (bd || 1) * push; vz -= (bz / (bd || 1)) * push + (bz === 0 ? push : 0) * 0;
            if (Math.abs(bz) < 0.25) vz += (this.z >= 0 ? 1 : -1) * push;
          }
        }
        let nx = this.x + vx * dt;
        // 段差：のぼる・おりる
        for (const st of G.steps) {
          if (vx > 0 && this.x <= st.X - 0.2 + 1e-4 && nx > st.X - 0.2) {
            if (this.tx > st.X + 0.05) { this.hop = { x0: this.x, y0: this.y, x1: st.X + 0.28, y1: st.Y1, t: 0, T: 0.42, ap: 0.18 + st.h * 0.5 }; nx = this.x; vx = 0; }
            else nx = st.X - 0.2;
          } else if (vx < 0 && this.x >= st.X + 0.12 - 1e-4 && nx < st.X + 0.12) {
            if (this.tx < st.X - 0.1) { this.hop = { x0: this.x, y0: this.y, x1: st.X - 0.42, y1: st.Y0, t: 0, T: 0.36, ap: 0.12 }; nx = this.x; vx = 0; }
            else nx = st.X + 0.12;
          }
        }
        if (!this.hop) {
          this.x = nx; this.z = G.clamp(this.z + vz * dt, G.ZF + 0.45, G.ZN - 0.1);
          this.y = G.groundY(this.x);
        }
        this.vx = vx; this.vz = vz;
        this.spd = Math.hypot(vx, vz);
        if (Math.abs(vx) > 0.15 && this.mode !== 'push') this.face = vx > 0 ? 1 : -1;
        else if (this.spd < 0.15) this.face = this.faceWant;
        if (this.mode === 'push') this.face = this.faceWant;
        const prev = this.phase;
        this.phase += dt * (5 + this.spd * 4.2) * (this.spd > 0.05 ? 1 : 0) * (vx * this.face < -0.05 ? -1 : 1);
        if (Math.floor(prev / Math.PI) !== Math.floor(this.phase / Math.PI) && this.spd > 0.3 && window.SND && this.audible) SND.step(0.5);
      }
      this.computePose(dt, ball);
      // ポニーテールのゆれ
      const p = this.pony;
      const target = -0.45 - this.vx * this.face * 0.18 + (this.hop ? 0.4 : 0) + this.pose.lean * 0.5;
      p.v += ((target - p.a) * 40 - p.v * 4.5) * dt;
      p.v += (this.mode === 'cheer' ? Math.sin(this.t * 12) * 6 : 0) * dt;
      p.a += p.v * dt;
    }

    computePose(dt, ball) {
      const sc = this.sc;
      const t = this.t;
      let lean = 0.04, crouch = 0, jump = 0, walk = G.clamp(this.spd / 1.2, 0, 1);
      let handsMode = walk > 0.2 ? 'swing' : 'rest';
      let feetMode = 'stand';
      let mouth = 'smile', eyes = 'open';
      const breath = Math.sin(t * 2.2) * 0.006;
      if (this.hop) { feetMode = 'tuck'; handsMode = 'forward'; lean = 0.25; mouth = 'open'; }
      else if (this.mode === 'dragged') { feetMode = 'dangle'; handsMode = 'up'; mouth = 'open'; eyes = 'squint'; lean = -0.05; }
      else if (this.mode === 'fall') { feetMode = 'tuck'; handsMode = 'up'; mouth = 'open'; }
      else if (this.mode === 'push' && this.pushInfo) {
        const a = this.act;
        feetMode = 'push'; handsMode = 'push';
        lean = 0.42;
        if (a === 'sei') { crouch = 0.55; lean = 0.55; mouth = 'smile'; }
        else if (a === 'shove') { lean = 0.62; crouch = 0.1; mouth = 'effort'; eyes = 'squint'; }
        else if (a === 'strain') { lean = 0.5; crouch = 0.05; mouth = 'effort'; eyes = 'squint'; }
        else if (a === 'back') { lean = 0.05; crouch = 0.25; mouth = 'oh'; }
        if (walk > 0.3 && a !== 'sei') feetMode = 'pushwalk';
      } else if (this.mode === 'cheer') {
        handsMode = 'up'; mouth = 'open'; eyes = 'squint';
        const c = Math.abs(Math.sin(this.modeT * 6.5 + this.idleFidget));
        jump = c * 0.16; crouch = (1 - c) * 0.25;
        feetMode = 'stand';
        if (walk > 0.2) { handsMode = 'swing'; jump = 0; }
      } else if (this.mode === 'wait') {
        if (walk < 0.2) {
          handsMode = 'wave'; mouth = 'open';
          jump = Math.max(0, Math.sin(t * 7)) * 0.05 * (this.eager || 0.4);
        }
      } else if (this.mode === 'free') {
        if (walk < 0.2) {
          // ぶらぶら：ときどきつま先立ち
          const f = Math.sin(t * 0.7 + this.idleFidget);
          if (f > 0.93) jump = 0.02;
        }
      }
      // 着地のしゃがみの名残
      const P = this.pose;
      const k = 1 - Math.exp(-dt * 10);
      P.lean += (lean - P.lean) * k;
      P.crouch += (crouch - P.crouch) * (1 - Math.exp(-dt * 12));
      P.jump += (jump - P.jump) * (1 - Math.exp(-dt * 16));
      P.walk += (walk - P.walk) * k;
      this.mouth = mouth; this.eyes = eyes;

      // 骨格
      const hipx = -P.lean * 0.09;
      const hipy = HIP - P.crouch * 0.14 + P.jump + breath * 0.3;
      const dir = [Math.sin(P.lean), Math.cos(P.lean)];
      const sh = [hipx + dir[0] * 0.265, hipy + dir[1] * 0.265 + breath];
      const neck = [hipx + dir[0] * TORSO, hipy + dir[1] * TORSO + breath];
      const hl = P.lean * 0.5 + (this.mode === 'push' && this.act === 'strain' ? -0.15 : 0) + (this.mode === 'free' && walk < 0.2 ? Math.sin(t * 0.5 + this.idleFidget) * 0.08 : 0);
      const head = [neck[0] + Math.sin(hl) * HEADR * 0.95, neck[1] + Math.cos(hl) * HEADR * 0.95];
      this.sk = { hip: [hipx, hipy], sh, neck, head, hl, dir };

      // 足
      let fN, fF;
      const ph = this.phase;
      if (feetMode === 'tuck') { fN = [hipx + 0.12, hipy - 0.3]; fF = [hipx + 0.02, hipy - 0.32]; }
      else if (feetMode === 'dangle') { const s = Math.sin(t * 5) * 0.05; fN = [hipx + 0.05 + s, hipy - 0.47]; fF = [hipx - 0.03 - s, hipy - 0.46]; }
      else {
        let stN, stF;
        if (feetMode === 'push' || feetMode === 'pushwalk') {
          const back = this.act === 'shove' ? 0.34 : 0.26;
          stN = [hipx - back, 0]; stF = [hipx + 0.08, 0];
        } else { stN = [hipx + 0.035, 0]; stF = [hipx - 0.035, 0]; }
        const A = Math.min(0.2, 0.08 + this.spd * 0.06), L = 0.04 + Math.min(0.06, this.spd * 0.03);
        const gN = [hipx + A * Math.sin(ph), L * Math.max(0, Math.cos(ph))];
        const gF = [hipx + A * Math.sin(ph + Math.PI), L * Math.max(0, Math.cos(ph + Math.PI))];
        const w = feetMode === 'pushwalk' ? P.walk * 0.7 : P.walk;
        fN = [G.lerp(stN[0], gN[0], w), G.lerp(stN[1], gN[1], w) + P.jump * 0.9];
        fF = [G.lerp(stF[0], gF[0], w), G.lerp(stF[1], gF[1], w) + P.jump * 0.9];
      }
      this.feet = this.smoothPts(this.feet, [fN, fF], dt, 22);

      // 手
      let hN, hF;
      if (handsMode === 'push' && this.pushInfo) {
        const pi = this.pushInfo;
        const rz = Math.sqrt(Math.max(0.01, R * R - this.z * this.z));
        const swx = this.x + sh[0] * this.face * sc, swy = this.y + sh[1] * sc;
        let ax = swx - pi.bx, ay = swy - pi.by;
        const al = Math.atan2(ay, ax);
        const cN = [pi.bx + Math.cos(al - 0.12) * rz, pi.by + Math.sin(al - 0.12) * rz];
        const cF = [pi.bx + Math.cos(al + 0.1) * rz, pi.by + Math.sin(al + 0.1) * rz];
        hN = [(cN[0] - this.x) * this.face / sc, (cN[1] - this.y) / sc];
        hF = [(cF[0] - this.x) * this.face / sc, (cF[1] - this.y) / sc];
      } else if (handsMode === 'swing') {
        const amp = 0.5 + Math.min(0.5, this.spd * 0.25);
        const aN = -amp * Math.sin(ph), aF = -amp * Math.sin(ph + Math.PI);
        hN = [sh[0] + Math.sin(aN) * 0.3, sh[1] - Math.cos(aN) * 0.3 + 0.02];
        hF = [sh[0] + Math.sin(aF) * 0.3, sh[1] - Math.cos(aF) * 0.3 + 0.02];
      } else if (handsMode === 'up') {
        const w = Math.sin(t * 9) * 0.03;
        hN = [sh[0] + 0.12 + w, sh[1] + 0.29]; hF = [sh[0] - 0.02 - w, sh[1] + 0.3];
      } else if (handsMode === 'wave') {
        hN = [sh[0] + 0.1 + Math.sin(t * 9) * 0.07, sh[1] + 0.27];
        hF = [sh[0] + 0.02, sh[1] - 0.3];
      } else if (handsMode === 'forward') {
        hN = [sh[0] + 0.27, sh[1] + 0.04]; hF = [sh[0] + 0.24, sh[1] + 0.1];
      } else {
        const s = Math.sin(t * 2.2) * 0.008;
        hN = [sh[0] + 0.05, sh[1] - 0.3 + s]; hF = [sh[0] - 0.02, sh[1] - 0.3 + s];
      }
      this.hands = this.smoothPts(this.hands, [hN, hF], dt, handsMode === 'push' ? 40 : 16);
    }
    smoothPts(cur, tgt, dt, rate) {
      if (!cur) return tgt.map(p => p.slice());
      const k = 1 - Math.exp(-dt * rate);
      for (let i = 0; i < cur.length; i++) { cur[i][0] += (tgt[i][0] - cur[i][0]) * k; cur[i][1] += (tgt[i][1] - cur[i][1]) * k; }
      return cur;
    }

    shadow(ctx, sun) {
      const gy = this.mode === 'dragged' || this.mode === 'fall' || this.hop ? G.groundY(this.x) : this.y;
      const lift = Math.max(0, this.y - gy) + this.pose.jump;
      const k = 1 / (1 + lift * 3);
      const p = [G.px(this.x, this.z), G.py(gy, this.z)];
      ctx.fillStyle = `rgba(10,25,5,${0.32 * k})`;
      ctx.beginPath(); ctx.ellipse(p[0], p[1], 0.24 * k + 0.05, 0.07 * k + 0.02, 0, 0, 7); ctx.fill();
      if (sun > 0.02) {
        // 日なたの影：右奥へのびる
        const hgt = this.look.H * (0.9 - this.pose.crouch * 0.12);
        const vx = 0.433 * hgt, vy = 0.108 * hgt;
        ctx.save();
        ctx.translate(p[0] + vx * 0.5, p[1] + vy * 0.5);
        ctx.rotate(Math.atan2(vy, vx));
        ctx.fillStyle = `rgba(15,30,10,${0.24 * sun * k})`;
        ctx.beginPath(); ctx.ellipse(0, 0, Math.hypot(vx, vy) * 0.5 + 0.06, 0.09, 0, 0, 7); ctx.fill();
        ctx.restore();
      }
    }

    draw(ctx, sun, glow) {
      const L = this.look, sc = this.sc, sk = this.sk;
      if (!sk) return;
      const px = G.px(this.x, this.z), py = G.py(this.y, this.z);
      const lit = 0.84 + 0.18 * sun;
      const C = (hex, f) => G.rgb(G.hex(hex), (f || 1) * lit);
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(this.face * sc, sc);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (glow > 0.01) {
        const g = ctx.createRadialGradient(0, 0.6, 0.1, 0, 0.6, 0.75);
        g.addColorStop(0, `rgba(255,250,200,${0.5 * glow})`); g.addColorStop(1, 'rgba(255,250,200,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0.6, 0.75, 0, 7); ctx.fill();
      }
      const hip = sk.hip;
      // 奥の足・腕
      this.drawLeg(ctx, hip, this.feet[1], C, 0.8);
      this.drawArm(ctx, sk.sh, this.hands[1], C, 0.8);
      // 胴
      this.drawTorso(ctx, C);
      // 手前の足
      this.drawLeg(ctx, hip, this.feet[0], C, 1);
      if (L.bottom === 'skirt') this.drawSkirt(ctx, C);
      // 頭
      this.drawHead(ctx, C, sun);
      // 手前の腕
      this.drawArm(ctx, sk.sh, this.hands[0], C, 1);
      ctx.restore();
    }

    drawLeg(ctx, hip, foot, C, f) {
      const L = this.look;
      const [kx, ky] = ik(hip[0], hip[1], foot[0], foot[1], TH, SH, 1);
      const fx = foot[0], fy = foot[1];
      const legW = 0.078;
      // 太もも
      const thighCol = L.bottom === 'skirt' ? C(L.skin, f) : C(L.bottomColor, f);
      ctx.strokeStyle = thighCol; ctx.lineWidth = legW + (L.bottom === 'shorts' ? 0.02 : 0.005);
      ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(kx, ky); ctx.stroke();
      if (L.bottom === 'shorts') {
        // ひざ上は肌
        const mx = G.lerp(hip[0], kx, 0.6), my = G.lerp(hip[1], ky, 0.6);
        ctx.strokeStyle = C(L.skin, f); ctx.lineWidth = legW;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(kx, ky); ctx.stroke();
        ctx.strokeStyle = C(L.bottomColor, f); ctx.lineWidth = legW + 0.024;
        ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(G.lerp(hip[0], kx, 0.52), G.lerp(hip[1], ky, 0.52)); ctx.stroke();
      }
      // すね
      ctx.strokeStyle = L.bottom === 'pants' ? C(L.bottomColor, f) : C(L.skin, f);
      ctx.lineWidth = legW * (L.bottom === 'pants' ? 1.02 : 0.9);
      ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy + 0.03); ctx.stroke();
      // くつした
      if (L.bottom !== 'pants') {
        ctx.strokeStyle = C(L.sock || '#ffffff', f); ctx.lineWidth = legW * 0.92;
        ctx.beginPath(); ctx.moveTo(G.lerp(kx, fx, 0.78), G.lerp(ky, fy + 0.03, 0.78)); ctx.lineTo(fx, fy + 0.03); ctx.stroke();
      }
      // くつ
      ctx.fillStyle = C(L.shoe, f);
      ctx.beginPath(); ctx.ellipse(fx + 0.035, fy + 0.026, 0.066, 0.033, 0, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.75 * f})`;
      ctx.fillRect(fx - 0.03, fy - 0.004, 0.13, 0.012);
    }

    drawArm(ctx, sh, hand, C, f) {
      const L = this.look;
      const [ex, ey, hx, hy] = ik(sh[0], sh[1], hand[0], hand[1], UA, FA, -1);
      const w = 0.06;
      const sleeve = C(L.shirt, f);
      if (L.longSleeve) {
        ctx.strokeStyle = sleeve; ctx.lineWidth = w + 0.012;
        ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(ex, ey); ctx.lineTo(G.lerp(ex, hx, 0.8), G.lerp(ey, hy, 0.8)); ctx.stroke();
      } else {
        ctx.strokeStyle = C(L.skin, f); ctx.lineWidth = w * 0.9;
        ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.strokeStyle = sleeve; ctx.lineWidth = w + 0.022;
        ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(G.lerp(sh[0], ex, 0.5), G.lerp(sh[1], ey, 0.5)); ctx.stroke();
      }
      ctx.fillStyle = C(L.skin, f);
      ctx.beginPath(); ctx.arc(hx, hy, 0.034, 0, 7); ctx.fill();
    }

    drawTorso(ctx, C) {
      const L = this.look, sk = this.sk;
      const a = sk.hip, b = [sk.hip[0] + sk.dir[0] * 0.25, sk.hip[1] + sk.dir[1] * 0.25];
      ctx.strokeStyle = C(L.shirt); ctx.lineWidth = 0.19;
      ctx.beginPath(); ctx.moveTo(a[0], a[1] + 0.03); ctx.lineTo(b[0], b[1]); ctx.stroke();
      if (L.stripes) {
        // 縞は胴の向きに直角
        ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(-this.pose.lean);
        ctx.beginPath(); ctx.rect(-0.095, -0.07, 0.19, 0.4); ctx.clip();
        ctx.fillStyle = C(L.stripes);
        for (let y = 0.0; y < 0.32; y += 0.055) ctx.fillRect(-0.12, y, 0.24, 0.022);
        ctx.restore();
      }
      // 肩口の陰影
      ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 0.05;
      ctx.beginPath(); ctx.moveTo(a[0] + sk.dir[1] * 0.07, a[1] - sk.dir[0] * 0.07 + 0.03); ctx.lineTo(b[0] + sk.dir[1] * 0.07, b[1] - sk.dir[0] * 0.07); ctx.stroke();
      if (L.bottom !== 'skirt') {
        ctx.fillStyle = C(L.bottomColor);
        ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(-this.pose.lean * 0.7);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-0.1, -0.06, 0.2, 0.1, 0.04); else ctx.rect(-0.1, -0.06, 0.2, 0.1);
        ctx.fill(); ctx.restore();
      }
    }

    drawSkirt(ctx, C) {
      const L = this.look, sk = this.sk;
      const fl = Math.sin(this.t * 7) * 0.012 * (0.3 + this.pose.walk);
      ctx.save();
      ctx.translate(sk.hip[0], sk.hip[1] + 0.05);
      ctx.rotate(-this.pose.lean * 0.6);
      ctx.fillStyle = C(L.bottomColor);
      ctx.beginPath();
      ctx.moveTo(-0.095, 0.02); ctx.lineTo(0.095, 0.02);
      ctx.lineTo(0.15 + fl, -0.17); ctx.quadraticCurveTo(0, -0.2, -0.16 - fl, -0.16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.moveTo(-0.02, 0.0); ctx.lineTo(0.02, 0); ctx.lineTo(0.03, -0.18); ctx.lineTo(-0.04, -0.18); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    drawHead(ctx, C, sun) {
      const L = this.look, sk = this.sk;
      const [hx, hy] = sk.head, r = HEADR;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-sk.hl * 0.6);
      // 首
      ctx.strokeStyle = C(L.skin, 0.92); ctx.lineWidth = 0.06;
      ctx.beginPath(); ctx.moveTo(-0.01, -r * 0.6); ctx.lineTo(-0.02, -r * 1.15); ctx.stroke();
      // 後ろ髪（ポニー・ふたつ結び）
      const hair = C(L.hair);
      if (L.style === 'pony') {
        ctx.save();
        const base = pol(r * 0.98, 150);
        ctx.translate(base[0], base[1]);
        ctx.rotate(Math.PI + this.pony.a * 0.9 - 0.2);
        ctx.fillStyle = hair;
        ctx.beginPath();
        ctx.moveTo(0, 0.035);
        ctx.quadraticCurveTo(0.12, 0.06, 0.2, -0.01);
        ctx.quadraticCurveTo(0.14, -0.05, 0, -0.035);
        ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#ff6f91';
        ctx.beginPath(); ctx.arc(base[0], base[1], 0.02, 0, 7); ctx.fill();
      }
      if (L.style === 'pigtail') {
        ctx.save();
        const base = pol(r * 0.92, 205);
        ctx.translate(base[0], base[1]);
        ctx.rotate(-Math.PI / 2 - 0.35 + this.pony.a * 0.4 + 0.45);
        ctx.fillStyle = hair;
        ctx.beginPath(); ctx.ellipse(0.08, 0, 0.09, 0.04, 0, 0, 7); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.arc(base[0], base[1], 0.022, 0, 7); ctx.fill();
      }
      // 顔
      const g = ctx.createRadialGradient(-r * 0.2, r * 0.35, r * 0.1, 0, 0, r * 1.1);
      g.addColorStop(0, C(L.skin, 1.05)); g.addColorStop(1, C(L.skin, 0.9));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
      // 鼻
      ctx.beginPath(); ctx.arc(r * 0.95, -r * 0.08, r * 0.14, 0, 7); ctx.fill();
      // 耳
      ctx.fillStyle = C(L.skin, 0.95);
      ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.05, r * 0.2, 0, 7); ctx.fill();
      ctx.strokeStyle = C(L.skin, 0.78); ctx.lineWidth = 0.008;
      ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.05, r * 0.1, -1, 2); ctx.stroke();
      // 髪
      this.drawHair(ctx, r, hair, C);
      // 目
      const ex = r * 0.55, ey = r * 0.12;
      ctx.fillStyle = '#2b211c'; ctx.strokeStyle = '#2b211c'; ctx.lineWidth = 0.01;
      if (this.eyes === 'squint' || this.blink > 0) {
        ctx.beginPath();
        if (this.eyes === 'squint') { ctx.moveTo(ex - 0.022, ey - 0.008); ctx.quadraticCurveTo(ex, ey + 0.022, ex + 0.022, ey - 0.008); }
        else { ctx.moveTo(ex - 0.02, ey); ctx.quadraticCurveTo(ex, ey - 0.01, ex + 0.02, ey); }
        ctx.stroke();
      } else {
        ctx.beginPath(); ctx.ellipse(ex, ey, 0.019, 0.027, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(ex + 0.006, ey + 0.01, 0.0065, 0, 7); ctx.fill();
      }
      // まゆ
      ctx.strokeStyle = C(L.hair, 0.9); ctx.lineWidth = 0.008;
      ctx.beginPath(); ctx.moveTo(ex - 0.02, ey + 0.045); ctx.quadraticCurveTo(ex, ey + 0.055, ex + 0.022, ey + 0.045); ctx.stroke();
      // ほっぺ
      ctx.fillStyle = `rgba(255,120,120,${0.28 + 0.1 * sun})`;
      ctx.beginPath(); ctx.ellipse(r * 0.42, -r * 0.3, 0.03, 0.02, 0, 0, 7); ctx.fill();
      // 口
      const mx = r * 0.72, my = -r * 0.42;
      ctx.strokeStyle = '#8a3b33'; ctx.lineWidth = 0.009;
      if (this.mouth === 'open') {
        ctx.fillStyle = '#9b3b3b';
        ctx.beginPath(); ctx.moveTo(mx - 0.03, my + 0.008); ctx.quadraticCurveTo(mx, my - 0.05, mx + 0.03, my + 0.012); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e88a8a';
        ctx.beginPath(); ctx.ellipse(mx, my - 0.02, 0.012, 0.007, 0, 0, 7); ctx.fill();
      } else if (this.mouth === 'effort') {
        ctx.beginPath(); ctx.moveTo(mx - 0.022, my); ctx.lineTo(mx + 0.018, my + 0.004); ctx.stroke();
      } else if (this.mouth === 'oh') {
        ctx.fillStyle = '#9b3b3b';
        ctx.beginPath(); ctx.ellipse(mx, my - 0.005, 0.011, 0.015, 0, 0, 7); ctx.fill();
      } else {
        ctx.beginPath(); ctx.moveTo(mx - 0.025, my + 0.008); ctx.quadraticCurveTo(mx, my - 0.02, mx + 0.024, my + 0.012); ctx.stroke();
      }
      ctx.restore();
    }

    drawHair(ctx, r, hair, C) {
      const L = this.look, st = L.style;
      ctx.fillStyle = hair;
      ctx.beginPath();
      const nape = st === 'bob' ? pol(r * 1.12, 250) : pol(r * 1.04, 232);
      ctx.moveTo(nape[0], nape[1]);
      ctx.arc(0, 0, r * (st === 'bob' ? 1.12 : 1.07), (st === 'bob' ? 250 : 232) * Math.PI / 180, 52 * Math.PI / 180, true);
      const fr = st === 'short' || st === 'cap' ? [r * 0.72, r * 0.5] : [r * 0.8, r * 0.36];
      ctx.lineTo(fr[0], fr[1]);
      ctx.quadraticCurveTo(r * 0.35, r * 0.55, r * 0.15, r * 0.4);
      ctx.quadraticCurveTo(r * 0.0, r * 0.25, -r * 0.02, r * 0.18);
      if (st === 'bob') { ctx.quadraticCurveTo(r * 0.12, -r * 0.4, r * 0.05, -r * 0.85); ctx.quadraticCurveTo(-r * 0.4, -r * 1.05, nape[0], nape[1]); }
      else { ctx.quadraticCurveTo(-r * 0.45, -r * 0.05, -r * 0.42, -r * 0.4); ctx.lineTo(nape[0], nape[1]); }
      ctx.closePath(); ctx.fill();
      // つや
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.014;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 100 * Math.PI / 180, 150 * Math.PI / 180); ctx.stroke();
      if (st === 'cap') {
        ctx.fillStyle = C(L.cap);
        ctx.beginPath(); ctx.arc(0, r * 0.12, r * 1.1, 5 * Math.PI / 180, 178 * Math.PI / 180); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.ellipse(r * 1.05, r * 0.2, r * 0.55, r * 0.1, -0.08, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.beginPath(); ctx.ellipse(r * 1.05, r * 0.17, r * 0.5, r * 0.05, -0.08, 0, 7); ctx.fill();
        ctx.fillStyle = C(L.cap, 1.2);
        ctx.beginPath(); ctx.arc(0, r * 1.2, r * 0.1, 0, 7); ctx.fill();
      }
      if (st === 'short') {
        ctx.fillStyle = hair;
        for (let i = 0; i < 4; i++) {
          const a = pol(r * 1.05, 70 + i * 28);
          ctx.beginPath(); ctx.arc(a[0], a[1], r * 0.12, 0, 7); ctx.fill();
        }
      }
    }
  }
  window.Kid = Kid;
})();
