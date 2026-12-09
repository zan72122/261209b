/* 音はすべてその場で合成する（ファイルなし）。
   息の「はぁー」、ガラスを指でこする音、絵が出たときの鈴、外の風。 */
'use strict';

const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let fric = null, lastSqueak = 0;

  function init() {
    if (ctx) {
      if (ctx.state !== 'running') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    master.connect(comp);
    comp.connect(ctx.destination);
    const len = ctx.sampleRate * 3;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b = 0.97 * b + 0.03 * w;
      d[i] = w * 0.7 + b * 1.6;
    }
    // iOSのロック解除
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, 1, 22050);
    s.connect(ctx.destination);
    s.start(0);
    ambient();
    frictionInit();
  }

  // 作ったばかりでまだ動きだしていなくても、予約した音は動きだしたときに鳴る
  const ok = () => {
    if (!ctx || ctx.state === 'closed') return false;
    if (ctx.state !== 'running') ctx.resume();
    return true;
  };

  function noise(loop = true) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = loop;
    return s;
  }

  function filt(type, f, q) {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    if (q !== undefined) b.Q.value = q;
    return b;
  }

  function gain(v) {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  }

  function ambient() {
    // 外のかすかな風と、へやの静けさ
    const n = noise();
    const lp = filt('lowpass', 380, 0.5);
    const g = gain(0.018);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lg = gain(0.012);
    lfo.connect(lg);
    lg.connect(g.gain);
    n.connect(lp);
    lp.connect(g);
    g.connect(master);
    n.start(0, Math.random() * 2);
    lfo.start();
  }

  function frictionInit() {
    const n = noise();
    const bp = filt('bandpass', 2300, 0.7);
    const hs = filt('highshelf', 4000);
    hs.gain.value = -6;
    const g = gain(0);
    n.connect(bp);
    bp.connect(hs);
    hs.connect(g);
    g.connect(master);
    n.start(0, Math.random() * 2);
    fric = g;
  }

  // 指でこする音（速さと曇りの量で強さが変わる）
  function friction(level) {
    if (!ok() || !fric) return;
    const t = ctx.currentTime;
    fric.gain.setTargetAtTime(Math.min(0.14, level * 0.12), t, 0.04);
    // ときどき「キュッ」
    if (level > 0.35 && t - lastSqueak > 0.22 && Math.random() < 0.25) {
      lastSqueak = t;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      const f0 = 1100 + Math.random() * 500;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.linearRampToValueAtTime(f0 * (1.15 + Math.random() * 0.2), t + 0.09);
      const vib = ctx.createOscillator();
      vib.frequency.value = 55;
      const vg = gain(40);
      vib.connect(vg);
      vg.connect(o.frequency);
      const g = gain(0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.022, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
      const bp = filt('bandpass', f0 * 1.1, 2);
      o.connect(bp);
      bp.connect(g);
      g.connect(master);
      o.start(t);
      vib.start(t);
      o.stop(t + 0.14);
      vib.stop(t + 0.14);
    }
  }

  // 息「はぁー」
  function breath(o) {
    if (!ok()) return { release() {} };
    const t = ctx.currentTime;
    const src = noise();
    const hp = filt('highpass', 260);
    const f1 = filt('bandpass', 780, 1.2);
    const f2 = filt('bandpass', 1250, 1.6);
    const f3 = filt('bandpass', 2700, 1.0);
    const g1 = gain(1.0), g2 = gain(0.7), g3 = gain(0.28);
    const env = gain(0);
    const lp = filt('lowpass', 4200);
    src.connect(hp);
    hp.connect(f1); hp.connect(f2); hp.connect(f3);
    f1.connect(g1); f2.connect(g2); f3.connect(g3);
    g1.connect(env); g2.connect(env); g3.connect(env);
    env.connect(lp);
    lp.connect(master);
    const peak = (o.big ? 0.75 : 0.5) * (o.soft ? 0.35 : 1);
    const dur = o.dur || 0.7;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak, t + (o.big ? 0.25 : 0.1));
    env.gain.linearRampToValueAtTime(peak * 0.75, t + Math.min(dur, 0.5));
    f1.frequency.setValueAtTime(820, t);
    f1.frequency.linearRampToValueAtTime(640, t + Math.max(0.4, dur));
    f2.frequency.setValueAtTime(1300, t);
    f2.frequency.linearRampToValueAtTime(1100, t + Math.max(0.4, dur));
    src.start(t, Math.random() * 2);
    let stopped = false;
    const stop = (when) => {
      if (stopped) return;
      stopped = true;
      if (env.gain.cancelAndHoldAtTime) env.gain.cancelAndHoldAtTime(when);
      else { env.gain.cancelScheduledValues(when); env.gain.setValueAtTime(peak * 0.7, when); }
      env.gain.setTargetAtTime(0.0001, when, o.big ? 0.3 : 0.14);
      src.stop(when + 1.5);
    };
    if (!o.hold) stop(t + dur);
    return { release() { stop(ctx.currentTime); } };
  }

  // 大きな息といっしょに、空気がひろがる音
  function whoosh() {
    if (!ok()) return;
    const t = ctx.currentTime;
    const src = noise(false);
    const bp = filt('bandpass', 300, 0.8);
    const g = gain(0);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    bp.frequency.setValueAtTime(260, t);
    bp.frequency.exponentialRampToValueAtTime(1600, t + 2.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.0);
    src.start(t, Math.random());
    src.stop(t + 3.1);
  }

  function bell(f, when, vol, dur) {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
    o1.frequency.value = f;
    o2.frequency.value = f * 2.01;
    o3.frequency.value = f * 3.98;
    const g = gain(0), g2 = gain(0.25), g3 = gain(0.08);
    o1.connect(g);
    o2.connect(g2); g2.connect(g);
    o3.connect(g3); g3.connect(g);
    g.connect(master);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    for (const o of [o1, o2, o3]) { o.start(when); o.stop(when + dur + 0.05); }
  }

  // 窓いっぱいの絵が出たときの鈴
  function chime() {
    if (!ok()) return;
    const t = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1568, 1760, 2093, 2637, 2093, 3136];
    notes.forEach((f, i) => bell(f, t + i * 0.13 + Math.random() * 0.02, 0.07 - i * 0.004, 2.4));
    bell(523.25, t, 0.05, 3.2);
    bell(784, t + 0.52, 0.035, 3.0);
  }

  // しずくが落ちはじめるときの小さな音
  function tick() {
    if (!ok()) return;
    const t = ctx.currentTime;
    bell(2400 + Math.random() * 1200, t, 0.008, 0.25);
  }

  function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
  function resume() { if (ctx && ctx.state !== 'running') ctx.resume(); }

  return { init, breath, friction, whoosh, chime, tick, suspend, resume, get ready() { return ok(); } };
})();
