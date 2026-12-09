// 大きな駒（木製・赤い塗り）。押すと一歩だけ「トン」と跳んで進む。
// 着地後は平らな底のふちで「カタカタ」と揺れて止まる（剛体のロッキング運動）。
import * as THREE from 'three';
import * as T from './tex.js';

const SC = 1.5;
const PROFILE = [
  [0, 0], [0.118, 0], [0.128, 0.003], [0.133, 0.01], [0.134, 0.018], [0.131, 0.026], [0.122, 0.033],
  [0.108, 0.04], [0.097, 0.052], [0.09, 0.068], [0.084, 0.09], [0.077, 0.13], [0.069, 0.17],
  [0.061, 0.21], [0.054, 0.25], [0.049, 0.275], [0.05, 0.283], [0.063, 0.29], [0.068, 0.298],
  [0.066, 0.306], [0.055, 0.312], [0.044, 0.318],
];
const HEAD_C = 0.383;
const HEAD_R = 0.072;

export const PAWN_H = (HEAD_C + HEAD_R) * SC;
const RIM = 0.13 * SC; // 底のふち（ころがる支点）
const COM = 0.15 * SC; // 重心の高さ
const ALPHA = Math.atan(RIM / COM);
const P2 = 46; // 揺れの強さ
const REST = 0.62; // 底が床に当たるたびに残る勢い

const easeOut = (k) => 1 - (1 - k) * (1 - k);

export class Pawn {
  constructor(scene) {
    const pts = PROFILE.map(([x, y]) => new THREE.Vector2(x * SC, y * SC));
    const phi0 = Math.asin(0.044 / HEAD_R);
    for (let i = 1; i <= 18; i++) {
      const phi = phi0 + ((Math.PI - phi0) * i) / 18;
      pts.push(new THREE.Vector2(Math.max(0, HEAD_R * Math.sin(phi)) * SC, (HEAD_C - HEAD_R * Math.cos(phi)) * SC));
    }
    pts[pts.length - 1].x = 0;
    const geo = new THREE.LatheGeometry(pts, 72);
    const grain = T.pawnGrain();
    grain.repeat.set(3, 1);
    this.mat = new THREE.MeshPhysicalMaterial({
      color: 0xd02533, map: grain, roughness: 0.34, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.07,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.root = new THREE.Group();
    this.root.add(this.mesh);
    scene.add(this.root);

    const sm = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
    sm.alphaMap = T.softShadow();
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.42 * SC, 0.42 * SC), sm);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 1;
    scene.add(this.shadow);

    this.g = new THREE.Vector3();
    this.theta = 0;
    this.omega = 0;
    this.dir = new THREE.Vector2(1, 0);
    this.leaning = false;
    this.leanTarget = 0;
    this.hop = null;
    this.y = 0;
    this.flying = false;
    this.onTick = null;
    this._q = new THREE.Quaternion();
    this._axis = new THREE.Vector3();
    this._piv = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this._pos = new THREE.Vector3();
  }

  place(p) {
    this.g.copy(p);
    this._pos.copy(p);
    this.apply();
  }

  get busy() {
    return !!this.hop;
  }

  setDir(dx, dz) {
    const l = Math.hypot(dx, dz) || 1;
    this.dir.set(dx / l, dz / l);
  }

  // 指で押さえている間、進む方向へ少し傾く
  lean(on, dx, dz) {
    if (this.hop) return;
    if (on) {
      this.setDir(dx, dz);
      if (this.theta < 0) this.theta = 0;
    }
    this.leaning = on;
    this.leanTarget = on ? 0.1 : 0;
  }

  // 一歩、トンと跳ぶ
  hopTo(to, onLand, opts = {}) {
    const dx = to.x - this.g.x;
    const dz = to.z - this.g.z;
    if (Math.abs(dx) + Math.abs(dz) > 1e-4) this.setDir(dx, dz);
    this.leaning = false;
    this.hop = {
      from: this.g.clone(), to: to.clone(), t: 0,
      pre: opts.pre ?? 0.09, T: opts.T ?? 0.42, H: opts.H ?? 0.15,
      th0: Math.max(0, this.theta), lean: opts.lean ?? 0.12, land: opts.land ?? 2.1, onLand,
    };
  }

