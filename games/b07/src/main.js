// 一押し一歩の大きな駒
// リビングの床に並べたジョイントマットの上を、大きな駒が「押すたびに一歩」進む。
// 窓辺のチューリップのマスに着くと、日が差してチューリップがひらく。
import * as THREE from 'three';
import { Room } from './room.js';
import { buildRing, MAT } from './mats.js';
import { Pawn, PAWN_H } from './pawn.js';
import { Planter } from './tulips.js';
import { Butterfly } from './butterfly.js';
import { Sound } from './audio.js';
import { Overlay } from './overlay.js';

const canvas = document.getElementById('c');
const ocanvas = document.getElementById('o');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let maxDpr = 1.6;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd9d2c6);
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.05, 80);

// 画面の向きでマットの並べ方を変える（横長：5×3、縦長：3×4）
const portrait = window.innerWidth / window.innerHeight < 0.9;
const W = portrait ? 3 : 4;
const D = portrait ? 4 : 3;
const ring = buildRing(scene, W, D);
const B = ring.bounds;
const L = {
  W, D, wallZ: B.zb - 1.0, wallH: 2.5, wx0: B.x1 + 0.3 - 2.4, wx1: B.x1 + 0.3, wy0: 0.03, wy1: 2.0,
};
const room = new Room(scene, renderer, L);

const goalPos = ring.path[ring.goal];
const PLANTER_SCALE = 1.6;
// 花の鉢は、ゴールのマス（手前の右）のすぐ右どなり
const planter = new Planter(scene, new THREE.Vector3(B.x1 + 0.3, 0, goalPos.z - 0.04));
planter.group.scale.setScalar(PLANTER_SCALE);

const pawn = new Pawn(scene);
pawn.place(ring.path[0]);

// 部屋そのものを映り込み（環境光）として撮っておく。うす曇りと晴れの2枚。
{
  const pm = new THREE.PMREMGenerator(renderer);
  const cap = (k) => {
    room.setDaylight(k);
    pawn.root.visible = false;
    pawn.shadow.visible = false;
    scene.environment = null;
    const c = new THREE.Vector3(0.2, 0.6, (B.zf + B.zb) / 2);
    scene.position.set(-c.x, -c.y, -c.z);
    scene.updateMatrixWorld(true);
    const rt = pm.fromScene(scene, 0.03, 0.05, 30);
    scene.position.set(0, 0, 0);
    scene.updateMatrixWorld(true);
    pawn.root.visible = true;
    pawn.shadow.visible = true;
    return rt.texture;
  };
  room.envs = [cap(0), cap(1)];
  pm.dispose();
  room.setDaylight(0);
}

const butterfly = new Butterfly(scene);
const sound = new Sound();
const overlay = new Overlay(ocanvas);

