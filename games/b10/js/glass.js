/* ガラスの曇りをWebGLでシミュレーションして描く。
   状態テクスチャ(RGBA8)：R=曇り(水滴の量) G=指のあぶら(あとから線になって出る) B=ぬれ A=見た目の曇り */
'use strict';

const Glass = (() => {
  let gl = null, canvas = null;
  let progSim = null, progComp = null, progCopy = null;
  let quad = null;
  let texScene = null, texBlur1 = null, texBlur2 = null, texDrop = null, texHidden = null;
  let stA = null, stB = null; // {tex, fb}
  let simW = 0, simH = 0, aspect = 1;
  let MAXSEG = 16;
  const MAXBR = 6;
  let segA, segB, brA;

  const VS = `
attribute vec2 aPos;
uniform float uFlip;
varying vec2 vUv;
void main(){
  vUv = vec2(aPos.x*0.5+0.5, uFlip > 0.5 ? 0.5 - aPos.y*0.5 : 0.5 + aPos.y*0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  float a = hash12(i), b = hash12(i+vec2(1.0,0.0)), c = hash12(i+vec2(0.0,1.0)), d = hash12(i+vec2(1.0,1.0));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a*vnoise(p); p = p*2.07 + vec2(13.1, 7.3); a *= 0.5; } return s; }
`;

  const FS_SIM = () => `
${HEAD}
uniform sampler2D uState;
uniform sampler2D uHidden;
uniform float uAspect, uDt, uEvap, uOilDecay, uWetDecay, uTime, uAmbient, uFirst;
uniform vec4 uSegA[${MAXSEG}];
uniform vec4 uSegB[${MAXSEG}];
uniform int uNSeg;
uniform vec4 uBrA[${MAXBR}];
uniform int uNBr;
uniform vec4 uWave;
uniform vec4 uSrc;
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/max(dot(ba,ba),1e-9), 0.0, 1.0); return length(pa - ba*h); }
void main(){
  vec4 st = texture2D(uState, vUv);
  float fog = st.r, oil = st.g, wet = st.b;
  vec2 p = vec2(vUv.x*uAspect, vUv.y);
  float n1 = vnoise(p*2.3 + vec2(3.7, 1.9));
  float n2 = vnoise(p*6.1 + vec2(11.3, 4.1));
  float edgeD = min(min(vUv.x, 1.0-vUv.x)*uAspect, min(vUv.y, 1.0-vUv.y));
  if (uFirst > 0.5) {
    // 蒸発：まん中と上から先にかわき、ふちと下は残りやすい
    float edgeSlow = mix(0.35, 1.0, smoothstep(0.0, 0.18, edgeD));
    float bottomSlow = mix(1.0, 0.5, smoothstep(0.55, 1.0, vUv.y));
    float rate = uEvap * (0.3 + 0.85*n1 + 0.35*n2) * edgeSlow * bottomSlow;
    fog -= rate * uDt;
    // へやの湿気で、ふちと下から自然に曇る
    float band = smoothstep(0.6 + 0.2*n1, 1.0, vUv.y) + 0.6*(1.0 - smoothstep(0.0, 0.09 + 0.08*n2, edgeD));
    fog += uAmbient * band * uDt;
    // マグカップの湯気
    if (uSrc.w > 0.0) {
      float d = length((p - uSrc.xy) * vec2(1.0, 0.8));
      fog += uSrc.w * uDt * (1.0 - smoothstep(uSrc.z*0.15, uSrc.z, d*(0.75 + 0.6*n2)));
    }
    // 息
    for (int i = 0; i < ${MAXBR}; i++) {
      if (i >= uNBr) break;
      vec4 b = uBrA[i];
      float d = length((p - b.xy) * vec2(1.0, 1.12));
      float nn = fbm(p*4.5 + b.xy*13.0);
      float m = 1.0 - smoothstep(b.z*0.2, b.z, d*(0.55 + nn*0.95));
      fog += b.w * m;
    }
    // 大きな曇りの波
    if (uWave.w > 0.5) {
      float d = uWave.w < 1.5 ? length(p - uWave.xy) : (1.0 - vUv.y);
      float nn = fbm(p*3.0 + 5.0);
      float front = uWave.z - d - (nn - 0.45)*0.28;
      float m = smoothstep(0.0, 0.12, front);
      fog = max(fog, m * (0.88 + 0.12*n2));
    }
    oil = max(oil - uOilDecay*uDt, texture2D(uHidden, vUv).r);
    wet -= uWetDecay * uDt;
  }
  // 指・しずく
  for (int i = 0; i < ${MAXSEG}; i++) {
    if (i >= uNSeg) break;
    vec4 a = uSegA[i];
    vec4 c = uSegB[i];
    float d = sdSeg(p, a.xy, a.zw);
    float m = 1.0 - smoothstep(c.x*0.55, c.x, d);
    fog *= 1.0 - m*c.y;
    oil = max(oil, m*c.z);
    wet = max(wet, m*c.w);
  }
  // 8bitでもゆっくり変化できるように確率的にまるめる
  vec2 q = gl_FragCoord.xy + fract(uTime*vec2(0.1731, 0.3117))*997.0;
  fog += (hash12(q) - 0.5)/255.0;
  oil += (hash12(q + 19.1) - 0.5)/255.0;
  wet += (hash12(q + 41.7) - 0.5)/255.0;
  fog = clamp(fog, 0.0, 1.0); oil = clamp(oil, 0.0, 1.0); wet = clamp(wet, 0.0, 1.0);
  float f = fog * (1.0 - 0.9*oil);
  float vis = smoothstep(0.05, 0.40, f);
  gl_FragColor = vec4(fog, oil, wet, vis);
}`;

  const FS_COPY = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
void main(){ gl_FragColor = texture2D(uTex, vUv); }`;

  const FS_COMP = `
${HEAD}
uniform sampler2D uScene, uBlur1, uBlur2, uState, uDrop;
uniform vec2 uTexel, uLamp, uDropScale;
uniform float uAspect, uTime, uSweep, uSweepAmt;

float flakeLayer(vec2 uv, float scale, float speed, float size, float seed, float dens){
  vec2 p = vec2(uv.x*uAspect, uv.y) * scale;
  float t = uTime;
  p.y -= t*speed;
  p.x += t*speed*0.18 + sin(p.y*0.35 + seed)*0.35;
  vec2 c = floor(p);
  vec2 f = fract(p) - 0.5;
  float h = hash12(c + seed);
  if (h > dens) return 0.0;
  vec2 o = (vec2(hash12(c + seed + 3.1), hash12(c + seed + 5.7)) - 0.5) * 0.6;
  o.x += sin(t*(0.7 + h) + h*40.0) * 0.14;
  float d = length(f - o);
  return smoothstep(size, size*0.15, d) * (0.55 + 0.45*hash12(c + seed + 9.0));
}

vec3 snowfall(vec2 uv){
  float s1 = flakeLayer(uv, 11.0, 0.55, 0.13, 1.0, 0.38);
  float s2 = flakeLayer(uv, 6.0, 0.45, 0.11, 7.0, 0.32);
  float s3 = flakeLayer(uv, 3.2, 0.36, 0.10, 13.0, 0.22);
  float s4 = flakeLayer(uv, 1.6, 0.30, 0.09, 21.0, 0.10);
  vec2 dl = (uv - uLamp) * vec2(uAspect, 1.0);
  float lamp = exp(-dot(dl, dl) / 0.06);
  float v = s1*0.35 + s2*0.5 + s3*0.62 + s4*0.55;
  return vec3(0.80, 0.85, 0.97) * v * (0.55 + 1.6*lamp);
}

void main(){
  vec2 uv = vUv;
  vec4 st = texture2D(uState, uv);
  float vis = st.a;
  vec2 e = uTexel * 1.3;
  float vL = texture2D(uState, uv - vec2(e.x, 0.0)).a;
  float vR = texture2D(uState, uv + vec2(e.x, 0.0)).a;
  float vT = texture2D(uState, uv - vec2(0.0, e.y)).a;
  float vB = texture2D(uState, uv + vec2(0.0, e.y)).a;
  vec2 g = vec2(vR - vL, vB - vT);
  float gm = length(g);
  float wet = st.b;
  vec4 dr = texture2D(uDrop, uv * uDropScale);

  // 線のふちの水は小さなレンズになって景色をゆがめる
  vec2 refr = g * (0.0025 + 0.004*wet);
  vec3 sharp = texture2D(uScene, uv + refr).rgb + snowfall(uv + refr);
  vec3 b1 = texture2D(uBlur1, uv).rgb;
  vec3 b2 = texture2D(uBlur2, uv).rgb;
  float roomG = 1.0 - 0.28*uv.y + 0.12*(1.0 - uv.x);
  vec3 room = vec3(0.90, 0.85, 0.78) * roomG;
  vec3 fogCol = b1*0.10 + b2*0.36 + room*0.64;

  float edgeAmt = 1.0 - abs(vis*2.0 - 1.0);
  float a = clamp(vis + (dr.r - 0.4)*0.6*edgeAmt, 0.0, 1.0);
  a *= 0.95 + 0.05*dr.r;
  // 曇りを通る光は散らばるので、むこうはぼやけて見える
  vec3 seen = mix(sharp, mix(b1, b2, smoothstep(0.5, 1.0, a)), smoothstep(0.0, 0.45, a));
  vec3 col = mix(seen, fogCol, a*0.965);
  // こまかい水滴のきらめき
  col += dr.g * a * 0.075 * vec3(1.0, 0.95, 0.88) * roomG;

  // 指でふいた線のふちに集まった水
  float rim = clamp(gm*1.4, 0.0, 1.0);
  vec2 nrm = g / (gm + 1e-4);
  float lit = dot(nrm, vec2(-0.5, -0.86));
  col += rim * max(lit, 0.0) * (0.09 + 0.22*wet) * vec3(1.0, 0.97, 0.92);
  col -= rim * max(-lit, 0.0) * (0.05 + 0.09*wet);
  // 指のあと（透明なガラスにうっすら白くすじが残る）
  float smear = wet * (1.0 - a);
  col = mix(col, col*0.85 + vec3(0.13, 0.13, 0.15), smear * (0.45 + 0.25*dr.b));

  // へやの映りこみ
  vec2 rp = (uv - vec2(0.1, 0.06)) * vec2(uAspect, 1.0);
  float refl = 0.025 + 0.06*exp(-dot(rp, rp)*3.0);
  col += vec3(1.0, 0.86, 0.66) * refl * (1.0 - a*0.75);
  float streak = smoothstep(0.0, 0.05, 0.05 - abs(uv.x*uAspect*0.35 + uv.y*0.9 - 0.75*uAspect*0.35 - 0.2));
  col += vec3(0.9, 0.9, 1.0) * streak * 0.018 * (1.0 - a);

  // 絵が出たときに光がすべる
  if (uSweepAmt > 0.0) {
    float q = (uv.x*uAspect + uv.y) / (uAspect + 1.0);
    float band = exp(-pow((q - uSweep) / 0.04, 2.0));
    col += band * uSweepAmt * (rim*0.45 + (1.0 - a)*st.g*0.2 + a*0.05) * vec3(1.0, 0.93, 0.78);
  }

  // わくのかげ
  float edgeD = min(min(uv.x, 1.0-uv.x)*uAspect, min(uv.y, 1.0-uv.y));
  col *= 1.0 - 0.32*(1.0 - smoothstep(0.0, 0.03, edgeD));
  col *= 1.0 - 0.14*(1.0 - smoothstep(0.0, 0.07, uv.y));
  gl_FragColor = vec4(col, 1.0);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s), src);
      throw new Error('shader');
    }
    return s;
  }

  function program(fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const map = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const name = info.name.replace(/\[0\]$/, '');
      map[name] = gl.getUniformLocation(p, info.name);
    }
    // 使われずに消えたuniformは null を返す
    const u = new Proxy(map, { get: (o, k) => (k in o ? o[k] : null) });
    return { p, u };
  }

  function makeTex(src, repeat, w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  }

  function makeDataTex(data, w, h, repeat) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  }

  function makeTarget(w, h) {
    const tex = makeTex(null, false, w, h);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w, h };
  }

  function freeTarget(t) {
    if (!t) return;
    gl.deleteFramebuffer(t.fb);
    gl.deleteTexture(t.tex);
  }

  // 水滴のこまかい模様（256pxでくり返し）
  function dropletData(size) {
    const hgt = new Float32Array(size * size), spec = new Float32Array(size * size);
    const R = Scene.rng(99);
    for (let i = 0; i < 2800; i++) {
      const cx = R() * size, cy = R() * size;
      const r = 0.6 + Math.pow(R(), 2.4) * 3.4;
      const x0 = Math.floor(cx - r - 1), x1 = Math.ceil(cx + r + 1);
      const y0 = Math.floor(cy - r - 1), y1 = Math.ceil(cy + r + 1);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= 1) continue;
          const xi = ((x % size) + size) % size, yi = ((y % size) + size) % size;
          const idx = yi * size + xi;
          const hh = Math.sqrt(1 - d2);
          if (hh > hgt[idx]) hgt[idx] = hh;
          const sx = dx + 0.38, sy = dy + 0.38;
          const sp = Math.exp(-(sx * sx + sy * sy) * 16) * Math.min(1, r / 1.6);
          if (sp > spec[idx]) spec[idx] = sp;
        }
      }
    }
    const data = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      data[i * 4] = Math.min(255, hgt[i] * 255);
      data[i * 4 + 1] = Math.min(255, spec[i] * 255);
      data[i * 4 + 2] = (R() * 255) | 0;
      data[i * 4 + 3] = 255;
    }
    return data;
  }

  function init(cv) {
    canvas = cv;
    const opts = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    gl = cv.getContext('webgl', opts) || cv.getContext('experimental-webgl', opts);
    if (!gl) return false;
    const maxU = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) || 16;
    MAXSEG = maxU >= 64 ? 16 : 8;
    if (maxU < 32) MAXSEG = 4;
    segA = new Float32Array(MAXSEG * 4);
    segB = new Float32Array(MAXSEG * 4);
    brA = new Float32Array(MAXBR * 4);
    try {
      progSim = program(FS_SIM());
      progComp = program(FS_COMP);
      progCopy = program(FS_COPY);
    } catch (e) {
      console.error(e);
      gl = null;
      return false;
    }
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    texDrop = makeDataTex(dropletData(256), 256, 256, true);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    return true;
  }

  function draw() { gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  function bindTex(unit, tex, loc) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }

  function resize(pxW, pxH, cssAspect, sW, sH) {
    canvas.width = pxW;
    canvas.height = pxH;
    // 縦横が大きく変わったら（画面の向きを変えたら）まっさらな窓にもどす
    const keep = Math.abs(Math.log(cssAspect / aspect)) < 0.15;
    aspect = cssAspect;
    const oldA = stA;
    const nA = makeTarget(sW, sH), nB = makeTarget(sW, sH);
    if (oldA && !keep) { freeTarget(stA); freeTarget(stB); }
    else if (oldA) {
      // 前の曇りをひきつぐ
      gl.useProgram(progCopy.p);
      gl.uniform1f(progCopy.u.uFlip, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, nA.fb);
      gl.viewport(0, 0, sW, sH);
      bindTex(0, oldA.tex, progCopy.u.uTex);
      draw();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      freeTarget(stA);
      freeTarget(stB);
    }
    stA = nA; stB = nB;
    simW = sW; simH = sH;
  }

  function setTextures(scene, blur1, blur2, hidden) {
    for (const t of [texScene, texBlur1, texBlur2, texHidden]) if (t) gl.deleteTexture(t);
    texScene = makeTex(scene, false);
    texBlur1 = makeTex(blur1, false);
    texBlur2 = makeTex(blur2, false);
    texHidden = makeTex(hidden, false);
  }

  // 1フレームのシミュレーション。segs/brs は p空間（x=u*aspect, y=v）
  function step(dt, t, P, segs, brs) {
    let si = 0;
    let first = true;
    gl.useProgram(progSim.p);
    const u = progSim.u;
    gl.uniform1f(u.uFlip, 0);
    gl.uniform1f(u.uAspect, aspect);
    gl.uniform1f(u.uTime, t % 1000);
    gl.uniform1f(u.uOilDecay, P.oilDecay);
    gl.uniform1f(u.uWetDecay, P.wetDecay);
    gl.uniform1f(u.uAmbient, P.ambient);
    gl.uniform4f(u.uWave, P.wave[0], P.wave[1], P.wave[2], P.wave[3]);
    gl.uniform4f(u.uSrc, P.src[0], P.src[1], P.src[2], P.src[3]);
    do {
      const n = Math.min(MAXSEG, segs.length - si);
      for (let i = 0; i < n; i++) {
        const s = segs[si + i];
        segA[i * 4] = s[0]; segA[i * 4 + 1] = s[1]; segA[i * 4 + 2] = s[2]; segA[i * 4 + 3] = s[3];
        segB[i * 4] = s[4]; segB[i * 4 + 1] = s[5]; segB[i * 4 + 2] = s[6]; segB[i * 4 + 3] = s[7];
      }
      si += n;
      gl.uniform4fv(u.uSegA, segA);
      gl.uniform4fv(u.uSegB, segB);
      gl.uniform1i(u.uNSeg, n);
      const nb = first ? Math.min(MAXBR, brs.length) : 0;
      for (let i = 0; i < nb; i++) {
        const b = brs[i];
        brA[i * 4] = b[0]; brA[i * 4 + 1] = b[1]; brA[i * 4 + 2] = b[2]; brA[i * 4 + 3] = b[3];
      }
      gl.uniform4fv(u.uBrA, brA);
      gl.uniform1i(u.uNBr, nb);
      gl.uniform1f(u.uFirst, first ? 1 : 0);
      gl.uniform1f(u.uDt, first ? dt : 0);
      gl.uniform1f(u.uEvap, P.evap);
      gl.bindFramebuffer(gl.FRAMEBUFFER, stB.fb);
      gl.viewport(0, 0, simW, simH);
      bindTex(0, stA.tex, u.uState);
      bindTex(1, texHidden, u.uHidden);
      draw();
      const tmp = stA; stA = stB; stB = tmp;
      first = false;
    } while (si < segs.length);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function render(t, P) {
    gl.useProgram(progComp.p);
    const u = progComp.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(u.uFlip, 1);
    gl.uniform1f(u.uAspect, aspect);
    gl.uniform1f(u.uTime, t % 1000);
    gl.uniform2f(u.uTexel, 1 / simW, 1 / simH);
    gl.uniform2f(u.uLamp, P.lamp[0], P.lamp[1]);
    gl.uniform2f(u.uDropScale, P.dropScale[0], P.dropScale[1]);
    gl.uniform1f(u.uSweep, P.sweep);
    gl.uniform1f(u.uSweepAmt, P.sweepAmt);
    bindTex(0, texScene, u.uScene);
    bindTex(1, texBlur1, u.uBlur1);
    bindTex(2, texBlur2, u.uBlur2);
    bindTex(3, stA.tex, u.uState);
    bindTex(4, texDrop, u.uDrop);
    draw();
  }

  return {
    init, resize, setTextures, step, render,
    get ok() { return !!gl; },
    get maxSeg() { return MAXSEG; },
  };
})();
