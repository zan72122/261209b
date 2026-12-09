// プランターのチューリップ（あか・しろ・きいろ）。つぼみから、日が差すと大きくひらく。
import * as THREE from 'three';
import * as T from './tex.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (k) => k * k * (3 - 2 * k);

const NU = 14;
const NV = 9;

// 花びら1枚の形を openness に合わせて作る。
// つぼみ：卵形のふくらみ（花びらは軸のまわりの円に沿って重なる）
// ひらく：根元から外へ広がり、先が少し反る
function petalPositions(arr, o, len, wid, inner) {
  const r0 = inner ? 0.0042 : 0.0064;
  const rb = inner ? 0.0108 : 0.0126;
  const a0 = inner ? 0.5 : 0.6;
  let yo = 0;
  let zo = 0;
  let idx = 0;
  const du = 1 / (NU - 1);
  for (let i = 0; i < NU; i++) {
    const u = i * du;
    if (i > 0) {
      const um = u - du / 2;
      const a = a0 + 0.55 * um * um * um;
      yo += Math.cos(a) * len * du;
      zo += Math.sin(a) * len * du;
    }
    const rB = lerp(r0, inner ? 0.0015 : 0.0026, u) + rb * Math.sin(Math.PI * Math.pow(u, 0.8));
    const yB = len * 0.93 * u;
    const r = lerp(rB, r0 + zo, o);
    const y = lerp(yB, yo, o);
    const s = 0.06 + 0.9 * u;
    const w = wid * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 1.25))), 0.42) * (0.6 + 0.4 * Math.min(1, u * 1.5));
    const rho = Math.max(r, w / 2.5) * lerp(1.0, 1.45, o);
    for (let j = 0; j < NV; j++) {
      const v = (j / (NV - 1)) * 2 - 1;
      const phi = (v * w) / rho;
      arr[idx++] = rho * Math.sin(phi);
      arr[idx++] = y;
      arr[idx++] = r - rho * (1 - Math.cos(phi));
    }
  }
}

function petalGeometry() {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(NU * NV * 3);
  const uv = new Float32Array(NU * NV * 2);
  const idx = [];
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      uv[(i * NV + j) * 2] = j / (NV - 1);
      uv[(i * NV + j) * 2 + 1] = i / (NU - 1);
      if (i < NU - 1 && j < NV - 1) {
        const a = i * NV + j;
        const b = a + 1;
        const c = a + NV;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NU * NV * 3), 3));
  return geo;
}

