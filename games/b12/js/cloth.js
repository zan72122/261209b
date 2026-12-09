// 風の場と布（洗濯物）の物理シミュレーション
'use strict';

const WORLD = {
  poleY: 150, ceilY: 26, railY: 612, railZ: -110, floorY: 880,
  sashZ: 372, roomFloorY: 856, gravity: 2600, litZ: 290,
};

// ---------------- 風 ----------------
const Wind = {
  // 主な向き（x と z の間の角度）。+x=右へ, +z=部屋の中へ
  ang: 0.95, dx: 0.81, dz: 0.58,
  M: 200,
  update(t) {
    this.ang = 0.95 + 0.35 * U.noise3(t * 0.05, 3.3, 0.7);
    this.dx = Math.sin(this.ang); this.dz = Math.cos(this.ang);
    this.M = 140 + G.windNow * 2100;
    this.adv = t * (240 + G.windNow * 1000);
  },
  at(x, y, z, out, noUser) {
    const t = G.t, M = this.M;
    let g = 1 + 0.95 * U.noise3((x - this.adv) * 0.0021, y * 0.0018, t * 0.22);
    g += 0.35 * U.noise3((x - this.adv * 1.6) * 0.006, y * 0.006 + 4, t * 0.6);
    if (g < 0.12) g = 0.12;
    const nx = x * 0.0042 - t * (0.9 + G.windNow * 2.2), ny = y * 0.0042;
    const tx = U.noise3(nx, ny, t * 0.55 + 5);
    const ty = U.noise3(nx + 7.1, ny + 9.2, t * 0.55);
    const tz = U.noise3(nx + 3.7, ny + 17.3, t * 0.55 + 2);
    out[0] = M * (g * this.dx + 0.75 * tx);
    out[1] = M * (ty * (0.5 - 0.3 * U.clamp(G.windNow, 0, 1)) + 0.02 * g);
    out[2] = M * (g * this.dz + 0.75 * tz);
    if (!noUser) this.addUser(x, y, z, out);
    return out;
  },
  // 指で起こした風
  addUser(x, y, z, out) {
    const gs = G.gusts;
    for (let k = 0; k < gs.length; k++) {
      const q = gs[k];
      const ddx = x - q.x, ddy = y - q.y;
      const d2 = ddx * ddx + ddy * ddy;
      const r = q.r;
      if (d2 > r * r * 6) continue;
      const f = Math.exp(-d2 / (r * r)) * q.e;
      if (q.kind === 0) { // ふわっ（放射状）
        const d = Math.sqrt(d2) + 30;
        out[0] += (ddx / d) * q.s * f;
        out[1] += (ddy / d) * q.s * f * 0.8 - q.s * f * 0.15;
        out[2] += q.s * f * (z > 200 ? 0.5 : -0.7);
      } else {            // ドラッグの流れ
        out[0] += q.ux * q.s * f;
        out[1] += q.uy * q.s * f;
        out[2] += q.s * f * 0.45;
      }
    }
  },
};

