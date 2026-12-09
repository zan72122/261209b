// 人物の動き：待つ・手を振る・歩いてくる・ならぶ・いっしょにジャンプ
(function () {
  'use strict';
  const B = window.B;
  const P = (B.people = { list: [] });

  // ジャンプの時間（全員おなじ → 同時に着地）
  P.TC = 0.13; P.TA = 0.62; P.TL = 0.22; P.JH = 100;
  P.DUR = P.TC + P.TA + P.TL;

  const DEFS = {
    girl: { kid: true, h: 238, skin: '#f7d6bd', hair: '#2a1b14', style: 'pig', top: '#f2808f', collar: '#ffffff',
      bottom: '#3b4f8c', bottomType: 'skirt', legs: '#f3efe6', shoes: '#d8323a' },
    boy: { kid: true, h: 232, skin: '#f3cfb2', hair: '#1e1611', style: 'short', hat: true, top: '#4a8ed8', pocket: true,
      bottom: '#6d5a44', bottomType: 'shorts', legs: '#f0c9aa', socks: '#ffffff', shoes: '#2f62c4' },
    mom: { kid: false, h: 332, skin: '#f5d4bc', hair: '#3b2517', style: 'pony', top: '#e6d0a8', coat: true,
      bottom: '#4b628c', bottomType: 'pants', legs: '#4b628c', shoes: '#8a5638' },
    dad: { kid: false, h: 356, skin: '#ecc6a6', hair: '#18120e', style: 'short', top: '#4f7d5b', stripes: true,
      bottom: '#3c3f4c', bottomType: 'pants', legs: '#3c3f4c', shoes: '#4a3a2e' },
  };
  // 列の位置（真ん中 → 左右へ）
  const OFF = [0, -1, 1, -2, 2];

  P.slotPos = function (i) {
    const o = OFF[i];
    return { x: B.cx + o * B.L.spacing, y: B.FRONT + Math.abs(o) * 7 };
  };

  function make(kind, home) {
    return {
      kind, def: DEFS[kind], dog: kind === 'dog', home, x: 0, y: 0, slot: -1, state: 'wait',
      jt: -1, jh: 0, crouch: 0, armUp: 0, tuck: 0, mouth: 0, hop: 0, hopV: 0, happy: 0,
      wavePh: Math.random() * 6, breath: Math.random() * 6, blinkT: 1 + Math.random() * 3, blink: 0,
      walkPh: 0, wag: 0, dir: 1, nextHop: 1 + Math.random() * 2, lean: 0,
    };
  }

  // 待っている場所（画面の左右、遊具のそば）
  function homes() {
    const VW = B.VW, cx = B.cx;
    const cl = (x) => B.clamp(x, 55, VW - 55);
    const it = B.bg.items;
    return {
      boy: { x: cl(it.sandbox.x + 40), y: 742 },
      dog: { x: cl(cx + VW * 0.27), y: 790 },
      mom: { x: cl(it.bench.x - 20), y: 712 },
      dad: { x: cl(cx - VW * 0.43), y: 700 },
    };
  }

  P.init = function () {
    P.list = [];
    const girl = make('girl', null);
    girl.state = 'line'; girl.slot = 0;
    P.list.push(girl);
    P.order = ['boy', 'dog', 'mom', 'dad'];
    const h = homes();
    P.order.forEach((k) => P.list.push(make(k, h[k])));
    P.layout();
  };

  P.layout = function () {
    const h = homes();
    P.list.forEach((p) => {
      if (p.home) { p.home = h[p.kind]; }
      if (p.state === 'wait') { p.x = p.home.x; p.y = p.home.y; }
      if (p.state === 'line') { const s = P.slotPos(p.slot); p.x = s.x; p.y = s.y; }
      if (p.state === 'walk') { const s = P.slotPos(p.slot); p.to = s; }
    });
  };

  P.inLine = () => P.list.filter((p) => p.state === 'line');
  P.waiting = () => P.list.filter((p) => p.state === 'wait');
  P.joinedCount = () => P.list.filter((p) => p.slot >= 0).length;

  function scaleOf(p) {
    return B.L.cs * B.ds(p.y) * (p.dog ? 1 : 1);
  }

  // さわれる範囲
  P.hit = function (x, y, pad) {
    let best = null, bd = 1e9;
    P.list.forEach((p) => {
      if (p.state !== 'wait') return;
      const sc = scaleOf(p);
      const h = (p.dog ? 120 : p.def.h) * sc;
      const w = (p.dog ? 70 : p.def.h * 0.22) * sc + (pad || 30);
      if (x > p.x - w && x < p.x + w && y > p.y - h - (pad || 30) && y < p.y + (pad || 30)) {
        const d = Math.abs(x - p.x);
        if (d < bd) { bd = d; best = p; }
      }
    });
    return best;
  };

  // ともだちを呼ぶ → 列のあいている場所へ走ってくる
  P.invite = function (p) {
    if (!p || (p.state !== 'wait' && p.state !== 'held')) return false;
    const used = P.list.map((q) => q.slot);
    let slot = 1;
    while (used.includes(slot)) slot++;
    p.slot = slot;
    p.from = { x: p.x, y: p.y };
    p.to = P.slotPos(slot);
    p.state = 'walk';
    p.walkT = 0;
    const d = Math.hypot(p.to.x - p.x, p.to.y - p.y);
    p.walkDur = B.clamp(d / 420, 0.9, 2.4);
    p.hopV = 260; // うれしくてぴょん
    B.audio.pop();
    return true;
  };

  P.grab = function (p) { p.state = 'held'; p.hopV = 0; p.hop = 0; };
  P.drag = function (p, x, y) {
    p.x = B.clamp(x, 30, B.VW - 30);
    p.y = B.clamp(y, 640, 980);
  };

  // 全員でジャンプ開始
  P.jumpAll = function () {
    let n = 0;
    P.list.forEach((p) => { if (p.state === 'line') { p.jt = 0; n++; } });
    return n;
  };

  function jumpPose(p) {
    const t = p.jt;
    if (t < P.TC) {
      const u = t / P.TC;
      p.crouch = B.smooth(u) * 0.9; p.jh = 0; p.armUp = 0; p.tuck = 0; p.mouth = 0.3;
    } else if (t < P.TC + P.TA) {
      const u = (t - P.TC) / P.TA;
      p.jh = 4 * P.JH * u * (1 - u);
      p.crouch = Math.max(0, 0.9 - u * 7);
      p.tuck = 0.5 * Math.sin(u * Math.PI);
      p.armUp = u < 0.75 ? Math.min(1, u * 5) : 1 - (u - 0.75) * 2;
      p.mouth = 1;
      p.hairSwing = (1 - 2 * u) * 0.8;
    } else if (t < P.DUR) {
      const v = (t - P.TC - P.TA) / P.TL;
      p.jh = 0; p.tuck = 0; p.crouch = Math.sin(v * Math.PI) * 0.85; p.armUp = 0.5 * (1 - v); p.mouth = 0.8;
      p.hairSwing = -0.6 * (1 - v);
    } else {
      p.jt = -1; p.crouch = 0; p.armUp = 0; p.mouth = 0.4; p.hairSwing = 0;
    }
  }

  P.update = function (dt) {
    P.list.forEach((p) => {
      p.breath += dt * 2.2;
      p.blinkT -= dt;
      if (p.blinkT <= 0) { p.blink = 0.13; p.blinkT = 2 + Math.random() * 3.5; }
      if (p.blink > 0) p.blink -= dt;
      p.wag += dt * (p.state === 'wait' || p.happy > 0 ? 16 : 9);
      if (p.happy > 0) p.happy -= dt;

      // 小さなぴょん（うれしい・呼んでる）
      if (p.hop > 0 || p.hopV > 0) {
        p.hopV -= 1500 * dt; p.hop += p.hopV * dt;
        if (p.hop <= 0) { p.hop = 0; p.hopV = 0; }
      }

      if (p.state === 'wait') {
        p.wavePh += dt * 7;
        p.nextHop -= dt;
        if (p.nextHop <= 0) { p.nextHop = 2.2 + Math.random() * 2.5; p.hopV = 190; }
        p.mouth = 0.5 + 0.3 * Math.sin(p.wavePh * 0.3);
        p.dir = p.x < B.cx ? 1 : -1;
      } else if (p.state === 'held') {
        p.wavePh += dt * 10;
        p.mouth = 1;
      } else if (p.state === 'walk') {
        p.walkT += dt;
        const u = Math.min(1, p.walkT / p.walkDur);
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        p.x = B.lerp(p.from.x, p.to.x, e);
        p.y = B.lerp(p.from.y, p.to.y, e);
        p.walkPh += dt * 13;
        p.dir = p.to.x > p.from.x ? 1 : -1;
        p.lean = (p.dir * 0.06) * Math.sin(u * Math.PI);
        p.mouth = 0.6;
        if (u >= 1) {
          p.state = 'line'; p.lean = 0; p.hopV = 220; p.arrivedAt = B.t;
          if (P.onArrive) P.onArrive(p);
        }
      } else if (p.state === 'line') {
        const s = P.slotPos(p.slot);
        p.x += (s.x - p.x) * Math.min(1, 8 * dt);
        p.y += (s.y - p.y) * Math.min(1, 8 * dt);
        if (p.dog) p.dir = p.x <= B.cx ? 1 : -1;
        if (p.jt >= 0) { p.jt += dt; jumpPose(p); }
        else {
          p.mouth += ((p.happy > 0 ? 1 : 0.15) - p.mouth) * Math.min(1, 6 * dt);
          p.armUp += ((p.happy > 0 ? 0.85 + 0.15 * Math.sin(B.t * 9) : 0) - p.armUp) * Math.min(1, 8 * dt);
          if (p.happy > 0 && p.hopV === 0 && p.hop === 0 && Math.random() < dt * 2.5) p.hopV = 230;
        }
      }
    });
  };

  P.cheer = function (sec) { P.list.forEach((p) => { if (p.state === 'line') p.happy = sec; }); };

  function pose(p) {
    const jh = (p.jt >= 0 ? p.jh : 0) + p.hop + (p.state === 'held' ? 26 + Math.sin(B.t * 6) * 4 : 0);
    return {
      jh, crouch: p.jt >= 0 ? p.crouch : 0, armUp: p.state === 'line' ? p.armUp : 0,
      tuck: p.jt >= 0 ? p.tuck : 0, mouth: p.mouth, breath: p.breath, blink: p.blink > 0,
      wave: p.state === 'wait' || p.state === 'held' ? p.wavePh : null,
      walk: p.state === 'walk' ? p.walkPh : null, lean: p.lean, hairSwing: p.hairSwing || 0,
      wag: p.wag, headTilt: p.state === 'wait' ? Math.sin(p.wavePh * 0.25) * 0.15 : 0,
      tilt: p.jt >= 0 && p.jh > 0 ? -0.15 * (1 - 2 * ((p.jt - P.TC) / P.TA)) : 0,
    };
  }

  P.collect = function (arr) {
    P.list.forEach((p) => {
      arr.push({
        y: p.y + (p.state === 'held' ? 200 : 0),
        draw: (g) => {
          const sc = scaleOf(p);
          const ps = pose(p);
          if (p.state === 'wait') ring(g, p, sc);
          if (p.dog) B.fig.dog(g, p.x, p.y, sc * 1.05, ps, p.dir);
          else B.fig.human(g, p.x, p.y, sc, p.def, ps);
        },
      });
    });
  };

  // 待っている子の足もとの光の輪（さわれるしるし）
  function ring(g, p, sc) {
    const a = 0.25 + 0.15 * Math.sin(B.t * 4 + p.wavePh * 0.1);
    const w = (p.dog ? 70 : p.def.h * 0.24) * sc;
    g.save();
    g.strokeStyle = `rgba(255,250,210,${a})`;
    g.lineWidth = 5 * sc;
    g.beginPath();
    g.ellipse(p.x, p.y + 2, w * (1 + 0.08 * Math.sin(B.t * 4)), w * 0.3, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  // 頭の上の位置（ヒントの手を出す場所）
  P.headPos = function (p) {
    const sc = scaleOf(p);
    const h = (p.dog ? 120 : p.def.h) * sc;
    return { x: p.x, y: p.y - h * 0.55 };
  };
})();
