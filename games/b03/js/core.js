// 共通：キャンバス・仮想座標・便利関数
(function () {
  'use strict';
  const B = (window.B = {});
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  B.canvas = canvas;
  B.ctx = ctx;

  // 仮想座標：高さ 1000 固定、幅は画面比で可変
  B.V = 1000;
  B.HZ = 560;          // 地平線（遠景の地面の始まり）
  B.FRONT = 860;       // ならんでジャンプする足もとの高さ
  B.TREE_BASE = 745;   // 木の根もと
  B.t = 0;

  B.rand = (a, b) => a + Math.random() * (b - a);
  B.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  B.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  B.lerp = (a, b, t) => a + (b - a) * t;
  B.smooth = (t) => t * t * (3 - 2 * t);
  B.easeOut = (t) => 1 - Math.pow(1 - t, 3);
  // 奥行きによる見かけの大きさ（地平線 0.3 → 最前列 1.0）
  B.ds = (y) => 0.3 + 0.7 * (y - B.HZ) / (B.FRONT - B.HZ);

  // 決まった並びの乱数（画面サイズが変わっても木の形が同じになるように）
  B.seeded = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  B.makeCanvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  // 仮想座標で描ける画面サイズのオフスクリーン
  B.layer = function () {
    const c = B.makeCanvas(canvas.width, canvas.height);
    const g = c.getContext('2d');
    g.setTransform(B.px, 0, 0, B.px, 0, 0);
    return { c, g };
  };

  B.onResize = [];
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth, H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    B.dpr = dpr; B.W = W; B.H = H;
    B.s = H / B.V;
    B.px = B.s * dpr;            // 仮想1単位あたりの実ピクセル
    B.VW = W / B.s;
    B.cx = B.VW / 2;
    const L = (B.L = {});
    L.spacing = B.clamp((B.VW - 110) / 4.4, 72, 165);
    L.cs = B.clamp(L.spacing / 150, 0.52, 1.0);   // 人物の大きさ
    L.ws = B.clamp(L.cs * 1.2, 0.62, 1);       // 小物（どんぐり・ハト）の大きさ
    L.canopyRX = Math.max(B.VW * 0.5, 420);
    L.canopyRX = Math.min(L.canopyRX, 860);
    L.canopyCY = 285;
    B.onResize.forEach((f) => f());
  }
  B.resize = resize;
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(resize, 120);
  });

  // 仮想座標 → 実描画
  B.view = function (ox, oy) {
    ctx.setTransform(B.px, 0, 0, B.px, (ox || 0) * B.px, (oy || 0) * B.px);
  };

  // 画面座標（CSS px）→ 仮想座標
  B.toVirtual = function (clientX, clientY) {
    return { x: clientX / B.s, y: clientY / B.s };
  };
})();
