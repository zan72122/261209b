// 音：風のざわめき・ひゅうっ・洗濯物のパタパタ・風鈴・スズメ（すべて合成）
'use strict';

const Sound = (() => {
  let ac = null, master = null, noiseBuf = null;
  let low = null, lowG = null, hiss = null, hissG = null;
  let lastChime = 0, lastFlap = 0;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ac.createGain(); master.gain.value = 0.85;
    master.connect(comp); comp.connect(ac.destination);
    // ピンクっぽいノイズ
    const len = ac.sampleRate * 3;
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2 + w * 0.02) * 2.2;
    }
    // 風のベッド
    const src = () => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 2); return s; };
    low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 300; low.Q.value = 0.7;
    lowG = ac.createGain(); lowG.gain.value = 0;
    src().connect(low); low.connect(lowG); lowG.connect(master);
    hiss = ac.createBiquadFilter(); hiss.type = 'bandpass'; hiss.frequency.value = 900; hiss.Q.value = 0.8;
    hissG = ac.createGain(); hissG.gain.value = 0;
    src().connect(hiss); hiss.connect(hissG); hissG.connect(master);
  }

  function noiseShot(dur) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    s.start(ac.currentTime, Math.random() * 2, dur + 0.1);
    return s;
  }
  function pan(x) {
    const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (p) p.pan.value = U.clamp(x, -1, 1);
    return p;
  }

  // 毎フレーム：風の強さに合わせる
  function update(wind, gustiness) {
    if (!ac) return;
    const t = ac.currentTime;
    const w = U.clamp(wind, 0, 1.5);
    low.frequency.setTargetAtTime(220 + w * 600 + gustiness * 300, t, 0.15);
    lowG.gain.setTargetAtTime(0.05 + w * 0.32 + gustiness * 0.15, t, 0.2);
    hiss.frequency.setTargetAtTime(700 + w * 900 + gustiness * 700, t, 0.2);
    hissG.gain.setTargetAtTime(0.012 + w * 0.07 + gustiness * 0.05, t, 0.2);
  }

  // ひゅうっ
  function whoosh(strength, x, dur) {
    if (!ac) return;
    dur = dur || 0.7;
    const t = ac.currentTime;
    const s = noiseShot(dur);
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(320, t);
    f.frequency.exponentialRampToValueAtTime(900 + strength * 900, t + dur * 0.4);
    f.frequency.exponentialRampToValueAtTime(380, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05 + strength * 0.35, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g);
    const p = pan(x);
    if (p) { g.connect(p); p.connect(master); } else g.connect(master);
  }

  // パタパタ（布がはためく音）
  function flap(strength, x) {
    if (!ac) return;
    const t = ac.currentTime;
    if (t - lastFlap < 0.035) return;
    lastFlap = t;
    const s = noiseShot(0.12);
    const f = ac.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = 380 + Math.random() * 500; f.Q.value = 1.4;
    const g = ac.createGain();
    const a = U.clamp(strength, 0, 1) * 0.32;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(a + 0.0002, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(f); f.connect(g);
    const p = pan(x);
    if (p) { g.connect(p); p.connect(master); } else g.connect(master);
  }

  // チリン（風鈴）
  function chime(strength) {
    if (!ac) return;
    const t = ac.currentTime;
    if (t - lastChime < 0.22) return;
    lastChime = t;
    const base = 2350 + Math.random() * 120;
    const parts = [[1, 1.6, 1], [2.76, 0.9, 0.45], [5.40, 0.45, 0.25], [8.93, 0.25, 0.12]];
    const vol = U.clamp(strength, 0.1, 1) * 0.12;
    const p = pan(0.75);
    for (const [m, dec, amp] of parts) {
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.value = base * m * (1 + (Math.random() - 0.5) * 0.004);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g);
      if (p) g.connect(p); else g.connect(master);
      o.start(t); o.stop(t + dec + 0.05);
    }
    if (p) p.connect(master);
  }

  // チュン（スズメ）
  function chirp(x) {
    if (!ac) return;
    const t = ac.currentTime;
    const n = 1 + (Math.random() * 2 | 0);
    const p = pan(x);
    for (let i = 0; i < n; i++) {
      const t0 = t + i * 0.13;
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(4200, t0);
      o.frequency.exponentialRampToValueAtTime(5600, t0 + 0.03);
      o.frequency.exponentialRampToValueAtTime(3600, t0 + 0.08);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.035, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
      o.connect(g);
      if (p) g.connect(p); else g.connect(master);
      o.start(t0); o.stop(t0 + 0.1);
    }
    if (p) p.connect(master);
  }

  return { init, update, whoosh, flap, chime, chirp, ready: () => !!ac };
})();