class Tulip {
  constructor(parent, opt) {
    this.opt = opt;
    this.group = new THREE.Group();
    this.group.position.copy(opt.pos);
    parent.add(this.group);
    this.o = 0; // ひらき具合
    this.bloom = 0; // 色の変化
    this.vel = 0;
    this.target = 0;
    this.delay = opt.delay;
    this.sway = 0;
    this.swayV = 0;

    this.stemMat = new THREE.MeshStandardMaterial({ color: 0x5d8f3f, roughness: 0.55 });
    this.stem = new THREE.Mesh(new THREE.BufferGeometry(), this.stemMat);
    this.stem.castShadow = true;
    this.group.add(this.stem);

    // 葉（2枚）
    const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
    for (let k = 0; k < 2; k++) {
      const leaf = new THREE.Mesh(this.leafGeometry(opt.leafLen * (k ? 0.85 : 1), opt.leafW * (k ? 0.9 : 1), k), leafMat);
      leaf.rotation.y = opt.leafYaw + k * Math.PI * 0.95;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      this.group.add(leaf);
    }

    // 花
    this.head = new THREE.Group();
    this.group.add(this.head);
    this.petalMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, emissive: new THREE.Color(opt.color), emissiveIntensity: 0,
    });
    this.petals = [];
    for (let k = 0; k < 6; k++) {
      const inner = k % 2 === 1;
      const geo = petalGeometry();
      const m = new THREE.Mesh(geo, this.petalMat);
      m.castShadow = true;
      const holder = new THREE.Group();
      holder.rotation.y = (k / 6) * Math.PI * 2 + opt.twist;
      holder.add(m);
      this.head.add(holder);
      this.petals.push({ m, geo, inner, len: opt.petalLen * (inner ? 0.95 : 1), wid: opt.petalW * (inner ? 0.9 : 1) });
    }
    // めしべ・おしべ（ひらくと見える）
    const pist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.006, 0.028, 10),
      new THREE.MeshStandardMaterial({ color: 0xd9dc9a, roughness: 0.6 })
    );
    pist.position.y = 0.016;
    this.head.add(pist);
    const stig = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe8e2a0, roughness: 0.7 }));
    stig.scale.set(1, 0.55, 1);
    stig.position.y = 0.031;
    this.head.add(stig);
    const anMat = new THREE.MeshStandardMaterial({ color: opt.anther, roughness: 0.8 });
    for (let k = 0; k < 6; k++) {
      const an = new THREE.Mesh(new THREE.CapsuleGeometry(0.0022, 0.008, 3, 6), anMat);
      const a = (k / 6) * Math.PI * 2;
      an.position.set(Math.cos(a) * 0.009, 0.022, Math.sin(a) * 0.009);
      an.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      this.head.add(an);
    }
    this.cOpen = new THREE.Color(opt.color);
    this.cBase = new THREE.Color(opt.base);
    this.cBud = new THREE.Color(0x86a85a);
    this.cEdge = new THREE.Color(opt.edge || opt.color);
    this.buildStem(1);
    this.updatePetals();
  }

  leafGeometry(len, wid, k) {
    const nu = 16;
    const nv = 5;
    const pos = [];
    const col = [];
    const idx = [];
    const c1 = new THREE.Color(0x5b8a52);
    const c2 = new THREE.Color(0x8fb37c);
    for (let i = 0; i < nu; i++) {
      const u = i / (nu - 1);
      // 葉は根元から立ち上がり、外へ弓なりに反る
      const ang = 0.15 + u * u * (k ? 1.3 : 1.05);
      let y = 0;
      let z = 0;
      for (let s = 1; s <= i; s++) {
        const uu = s / (nu - 1);
        const aa = 0.15 + uu * uu * (k ? 1.3 : 1.05);
        y += Math.cos(aa) * len / (nu - 1);
        z += Math.sin(aa) * len / (nu - 1);
      }
      const w = wid * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)) * (1 - u * 0.25);
      for (let j = 0; j < nv; j++) {
        const v = (j / (nv - 1)) * 2 - 1;
        const fold = Math.abs(v) * w * 0.45;
        pos.push(v * w, y + fold * Math.sin(ang) * 0.2, z - fold * Math.cos(ang) * 0.9 + 0.01);
        const c = c1.clone().lerp(c2, Math.max(0, 1 - Math.abs(v) * 3) * 0.5 + u * 0.1);
        col.push(c.r, c.g, c.b);
        if (i < nu - 1 && j < nv - 1) {
          const a = i * nv + j;
          idx.push(a, a + nv, a + 1, a + 1, a + nv, a + nv + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  // 茎：つぼみのときは少しうなだれ、ひらくとまっすぐ
  buildStem(droop) {
    const h = this.opt.height * lerp(1.0, 0.92, droop);
    const bend = this.opt.bend * lerp(1.6, 1.0, droop);
    const dir = lerp(this.opt.openDir ?? this.opt.bendDir, this.opt.bendDir, droop);
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const off = bend * u * u;
      pts.push(new THREE.Vector3(Math.cos(dir) * off, h * u - off * 0.3 * u, Math.sin(dir) * off));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const old = this.stem.geometry;
    this.stem.geometry = new THREE.TubeGeometry(curve, 18, 0.0065, 8, false);
    old.dispose();
    const top = curve.getPoint(1);
    const tan = curve.getTangent(1).normalize();
    this.head.position.copy(top);
    this.head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    const tilt = droop * 0.35;
    this.head.rotateOnWorldAxis(new THREE.Vector3(-Math.sin(dir), 0, Math.cos(dir)), tilt);
  }

  updatePetals() {
    const o = this.o;
    const b = this.bloom;
    for (const p of this.petals) {
      const arr = p.geo.attributes.position.array;
      petalPositions(arr, Math.max(0, o - (p.inner ? 0.05 : 0)), p.len, p.wid, p.inner);
      p.geo.attributes.position.needsUpdate = true;
      p.geo.computeVertexNormals();
      const ca = p.geo.attributes.color.array;
      const c = new THREE.Color();
      for (let i = 0; i < NU; i++) {
        const u = i / (NU - 1);
        for (let j = 0; j < NV; j++) {
          const v = Math.abs((j / (NV - 1)) * 2 - 1);
          c.copy(this.cOpen);
          c.lerp(this.cEdge, smooth(clamp01((v - 0.6) / 0.4)) * 0.6 * smooth(u));
          c.lerp(this.cBase, Math.pow(1 - clamp01(u / 0.28), 1.5) * 0.9);
          // つぼみ：根元と外側が緑、先だけ色づく
          const budMix = (1 - b) * lerp(0.95, 0.35, Math.pow(u, 1.4)) * (p.inner ? 0.75 : 1);
          c.lerp(this.cBud, budMix);
          const k = (i * NV + j) * 3;
          ca[k] = c.r;
          ca[k + 1] = c.g;
          ca[k + 2] = c.b;
        }
      }
      p.geo.attributes.color.needsUpdate = true;
    }
    // ひらくにつれて花も大きくなる
    const s = lerp(0.85, 1.35, smooth(this.bloom));
    this.head.scale.setScalar(s);
  }

  update(t, dt, sun, wind) {
    if (this.target > 0 && this.delay > 0) {
      this.delay -= dt;
    } else {
      // ばねのようにひらく（少し行きすぎて戻る）
      const n = Math.ceil(dt / 0.004);
      const h = dt / n;
      const was = this.o;
      for (let i = 0; i < n; i++) {
        const a = 26 * (this.target - this.o) - 6.2 * this.vel;
        this.vel += a * h;
        this.o += this.vel * h;
      }
      if (this.target > 0) this.bloom = Math.min(1, this.bloom + dt * 0.85);
      if (Math.abs(this.o - was) > 1e-5 || (this.bloom > 0 && this.bloom < 1)) {
        this.buildStem(1 - clamp01(this.o));
        this.updatePetals();
      }
    }
    // 風で揺れる・うれしいゆれ
    const n2 = Math.ceil(dt / 0.004);
    const h2 = dt / n2;
    for (let i = 0; i < n2; i++) {
      this.swayV += (-40 * this.sway - 2.2 * this.swayV) * h2;
      this.sway += this.swayV * h2;
    }
    const ph = this.opt.phase;
    const sx = Math.sin(t * 1.15 + ph) * 0.025 * wind + Math.sin(t * 2.3 + ph * 2) * 0.008 + this.sway;
    const sz = Math.sin(t * 0.9 + ph * 1.7) * 0.02 * wind + this.sway * 0.4;
    this.group.rotation.set(sz, 0, sx);
    // 花びらは光を透かして明るく見える
    this.petalMat.emissiveIntensity = 0.1 * sun * this.bloom;
  }

  nudge(v) {
    this.swayV += v;
  }
}

export class Planter {
  constructor(scene, pos) {
    this.group = new THREE.Group();
    this.group.position.copy(pos);
    scene.add(this.group);
    // 素焼きの植木鉢（ろくろで作ったような回転体）と受け皿
    const tc = T.terracotta();
    tc.repeat.set(3, 1);
    const mat = new THREE.MeshStandardMaterial({ map: tc, roughness: 0.9, bumpMap: tc, bumpScale: 0.6, side: THREE.DoubleSide });
    const prof = [
      [0.0, 0.012], [0.112, 0.012], [0.118, 0.02], [0.143, 0.168], [0.15, 0.171], [0.164, 0.175],
      [0.168, 0.2], [0.165, 0.207], [0.155, 0.208], [0.149, 0.196], [0.146, 0.17],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const pot = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), mat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    this.group.add(pot);
    const sauProf = [[0, 0], [0.13, 0], [0.142, 0.004], [0.15, 0.022], [0.146, 0.024], [0.136, 0.008], [0.0, 0.008]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const saucer = new THREE.Mesh(new THREE.LatheGeometry(sauProf, 48), mat);
    saucer.castShadow = true;
    saucer.receiveShadow = true;
    this.group.add(saucer);
    // 土
    const st = T.soil();
    st.repeat.set(1.5, 1.5);
    const sg = new THREE.CircleGeometry(0.147, 40);
    const sp = sg.attributes.position;
    const R = T.makeRng(3);
    for (let i = 0; i < sp.count; i++) sp.setZ(i, (R() - 0.5) * 0.007);
    sg.computeVertexNormals();
    const soil = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: st, roughness: 1 }));
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.183;
    soil.receiveShadow = true;
    this.group.add(soil);
    // 床に落ちる柔らかい影
    const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
    sm.alphaMap = T.softShadow();
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.48), sm);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.002;
    this.group.add(sh);

    const H = 0.201;
    const soilY = H - 0.018;
    this.tulips = [
      new Tulip(this.group, {
        pos: new THREE.Vector3(-0.065, soilY, 0.045), color: 0xd8222c, base: 0xf0c23a, edge: 0xc01822, anther: 0x2a1f2a,
        height: 0.36, bend: 0.06, bendDir: 2.4, openDir: 2.0, petalLen: 0.078, petalW: 0.021, twist: 0.3, leafLen: 0.24, leafW: 0.045, leafYaw: 0.6, phase: 0, delay: 0.0,
      }),
      new Tulip(this.group, {
        pos: new THREE.Vector3(0.01, soilY, -0.06), color: 0xf6f1e6, base: 0xe9e08a, edge: 0xfbe0e4, anther: 0x3a3030,
        height: 0.42, bend: 0.05, bendDir: -1.6, openDir: 1.4, petalLen: 0.082, petalW: 0.022, twist: 0.9, leafLen: 0.27, leafW: 0.048, leafYaw: 2.0, phase: 1.7, delay: 0.22,
      }),
      new Tulip(this.group, {
        pos: new THREE.Vector3(0.07, soilY, 0.04), color: 0xf6c21c, base: 0xf2d24a, edge: 0xf9b40c, anther: 0x5a3a14,
        height: 0.33, bend: 0.07, bendDir: 0.7, openDir: 1.0, petalLen: 0.076, petalW: 0.021, twist: 0.1, leafLen: 0.23, leafW: 0.044, leafYaw: 4.0, phase: 3.1, delay: 0.42,
      }),
    ];
  }

  open() {
    for (const t of this.tulips) t.target = 1;
  }

  // うれしそうに揺れる
  nudge(s = 1) {
    this.tulips.forEach((t, i) => t.nudge((i % 2 ? -1 : 1) * 1.1 * s));
  }

  get openness() {
    return this.tulips[0].o;
  }

  topWorld(out) {
    const t = this.tulips[1];
    return t.head.getWorldPosition(out);
  }

  update(t, dt, sun, wind) {
    for (const tu of this.tulips) tu.update(t, dt, sun, wind);
  }
}