// ---------------- 布 ----------------
class Cloth {
  constructor(o) {
    const nx = o.nx, ny = o.ny, N = nx * ny;
    this.o = o; this.nx = nx; this.ny = ny; this.N = N;
    this.tex = o.tex; this.blend = !!o.blend; this.shadow = o.shadow !== false;
    this.mass = o.mass || 1; this.wetMass = o.wetMass === undefined ? 0.6 : o.wetMass;
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3);
    this.a = new Float32Array(N * 3);
    this.wv = new Float32Array(N * 3);
    this.nrm = new Float32Array(N * 3);
    this.uv = new Float32Array(N * 2);
    this.inv = new Float32Array(N).fill(1);
    this.pins = []; this.clips = [];
    this.speed = 0; this.snap = 0; this.prevSnapV = 0;
    const r = U.rng(o.seed || 5);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, u = i / (nx - 1), v = j / (ny - 1);
        let x = o.x0 + (u - 0.5) * o.w, y = o.y0 + v * o.h, z = (o.z0 || 0);
        if (o.shape) { const s = o.shape(u, v); x = s[0]; y = s[1]; z = s[2]; }
        z += (r() - 0.5) * 2;
        this.p[k * 3] = x; this.p[k * 3 + 1] = y; this.p[k * 3 + 2] = z;
        this.uv[k * 2] = u; this.uv[k * 2 + 1] = v;
      }
    }
    this.q.set(this.p);
    this.home = o.home || 0;
    if (this.home) this.r0 = Float32Array.from(this.p);
    // 拘束（構造・せん断・曲げ）
    const ca = [], cb = [], cr = [], cs = [];
    const add = (a, b, s) => {
      const dx = this.p[a * 3] - this.p[b * 3], dy = this.p[a * 3 + 1] - this.p[b * 3 + 1], dz = this.p[a * 3 + 2] - this.p[b * 3 + 2];
      ca.push(a); cb.push(b); cr.push(Math.sqrt(dx * dx + dy * dy + dz * dz)); cs.push(s);
    };
    const bend = o.bend === undefined ? 0.3 : o.bend;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i < nx - 1) add(k, k + 1, 1);
      if (j < ny - 1) add(k, k + nx, 1);
      if (i < nx - 1 && j < ny - 1) { add(k, k + nx + 1, 0.5); add(k + 1, k + nx, 0.5); }
      if (i < nx - 2) add(k, k + 2, bend);
      if (j < ny - 2) add(k, k + nx * 2, bend);
    }
    this.ca = Int32Array.from(ca); this.cb = Int32Array.from(cb);
    this.cr = Float32Array.from(cr); this.cs = Float32Array.from(cs);
    // 三角形
    const idx = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if ((i + j) & 1) { idx.push(a, c, b, b, c, d); } else { idx.push(a, c, d, a, d, b); }
    }
    this.idx = Uint16Array.from(idx);
    this.cellArea = (o.w / (nx - 1)) * (o.h / (ny - 1));
  }

  pin(i, fn) { this.inv[i] = 0; this.pins.push({ i, fn }); }

  applyPins() {
    const p = this.p, tmp = Cloth._t;
    for (const pn of this.pins) {
      pn.fn(tmp);
      p[pn.i * 3] = tmp[0]; p[pn.i * 3 + 1] = tmp[1]; p[pn.i * 3 + 2] = tmp[2];
    }
  }

  // フレームごとに各頂点の風を求める
  sampleWind(scale) {
    const p = this.p, wv = this.wv, tmp = Cloth._t;
    for (let k = 0; k < this.N; k++) {
      Wind.at(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], tmp);
      wv[k * 3] = tmp[0] * scale; wv[k * 3 + 1] = tmp[1] * scale; wv[k * 3 + 2] = tmp[2] * scale;
    }
  }

  step(dt) {
    const p = this.p, q = this.q, a = this.a, wv = this.wv, idx = this.idx, N = this.N;
    const m = this.mass * (1 + this.wetMass * (1 - G.dry));
    const k1 = 1.25 / m, k2 = 0.0008 / m, kt = 0.3 / m;
    a.fill(0);
    const inv3dt = 1 / (3 * dt);
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t] * 3, i1 = idx[t + 1] * 3, i2 = idx[t + 2] * 3;
      const ux = p[i1] - p[i0], uy = p[i1 + 1] - p[i0 + 1], uz = p[i1 + 2] - p[i0 + 2];
      const vx = p[i2] - p[i0], vy = p[i2 + 1] - p[i0 + 1], vz = p[i2 + 2] - p[i0 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6;
      const area = nl * 0.5;
      nx /= nl; ny /= nl; nz /= nl;
      // 相対風速
      const rx = (wv[i0] + wv[i1] + wv[i2]) / 3 - ((p[i0] - q[i0]) + (p[i1] - q[i1]) + (p[i2] - q[i2])) * inv3dt;
      const ry = (wv[i0 + 1] + wv[i1 + 1] + wv[i2 + 1]) / 3 - ((p[i0 + 1] - q[i0 + 1]) + (p[i1 + 1] - q[i1 + 1]) + (p[i2 + 1] - q[i2 + 1])) * inv3dt;
      const rz = (wv[i0 + 2] + wv[i1 + 2] + wv[i2 + 2]) / 3 - ((p[i0 + 2] - q[i0 + 2]) + (p[i1 + 2] - q[i1 + 2]) + (p[i2 + 2] - q[i2 + 2])) * inv3dt;
      const rl = Math.sqrt(rx * rx + ry * ry + rz * rz);
      const dn = nx * rx + ny * ry + nz * rz;
      const w = area / (3 * this.cellArea);
      const fn = (k1 + k2 * rl) * dn * w;
      const fx = fn * nx + kt * (rx - dn * nx) * w;
      const fy = fn * ny + kt * (ry - dn * ny) * w;
      const fz = fn * nz + kt * (rz - dn * nz) * w;
      a[i0] += fx; a[i0 + 1] += fy; a[i0 + 2] += fz;
      a[i1] += fx; a[i1 + 1] += fy; a[i1 + 2] += fz;
      a[i2] += fx; a[i2 + 1] += fy; a[i2 + 2] += fz;
    }
    if (this.home) {
      const r0 = this.r0, hk = this.home;
      for (let i = 0; i < N * 3; i++) a[i] += (r0[i] - p[i]) * hk;
    }
    const gy = WORLD.gravity, dt2 = dt * dt, damp = 0.993, lim = 45;
    let sp = 0;
    for (let k = 0; k < N; k++) {
      if (this.inv[k] === 0) continue;
      const i = k * 3;
      let vx = (p[i] - q[i]) * damp, vy = (p[i + 1] - q[i + 1]) * damp, vz = (p[i + 2] - q[i + 2]) * damp;
      const vl = Math.abs(vx) + Math.abs(vy) + Math.abs(vz);
      if (vl > lim) { const s = lim / vl; vx *= s; vy *= s; vz *= s; }
      sp += vl;
      q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2];
      p[i] += vx + a[i] * dt2;
      p[i + 1] += vy + (a[i + 1] + gy) * dt2;
      p[i + 2] += vz + a[i + 2] * dt2;
    }
    this.speed = sp / N / dt;
    this.solve(this.o.iters || 7);
  }

  solve(iters) {
    const p = this.p, ca = this.ca, cb = this.cb, cr = this.cr, cs = this.cs, inv = this.inv;
    const n = ca.length;
    for (let it = 0; it < iters; it++) {
      for (let c = 0; c < n; c++) {
        const a = ca[c], b = cb[c], wa = inv[a], wb = inv[b], ws = wa + wb;
        if (ws === 0) continue;
        const ia = a * 3, ib = b * 3;
        const dx = p[ib] - p[ia], dy = p[ib + 1] - p[ia + 1], dz = p[ib + 2] - p[ia + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
        let diff = (d - cr[c]) / d;
        // 布は伸びにくく、縮むのは自由（曲げ拘束は弱く）
        diff *= cs[c] < 1 && diff < 0 ? cs[c] * 0.5 : cs[c];
        const sa = diff * wa / ws, sb = diff * wb / ws;
        p[ia] += dx * sa; p[ia + 1] += dy * sa; p[ia + 2] += dz * sa;
        p[ib] -= dx * sb; p[ib + 1] -= dy * sb; p[ib + 2] -= dz * sb;
      }
      this.applyPins();
    }
    // 床や手すりを突き抜けない・カメラに近づきすぎない
    const fy = this.o.inside ? WORLD.roomFloorY - 2 : WORLD.floorY - 4;
    for (let k = 0; k < this.N; k++) {
      const i = k * 3;
      if (p[i + 1] > fy) p[i + 1] = fy;
      if (p[i + 2] > 900) p[i + 2] = 900;
      if (p[i + 2] < WORLD.railZ + 12 && p[i + 1] > WORLD.railY - 8 && !this.o.inside) p[i + 2] = WORLD.railZ + 12;
    }
  }

  computeNormals() {
    const p = this.p, n = this.nrm, idx = this.idx;
    n.fill(0);
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t] * 3, i1 = idx[t + 1] * 3, i2 = idx[t + 2] * 3;
      const ux = p[i1] - p[i0], uy = p[i1 + 1] - p[i0 + 1], uz = p[i1 + 2] - p[i0 + 2];
      const vx = p[i2] - p[i0], vy = p[i2 + 1] - p[i0 + 1], vz = p[i2 + 2] - p[i0 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      n[i0] += nx; n[i0 + 1] += ny; n[i0 + 2] += nz;
      n[i1] += nx; n[i1 + 1] += ny; n[i1 + 2] += nz;
      n[i2] += nx; n[i2 + 1] += ny; n[i2 + 2] += nz;
    }
    for (let k = 0; k < this.N; k++) {
      const i = k * 3, l = Math.hypot(n[i], n[i + 1], n[i + 2]) + 1e-6;
      n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
    }
  }

  // はためきの強さ（音用）：すそ付近の速度の変化
  measureSnap(dt) {
    const p = this.p, q = this.q, nx = this.nx, j = this.ny - 1;
    let s = 0;
    for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3;
      s += Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]);
    }
    s = s / nx / dt;
    const d = Math.abs(s - this.prevSnapV);
    this.prevSnapV = s;
    this.snap = this.snap * 0.8 + d * 0.2;
    return d;
  }

  // 中心（重心）
  center(out) {
    let x = 0, y = 0, z = 0;
    const p = this.p;
    for (let k = 0; k < this.N; k++) { x += p[k * 3]; y += p[k * 3 + 1]; z += p[k * 3 + 2]; }
    out[0] = x / this.N; out[1] = y / this.N; out[2] = z / this.N;
    return out;
  }
}
Cloth._t = [0, 0, 0];