// ---------- カメラ：大事なものがすべて画面に入るように自動で合わせる ----------
const camState = { target: new THREE.Vector3(), dir: new THREE.Vector3(), dist: 5 };
function fitCamera() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const asp = w / h;
  camera.aspect = asp;
  camera.fov = asp < 0.9 ? 50 : asp < 1.3 ? 44 : 36;
  camera.updateProjectionMatrix();
  const yaw = -0.1;
  const pitch = asp < 0.9 ? 0.72 : 0.6;
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const pp = planter.group.position;
  const pts = [
    new THREE.Vector3(B.x0 - 0.08, 0, B.zf + 0.1),
    new THREE.Vector3(B.x1 + 0.08, 0, B.zf + 0.1),
    new THREE.Vector3(B.x0 - 0.08, 0, B.zb - 0.05),
    new THREE.Vector3(B.x1 + 0.08, 0, B.zb - 0.05),
    new THREE.Vector3(B.x0 + MAT / 2, PAWN_H, B.zf - MAT / 2),
    new THREE.Vector3(B.x1 - MAT / 2, PAWN_H, B.zf - MAT / 2),
    new THREE.Vector3(pp.x - 0.2, 0.95, pp.z),
    new THREE.Vector3(pp.x + 0.32, 0.95, pp.z),
    new THREE.Vector3(pp.x + 0.3, 0, pp.z + 0.3),
    new THREE.Vector3(L.wx0 + 0.3, asp < 0.9 ? 1.5 : 1.45, L.wallZ),
    new THREE.Vector3(L.wx1 - 0.3, asp < 0.9 ? 1.5 : 1.45, L.wallZ),
  ];
  const target = new THREE.Vector3();
  pts.forEach((p) => target.add(p));
  target.multiplyScalar(1 / pts.length);
  let dist = 6;
  const v = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const mx = 0.94;
  const my = 0.9;
  for (let it = 0; it < 60; it++) {
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const p of pts) {
      v.copy(p).project(camera);
      x0 = Math.min(x0, v.x);
      x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y);
      y1 = Math.max(y1, v.y);
    }
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const s = Math.max((x1 - x0) / (2 * mx), (y1 - y0) / (2 * my));
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    target.addScaledVector(right, cx * hh * asp * 0.7).addScaledVector(up, cy * hh * 0.7);
    dist *= 1 + (s - 1) * 0.6;
  }
  // 壁の上のふちが画面に入らないように、必要なら視線を少し下げる
  const wallTop = new THREE.Vector3((L.wx0 + L.wx1) / 2, L.wallH - 0.02, L.wallZ);
  for (let it = 0; it < 30; it++) {
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    v.copy(wallTop).project(camera);
    if (v.y >= 1.03) break;
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    target.addScaledVector(up, -(1.04 - v.y) * hh * 0.6);
  }
  camState.target.copy(target);
  camState.dir.copy(dir);
  camState.dist = dist;
  camera.position.copy(target).addScaledVector(dir, dist);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  room.fitOutside(camera);
}

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  overlay.resize();
  fitCamera();
}
window.addEventListener('resize', resize);
fitCamera();

// ---------- 進行 ----------
const N = ring.path.length;
const G = {
  idx: 0,
  bloomed: false,
  lockUntil: 0,
  queued: 0,
  nextStepAt: -1,
  lastInput: 0,
  lastWiggle: 0,
  day: 0,
  dayFrom: 0,
  dayStart: -1,
  events: [],
  now: 0,
  steps: 0,
};

function at(delay, fn) {
  G.events.push({ t: G.now + delay, fn });
}

function nextDir() {
  const a = ring.path[G.idx];
  const b = ring.path[(G.idx + 1) % N];
  return [b.x - a.x, b.z - a.z];
}

// 何マス目かで音の高さを決める（花へ向かうと上がり、花から帰ると下がる）
function noteFor(i) {
  if (i <= ring.goal) return i - 1 + 2;
  return Math.max(0, ring.goal + 1 - (i - ring.goal));
}

function push() {
  if (G.now < G.lockUntil) return;
  if (pawn.busy || G.nextStepAt > 0) {
    G.queued = Math.min(1, G.queued + 1);
    return;
  }
  step();
}

function step() {
  const next = (G.idx + 1) % N;
  pawn.hopTo(ring.path[next], () => land(next));
}

function land(i) {
  G.idx = i;
  G.steps++;
  ring.press(i, 3);
  sound.knock(noteFor(i));
  if (i === ring.goal) {
    if (!G.bloomed) bloom();
    else {
      planter.nudge(1);
      at(0.15, () => sound.chime());
    }
  }
  if (G.queued > 0 && G.now >= G.lockUntil) {
    G.queued = 0;
    G.nextStepAt = G.now + 0.08;
  }
}

// ---------- 大きな変化：日が差して、チューリップがひらく ----------
function bloom() {
  G.bloomed = true;
  G.queued = 0;
  G.lockUntil = G.now + 3.4;
  overlay.hideHint();
  at(0.25, () => {
    G.dayFrom = G.day;
    G.dayStart = G.now;
    sound.bloom();
  });
  at(0.55, () => planter.open());
  at(1.7, () => pawn.hopTo(ring.path[G.idx], null, { H: 0.09, T: 0.32, lean: 0.03, land: 1.2 }));
  at(2.25, () => {
    pawn.hopTo(ring.path[G.idx], null, { H: 0.07, T: 0.28, lean: 0.03, land: 1.0 });
  });
  at(3.6, () => {
    const from = new THREE.Vector3(L.wx1 - 0.25, 1.4, L.wallZ - 0.2);
    butterfly.start(from, flowers);
  });
}

