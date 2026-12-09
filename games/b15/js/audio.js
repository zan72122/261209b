// 音：笑い声の合成、チャイム、モーター音、環境音、BGM
'use strict';
(function () {
  const A = G.audio = { ctx: null, ready: false };
  let ac, master, sfx, musicBus, ambBus, noiseBuf, humOsc, humOsc2, humGain, whine, whineGain, windSrc, windGain, windFilt, swishSrc, swishGain, swishFilt;
  const voiceWaves = {};

  A.unlock = function () {
    if (A.ready) { if (ac.state !== 'running') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = A.ctx = new AC();
    master = ac.createGain(); master.gain.value = 0.9;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
    // iOS 対策：無音を一度鳴らして音声を有効化
    try {
      const sb = ac.createBuffer(1, 1, 22050), ss = ac.createBufferSource();
      ss.buffer = sb; ss.connect(ac.destination); ss.start(0);
    } catch (e) { /* ignore */ }
    if (ac.state !== 'running') ac.resume();
    sfx = ac.createGain(); sfx.gain.value = 1; sfx.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0.0; musicBus.connect(master);
    ambBus = ac.createGain(); ambBus.gain.value = 0.0; ambBus.connect(master);

    // ノイズ
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // 声帯の波形（倍音が穏やかに減る）
    const mk = (tilt, n) => {
      const re = new Float32Array(n), im = new Float32Array(n);
      for (let i = 1; i < n; i++) im[i] = Math.pow(i, -tilt) * (i % 2 ? 1 : 0.85);
      return ac.createPeriodicWave(re, im);
    };
    voiceWaves.man = mk(1.15, 40);
    voiceWaves.woman = mk(1.35, 30);
    voiceWaves.dog = mk(1.0, 24);

    // モーター音
    humGain = ac.createGain(); humGain.gain.value = 0;
    const hf = ac.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 260;
    humOsc = ac.createOscillator(); humOsc.type = 'sawtooth'; humOsc.frequency.value = 50;
    humOsc2 = ac.createOscillator(); humOsc2.type = 'sine'; humOsc2.frequency.value = 100;
    humOsc.connect(hf); humOsc2.connect(hf); hf.connect(humGain); humGain.connect(sfx);
    humOsc.start(); humOsc2.start();
    whineGain = ac.createGain(); whineGain.gain.value = 0;
    whine = ac.createOscillator(); whine.type = 'sine'; whine.frequency.value = 320;
    whine.connect(whineGain); whineGain.connect(sfx); whine.start();

    // 風
    windSrc = ac.createBufferSource(); windSrc.buffer = noiseBuf; windSrc.loop = true;
    windFilt = ac.createBiquadFilter(); windFilt.type = 'lowpass'; windFilt.frequency.value = 500; windFilt.Q.value = 0.7;
    windGain = ac.createGain(); windGain.gain.value = 0.0;
    windSrc.connect(windFilt); windFilt.connect(windGain); windGain.connect(ambBus);
    windSrc.start();

    // くすぐり（羽根のこすれる音）
    swishSrc = ac.createBufferSource(); swishSrc.buffer = noiseBuf; swishSrc.loop = true;
    swishFilt = ac.createBiquadFilter(); swishFilt.type = 'bandpass'; swishFilt.frequency.value = 3800; swishFilt.Q.value = 0.9;
    swishGain = ac.createGain(); swishGain.gain.value = 0;
    swishSrc.connect(swishFilt); swishFilt.connect(swishGain); swishGain.connect(sfx);
    swishSrc.start();

    A.ready = true;
    A.master = master;
    A.startMusic();
  };

  const now = () => ac.currentTime;

  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }

  // 声道（フォルマント）
  function formantBank(input, forms, out, t, glide) {
    for (const [f, q, gdb] of forms) {
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = q;
      bp.frequency.setValueAtTime(f * (glide ? glide[0] : 1), t);
      if (glide) bp.frequency.linearRampToValueAtTime(f * glide[1], t + glide[2]);
      const g = ac.createGain(); g.gain.value = Math.pow(10, gdb / 20);
      input.connect(bp); bp.connect(g); g.connect(out);
    }
  }

  const VOICES = {
    papa: { f0: 128, wave: 'man', forms: [[720, 4.2, 0], [1180, 5.5, -4], [2500, 7, -11], [280, 2.5, -9]], breath: 0.32, vib: 0.06 },
    granny: { f0: 250, wave: 'woman', forms: [[580, 4.5, 0], [940, 5.5, -3], [2850, 7, -13], [380, 3, -10]], breath: 0.45, vib: 0.05 },
  };

  // 笑いの一音「は」
  A.laugh = function (kind, intensity, idx, boutLen, pan) {
    if (!A.ready) return;
    if (kind === 'dog') return dogPant(intensity, idx, pan);
    const v = VOICES[kind];
    const t = now() + 0.005;
    if (idx < 0) { // 息を吸う音
      breath(t, kind === 'papa' ? 0.12 : 0.1, kind === 'papa' ? 1200 : 1900, 0.22, pan);
      return;
    }
    const prog = boutLen > 0 ? idx / (idx + boutLen) : 0;
    const f0 = v.f0 * (1 + intensity * 0.45) * (1 - prog * 0.18) * G.rand(0.95, 1.05);
    const dur = 0.055 + 0.045 * Math.min(1, intensity);
    const out = ac.createGain();
    const panN = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (panN) { panN.pan.value = pan || 0; out.connect(panN); panN.connect(sfx); } else out.connect(sfx);
    const vol = (0.3 + 0.36 * Math.min(1, intensity)) * (1 - prog * 0.3);
    env(out, t, 0.012, vol, dur, 0.075);

    // 有声音
    const osc = ac.createOscillator();
    osc.setPeriodicWave(voiceWaves[v.wave]);
    osc.frequency.setValueAtTime(f0 * 1.08, t);
    osc.frequency.linearRampToValueAtTime(f0, t + 0.03);
    osc.frequency.linearRampToValueAtTime(f0 * 0.86, t + dur + 0.08);
    const vg = ac.createGain();
    vg.gain.setValueAtTime(0.0001, t);
    vg.gain.linearRampToValueAtTime(1, t + 0.035);
    vg.gain.setValueAtTime(1, t + dur);
    vg.gain.linearRampToValueAtTime(0.0001, t + dur + 0.08);
    osc.connect(vg);
    formantBank(vg, v.forms, out, t);
    const body = ac.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = kind === 'papa' ? 900 : 1300; body.Q.value = 0.5;
    const bg = ac.createGain(); bg.gain.value = 0.12;
    vg.connect(body); body.connect(bg); bg.connect(out);
    osc.start(t); osc.stop(t + dur + 0.12);

    // 息（「h」の音と息もれ）
    const ns = ac.createBufferSource(); ns.buffer = noiseBuf;
    ns.playbackRate.value = 1;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(v.breath * 1.6, t + 0.008);
    ng.gain.exponentialRampToValueAtTime(v.breath * 0.35, t + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    ns.connect(ng);
    formantBank(ng, v.forms.map(([f, q, g]) => [f * 1.15, q * 0.6, g]), out, t);
    ns.start(t, Math.random() * 1.5); ns.stop(t + dur + 0.12);
  };

  function breath(t, dur, f, vol, pan) {
    const ns = ac.createBufferSource(); ns.buffer = noiseBuf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(f * 0.7, t); bp.frequency.linearRampToValueAtTime(f * 1.4, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
    ns.connect(bp); bp.connect(g);
    const pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pn) { pn.pan.value = pan || 0; g.connect(pn); pn.connect(sfx); } else g.connect(sfx);
    ns.start(t, Math.random()); ns.stop(t + dur + 0.1);
  }

  // 犬のはっはっ（うれしいあえぎ）と、ときどき「わん」
  function dogPant(intensity, idx, pan) {
    const t = now() + 0.005;
    if (idx < 0) return;
    const out = ac.createGain();
    const pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pn) { pn.pan.value = pan || 0; out.connect(pn); pn.connect(sfx); } else out.connect(sfx);
    // はっ（息）
    const ns = ac.createBufferSource(); ns.buffer = noiseBuf;
    const g = ac.createGain();
    const vol = 0.5 + 0.35 * Math.min(1, intensity);
    env(g, t, 0.01, vol, 0.03, 0.06);
    ns.connect(g);
    formantBank(g, [[1100, 3, 0], [2300, 4, -6], [700, 3, -4]], out, t);
    out.gain.value = 1;
    ns.start(t, Math.random() * 1.5); ns.stop(t + 0.15);
    // ときどき「わん！」
    if (intensity > 0.95 && idx === 0 && Math.random() < 0.55) bark(t + 0.02, out);
  }
  function bark(t, out) {
    const osc = ac.createOscillator();
    osc.setPeriodicWave(voiceWaves.dog);
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.linearRampToValueAtTime(640, t + 0.03);
    osc.frequency.exponentialRampToValueAtTime(330, t + 0.16);
    const g = ac.createGain();
    env(g, t, 0.008, 0.5, 0.06, 0.09);
    osc.connect(g);
    formantBank(g, [[900, 4, 0], [1800, 6, -4], [2900, 8, -10]], out, t, [0.8, 1.1, 0.05]);
    osc.start(t); osc.stop(t + 0.25);
    const ns = ac.createBufferSource(); ns.buffer = noiseBuf;
    const ng = ac.createGain(); env(ng, t, 0.004, 0.25, 0.02, 0.06);
    ns.connect(ng); formantBank(ng, [[1200, 3, 0]], out, t);
    ns.start(t, Math.random()); ns.stop(t + 0.12);
  }
  A.bark = function () { if (A.ready) bark(now() + 0.01, sfx); };

  // くしゃみ（犬）
  A.sneeze = function () {
    if (!A.ready) return;
    const t = now() + 0.01;
    breath(t, 0.25, 1600, 0.16, 0);
    const ns = ac.createBufferSource(); ns.buffer = noiseBuf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.8;
    const g = ac.createGain(); env(g, t + 0.3, 0.005, 0.6, 0.03, 0.12);
    ns.connect(bp); bp.connect(g); g.connect(sfx);
    ns.start(t + 0.3, Math.random()); ns.stop(t + 0.55);
  };
  // しゃっくり（パパ）
  A.hiccup = function () {
    if (!A.ready) return;
    const t = now() + 0.01;
    const osc = ac.createOscillator(); osc.setPeriodicWave(voiceWaves.man);
    osc.frequency.setValueAtTime(260, t); osc.frequency.exponentialRampToValueAtTime(180, t + 0.08);
    const g = ac.createGain(); env(g, t, 0.004, 0.3, 0.03, 0.05);
    osc.connect(g); formantBank(g, [[380, 6, 0], [2300, 8, -6]], sfx, t);
    osc.start(t); osc.stop(t + 0.15);
  };

  // ねこ「にゃ」
  A.meow = function () {
    if (!A.ready) return;
    const t = now() + 0.01;
    const osc = ac.createOscillator(); osc.setPeriodicWave(voiceWaves.woman);
    osc.frequency.setValueAtTime(560, t); osc.frequency.linearRampToValueAtTime(760, t + 0.18); osc.frequency.linearRampToValueAtTime(520, t + 0.45);
    const g = ac.createGain(); env(g, t, 0.04, 0.12, 0.25, 0.18);
    osc.connect(g);
    formantBank(g, [[400, 6, 0], [2200, 8, -2]], sfx, t, [0.8, 1.9, 0.25]);
    osc.start(t); osc.stop(t + 0.6);
  };

  // ぽん（タップの小さな音）
  A.pop = function (f) {
    if (!A.ready) return;
    const t = now() + 0.005;
    const osc = ac.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(f || 700, t); osc.frequency.exponentialRampToValueAtTime((f || 700) * 1.6, t + 0.06);
    const g = ac.createGain(); env(g, t, 0.004, 0.12, 0.01, 0.08);
    osc.connect(g); g.connect(sfx); osc.start(t); osc.stop(t + 0.12);
  };

  // 階を通過するときの小さな音
  A.tick = function () {
    if (!A.ready) return;
    const t = now() + 0.005;
    for (const [f, d, v] of [[1320, 0.0, 0.07], [1760, 0.08, 0.05]]) {
      const osc = ac.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
      const g = ac.createGain(); env(g, t + d, 0.003, v, 0.01, 0.35);
      osc.connect(g); g.connect(sfx); osc.start(t + d); osc.stop(t + d + 0.45);
    }
  };

  // 到着のチャイム（ポーン）
  A.chime = function () {
    if (!A.ready) return;
    const t = now() + 0.01;
    const bell = (f, at, v) => {
      for (const [m, a] of [[1, 1], [2.0, 0.35], [3.01, 0.12], [4.2, 0.06]]) {
        const osc = ac.createOscillator(); osc.type = 'sine'; osc.frequency.value = f * m;
        const g = ac.createGain(); env(g, at, 0.004, v * a, 0.02, 1.8 / m);
        osc.connect(g); g.connect(sfx); osc.start(at); osc.stop(at + 2.2);
      }
    };
    bell(1318.5, t, 0.16);
    bell(1046.5, t + 0.42, 0.16);
  };

  // 扉の開閉
  A.door = function (opening) {
    if (!A.ready) return;
    const t = now() + 0.01;
    const ns = ac.createBufferSource(); ns.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(opening ? 500 : 900, t); f.frequency.linearRampToValueAtTime(opening ? 1100 : 400, t + 0.9);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.15); g.gain.setValueAtTime(0.12, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    ns.connect(f); f.connect(g); g.connect(sfx); ns.start(t, Math.random()); ns.stop(t + 1.1);
    const osc = ac.createOscillator(); osc.type = 'triangle'; osc.frequency.value = 90;
    const og = ac.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(0.05, t + 0.1); og.gain.setValueAtTime(0.05, t + 0.75); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    osc.connect(og); og.connect(sfx); osc.start(t); osc.stop(t + 1.0);
    // 止まるときのコトン
    const k = ac.createOscillator(); k.type = 'sine'; k.frequency.setValueAtTime(180, t + 0.9); k.frequency.exponentialRampToValueAtTime(90, t + 1.0);
    const kg = ac.createGain(); env(kg, t + 0.9, 0.003, 0.12, 0.01, 0.1);
    k.connect(kg); kg.connect(sfx); k.start(t + 0.9); k.stop(t + 1.1);
  };

  // 屋上へ抜けるときの風の音
  A.whoosh = function () {
    if (!A.ready) return;
    const t = now() + 0.01;
    const ns = ac.createBufferSource(); ns.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1800, t + 1.2);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    ns.connect(f); f.connect(g); g.connect(sfx); ns.start(t, Math.random()); ns.stop(t + 1.9);
  };

  // 小鳥のさえずり
  A.chirp = function (pan) {
    if (!A.ready) return;
    const t = now() + 0.01;
    const n = 2 + (Math.random() * 3 | 0);
    const base = G.rand(3200, 4600);
    const out = ac.createGain(); out.gain.value = 0.05;
    const pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pn) { pn.pan.value = pan || 0; out.connect(pn); pn.connect(ambBus); } else out.connect(ambBus);
    for (let i = 0; i < n; i++) {
      const at = t + i * G.rand(0.09, 0.14);
      const osc = ac.createOscillator(); osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 1.2, at); osc.frequency.exponentialRampToValueAtTime(base * 0.8, at + 0.06);
      const g = ac.createGain(); env(g, at, 0.005, 1, 0.02, 0.04);
      osc.connect(g); g.connect(out); osc.start(at); osc.stop(at + 0.1);
    }
  };

  // 毎フレーム：モーター・風・くすぐり音
  A.frame = function (speed, wind, swish, music) {
    if (!A.ready) return;
    const t = now();
    const s = Math.min(1, Math.abs(speed) / 0.6);
    humGain.gain.setTargetAtTime(0.02 + s * 0.11, t, 0.08);
    humOsc.frequency.setTargetAtTime(46 + s * 18, t, 0.1);
    humOsc2.frequency.setTargetAtTime(92 + s * 36, t, 0.1);
    whineGain.gain.setTargetAtTime(s * 0.018, t, 0.1);
    whine.frequency.setTargetAtTime(260 + s * 420, t, 0.15);
    windGain.gain.setTargetAtTime(wind * 0.22, t, 0.4);
    windFilt.frequency.setTargetAtTime(360 + wind * 300 + Math.sin(t * 0.7) * 120, t, 0.3);
    swishGain.gain.setTargetAtTime(swish * 0.06, t, 0.03);
    swishFilt.frequency.setTargetAtTime(3000 + swish * 2500, t, 0.05);
    musicBus.gain.setTargetAtTime(music, t, 0.8);
    ambBus.gain.setTargetAtTime(1, t, 0.5);
  };
  A.setRoofMusic = function (on) { roofMode = on; };

  // ---------- BGM（かごの中はのんびり、屋上は広がる和音） ----------
  let roofMode = false, nextBar = 0, bar = 0;
  const CHORDS = [
    [60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65],
  ];
  const ROOF_CHORDS = [[60, 67, 72, 76], [65, 69, 72, 77], [57, 64, 69, 72], [67, 71, 74, 79]];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function ep(f, at, dur, vol) {
    // エレピ風（FM）
    const car = ac.createOscillator(); car.type = 'sine'; car.frequency.value = f;
    const mod = ac.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 1.0;
    const mg = ac.createGain();
    mg.gain.setValueAtTime(f * 1.4, at); mg.gain.exponentialRampToValueAtTime(f * 0.05, at + 0.6);
    mod.connect(mg); mg.connect(car.frequency);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    car.connect(g); g.connect(musicBus);
    car.start(at); mod.start(at); car.stop(at + dur + 0.05); mod.stop(at + dur + 0.05);
  }
  function pad(f, at, dur, vol) {
    for (const det of [-4, 4]) {
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, at + dur);
      o.connect(g); g.connect(musicBus); o.start(at); o.stop(at + dur + 0.05);
    }
  }
  function bell(f, at, vol) {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 3.0;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
    const g2 = ac.createGain(); g2.gain.value = 0.15;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(musicBus);
    o.start(at); o2.start(at); o.stop(at + 1.5); o2.stop(at + 1.5);
  }
  A.startMusic = function () { nextBar = now() + 0.3; };
  A.musicTick = function () {
    if (!A.ready) return;
    const t = now();
    while (nextBar < t + 0.6) {
      const beat = 60 / 84;
      const at = nextBar;
      if (!roofMode) {
        const ch = CHORDS[bar % 4];
        // ボサノバ風のリズム
        const pat = [0, 1.5, 2.5, 3.5];
        for (const b of pat) for (const n of ch.slice(1)) ep(mtof(n), at + b * beat, 0.9, 0.022);
        ep(mtof(ch[0] - 12), at, 1.4, 0.05);
        ep(mtof(ch[0] - 5), at + 2 * beat, 1.2, 0.04);
        // ひかえめなメロディ
        const mel = [[72, 76, 74, 71], [72, 69, 67, 69], [74, 72, 69, 72], [71, 74, 72, 67]][bar % 4];
        if (bar % 8 >= 4) for (let i = 0; i < 4; i++) bell(mtof(mel[i]), at + i * beat + (i % 2 ? beat * 0.5 : 0), 0.035);
        nextBar += beat * 4;
      } else {
        const ch = ROOF_CHORDS[bar % 4];
        const L = 60 / 60 * 4;
        for (const n of ch) pad(mtof(n), at, L + 0.4, 0.018);
        pad(mtof(ch[0] - 12), at, L + 0.4, 0.025);
        for (let i = 0; i < 6; i++) if (Math.random() < 0.6) bell(mtof(ch[i % 4] + 12), at + i * L / 6 + Math.random() * 0.1, 0.03);
        nextBar += L;
      }
      bar++;
    }
  };

  // 屋上に着いたときのきらめき
  A.fanfare = function () {
    if (!A.ready) return;
    const t = now() + 0.05;
    const notes = [72, 76, 79, 84, 88, 91];
    notes.forEach((n, i) => bell(mtof(n), t + i * 0.09, 0.06));
    [60, 67, 72, 76].forEach(n => pad(mtof(n), t, 3.5, 0.03));
  };
})();
