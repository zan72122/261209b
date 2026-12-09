// 洗濯物の描画（WebGL）。使えない環境では 2D で簡易描画する
'use strict';

const Render = (() => {
  let gl = null, prog = null, loc = {}, canvas = null, ctx2d = null;
  const texMap = new Map();
  const bufs = new Map();

  const VS = `
attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUV;
uniform vec4 uCam; uniform vec3 uView; uniform float uShadowV; uniform vec3 uLd; uniform float uFloor;
varying vec3 vN; varying vec2 vUV; varying vec3 vP;
void main(){
  vec3 p = aPos;
  if (uShadowV > 0.5) {
    float t = (uFloor - p.y) / uLd.y;
    p = p + uLd * t; p.y = uFloor;
  }
  float s = uCam.z / (uCam.z - p.z);
  float X = uCam.x + (p.x - uCam.x) * s;
  float Y = uCam.y + (p.y - uCam.y) * s + uCam.w;
  vec2 px = vec2(X, Y) * uView.x;
  float d = uShadowV > 0.5 ? 0.98 : clamp(-p.z / 1600.0, -0.95, 0.95);
  gl_Position = vec4(px.x / uView.y * 2.0 - 1.0, 1.0 - px.y / uView.z * 2.0, d, 1.0);
  vN = aNrm; vUV = aUV; vP = aPos;
  if (uShadowV > 0.5) vP = p;
}`;

  const FS = `
precision mediump float;
uniform sampler2D uTex; uniform float uShadow; uniform float uSun; uniform float uDry;
uniform float uThin; uniform float uBlend; uniform vec3 uLs; uniform vec2 uFloorZ; uniform float uShadowA;
varying vec3 vN; varying vec2 vUV; varying vec3 vP;
void main(){
  vec4 tx = texture2D(uTex, vUV);
  if (tx.a < 0.03) discard;
  if (uShadow > 0.5) {
    if (vP.z < uFloorZ.x || vP.z > uFloorZ.y) discard;
    float a = uShadowA * smoothstep(0.2, 0.6, tx.a);
    gl_FragColor = vec4(0.10, 0.12, 0.22, 1.0) * a;
    return;
  }
  vec3 col = tx.rgb / max(tx.a, 0.001);
  vec3 n = normalize(vN);
  vec3 nf = gl_FrontFacing ? -n : n;          // 見えている面の法線（手前向き）
  // ぬれていると色が濃く、乾くと明るい
  float wet = 1.0 - uDry;
  col = mix(col, col * col, wet * 0.15) * mix(0.92, 1.0, uDry);
  // 空からの柔らかい光
  float up = clamp(0.5 - 0.5 * nf.y, 0.0, 1.0);
  vec3 skyA = mix(vec3(1.02, 1.04, 1.08), vec3(1.0, 1.04, 1.12), uSun);
  vec3 grdA = mix(vec3(0.66, 0.66, 0.68), vec3(0.74, 0.68, 0.62), uSun);
  vec3 amb = mix(grdA, skyA, up) * 1.08;
  float facing = 0.72 + 0.28 * clamp(nf.z, 0.0, 1.0);
  vec3 L = normalize(uLs);
  float diff = max(dot(nf, L), 0.0);
  float trans = max(dot(-nf, L), 0.0);
  vec3 sunC = vec3(1.20, 1.10, 0.94);
  vec3 lit = amb * facing * mix(1.0, 0.86, uSun)
           + sunC * uSun * (diff * 0.7 + trans * 0.6 * uThin);
  if (!gl_FrontFacing) lit *= 0.88;
  vec3 c = col * lit;
  // ふちが光る（逆光のふち）
  float rim = pow(1.0 - abs(nf.z), 3.0) * uSun * 0.25;
  c += sunC * rim * uThin;
  if (uBlend > 0.5) c = col * (0.92 + 0.25 * uSun);
  float a = tx.a;
  if (uBlend > 0.5) { gl_FragColor = vec4(c * a, a); }
  else { gl_FragColor = vec4(c, a); }
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  }

  function init(cv) {
    canvas = cv;
    try {
      if (/nogl/.test(location.search)) throw 0;
      gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: false });
    } catch (e) { gl = null; }
    if (gl) {
      const vs = compile(gl.VERTEX_SHADER, VS), fs = compile(gl.FRAGMENT_SHADER, FS);
      if (vs && fs) {
        prog = gl.createProgram();
        gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); gl = null; }
      } else gl = null;
    }
    if (!gl) {
      // WebGL が使えないときは新しいキャンバスに 2D で描く
      const nc = document.createElement('canvas');
      nc.id = cv.id; nc.style.cssText = cv.style.cssText;
      cv.parentNode.replaceChild(nc, cv);
      canvas = nc; ctx2d = nc.getContext('2d');
      return false;
    }
    for (const n of ['aPos', 'aNrm', 'aUV']) loc[n] = gl.getAttribLocation(prog, n);
    for (const n of ['uCam', 'uView', 'uShadow', 'uShadowV', 'uLd', 'uFloor', 'uTex', 'uSun', 'uDry', 'uThin', 'uBlend', 'uLs', 'uFloorZ', 'uShadowA'])
      loc[n] = gl.getUniformLocation(prog, n);
    return true;
  }

  function texture(cv) {
    if (texMap.has(cv)) return texMap.get(cv);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    texMap.set(cv, t);
    return t;
  }

  function buffersFor(c) {
    let b = bufs.get(c);
    if (b) return b;
    b = { pos: gl.createBuffer(), nrm: gl.createBuffer(), uv: gl.createBuffer(), idx: gl.createBuffer() };
    gl.bindBuffer(gl.ARRAY_BUFFER, b.uv); gl.bufferData(gl.ARRAY_BUFFER, c.uv, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, c.idx, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.bufferData(gl.ARRAY_BUFFER, c.p.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.nrm); gl.bufferData(gl.ARRAY_BUFFER, c.nrm.byteLength, gl.DYNAMIC_DRAW);
    bufs.set(c, b);
    return b;
  }

  function reset() { bufs.clear(); }

  function resize(w, h, dpr) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }

  // 太陽の向き（光が進む向き：下・部屋の中・右）
  const Ld = (() => { const v = [0.30, 1, 0.30]; const l = Math.hypot(...v); return v.map(x => x / l); })();

  function draw(cloths) {
    if (!gl) return draw2d(cloths);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform4f(loc.uCam, CAM.cx, CAM.cy, CAM.F, CAM.offY);
    gl.uniform3f(loc.uView, CAM.scale, CAM.w, CAM.h);
    gl.uniform3f(loc.uLd, Ld[0], Ld[1], Ld[2]);
    gl.uniform3f(loc.uLs, -Ld[0], -Ld[1], -Ld[2]);
    gl.uniform1f(loc.uFloor, WORLD.floorY);
    gl.uniform2f(loc.uFloorZ, WORLD.railZ + 6, WORLD.litZ);
    gl.uniform1f(loc.uSun, G.sun);
    gl.uniform1f(loc.uDry, G.dry);
    gl.uniform1i(loc.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    gl.disable(gl.CULL_FACE);

    const bind = (c) => {
      const b = buffersFor(c);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, c.p);
      gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.nrm); gl.bufferSubData(gl.ARRAY_BUFFER, 0, c.nrm);
      gl.enableVertexAttribArray(loc.aNrm); gl.vertexAttribPointer(loc.aNrm, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.uv);
      gl.enableVertexAttribArray(loc.aUV); gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.idx);
      gl.bindTexture(gl.TEXTURE_2D, texture(c.tex));
    };

    // 1) 床に落ちる影（晴れてから）
    if (G.sun > 0.02) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
      gl.uniform1f(loc.uShadow, 1); gl.uniform1f(loc.uShadowV, 1);
      gl.uniform1f(loc.uShadowA, 0.30 * G.sun);
      for (const c of cloths) {
        if (!c.shadow) continue;
        bind(c);
        gl.drawElements(gl.TRIANGLES, c.idx.length, gl.UNSIGNED_SHORT, 0);
      }
    }
    // 2) 布（不透明：アルファ to カバレッジでふちを滑らかに）
    gl.uniform1f(loc.uShadow, 0); gl.uniform1f(loc.uShadowV, 0);
    gl.disable(gl.BLEND);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.uniform1f(loc.uBlend, 0);
    for (const c of cloths) {
      if (c.blend) continue;
      gl.uniform1f(loc.uThin, c.o.thin === undefined ? 0.8 : c.o.thin);
      bind(c);
      gl.drawElements(gl.TRIANGLES, c.idx.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    // 3) レースのカーテン（半透明）
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.uniform1f(loc.uBlend, 1);
    for (const c of cloths) {
      if (!c.blend) continue;
      gl.uniform1f(loc.uThin, 1.0);
      bind(c);
      gl.drawElements(gl.TRIANGLES, c.idx.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  // ---------- 2D の代わりの描画 ----------
  const colCache = new Map();
  function vertexColors(c) {
    if (colCache.has(c)) return colCache.get(c);
    const t = c.tex, g = t.getContext('2d');
    const d = g.getImageData(0, 0, t.width, t.height).data;
    const out = new Float32Array(c.N * 4);
    for (let k = 0; k < c.N; k++) {
      const x = Math.min(t.width - 1, Math.round(c.uv[k * 2] * (t.width - 1)));
      const y = Math.min(t.height - 1, Math.round(c.uv[k * 2 + 1] * (t.height - 1)));
      const i = (y * t.width + x) * 4;
      out[k * 4] = d[i]; out[k * 4 + 1] = d[i + 1]; out[k * 4 + 2] = d[i + 2]; out[k * 4 + 3] = d[i + 3] / 255;
    }
    colCache.set(c, out);
    return out;
  }
  function draw2d(cloths) {
    const g = ctx2d, s = CAM.scale * CAM.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(s, 0, 0, s, 0, 0);
    for (const c of cloths) {
      const col = vertexColors(c), p = c.p, n = c.nrm, idx = c.idx;
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t], b = idx[t + 1], e = idx[t + 2];
        const al = Math.min(col[a * 4 + 3], col[b * 4 + 3], col[e * 4 + 3]);
        if (al < 0.4) continue;
        const sh = 0.7 + 0.3 * Math.abs(n[a * 3 + 2]);
        const br = sh * (0.8 + 0.2 * G.dry) * (1 + 0.15 * G.sun);
        g.fillStyle = `rgba(${col[a * 4] * br | 0},${col[a * 4 + 1] * br | 0},${col[a * 4 + 2] * br | 0},${c.blend ? 0.5 : 1})`;
        g.beginPath();
        for (const v of [a, b, e]) {
          const z = p[v * 3 + 2];
          g.lineTo(CAM.px(p[v * 3], z), CAM.py(p[v * 3 + 1], z));
        }
        g.closePath(); g.fill();
        if (!c.blend) { g.strokeStyle = g.fillStyle; g.lineWidth = 0.8; g.stroke(); }
      }
    }
  }

  return { init, draw, resize, reset, isGL: () => !!gl };
})();