// ---------------- ハンガー（肩にかけるもの） ----------------
class Hanger {
  constructor(x, hw, color) {
    this.x = x; this.hw = hw; this.color = color || '#7fb7d9';
    this.th = 0; this.ph = 0; this.cloth = null;
    this.drop = 34;
  }
  // u: -1..1（左肩〜右肩）
  point(u, out) {
    const lx = u * this.hw, ly = this.drop + u * u * 16 - 4, lz = 0;
    const cp = Math.cos(this.ph), sp = Math.sin(this.ph);
    const x1 = lx * cp, z1 = lx * sp + lz;
    const ct = Math.cos(this.th), st = Math.sin(this.th);
    out[0] = this.x + x1 * ct - ly * st;
    out[1] = WORLD.poleY + x1 * st + ly * ct;
    out[2] = z1;
    return out;
  }
  update(dt) {
    const c = this.cloth; if (!c) return;
    const t = Hanger._t; c.center(t);
    const tTh = U.clamp(Math.atan2(t[0] - this.x, Math.max(60, t[1] - WORLD.poleY)), -0.9, 0.9) * 0.75;
    // 左右の端の前後差でねじれる
    const nx = c.nx, row = Math.floor(c.ny * 0.5) * nx, p = c.p;
    const zl = p[(row) * 3 + 2], zr = p[(row + nx - 1) * 3 + 2];
    const xl = p[(row) * 3], xr = p[(row + nx - 1) * 3];
    const tPh = U.clamp(Math.atan2(zr - zl, Math.max(20, xr - xl)) * 0.5, -0.45, 0.45);
    const k = 1 - Math.exp(-dt * 6);
    this.th += (tTh - this.th) * k;
    this.ph += (tPh - this.ph) * k * 0.7;
  }
}
Hanger._t = [0, 0, 0];

