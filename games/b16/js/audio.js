'use strict';
// 行進曲（オリジナル）をWebAudioで合成する
(function () {
  const B = window.B;
  const BPM = 116, SPB = 60 / BPM;
  const A = (B.audio = {
    ctx: null, started: false, parts: {}, count: {}, jitter: 0, fest: false,
    festBeat: -1, transpose: -2, barOffset: 0, nextStep: 0, SPB,
  });
  const PARTS = ['bassdrum', 'snare', 'tuba', 'trumpet', 'cymbals', 'glock', 'trombone', 'clarinet', 'flute', 'sax'];
  const BASE = { bassdrum: 0.85, snare: 0.42, tuba: 0.6, trumpet: 0.3, cymbals: 0.32, glock: 0.2, trombone: 0.24, clarinet: 0.2, flute: 0.17, sax: 0.2 };
  const PAN = { bassdrum: 0, snare: -0.15, tuba: 0.2, trumpet: -0.25, cymbals: 0.3, glock: 0.35, trombone: 0.1, clarinet: -0.35, flute: 0.4, sax: -0.1 };
  PARTS.forEach((p) => (A.count[p] = 0));

  // ---- 時計（音が無いときは performance.now で進む）
  const pt0 = performance.now() / 1000;
  A.beat = function () {
    if (A.started) {
      const lat = (A.ctx.outputLatency || 0) + (A.ctx.baseLatency || 0);
      return (A.ctx.currentTime - lat - A.t0) / SPB;
    }
    return (performance.now() / 1000 - pt0) / SPB;
  };

  // ---- 楽譜（ハ長調で書いて移調する）
  const CH = ['C', 'C', 'G7', 'C', 'F', 'C', 'D7', 'G7', 'C', 'C', 'F', 'C', 'F', 'G7', 'C', 'C'];
  const TONES = { C: [0, 4, 7], G7: [7, 11, 2, 5], F: [5, 9, 0], D7: [2, 6, 9, 0] };
  const ROOT = { C: 0, G7: 7, F: 5, D7: 2 };
  const MEL = [
    [[67, 0.5], [72, 0.5], [76, 1], [76, 0.5], [74, 0.5], [72, 1]],
    [[76, 0.5], [79, 0.5], [79, 1], [81, 0.5], [79, 0.5], [76, 1]],
    [[77, 0.5], [77, 0.5], [74, 1], [71, 0.5], [74, 0.5], [79, 1]],
    [[76, 1], [72, 1], [67, 1], [0, 1]],
    [[69, 0.5], [72, 0.5], [77, 1], [77, 0.5], [76, 0.5], [77, 1]],
    [[79, 0.5], [76, 0.5], [72, 1], [76, 0.5], [79, 0.5], [84, 1]],
    [[81, 0.5], [78, 0.5], [74, 1], [78, 0.5], [81, 0.5], [84, 1]],
    [[83, 1], [81, 0.5], [79, 0.5], [77, 1], [74, 1]],
    [[67, 0.5], [72, 0.5], [76, 1], [76, 0.5], [74, 0.5], [72, 1]],
    [[76, 0.5], [79, 0.5], [79, 1], [81, 0.5], [83, 0.5], [84, 1]],
    [[81, 0.5], [81, 0.5], [77, 1], [84, 0.5], [81, 0.5], [77, 1]],
    [[79, 0.5], [79, 0.5], [76, 1], [72, 0.5], [76, 0.5], [79, 1]],
    [[81, 1], [77, 0.5], [81, 0.5], [79, 1], [77, 1]],
    [[77, 1], [74, 0.5], [71, 0.5], [67, 1], [71, 1]],
    [[72, 0.5], [76, 0.5], [79, 0.5], [84, 0.5], [79, 1], [76, 1]],
    [[84, 1], [79, 0.5], [79, 0.5], [72, 1], [0, 1]],
  ];
  // ev[part][step(0..255)] = [[midi, durBeats, vel], ...]
  const ev = {};
  PARTS.forEach((p) => (ev[p] = Array.from({ length: 256 }, () => [])));
  const add = (part, bar, beat, midi, dur, vel) => {
    const st = bar * 16 + Math.round(beat * 4);
    ev[part][st % 256].push([midi, dur, vel === undefined ? 1 : vel]);
  };
  const inChord = (m, ch) => TONES[ch].includes(((m % 12) + 12) % 12);
  const nearest = (ch, target, lo, hi, avoid) => {
    let best = 0, bd = 1e9;
    for (let m = lo; m <= hi; m++) {
      if (!inChord(m, ch) || m === avoid) continue;
      const d = Math.abs(m - target);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    return best;
  };
  (function compose() {
    let sax = 64;
    for (let bar = 0; bar < 16; bar++) {
      const ch = CH[bar];
      let b = 0;
      for (const [m, d] of MEL[bar]) {
        if (m) {
          add('trumpet', bar, b, m, d * 0.92, b % 1 === 0 ? 1 : 0.85);
          add('glock', bar, b, m + 12, d, 0.9);
          // 三度下のハーモニー
          let h = m - 3;
          if (!inChord(h, ch) && inChord(m - 4, ch)) h = m - 4;
          else if (!inChord(h, ch)) h = [0, 2, 4, 5, 7, 9, 11].includes(((m - 4) % 12 + 12) % 12) ? m - 4 : m - 3;
          add('clarinet', bar, b, h, d * 0.9, 0.9);
        }
        b += d;
      }
      // チューバ：1・3拍目
      const r = ROOT[ch];
      const root = 36 + ((r + 12 - 0) % 12) + (r > 6 ? -12 + 12 : 12) - 12 + 12;
      const low = nearest(ch, 45, 38, 52, -1);
      const rt = (() => {
        for (let m = 40; m < 52; m++) if (((m % 12) + 12) % 12 === r) return m;
        return 48;
      })();
      const fifth = nearest(ch, rt - 5, 36, 50, rt);
      add('tuba', bar, 0, rt, 0.8, 1);
      add('tuba', bar, 2, fifth, 0.8, 0.9);
      if (bar % 4 === 3) {
        const nx = ROOT[CH[(bar + 1) % 16]];
        let tgt = 40;
        for (let m = 40; m < 52; m++) if (m % 12 === nx) tgt = m;
        add('tuba', bar, 3, tgt - 1, 0.45, 0.8);
      }
      void root; void low;
      // トロンボーン：裏拍の和音
      const v = [];
      for (let m = 53; m <= 66 && v.length < 3; m++) if (inChord(m, ch)) v.push(m);
      for (const beat of [1, 3]) for (const m of v.slice(0, 3)) add('trombone', bar, beat, m, 0.42, 0.85);
      // サックス：ゆったりした対旋律
      for (const beat of [0, 2]) {
        sax = nearest(ch, sax + (beat ? 2 : -1), 58, 71, sax);
        add('sax', bar, beat, sax, 1.9, 0.8);
      }
      // フルート：高いところの飾り
      const f1 = nearest(ch, 86, 79, 91, -1), f2 = nearest(ch, f1 + 3, 79, 93, f1);
      add('flute', bar, 0, f1, 1.9, 0.8);
      add('flute', bar, 2, f2, 0.9, 0.75);
      add('flute', bar, 3, f1, 0.5, 0.7);
      add('flute', bar, 3.5, f2, 0.45, 0.7);
      // 太鼓
      [1, 0.55, 0.8, 0.55].forEach((vv, i) => add('bassdrum', bar, i, 0, 0.5, vv));
      if (bar % 8 === 7) {
        for (let s = 0; s < 12; s++) add('snare', bar, s / 4, 0, 0.1, 0.35 + s * 0.05);
        add('snare', bar, 3, 0, 0.2, 1);
      } else {
        const pat = [1, 0, 0.45, 0.45, 0.8, 0, 0.45, 0, 1, 0, 0.45, 0.45, 0.8, 0, 0.5, 0.6];
        pat.forEach((vv, s) => vv && add('snare', bar, s / 4, 0, 0.1, vv));
      }
      add('cymbals', bar, 1, 0, 0.3, 0.45);
      add('cymbals', bar, 3, 0, 0.3, 0.45);
      if (bar % 4 === 0) add('cymbals', bar, 0, 1, 2, 1);
    }
  })();

  // ---- 音源
  let ctx, master, rev, noiseBuf;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function env(g, t, a, peak, sus, dur, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sus, t + a, 0.08);
    g.gain.setTargetAtTime(0.0001, t + dur, rel);
  }
  function vib(osc, t, depth, rate) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = rate;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(depth, t + 0.35);
    l.connect(lg).connect(osc.detune);
    l.start(t);
    return l;
  }
  const V = {};
  V.brass = function (t, m, dur, vel, out, det, o) {
    const f = mtof(m);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    o1.type = o2.type = 'sawtooth';
    o1.frequency.value = o2.frequency.value = f;
    o1.detune.value = det + 5;
    o2.detune.value = det - 5;
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.Q.value = 1.1;
    const br = o.bright * (0.7 + 0.5 * vel);
    fl.frequency.setValueAtTime(f * 1.1, t);
    fl.frequency.linearRampToValueAtTime(Math.min(15000, f * br), t + o.att * 1.6);
    fl.frequency.setTargetAtTime(Math.min(12000, f * br * 0.6), t + o.att * 2, 0.15);
    const g = ctx.createGain();
    env(g, t, o.att, vel * 0.5, 0.75, dur, 0.05);
    o1.connect(fl);
    o2.connect(fl);
    fl.connect(g).connect(out);
    const end = t + dur + 0.4;
    o1.start(t);
    o2.start(t);
    o1.stop(end);
    o2.stop(end);
    if (dur > 0.5 && o.vib) {
      const l = vib(o1, t + 0.15, o.vib, 5.3);
      l.stop(end);
    }
  };
  V.reed = function (t, m, dur, vel, out, det, o) {
    const f = mtof(m);
    const o1 = ctx.createOscillator();
    o1.type = o.wave || 'square';
    o1.frequency.value = f;
    o1.detune.value = det;
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = f * (o.bright || 3);
    fl.Q.value = 0.8;
    const g = ctx.createGain();
    env(g, t, o.att || 0.03, vel * 0.6, 0.85, dur, 0.06);
    o1.connect(fl).connect(g).connect(out);
    if (o.formant) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'peaking';
      bp.frequency.value = o.formant;
      bp.gain.value = 8;
      bp.Q.value = 1.5;
      fl.disconnect();
      fl.connect(bp).connect(g);
    }
    const end = t + dur + 0.4;
    o1.start(t);
    o1.stop(end);
    if (dur > 0.4) vib(o1, t + 0.12, o.vib || 8, 5).stop(end);
  };
  V.flute = function (t, m, dur, vel, out, det) {
    const f = mtof(m);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    o1.type = 'sine';
    o2.type = 'triangle';
    o1.frequency.value = f;
    o2.frequency.value = f;
    o1.detune.value = o2.detune.value = det;
    const g = ctx.createGain(), g2 = ctx.createGain();
    g2.gain.value = 0.25;
    env(g, t, 0.05, vel * 0.7, 0.85, dur, 0.07);
    o1.connect(g);
    o2.connect(g2).connect(g);
    // 息の音
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f * 2;
    bp.Q.value = 2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vel * 0.25, t);
    ng.gain.setTargetAtTime(vel * 0.04, t + 0.04, 0.05);
    ng.gain.setTargetAtTime(0.0001, t + dur, 0.05);
    n.connect(bp).connect(ng).connect(out);
    g.connect(out);
    const end = t + dur + 0.4;
    o1.start(t);
    o2.start(t);
    n.start(t, Math.random());
    o1.stop(end);
    o2.stop(end);
    n.stop(end);
    if (dur > 0.4) {
      vib(o1, t + 0.1, 14, 5.2).stop(end);
      vib(o2, t + 0.1, 14, 5.2).stop(end);
    }
  };
  V.glock = function (t, m, dur, vel, out, det) {
    const f = mtof(m);
    [[1, 1, 1.4], [2.76, 0.35, 0.25], [5.4, 0.15, 0.1]].forEach(([r, a, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * r;
      o.detune.value = det;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel * a * 0.6, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + d + 0.05);
    });
  };
  V.bassdrum = function (t, m, dur, vel, out) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.6);
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vel * 0.5, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(lp).connect(ng).connect(out);
    n.start(t, Math.random());
    n.stop(t + 0.08);
  };
  V.snare = function (t, m, dur, vel, out) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09 + vel * 0.1);
    n.connect(hp).connect(g).connect(out);
    n.start(t, Math.random());
    n.stop(t + 0.25);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(160, t + 0.05);
    og.gain.setValueAtTime(vel * 0.6, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(og).connect(out);
    o.start(t);
    o.stop(t + 0.1);
  };
  V.cymbals = function (t, m, dur, vel, out) {
    const big = m === 1;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = big ? 3500 : 5000;
    const pk = ctx.createBiquadFilter();
    pk.type = 'peaking';
    pk.frequency.value = 7000;
    pk.gain.value = 6;
    const g = ctx.createGain();
    const d = big ? 2.2 : 0.35;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    n.connect(hp).connect(pk).connect(g).connect(out);
    n.start(t, Math.random() * 0.5);
    n.stop(t + d + 0.05);
    // 金属的な倍音
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(vel * 0.12, t);
    mg.gain.exponentialRampToValueAtTime(0.0001, t + d * 0.7);
    const mh = ctx.createBiquadFilter();
    mh.type = 'highpass';
    mh.frequency.value = 6000;
    mg.connect(mh).connect(out);
    [263, 400, 421, 474, 587, 845].forEach((fr) => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = fr * 3.1;
      o.connect(mg);
      o.start(t);
      o.stop(t + d * 0.7 + 0.05);
    });
  };
  const VOICE = {
    trumpet: (t, m, d, v, o, det) => V.brass(t, m, d, v, o, det, { att: 0.014, bright: 9, vib: 9 }),
    trombone: (t, m, d, v, o, det) => V.brass(t, m, d, v, o, det, { att: 0.025, bright: 5.5, vib: 0 }),
    tuba: (t, m, d, v, o, det) => V.brass(t, m, d, v, o, det, { att: 0.035, bright: 3.2, vib: 0 }),
    sax: (t, m, d, v, o, det) => V.reed(t, m, d, v, o, det, { wave: 'sawtooth', bright: 4.5, formant: 1300, vib: 12, att: 0.04 }),
    clarinet: (t, m, d, v, o, det) => V.reed(t, m, d, v, o, det, { wave: 'square', bright: 3.2, vib: 6, att: 0.035 }),
    flute: V.flute,
    glock: V.glock,
    bassdrum: V.bassdrum,
    snare: V.snare,
    cymbals: V.cymbals,
  };

  function makeReverb() {
    const len = Math.floor(ctx.sampleRate * 2.2);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 800 ? i / 800 : 1);
    }
    const cv = ctx.createConvolver();
    cv.buffer = buf;
    return cv;
  }

  // ---- 開始（最初のタップで）
  A.start = function () {
    if (A.started) {
      if (A.ctx.state !== 'running') A.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const nowBeat = A.beat();
    ctx = A.ctx = new AC({ latencyHint: 'interactive' });
    if (ctx.state !== 'running') ctx.resume();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 6;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    master = ctx.createGain();
    master.gain.value = 0.0001;
    master.gain.setTargetAtTime(0.7, ctx.currentTime, 0.3);
    master.connect(comp).connect(ctx.destination);
    rev = makeReverb();
    const rg = ctx.createGain();
    rg.gain.value = 0.22;
    rev.connect(rg).connect(comp);
    PARTS.forEach((p) => {
      const g = ctx.createGain();
      g.gain.value = 0;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = PAN[p];
        g.connect(pan).connect(master);
        pan.connect(rev);
      } else {
        g.connect(master);
        g.connect(rev);
      }
      A.parts[p] = { g, pan };
    });
    // 環境音：噴水と小鳥
    const amb = ctx.createBufferSource();
    amb.buffer = noiseBuf;
    amb.loop = true;
    const ab = ctx.createBiquadFilter();
    ab.type = 'bandpass';
    ab.frequency.value = 1500;
    ab.Q.value = 0.4;
    A.ambG = ctx.createGain();
    A.ambG.gain.value = 0.035;
    amb.connect(ab).connect(A.ambG).connect(master);
    amb.start();
    // 時計あわせ
    A.t0 = ctx.currentTime + 0.05 - nowBeat * SPB;
    A.nextStep = Math.ceil(nowBeat * 4 + 0.2);
    A.started = true;
    setInterval(tick, 25);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    });
    tick();
  };

  // 小鳥のさえずり
  function chirp(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const f0 = 3000 + Math.random() * 1500;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.4, t + 0.05);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + 0.1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.02, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.15);
  }
  // 歓声
  A.cheer = function (amt) {
    if (!A.started) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf;
      n.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = [700, 1300, 2400][i];
      bp.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09 * amt, t + 0.5);
      g.gain.setTargetAtTime(0.0001, t + 1.4 * amt, 0.6);
      // ゆらぎ
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 3 + i * 2.3;
      lg.gain.value = 120;
      l.connect(lg).connect(bp.frequency);
      n.connect(bp).connect(g).connect(master);
      n.connect(bp);
      g.connect(rev);
      n.start(t, Math.random());
      l.start(t);
      n.stop(t + 5);
      l.stop(t + 5);
    }
  };

  function partCount(p) {
    const c = A.count[p] || 0;
    if (A.fest && A.started && A.beat() >= A.festBeat) return Math.max(c, 2);
    return c;
  }

  function tick() {
    const ahead = ctx.currentTime + 0.14;
    // タブが裏にあって遅れたぶんは、まとめて鳴らさずに飛ばす
    const nowStep = ((ctx.currentTime - A.t0) / SPB) * 4;
    if (A.nextStep < nowStep - 1) A.nextStep = Math.ceil(nowStep);
    while (A.t0 + (A.nextStep / 4) * SPB < ahead) {
      const st = A.nextStep;
      const t = A.t0 + (st / 4) * SPB;
      const beat = st / 4;
      const fs = A.fest && beat >= A.festBeat;
      if (fs && A.transpose !== 0) A.transpose = 0;
      const idx = (((st - A.barOffset * 16) % 256) + 256) % 256;
      for (const p of PARTS) {
        const n = partCount(p);
        if (!n) continue;
        const list = ev[p][idx];
        if (!list.length) continue;
        const nv = Math.min(n, p === 'bassdrum' || p === 'cymbals' ? 2 : 3);
        for (const [m, d, vel] of list) {
          for (let k = 0; k < nv; k++) {
            const jit = k === 0 ? 0 : (Math.random() - 0.5) * 2 * A.jitter + 0.004 * k;
            const det = k === 0 ? 0 : (k % 2 ? 1 : -1) * (5 + Math.random() * 6);
            const mm = m > 1 ? m + A.transpose : m;
            VOICE[p](Math.max(ctx.currentTime, t + jit), mm, d * SPB, vel / Math.sqrt(nv), A.parts[p].g, det);
          }
        }
      }
      // お祭りの瞬間：大きなシンバルと太鼓
      if (A.fest && Math.abs(beat - A.festBeat) < 0.01) {
        V.cymbals(t, 1, 2, 1.0, A.parts.cymbals.g);
        V.bassdrum(t, 0, 0.5, 1.2, A.parts.bassdrum.g);
        A.parts.cymbals.g.gain.setTargetAtTime(BASE.cymbals, t, 0.01);
      }
      // 小鳥（静かなうちだけ）
      if (!fs && st % 8 === 0 && Math.random() < 0.18) chirp(t + Math.random() * 0.3);
      A.nextStep++;
    }
    // 音量
    for (const p of PARTS) {
      const n = partCount(p);
      const target = n ? BASE[p] * Math.min(1.9, 1 + 0.16 * (n - 1)) : 0;
      A.parts[p].g.gain.setTargetAtTime(target, ctx.currentTime, 0.15);
    }
  }

  // 次の小節の頭でお祭り（大行進）へ
  A.festival = function () {
    if (A.fest) return A.festBeat;
    const b = A.beat();
    let fb = Math.ceil((b + 0.6) / 4) * 4;
    if (fb - b < 1.2) fb += 4;
    A.fest = true;
    A.festBeat = fb;
    // 曲を1小節目から
    A.barOffset = fb / 4;
    if (A.started) {
      // 前の小節でスネアのロール
      const t0 = A.t0 + (fb - 1) * SPB;
      for (let i = 0; i < 8; i++) V.snare(t0 + (i * SPB) / 8, 0, 0.1, 0.3 + i * 0.08, A.parts.snare.g);
      A.parts.snare.g.gain.setTargetAtTime(BASE.snare, ctx.currentTime, 0.05);
    }
    return fb;
  };

  // 楽器ごとの「ひとふし」（タップしたときの手ごたえ）
  A.flourish = function (inst, big) {
    if (!A.started || !VOICE[inst]) return;
    const b = A.beat();
    const st = Math.ceil(b * 4 + 0.3);
    const t = Math.max(ctx.currentTime + 0.01, A.t0 + (st / 4) * SPB);
    const bar = (((Math.floor(st / 16) - A.barOffset) % 16) + 16) % 16;
    const ch = CH[bar];
    const tr = A.transpose;
    const out = A.parts[inst].g;
    if ((out.gain.value || 0) < 0.05) out.gain.setTargetAtTime(BASE[inst], ctx.currentTime, 0.02);
    const tones = TONES[ch];
    const arp = (lo, n, step) => {
      const res = [];
      for (let m = lo; res.length < n; m++) if (tones.includes(m % 12)) res.push(m);
      return res.map((m, i) => [m, i * step]);
    };
    const s8 = SPB / 2, s16 = SPB / 4;
    let notes;
    switch (inst) {
      case 'trumpet': notes = arp(67, big ? 4 : 2, s8); break;
      case 'trombone': notes = arp(55, big ? 3 : 1, s8); break;
      case 'tuba': notes = arp(40, 2, s8); break;
      case 'glock': notes = arp(84, big ? 5 : 3, s16); break;
      case 'flute': notes = arp(84, big ? 4 : 2, s16); break;
      case 'clarinet': notes = arp(67, big ? 5 : 3, s16); break;
      case 'sax': notes = arp(60, big ? 4 : 2, s8); break;
      case 'snare': notes = Array.from({ length: big ? 8 : 3 }, (_, i) => [0, i * s16 * 0.5]); break;
      case 'cymbals': notes = [[1, 0]]; break;
      case 'bassdrum': notes = big ? [[0, 0], [0, s8]] : [[0, 0]]; break;
      default: notes = [];
    }
    for (const [m, dt] of notes) {
      const mm = m > 1 ? m + tr : m;
      VOICE[inst](t + dt, mm, inst === 'cymbals' ? 1.5 : s8 * 0.9, 0.9, out, 0);
    }
  };

  A.setPan = function (inst, x) {
    const p = A.parts[inst];
    if (p && p.pan) p.pan.pan.setTargetAtTime(B.clamp(x, -0.8, 0.8), ctx.currentTime, 0.3);
  };
  A.setAmb = function (f) {
    if (A.ambG) A.ambG.gain.setTargetAtTime(0.03 + f * 0.03, ctx.currentTime, 0.5);
  };
})();
