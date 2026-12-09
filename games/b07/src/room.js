// 部屋（リビング）：床・壁・窓・カーテン・ソファ・外の景色・光
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './tex.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

const lerp = (a, b, k) => a + (b - a) * k;

export class Room {
  constructor(scene, renderer, L) {
    this.scene = scene;
    this.L = L;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.curtains = [];
    this.clouds = [];
    this.t = 0;
    this.day = 0;

    this.envs = null;

    this.buildFloorAndWalls();
    this.buildWindow();
    this.buildOutside();
    this.buildCurtains();
    this.buildSofa();
    this.buildLights();
    this.buildBeam();
    this.buildDust();
    this.setDaylight(0);
  }

  buildFloorAndWalls() {
    const L = this.L;
    const wood = T.woodFloor();
    const fw = 10;
    const fd = 7;
    wood.repeat.set(fw / 2.4, fd / 2.4);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(fw, fd),
      new THREE.MeshStandardMaterial({ map: wood, roughness: 0.42, metalness: 0, bumpMap: wood, bumpScale: 0.25 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, L.wallZ + fd / 2);
    floor.receiveShadow = true;
    this.group.add(floor);

    const wp = T.wallpaper();
    wp.repeat.set(1 / 0.6, 1 / 0.6);
    const wallMat = new THREE.MeshStandardMaterial({ map: wp, roughness: 0.92, bumpMap: wp, bumpScale: 0.4 });
    this.wallMat = wallMat;
    const H = L.wallH;
    const shape = new THREE.Shape();
    shape.moveTo(-6, 0);
    shape.lineTo(6, 0);
    shape.lineTo(6, H);
    shape.lineTo(-6, H);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(L.wx0, L.wy0);
    hole.lineTo(L.wx0, L.wy1);
    hole.lineTo(L.wx1, L.wy1);
    hole.lineTo(L.wx1, L.wy0);
    hole.closePath();
    shape.holes.push(hole);
    const wg = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
    const wall = new THREE.Mesh(wg, wallMat);
    wall.position.z = L.wallZ - 0.16;
    wall.castShadow = true;
    wall.receiveShadow = true;
    this.group.add(wall);
    // 窓の下の敷居（窓台）
    const sill = new THREE.Mesh(
      new THREE.BoxGeometry(L.wx1 - L.wx0 + 0.02, 0.03, 0.17),
      new THREE.MeshStandardMaterial({ color: 0xc9b392, roughness: 0.5 })
    );
    sill.position.set((L.wx0 + L.wx1) / 2, 0.015, L.wallZ - 0.08);
    sill.receiveShadow = true;
    this.group.add(sill);

    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(fd, H), wallMat);
      side.rotation.y = sx * -Math.PI / 2;
      side.position.set(sx * 4.6, H / 2, L.wallZ + fd / 2);
      side.receiveShadow = true;
      this.group.add(side);
    }
    // 天井と手前の壁（カメラからは裏側なので見えない。映り込み用）
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9.2, fd), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.9 }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, H, L.wallZ + fd / 2);
    ceil.castShadow = true;
    this.group.add(ceil);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(9.2, H), wallMat);
    front.rotation.y = Math.PI;
    front.position.set(0, H / 2, L.wallZ + fd);
    this.group.add(front);
    // 幅木
    const bbMat = new THREE.MeshStandardMaterial({ color: 0xf3efe7, roughness: 0.6 });
    const addBB = (x0, x1) => {
      if (x1 - x0 < 0.01) return;
      const bb = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.07, 0.012), bbMat);
      bb.position.set((x0 + x1) / 2, 0.035, L.wallZ + 0.006);
      bb.receiveShadow = true;
      bb.castShadow = true;
      this.group.add(bb);
    };
    addBB(-4.6, L.wx0);
    addBB(L.wx1, 4.6);
  }

  buildWindow() {
    const L = this.L;
    const alu = new THREE.MeshStandardMaterial({ color: 0xc4c6c4, metalness: 0.55, roughness: 0.38 });
    const glass = new THREE.MeshStandardMaterial({
      color: 0xffffff, transparent: true, opacity: 0.07, roughness: 0.04, metalness: 0.0, depthWrite: false,
    });
    this.glassMat = glass;
    const add = (w, h, d, x, y, z, mat = alu, shadow = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadow;
      m.receiveShadow = true;
      this.group.add(m);
      return m;
    };
    const zc = L.wallZ - 0.08;
    const ww = L.wx1 - L.wx0;
    const cx = (L.wx0 + L.wx1) / 2;
    const fh = L.wy1 - L.wy0;
    // 外枠
    add(ww, 0.045, 0.12, cx, L.wy1 - 0.022, zc);
    add(ww, 0.03, 0.12, cx, L.wy0 + 0.015, zc);
    add(0.045, fh, 0.12, L.wx0 + 0.022, L.wy0 + fh / 2, zc);
    add(0.045, fh, 0.12, L.wx1 - 0.022, L.wy0 + fh / 2, zc);
    // 引き違いの障子（2枚）。右の1枚は少し開いていて風が入る。
    const pw = ww / 2 + 0.02;
    const ph = fh - 0.07;
    const pane = (x0, z) => {
      const y0 = L.wy0 + 0.03;
      const t = 0.038;
      add(pw, t, 0.035, x0 + pw / 2, y0 + t / 2, z);
      add(pw, t, 0.035, x0 + pw / 2, y0 + ph - t / 2, z);
      add(t, ph, 0.035, x0 + t / 2, y0 + ph / 2, z);
      add(t, ph, 0.035, x0 + pw - t / 2, y0 + ph / 2, z);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(pw - t * 2, ph - t * 2), glass);
      gl.position.set(x0 + pw / 2, y0 + ph / 2, z);
      gl.renderOrder = 2;
      this.group.add(gl);
    };
    pane(L.wx0 + 0.02, zc - 0.025);
    this.openGap = 0.42;
    pane(L.wx0 + ww / 2 - 0.02 - this.openGap, zc + 0.025);
  }

  buildOutside() {
    const L = this.L;
    // ベランダの床と手すり
    const conc = T.foamBump();
    conc.repeat.set(6, 3);
    const bal = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 1.4),
      new THREE.MeshStandardMaterial({ color: 0xb2afa6, roughness: 0.95, bumpMap: conc, bumpScale: 0.6 })
    );
    bal.rotation.x = -Math.PI / 2;
    bal.position.set(0, -0.1, L.wallZ - 0.16 - 0.7);
    bal.receiveShadow = true;
    this.group.add(bal);
    const alu = new THREE.MeshStandardMaterial({ color: 0xb9bcbc, metalness: 0.5, roughness: 0.4 });
    const rz = L.wallZ - 1.45;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(9, 0.05, 0.07), alu);
    rail.position.set(0, 1.0, rz);
    this.group.add(rail);
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(9, 0.04, 0.05), alu);
    rail2.position.set(0, 0.0, rz);
    this.group.add(rail2);
    const n = 80;
    const bal2 = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 1.0, 0.02), alu, n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      m4.makeTranslation(-4.4 + i * 0.11, 0.5, rz);
      bal2.setMatrixAt(i, m4);
    }
    this.group.add(bal2);

    // 遠景（晴れと曇り）
    const sunny = T.outsideView();
    this.viewHorizon = sunny.horizon;
    const over = T.overcastView(sunny.canvas, sunny.horizon);
    this.bdSunnyMat = new THREE.MeshBasicMaterial({ map: sunny.texture, fog: false });
    this.bdOverMat = new THREE.MeshBasicMaterial({ map: over, transparent: true, depthWrite: false, fog: false });
    const g = new THREE.PlaneGeometry(1, 1);
    this.bdSunny = new THREE.Mesh(g, this.bdSunnyMat);
    this.bdOver = new THREE.Mesh(g, this.bdOverMat);
    this.bdOver.renderOrder = 1;
    this.group.add(this.bdSunny, this.bdOver);

    // 雲
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: T.cloud(100 + i), transparent: true, depthWrite: false, fog: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), mat);
      m.renderOrder = 1;
      m.userData = { phase: i / 4, speed: 0.006 + i * 0.002, yk: 0.15 + (i % 2) * 0.22, s: 0.7 + (i % 3) * 0.25 };
      this.clouds.push(m);
      this.group.add(m);
    }

    // 窓の外の木
    this.trees = [];
    const tex = T.treeFoliage(123);
    {
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, fog: false });
      const geo = new THREE.PlaneGeometry(2.6, 5.2);
      geo.translate(0, 2.6, 0);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(L.wx1 + 1.9, -3.6, L.wallZ - 4.2);
      m.userData.ph = 0;
      this.trees.push(m);
      this.group.add(m);
    }
  }

  // カメラが決まった後、窓から見える範囲に遠景を合わせる
  fitOutside(camera) {
    const L = this.L;
    const zb = L.wallZ - 7;
    const C = camera.position;
    const hitY = (wy) => {
      const wz = L.wallZ - 0.1;
      const t = (zb - C.z) / (wz - C.z);
      return C.y + (wy - C.y) * t;
    };
    const hitX = (wx) => {
      const wz = L.wallZ - 0.1;
      const t = (zb - C.z) / (wz - C.z);
      return C.x + (wx - C.x) * t;
    };
    // 画面のいちばん上から見える窓の高さ
    const ray = new THREE.Vector3(0, 1, 0.5).unproject(camera).sub(C).normalize();
    const tw = (L.wallZ - 0.1 - C.z) / ray.z;
    const yVis = Math.min(L.wy1, C.y + ray.y * tw);
    const yTop = hitY(Math.max(yVis, 1.2));
    const yRail = hitY(1.0);
    // 見えているいちばん上 ≒ 空、手すりの高さ ≒ 街並みの下の方
    const vTop = 0.3;
    const vBot = 0.74;
    const k = (yTop - yRail) / (vBot - vTop);
    const top = yTop + vTop * k;
    const H = k;
    const x0 = hitX(L.wx0 - 0.3);
    const x1 = hitX(L.wx1 + 0.3);
    const W = Math.max(x1 - x0, H * 2) * 1.3;
    for (const m of [this.bdSunny, this.bdOver]) {
      m.scale.set(W, H, 1);
      m.position.set((x0 + x1) / 2, top - H / 2, zb + (m === this.bdOver ? 0.01 : 0));
    }
    const rep = W / (H * 4);
    for (const mat of [this.bdSunnyMat, this.bdOverMat]) {
      mat.map.repeat.set(rep, 1);
      mat.map.offset.set(0.13, 0);
    }
    this.skyBand = { x0, x1, yTop: top - H * 0.05, yHz: top - H * this.viewHorizon, z: zb + 0.4, H };
    for (const c of this.clouds) {
      const s = H * 0.42 * c.userData.s;
      c.scale.set(s * 2, s * 2, 1);
    }
  }

  buildCurtains() {
    const L = this.L;
    const top = L.wy1 + 0.13;
    const hgt = top - 0.02;
    const laceMat = new THREE.MeshStandardMaterial({
      map: T.lace(), transparent: true, side: THREE.DoubleSide, roughness: 0.9, depthWrite: false,
      emissive: 0xffffff, emissiveIntensity: 0.1,
    });
    laceMat.map.repeat.set(4, 4);
    this.laceMat = laceMat;
    const fab = T.fabric('#d7c7a8');
    fab.repeat.set(3, 3);
    const drapeMat = new THREE.MeshStandardMaterial({ map: fab, roughness: 0.96, side: THREE.DoubleSide });
    const mk = (x0, x1, z, mat, pleat, amp, wind, shadow) => {
      const w = x1 - x0;
      const geo = new THREE.PlaneGeometry(w, hgt, Math.max(12, Math.round(w * 60)), 24);
      const m = new THREE.Mesh(geo, mat);
      m.position.set((x0 + x1) / 2, 0.02 + hgt / 2, z);
      m.castShadow = shadow;
      m.receiveShadow = !mat.transparent;
      const base = geo.attributes.position.array.slice();
      this.curtains.push({ m, base, w, h: hgt, pleat, amp, wind });
      this.group.add(m);
      if (mat.transparent) m.renderOrder = 3;
    };
    mk(L.wx0 - 0.08, L.wx0 + 0.95, L.wallZ + 0.07, laceMat, 0.075, 0.02, 1.0, false);
    mk(L.wx0 - 0.5, L.wx0 + 0.04, L.wallZ + 0.14, drapeMat, 0.09, 0.035, 0.35, true);
    mk(L.wx1 - 0.04, L.wx1 + 0.5, L.wallZ + 0.14, drapeMat, 0.09, 0.035, 0.5, true);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(L.wx1 - L.wx0 + 1.2, 0.035, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.5 })
    );
    rail.position.set((L.wx0 + L.wx1) / 2, top + 0.02, L.wallZ + 0.11);
    rail.castShadow = true;
    this.group.add(rail);
  }

  buildSofa() {
    const L = this.L;
    const right = L.wx0 - 0.6;
    const W = 1.9;
    const cx = right - W / 2;
    const z0 = L.wallZ + 0.06;
    const D = 0.84;
    const col = new THREE.Color(0x8c9ea3);
    const fab = T.fabric('#9fb0b3');
    fab.repeat.set(4, 4);
    const mat = new THREE.MeshStandardMaterial({ map: fab, color: col, roughness: 1.0 });
    const g = new THREE.Group();
    const box = (w, h, d, x, y, z, m = mat, r = 0.05) => {
      const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m);
      b.position.set(x, y, z);
      b.castShadow = true;
      b.receiveShadow = true;
      g.add(b);
      return b;
    };
    box(W, 0.26, D, 0, 0.08 + 0.13, D / 2);
    box(W - 0.06, 0.48, 0.22, 0, 0.34 + 0.24, 0.12, mat, 0.08);
    box(0.2, 0.36, D, -W / 2 + 0.1, 0.08 + 0.36 / 2 + 0.1, D / 2, mat, 0.08);
    box(0.2, 0.36, D, W / 2 - 0.1, 0.08 + 0.36 / 2 + 0.1, D / 2, mat, 0.08);
    box((W - 0.42) / 2, 0.13, D - 0.24, -(W - 0.42) / 4, 0.34 + 0.06, 0.24 + (D - 0.24) / 2, mat, 0.06);
    box((W - 0.42) / 2, 0.13, D - 0.24, (W - 0.42) / 4, 0.34 + 0.06, 0.24 + (D - 0.24) / 2, mat, 0.06);
    const cush = new THREE.MeshStandardMaterial({ map: T.fabric('#e7a9a2'), roughness: 1 });
    const c1 = box(0.42, 0.4, 0.14, W / 2 - 0.42, 0.66, 0.32, cush, 0.07);
    c1.rotation.set(-0.25, -0.2, 0.12);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.5 });
    for (const [lx, lz] of [[-W / 2 + 0.08, 0.08], [W / 2 - 0.08, 0.08], [-W / 2 + 0.08, D - 0.08], [W / 2 - 0.08, D - 0.08]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.08, 10), legMat);
      leg.position.set(lx, 0.04, lz);
      g.add(leg);
    }
    g.position.set(cx, 0, z0);
    this.group.add(g);
    // 床に落ちる柔らかい影
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 1.15, D * 1.25),
      new THREE.MeshBasicMaterial({ map: T.softShadow(), transparent: true, opacity: 0.35, depthWrite: false, color: 0x000000 })
    );
    sh.material.alphaMap = sh.material.map;
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(cx, 0.002, z0 + D / 2);
    this.group.add(sh);
  }

  buildLights() {
    const L = this.L;
    this.hemi = new THREE.HemisphereLight(0xdfe6ee, 0x8a7560, 1.2);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 3.0);
    // 朝の低い日ざし。窓（奥の壁）の左上から、部屋の手前の右へ差し込む
    this.sunDir = new THREE.Vector3(-0.55, 0.92, -2.3).normalize();
    const tgt = new THREE.Vector3(0.3, 0, L.wallZ + 2.4);
    this.sun.position.copy(tgt).addScaledVector(this.sunDir, 9);
    this.sun.target.position.copy(tgt);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -4.5;
    sc.right = 4.5;
    sc.top = 3.5;
    sc.bottom = -3.5;
    sc.near = 1;
    sc.far = 20;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    // 窓そのものが大きなやわらかい光（曇りの日でも窓側が明るい）
    RectAreaLightUniformsLib.init();
    const wcx = (L.wx0 + L.wx1) / 2;
    const wcy = (L.wy0 + L.wy1) / 2;
    this.winLight = new THREE.RectAreaLight(0xe8eef5, 3, L.wx1 - L.wx0, L.wy1 - L.wy0);
    this.winLight.position.set(wcx, wcy, L.wallZ - 0.02);
    this.winLight.lookAt(wcx, wcy, L.wallZ + 5);
    this.scene.add(this.winLight);
    // 部屋の照り返し（手前からの弱い光）
    this.fill = new THREE.DirectionalLight(0xffffff, 0.5);
    this.fill.position.set(-1.5, 3, 5);
    this.scene.add(this.fill);
  }

  // 窓から差し込む光の筋（ふちのやわらかい薄い光の板を何枚か重ねる）
  buildBeam() {
    const L = this.L;
    const Ld = this.sunDir.clone().negate();
    const wz = L.wallZ - 0.08;
    const corners = [
      new THREE.Vector3(L.wx0 + 0.05, L.wy0 + 0.05, wz),
      new THREE.Vector3(L.wx1 - 0.05, L.wy0 + 0.05, wz),
      new THREE.Vector3(L.wx1 - 0.05, L.wy1 - 0.05, wz),
      new THREE.Vector3(L.wx0 + 0.05, L.wy1 - 0.05, wz),
    ];
    this.beamCorners = corners;
    this.beamFloor = corners.map((p) => p.clone().addScaledVector(Ld, p.y / -Ld.y));
    const pos = [];
    const uv = [];
    const nn = [];
    const sheets = 7;
    for (let k = 0; k < sheets; k++) {
      const y = L.wy0 + 0.25 + ((L.wy1 - L.wy0 - 0.35) * (k + 0.5)) / sheets;
      const a = new THREE.Vector3(L.wx0 + 0.05, y, wz);
      const b = new THREE.Vector3(L.wx1 - 0.05, y, wz);
      const len = y / -Ld.y;
      const c = b.clone().addScaledVector(Ld, len);
      const d = a.clone().addScaledVector(Ld, len);
      pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray());
      uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
      for (let q = 0; q < 6; q++) nn.push(n.x, n.y, n.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('fn', new THREE.Float32BufferAttribute(nn, 3));
    this.beamMat = new THREE.ShaderMaterial({
      uniforms: { uOp: { value: 0 }, uCol: { value: new THREE.Color(1.0, 0.92, 0.76) }, uTime: { value: 0 } },
      vertexShader: `attribute vec3 fn; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
        void main(){ vUv=uv; vN=fn; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uOp; uniform vec3 uCol; uniform float uTime; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
        void main(){
          float ndv = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
          float side = pow(sin(3.14159 * vUv.x), 1.2);
          float along = pow(1.0 - vUv.y, 2.2);
          float shimmer = 0.8 + 0.2 * sin(vW.x * 2.5 + vW.y * 1.7 + uTime * 0.35);
          float a = uOp * side * along * smoothstep(0.05, 0.5, ndv) * shimmer;
          gl_FragColor = vec4(uCol * a, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(geo, this.beamMat);
    beam.renderOrder = 5;
    beam.frustumCulled = false;
    this.group.add(beam);
  }

  buildDust() {
    const n = 220;
    const pos = new Float32Array(n * 3);
    this.dustSeed = [];
    const R = T.makeRng(9);
    for (let i = 0; i < n; i++) {
      this.dustSeed.push({ u: R(), v: R(), s: R(), ph: R() * 6.28, sp: 0.02 + R() * 0.05 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustMat = new THREE.PointsMaterial({
      map: T.dotSprite(), size: 0.012, sizeAttenuation: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xfff3d6, opacity: 0.0,
    });
    this.dust = new THREE.Points(geo, this.dustMat);
    this.dust.renderOrder = 6;
    this.group.add(this.dust);
  }

  // 0 = うす曇り、1 = 晴れて日が差す
  setDaylight(k) {
    this.day = k;
    const e = k;
    this.sun.intensity = lerp(0.0, 2.7, e * e);
    this.winLight.intensity = lerp(2.4, 1.6, e);
    this.winLight.color.setRGB(lerp(0.9, 1.0, e), lerp(0.94, 0.96, e), lerp(1.0, 0.9, e));
    this.sun.color.setRGB(lerp(0.92, 1.0, e), lerp(0.95, 0.93, e), lerp(1.0, 0.8, e));
    this.hemi.intensity = lerp(0.95, 0.6, e);
    this.hemi.color.setRGB(lerp(0.78, 1.0, e), lerp(0.84, 0.96, e), lerp(0.93, 0.88, e));
    this.hemi.groundColor.setRGB(lerp(0.42, 0.62, e), lerp(0.4, 0.5, e), lerp(0.38, 0.36, e));
    this.fill.intensity = lerp(0.3, 0.25, e);
    this.fill.color.setRGB(lerp(0.9, 1.0, e), lerp(0.93, 0.95, e), lerp(1.0, 0.88, e));
    if (this.envs) this.scene.environment = e < 0.5 ? this.envs[0] : this.envs[1];
    this.scene.environmentIntensity = lerp(0.8, 0.55, e);
    this.bdOverMat.opacity = 1 - e;
    this.bdSunnyMat.color.setScalar(lerp(1.0, 1.55, e));
    this.bdOverMat.color.setScalar(1.05);
    for (const c of this.clouds) {
      c.material.color.setScalar(lerp(0.8, 1.6, e));
      c.material.opacity = lerp(0.25, 1, e);
    }
    for (const tr of this.trees) tr.material.color.setScalar(lerp(0.62, 1.15, e));
    this.laceMat.emissiveIntensity = lerp(0.12, 0.5, e);
    this.beamMat.uniforms.uOp.value = 0.035 * e * e;
    this.dustMat.opacity = lerp(0.08, 0.85, e);
  }

  update(t, dt) {
    this.t = t;
    // カーテンのゆらぎ（窓のすきまから入る風）
    const gust = 0.55 + 0.45 * Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1.3);
    for (const c of this.curtains) {
      const p = c.m.geometry.attributes.position;
      const a = p.array;
      const b = c.base;
      for (let i = 0; i < a.length; i += 3) {
        const x = b[i] + c.w / 2;
        const yn = (b[i + 1] + c.h / 2) / c.h; // 0=下, 1=上
        const fall = Math.pow(1 - yn, 1.6);
        const pleat = Math.sin((x / c.pleat) * Math.PI * 2) * c.amp * (0.6 + 0.4 * yn);
        const wv = Math.sin(t * 1.3 + x * 3.1 - yn * 2.0) * 0.5 + Math.sin(t * 0.7 + x * 1.7) * 0.5;
        a[i] = b[i] + Math.sin(t * 0.9 + yn * 2.0) * 0.012 * fall * c.wind * gust;
        a[i + 2] = b[i + 2] + pleat + (0.05 + 0.05 * wv) * fall * c.wind * gust;
      }
      p.needsUpdate = true;
      c.m.geometry.computeVertexNormals();
    }
    // 雲がゆっくり流れる
    if (this.skyBand) {
      const sb = this.skyBand;
      const span = sb.x1 - sb.x0 + sb.H * 2;
      for (const c of this.clouds) {
        const u = (c.userData.phase + t * c.userData.speed * 0.3) % 1;
        c.position.set(sb.x0 - sb.H + u * span, sb.yHz + (sb.yTop - sb.yHz) * (0.35 + c.userData.yk), sb.z);
      }
    }
    for (const tr of this.trees) {
      tr.rotation.z = Math.sin(t * 0.6 + tr.userData.ph) * 0.012 + Math.sin(t * 1.7 + tr.userData.ph) * 0.004 * gust;
    }
    // 光の筋のほこり
    this.beamMat.uniforms.uTime.value = t;
    const dp = this.dust.geometry.attributes.position.array;
    const C = this.beamCorners;
    const F = this.beamFloor;
    for (let i = 0; i < this.dustSeed.length; i++) {
      const d = this.dustSeed[i];
      const u = d.u;
      const v = (d.v + t * d.sp * 0.05) % 1;
      const s = 0.1 + 0.85 * d.s;
      // 窓の点
      const wx = C[0].x + (C[1].x - C[0].x) * u;
      const wy = C[0].y + (C[3].y - C[0].y) * v;
      const fx = F[0].x + (F[1].x - F[0].x) * u + (F[3].x - F[0].x) * v;
      const fz = F[0].z + (F[1].z - F[0].z) * u + (F[3].z - F[0].z) * v;
      dp[i * 3] = wx + (fx - wx) * s + Math.sin(t * 0.3 + d.ph) * 0.05;
      dp[i * 3 + 1] = wy * (1 - s) + Math.sin(t * 0.21 + d.ph * 2) * 0.04 + 0.02;
      dp[i * 3 + 2] = C[0].z + (fz - C[0].z) * s + Math.cos(t * 0.25 + d.ph) * 0.05;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;
  }
}