  // ちょっとだけ揺らす（待っているときの「まだ？」）
  kick(w, dx, dz) {
    if (this.hop || this.leaning || Math.abs(this.theta) > 0.01) return;
    this.setDir(dx, dz);
    this.omega += w;
  }

  update(dt) {
    const h = this.hop;
    if (h) {
      h.t += dt;
      if (h.t < h.pre) {
        const k = h.t / h.pre;
        this.theta = h.th0 + (h.lean - h.th0) * easeOut(k);
        this.omega = 0;
        this.flying = false;
        this.y = 0;
        this._pos.copy(h.from);
      } else {
        const u = Math.min(1, (h.t - h.pre) / h.T);
        this._pos.lerpVectors(h.from, h.to, u);
        this.y = 4 * h.H * u * (1 - u);
        this.theta = h.lean + (-0.04 - h.lean) * u;
        this.flying = true;
        if (u >= 1) {
          this.hop = null;
          this.flying = false;
          this.g.copy(h.to);
          this._pos.copy(h.to);
          this.y = 0;
          this.theta = 0.0001;
          this.omega = h.land;
          if (h.onLand) h.onLand();
        }
      }
    } else if (this.leaning) {
      this.springLean(dt);
    } else {
      this.rock(dt);
    }
    this.apply();
  }

  springLean(dt) {
    const n = Math.ceil(dt / 0.002);
    const s = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -260 * (this.theta - this.leanTarget) - 26 * this.omega;
      this.omega += a * s;
      this.theta += this.omega * s;
    }
    if (this.theta < 0) this.theta = 0;
  }

  // 平らな底のロッキング（Housner モデル）。底が床を打つたびに勢いが減る。
  rock(dt) {
    if (this.theta === 0 && this.omega === 0) return;
    const n = Math.ceil(dt / 0.001);
    const s = dt / n;
    for (let i = 0; i < n; i++) {
      const sg = this.theta > 0 ? 1 : this.theta < 0 ? -1 : Math.sign(this.omega);
      if (sg === 0) break;
      const acc = -P2 * Math.sin(ALPHA * sg - this.theta);
      const w = this.omega + acc * s;
      const th = this.theta + w * s;
      if (this.theta !== 0 && Math.sign(th) !== Math.sign(this.theta)) {
        const imp = Math.abs(w);
        this.omega = w * REST;
        this.theta = th * REST;
        if (this.onTick && imp > 0.12) this.onTick(imp);
      } else {
        this.omega = w;
        this.theta = th;
      }
      if (this.theta > 0.5) {
        this.theta = 0.5;
        this.omega = Math.min(this.omega, 0);
      } else if (this.theta < -0.5) {
        this.theta = -0.5;
        this.omega = Math.max(this.omega, 0);
      }
      if (Math.abs(this.theta) < 0.0012 && Math.abs(this.omega) < 0.05) {
        this.theta = 0;
        this.omega = 0;
        break;
      }
    }
  }

  apply() {
    const d = this.dir;
    this._axis.set(d.y, 0, -d.x);
    this._q.setFromAxisAngle(this._axis, this.theta);
    if (this.flying) {
      this._piv.set(0, COM, 0);
    } else {
      const sg = this.theta >= 0 ? 1 : -1;
      this._piv.set(d.x * RIM * sg, 0, d.y * RIM * sg);
    }
    this._tmp.copy(this._piv).applyQuaternion(this._q);
    this.root.position.copy(this._pos).add(this._piv).sub(this._tmp);
    this.root.position.y += this.y;
    this.root.quaternion.copy(this._q);
    const hy = this.y + Math.max(0, this.root.position.y - this._pos.y - this.y);
    this.shadow.position.set(this.root.position.x, this._pos.y + 0.0015, this.root.position.z);
    const sc = 1 + hy * 2.2;
    this.shadow.scale.set(sc, sc, sc);
    this.shadow.material.opacity = 0.55 * Math.max(0.2, 1 - hy * 3.2);
  }

  headWorld(out) {
    return out.set(0, HEAD_C * SC, 0).applyMatrix4(this.root.matrixWorld);
  }
}