// ---------------- ピンチハンガー（洗濯ばさみのたくさんついた角ハンガー） ----------------
class Pinch {
  constructor(x, hw, hd) {
    this.x = x; this.hw = hw; this.hd = hd;
    this.L = 62; this.th = 0; this.ps = 0; this.ph = 0; this.phv = 0;
    this.items = []; this.pegs = [];
  }
  center(out) {
    const L = this.L;
    out[0] = this.x + L * Math.sin(this.th);
    out[1] = WORLD.poleY + L * Math.cos(this.th) * Math.cos(this.ps);
    out[2] = L * Math.sin(this.ps);
    return out;
  }
  // 枠の上の点（ローカル lx, lz）
  point(lx, lz, out) {
    const c = this.center(Pinch._c);
    const cp = Math.cos(this.ph), sp = Math.sin(this.ph);
    const x1 = lx * cp - lz * sp, z1 = lx * sp + lz * cp;
    out[0] = c[0] + x1 * Math.cos(this.th);
    out[1] = c[1] - x1 * Math.sin(this.th) - z1 * Math.sin(this.ps);
    out[2] = c[2] + z1 * Math.cos(this.ps);
    return out;
  }
  update(dt) {
    if (!this.items.length) return;
    let x = 0, y = 0, z = 0, n = 0;
    const t = Pinch._t;
    for (const c of this.items) { c.center(t); x += t[0]; y += t[1]; z += t[2]; n++; }
    x /= n; y /= n; z /= n;
    const dy = Math.max(40, y - WORLD.poleY);
    const tTh = U.clamp(Math.atan2(x - this.x, dy), -0.9, 0.9) * 0.85;
    const tPs = U.clamp(Math.atan2(z, dy), -0.8, 0.8) * 0.85;
    const k = 1 - Math.exp(-dt * 5);
    this.th += (tTh - this.th) * k;
    this.ps += (tPs - this.ps) * k;
    // くるくる回る
    const tq = U.noise3(G.t * 0.4, this.x * 0.01, 1.7) * (0.35 + G.windNow * 1.6);
    this.phv += (tq - this.ph * 2.2 - this.phv * 1.1) * dt;
    this.ph += this.phv * dt;
  }
}
Pinch._c = [0, 0, 0]; Pinch._t = [0, 0, 0];

