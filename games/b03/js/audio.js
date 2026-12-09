// 音：すべて WebAudio で合成（外部ファイルなし）
(function () {
  'use strict';
  const B = window.B;
  const A = (B.audio = { ctx: null });
  let master = null, noiseBuf = null;
  let tickTimes = [];

  A.unlock = function () {
    if (!A.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        A.ctx = new AC();
        const comp = A.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 6;
        master = A.ctx.createGain();
        master.gain.value = 0.85;
        master.connect(comp);
        comp.connect(A.ctx.destination);
        const sr = A.ctx.sampleRate, len = sr * 2;
        noiseBuf = A.ctx.createBuffer(1, len, sr);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        startWind();
      } catch (e) {
        A.ctx = null;
      }
    }
    if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
  };

  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function noise(t, dur, type, freq, q, peak, attack, out) {
    const c = A.ctx;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    env(g, t, peak, attack, dur);
    src.connect(f); f.connect(g); g.connect(out || master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + attack + dur + 0.05);
    return f;
  }

  function tone(t, type, f0, f1, peak, attack, decay, out) {
    const c = A.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
    const g = c.createGain();
    env(g, t, peak, attack, decay);
    o.connect(g); g.connect(out || master);
    o.start(t); o.stop(t + attack + decay + 0.05);
  }

  // 着地：ドスン（人数で重く）
  A.thud = function (n) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    tone(t, 'sine', 120 - n * 10, 38, 0.22 + 0.09 * n, 0.008, 0.28 + n * 0.07);
    tone(t, 'triangle', 70, 34, 0.08 + 0.05 * n, 0.01, 0.25 + n * 0.05);
    noise(t, 0.18 + n * 0.04, 'lowpass', 260 + n * 70, 0.7, 0.1 + 0.05 * n, 0.004);
  };

  // 踏み切り：ふわっ
  A.whoosh = function (n) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const f = noise(t, 0.3, 'bandpass', 700, 1.2, 0.04 + 0.012 * n, 0.06);
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(1600, t + 0.3);
  };

  // どんぐりが地面に当たる：コツン（硬い木の実の音）
  A.tick = function (vol, pitch) {
    if (!A.ctx || vol < 0.02) return;
    const now = A.ctx.currentTime;
    tickTimes = tickTimes.filter((x) => now - x < 0.06);
    if (tickTimes.length > 3) return;
    tickTimes.push(now);
    const t = now + Math.random() * 0.012;
    const f = (1250 + Math.random() * 700) * (pitch || 1);
    const v = Math.min(vol, 1) * 0.16;
    tone(t, 'sine', f, f * 0.92, v, 0.001, 0.05);
    tone(t, 'sine', f * 2.63, f * 2.5, v * 0.35, 0.001, 0.025);
    noise(t, 0.012, 'highpass', 3500, 0.7, v * 0.5, 0.001);
  };

  // 葉ずれ：ザワザワ
  A.rustle = function (strength, dur) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const parts = 3 + Math.round(strength * 5);
    for (let i = 0; i < parts; i++) {
      const tt = t + (i / parts) * dur * 0.6 + Math.random() * 0.05;
      noise(tt, dur * (0.35 + Math.random() * 0.4), 'bandpass', 2600 + Math.random() * 2600, 0.9,
        0.025 + strength * 0.05, 0.05 + Math.random() * 0.08);
    }
  };

  // ともだちが来る：ぽろん
  A.pop = function () {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    tone(t, 'sine', 660, 660, 0.14, 0.005, 0.18);
    tone(t + 0.09, 'sine', 990, 990, 0.12, 0.005, 0.3);
    tone(t + 0.09, 'sine', 1980, 1980, 0.03, 0.005, 0.2);
  };

  // 木の実の雨：きらきらチャイム
  A.chime = function () {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const notes = [1046.5, 1318.5, 1568, 2093, 2637, 3136, 2637, 2093];
    notes.forEach((f, i) => {
      const tt = t + i * 0.11;
      tone(tt, 'sine', f, f, 0.09, 0.004, 1.3);
      tone(tt, 'sine', f * 2.76, f * 2.76, 0.02, 0.003, 0.5);
    });
  };

  // ハトの羽ばたき：バサバサ
  A.flap = function () {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    for (let i = 0; i < 7; i++) {
      noise(t + i * 0.075, 0.05, 'bandpass', 900 + Math.random() * 500, 0.8, 0.06, 0.012);
    }
  };

  // 小鳥のさえずり
  A.chirp = function () {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const n = 2 + ((Math.random() * 4) | 0);
    const base = 3200 + Math.random() * 1400;
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.09 + Math.random() * 0.04);
      tone(tt, 'sine', base * 1.15, base * 0.82, 0.022, 0.008, 0.06);
    }
  };

  // ハトの声：ポッポー（低く丸い）
  A.coo = function () {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    tone(t, 'sine', 380, 420, 0.035, 0.05, 0.22);
    tone(t + 0.3, 'sine', 430, 340, 0.04, 0.06, 0.4);
  };

  // そよ風（ずっと流れる）
  function startWind() {
    const c = A.ctx;
    const src = c.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.4;
    const g = c.createGain(); g.gain.value = 0.018;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.09;
    const lg = c.createGain(); lg.gain.value = 0.012;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(); lfo.start();
  }

  // 環境音のきっかけ（毎フレーム呼ぶ）
  let nextBird = 3;
  A.ambient = function (dt) {
    if (!A.ctx) return;
    nextBird -= dt;
    if (nextBird <= 0) {
      nextBird = 4 + Math.random() * 7;
      A.chirp();
    }
  };
})();
