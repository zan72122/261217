/* d03 util: 共通ヘルパ */
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // 乱数（URL ?seed= で固定可能）
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const params = new URLSearchParams(location.search);
  G.params = params;
  const seedParam = params.get('seed');
  G.rand = seedParam ? mulberry32(parseInt(seedParam, 10) || 1) : Math.random;
  G.rnd = (a, b) => a + (b - a) * G.rand();
  G.rndi = (a, b) => Math.floor(G.rnd(a, b + 1));
  G.pick = (arr) => arr[Math.floor(G.rand() * arr.length)];

  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smooth = (e0, e1, x) => {
    const t = G.clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  G.easeOutCubic = (t) => 1 - Math.pow(1 - G.clamp(t, 0, 1), 3);
  G.easeInCubic = (t) => Math.pow(G.clamp(t, 0, 1), 3);
  G.easeInOut = (t) => { t = G.clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  G.easeOutBack = (t) => { t = G.clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  G.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  // 指数的に目標へ近づける（フレームレート非依存）
  G.approach = (cur, target, rate, dt) => target + (cur - target) * Math.exp(-rate * dt);

  G.makeCanvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  // 角丸矩形パス
  G.roundRect = (ctx, x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };
})();
