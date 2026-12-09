// 花がひらいたあと、窓からモンシロチョウが入ってきて花のまわりを飛ぶ
import * as THREE from 'three';
import * as T from './tex.js';

export class Butterfly {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    const tex = T.butterflyWing();
    const mat = new THREE.MeshStandardMaterial({
      map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25,
    });
    const S = 0.075;
    const geo = new THREE.PlaneGeometry(S, S);
    // 付け根を原点に、はねは +x 方向へ。前ばねが前（-z）
    geo.translate(S / 2 - S * 0.03, 0, 0);
    geo.rotateX(-Math.PI / 2);
    this.wr = new THREE.Mesh(geo, mat);
    this.wl = new THREE.Mesh(geo, mat);
    this.wl.scale.x = -1;
    this.wr.castShadow = this.wl.castShadow = true;
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.004, 0.03, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.7 })
    );
    body.rotation.x = Math.PI / 2;
    this.group.add(this.wr, this.wl, body);
    this.active = false;
    this.t = 0;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.mode = 'fly';
    this.modeT = 0;
    this.flap = 0;
    this._tgt = new THREE.Vector3();
  }

  start(from, flowers) {
    this.active = true;
    this.group.visible = true;
    this.pos.copy(from);
    this.flowers = flowers;
    this.mode = 'fly';
    this.modeT = 7;
    this.t = 0;
  }

  update(t, dt) {
    if (!this.active) return;
    this.t += dt;
    this.modeT -= dt;
    const F = this.flowers;
    const center = F.center;
    if (this.mode === 'fly') {
      const k = this.t;
      this._tgt.set(
        center.x + Math.sin(k * 0.55) * 0.42 + Math.sin(k * 1.3) * 0.08,
        center.y + 0.12 + Math.sin(k * 0.9) * 0.1 + Math.sin(k * 2.1) * 0.03,
        center.z + 0.25 + Math.cos(k * 0.43) * 0.3
      );
      if (this.modeT < 0) {
        this.mode = 'approach';
        this.land = F.landing();
      }
    } else if (this.mode === 'approach') {
      this._tgt.copy(this.land);
      if (this.pos.distanceTo(this.land) < 0.012) {
        this.mode = 'sit';
        this.modeT = 3.5 + Math.random() * 2;
      }
    } else if (this.mode === 'sit') {
      this._tgt.copy(F.landing(true));
      if (this.modeT < 0) {
        this.mode = 'fly';
        this.modeT = 6 + Math.random() * 4;
      }
    }
    if (this.mode === 'sit') {
      this.pos.lerp(this._tgt, Math.min(1, dt * 12));
      this.vel.multiplyScalar(0.8);
      this.flap += dt * 1.6;
      const a = 0.15 + 0.55 * (0.5 + 0.5 * Math.sin(this.flap));
      this.wr.rotation.z = a;
      this.wl.rotation.z = -a;
    } else {
      // ひらひら：目標へ引かれつつ、羽ばたきに合わせて上下
      const acc = this._tgt.clone().sub(this.pos).multiplyScalar(this.mode === 'approach' ? 9 : 4);
      this.vel.addScaledVector(acc, dt);
      this.vel.multiplyScalar(Math.pow(this.mode === 'approach' ? 0.05 : 0.25, dt));
      this.flap += dt * 13;
      const a = Math.sin(this.flap);
      this.vel.y += a * dt * 0.9;
      this.pos.addScaledVector(this.vel, dt);
      this.wr.rotation.z = 0.15 + a * 0.95;
      this.wl.rotation.z = -(0.15 + a * 0.95);
    }
    this.group.position.copy(this.pos);
    const hv = Math.hypot(this.vel.x, this.vel.z);
    if (hv > 0.02) {
      const yaw = Math.atan2(-this.vel.x, -this.vel.z);
      let d = yaw - this.group.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.group.rotation.y += d * Math.min(1, dt * 4);
    }
    this.group.rotation.x = this.mode === 'sit' ? -0.25 : 0.1;
  }
}
