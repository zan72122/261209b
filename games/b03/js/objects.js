// 落ちてくるもの：どんぐり・帽子・葉っぱ・土ぼこり（物理）
(function () {
  'use strict';
  const B = window.B;
  const O = (B.obj = { list: [], baked: [], dust: [] });
  const MAX_ACTIVE = 460, KEEP = 360;
  let bake = null;

  O.build = function () {
    bake = B.layer();
    O.bakeCanvas = bake.c;
    O.baked.forEach((o) => drawSettled(bake.g, o));
  };

  // 着地点（奥行き z）を決める：木の下に広がる
  function landZ(x) {
    let z = 690 + Math.pow(Math.random(), 0.9) * 300;
    if (Math.abs(x - B.cx) < 110 && z < 765) z = 765 + Math.random() * 40;
    return Math.min(z, 990);
  }

  // 木から落とす
  O.fromTree = function (x, y, spr, hanging) {
    const z = landZ(x);
    const h0 = Math.max(10, z - y);
    O.list.push({
      type: 'acorn', spr, x, z, h: h0, h0, vx: B.rand(-30, 30), vz: 0, vh: B.rand(-10, 70),
      rot: B.rand(-0.4, 0.4), vr: B.rand(-3, 3), s0: hanging ? 0.95 : 0.7, settled: false, age: 0,
    });
    // ときどき帽子だけ・葉っぱもいっしょに
    if (Math.random() < 0.16) O.cap(x + B.rand(-20, 20), y + B.rand(-10, 10));
    if (Math.random() < 0.22) O.leaf(x + B.rand(-40, 40), y + B.rand(-20, 20));
  };

  O.cap = function (x, y) {
    const z = landZ(x);
    O.list.push({
      type: 'cap', spr: (Math.random() * 2) | 0, x, z, h: Math.max(10, z - y), h0: Math.max(10, z - y),
      vx: B.rand(-40, 40), vz: 0, vh: B.rand(0, 60), rot: B.rand(-3, 3), vr: B.rand(-6, 6),
      s0: 0.7, settled: false, age: 0, flip: Math.random() < 0.5,
    });
  };

  O.leaf = function (x, y) {
    const z = 650 + Math.random() * 340;
    O.list.push({
      type: 'leaf', spr: (Math.random() * B.spr.leaves.length) | 0, x, z, h: Math.max(10, z - y), h0: Math.max(10, z - y),
      vx: B.rand(-20, 20), vz: 0, vh: -B.rand(40, 90), rot: B.rand(0, 6.28), vr: B.rand(-2, 2),
      s0: 0.7, settled: false, age: 0, ph: Math.random() * 6, fw: B.rand(1.5, 3.2), amp: B.rand(30, 70),
    });
  };

  O.puff = function (x, y, n, s) {
    for (let i = 0; i < n; i++) {
      O.dust.push({
        x: x + B.rand(-18, 18) * s, y: y + B.rand(-3, 3) * s, vx: B.rand(-60, 60) * s, vy: B.rand(-30, -5) * s,
        r: B.rand(8, 16) * s, life: 0, max: B.rand(0.6, 1.1),
      });
    }
  };

  function restAngle(r) {
    // 地面ではよこ向きに寝る
    const a = Math.round((r - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2;
    return a;
  }

  O.update = function (dt) {
    const g = 2600;
    const list = O.list;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      o.age += dt;
      if (o.settled) continue;
      const s = B.ds(o.z);
      if (o.type === 'leaf') {
        o.vh = Math.max(o.vh - 260 * dt, -(70 + 30 * Math.sin(o.age * 1.3 + o.ph)));
        o.h += o.vh * dt;
        o.x += (o.vx + Math.sin(o.age * o.fw + o.ph) * o.amp) * dt;
        o.rot += Math.cos(o.age * o.fw + o.ph) * 1.6 * dt + o.vr * dt * 0.3;
        if (o.h <= 0) { o.h = 0; o.vh = 0; o.settled = true; o.vx = 0; }
        continue;
      }
      o.vh -= g * s * dt;
      o.h += o.vh * dt;
      o.x += o.vx * dt;
      o.z = B.clamp(o.z + o.vz * dt, 600, 995);
      o.rot += o.vr * dt;
      if (o.h <= 0) {
        o.h = 0;
        const speed = -o.vh;
        if (speed > 70 * s) {
          const rest = o.type === 'cap' ? 0.3 : B.rand(0.3, 0.45);
          o.vh = speed * rest;
          o.vx = o.vx * 0.55 + B.rand(-60, 60) * s * Math.min(1, speed / 600);
          o.vz = o.vz * 0.5 + B.rand(-15, 15);
          o.vr = B.rand(-9, 9);
          if (o.type === 'acorn') B.audio.tick(Math.min(1, speed / 900) * (0.35 + 0.65 * s), 0.9 + Math.random() * 0.3);
          else B.audio.tick(Math.min(1, speed / 900) * 0.3, 0.7);
        } else {
          // ころころ転がって止まる
          o.vh = 0;
          o.vx *= Math.max(0, 1 - 3.2 * dt);
          o.vz *= Math.max(0, 1 - 4 * dt);
          const target = o.type === 'cap' ? 0 : restAngle(o.rot);
          o.rot += (target - o.rot) * Math.min(1, 6 * dt) + o.vx * dt * 0.06;
          if (Math.abs(o.vx) < 4 && Math.abs(o.vz) < 3) { o.settled = true; o.rot = target + B.rand(-0.25, 0.25); }
        }
      }
    }
    // 古くて止まったものは地面に焼き付けて軽くする
    if (list.length > MAX_ACTIVE) {
      let need = list.length - KEEP;
      const keep = [];
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        if (need > 0 && o.settled) {
          const b = { type: o.type, spr: o.spr, x: o.x, z: o.z, rot: o.rot, flip: o.flip };
          O.baked.push(b);
          drawSettled(bake.g, b);
          need--;
        } else keep.push(o);
      }
      O.list = keep;
      if (O.baked.length > 2600) {
        O.baked.splice(0, 600);
        bake.g.setTransform(1, 0, 0, 1, 0, 0);
        bake.g.clearRect(0, 0, bake.c.width, bake.c.height);
        bake.g.setTransform(B.px, 0, 0, B.px, 0, 0);
        O.baked.forEach((o) => drawSettled(bake.g, o));
      }
    }
    // 土ぼこり
    O.dust = O.dust.filter((d) => {
      d.life += dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.vx *= 1 - 2 * dt; d.vy *= 1 - 2 * dt;
      d.r += 14 * dt;
      return d.life < d.max;
    });
  };

  // 地面がゆれる → 止まっていたものが跳ねる
  O.quake = function (n) {
    const p = 0.35 + 0.13 * n;
    O.list.forEach((o) => {
      if (!o.settled || Math.random() > p) return;
      const s = B.ds(o.z);
      if (o.type === 'leaf') {
        if (n < 3) return;
        o.settled = false; o.h = 1; o.vh = B.rand(10, 30) * n * s; o.vx = B.rand(-20, 20);
        return;
      }
      o.settled = false;
      o.h = 0.5;
      o.vh = B.rand(0.35, 1) * (70 + 85 * n) * s;
      o.vx = B.rand(-1, 1) * 25 * n * s;
      o.vr = B.rand(-8, 8);
    });
  };

  // 指でなぞる → 近くのものをはじく
  O.sweep = function (x0, y0, x1, y1, dt) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1) return 0;
    const vx = B.clamp(dx / Math.max(dt, 0.008), -1600, 1600), vy = B.clamp(dy / Math.max(dt, 0.008), -1600, 1600);
    let hit = 0;
    O.list.forEach((o) => {
      const sy = o.z - o.h;
      const t = B.clamp(((o.x - x0) * dx + (sy - y0) * dy) / (len * len), 0, 1);
      const d = Math.hypot(o.x - (x0 + dx * t), sy - (y0 + dy * t));
      const r = 34 * B.ds(o.z) + 10;
      if (d < r) {
        o.settled = false;
        o.vx = vx * 0.45 + B.rand(-30, 30);
        o.vz = B.clamp(vy * 0.25, -260, 260);
        if (o.type === 'leaf') { o.h = Math.max(o.h, 2); o.vh = B.rand(40, 120); }
        else { o.h = Math.max(o.h, 0.5); o.vh = Math.min(500, 120 + Math.abs(vx) * 0.12) * B.ds(o.z); o.vr = B.rand(-12, 12); }
        hit++;
      }
    });
    return hit;
  };

  function scaleOf(o) {
    const s = B.ds(o.z) * B.L.ws;
    if (o.settled || o.h0 <= 0) return s;
    const prog = B.clamp(1 - o.h / o.h0, 0, 1);
    return o.age < 3 && o.h0 > 60 ? B.lerp(o.s0 * B.L.ws, s, Math.min(1, prog * 1.4)) : s;
  }

  function drawOne(g, o) {
    const S = B.spr;
    const s = scaleOf(o);
    const y = o.z - o.h;
    if (o.type === 'leaf') {
      const img = S.leaves[o.spr];
      const k = (s * 0.95) / S.R;
      const flat = o.settled || o.h < 2;
      g.save();
      g.translate(o.x, y - (flat ? 0 : 6 * s));
      if (flat) g.scale(1, 0.5);
      g.rotate(o.rot);
      const fl = flat ? 1 : Math.cos(o.age * o.fw * 1.3 + o.ph);
      g.scale(k * (0.25 + 0.75 * Math.abs(fl)), k);
      g.drawImage(img, -img.width / 2, -img.height / 2);
      g.restore();
      return;
    }
    // 影
    const sh = B.clamp(1 - o.h / 300, 0, 1);
    if (sh > 0.05) {
      g.fillStyle = `rgba(40,30,15,${0.28 * sh})`;
      g.beginPath();
      g.ellipse(o.x + 2 * s, o.z + 2 * s, 9 * s * (0.6 + 0.4 * sh), 3.2 * s, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (o.type === 'cap') S.draw(g, S.caps[o.spr], o.x, y - 3 * s, o.rot, s * 0.9, o.flip);
    else S.draw(g, S.acorns[o.spr], o.x, y - 6 * s, o.rot, s * 1.2);
  }

  function drawSettled(g, o) {
    drawOne(g, { ...o, h: 0, h0: 0, settled: true, age: 9 });
  }

  // 地面にあるもの（キャラクターより奥に描く）
  O.drawGround = function (g) {
    O.list.forEach((o) => { if (o.settled || o.h < 1) drawOne(g, o); });
  };

  // 空中のもの → 描画リストに追加（奥行きで並べる）
  O.collect = function (arr) {
    O.list.forEach((o) => { if (!(o.settled || o.h < 1)) arr.push({ y: o.z, draw: (g) => drawOne(g, o) }); });
  };

  O.drawDust = function (g) {
    const img = B.spr.dust;
    O.dust.forEach((d) => {
      g.globalAlpha = 0.4 * (1 - d.life / d.max);
      g.drawImage(img, d.x - d.r, d.y - d.r * 0.6, d.r * 2, d.r * 1.2);
    });
    g.globalAlpha = 1;
  };

  O.countGround = function () {
    return O.baked.length + O.list.filter((o) => o.settled && o.type !== 'leaf').length;
  };
})();