const flowers = {
  // ちょうが飛ぶ中心
  center: new THREE.Vector3(),
  landing(keep) {
    if (!keep) this.pick = Math.floor(Math.random() * 3);
    const tu = planter.tulips[this.pick];
    const p = new THREE.Vector3();
    tu.head.getWorldPosition(p);
    p.y += 0.075 * PLANTER_SCALE * tu.head.scale.y;
    return p;
  },
};

// ---------- 入力：どこをさわっても駒を押せる。タップでもドラッグでも一歩。 ----------
const holds = new Map();
const tmpV = new THREE.Vector3();
function screenOf(p) {
  tmpV.copy(p).project(camera);
  return [(tmpV.x * 0.5 + 0.5) * window.innerWidth, (-tmpV.y * 0.5 + 0.5) * window.innerHeight];
}

function nearFlowers(x, y) {
  const r = Math.min(window.innerWidth, window.innerHeight) * 0.11;
  for (const tu of planter.tulips) {
    tu.head.getWorldPosition(tmpV);
    const [sx, sy] = screenOf(tmpV);
    if (Math.hypot(sx - x, sy - y) < r) return true;
  }
  return false;
}

function onDown(e) {
  e.preventDefault();
  sound.unlock();
  G.lastInput = G.now;
  overlay.hideHint();
  overlay.ripple(e.clientX, e.clientY);
  sound.touch();
  // 花がひらいたあとは、花にさわると花がゆれる
  if (G.bloomed && G.now >= G.lockUntil && nearFlowers(e.clientX, e.clientY)) {
    planter.nudge(1.3);
    sound.chime();
    holds.set(e.pointerId, { x: e.clientX, y: e.clientY, t: G.now, fired: true });
    return;
  }
  holds.set(e.pointerId, { x: e.clientX, y: e.clientY, t: G.now, fired: false });
  if (!pawn.busy && G.now >= G.lockUntil) {
    const [dx, dz] = nextDir();
    pawn.lean(true, dx, dz);
  }
}
function onMove(e) {
  const h = holds.get(e.pointerId);
  if (!h || h.fired) return;
  const minDim = Math.min(window.innerWidth, window.innerHeight);
  if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > minDim * 0.04) {
    h.fired = true;
    push();
  }
}
function onUp(e) {
  // スマホでは指をはなした瞬間でないと音を鳴らせないので、ここでも解除する
  sound.unlock();
  const h = holds.get(e.pointerId);
  if (h && !h.fired) push();
  holds.delete(e.pointerId);
  if (holds.size === 0 && pawn.leaning) pawn.lean(false);
}
canvas.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => sound.suspend(document.hidden));

pawn.onTick = (v) => sound.tick(v);
// 手のお手本が押したとき：駒が「ぴくっ」と応える。
// しばらく誰もさわらないときは、お手本の手が本当に一歩ずつ押してみせる（花まで必ず届く）。
overlay.onPress = () => {
  if (!G.bloomed && G.now - G.lastInput > 10 && !pawn.busy && G.now >= G.lockUntil) {
    sound.unlock();
    push();
    return;
  }
  const [dx, dz] = nextDir();
  pawn.kick(1.4, dx, dz);
};

// ---------- ループ ----------
const clock = new THREE.Clock();
let nextChirp = 4;
let first = true;
const headV = new THREE.Vector3();
const smooth = (k) => k * k * (3 - 2 * k);