// ---------------- 洗濯物の並べ方 ----------------
const Laundry = {
  cloths: [], hangers: [], pinches: [], poleClips: [], curtain: null, SZ: 1.14,

  build(T) {
    this.cloths = []; this.hangers = []; this.pinches = []; this.poleClips = [];
    const dw = CAM.dw;
    const xL = Math.min(170, dw * 0.12), xR = dw - 60, span = xR - xL;
    const SZ = this.SZ;
    const defs = {
      towel: { f: 230 * SZ }, kid: { f: 220 * SZ }, pinch: { f: 260 * SZ },
      dress: { f: 205 * SZ }, shorts: { f: 160 * SZ }, big: { f: 280 * SZ },
      sheet: { f: 390 * SZ }, towel2: { f: 210 * SZ },
    };
    const prio = ['pinch', 'kid', 'towel', 'dress', 'shorts', 'big', 'sheet', 'towel2'];
    const order = ['towel', 'kid', 'pinch', 'dress', 'shorts', 'big', 'sheet', 'towel2'];
    const gap = 26;
    let chosen = [], sum = 0;
    for (const k of prio) {
      const need = sum + defs[k].f + gap * chosen.length;
      if (need <= span) { chosen.push(k); sum += defs[k].f; }
      else break;
    }
    let sc = 1;
    if (chosen.length < 4) {
      // 4 → 2 個の順に、縮めすぎずに入る数をさがす
      for (let n = 4; n >= 2; n--) {
        const c = prio.slice(0, n), sm = c.reduce((s, k) => s + defs[k].f, 0);
        const s2 = (span - gap * (n - 1)) / sm;
        if (s2 >= 0.66 || n === 2) { chosen = c; sum = sm; sc = Math.min(1, s2); break; }
      }
    }
    chosen.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const free = span - sum * sc;
    const g2 = free / (chosen.length + 1);
    let x = xL + g2;
    let seed = 11;
    for (const k of chosen) {
      const fw = defs[k].f * sc;
      const cx = x + fw / 2;
      this.make(k, cx, sc, T, seed++);
      x += fw + g2;
    }
    this.makeCurtain(T);
  },

  addPoleItem(tex, cx, w, h, nx, ny, o, clips) {
    const c = new Cloth(Object.assign({ nx, ny, w, h, x0: cx, y0: WORLD.poleY + 4, tex }, o));
    for (let i = 0; i < nx; i++) {
      const x = c.p[i * 3], y = c.p[i * 3 + 1], z = c.p[i * 3 + 2];
      c.pin(i, (out) => { out[0] = x; out[1] = y; out[2] = z; });
    }
    for (const u of clips) this.poleClips.push({ c, i: Math.round(u * (nx - 1)) });
    this.cloths.push(c);
    return c;
  },

  addHangerItem(tex, cx, w, h, nx, ny, uL, uR, o, color) {
    // 見えない上辺ごとハンガーに沿わせる（肩から下が自然に広がる）
    const hg = new Hanger(cx, w * 0.48, color);
    const c = new Cloth(Object.assign({ nx, ny, w, h, x0: cx, y0: WORLD.poleY + hg.drop + 2, tex }, o));
    for (let i = 0; i < nx; i++) {
      const uu = (i / (nx - 1) - 0.5) / 0.5;
      c.pin(i, (out) => hg.point(uu, out));
    }
    hg.cloth = c;
    this.hangers.push(hg);
    this.cloths.push(c);
    return c;
  },

  make(k, cx, sc, T, seed) {
    sc *= this.SZ;
    if (k === 'towel') this.addPoleItem(T.towelBlue, cx, 220 * sc, 330 * sc, 12, 17, { mass: 1.5, bend: 0.55, seed, wetMass: 0.8, thin: 0.45 }, [0.02, 0.98]);
    if (k === 'towel2') this.addPoleItem(T.towelPink, cx, 200 * sc, 300 * sc, 11, 16, { mass: 1.5, bend: 0.55, seed, wetMass: 0.8, thin: 0.45 }, [0.02, 0.98]);
    if (k === 'sheet') this.addPoleItem(T.sheet, cx, 380 * sc, 430 * sc, 17, 18, { mass: 1.0, bend: 0.2, seed, wetMass: 0.6, thin: 1.0 }, [0.02, 0.5, 0.98]);
    if (k === 'shorts') this.addPoleItem(T.shorts, cx, 150 * sc, 160 * sc, 10, 10, { mass: 1.6, bend: 0.5, seed, wetMass: 0.8, thin: 0.4 }, [0.05, 0.95]);
    if (k === 'kid') this.addHangerItem(T.kidShirt, cx, 214 * sc, 232 * sc, 14, 14, 0.22, 0.78, { mass: 1.15, bend: 0.25, seed }, '#f3a6c0');
    if (k === 'big') this.addHangerItem(T.bigShirt, cx, 272 * sc, 300 * sc, 14, 15, 0.22, 0.78, { mass: 1.0, bend: 0.25, seed }, '#9cc6e4');
    if (k === 'dress') this.addHangerItem(T.dress, cx, 196 * sc, 300 * sc, 12, 18, 0.32, 0.68, { mass: 0.8, bend: 0.18, seed }, '#f6e6a0');
    if (k === 'pinch') this.makePinch(cx, sc, T, seed);
  },

  makePinch(cx, sc, T, seed) {
    const P = new Pinch(cx, 118 * sc, 48 * sc);
    this.pinches.push(P);
    const hd = P.hd, s = sc;
    const items = [
      // 前の列
      { tex: T.sockW, lx: -100, lz: hd, w: 34, h: 82, nx: 5, ny: 10, pegs: [0] },
      { tex: T.sockW2, lx: -62, lz: hd, w: 34, h: 82, nx: 5, ny: 10, pegs: [0] },
      { tex: T.hankyBlue, lx: 8, lz: hd, w: 86, h: 86, nx: 8, ny: 8, pegs: [0] },
      { tex: T.sockN, lx: 64, lz: hd, w: 34, h: 82, nx: 5, ny: 10, pegs: [0] },
      { tex: T.sockN2, lx: 102, lz: hd, w: 34, h: 82, nx: 5, ny: 10, pegs: [0] },
      // 後ろの列
      { tex: T.faceYellow, lx: -56, lz: -hd, w: 104, h: 150, nx: 8, ny: 11, pegs: [-50, 50] },
      { tex: T.hankyFlower, lx: 66, lz: -hd, w: 84, h: 84, nx: 8, ny: 8, pegs: [0] },
    ];
    for (const it of items) {
      const w = it.w * s, h = it.h * s;
      const c = new Cloth({ nx: it.nx, ny: it.ny, w, h, x0: cx + it.lx * s, y0: WORLD.poleY + P.L + 10, z0: it.lz, tex: it.tex, mass: 0.7, bend: 0.25, seed: seed * 7 + it.lx, wetMass: 0.7 });
      for (const pg of it.pegs) {
        const plx = it.lx * s + pg * s;
        // 洗濯ばさみ 1 つで上辺の何点かをつまむ
        const ci = Math.round((0.5 + pg / it.w) * (it.nx - 1));
        const spread = it.pegs.length === 1 && it.w < 60 ? it.nx : 3;
        for (let i = Math.max(0, ci - (spread >> 1)); i <= Math.min(it.nx - 1, ci + (spread >> 1)); i++) {
          const off = ((i / (it.nx - 1)) - 0.5) * w - pg * s;
          const lzz = it.lz;
          c.pin(i, (out) => { P.point(plx + off * 0.85, lzz, out); out[1] += 14; });
        }
        P.pegs.push({ lx: plx, lz: it.lz, color: ['#f28fb0', '#7cc4ec', '#f7d25c', '#8fd08a'][P.pegs.length % 4] });
      }
      P.items.push(c);
      this.cloths.push(c);
    }
    // 空いている洗濯ばさみも少し
    for (const lx of [-20, 30, 118]) P.pegs.push({ lx: lx * s, lz: -hd, color: '#f7d25c', empty: true });
    for (const lx of [-118, 36, 118]) P.pegs.push({ lx: lx * s, lz: hd, color: '#7cc4ec', empty: true });
  },

  makeCurtain(T) {
    const z = 400, sz = CAM.s(z);
    const xa = CAM.cx + (-40 - CAM.cx) / sz, xb = CAM.cx + (Math.min(150, CAM.dw * 0.085) - CAM.cx) / sz;
    const nx = 9, ny = 22, top = -260, h = WORLD.roomFloorY - 10 - top;
    const w = xb - xa;
    const c = new Cloth({
      nx, ny, w, h, x0: (xa + xb) / 2, y0: top, tex: T.lace, mass: 0.6, bend: 0.12, blend: true, home: 9,
      shadow: false, inside: true, seed: 3, wetMass: 0, iters: 6,
      shape: (u, v) => [xa + u * w * 0.92, top + v * h, z + Math.sin(u * Math.PI * 4) * 10],
    });
    for (let i = 0; i < nx; i++) {
      const x = c.p[i * 3], y = c.p[i * 3 + 1], zz = c.p[i * 3 + 2];
      c.pin(i, (out) => { out[0] = x; out[1] = y; out[2] = zz; });
    }
    this.curtain = c;
    this.cloths.push(c);
  },

  // 指でふれたところの布を直接ゆらす（速度を足す）
  // mode 0: タップ（押しのける） / mode 1: ドラッグ（その向きへ）
  poke(x, y, R, s, ux, uy, mode) {
    const h = 1 / 120;
    for (const c of this.cloths) {
      if (c === this.curtain) continue;
      const p = c.p, q = c.q;
      for (let k = 0; k < c.N; k++) {
        if (c.inv[k] === 0) continue;
        const i = k * 3;
        const sx = CAM.px(p[i], p[i + 2]), sy = CAM.py(p[i + 1], p[i + 2]) - CAM.offY;
        const dx = sx - x, dy = sy - y, d2 = dx * dx + dy * dy;
        if (d2 > R * R * 4) continue;
        const f = Math.exp(-d2 / (R * R)) * s;
        let vx, vy, vz;
        if (mode === 0) {
          const d = Math.sqrt(d2) + 40;
          vx = dx / d * 0.6 + 0.5; vy = dy / d * 0.3 - 0.25; vz = -0.7;
        } else { vx = ux; vy = uy * 0.7 - 0.1; vz = 0.35; }
        q[i] -= vx * f * h; q[i + 1] -= vy * f * h; q[i + 2] -= vz * f * h;
      }
    }
  },

  step(dt, sub) {
    for (const c of this.cloths) c.sampleWind(c === this.curtain ? 0.2 : 1);
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (const hg of this.hangers) hg.update(h);
      for (const P of this.pinches) P.update(h);
      for (const c of this.cloths) { c.applyPins(); c.step(h); }
    }
    for (const c of this.cloths) { c.computeNormals(); c.measureSnap(dt); }
  },
};
