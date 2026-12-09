'use strict';
// ---------------------------------------------------------------
//  効果音（すべてWeb Audioで合成）
// ---------------------------------------------------------------
const Sound = (function () {
  let ac = null, master = null, noiseBuf = null;
  let stretch = null, wind = null, birdsT = 2;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // ばねの伸びる音（持続）
    {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 70;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 6;
      const g = ac.createGain(); g.gain.value = 0;
      o.connect(f); f.connect(g); g.connect(master); o.start();
      stretch = { o, f, g };
    }
    // 風（高いところ）
    {
      const n = ac.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.7;
      const g = ac.createGain(); g.gain.value = 0;
      n.connect(f); f.connect(g); g.connect(master); n.start();
      wind = { n, f, g };
    }
  }
  function ok() { return ac && ac.state === 'running'; }

  function env(g, t, a, peak, d) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(type, f0, f1, dur, vol, delay) {
    if (!ok()) return;
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain(); env(g, t, 0.008, vol, dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, freq, q, vol, delay, type) {
    if (!ok()) return;
    const t = ac.currentTime + (delay || 0);
    const n = ac.createBufferSource(); n.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); env(g, t, 0.01, vol, dur);
    n.connect(f); f.connect(g); g.connect(master); n.start(t, Math.random()); n.stop(t + dur + 0.05);
  }

  // 沈み込み量に応じた音
  function setStretch(d, moving) {
    if (!ok()) return;
    const t = ac.currentTime;
    stretch.o.frequency.setTargetAtTime(55 + d * 120, t, 0.05);
    stretch.f.frequency.setTargetAtTime(200 + d * 700, t, 0.05);
    stretch.g.gain.setTargetAtTime(moving ? 0.02 + d * 0.05 : 0.0, t, 0.06);
  }
  function setWind(v) {
    if (!ok()) return;
    const t = ac.currentTime;
    wind.g.gain.setTargetAtTime(Math.min(0.12, v * 0.12), t, 0.15);
    wind.f.frequency.setTargetAtTime(300 + v * 900, t, 0.2);
  }
  function creak(d) {
    if (!ok()) return;
    tone('triangle', 900 + d * 900, 700 + d * 500, 0.05, 0.02);
  }
  function boing(d) {
    // 発射：低いドン＋ばねのビヨーン
    noise(0.12, 120, 0.8, 0.25 + d * 0.3, 0, 'lowpass');
    tone('sine', 90 + d * 30, 45, 0.18, 0.3 + d * 0.25);
    if (!ok()) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(); o.type = 'sine';
    const base = 220 + d * 160;
    o.frequency.setValueAtTime(base * 0.6, t);
    o.frequency.exponentialRampToValueAtTime(base * 1.6, t + 0.09);
    o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.4);
    const lfo = ac.createOscillator(); lfo.frequency.value = 18; const lg = ac.createGain(); lg.gain.value = 20 + d * 30;
    lfo.connect(lg); lg.connect(o.frequency);
    const g = ac.createGain(); env(g, t, 0.01, 0.12 + d * 0.08, 0.45 + d * 0.2);
    o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 0.8); lfo.stop(t + 0.8);
    if (d > 0.45) noise(0.6 + d, 900, 0.5, 0.05 + d * 0.06, 0.05);
  }
  function land(d) {
    noise(0.14, 160, 0.7, 0.2 + d * 0.35, 0, 'lowpass');
    tone('sine', 80 + d * 20, 40, 0.2, 0.25 + d * 0.25);
    for (let i = 0; i < 3; i++) tone('triangle', 1500 + i * 400 + Math.random() * 300, 1300, 0.06, 0.012 + d * 0.02, 0.03 + i * 0.03);
  }
  function hop() { tone('sine', 300, 520, 0.12, 0.06); }
  function chime() {
    const notes = [784, 988, 1175, 1568, 1976];
    notes.forEach((f, i) => { tone('sine', f, f, 1.4, 0.07, i * 0.11); tone('triangle', f * 2, f * 2, 0.6, 0.015, i * 0.11); });
  }
  function puff() { noise(0.9, 700, 0.4, 0.1, 0); }
  function chirp() {
    if (!ok()) return;
    const n = 2 + ((Math.random() * 4) | 0), f = 3200 + Math.random() * 1500;
    for (let i = 0; i < n; i++) tone('sine', f, f * (0.75 + Math.random() * 0.2), 0.05 + Math.random() * 0.03, 0.018, i * 0.085);
  }
  function giggle() {
    if (!ok()) return;
    const f = 520 + Math.random() * 80;
    for (let i = 0; i < 4; i++) tone('sine', f * (1 + i * 0.04), f * 0.85, 0.08, 0.035, i * 0.11);
  }
  function update(dt, alt) {
    if (!ok()) return;
    birdsT -= dt;
    if (birdsT < 0) { if (alt < 30) chirp(); birdsT = 1.5 + Math.random() * 4; }
  }

  return { init, setStretch, setWind, creak, boing, land, hop, chime, puff, giggle, update };
})();
