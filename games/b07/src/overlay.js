// 画面の上に重ねる2D：さわったところの波紋と、「おしてね」の手（絵だけ）
export class Overlay {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.ripples = [];
    this.hint = { on: false, a: 0, t: 0, x: 0, y: 0 };
    this.hand = this.makeHand();
    this.onPress = null;
    this.resize();
  }

  resize() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = d;
    this.c.width = Math.round(window.innerWidth * d);
    this.c.height = Math.round(window.innerHeight * d);
  }

  // 人さし指をのばした手（白く、やわらかい影つき）
  makeHand() {
    const W = 220;
    const H = 280;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const shape = () => {
      g.beginPath();
      // 人さし指
      g.moveTo(62, 40);
      g.bezierCurveTo(62, 14, 102, 14, 102, 40);
      g.lineTo(104, 128);
      // 曲げた指（こぶし）
      g.bezierCurveTo(108, 108, 140, 108, 142, 132);
      g.bezierCurveTo(148, 116, 176, 120, 176, 144);
      g.bezierCurveTo(186, 134, 206, 144, 202, 170);
      // 手のひら・手首
      g.bezierCurveTo(204, 214, 188, 246, 160, 262);
      g.lineTo(96, 266);
      g.bezierCurveTo(66, 246, 44, 214, 36, 180);
      // 親指
      g.bezierCurveTo(26, 150, 18, 128, 30, 120);
      g.bezierCurveTo(44, 112, 58, 132, 62, 146);
      g.closePath();
    };
    g.save();
    g.shadowColor = 'rgba(40,30,20,0.35)';
    g.shadowBlur = 16;
    g.shadowOffsetY = 6;
    shape();
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#fffaf4');
    gr.addColorStop(1, '#f1e4d8');
    g.fillStyle = gr;
    g.fill();
    g.restore();
    shape();
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(150,120,100,0.55)';
    g.stroke();
    // 指の線・爪
    g.strokeStyle = 'rgba(150,120,100,0.4)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(142, 132);
    g.quadraticCurveTo(140, 152, 132, 160);
    g.moveTo(176, 144);
    g.quadraticCurveTo(174, 164, 166, 172);
    g.moveTo(68, 88);
    g.quadraticCurveTo(82, 92, 98, 88);
    g.stroke();
    g.fillStyle = 'rgba(240,200,190,0.55)';
    g.beginPath();
    g.ellipse(82, 36, 12, 15, 0, 0, Math.PI * 2);
    g.fill();
    return { canvas: c, tipX: 82, tipY: 22, W, H };
  }

  ripple(x, y, big = false) {
    this.ripples.push({ x, y, t: 0, big });
  }

  showHint(x, y) {
    this.hint.x = x;
    this.hint.y = y;
    if (!this.hint.on) {
      this.hint.on = true;
      this.hint.t = 0;
    }
  }

  hideHint() {
    this.hint.on = false;
  }

  // 時間を進める（押すタイミングの判定もここ）
  update(dt) {
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].t += dt;
      if (this.ripples[i].t >= 0.6) this.ripples.splice(i, 1);
    }
    const h = this.hint;
    h.a += ((h.on ? 1 : 0) - h.a) * Math.min(1, dt * (h.on ? 3 : 8));
    if (h.on) {
      h.t += dt;
      const ph = (h.t % 1.5) / 1.5;
      if (h.prevPh !== undefined && h.prevPh < 0.47 && ph >= 0.47) {
        this.ripple(h.x, h.y);
        if (this.onPress) this.onPress();
      }
      h.prevPh = ph;
    } else {
      h.prevPh = undefined;
    }
  }

  draw() {
    const g = this.g;
    const d = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.c.width, this.c.height);
    g.setTransform(d, 0, 0, d, 0, 0);
    const minDim = Math.min(window.innerWidth, window.innerHeight);
    // 波紋
    for (const r of this.ripples) {
      const k = r.t / 0.6;
      const rad = minDim * (r.big ? 0.03 + 0.12 * k : 0.02 + 0.07 * k);
      g.beginPath();
      g.arc(r.x, r.y, rad, 0, Math.PI * 2);
      g.strokeStyle = `rgba(255,255,255,${0.75 * (1 - k)})`;
      g.lineWidth = minDim * 0.008 * (1 - k * 0.5);
      g.stroke();
      g.beginPath();
      g.arc(r.x, r.y, rad * 0.55, 0, Math.PI * 2);
      g.fillStyle = `rgba(255,250,235,${0.25 * (1 - k)})`;
      g.fill();
    }
    // 手のヒント
    const h = this.hint;
    if (h.a > 0.01) {
      const ph = (h.t % 1.5) / 1.5;
      // 近づく → 押す → はなれる
      let press = 0;
      if (ph > 0.35 && ph < 0.6) press = Math.sin(((ph - 0.35) / 0.25) * Math.PI);
      const lift = ph < 0.35 ? 1 - ph / 0.35 : ph > 0.6 ? (ph - 0.6) / 0.4 : 0;
      const hand = this.hand;
      const sc = (minDim * 0.2) / hand.H;
      const s = sc * (1 - press * 0.08);
      const ox = h.x + minDim * 0.03 * lift;
      const oy = h.y + minDim * 0.05 * lift + press * minDim * 0.004;
      g.save();
      g.globalAlpha = h.a * 0.92;
      g.translate(ox, oy);
      g.rotate(-0.28);
      g.scale(s, s);
      g.drawImage(hand.canvas, -hand.tipX, -hand.tipY);
      g.restore();
    }
  }
}
