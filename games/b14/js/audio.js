// やさしい音（Web Audio で合成。最初のタッチで鳴りはじめる）
(function () {
  const B = window.B14;
  let ac = null, master = null, noiseBuf = null, ready = false;
  let windSrc = null, windGain = null, windFilt = null, windFilt2 = null;
  let windLvl = 0, lfoT = 0;
  const last = {};

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    master = ac.createGain();
    master.gain.value = 0.0;
    master.connect(comp);
    comp.connect(ac.destination);
    master.gain.setTargetAtTime(0.7, ac.currentTime, 0.6);
    // ノイズ（ピンク寄り）
    const len = ac.sampleRate * 3;
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099;
      b1 = 0.963 * b1 + w * 0.2965;
      b2 = 0.57 * b2 + w * 1.0527;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    }
    // 風
    windSrc = ac.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    windFilt = ac.createBiquadFilter();
    windFilt.type = 'bandpass';
    windFilt.frequency.value = 420;
    windFilt.Q.value = 0.7;
    windFilt2 = ac.createBiquadFilter();
    windFilt2.type = 'lowpass';
    windFilt2.frequency.value = 1400;
    windGain = ac.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilt);
    windFilt.connect(windFilt2);
    windFilt2.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    ready = true;
    document.addEventListener('visibilitychange', () => {
      if (!ac) return;
      if (document.hidden) ac.suspend(); else ac.resume();
    });
  }

  function out(x) {
    if (x === undefined || !ac.createStereoPanner) return master;
    const p = ac.createStereoPanner();
    p.pan.value = B.clamp((x - 800) / 1000, -0.8, 0.8);
    p.connect(master);
    return p;
  }

  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(0.0001, t + a, dec);
  }

  function noise(t, dur, o) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.value = o.f || 1000;
    f.Q.value = o.q || 1;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    const g = ac.createGain();
    env(g, t, o.a || 0.005, o.v || 0.2, o.dec || dur / 3);
    src.connect(f);
    f.connect(g);
    g.connect(o.dest || master);
    src.start(t, Math.random() * 2);
    src.stop(t + dur + 0.6);
  }

  function tone(t, freq, dur, o) {
    const os = ac.createOscillator();
    os.type = o.type || 'sine';
    os.frequency.setValueAtTime(freq, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || dur));
    const g = ac.createGain();
    env(g, t, o.a || 0.005, o.v || 0.1, o.dec || dur / 3);
    os.connect(g);
    g.connect(o.dest || master);
    os.start(t);
    os.stop(t + dur + 0.8);
    return os;
  }

  // ベルの音（倍音を少し）
  function bell(t, freq, v, dest, len) {
    len = len || 1;
    tone(t, freq, 1.6 * len, { v: v, a: 0.004, dec: 0.5 * len, dest });
    tone(t, freq * 2.01, 1.0 * len, { v: v * 0.28, a: 0.003, dec: 0.22 * len, dest });
    tone(t, freq * 3.02, 0.6 * len, { v: v * 0.1, a: 0.002, dec: 0.1 * len, dest });
  }

  const PENTA = [0, 2, 4, 7, 9];
  function note(i) {
    const o = Math.floor(i / 5), k = ((i % 5) + 5) % 5;
    return 523.25 * Math.pow(2, o + PENTA[k] / 12);
  }
  let chimeIdx = 0;

  const SOUNDS = {
    sprinkle(t, o, d) {
      // 雪をすくう「さくっ」
      for (let i = 0; i < 4; i++) noise(t + i * 0.035 + Math.random() * 0.02, 0.09, { type: 'bandpass', f: 2600 + Math.random() * 1800, q: 1.2, v: 0.09, dec: 0.025, dest: d });
      noise(t, 0.25, { type: 'lowpass', f: 900, v: 0.07, dec: 0.07, dest: d });
    },
    chime(t, o, d) {
      chimeIdx = (chimeIdx + 1 + ((Math.random() * 2) | 0)) % 8;
      bell(t, note(chimeIdx), 0.13, d);
    },
    twinkle(t, o, d) {
      const f = note(8 + ((Math.random() * 6) | 0));
      tone(t, f, 0.5, { v: o.soft ? 0.025 : 0.05, a: 0.003, dec: 0.12, dest: d });
    },
    reveal(t, o, d) {
      const seq = [0, 2, 3, 5, 7, 9, 10, 12];
      seq.forEach((n, i) => bell(t + i * 0.16, note(n), 0.09 + i * 0.006, d, 1.4));
      // きらきら
      for (let i = 0; i < 10; i++) tone(t + 1.2 + i * 0.09 + Math.random() * 0.05, note(10 + ((Math.random() * 5) | 0)), 0.4, { v: 0.025, a: 0.003, dec: 0.1, dest: d });
    },
    gust(t, o, d) {
      noise(t, 3.6, { type: 'bandpass', f: 280, f2: 900, q: 0.8, a: 1.4, v: 0.35, dec: 0.9, dest: d });
      noise(t + 0.4, 3.2, { type: 'lowpass', f: 500, v: 0.18, a: 1.2, dec: 1.0, dest: d });
    },
    rustle(t, o, d) {
      // 枝から雪がさらさら落ちる
      const n = o.soft ? 3 : 9;
      for (let i = 0; i < n; i++) noise(t + i * 0.05 + Math.random() * 0.06, 0.18, { type: 'highpass', f: 2500 + Math.random() * 2000, q: 0.5, v: o.soft ? 0.03 : 0.06, dec: 0.05, dest: d });
      noise(t, 0.8, { type: 'bandpass', f: 1800, q: 0.6, a: 0.05, v: o.soft ? 0.03 : 0.06, dec: 0.2, dest: d });
    },
    thud(t, o, d) {
      const v = o.soft ? 0.5 : 1;
      noise(t, 0.3, { type: 'lowpass', f: 420, q: 0.7, v: 0.22 * v, dec: 0.06, dest: d });
      tone(t, 110, 0.25, { f2: 60, glide: 0.15, v: 0.1 * v, dec: 0.05, dest: d });
    },
    creak(t, o, d) {
      // ぶらんこの「きぃ」（ごく小さく）
      for (let k = 0; k < 2; k++) {
        const tt = t + k * 0.75;
        const os = tone(tt, 640 + k * 60, 0.35, { type: 'triangle', f2: 520 + k * 40, glide: 0.3, v: 0.02, a: 0.06, dec: 0.08, dest: d });
        const lfo = ac.createOscillator();
        const lg = ac.createGain();
        lfo.frequency.value = 22;
        lg.gain.value = 18;
        lfo.connect(lg);
        lg.connect(os.frequency);
        lfo.start(tt);
        lfo.stop(tt + 0.6);
      }
    },
    puff(t, o, d) {
      noise(t, 0.3, { type: 'lowpass', f: 1100, v: 0.12, a: 0.01, dec: 0.07, dest: d });
    },
    sparrow(t, o, d) {
      // 「ちゅん、ちゅん」
      const n = 1 + ((Math.random() * 2.4) | 0);
      for (let i = 0; i < n; i++) {
        const tt = t + i * (0.17 + Math.random() * 0.06);
        const f = 4300 + Math.random() * 500;
        tone(tt, f, 0.09, { f2: f * 0.68, glide: 0.06, v: 0.045, a: 0.004, dec: 0.025, dest: d });
        tone(tt + 0.005, f * 0.5, 0.08, { f2: f * 0.36, glide: 0.06, v: 0.015, a: 0.004, dec: 0.02, dest: d });
      }
    },
    enaga(t, o, d) {
      // 細い「じゅりり」「ちー」
      if (Math.random() < 0.5) {
        for (let i = 0; i < 6; i++) tone(t + i * 0.035, 5200 + (i % 2) * 300, 0.04, { v: 0.022, a: 0.003, dec: 0.012, dest: d });
      } else {
        tone(t, 6300, 0.18, { f2: 6000, v: 0.02, a: 0.01, dec: 0.05, dest: d });
        tone(t + 0.22, 6300, 0.16, { f2: 6000, v: 0.017, a: 0.01, dec: 0.045, dest: d });
      }
    },
    squirrel(t, o, d) {
      // こりこり（くるみをかじる・爪の音）
      for (let i = 0; i < 5; i++) noise(t + i * 0.06 + Math.random() * 0.02, 0.04, { type: 'bandpass', f: 1800 + Math.random() * 900, q: 4, v: 0.05, dec: 0.01, dest: d });
    },
    hare(t, o, d) {
      noise(t, 0.22, { type: 'lowpass', f: 700, v: 0.08, dec: 0.05, dest: d });
    },
    thump(t, o, d) {
      const v = o.soft ? 0.5 : 1;
      noise(t, 0.2, { type: 'lowpass', f: 380, v: 0.12 * v, dec: 0.04, dest: d });
      noise(t + 0.01, 0.12, { type: 'bandpass', f: 2200, q: 1, v: 0.03 * v, dec: 0.03, dest: d });
    },
    fox(t, o, d) {
      // くんくん（においをかぐ）
      for (let i = 0; i < 3; i++) noise(t + i * 0.16, 0.1, { type: 'bandpass', f: 1400 + i * 100, q: 1.5, a: 0.02, v: 0.06, dec: 0.03, dest: d });
    },
  };
  const MIN_GAP = { sparrow: 0.25, enaga: 0.3, sprinkle: 0.06, twinkle: 0.05, rustle: 0.2, thud: 0.12, squirrel: 0.3, puff: 0.06, chime: 0.1, thump: 0.1 };

  const A = {
    unlock() {
      if (!ac) { try { init(); } catch (e) { ac = null; } }
      if (ac && ac.state === 'suspended') ac.resume();
    },
    play(name, o) {
      if (!ready || ac.state !== 'running') return;
      const fn = SOUNDS[name];
      if (!fn) return;
      const now = ac.currentTime;
      const gap = MIN_GAP[name] || 0;
      if (last[name] !== undefined && now - last[name] < gap) return;
      last[name] = now;
      o = o || {};
      try { fn(now + 0.01, o, out(o.x)); } catch (e) { /* 音が出なくても遊べる */ }
    },
    update(dt, state, e) {
      if (!ready) return;
      lfoT += dt;
      let target = 0.05;
      let fc = 420;
      if (state.phase === 'storm') { target = 0.3; fc = 600; }
      else if (state.phase === 'pre') target = 0.06 + 0.05 * Math.min(1, state.P || 0);
      else if (e && e.w && e.w.dusk) target = 0.04 - 0.015 * e.w.dusk;
      // ゆっくり強くなったり弱くなったり
      const sw = 0.7 + 0.3 * Math.sin(lfoT * 0.21) * Math.sin(lfoT * 0.077 + 1);
      windLvl += (target * sw - windLvl) * Math.min(1, dt * 0.8);
      const t = ac.currentTime;
      windGain.gain.setTargetAtTime(windLvl, t, 0.1);
      windFilt.frequency.setTargetAtTime(fc * (0.8 + 0.4 * sw), t, 0.3);
    },
  };
  B.Audio = A;
})();
