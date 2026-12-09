'use strict';
// 効果音：すべてその場で合成（ファイルなし）
const Snd = (() => {
  let ac = null, out = null, verbIn = null, noiseBuf = null;
  let sq = null; // ゴムのきしみ（連続音）

  function init() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 4;
        comp.attack.value = 0.004; comp.release.value = 0.2;
        out = ac.createGain(); out.gain.value = 0.85;
        out.connect(comp); comp.connect(ac.destination);
        const conv = ac.createConvolver();
        conv.buffer = impulse(1.6, 3.2);
        const wet = ac.createGain(); wet.gain.value = 0.2;
        verbIn = ac.createGain();
        verbIn.connect(conv); conv.connect(wet); wet.connect(out);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { /* 音が出なくても遊べる */ }
  }

  function impulse(sec, decay) {
    const len = Math.floor(ac.sampleRate * sec);
    const b = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  const ready = () => ac && ac.state === 'running';

  function dest(pan, wet) {
    const g = ac.createGain();
    let tail = g;
    if (ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = clamp(pan || 0, -0.9, 0.9);
      g.connect(p); tail = p;
    }
    tail.connect(out);
    if (wet) tail.connect(verbIn);
    return g;
  }

  function tone(type, f0, f1, t0, dur, vol, pan, wet, attack) {
    attack = attack || 0.004;
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest(pan, wet));
    o.start(t0); o.stop(t0 + dur + 0.05);
    return o;
  }

  function noise(t0, dur, vol, type, freq, q, pan, wet, attack, f1) {
    attack = attack || 0.003;
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest(pan, wet));
    s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.05);
  }

  function bell(f, t0, vol, pan) {
    tone('sine', f, f, t0, 1.4, vol, pan, true, 0.003);
    tone('sine', f * 2.76, f * 2.76, t0, 0.5, vol * 0.25, pan, true, 0.002);
    tone('sine', f * 5.4, f * 5.4, t0, 0.2, vol * 0.08, pan, true, 0.002);
  }

  return {
    init,
    // ポン！ size: 1=小 1.4=大 3=特大
    pop(size, pan) {
      if (!ready()) return;
      const t = ac.currentTime, k = 1 / Math.sqrt(size);
      tone('sine', 1250 * k, 170 * k, t, 0.08 + 0.05 * size, 0.55, pan, true, 0.002);
      tone('triangle', 640 * k, 110 * k, t, 0.12 + 0.07 * size, 0.28, pan, true, 0.002);
      noise(t, 0.035, 0.3, 'highpass', 2600, 0.7, pan, false, 0.001);
      if (size > 2) {
        tone('sine', 120, 38, t, 0.7, 0.7, pan, true, 0.004);
        noise(t, 0.5, 0.35, 'lowpass', 900, 0.8, pan, true, 0.004, 120);
      }
    },
    // ぼよん（外れずに戻る）
    boing(size, amt, pan) {
      if (!ready()) return;
      const t = ac.currentTime;
      const f = 230 / Math.sqrt(size);
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f * 1.25, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.25);
      const lfo = ac.createOscillator(); lfo.frequency.value = 15;
      const lg = ac.createGain();
      lg.gain.setValueAtTime(f * 0.18, t); lg.gain.exponentialRampToValueAtTime(1, t + 0.45);
      lfo.connect(lg); lg.connect(o.frequency);
      const g = ac.createGain();
      const v = 0.12 + 0.22 * clamp(amt, 0, 1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g); g.connect(dest(pan, true));
      o.start(t); lfo.start(t); o.stop(t + 0.55); lfo.stop(t + 0.55);
    },
    // ぺたっ（ガラスにくっつく）
    stick(size, pan) {
      if (!ready()) return;
      const t = ac.currentTime;
      noise(t, 0.07, 0.35, 'lowpass', 1200, 0.9, pan, false, 0.002, 300);
      tone('sine', 170 / Math.sqrt(size), 70, t, 0.1, 0.4, pan, false, 0.002);
      tone('sine', 900, 600, t + 0.03, 0.05, 0.05, pan, false, 0.002);
    },
    // ことん（窓台に落ちる）
    thud(vol, pan) {
      if (!ready()) return;
      const t = ac.currentTime;
      tone('sine', 210, 95, t, 0.12, 0.3 * vol, pan, false, 0.002);
      noise(t, 0.06, 0.22 * vol, 'bandpass', 700, 1.2, pan, false, 0.002);
    },
    // どすん（特大が床へ）
    boom(pan) {
      if (!ready()) return;
      const t = ac.currentTime;
      tone('sine', 90, 34, t, 0.6, 0.75, pan, true, 0.004);
      noise(t, 0.3, 0.4, 'lowpass', 500, 0.8, pan, true, 0.004, 90);
    },
    // ひゅっ（リボンを投げる）
    whoosh(pan) {
      if (!ready()) return;
      const t = ac.currentTime;
      noise(t, 0.28, 0.12, 'bandpass', 700, 1.4, pan, false, 0.09, 2600);
    },
    // ちゅん（すずめ）
    chirp(pan) {
      if (!ready()) return;
      const t = ac.currentTime;
      const n = 2 + ((Math.random() * 2) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.09, 0.14);
        const f = rand(3300, 4300);
        tone('sine', f, f * rand(1.1, 1.35), s, 0.06, 0.035, pan, true, 0.004);
      }
    },
    // きらきら（大きいのが取れたとき）
    chime(pan) {
      if (!ready()) return;
      const t = ac.currentTime + 0.12;
      [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => bell(f, t + i * 0.085, 0.12, pan));
    },
    // ぴゅっ（ぬいぐるみを押す）
    squeak(pan) {
      if (!ready()) return;
      const t = ac.currentTime;
      const o = ac.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(850, t);
      o.frequency.linearRampToValueAtTime(1350, t + 0.07);
      o.frequency.linearRampToValueAtTime(950, t + 0.16);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(dest(pan, true));
      o.start(t); o.stop(t + 0.2);
    },
    // ぽふ（ぬいぐるみの足音）
    step(pan) {
      if (!ready()) return;
      noise(ac.currentTime, 0.05, 0.05, 'lowpass', 500, 0.7, pan, false, 0.004);
    },
    // こつん（ガラスをたたく）
    tok(pan) {
      if (!ready()) return;
      const t = ac.currentTime;
      tone('sine', 2100, 1900, t, 0.04, 0.09, pan, true, 0.001);
      tone('sine', 1250, 1200, t, 0.07, 0.07, pan, true, 0.001);
      noise(t, 0.02, 0.08, 'highpass', 3000, 0.7, pan, false, 0.001);
    },
    // ゴムのきしみ：amt=伸び具合 speed=変化の速さ
    squeakSet(amt, speed) {
      if (!ready()) return;
      if (!sq) {
        const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 80;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 7; f.frequency.value = 900;
        const g = ac.createGain(); g.gain.value = 0;
        o.connect(f); f.connect(g); g.connect(dest(0, false));
        o.start();
        sq = { o, f, g };
      }
      const t = ac.currentTime;
      const v = clamp(speed * 0.05, 0, 0.05) * clamp(amt * 2, 0, 1);
      sq.g.gain.setTargetAtTime(v, t, 0.04);
      sq.o.frequency.setTargetAtTime(70 + 110 * amt, t, 0.05);
      sq.f.frequency.setTargetAtTime(700 + 1100 * amt, t, 0.05);
    },
  };
})();
