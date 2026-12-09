// 手前の描画：洗濯ばさみ・ピンチハンガーの枠・舞う葉っぱ・しずく・スズメ・光
'use strict';

const Fore = (() => {
  const P = (x, y, z) => [CAM.px(x, z), CAM.py(y, z)];
  const air = [], floorLeaves = [], drops = [], splashes = [];
  const birds = [];
  const tmp = [0, 0, 0], tmp2 = [0, 0, 0];

  function build() {
    floorLeaves.length = 0;
    const r = U.rng(17);
    for (let i = 0; i < 7; i++) floorLeaves.push(newFloorLeaf(r, true));
    if (!birds.length) {
      for (let i = 0; i < 3; i++) birds.push({ st: 'perch', x: 0, y: 0, z: WORLD.railZ + 8, home: 0, t: 0, hop: 0, face: i % 2 ? 1 : -1, wing: 0, vx: 0, vy: 0, back: 0, seed: i * 3.1 });
    }
    birds.forEach((b, i) => { b.home = CAM.dw * (0.3 + i * 0.09) + i * 14; b.x = b.home; b.y = WORLD.railY - 6; b.st = 'perch'; });
  }

  function newFloorLeaf(r, init) {
    return {
      x: init ? 120 + r() * (CAM.dw - 240) : -40, z: WORLD.railZ + 30 + r() * 240,
      a: r() * 6.28, s: 8 + r() * 5, col: ['#b78a3e', '#9a7a3a', '#c99a46', '#7f9a46'][(r() * 4) | 0], v: 0, spin: 0,
    };
  }

  const R = U.rng(123);
  function spawnAir(n) {
    for (let i = 0; i < n; i++) {
      if (air.length > 70) return;
      air.push({
        x: -40 - R() * 200, y: 180 + R() * 520, z: 30 + R() * 200,
        vx: 200, vy: 0, vz: 0, a: R() * 6.28, sp: (R() - 0.5) * 12, f: R() * 6.28,
        s: 6 + R() * 6, col: ['#6fa451', '#8cbc5a', '#5f9447', '#b9c36a'][(R() * 4) | 0], life: 0,
      });
    }
  }

  let airAcc = 0, dropAcc = 0;
  function update(dt) {
    const t = G.t;
    // 空中の葉
    airAcc += dt * (G.windNow > 0.25 ? (G.windNow - 0.2) * 9 : 0) + dt * 0.12;
    if (G.climaxBurst > 0) airAcc += dt * 30 * G.climaxBurst;
    while (airAcc > 1) { airAcc -= 1; spawnAir(1); }
    for (let i = air.length - 1; i >= 0; i--) {
      const L = air[i];
      Wind.at(L.x, L.y, L.z, tmp);
      const k = 2.2;
      L.vx += (tmp[0] - L.vx) * k * dt;
      L.vy += ((tmp[1] - L.vy) * k + 180) * dt;
      L.vz += (tmp[2] * 0.2 - L.vz) * k * dt;
      L.x += L.vx * dt; L.y += L.vy * dt; L.z = U.clamp(L.z + L.vz * dt, 0, 260);
      L.a += L.sp * dt; L.f += (4 + Math.abs(L.vx) * 0.01) * dt;
      L.life += dt;
      if (L.y > WORLD.floorY - 4) { L.y = WORLD.floorY - 4; L.vy *= -0.2; L.vx *= 0.6; }
      if (L.x > CAM.dw + 80 || L.x < -400 || L.life > 25 || L.y < -300) air.splice(i, 1);
    }
    // 床の葉（風でかさかさ動く）
    for (let i = 0; i < floorLeaves.length; i++) {
      const L = floorLeaves[i];
      Wind.at(L.x, WORLD.floorY - 10, L.z, tmp);
      const push = Math.max(0, Math.hypot(tmp[0], tmp[2]) - 650) * 0.9;
      const dir = Math.atan2(tmp[2], tmp[0]);
      L.v += (push - L.v * 3) * dt;
      if (L.v < 0) L.v = 0;
      L.x += Math.cos(dir) * L.v * dt; L.z += Math.sin(dir) * L.v * dt * 0.3;
      L.spin += (L.v * 0.02 - L.spin) * dt * 4;
      L.a += L.spin * dt * (i % 2 ? 1 : -1);
      L.z = U.clamp(L.z, WORLD.railZ + 26, WORLD.sashZ - 30);
      if (L.x > CAM.dw + 30 || L.x < -60) { floorLeaves[i] = newFloorLeaf(R, false); }
    }
    // しずく（ぬれているあいだ）
    dropAcc += dt * (1 - G.dry) * 2.2;
    while (dropAcc > 1) {
      dropAcc -= 1;
      const cl = Laundry.cloths.filter(c => !c.blend);
      if (!cl.length) break;
      const c = cl[(R() * cl.length) | 0];
      const j = c.ny - 1, i = (R() * c.nx) | 0, k = (j * c.nx + i) * 3;
      // 形の外（透明なところ）からは落とさない
      const u = c.uv[(j * c.nx + i) * 2];
      if (u < 0.15 || u > 0.85) continue;
      drops.push({ x: c.p[k], y: c.p[k + 1] + 2, z: c.p[k + 2], vy: 0 });
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy += WORLD.gravity * dt; d.y += d.vy * dt;
      if (d.y >= WORLD.floorY) { splashes.push({ x: d.x, z: Math.max(d.z, WORLD.railZ + 30), t: 0 }); drops.splice(i, 1); }
    }
    for (let i = splashes.length - 1; i >= 0; i--) { splashes[i].t += dt; if (splashes[i].t > 0.5) splashes.splice(i, 1); }
    updateBirds(dt);
  }

  // ---- スズメ ----
  function updateBirds(dt) {
    for (const b of birds) {
      b.t += dt;
      if (b.st === 'perch') {
        b.hop = Math.max(0, b.hop - dt * 4);
        if (R() < dt * 0.5) { b.hop = 1; b.x += (R() - 0.5) * 24; b.face = R() < 0.5 ? -1 : 1; }
        b.x += (b.home - b.x) * dt * 0.2;
        if (G.windNow > 0.62 || G.climaxBurst > 0.1) flyAway(b);
      } else if (b.st === 'fly') {
        b.wing += dt * 26;
        b.vy -= 60 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y < -200 || b.x > CAM.dw + 100 || b.x < -100) { b.st = 'away'; b.back = 9 + R() * 8; }
      } else if (b.st === 'away') {
        b.back -= dt;
        if (b.back < 0 && G.windNow < 0.6 && G.climaxBurst < 0.05) {
          b.st = 'land'; b.x = b.home - 400 - R() * 200; b.y = WORLD.railY - 240 - R() * 120; b.face = 1;
        }
      } else if (b.st === 'land') {
        b.wing += dt * 22;
        const dx = b.home - b.x, dy = (WORLD.railY - 6) - b.y;
        const d = Math.hypot(dx, dy);
        if (d < 6) { b.st = 'perch'; b.x = b.home; b.y = WORLD.railY - 6; }
        else { const sp = Math.min(260, d * 2.5); b.x += dx / d * sp * dt; b.y += dy / d * sp * dt; }
      }
    }
  }
  function flyAway(b) {
    if (b.st !== 'perch') return;
    b.st = 'fly'; b.vx = (R() < 0.5 ? -1 : 1) * (160 + R() * 120); b.vy = -140 - R() * 60; b.face = Math.sign(b.vx);
  }
  // タップで近くのスズメは飛び立つ
  function poke(x, y) {
    for (const b of birds) {
      const p = P(b.x, b.y, b.z);
      if (Math.hypot(p[0] - CAM.px(x, 0), p[1] - CAM.py(y, 0)) < 140) flyAway(b);
    }
    // 床の葉もはねる
    for (const L of floorLeaves) {
      const p = P(L.x, WORLD.floorY, L.z);
      const d = Math.hypot(p[0] - CAM.px(x, 0), p[1] - CAM.py(y, 0));
      if (d < 220) L.v += (220 - d) * 2.2;
    }
  }

  function drawBird(g, b) {
    const p = P(b.x, b.y - b.hop * 8, b.z), k = CAM.s(b.z) * 0.9;
    g.save(); g.translate(p[0], p[1]); g.scale(b.face * k, k);
    if (b.st === 'perch') {
      g.fillStyle = 'rgba(0,0,0,0.15)'; g.beginPath(); g.ellipse(0, 2, 9, 2, 0, 0, 7); g.fill();
    }
    // しっぽ
    g.fillStyle = '#6b4a32';
    g.beginPath(); g.moveTo(-8, -8); g.lineTo(-20, -4); g.lineTo(-19, -1); g.lineTo(-7, -4); g.fill();
    // からだ
    const bg = g.createLinearGradient(0, -18, 0, 0);
    bg.addColorStop(0, '#8a6242'); bg.addColorStop(0.55, '#a77d58'); bg.addColorStop(1, '#e8dccb');
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, -8, 11, 8, -0.15, 0, 7); g.fill();
    // 頭
    g.fillStyle = '#7a4b2e'; g.beginPath(); g.arc(8, -15, 6, 0, 7); g.fill();
    g.fillStyle = '#f3eee6'; g.beginPath(); g.ellipse(9, -12.5, 4.5, 3, 0, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.ellipse(10.5, -12, 2, 1.8, 0, 0, 7); g.fill();
    g.beginPath(); g.arc(9.5, -16, 1.2, 0, 7); g.fill();
    g.fillStyle = '#3a3330'; g.beginPath(); g.moveTo(13.5, -15.5); g.lineTo(17, -14.5); g.lineTo(13.5, -13.3); g.fill();
    // つばさ
    if (b.st === 'perch') {
      g.fillStyle = '#6b4a32'; g.beginPath(); g.ellipse(-2, -9, 8, 5, -0.25, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-6, -9); g.lineTo(2, -10); g.stroke();
      g.strokeStyle = '#8a6a52'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-1, -1); g.lineTo(-1, 3); g.moveTo(3, -1); g.lineTo(3, 3); g.stroke();
    } else {
      const w = Math.sin(b.wing);
      g.fillStyle = '#6b4a32';
      g.beginPath(); g.moveTo(-3, -12); g.quadraticCurveTo(-6, -12 - 16 * w, 6, -12 - 20 * w); g.lineTo(4, -11); g.fill();
    }
    g.restore();
  }

  function drawClothespin(g, x, y, k, col, ang) {
    g.save(); g.translate(x, y); g.rotate(ang || 0); g.scale(k, k);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(-3.5, -9, 9, 26);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(-5, -12); g.lineTo(5, -12); g.lineTo(4, 6); g.lineTo(2.5, 16); g.lineTo(-2.5, 16); g.lineTo(-4, 6); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(-4, -11, 2.2, 22);
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(-5, 1, 10, 2);
    g.restore();
  }

  // ピンチハンガー：奥側（洗濯物より後ろ）
  function drawPinchBack(g) {
    for (const Pn of Laundry.pinches) {
      const hw = Pn.hw, hd = Pn.hd;
      const c = (lx, lz) => { Pn.point(lx, lz, tmp); return P(tmp[0], tmp[1], tmp[2]); };
      const hook = P(Pn.x, WORLD.poleY, 0);
      Pn.center(tmp2); const hub = P(tmp2[0], tmp2[1] - 26, tmp2[2]);
      // フック
      g.strokeStyle = '#d8dde2'; g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath(); g.arc(hook[0], hook[1] - 1, 9, Math.PI * 1.0, Math.PI * 2.1);
      g.lineTo(hub[0], hub[1]); g.stroke();
      // つり下げの腕
      g.strokeStyle = 'rgba(150,200,230,0.95)'; g.lineWidth = 2.2;
      for (const [lx, lz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
        const q = c(lx, lz); g.beginPath(); g.moveTo(hub[0], hub[1]); g.lineTo(q[0], q[1]); g.stroke();
      }
      // 奥と横の枠
      g.strokeStyle = '#9fcbe6'; g.lineWidth = 4.5;
      const a = c(-hw, -hd), b = c(hw, -hd), d = c(hw, hd), e = c(-hw, hd);
      g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.stroke();
      g.fillStyle = '#7fb8dc'; g.beginPath(); g.arc(hub[0], hub[1], 6, 0, 7); g.fill();
      for (const pg of Pn.pegs) {
        if (pg.lz > 0) continue;
        const q = c(pg.lx, pg.lz);
        drawClothespin(g, q[0], q[1] + 8, CAM.s(0) * 0.9, pg.color, 0);
      }
    }
  }
  // ピンチハンガー：手前側
  function drawPinchFront(g) {
    for (const Pn of Laundry.pinches) {
      const hw = Pn.hw, hd = Pn.hd;
      const c = (lx, lz) => { Pn.point(lx, lz, tmp); return P(tmp[0], tmp[1], tmp[2]); };
      const e = c(-hw, hd), d = c(hw, hd);
      g.strokeStyle = '#a8d2ec'; g.lineWidth = 4.8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(d[0], d[1]); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(e[0], e[1] - 1.5); g.lineTo(d[0], d[1] - 1.5); g.stroke();
      for (const pg of Pn.pegs) {
        if (pg.lz < 0) continue;
        const q = c(pg.lx, pg.lz);
        drawClothespin(g, q[0], q[1] + 8, CAM.s(Pn.hd) * 0.9, pg.color, 0);
      }
    }
  }

  function drawLeaf(g, x, y, s, a, f, col) {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(Math.cos(f), 1);
    g.fillStyle = col;
    g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.55, s, 0); g.quadraticCurveTo(0, s * 0.55, -s, 0); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke();
    g.restore();
  }

  // 床の葉・しずく（洗濯物より奥なので背景側に描く）
  function drawFloor(g) {
    for (const L of floorLeaves) {
      const p = P(L.x, WORLD.floorY, L.z), k = CAM.s(L.z);
      g.save(); g.translate(p[0], p[1]); g.scale(1, 0.5);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(2, 3, L.s * k, L.s * k * 0.5, L.a, 0, 7); g.fill();
      g.restore();
      drawLeaf(g, p[0], p[1] - 1, L.s * k, L.a * 0.3, 0.9 + Math.sin(L.a) * 0.3, L.col);
    }
    for (const s of splashes) {
      const p = P(s.x, WORLD.floorY, s.z), k = CAM.s(s.z), r = (3 + s.t * 30) * k;
      g.strokeStyle = `rgba(220,235,245,${0.6 * (1 - s.t / 0.5)})`; g.lineWidth = 1;
      g.beginPath(); g.ellipse(p[0], p[1], r, r * 0.3, 0, 0, 7); g.stroke();
    }
    for (const d of drops) {
      const p = P(d.x, d.y, d.z);
      g.fillStyle = 'rgba(225,240,250,0.85)';
      g.beginPath(); g.ellipse(p[0], p[1], 1.6, 2.6 + Math.min(6, d.vy * 0.004), 0, 0, 7); g.fill();
    }
    for (const b of birds) if (b.st === 'perch') drawBird(g, b);
  }

  function draw(g) {
    // 竿の洗濯ばさみ
    const cols = ['#f28fb0', '#7cc4ec', '#f7d25c', '#8fd08a'];
    let n = 0;
    for (const pc of Laundry.poleClips) {
      const k = pc.i * 3, p = pc.c.p;
      const q = P(p[k], p[k + 1], p[k + 2]);
      drawClothespin(g, q[0], q[1] - 2, 1.05, cols[n++ % 4], 0);
    }
    drawPinchFront(g);
    for (const b of birds) if (b.st !== 'perch' && b.st !== 'away') drawBird(g, b);
    for (const L of air) {
      const p = P(L.x, L.y, L.z), k = CAM.s(L.z);
      drawLeaf(g, p[0], p[1], L.s * k, L.a, L.f, L.col);
    }
    // 光：晴れたあとの差し込む光
    if (G.sun > 0.01) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const t = G.t;
      for (let i = 0; i < 5; i++) {
        const x0 = CAM.dw * (0.05 + i * 0.2) + Math.sin(t * 0.2 + i) * 30;
        const a = (0.045 + 0.02 * Math.sin(t * 0.5 + i * 2)) * G.sun * (1 + (G.climaxBurst || 0) * 1.5);
        const gg = g.createLinearGradient(x0, 0, x0 + 220, CAM.dh);
        gg.addColorStop(0, `rgba(255,240,200,${a})`); gg.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = gg;
        g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 90, 0); g.lineTo(x0 + 420, CAM.dh); g.lineTo(x0 + 250, CAM.dh); g.closePath(); g.fill();
      }
      g.restore();
    }
    // くもりの間は全体をすこし青灰色に
    if (G.sun < 0.99) {
      g.fillStyle = `rgba(60,72,92,${0.10 * (1 - G.sun)})`;
      g.fillRect(0, 0, CAM.dw, CAM.dh);
    }
    // 大風の瞬間のまぶしさ
    if (G.flash > 0.01) {
      g.fillStyle = `rgba(255,250,235,${G.flash * 0.35})`;
      g.fillRect(0, 0, CAM.dw, CAM.dh);
    }
  }

  return { build, update, draw, drawFloor, drawPinchBack, poke };
})();
