// 手続き的テクスチャ（外部画像を使わず、キャンバスで質感を描く）
import * as THREE from 'three';

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function addNoise(g, w, h, amt, seed) {
  const R = makeRng(seed);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (R() - 0.5) * amt;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

// フローリング（2.4m 四方を 2048px に。板幅 15cm）
export function woodFloor() {
  const S = 2048;
  const c = mk(S, S);
  const g = c.getContext('2d');
  const cols = 16;
  const pw = S / cols;
  const R = makeRng(11);
  for (let i = 0; i < cols; i++) {
    const x0 = Math.round(i * pw);
    const x1 = Math.round((i + 1) * pw);
    const w = x1 - x0;
    const L1 = Math.round(S * (0.32 + R() * 0.36));
    const off = Math.round(R() * S);
    const planks = [
      { y: off, len: L1, seed: i * 31 + 1 },
      { y: off + L1, len: S - L1, seed: i * 31 + 2 },
    ];
    for (const p of planks) {
      for (const shift of [-S, 0, S]) {
        const y0 = p.y + shift;
        if (y0 > S || y0 + p.len < 0) continue;
        drawPlank(g, x0, y0, w, p.len, p.seed);
      }
    }
  }
  addNoise(g, S, S, 10, 5);
  return toTex(c);
}

function drawPlank(g, x0, y0, w, len, seed) {
  const R = makeRng(seed * 7919);
  const h = 32 + (R() - 0.5) * 6;
  const s = 27 + (R() - 0.5) * 10;
  const l = 54 + (R() - 0.5) * 10;
  g.save();
  g.beginPath();
  g.rect(x0, y0, w, len);
  g.clip();
  g.fillStyle = `hsl(${h},${s}%,${l}%)`;
  g.fillRect(x0, y0, w, len);
  // 板の中の濃淡（ゆるやかなムラ）
  for (let k = 0; k < 6; k++) {
    const yy = y0 + R() * len;
    const gr = g.createLinearGradient(0, yy - 200, 0, yy + 200);
    const a = 0.05 + R() * 0.07;
    const dark = R() < 0.5;
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.5, dark ? `rgba(80,45,15,${a})` : `rgba(255,235,200,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x0, yy - 200, w, 400);
  }
  // 木目（縦に流れる細い線）
  const lines = 26 + Math.floor(R() * 16);
  for (let k = 0; k < lines; k++) {
    let gx = x0 + R() * w;
    const amp = 1 + R() * 4;
    const fr = 0.004 + R() * 0.01;
    const ph = R() * 6.28;
    const drift = (R() - 0.5) * 0.02;
    g.strokeStyle = `rgba(${80 + R() * 30},${50 + R() * 20},${25 + R() * 10},${0.03 + R() * 0.1})`;
    g.lineWidth = 0.6 + R() * 1.8;
    g.beginPath();
    for (let y = y0 - 10; y <= y0 + len + 10; y += 16) {
      const x = gx + Math.sin(y * fr + ph) * amp + (y - y0) * drift;
      if (y === y0 - 10) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // ときどき「板目」の山形模様
  if (R() < 0.55) {
    const cx = x0 + w * (0.3 + R() * 0.4);
    const cy = y0 + len * (0.2 + R() * 0.6);
    for (let k = 0; k < 7; k++) {
      const rw = 6 + k * 5 + R() * 3;
      const rh = 60 + k * 38 + R() * 20;
      g.strokeStyle = `rgba(95,58,28,${0.05 + R() * 0.06})`;
      g.lineWidth = 1 + R() * 1.4;
      g.beginPath();
      g.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.restore();
  // 継ぎ目
  g.fillStyle = 'rgba(60,38,20,0.45)';
  g.fillRect(x0, y0, 2, len);
  g.fillRect(x0, y0, w, 2);
  g.fillStyle = 'rgba(255,235,210,0.12)';
  g.fillRect(x0 + 2, y0, 1.5, len);
  g.fillRect(x0, y0 + 2, w, 1.5);
}

// 壁紙（細かい織り目のような凹凸）
export function wallpaper() {
  const S = 512;
  const c = mk(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#efe8dc';
  g.fillRect(0, 0, S, S);
  const R = makeRng(21);
  for (let i = 0; i < 2600; i++) {
    const x = R() * S;
    const y = R() * S;
    const a = 0.025 + R() * 0.05;
    g.fillStyle = R() < 0.5 ? `rgba(120,100,80,${a})` : `rgba(255,255,255,${a * 1.4})`;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      g.beginPath();
      g.ellipse(x + dx, y + dy, 1 + R() * 3, 1 + R() * 2, R() * 3, 0, 6.29);
      g.fill();
    }
  }
  addNoise(g, S, S, 9, 3);
  return toTex(c);
}

// ジョイントマットの細かいシボ（凹凸）
export function foamBump() {
  const S = 256;
  const c = mk(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  const R = makeRng(33);
  for (let i = 0; i < 1400; i++) {
    const x = R() * S;
    const y = R() * S;
    const r = 1.2 + R() * 2.4;
    const v = R() < 0.6 ? 170 : 70;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, `rgba(${v},${v},${v},0.55)`);
      gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = gr;
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  return toTex(c, false);
}

// 駒の木目（塗りの下にうっすら見える縦の筋）
export function pawnGrain() {
  const W = 256;
  const H = 512;
  const c = mk(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  const R = makeRng(44);
  for (let k = 0; k < 70; k++) {
    const x = R() * W;
    const amp = 2 + R() * 6;
    const ph = R() * 6;
    g.strokeStyle = `rgba(90,30,20,${0.04 + R() * 0.09})`;
    g.lineWidth = 0.8 + R() * 2.5;
    g.beginPath();
    for (let y = 0; y <= H; y += 8) {
      const xx = x + Math.sin(y * 0.02 + ph) * amp;
      if (y === 0) g.moveTo(xx, y);
      else g.lineTo(xx, y);
    }
    g.stroke();
  }
  addNoise(g, W, H, 6, 9);
  return toTex(c);
}

// 接地の柔らかい影
export function softShadow() {
  const S = 128;
  const c = mk(S, S);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(0,0,0,1)');
  gr.addColorStop(0.35, 'rgba(0,0,0,0.75)');
  gr.addColorStop(0.7, 'rgba(0,0,0,0.25)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  return t;
}

// 鉢の素焼きの質感
export function terracotta() {
  const S = 256;
  const c = mk(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#b5673f';
  g.fillRect(0, 0, S, S);
  const R = makeRng(55);
  for (let i = 0; i < 900; i++) {
    const x = R() * S;
    const y = R() * S;
    g.fillStyle = R() < 0.5 ? `rgba(90,40,20,${0.05 + R() * 0.08})` : `rgba(235,170,120,${0.05 + R() * 0.08})`;
    g.beginPath();
    g.arc(x, y, 1 + R() * 5, 0, 6.29);
    g.fill();
  }
  addNoise(g, S, S, 16, 6);
  return toTex(c);
}

// 土
export function soil() {
  const S = 256;
  const c = mk(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#4a3324';
  g.fillRect(0, 0, S, S);
  const R = makeRng(66);
  for (let i = 0; i < 2500; i++) {
    const x = R() * S;
    const y = R() * S;
    const r = 0.8 + R() * 2.6;
    const t = R();
    g.fillStyle = t < 0.45 ? `rgba(30,18,10,0.5)` : t < 0.9 ? `rgba(110,80,55,0.45)` : `rgba(225,220,205,0.8)`;
    g.beginPath();
    g.arc(x, y, r, 0, 6.29);
    g.fill();
  }
  addNoise(g, S, S, 20, 7);
  return toTex(c);
}

// レースカーテン（細かい織りの透ける布）
export function lace() {
  const S = 256;
  const c = mk(S, S);
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 3) {
    g.fillStyle = `rgba(255,255,255,${x % 6 === 0 ? 0.18 : 0.08})`;
    g.fillRect(x, 0, 1, S);
  }
  for (let y = 0; y < S; y += 4) {
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(0, y, S, 1);
  }
  return toTex(c);
}

// 布（ドレープの織り目）
export function fabric(base) {
  const S = 256;
  const c = mk(S, S);
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    g.fillStyle = `rgba(0,0,0,${y % 4 === 0 ? 0.04 : 0.0})`;
    g.fillRect(0, y, S, 1);
  }
  for (let x = 0; x < S; x += 2) {
    g.fillStyle = `rgba(255,255,255,${x % 4 === 0 ? 0.04 : 0.0})`;
    g.fillRect(x, 0, 1, S);
  }
  addNoise(g, S, S, 12, 8);
  return toTex(c);
}

// 窓の外の景色（晴れ）。上が空、下に街並みと木々。
export function outsideView() {
  const W = 4096;
  const H = 1024;
  const c = mk(W, H);
  const g = c.getContext('2d');
  const R = makeRng(77);
  const hz = H * 0.55; // 地平線
  const sky = g.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#3f86d6');
  sky.addColorStop(0.55, '#7db4e6');
  sky.addColorStop(1, '#d6e7f2');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, hz + 4);
  // 遠くの山
  g.fillStyle = 'rgba(120,150,180,0.55)';
  g.beginPath();
  g.moveTo(0, hz);
  for (let x = 0; x <= W; x += 32) {
    const y = hz - 18 - 26 * (0.5 + 0.5 * Math.sin(x * 0.0021 + 1)) - 14 * Math.sin(x * 0.0067 + 2);
    g.lineTo(x, y);
  }
  g.lineTo(W, hz + 10);
  g.lineTo(0, hz + 10);
  g.fill();
  // 地面のベース
  const gr = g.createLinearGradient(0, hz, 0, H);
  gr.addColorStop(0, '#9aa79a');
  gr.addColorStop(0.3, '#7f9a72');
  gr.addColorStop(1, '#4f7a3e');
  g.fillStyle = gr;
  g.fillRect(0, hz, W, H - hz);
  // 街並み（家と建物）
  const roofs = ['#5b6670', '#7a4e3c', '#4c5f7a', '#8a8a86', '#6b4a3a', '#3f4d5c'];
  const walls = ['#e9e4da', '#d9d2c4', '#f2efe8', '#cfc6b6', '#e4dccf', '#c9ced2'];
  for (let row = 0; row < 3; row++) {
    const base = hz + 8 + row * 46;
    const sc = 0.6 + row * 0.35;
    let x = -20 + R() * 30;
    while (x < W + 40) {
      const bw = (40 + R() * 70) * sc;
      const tall = R() < 0.12;
      const bh = (tall ? 70 + R() * 60 : 22 + R() * 18) * sc;
      g.fillStyle = walls[Math.floor(R() * walls.length)];
      g.fillRect(x, base - bh, bw, bh + 30 * sc);
      // 窓（小さな四角い窓。光の反射）
      g.fillStyle = 'rgba(90,110,130,0.55)';
      const nwx = Math.max(1, Math.floor(bw / (14 * sc)));
      const nwy = Math.max(1, Math.floor(bh / (16 * sc)));
      for (let a = 0; a < nwx; a++) for (let b = 0; b < nwy; b++) {
        if (R() < 0.35) continue;
        g.fillRect(x + 4 * sc + a * 14 * sc, base - bh + 5 * sc + b * 16 * sc, 6 * sc, 7 * sc);
      }
      if (!tall) {
        g.fillStyle = roofs[Math.floor(R() * roofs.length)];
        g.beginPath();
        g.moveTo(x - 4 * sc, base - bh);
        g.lineTo(x + bw * 0.5, base - bh - (12 + R() * 10) * sc);
        g.lineTo(x + bw + 4 * sc, base - bh);
        g.closePath();
        g.fill();
      }
      x += bw + (2 + R() * 18) * sc;
    }
    // 木々の帯
    for (let k = 0; k < 140; k++) {
      const tx = R() * W;
      const ty = base + 10 * sc + R() * 20 * sc;
      const tr = (8 + R() * 16) * sc;
      const col = ['#3f6b35', '#4d7d3c', '#5e8c45', '#36602f'][Math.floor(R() * 4)];
      g.fillStyle = col;
      g.beginPath();
      g.arc(tx, ty, tr, 0, 6.29);
      g.fill();
    }
  }
  // 手前の公園の木々（小さな葉のかたまりを重ねた樹冠）
  const shades = ['#24461f', '#2f5a2a', '#3d6e33', '#4f8240', '#62954c', '#79aa5c'];
  for (let k = 0; k < 260; k++) {
    const tx = R() * W;
    const ty = hz + 190 + R() * (H - hz - 170);
    const tr = 18 + R() * 34;
    for (let q = 0; q < 26; q++) {
      const a = R() * Math.PI * 2;
      const rr = Math.sqrt(R()) * tr;
      const x = tx + Math.cos(a) * rr;
      const y = ty + Math.sin(a) * rr * 0.85;
      const lit = ((tx - x) * -0.4 + (ty - y) * 1.0) / tr; // 右上が明るい
      const idx = Math.max(0, Math.min(5, Math.round(2.4 + lit * 1.6 + (R() - 0.5) * 1.4)));
      g.fillStyle = shades[idx];
      g.beginPath();
      g.ellipse(x, y, tr * (0.18 + R() * 0.16), tr * (0.14 + R() * 0.12), R() * 3, 0, 6.29);
      g.fill();
    }
  }
  addNoise(g, W, H, 6, 12);
  return { canvas: c, texture: toTex(c), horizon: hz / H };
}

// 曇りの日の景色（晴れの絵を元に、色を抜いて雲で覆う）
export function overcastView(sunnyCanvas, horizon) {
  const W = sunnyCanvas.width;
  const H = sunnyCanvas.height;
  const c = mk(W, H);
  const g = c.getContext('2d');
  g.drawImage(sunnyCanvas, 0, 0);
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
    d[i] = (l * 0.7 + d[i] * 0.3) * 0.78 + 12;
    d[i + 1] = (l * 0.7 + d[i + 1] * 0.3) * 0.8 + 14;
    d[i + 2] = (l * 0.7 + d[i + 2] * 0.3) * 0.84 + 20;
  }
  g.putImageData(img, 0, 0);
  const hz = H * horizon;
  const sky = g.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#9aa3ad');
  sky.addColorStop(1, '#c7ccd1');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, hz - 30);
  const R = makeRng(88);
  for (let i = 0; i < 260; i++) {
    const x = R() * W;
    const y = R() * (hz - 20);
    const r = 60 + R() * 160;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const v = 150 + R() * 60;
    gr.addColorStop(0, `rgba(${v},${v + 3},${v + 8},0.35)`);
    gr.addColorStop(1, `rgba(${v},${v + 3},${v + 8},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const hzg = g.createLinearGradient(0, hz - 60, 0, hz + 10);
  hzg.addColorStop(0, 'rgba(199,204,209,1)');
  hzg.addColorStop(1, 'rgba(199,204,209,0)');
  g.fillStyle = hzg;
  g.fillRect(0, hz - 60, W, 70);
  return toTex(c);
}

// 夏雲（もくもく）
export function cloud(seed) {
  const W = 512;
  const H = 256;
  const c = mk(W, H);
  const g = c.getContext('2d');
  const R = makeRng(seed);
  for (let i = 0; i < 40; i++) {
    const x = W * (0.15 + R() * 0.7);
    const t = Math.abs(x / W - 0.5) * 2;
    const y = H * (0.62 - (1 - t) * 0.3 * R());
    const r = (40 + R() * 70) * (1 - t * 0.5);
    const gr = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.6, 'rgba(250,252,255,0.6)');
    gr.addColorStop(1, 'rgba(240,245,252,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 雲の底のかげり
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, H * 0.45, 0, H * 0.85);
  sh.addColorStop(0, 'rgba(160,175,195,0)');
  sh.addColorStop(1, 'rgba(160,175,195,0.55)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 窓の外の木（葉のかたまり）
export function treeFoliage(seed) {
  const W = 512;
  const H = 1024;
  const c = mk(W, H);
  const g = c.getContext('2d');
  const R = makeRng(seed);
  // 幹と枝
  g.strokeStyle = '#5a4434';
  g.lineCap = 'round';
  const branch = (x, y, ang, len, w, depth) => {
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo((x + x2) / 2 + (R() - 0.5) * 20, (y + y2) / 2, x2, y2);
    g.stroke();
    if (depth > 0) {
      branch(x2, y2, ang - 0.4 - R() * 0.3, len * 0.72, w * 0.65, depth - 1);
      branch(x2, y2, ang + 0.35 + R() * 0.3, len * 0.7, w * 0.65, depth - 1);
    }
  };
  branch(W * 0.5, H, -Math.PI / 2, 300, 34, 4);
  // 葉
  const greens = ['#2e5b28', '#3b6e31', '#4b823c', '#5c9447', '#6ea552'];
  for (let i = 0; i < 1600; i++) {
    const a = R() * Math.PI * 2;
    const rr = Math.sqrt(R());
    const x = W * 0.5 + Math.cos(a) * rr * W * 0.46;
    const y = H * 0.36 + Math.sin(a) * rr * H * 0.3;
    const lit = (W * 0.5 - x) * -0.003 + (H * 0.36 - y) * 0.003;
    const idx = Math.max(0, Math.min(4, Math.floor(2 + lit * 2 + (R() - 0.5) * 2.2)));
    g.fillStyle = greens[idx];
    g.beginPath();
    g.ellipse(x, y, 6 + R() * 10, 4 + R() * 6, R() * 3, 0, 6.29);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ちょうの はね（モンシロチョウ）
export function butterflyWing() {
  const S = 256;
  const c = mk(S, S);
  const g = c.getContext('2d');
  // 前ばね（上）
  g.fillStyle = '#f7f6ef';
  g.beginPath();
  g.moveTo(8, 128);
  g.bezierCurveTo(40, 30, 180, 4, 236, 30);
  g.bezierCurveTo(250, 70, 220, 120, 150, 132);
  g.closePath();
  g.fill();
  // 後ろばね
  g.beginPath();
  g.moveTo(8, 132);
  g.bezierCurveTo(70, 130, 170, 140, 190, 180);
  g.bezierCurveTo(200, 230, 120, 250, 60, 220);
  g.bezierCurveTo(30, 200, 14, 170, 8, 132);
  g.fill();
  // 先端の黒、斑点
  g.fillStyle = 'rgba(55,55,60,0.85)';
  g.beginPath();
  g.moveTo(190, 14);
  g.bezierCurveTo(225, 14, 248, 40, 240, 62);
  g.bezierCurveTo(222, 52, 200, 36, 190, 14);
  g.fill();
  g.beginPath();
  g.arc(160, 82, 11, 0, 6.29);
  g.fill();
  g.beginPath();
  g.arc(130, 170, 7, 0, 6.29);
  g.fill();
  // 付け根のうす黒
  const gr = g.createRadialGradient(8, 130, 0, 8, 130, 70);
  gr.addColorStop(0, 'rgba(90,95,100,0.6)');
  gr.addColorStop(1, 'rgba(90,95,100,0)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  // 翅脈
  g.strokeStyle = 'rgba(150,150,140,0.35)';
  g.lineWidth = 1.2;
  for (let k = 0; k < 7; k++) {
    g.beginPath();
    g.moveTo(10, 130);
    const a = -0.9 + k * 0.32;
    g.quadraticCurveTo(80, 130 + Math.sin(a) * 60, 10 + Math.cos(a) * 200, 130 + Math.sin(a) * 120);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 光の中のほこり（点スプライト）
export function dotSprite() {
  const S = 64;
  const c = mk(S, S);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,250,235,0.6)');
  gr.addColorStop(1, 'rgba(255,245,220,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}