// 重い端末では解像度を少し下げて、なめらかさを優先する
const perf = { n: 0, sum: 0, done: false };
function frame() {
  const raw = clock.getDelta();
  const dt = Math.min(0.05, raw);
  if (!perf.done && G.now > 1.5 && !location.hash.includes('hq')) {
    perf.n++;
    perf.sum += raw;
    if (perf.n >= 90) {
      perf.done = true;
      if (perf.sum / perf.n > 0.04 && maxDpr > 1) {
        maxDpr = 1;
        resize();
      }
    }
  }
  if (!G.paused) simulate(dt);
  renderer.render(scene, camera);
  overlay.draw();
  if (first) {
    first = false;
    document.body.classList.add('ready');
  }
  requestAnimationFrame(frame);
}

function simulate(dt) {
  G.now += dt;
  const t = G.now;

  for (let i = G.events.length - 1; i >= 0; i--) {
    if (G.events[i].t <= t) {
      const ev = G.events[i];
      G.events.splice(i, 1);
      ev.fn();
    }
  }

  // 長押しでも一歩
  for (const h of holds.values()) {
    if (!h.fired && t - h.t > 0.55) {
      h.fired = true;
      push();
    }
  }
  if (G.nextStepAt > 0 && t >= G.nextStepAt && !pawn.busy) {
    G.nextStepAt = -1;
    if (t >= G.lockUntil) step();
  }

  // 光：うす曇り → 日が差す
  let dayT = 0;
  if (G.dayStart >= 0) dayT = smooth(Math.min(1, (t - G.dayStart) / 1.8));
  const flick = G.dayStart >= 0
    ? 0.04 * Math.sin(t * 0.21) * Math.sin(t * 0.13 + 1)
    : 0.03 + 0.03 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 2);
  G.day = Math.max(0, Math.min(1, G.dayFrom + (1 - G.dayFrom) * dayT - (G.dayStart >= 0 ? Math.abs(flick) : -flick)));
  room.setDaylight(G.day);
  renderer.toneMappingExposure = 0.88 + 0.1 * G.day;

  room.update(t, dt);
  ring.update(dt);
  pawn.update(dt);
  planter.update(t, dt, G.day, 0.6 + 0.4 * Math.sin(t * 0.37));
  flowers.center.copy(planter.group.position).setY(0.85);
  butterfly.update(t, dt);

  // 待っているあいだ：駒がそわそわ、手のヒント
  const idle = t - G.lastInput;
  const free = !pawn.busy && t >= G.lockUntil && holds.size === 0;
  if (free && idle > (G.bloomed ? 14 : 2.2)) {
    pawn.headWorld(headV);
    const [sx, sy] = screenOf(headV);
    overlay.showHint(sx, sy + Math.min(window.innerWidth, window.innerHeight) * 0.02);
  } else if (!free) {
    overlay.hideHint();
  }
  if (free && idle > 3 && t - G.lastWiggle > 4.5 && !overlay.hint.on) {
    G.lastWiggle = t;
    const [dx, dz] = nextDir();
    pawn.kick(Math.random() < 0.5 ? 1.0 : -1.0, -dz, dx);
  }

  // 小鳥
  if (t > nextChirp) {
    sound.chirp(G.bloomed ? 1.2 : 0.7);
    nextChirp = t + (G.bloomed ? 4 : 7) + Math.random() * 6;
  }

  overlay.update(dt);

  // カメラはほんの少しだけ呼吸するように動く
  camera.position.copy(camState.target).addScaledVector(camState.dir, camState.dist);
  camera.position.x += Math.sin(t * 0.13) * 0.012;
  camera.position.y += Math.sin(t * 0.17 + 1) * 0.008;
  camera.lookAt(camState.target);
}
requestAnimationFrame(frame);

// 自動テスト用（画面には何も出さない）
window.__b07 = {
  G, push, ring, pawn, planter,
  // 時間を早送りする（重い環境でのスクリーンショット用）
  sim(sec) {
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) simulate(1 / 60);
  },
  pause(on) {
    G.paused = on;
  },
  tap() {
    sound.unlock();
    G.lastInput = G.now;
    overlay.hideHint();
    push();
  },
};
