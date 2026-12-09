'use strict';
// 効果音はすべてその場で合成（ファイル不要）
(function () {
  const A = window.SND = {};
  let ac = null, master = null, amb = null, noiseBuf = null;
  A.ready = false;

  A.unlock = function () {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C();
    master = ac.createGain();
    master.gain.value = 0.7;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.ready = true;
    startAmbient();
  };

  function now() { return ac.currentTime; }
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(type, f0, f1, t, a, dec, peak, dest) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + dec);
    env(g, t, a, peak, dec);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + a + dec + 0.05);
  }
  function noise(t, dur, f, q, peak, type, a) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const fl = ac.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    const g = ac.createGain();
    env(g, t, a || 0.005, peak, dur);
    s.connect(fl); fl.connect(g); g.connect(master);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.1);
    return fl;
  }

  function startAmbient() {
    // 風のささやき
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 500;
    const g = ac.createGain(); g.gain.value = 0.035;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 0.09; lg.gain.value = 0.02;
    lfo.connect(lg); lg.connect(g.gain);
    s.connect(fl); fl.connect(g); g.connect(master);
    s.start(); lfo.start();
    amb = { g, fl };
  }
  A.setSun = function (k) {
    if (!amb) return;
    amb.fl.frequency.setTargetAtTime(500 + 500 * k, now(), 0.5);
  };

  A.chirp = function (vol) {
    if (!A.ready) return;
    const t = now();
    const n = 2 + (Math.random() * 3 | 0);
    const base = 2600 + Math.random() * 1400;
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.09 + Math.random() * 0.05);
      tone('sine', base * (1 + Math.random() * 0.2), base * 1.35, tt, 0.01, 0.07, 0.05 * (vol || 1));
    }
  };
  A.step = function (vol) {
    if (!A.ready) return;
    noise(now(), 0.05, 900 + Math.random() * 500, 1.2, 0.05 * (vol || 1));
  };
  // 「せー」「の」の太鼓
  A.beat = function (strong) {
    if (!A.ready) return;
    const t = now();
    tone('sine', strong ? 150 : 190, strong ? 60 : 90, t, 0.004, strong ? 0.45 : 0.25, strong ? 0.75 : 0.45);
    noise(t, 0.06, strong ? 1800 : 2400, 1.5, strong ? 0.25 : 0.15);
    tone('triangle', strong ? 523 : 392, strong ? 523 : 392, t, 0.005, 0.18, strong ? 0.12 : 0.08);
    if (strong) {
      const f = noise(t + 0.03, 0.55, 600, 0.8, 0.12, 'bandpass', 0.08);
      f.frequency.setValueAtTime(400, t + 0.03);
      f.frequency.exponentialRampToValueAtTime(2200, t + 0.5);
    }
  };
  A.thud = function (vol) {
    if (!A.ready) return;
    const t = now();
    tone('sine', 110, 45, t, 0.003, 0.3, 0.5 * (vol || 1));
    noise(t, 0.12, 300, 0.7, 0.18 * (vol || 1), 'lowpass');
  };
  A.rollback = function () {
    if (!A.ready) return;
    const t = now();
    tone('sine', 300, 140, t, 0.02, 0.55, 0.22);
    tone('triangle', 330, 196, t + 0.08, 0.02, 0.5, 0.08);
    noise(t, 0.7, 180, 0.6, 0.12, 'lowpass', 0.1);
  };
  A.join = function () {
    if (!A.ready) return;
    const t = now();
    tone('sine', 660, 990, t, 0.005, 0.12, 0.18);
    tone('sine', 990, 1320, t + 0.09, 0.005, 0.16, 0.16);
  };
  A.success = function (level) {
    if (!A.ready) return;
    const t = now();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    const n = 3 + Math.min(2, level | 0);
    for (let i = 0; i < n; i++) {
      tone('triangle', notes[i], notes[i], t + i * 0.09, 0.005, 0.5, 0.2);
      tone('sine', notes[i] * 2, notes[i] * 2, t + i * 0.09, 0.005, 0.3, 0.05);
    }
  };
  A.sunrise = function () {
    if (!A.ready) return;
    const t = now();
    const chord = [261.6, 329.6, 392, 523.25, 659.25, 784];
    chord.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + 1.2 + i * 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 4.6);
    });
    for (let i = 0; i < 14; i++) {
      const f = 1568 * Math.pow(2, (Math.random() * 12 | 0) / 12);
      tone('sine', f, f, t + 0.3 + i * 0.16, 0.01, 0.6, 0.04);
    }
    for (let i = 0; i < 4; i++) setTimeout(() => A.chirp(1.2), 900 + i * 600);
  };
  A.flutter = function () {
    if (!A.ready) return;
    const t = now();
    for (let i = 0; i < 10; i++) noise(t + i * 0.045, 0.04, 1400, 1.5, 0.08);
  };
  A.boing = function (vol) {
    if (!A.ready) return;
    const t = now();
    tone('sine', 140, 75, t, 0.003, 0.25, 0.4 * vol);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(420, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.35);
    env(g, t, 0.01, 0.12 * vol, 0.35);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.5);
  };
  A.fanfare = function () {
    if (!A.ready) return;
    const t = now();
    const seq = [[523.25, 0], [659.25, 0.14], [783.99, 0.28], [1046.5, 0.46], [783.99, 0.62], [1046.5, 0.78], [1318.5, 0.94]];
    seq.forEach(([f, d]) => {
      tone('triangle', f, f, t + d, 0.006, 0.45, 0.2);
      tone('sine', f * 2, f * 2, t + d, 0.006, 0.6, 0.05);
    });
    for (let i = 0; i < 8; i++) tone('sine', 2093 + i * 180, 2093 + i * 180, t + 1.1 + i * 0.07, 0.005, 0.5, 0.035);
  };
  A.rustle = function () {
    if (!A.ready) return;
    noise(now(), 0.18, 3000, 0.8, 0.06, 'highpass', 0.02);
  };
  A.giggle = function () {
    if (!A.ready) return;
    const t = now();
    const b = 600 + Math.random() * 200;
    for (let i = 0; i < 4; i++) tone('sine', b * (1.1 - i * 0.04), b * (0.95 - i * 0.04), t + i * 0.1, 0.01, 0.07, 0.07);
  };
})();
