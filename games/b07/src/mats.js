// ジョイントマットの道（すごろくのマス）。ぐるっと一周の輪になっている。
import * as THREE from 'three';
import * as T from './tex.js';

export const MAT = 0.6; // 1枚 60cm
export const MAT_H = 0.016; // 厚さ 1.6cm（上面の高さ）

const COLORS = ['#f3a6b5', '#f4d66a', '#8fc7e8', '#a9d58a', '#f4b06c', '#c4a8e0'];

// 歯のある（ジョイント）マットの形
function matShape(s) {
  const N = 4;
  const seg = s / N;
  const depth = 0.022;
  const wBase = 0.05;
  const wTip = 0.066;
  const h = s / 2;
  const corners = [
    [-h, -h], [h, -h], [h, h], [-h, h],
  ];
  const shape = new THREE.Shape();
  shape.moveTo(-h, -h);
  for (let e = 0; e < 4; e++) {
    const [ax, ay] = corners[e];
    const [bx, by] = corners[(e + 1) % 4];
    const dx = (bx - ax) / s;
    const dy = (by - ay) / s;
    // 外向き法線（反時計回りの辺に対して右側）
    const nx = dy;
    const ny = -dx;
    for (let k = 0; k < N; k++) {
      const out = k % 2 === 0 ? 1 : -1;
      const c = seg * (k + 0.5);
      const p = (along, off) => [ax + dx * along + nx * off, ay + dy * along + ny * off];
      const pts = [
        p(c - wBase / 2, 0),
        p(c - wTip / 2, out * depth),
        p(c + wTip / 2, out * depth),
        p(c + wBase / 2, 0),
      ];
      for (const q of pts) shape.lineTo(q[0], q[1]);
    }
    shape.lineTo(bx, by);
  }
  return shape;
}

export function buildRing(scene, W, D) {
  const s = MAT;
  const x0 = -((W - 1) / 2) * s;
  const x1 = ((W - 1) / 2) * s;
  const zf = ((D - 1) / 2) * s;
  const zb = -((D - 1) / 2) * s;
  const path = [];
  // 手前の左からスタート → 左を奥へ → 奥を右へ → 右を手前へ（ここが花のマス）→ 手前を左へ戻る
  for (let j = 0; j < D; j++) path.push(new THREE.Vector3(x0, MAT_H, zf - j * s));
  for (let i = 1; i < W; i++) path.push(new THREE.Vector3(x0 + i * s, MAT_H, zb));
  for (let j = 1; j < D; j++) path.push(new THREE.Vector3(x1, MAT_H, zb + j * s));
  const goal = path.length - 1;
  for (let i = 1; i < W - 1; i++) path.push(new THREE.Vector3(x1 - i * s, MAT_H, zf));

  const geo = new THREE.ExtrudeGeometry(matShape(s), {
    depth: MAT_H - 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelOffset: -0.002, bevelSegments: 2, curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.002, 0);
  const bump = T.foamBump();
  bump.repeat.set(5, 5);
  const meshes = [];
  const group = new THREE.Group();
  const R = T.makeRng(4);
  path.forEach((p, i) => {
    const col = new THREE.Color(COLORS[i % COLORS.length]);
    const mat = new THREE.MeshStandardMaterial({
      color: col, roughness: 0.78, metalness: 0, bumpMap: bump, bumpScale: 0.35,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(p.x + (R() - 0.5) * 0.004, 0, p.z + (R() - 0.5) * 0.004);
    m.rotation.y = (R() - 0.5) * 0.008;
    m.receiveShadow = true;
    m.castShadow = true;
    m.userData.squash = 0;
    m.userData.v = 0;
    group.add(m);
    meshes.push(m);
  });
  scene.add(group);
  return {
    path, goal, meshes,
    bounds: { x0: x0 - s / 2, x1: x1 + s / 2, zf: zf + s / 2, zb: zb - s / 2 },
    // 駒が着地したとき、マットが少しだけ沈む
    press(i, amt) {
      const m = meshes[i];
      m.userData.v -= amt;
    },
    update(dt) {
      for (const m of meshes) {
        const u = m.userData;
        const n = Math.max(1, Math.ceil(dt / 0.004));
        const h = dt / n;
        for (let k = 0; k < n; k++) {
          u.v += (-900 * u.squash - 30 * u.v) * h;
          u.squash += u.v * h;
        }
        m.scale.y = 1 + Math.max(-0.35, Math.min(0.2, u.squash));
      }
    },
  };
}
