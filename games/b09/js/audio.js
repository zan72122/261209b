'use strict';
// ===== 音（すべてその場で合成） =====
const sound = { ctx: null, master: null, brook: null, birdsOn: 0.4, nextBird: 2 };

function audioInit() {
  if (sound.ctx) { if (sound.ctx.state === 'suspended') sound.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ac = new AC(); sound.ctx = ac;
  const master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination); sound.master = master;
  // 小川のせせらぎ：ノイズを帯域フィルタで
  const len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99 * b0 + w * 0.06; b1 = 0.6 * b1 + w * 0.4; d[i] = (b0 + b1) * 0.6; }
  sound.noiseBuf = buf;
  const bands = [[500, 0.9, 0.07], [1300, 1.3, 0.05], [3200, 2.0, 0.025]];
  for (const [f, q, gv] of bands) {
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = ac.createGain(); g.gain.value = gv;
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.3 + Math.random() * 0.8;
    const lg = ac.createGain(); lg.gain.value = gv * 0.5; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    const lfo2 = ac.createOscillator(); lfo2.frequency.value = 3 + Math.random() * 4;
    const lg2 = ac.createGain(); lg2.gain.value = f * 0.25; lfo2.connect(lg2); lg2.connect(bp.frequency); lfo2.start();
    src.connect(bp); bp.connect(g); g.connect(master); src.start();
  }
}

function env(g, t0, a, peak, dcy) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dcy);
}
function tone(freq, dur, vol, type, glideTo, delay) {
  const ac = sound.ctx; if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  env(g, t0, 0.01, vol, dur);
  o.connect(g); g.connect(sound.master); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseHit(dur, vol, freq, q, delay) {
  const ac = sound.ctx; if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const s = ac.createBufferSource(); s.buffer = sound.noiseBuf; s.playbackRate.value = 1 + Math.random();
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
  const g = ac.createGain(); env(g, t0, 0.005, vol, dur);
  s.connect(f); f.connect(g); g.connect(sound.master); s.start(t0, Math.random() * 2); s.stop(t0 + dur + 0.05);
}

const sfx = {
  step(w) { tone(110 + Math.random() * 30, 0.12, 0.12 * (w || 1), 'sine', 70); noiseHit(0.06, 0.05 * (w || 1), 400, 2); },
  hop() { tone(300, 0.15, 0.06, 'sine', 520); },
  plop(big) { tone(big ? 600 : 900, 0.18, 0.14, 'sine', big ? 180 : 300); noiseHit(0.25, 0.08, 1800, 1.5, 0.02); },
  rustle() { noiseHit(0.35, 0.12, 2500, 0.7); noiseHit(0.3, 0.08, 4000, 0.9, 0.08); },
  bell(i) { const sc = [523, 587, 659, 784, 880, 1047, 1175, 1319]; const f = sc[(i || (Math.random() * 8 | 0)) % 8];
    tone(f, 0.9, 0.08, 'sine'); tone(f * 2, 0.5, 0.025, 'sine'); },
  bloom() { const sc = [392, 523, 659, 784, 1047, 1319, 1568]; sc.forEach((f, i) => { tone(f, 1.6, 0.07, 'sine', null, i * 0.11); tone(f * 1.5, 1.2, 0.02, 'triangle', null, i * 0.11 + 0.02); });
    noiseHit(2.5, 0.04, 6000, 0.5, 0.1); },
  pop() { tone(700 + Math.random() * 300, 0.12, 0.07, 'sine', 1400); },
  arrive() { tone(659, 0.3, 0.06, 'triangle'); tone(988, 0.5, 0.05, 'sine', null, 0.12); },
  joy() { tone(784, 0.2, 0.06, 'sine', 1046); tone(1046, 0.4, 0.05, 'sine', 1318, 0.15); },
  splash() { noiseHit(0.5, 0.14, 1200, 0.8); tone(420, 0.2, 0.08, 'sine', 150); },
  quack() { tone(380, 0.12, 0.05, 'sawtooth', 300); },
  bird() {
    const ac = sound.ctx; if (!ac) return;
    const base = 2200 + Math.random() * 1800, n = 2 + (Math.random() * 4 | 0), kind = Math.random();
    for (let i = 0; i < n; i++) {
      const d = i * (0.09 + Math.random() * 0.05);
      if (kind < 0.5) tone(base, 0.08, 0.03 * sound.birdsOn, 'sine', base * 1.35, d);
      else tone(base * 1.2, 0.12, 0.028 * sound.birdsOn, 'sine', base * 0.8, d);
    }
  },
};

function updateAudio(dt) {
  if (!sound.ctx) return;
  sound.nextBird -= dt;
  if (sound.nextBird <= 0) { sfx.bird(); sound.nextBird = 1.5 + Math.random() * (5 - sound.birdsOn * 3); }
}
