/* d03 main: 縁まで水を張ったコップに 1円玉を落としつづける。
   表面張力で水が盛り上がり、限界の1枚で決壊して机じゅう水びたし。痕跡は残り、また育てなおせる。 */
(function () {
  'use strict';
  const G = window.G, A = G.audio, ART = G.art;
  const TAU = Math.PI * 2;
  const CR = 26;          // 1円玉の半径（ワールド px）
  const GRAV = 1650;      // コインの重力
  const DGRAV = 1500;     // しずくの重力
  const NB = 9;           // コップの底の山のビン数
  const NS = 72;          // ドームの輪郭の分割数
  const MARGIN = 90;
  const FALLN = 48;       // テーブル手前の滝のバケツ数

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  let cssW = 0, cssH = 0, dpr = 1, S = 1, VW = 1100, VH = 840;
  let dprScale = 1;          // 重いときに下げる内部解像度の係数
  const perf = { acc: 0, n: 0, t: 0, drops: 0 };
  const L = {};
  let bgCan = null, water = null, pileCan = null, pileCtx = null, pileRect = null;
  let coinSpr = null, rainbowCan = null, pileRes = 1;
  let ring = [];
  const fallAcc = new Float32Array(FALLN), fallRate = new Float32Array(FALLN);

  const st = {
    t: 0,
    level: 0.972,
    domeN: 0,
    limit: 10,
    dome: { h: 0, v: 0, s: 0, sv: 0, ripple: 0, scare: 0, tremor: 0, bulge: 0 },
    domePts: new Float32Array((NS + 1) * 2),
    surfTilt: 0, surfTiltV: 0,
    burst: null,
    burstCount: 0,
    coins: [], sinkers: [], drops: [], rings: [], glassRings: [], sparkles: [], bubbles: [], seeps: [], floaters: [], streaks: [],
    heap: new Float32Array(NB),
    pile: [],
    cam: { zoom: 1, shake: 0, sx: 0, sy: 0 },
    rainbow: 0,
    vignette: 0,
    idle: 0, interacted: false,
    hint: { a: 0, t: 0 },
    intro: { t: 0, done: false },
    pointers: new Map(),
    pit: { x: 0, y: 0, a: 0, mode: 'rest', phase: '', t: 0, pouring: 0, fx: 0, fy: 0, fa: 0, tx: 0, ty: 0, glow: 0 },
    boat: { x: 0, y: 0, vx: 0, vy: 0, rot: 0, drag: null, tx: 0, ty: 0 },
    dishLift: 0,
    dripT: 0,
    fullFlash: 0,
    lastFlowLevel: 0,
    flash: 0,
    shock: [],
  };

  /* ================= レイアウト ================= */
  function layout() {
    cssW = window.innerWidth; cssH = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1) * dprScale;
    S = Math.min(cssW / 1100, cssH / 840);
    VW = cssW / S; VH = cssH / S;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const front = VH - 84;
    const back = front - 330;
    L.VW = VW; L.VH = VH;
    L.tableBackY = back; L.tableFrontY = front; L.apronH = 30;
    const cx = VW * 0.5 - 10;
    const baseY = back + 206;
    const Hg = 288;
    L.glass = { cx, baseY, Hg, rimY: baseY - Hg, Rt: 96, Rb: 78, kT: 0.24, kB: 0.3, wall: 7, botTh: 24 };
    L.glass.innerBottomY = baseY - L.glass.botTh;
    L.win = { x: cx - 452, y: back - 356, w: 270, h: 246 };
    L.pitRest = { x: cx - 318, y: back + 150 };
    L.dish = { x: cx + 262, y: back + 252 };
    L.boatRest = { x: cx + 402, y: back + 296 };
  }

  function buildGraphics() {
    const g = L.glass;
    bgCan = ART.renderBackground(L, S * dpr, MARGIN);
    coinSpr = ART.coinSprite(CR * S * dpr * 1.25);
    rainbowCan = ART.rainbowCanvas(390, S * dpr * 0.8);
    // コップの底の山（オフスクリーン）
    pileRes = S * dpr * 1.2;
    pileRect = { x: g.cx - g.Rb - 8, y: g.rimY - 20, w: (g.Rb + 8) * 2, h: g.baseY + 12 - (g.rimY - 20) };
    pileCan = G.makeCanvas(pileRect.w * pileRes, pileRect.h * pileRes);
    pileCtx = pileCan.getContext('2d');
    for (const p of st.pile) drawPileCoin(p);
  }

  function buildWorld() {
    const g = L.glass;
    st.pile.length = 0;
    st.heap.fill(0);
    buildGraphics();
    // テーブルの水
    const tw = VW + 80;
    const nx = 200;
    const cw = tw / nx;
    const ny = Math.round((L.tableFrontY - L.tableBackY) / (cw * 0.42));
    water = new G.TableWater({ x0: -40, y0: L.tableBackY, w: tw, h: L.tableFrontY - L.tableBackY, nx, ny });
    const avoid = [
      { x: g.cx, y: g.baseY, rx: g.Rb + 30, ry: (g.Rb + 30) * g.kB + 10 },
      { x: L.dish.x, y: L.dish.y, rx: 80, ry: 26 },
    ];
    const seed = G.params.get('seed');
    let s = seed ? parseInt(seed, 10) * 31 + 5 : Math.floor(Math.random() * 1e9);
    const r = function () { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    water.genTerrain(r, avoid);
    water.addBlockEllipse(g.cx, g.baseY, g.Rb + 2, (g.Rb + 2) * g.kB + 1);
    water.addBlockEllipse(L.dish.x, L.dish.y + 2, 62, 15);
    ring = water.ringCells(g.cx, g.baseY, g.Rb + 2, (g.Rb + 2) * g.kB + 1, 0.22);
    // ぬれた机に映る窓
    const w = L.win, back = L.tableBackY, front = L.tableFrontY;
    water.setReflection(function (x, y) {
      const depth = (y - back) / (front - back);
      let v = 0.22 * Math.pow(1 - depth, 2);
      const ry0 = back + (back - (w.y + w.h)) * 0.42, ry1 = back + (back - w.y) * 0.42;
      // ふちをぼかした やわらかい映りこみ（かたい四角に見えないように）
      const fx = G.clamp((x - w.x) / 26, 0, 1) * G.clamp((w.x + w.w - x) / 26, 0, 1);
      const fy = G.clamp((y - ry0) / 10, 0, 1) * G.clamp((ry1 - y) / 10, 0, 1);
      if (fx > 0 && fy > 0) {
        const mx = G.clamp(1 - Math.abs(x - (w.x + w.w / 2)) / 12, 0, 1);
        const my = G.clamp(1 - Math.abs(y - (ry0 + (ry1 - ry0) * 0.54)) / 5, 0, 1);
        const f = G.smooth(0, 1, fx) * G.smooth(0, 1, fy);
        v += f * 0.42 * (1 - 0.6 * Math.max(mx, my));
      }
      // おひさまのきらり
      const sx = w.x + w.w * 0.74, sy = back + (back - (w.y + w.h * 0.27)) * 0.42;
      const d = Math.hypot((x - sx) / 30, (y - sy) / 12);
      if (d < 1) v += (1 - d) * 0.6;
      return Math.min(1, v);
    });
    // 置きもの
    st.pit.x = L.pitRest.x; st.pit.y = L.pitRest.y; st.pit.a = 0; st.pit.mode = 'rest';
    st.boat.x = L.boatRest.x; st.boat.y = L.boatRest.y;
    st.floaters.length = 0;
  }

  /* ================= カメラ ================= */
  function focus() { return { x: L.glass.cx, y: L.glass.rimY - 20 }; }
  function setCam() {
    const z = st.cam.zoom, f = focus();
    const k = dpr * S;
    ctx.setTransform(k * z, 0, 0, k * z, k * (f.x * (1 - z) + st.cam.sx), k * (f.y * (1 - z) + st.cam.sy));
  }
  function toWorld(clientX, clientY) {
    const z = st.cam.zoom, f = focus();
    return {
      x: (clientX / S - st.cam.sx - f.x * (1 - z)) / z,
      y: (clientY / S - st.cam.sy - f.y * (1 - z)) / z,
    };
  }

  /* ================= コップの形 ================= */
  function gT(y) { const g = L.glass; return G.clamp((g.baseY - y) / g.Hg, 0, 1); }
  function outerHalfW(y) { const g = L.glass; return G.lerp(g.Rb, g.Rt, gT(y)); }
  function innerHalfW(y) { return outerHalfW(y) - L.glass.wall; }
  function kAt(y) { const g = L.glass; return G.lerp(g.kB, g.kT, gT(y)); }
  function waterY() { const g = L.glass; return G.lerp(g.innerBottomY, g.rimY, st.level); }
  function isFull() { return st.level >= 0.999; }
  function domeVisible() { return isFull() || (st.burst && st.burst.popped && st.dome.h > 1); }

  function domeTarget(n) { return n <= 0 ? 0 : 14 + 190 * (1 - Math.exp(-n / 7.5)); }

  // ドームの輪郭：ふちで止まり、下のほうがふくらんで縁からはみ出す「ありえない」水の玉
  function computeDome() {
    const g = L.glass, d = st.dome, pts = st.domePts;
    const R0 = g.Rt - 1.5;
    const h = Math.max(0, d.h);
    const tgt = domeTarget(st.domeN);
    const squash = G.clamp((tgt - h) / Math.max(60, h + 40), -0.3, 0.3) * 0.55;
    const e = 2.3;
    const t = st.t;
    for (let s = 0; s <= NS; s++) {
      const th = Math.PI * s / NS;
      const c = -Math.cos(th), uy = Math.sin(th);
      const f = Math.sqrt(Math.max(0, 1 - Math.pow(uy, e)));
      const q = uy / 0.3;
      const bul = 1 + d.bulge * q * Math.exp(1 - q) + squash * uy;
      let x = g.cx + Math.sign(c) * R0 * f * bul + d.s * uy * uy;
      let y = g.rimY - h * uy;
      y += d.ripple * Math.sin(th * 9 - t * 16) * uy * 0.6;
      y += d.tremor * Math.sin(th * 9 + t * 53) * uy * 0.55;
      x += d.tremor * 0.6 * Math.sin(th * 7 - t * 47) * uy;
      pts[s * 2] = x; pts[s * 2 + 1] = y;
    }
  }

  // 落ちてきたコインが水面に当たる高さ
  function surfaceYAt(x) {
    const g = L.glass;
    if (!isFull() || st.dome.h < 3) return waterY();
    const pts = st.domePts;
    let best = g.rimY;
    for (let i = 0; i < NS; i++) {
      const x0 = pts[i * 2], x1 = pts[i * 2 + 2];
      if ((x >= x0 && x <= x1) || (x >= x1 && x <= x0)) {
        const tt = (x - x0) / ((x1 - x0) || 1);
        const y = pts[i * 2 + 1] + (pts[i * 2 + 3] - pts[i * 2 + 1]) * tt;
        if (y < best) best = y;
      }
    }
    return best;
  }

  /* ================= 底の山 ================= */
  function pileSpot(x) {
    const g = L.glass;
    const inR = g.Rb - g.wall - CR * 0.85;
    const px = G.clamp(x + G.rnd(-16, 16), g.cx - inR, g.cx + inR);
    const bin = G.clamp(Math.floor((px - (g.cx - inR)) / (2 * inR) * NB), 0, NB - 1);
    const ratio = G.rnd(0.27, 0.36);
    const depthJ = G.rnd(-0.55, 0.45) * (g.Rb - g.wall) * g.kB * 0.75;
    const y = g.innerBottomY + depthJ - st.heap[bin] - 3;
    const maxH = g.Hg * 0.45;
    st.heap[bin] = Math.min(maxH, st.heap[bin] + 2.3);
    for (let k = 0; k < NB - 1; k++) {
      const dd = st.heap[k] - st.heap[k + 1];
      if (Math.abs(dd) > 7) { const m = dd * 0.25; st.heap[k] -= m; st.heap[k + 1] += m; }
    }
    return { x: px, y, ratio, rot: G.rnd(-0.28, 0.28) };
  }
  function drawPileCoin(p) {
    const k = pileRes;
    pileCtx.setTransform(k, 0, 0, k, -pileRect.x * k, -pileRect.y * k);
    ART.drawCoinLying(pileCtx, coinSpr, p.x, p.y, CR, p.ratio, p.rot, 2.6);
  }

  /* ================= コイン ================= */
  function activeCoins() { return st.coins.length; }

  function launchCoin(x, y) {
    if (activeCoins() >= 12) { addSparkle(x, y, 10); return; }
    const g = L.glass;
    const tx = g.cx + G.rnd(-1, 1) * (g.Rt - g.wall - CR - 4) * 0.75;
    const ty = surfaceYAt(tx);
    const overGlass = Math.abs(x - g.cx) < g.Rt + 30 && y < ty - 20;
    const apex = Math.min(y, ty) - (overGlass ? 34 : G.rnd(80, 120));
    const vy = -Math.sqrt(2 * GRAV * Math.max(1, y - apex));
    const t1 = -vy / GRAV;
    const t2 = Math.sqrt(2 * Math.max(1, ty - apex) / GRAV);
    const T = t1 + t2;
    st.coins.push({
      x, y, vx: (tx - x) / T, vy,
      rot: G.rnd(-0.6, 0.6), rotV: G.rnd(-4, 4),
      flip: G.rnd(0, TAU), flipV: G.rnd(9, 15) * (G.rand() < 0.5 ? -1 : 1),
      age: 0,
    });
    A.coinSpawn();
    addSparkle(x, y, 12);
  }

  function updateCoins(dt) {
    const g = L.glass;
    for (let i = st.coins.length - 1; i >= 0; i--) {
      const c = st.coins[i];
      c.vy += GRAV * dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      c.rot += c.rotV * dt; c.flip += c.flipV * dt; c.age += dt;
      if (c.vy > 0 && Math.abs(c.x - g.cx) < g.Rt - 4) {
        const sy = surfaceYAt(c.x);
        if (c.y >= sy) { st.coins.splice(i, 1); enterWater(c, sy); continue; }
      }
      if (c.y > g.baseY + 60 || c.age > 4) { st.coins.splice(i, 1); }
    }
  }

  function enterWater(c, sy) {
    const g = L.glass;
    const tension = G.clamp(st.domeN / 20, 0, 1);
    A.plop(tension);
    st.glassRings.push({ x: c.x, y: sy, r: 4, life: 0 });
    for (let k = 0; k < 5; k++) {
      st.drops.push({ x: c.x, d: g.baseY, z: g.baseY - sy, vx: G.rnd(-70, 70), vd: G.rnd(-10, 10), vz: G.rnd(140, 300), r: G.rnd(1.8, 3.5), life: 0, max: 0.45, inGlass: true });
    }
    for (let k = 0; k < 4; k++) addBubble(c.x + G.rnd(-10, 10), sy + G.rnd(8, 20));
    const b = st.burst;
    if (!isFull()) {
      st.level = Math.min(1, st.level + 0.022);
      st.surfTiltV += (c.x - g.cx) * 0.0015;
      if (st.level >= 0.999) becameFull();
    } else if (!b || !b.popped) {
      st.domeN++;
      domeKick(c.x);
      if (!b) {
        if (st.domeN >= st.limit) startBurst();
        else fakeouts();
      }
    }
    const spot = pileSpot(c.x);
    st.sinkers.push({ x: c.x, y: sy + 3, x0: c.x, spot, t: 0, vy: 60, ph: G.rnd(0, TAU), amp: G.rnd(8, 15), rot: c.rot, ratio: 0.5, y0: sy });
  }

  function updateSinkers(dt) {
    for (let i = st.sinkers.length - 1; i >= 0; i--) {
      const s = st.sinkers[i];
      s.t += dt;
      s.vy = G.approach(s.vy, 210, 3, dt);
      s.y += s.vy * dt;
      const prog = G.clamp((s.y - s.y0) / Math.max(1, s.spot.y - s.y0), 0, 1);
      const sway = s.amp * Math.sin(s.ph + s.t * 6) * (1 - prog);
      s.x = G.lerp(s.x0, s.spot.x, G.easeInOut(prog)) + sway;
      s.ratio = 0.3 + 0.45 * Math.abs(Math.sin(s.t * 3.2 + s.ph)) * (1 - prog * 0.7);
      s.rot = G.lerp(s.rot, s.spot.rot + 0.35 * Math.sin(s.t * 4 + s.ph) * (1 - prog), 0.2);
      if (G.rand() < dt * 2.5) addBubble(s.x + G.rnd(-8, 8), s.y);
      if (s.y >= s.spot.y) {
        st.sinkers.splice(i, 1);
        st.pile.push(s.spot);
        drawPileCoin(s.spot);
        A.clink();
        for (let k = 0; k < 2; k++) addBubble(s.spot.x + G.rnd(-12, 12), s.spot.y - 4);
      }
    }
  }

  function domeKick(x) {
    const d = st.dome, g = L.glass;
    d.v -= 70 + Math.min(70, st.domeN * 3.2);
    d.sv += (x - g.cx) * 2.4;
    d.ripple = Math.min(9, d.ripple + 5);
    A.boing(d.h);
  }

  function fakeouts() {
    const n = st.domeN;
    if (n >= 2 && G.rand() < 0.28) spawnSeep();
    if (n >= 4 && G.rand() < 0.22) { st.dome.scare = 1; A.wobble(); }
  }

  function becameFull() {
    const g = L.glass;
    st.level = 1;
    st.dome.h = 0; st.dome.v = 0;
    st.fullFlash = 1;
    A.full();
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU;
      addSparkle(g.cx + Math.cos(a) * g.Rt * 1.05, g.rimY + Math.sin(a) * g.Rt * g.kT * 1.2, G.rnd(10, 18));
    }
  }

  /* ================= こぼれそうな しずく（フェイント） ================= */
  function spawnSeep() {
    const g = L.glass;
    const side = G.rand() < 0.5 ? -1 : 1;
    st.seeps.push({ side, t: 0, r: 0, y: g.rimY + 2, vy: 0, fall: G.rand() < 0.55, phase: 'grow', trail: g.rimY });
    A.seep();
  }
  function updateSeeps(dt) {
    const g = L.glass;
    for (let i = st.seeps.length - 1; i >= 0; i--) {
      const s = st.seeps[i];
      s.t += dt;
      if (s.phase === 'grow') {
        s.r = 7 * G.easeOutCubic(s.t / 0.45);
        if (s.t > 0.55) { s.phase = s.fall ? 'roll' : 'shrink'; s.t = 0; }
      } else if (s.phase === 'shrink') {
        s.r = 7 * (1 - G.easeInCubic(s.t / 0.3));
        if (s.t > 0.3) st.seeps.splice(i, 1);
      } else if (s.phase === 'roll') {
        s.vy = Math.min(320, s.vy + 600 * dt);
        s.y += s.vy * dt;
        s.r = 6;
        if (s.y >= g.baseY - 3) {
          const x = g.cx + s.side * (g.Rb + 8);
          water.addWater(x, g.baseY + 3, 3.5, 14);
          st.rings.push({ x, y: g.baseY + 3, r: 3, life: 0, max: 0.8 });
          A.drip();
          s.phase = 'dry'; s.t = 0;
        }
      } else if (s.phase === 'dry') {
        if (s.t > 2.5) st.seeps.splice(i, 1);
      }
    }
  }

  /* ================= 決壊 ================= */
  function startBurst() {
    const n = st.domeN;
    const size = G.clamp((n - 3) / 18, 0.28, 1);
    st.burst = { t: 0, n, size, dir: G.rnd(0, TAU), popped: false, injected: 0, total: 2600 + 6200 * size, lock: true, low: 1, sheet: 0 };
    st.dome.scare = 1.4;
    if (window.LYRIA) LYRIA.duck(0.05, 2.0);
    A.burstRise();
  }

  function pop(b) {
    const g = L.glass, d = st.dome;
    b.popped = true;
    A.burst(b.size);
    st.cam.shake = 9 + 14 * b.size;
    computeDome();
    const pts = st.domePts;
    const count = Math.round(110 + 140 * b.size);
    for (let k = 0; k < count; k++) {
      const s = Math.floor(G.rnd(2, NS - 1));
      const px = pts[s * 2], py = pts[s * 2 + 1];
      const ox = (px - g.cx) / g.Rt;
      st.drops.push({
        x: px, d: g.baseY + G.rnd(-1, 1) * g.Rt * g.kB, z: g.baseY - py,
        vx: ox * G.rnd(120, 420) + G.rnd(-80, 80),
        vd: G.rnd(-60, 160),
        vz: G.rnd(120, 560) * (0.65 + 0.55 * b.size),
        r: G.rnd(2.5, 7.5), life: 0, max: 6,
      });
    }
    for (let k = 0; k < 46; k++) {
      const a = G.rnd(0, TAU);
      st.drops.push({
        x: g.cx + Math.cos(a) * g.Rb * 1.05, d: g.baseY + Math.sin(a) * g.Rb * g.kB, z: 3,
        vx: Math.cos(a) * G.rnd(160, 420), vd: Math.sin(a) * G.rnd(60, 180), vz: G.rnd(160, 420),
        r: G.rnd(2, 5), life: 0, max: 6,
      });
    }
    b.low = 0.86 - 0.09 * b.size;
    st.flash = 1;
    const cy = g.rimY - Math.max(30, d.h * 0.5);
    st.shock.push({ x: g.cx, y: cy, r: g.Rt * 0.8, life: 0, max: 0.55, w: 16 });
    st.shock.push({ x: g.cx, y: cy, r: g.Rt * 0.5, life: -0.08, max: 0.6, w: 9 });
    st.domeN = 0;
    d.scare = 0;
    // おさらの1円玉が流される
    const nf = 1 + Math.round(2.4 * b.size);
    for (let k = 0; k < nf; k++) {
      const dir = Math.sign(L.dish.x - g.cx) || 1;
      st.floaters.push({ x: L.dish.x + G.rnd(-30, 30), y: L.dish.y + G.rnd(4, 18), vx: dir * G.rnd(60, 220), vy: G.rnd(-20, 90), rot: G.rnd(-0.4, 0.4), ph: G.rnd(0, TAU), born: st.t });
    }
    while (st.floaters.length > 16) st.floaters.shift();
    for (let k = 0; k < 18; k++) addSparkle(g.cx + G.rnd(-1.6, 1.6) * g.Rt, g.rimY - G.rnd(0, 220), G.rnd(12, 24));
    st.burstCount++;
    st.limit = newLimit(false);
  }

  function updateBurst(dt) {
    const b = st.burst;
    if (!b) return;
    b.t += dt;
    if (!b.popped) {
      if (b.t >= 0.4) pop(b);
      return;
    }
    const tp = b.t - 0.4;
    // あふれた水をテーブルへ
    if (tp < 1.4) {
      const tau = 0.34;
      const frac = (1 - Math.exp(-tp / tau)) / (1 - Math.exp(-1.4 / tau));
      const target = b.total * frac;
      const add = target - b.injected;
      b.injected = target;
      let wsum = 0;
      for (const c of ring) wsum += 1 + 0.85 * Math.cos(c.ang - b.dir);
      for (const c of ring) water.addWaterCell(c.k, add * (1 + 0.85 * Math.cos(c.ang - b.dir)) / wsum);
    }
    // コップの水位が下がる
    if (st.level > b.low && tp < 1.6) {
      st.level = Math.max(b.low, st.level - (1 - b.low) / 0.8 * dt);
      st.surfTiltV += Math.sin(b.dir) * 0.04 * dt * 60 * (tp < 0.3 ? 1 : 0);
    }
    b.sheet = tp < 0.12 ? tp / 0.12 : Math.exp(-(tp - 0.12) * 1.5);
    if (tp > 1.2) b.lock = false;
    if (tp > 6) st.burst = null;
  }

  function newLimit(first) {
    const p = parseInt(G.params.get('limit'), 10);
    if (first && p > 0) return p;
    if (first) return G.rndi(8, 11);
    return 5 + Math.floor(Math.pow(G.rand(), 1.5) * 22);
  }

  /* ================= ドームの動き ================= */
  function updateDome(dt) {
    const d = st.dome, b = st.burst;
    let target = isFull() ? domeTarget(st.domeN) : 0;
    if (b && !b.popped) target *= 1 + 0.14 * G.easeInOut(b.t / 0.4);
    if (b && b.popped) { target = 0; d.h *= Math.exp(-9 * dt); }
    d.v += (-70 * (d.h - target) - 5.5 * d.v) * dt;
    d.h += d.v * dt;
    if (d.h < 0) { d.h = 0; if (d.v < 0) d.v = 0; }
    d.sv += (-60 * d.s - 4 * d.sv) * dt;
    d.s = G.clamp(d.s + d.sv * dt, -45, 45);
    d.ripple *= Math.exp(-2.5 * dt);
    d.scare *= Math.exp(-2.2 * dt);
    const base = isFull() && st.domeN > 0 ? 0.4 + st.domeN * 0.13 : 0;
    d.tremor = base * (1 + 0.45 * Math.sin(st.t * 1.7) * Math.sin(st.t * 0.63)) + d.scare * 6;
    const bt = 0.3 * G.clamp((st.domeN - 1) / 15, 0, 1);
    d.bulge = G.approach(d.bulge, b && b.popped ? 0 : bt, 4, dt);
    // 水位が縁より下のときの水面のゆれ
    st.surfTiltV += (-40 * st.surfTilt - 3 * st.surfTiltV) * dt;
    st.surfTilt = G.clamp(st.surfTilt + st.surfTiltV * dt, -0.18, 0.18);
    computeDome();
  }

  /* ================= ピッチャー ================= */
  function pourPose() {
    const g = L.glass;
    const a = 1.05;
    const sx = ART.PITCHER_SPOUT.x * ART.PITCHER_SCALE, sy = ART.PITCHER_SPOUT.y * ART.PITCHER_SCALE;
    const c = Math.cos(a), s = Math.sin(a);
    const tx = g.cx - (g.Rt - g.wall) * 0.42, ty = g.rimY - 62;
    return { x: tx - (sx * c - sy * s), y: ty - (sx * s + sy * c), a };
  }
  function spoutOverMouth() {
    const p = st.pit, g = L.glass;
    const sp = ART.pitcherSpout(p.x, p.y, p.a);
    return Math.abs(sp.x - g.cx) < g.Rt - g.wall - 10 && sp.y < g.rimY - 8;
  }
  function hitPitcher(x, y) {
    const p = st.pit;
    const l = ART.pitcherLocal(x, y, p.x, p.y, p.a);
    return l.x > -115 && l.x < 95 && l.y > -195 && l.y < 15;
  }
  function startAutoPour() {
    const p = st.pit;
    p.fx = p.x; p.fy = p.y; p.fa = p.a;
    p.mode = 'auto'; p.t = 0;
    p.phase = isFull() ? 'wiggle' : 'go';
    A.whoosh();
  }
  function updatePitcher(dt) {
    const p = st.pit, R = L.pitRest;
    let pouring = false;
    if (p.mode === 'rest') {
      const invite = !isFull() && !st.burst && st.idle > 2.5;
      const bob = invite ? Math.abs(Math.sin(st.t * 3.2)) * 10 : 0;
      p.x = G.approach(p.x, R.x, 10, dt);
      p.y = G.approach(p.y, R.y - bob, 14, dt);
      p.a = G.approach(p.a, invite ? Math.sin(st.t * 3.2) * 0.05 : 0, 10, dt);
      p.glow = G.approach(p.glow, invite ? 0.6 + 0.4 * Math.sin(st.t * 6) : 0, 6, dt);
    } else if (p.mode === 'drag') {
      p.x = G.approach(p.x, p.tx, 22, dt);
      p.y = G.approach(p.y, p.ty, 22, dt);
      const P = pourPose();
      const dd = G.dist(p.x, p.y, P.x, P.y);
      const near = G.clamp(1 - (dd - 40) / 150, 0, 1);
      const want = isFull() ? near * 0.3 : near * P.a;
      p.a = G.approach(p.a, want, 8, dt);
      pouring = p.a > 0.8 && !isFull() && spoutOverMouth();
      p.glow = G.approach(p.glow, 0, 6, dt);
    } else if (p.mode === 'auto') {
      p.t += dt;
      const P = pourPose();
      if (p.phase === 'go') {
        const k = G.easeInOut(p.t / 0.55);
        p.x = G.lerp(p.fx, P.x, k);
        p.y = G.lerp(p.fy, P.y, k) - Math.sin(Math.PI * k) * 50;
        p.a = G.lerp(p.fa, P.a, G.easeInOut((p.t - 0.15) / 0.4));
        if (p.t >= 0.55) { p.phase = 'pour'; p.t = 0; }
      } else if (p.phase === 'pour') {
        p.x = P.x; p.y = P.y + Math.sin(st.t * 9) * 1.5; p.a = P.a;
        pouring = !isFull();
        if (isFull() || p.t > 4) { p.phase = 'back'; p.t = 0; p.fx = p.x; p.fy = p.y; p.fa = p.a; }
      } else if (p.phase === 'back') {
        const k = G.easeInOut(p.t / 0.55);
        p.x = G.lerp(p.fx, R.x, k);
        p.y = G.lerp(p.fy, R.y, k) - Math.sin(Math.PI * k) * 40;
        p.a = G.lerp(p.fa, 0, G.easeInOut(p.t / 0.35));
        if (p.t >= 0.55) { p.mode = 'rest'; }
      } else if (p.phase === 'wiggle') {
        p.a = 0.16 * Math.sin(p.t * 24) * (1 - p.t / 0.5);
        p.y = R.y - Math.sin(Math.PI * G.clamp(p.t / 0.5, 0, 1)) * 18;
        if (p.t > 0.5) { p.mode = 'rest'; p.a = 0; }
      }
      p.glow = G.approach(p.glow, 0, 6, dt);
    } else if (p.mode === 'return') {
      p.x = G.approach(p.x, R.x, 7, dt);
      p.y = G.approach(p.y, R.y, 7, dt);
      p.a = G.approach(p.a, 0, 9, dt);
      if (G.dist(p.x, p.y, R.x, R.y) < 2 && Math.abs(p.a) < 0.02) p.mode = 'rest';
    }
    p.pouring = G.approach(p.pouring, pouring ? 1 : 0, pouring ? 14 : 8, dt);
    if (pouring) {
      st.level = Math.min(1, st.level + 0.17 * dt);
      st.surfTiltV += 0.02 * Math.sin(st.t * 13) * dt * 60 * 0.1;
      const sp = ART.pitcherSpout(p.x, p.y, p.a);
      if (G.rand() < dt * 30) addBubble(sp.x + 10 + G.rnd(-8, 8), waterY() + G.rnd(6, 30));
      if (st.level >= 0.999) becameFull();
    }
    A.pour(p.pouring > 0.5, st.level);
  }

  /* ================= ふね・浮かぶ1円玉 ================= */
  function keepOnTable(o, pad, padX) {
    const g = L.glass;
    o.x = G.clamp(o.x, padX || 30, VW - (padX || 30));
    o.y = G.clamp(o.y, L.tableBackY + 14, L.tableFrontY - (pad || 8));
    // コップに入りこまない
    const dx = (o.x - g.cx) / (g.Rb + 34), dy = (o.y - g.baseY) / ((g.Rb + 34) * g.kB + 8);
    const dd = Math.hypot(dx, dy);
    if (dd < 1) {
      const k = 1 / Math.max(0.001, dd);
      o.x = g.cx + dx * k * (g.Rb + 34);
      o.y = g.baseY + dy * k * ((g.Rb + 34) * g.kB + 8);
      if (o.vx !== undefined) { o.vx *= -0.3; o.vy *= -0.3; }
    }
  }
  function updateBoat(dt) {
    const b = st.boat;
    if (b.drag) {
      const nx = G.approach(b.x, b.tx, 20, dt), ny = G.approach(b.y, b.ty, 20, dt);
      const vx = (nx - b.x) / dt, vy = (ny - b.y) / dt;
      b.vx = vx; b.vy = vy;
      if (water.depthAt(nx, ny) > 0.04 && Math.hypot(vx, vy) > 40) {
        water.push(nx, ny, nx - b.x, ny - b.y, 34, 0.9);
        A.swish();
        if (G.rand() < dt * 20) st.rings.push({ x: nx + G.rnd(-30, 30), y: ny + G.rnd(-2, 6), r: 4, life: 0, max: 0.7 });
      }
      b.x = nx; b.y = ny;
      b.rot = G.approach(b.rot, G.clamp(vx * 0.0006, -0.25, 0.25), 8, dt);
    } else {
      const w = water.velAt(b.x, b.y);
      if (w.h > 0.06) {
        b.vx = G.approach(b.vx, w.vx * 1.1, 2.2, dt);
        b.vy = G.approach(b.vy, w.vy * 1.1, 2.2, dt);
        b.rot = G.approach(b.rot, 0.07 * Math.sin(st.t * 2.3) + G.clamp(b.vx * 0.0008, -0.2, 0.2), 4, dt);
      } else {
        b.vx *= Math.exp(-5 * dt); b.vy *= Math.exp(-5 * dt);
        b.rot = G.approach(b.rot, 0, 4, dt);
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    keepOnTable(b, 10, 72);
    if (b.y < L.dish.y + 30 && b.y > L.dish.y - 30 && Math.abs(b.x - L.dish.x) < 120) {
      b.x += Math.sign(b.x - L.dish.x || 1) * 60 * dt;
    }
  }
  function hitBoat(x, y) {
    const b = st.boat;
    return Math.abs(x - b.x) < 78 && y > b.y - 92 && y < b.y + 22;
  }
  function updateFloaters(dt) {
    for (const f of st.floaters) {
      const w = water.velAt(f.x, f.y);
      if (w.h > 0.05) {
        f.vx = G.approach(f.vx, w.vx, 2.5, dt);
        f.vy = G.approach(f.vy, w.vy, 2.5, dt);
        f.wet = 1;
      } else {
        f.vx *= Math.exp(-4 * dt); f.vy *= Math.exp(-4 * dt);
        f.wet = Math.max(0, (f.wet || 0) - dt);
      }
      f.x += f.vx * dt; f.y += f.vy * dt;
      keepOnTable(f, 6);
    }
  }
  function hitFloater(x, y) {
    for (let i = st.floaters.length - 1; i >= 0; i--) {
      const f = st.floaters[i];
      if (Math.abs(x - f.x) < CR * 1.5 && Math.abs(y - f.y) < CR * 1.0) return i;
    }
    return -1;
  }
  function hitDish(x, y) {
    const dx = (x - L.dish.x) / 86, dy = (y - (L.dish.y - 10)) / 38;
    return dx * dx + dy * dy < 1;
  }

  /* ================= つぶつぶ ================= */
  function addSparkle(x, y, s) {
    st.sparkles.push({ x, y, s, life: 0, max: G.rnd(0.45, 0.8), rot: G.rnd(0, 1), vy: G.rnd(-30, -10) });
  }
  function addBubble(x, y) {
    if (st.bubbles.length > 60) return;
    st.bubbles.push({ x, y, r: G.rnd(1.6, 4), vy: -G.rnd(40, 90), ph: G.rnd(0, TAU) });
  }
  function splashAt(x, y, strength) {
    const dep = water.depthAt(x, y);
    if (y > L.tableBackY && y < L.tableFrontY && dep > 0.05) {
      water.splash(x, y, 26, strength);
      st.rings.push({ x, y, r: 6, life: 0, max: 0.9 });
      for (let k = 0; k < 8; k++) {
        st.drops.push({ x, d: y, z: 1, vx: G.rnd(-110, 110), vd: G.rnd(-50, 50), vz: G.rnd(140, 330), r: G.rnd(2, 4), life: 0, max: 3 });
      }
      A.splash(strength);
      return true;
    }
    return false;
  }

  function updateParticles(dt) {
    const g = L.glass;
    const back = L.tableBackY, front = L.tableFrontY;
    for (let i = st.drops.length - 1; i >= 0; i--) {
      const p = st.drops[i];
      p.life += dt;
      p.vz -= DGRAV * dt;
      p.x += p.vx * dt; p.d += p.vd * dt; p.z += p.vz * dt;
      if (p.inGlass) {
        if (p.life > p.max || (p.vz < 0 && p.d - p.z > surfaceYAt(p.x))) st.drops.splice(i, 1);
        continue;
      }
      if (p.z <= 0 && p.vz < 0) {
        if (p.d >= back && p.d <= front) {
          const dx = (p.x - g.cx) / (g.Rb + 2), dy = (p.d - g.baseY) / ((g.Rb + 2) * g.kB);
          if (dx * dx + dy * dy > 1) {
            water.addWater(p.x, p.d, p.r * p.r * 0.03, p.r * 2.2);
            if (p.r > 3.5 && st.rings.length < 60) st.rings.push({ x: p.x, y: p.d, r: 2, life: 0, max: 0.6 });
          }
          st.drops.splice(i, 1);
          continue;
        }
      }
      if (p.d - p.z > VH + 40 || p.life > p.max) st.drops.splice(i, 1);
    }
    for (let i = st.rings.length - 1; i >= 0; i--) {
      const r = st.rings[i];
      r.life += dt; r.r += dt * 70;
      if (r.life > r.max) st.rings.splice(i, 1);
    }
    for (let i = st.glassRings.length - 1; i >= 0; i--) {
      const r = st.glassRings[i];
      r.life += dt; r.r += dt * 90;
      if (r.life > 0.6) st.glassRings.splice(i, 1);
    }
    for (let i = st.sparkles.length - 1; i >= 0; i--) {
      const s = st.sparkles[i];
      s.life += dt; s.y += s.vy * dt; s.rot += dt * 2;
      if (s.life > s.max) st.sparkles.splice(i, 1);
    }
    for (let i = st.bubbles.length - 1; i >= 0; i--) {
      const b = st.bubbles[i];
      b.y += b.vy * dt; b.x += Math.sin(st.t * 7 + b.ph) * 12 * dt;
      const iw = innerHalfW(b.y) - 3;
      b.x = G.clamp(b.x, g.cx - iw, g.cx + iw);
      const sy = surfaceYAt(b.x);
      if (b.y < sy + 3) { st.bubbles.splice(i, 1); if (G.rand() < 0.25) A.pop(); }
    }
  }

  /* ================= テーブル手前の滝 ================= */
  function updateFalls(dt) {
    fallAcc.fill(0);
    const nx = water.nx;
    for (let i = 0; i < nx; i++) {
      const b = Math.min(FALLN - 1, Math.floor(i * FALLN / nx));
      fallAcc[b] += water.outFront[i];
      water.outFront[i] = 0;
    }
    let total = 0;
    for (let b = 0; b < FALLN; b++) {
      fallRate[b] = G.approach(fallRate[b], fallAcc[b] / Math.max(dt, 0.001), 5, dt);
      total += fallRate[b];
      if (fallRate[b] > 0.5 && G.rand() < dt * Math.min(12, fallRate[b] * 0.4)) {
        const x = water.x0 + (b + G.rnd(0, 1)) * water.w / FALLN;
        st.drops.push({ x, d: L.tableFrontY + 2, z: 0, vx: G.rnd(-10, 10), vd: 0, vz: -G.rnd(30, 120), r: G.rnd(2, 4.5), life: 0, max: 3 });
      }
    }
    // ふちからぽたぽた
    st.dripT -= dt;
    if (st.dripT <= 0) {
      st.dripT = G.rnd(0.15, 0.5);
      const i = Math.floor(G.rnd(2, nx - 2));
      const k = (water.ny - 1) * nx + i;
      if (water.h[k] > 0.04 || water.wet[k] > 0.7) {
        st.drops.push({ x: water.wx(i), d: L.tableFrontY + 2, z: -L.apronH * 0.3, vx: 0, vd: 0, vz: -20, r: G.rnd(2.5, 4), life: 0, max: 3, drip: true });
        if (G.rand() < 0.35) A.drip();
      }
    }
    const flow = G.clamp(total / 120 + water.activity / 30000, 0, 1);
    A.flow(flow);
  }

  /* ================= 入力 ================= */
  function onDown(e) {
    e.preventDefault();
    A.unlock();
    st.idle = 0; st.interacted = true;
    const p = toWorld(e.clientX, e.clientY);
    const ptr = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y, t0: st.t, kind: 'free', moved: 0, ox: 0, oy: 0 };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    const locked = st.burst && st.burst.lock;
    const fi = hitFloater(p.x, p.y);
    if (st.pit.mode !== 'auto' && hitPitcher(p.x, p.y)) {
      ptr.kind = 'pitcher';
      st.pit.mode = 'drag';
      ptr.ox = st.pit.x - p.x; ptr.oy = st.pit.y - p.y;
      st.pit.tx = st.pit.x; st.pit.ty = st.pit.y;
    } else if (!st.boat.drag && hitBoat(p.x, p.y)) {
      ptr.kind = 'boat';
      st.boat.drag = ptr;
      ptr.ox = st.boat.x - p.x; ptr.oy = st.boat.y - p.y;
      st.boat.tx = st.boat.x; st.boat.ty = st.boat.y;
      A.pop();
    } else if (fi >= 0 && !locked) {
      const f = st.floaters.splice(fi, 1)[0];
      launchCoin(f.x, f.y - 6);
      splashAt(f.x, f.y, 0.4);
    } else if (hitDish(p.x, p.y) && !locked) {
      ptr.kind = 'dish';
      ptr.cx = p.x; ptr.cy = p.y - 30;
      A.coinSpawn();
    } else {
      ptr.kind = 'free';
      const onWater = splashAt(p.x, p.y, 0.8);
      if (locked) { if (!onWater) addSparkle(p.x, p.y, 16); }
      else launchCoin(p.x, p.y);
      pokeDome(p.x, p.y, 0, 0, true);
    }
    st.pointers.set(e.pointerId, ptr);
  }
  function onMove(e) {
    const ptr = st.pointers.get(e.pointerId);
    if (!ptr) return;
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    const dx = p.x - ptr.x, dy = p.y - ptr.y;
    ptr.moved += Math.hypot(dx, dy);
    ptr.x = p.x; ptr.y = p.y;
    st.idle = 0;
    if (ptr.kind === 'pitcher') {
      st.pit.tx = p.x + ptr.ox; st.pit.ty = p.y + ptr.oy;
    } else if (ptr.kind === 'boat') {
      st.boat.tx = p.x + ptr.ox; st.boat.ty = p.y + ptr.oy;
    } else if (ptr.kind === 'dish') {
      ptr.cx = p.x; ptr.cy = p.y - 30;
    } else {
      if (p.y > L.tableBackY && p.y < L.tableFrontY && water.depthAt(p.x, p.y) > 0.04 && Math.hypot(dx, dy) > 1) {
        water.push(p.x, p.y, dx, dy, 26, 1);
        A.swish();
        if (G.rand() < 0.3) st.rings.push({ x: p.x, y: p.y, r: 4, life: 0, max: 0.6 });
      }
      pokeDome(p.x, p.y, dx, dy, false);
    }
  }
  function onUp(e) {
    const ptr = st.pointers.get(e.pointerId);
    if (!ptr) return;
    st.pointers.delete(e.pointerId);
    const cancel = e.type === 'pointercancel';
    if (ptr.kind === 'pitcher') {
      const quick = ptr.moved < 18 && st.t - ptr.t0 < 0.45;
      if (quick && !cancel) startAutoPour();
      else st.pit.mode = 'return';
    } else if (ptr.kind === 'boat') {
      st.boat.drag = null;
    } else if (ptr.kind === 'dish') {
      if (!cancel && !(st.burst && st.burst.lock)) launchCoin(ptr.cx, ptr.cy);
    }
  }
  // ドームを指でつつく／なでる → ぷるぷる
  function pokeDome(x, y, dx, dy, tap) {
    if (!isFull() || st.dome.h < 12) return;
    const g = L.glass;
    if (Math.abs(x - g.cx) > g.Rt * 1.2) return;
    if (y < g.rimY - st.dome.h - 20 || y > g.rimY + 10) return;
    const d = st.dome;
    if (tap) { d.v -= 40; d.ripple = Math.min(9, d.ripple + 3); A.boing(d.h); }
    else { d.sv += dx * 1.6; d.v += dy * 1.2; d.ripple = Math.min(9, d.ripple + Math.hypot(dx, dy) * 0.05); if (Math.hypot(dx, dy) > 4) A.boing(d.h); }
  }

  /* ================= ヒント ================= */
  function updateHint(dt) {
    st.idle += dt;
    const show = (!st.interacted && st.t > 2.4) || st.idle > 7;
    st.hint.a = G.approach(st.hint.a, show && !st.burst ? 1 : 0, show ? 3 : 10, dt);
    if (st.hint.a > 0.02) st.hint.t += dt; else st.hint.t = 0;
  }
  function drawHint() {
    const a = st.hint.a;
    if (a < 0.02) return;
    const g = L.glass;
    const CY = 2.8;
    const idx = Math.floor(st.hint.t / CY);
    const t = st.hint.t % CY;
    if (!isFull() && idx % 2 === 1) {
      // ピッチャーを コップへ ドラッグ
      const p = st.pit;
      const P = pourPose();
      const sx = p.x - 4, sy = p.y - 80;
      const ex = P.x + 40, ey = P.y - 70;
      const k = G.easeInOut((t - 0.5) / 1.4);
      const x = G.lerp(sx, ex, k), y = G.lerp(sy, ey, k);
      const press = t > 0.35 && t < 2.0;
      const fade = G.smooth(0, 0.3, t) * (1 - G.smooth(2.2, 2.7, t));
      if (press) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * a * fade).toFixed(3) + ')';
        ctx.lineWidth = 6; ctx.setLineDash([2, 14]); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x, y); ctx.stroke();
        ctx.restore();
      }
      ART.drawHand(ctx, x, y + 6, 0, press ? 0.9 : 1, a * fade);
    } else {
      // コップの上をタップ
      const tx = g.cx + 18, ty = Math.min(g.rimY - 120, g.rimY - st.dome.h - 70);
      const inK = G.easeOutCubic(t / 0.6);
      const press = t > 0.75 && t < 1.0;
      const x = tx + (1 - inK) * 90, y = ty - (1 - inK) * 50 - (press ? -6 : 0);
      const fade = G.smooth(0, 0.3, t) * (1 - G.smooth(2.3, 2.75, t));
      if (t > 0.8 && t < 1.6) {
        const rt = (t - 0.8) / 0.8;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - rt) * a).toFixed(3) + ')';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(tx, ty, 10 + rt * 46, 10 + rt * 46, 0, 0, TAU); ctx.stroke();
        ctx.restore();
        // おばけコイン（落ちるお手本）
        const ct = (t - 0.8) / 0.75;
        const sy = surfaceYAt(tx);
        const cy = G.lerp(ty, sy, ct * ct);
        if (ct < 1) ART.drawCoinFace(ctx, coinSpr, tx, cy, CR, Math.cos(ct * 9), ct * 3, 0.55 * a);
      }
      ART.drawHand(ctx, x, y + 4, Math.PI, press ? 0.9 : 1, a * fade);
    }
  }

  /* ================= メインループ ================= */
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 1 / 25);
    adaptResolution(dt);
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  // 重い端末では内部解像度を少し下げてなめらかさを優先（最大2回）
  function adaptResolution(dt) {
    if (G.params.get('fixres') || perf.drops >= 2 || document.hidden) return;
    perf.t += dt; perf.acc += dt; perf.n++;
    if (perf.t < 2.5) return;
    const avg = perf.acc / perf.n;
    perf.t = 0; perf.acc = 0; perf.n = 0;
    if (avg > 1 / 38 && dpr > 1.1) {
      perf.drops++;
      dprScale *= 0.78;
      layout();
      buildGraphics();
    }
  }

  function update(dt) {
    st.t += dt;
    // はじまり：しずくが落ちて ふち いっぱいに
    if (!st.intro.done) {
      st.intro.t += dt;
      if (st.intro.t > 1.05) {
        st.intro.done = true;
        if (!isFull()) {
          st.glassRings.push({ x: L.glass.cx, y: waterY(), r: 4, life: 0 });
          becameFull();
        }
      }
    }
    updateBurst(dt);
    updateDome(dt);
    updateCoins(dt);
    updateSinkers(dt);
    updateSeeps(dt);
    updatePitcher(dt);
    water.update(dt);
    updateBoat(dt);
    updateFloaters(dt);
    updateParticles(dt);
    updateFalls(dt);
    updateHint(dt);
    // カメラ：盛り上がるほど ぐっと寄る → 決壊で ひく
    const tension = isFull() && !(st.burst && st.burst.popped) ? G.clamp((st.dome.h - 30) / 190, 0, 1) : 0;
    const zt = 1 + 0.15 * G.easeInOut(tension);
    st.cam.zoom = G.approach(st.cam.zoom, zt, st.burst && st.burst.popped ? 5 : 1.6, dt);
    st.cam.shake *= Math.exp(-4.5 * dt);
    st.cam.sx = (G.rand() - 0.5) * 2 * st.cam.shake;
    st.cam.sy = (G.rand() - 0.5) * 2 * st.cam.shake;
    st.vignette = G.approach(st.vignette, tension, 2, dt);
    const b = st.burst;
    const rbOn = b && b.popped && b.t > 0.75 && b.t < 4.2;
    if (rbOn && !st._lyriaScene) { st._lyriaScene = true; if (window.LYRIA) LYRIA.scene(0.35); }
    if (!rbOn && st.rainbow < 0.01) st._lyriaScene = false;
    st.rainbow = G.approach(st.rainbow, rbOn ? 1 : 0, rbOn ? 2.5 : 0.9, dt);
    st.fullFlash = Math.max(0, st.fullFlash - dt * 1.6);
    st.flash = Math.max(0, st.flash - dt * 4);
    for (let i = st.shock.length - 1; i >= 0; i--) {
      const s = st.shock[i];
      s.life += dt;
      if (s.life > 0) s.r += dt * (900 - s.life * 700);
      if (s.life > s.max) st.shock.splice(i, 1);
    }
    st.dishLift = G.approach(st.dishLift, 0, 4, dt);
    A.drone(isFull() && !(b && b.popped) ? G.clamp(st.domeN / 20, 0, 1) : 0);
  }

  /* ================= 描画 ================= */
  function render() {
    setCam();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bgCan, -MARGIN, -MARGIN, VW + 2 * MARGIN, VH + 2 * MARGIN);

    // テーブルの濡れ跡と水
    if (water.everWet) {
      water.renderStain();
      ctx.drawImage(water.scan, water.x0, water.y0, water.w, water.hgt);
    }
    if (water.volume > 0) {
      water.renderWater(st.t);
      ctx.drawImage(water.wcan, water.x0, water.y0, water.w, water.hgt);
    }
    drawTableRings();

    // にじ（コップの後ろ）
    if (st.rainbow > 0.01) {
      const g = L.glass;
      const R = rainbowCan;
      ctx.save();
      ctx.globalAlpha = 0.55 * st.rainbow;
      const w = R.W, h = R.H;
      ctx.drawImage(R, g.cx + 30 - w / 2, g.baseY - 10 - h, w, h);
      ctx.restore();
    }

    const g = L.glass;
    const objs = [];
    const p = st.pit;
    const pitInFront = p.mode !== 'rest' || p.y < L.pitRest.y - 30;
    if (!pitInFront) objs.push({ y: p.y, f: drawPitcher });
    objs.push({ y: L.dish.y, f: drawDish });
    objs.push({ y: st.boat.y, f: drawBoat });
    for (const f of st.floaters) objs.push({ y: f.y, f: () => drawFloater(f) });
    objs.push({ y: g.baseY, f: drawGlass });
    objs.sort((a, b) => a.y - b.y);
    for (const o of objs) o.f();

    drawFalls();
    if (pitInFront) drawPitcher();
    drawStream();

    // 空中のコイン
    for (const c of st.coins) {
      if (!coinInside(c)) ART.drawCoinFace(ctx, coinSpr, c.x, c.y, CR, Math.cos(c.flip), c.rot);
    }
    for (const s of st.shock) {
      if (s.life < 0) continue;
      const k = s.life / s.max;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - k)).toFixed(3) + ')';
      ctx.lineWidth = s.w * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.62, 0, 0, TAU); ctx.stroke();
    }
    drawDrops();
    for (const s of st.sparkles) {
      const k = s.life / s.max;
      ART.drawSparkle(ctx, s.x, s.y, s.s * (0.6 + 0.6 * Math.sin(Math.PI * k)), 1 - k * k, s.rot);
    }
    // ドラッグ中のおさらのコイン
    for (const ptr of st.pointers.values()) {
      if (ptr.kind === 'dish') ART.drawCoinFace(ctx, coinSpr, ptr.cx, ptr.cy, CR, 0.85, 0);
    }
    drawHint();

    if (st.flash > 0.01) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.45 * st.flash * st.flash).toFixed(3) + ')';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    // ドキドキのふちどり（画面座標）
    if (st.vignette > 0.02) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const W = canvas.width, H = canvas.height;
      const gr = ctx.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.35, W / 2, H * 0.42, Math.max(W, H) * 0.75);
      gr.addColorStop(0, 'rgba(40,20,60,0)');
      gr.addColorStop(1, 'rgba(40,20,60,' + (0.32 * st.vignette).toFixed(3) + ')');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function coinInside(c) {
    const g = L.glass;
    return c.y > g.rimY - 2 && Math.abs(c.x - g.cx) < g.Rt;
  }

  function drawTableRings() {
    for (const r of st.rings) {
      const k = r.life / r.max;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * (1 - k)).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.42, 0, 0, TAU); ctx.stroke();
    }
  }

  function drawPitcher() {
    const p = st.pit;
    // かげ（テーブルの上にあるとき）
    const lift = G.clamp((L.pitRest.y - p.y) / 200, 0, 1);
    ctx.fillStyle = 'rgba(80,50,25,' + (0.22 * (1 - lift)).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(p.mode === 'rest' ? p.x + 12 : L.pitRest.x + 12, L.pitRest.y + 4, 66, 15, 0, 0, TAU); ctx.fill();
    ART.drawPitcher(ctx, p.x, p.y, p.a, p.glow);
  }

  function drawStream() {
    const p = st.pit;
    if (p.pouring < 0.02) return;
    const sp = ART.pitcherSpout(p.x, p.y, p.a);
    const sy = waterY();
    const w = 9 * p.pouring;
    const t = st.t;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(140,210,245,0.85)';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.bezierCurveTo(sp.x + 22, sp.y + 10, sp.x + 14 + Math.sin(t * 30) * 1.5, (sp.y + sy) / 2, sp.x + 12, sy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = w * 0.3;
    ctx.beginPath();
    ctx.moveTo(sp.x - 1, sp.y + 2);
    ctx.bezierCurveTo(sp.x + 20, sp.y + 12, sp.x + 11 + Math.sin(t * 30) * 1.5, (sp.y + sy) / 2, sp.x + 10, sy);
    ctx.stroke();
    // 水面のあわ
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let k = 0; k < 5; k++) {
      const a = t * 9 + k * 1.3;
      ctx.beginPath(); ctx.arc(sp.x + 12 + Math.cos(a) * 12, sy + Math.sin(a) * 3, 3 + Math.sin(a * 2), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawDish() {
    ART.drawDish(ctx, L.dish.x, L.dish.y, coinSpr, CR, st.dishLift);
  }

  function drawBoat() {
    const b = st.boat;
    const fl = water.depthAt(b.x, b.y) > 0.06;
    ctx.fillStyle = fl ? 'rgba(255,255,255,0.35)' : 'rgba(80,50,25,0.2)';
    ctx.beginPath(); ctx.ellipse(b.x + (fl ? 0 : 8), b.y + 6, 66, 12, 0, 0, TAU); ctx.fill();
    if (fl) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      const k = (st.t * 0.8) % 1;
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 5, 60 + k * 30, (12 + k * 6), 0, 0, TAU);
      ctx.globalAlpha = 1 - k; ctx.stroke(); ctx.globalAlpha = 1;
    }
    const bob = fl ? Math.sin(st.t * 2.4) * 2 : 0;
    ART.drawBoat(ctx, b.x, b.y + bob, b.rot, 0.82);
  }

  function drawFloater(f) {
    const fl = (f.wet || 0) > 0.5;
    const bob = fl ? Math.sin(st.t * 3 + f.ph) * 1.2 : 0;
    if (fl) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, CR * 1.25, CR * 0.38, 0, 0, TAU); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(80,50,25,0.18)';
      ctx.beginPath(); ctx.ellipse(f.x + 4, f.y + 3, CR, CR * 0.3, 0, 0, TAU); ctx.fill();
    }
    ART.drawCoinLying(ctx, coinSpr, f.x, f.y - 2 + bob, CR, 0.3, f.rot, 2.2);
  }

  /* ---------- コップ ---------- */
  function glassBodyPath() {
    const g = L.glass;
    ctx.beginPath();
    ctx.moveTo(g.cx - g.Rt, g.rimY);
    ctx.lineTo(g.cx - g.Rb, g.baseY);
    ctx.ellipse(g.cx, g.baseY, g.Rb, g.Rb * g.kB, 0, Math.PI, 0, true);
    ctx.lineTo(g.cx + g.Rt, g.rimY);
    ctx.ellipse(g.cx, g.rimY, g.Rt, g.Rt * g.kT, 0, 0, Math.PI, false);
    ctx.closePath();
  }

  function drawGlass() {
    const g = L.glass;
    const t = st.t;
    // コップの胴（うっすら）
    glassBodyPath();
    ctx.fillStyle = 'rgba(225,243,252,0.16)';
    ctx.fill();
    // 奥のふち
    const backA = 0.15 + 0.4 * (1 - G.smooth(20, 90, st.dome.h));
    ctx.strokeStyle = 'rgba(255,255,255,' + backA.toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(g.cx, g.rimY, g.Rt, g.Rt * g.kT, 0, Math.PI, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,190,210,' + (backA * 0.6).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(g.cx, g.rimY, g.Rt - g.wall, (g.Rt - g.wall) * g.kT, 0, Math.PI, TAU); ctx.stroke();

    // 底の山
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.cx - innerHalfW(g.rimY - 300), g.rimY - 300);
    ctx.lineTo(g.cx + innerHalfW(g.rimY - 300), g.rimY - 300);
    ctx.lineTo(g.cx + innerHalfW(g.innerBottomY), g.innerBottomY);
    ctx.ellipse(g.cx, g.innerBottomY, innerHalfW(g.innerBottomY), innerHalfW(g.innerBottomY) * g.kB, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(pileCan, pileRect.x, pileRect.y, pileRect.w, pileRect.h);
    ctx.restore();

    // コップの中を落ちていくコイン
    for (const s of st.sinkers) ART.drawCoinFace(ctx, coinSpr, s.x, s.y, CR, s.ratio, s.rot);
    for (const c of st.coins) if (coinInside(c)) ART.drawCoinFace(ctx, coinSpr, c.x, c.y, CR, Math.cos(c.flip), c.rot);

    // 水のからだ
    const full = isFull();
    const wy = full ? g.rimY : waterY();
    const rTop = full ? g.Rt - 1.5 : innerHalfW(wy);
    const kTop = full ? g.kT : kAt(wy);
    const tilt = full ? 0 : st.surfTilt;
    const rBot = innerHalfW(g.innerBottomY);
    ctx.beginPath();
    ctx.moveTo(g.cx - rTop * Math.cos(tilt), wy - rTop * Math.sin(tilt));
    ctx.lineTo(g.cx - rBot, g.innerBottomY);
    ctx.ellipse(g.cx, g.innerBottomY, rBot, rBot * g.kB, 0, Math.PI, 0, true);
    ctx.lineTo(g.cx + rTop * Math.cos(tilt), wy + rTop * Math.sin(tilt));
    ctx.ellipse(g.cx, wy, rTop, rTop * kTop, tilt, 0, Math.PI, false);
    ctx.closePath();
    let gr = ctx.createLinearGradient(0, wy, 0, g.innerBottomY);
    gr.addColorStop(0, 'rgba(140,212,245,0.36)');
    gr.addColorStop(1, 'rgba(80,172,228,0.46)');
    ctx.fillStyle = gr;
    ctx.fill();
    // 水の中の光のゆらぎ
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      const yy = wy + 30 + k * 42;
      ctx.beginPath();
      for (let x = -rTop; x <= rTop; x += 12) {
        const y = yy + Math.sin(x * 0.07 + t * 2 + k) * 4;
        if (x === -rTop) ctx.moveTo(g.cx + x, y); else ctx.lineTo(g.cx + x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 水面 または ドーム
    if (full || (st.burst && st.burst.popped && st.dome.h > 1)) drawDome();
    else drawSurface(wy, rTop, kTop, tilt);

    // あわ
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1;
    for (const b of st.bubbles) {
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3, 0, TAU); ctx.fill();
    }
    // 水面の波紋
    for (const r of st.glassRings) {
      const k = r.life / 0.6;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k)).toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, TAU); ctx.stroke();
    }

    // コップの手前
    // 厚い底
    ctx.beginPath();
    ctx.ellipse(g.cx, g.baseY, g.Rb, g.Rb * g.kB, 0, 0, Math.PI, false);
    ctx.lineTo(g.cx - innerHalfW(g.innerBottomY) - 2, g.innerBottomY);
    ctx.ellipse(g.cx, g.innerBottomY, innerHalfW(g.innerBottomY) + 2, (innerHalfW(g.innerBottomY) + 2) * g.kB, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(215,240,252,0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(g.cx, g.innerBottomY, innerHalfW(g.innerBottomY) + 2, (innerHalfW(g.innerBottomY) + 2) * g.kB, 0, 0.1, Math.PI - 0.1, false); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,165,190,0.6)';
    ctx.beginPath(); ctx.ellipse(g.cx, g.baseY, g.Rb, g.Rb * g.kB, 0, 0, Math.PI, false); ctx.stroke();
    // 横のふち
    ctx.strokeStyle = 'rgba(120,165,190,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(g.cx - g.Rt, g.rimY); ctx.lineTo(g.cx - g.Rb, g.baseY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.cx + g.Rt, g.rimY); ctx.lineTo(g.cx + g.Rb, g.baseY); ctx.stroke();
    // つやの帯
    const band = (fx, w, a) => {
      ctx.fillStyle = 'rgba(255,255,255,' + a + ')';
      ctx.beginPath();
      ctx.moveTo(g.cx + fx * g.Rt - w / 2, g.rimY + 18);
      ctx.lineTo(g.cx + fx * g.Rt + w / 2, g.rimY + 18);
      ctx.lineTo(g.cx + fx * g.Rb + w / 2, g.baseY - 26);
      ctx.lineTo(g.cx + fx * g.Rb - w / 2, g.baseY - 26);
      ctx.closePath(); ctx.fill();
    };
    band(-0.74, 14, 0.32);
    band(-0.54, 4, 0.35);
    band(0.82, 6, 0.22);
    // 手前のふち
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(g.cx, g.rimY, g.Rt, g.Rt * g.kT, 0, 0, Math.PI, false); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(g.cx, g.rimY + 2, g.Rt - g.wall, (g.Rt - g.wall) * g.kT, 0, 0.15, Math.PI - 0.15, false); ctx.stroke();
    if (st.fullFlash > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * st.fullFlash).toFixed(3) + ')';
      ctx.lineWidth = 6 * st.fullFlash + 2;
      ctx.beginPath(); ctx.ellipse(g.cx, g.rimY, g.Rt + 4, (g.Rt + 4) * g.kT, 0, 0, TAU); ctx.stroke();
    }

    drawSeeps();
    drawSheets();
  }

  function drawSurface(wy, r, k, tilt) {
    const g = L.glass;
    ctx.beginPath(); ctx.ellipse(g.cx, wy, r, r * k, tilt, 0, TAU);
    ctx.fillStyle = 'rgba(190,236,253,0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(g.cx, wy, r, r * k, tilt, 0.05, Math.PI - 0.05, false); ctx.stroke();
    ctx.strokeStyle = 'rgba(110,185,228,0.55)';
    ctx.beginPath(); ctx.ellipse(g.cx, wy, r, r * k, tilt, Math.PI, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.ellipse(g.cx - r * 0.35, wy - r * k * 0.35, r * 0.28, r * k * 0.16, tilt - 0.15, 0, TAU); ctx.fill();
  }

  function domeSilhouette(close) {
    const pts = st.domePts;
    ctx.moveTo(pts[0], pts[1]);
    for (let s = 1; s <= NS; s++) ctx.lineTo(pts[s * 2], pts[s * 2 + 1]);
    if (close) {
      const g = L.glass, R = g.Rt - 1.5;
      ctx.ellipse(g.cx, g.rimY, R, R * g.kT, 0, 0, Math.PI, false);
    }
  }

  function drawDome() {
    const g = L.glass, d = st.dome, pts = st.domePts;
    const R = g.Rt - 1.5;
    const h = Math.max(0, d.h);
    const top = g.rimY - h;
    // 水のかたまり（ふちの楕円 ＋ もりあがり）
    ctx.beginPath();
    ctx.ellipse(g.cx, g.rimY, R, R * g.kT, 0, 0, TAU);
    domeSilhouette(true);
    let gr = ctx.createLinearGradient(0, top - 4, 0, g.rimY + R * g.kT);
    gr.addColorStop(0, 'rgba(222,248,255,0.66)');
    gr.addColorStop(0.55, 'rgba(160,222,248,0.52)');
    gr.addColorStop(1, 'rgba(118,200,238,0.58)');
    ctx.fillStyle = gr;
    ctx.fill('nonzero');
    // 右側のかげ
    gr = ctx.createLinearGradient(g.cx - R, 0, g.cx + R * 1.2, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0.18)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(30,110,170,0.22)');
    ctx.fillStyle = gr;
    ctx.fill('nonzero');
    if (h > g.Rt * g.kT + 2) {
      // 輪郭
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(70,150,205,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath(); domeSilhouette(false); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); domeSilhouette(false); ctx.stroke();
      // 大きなつや
      const vis = G.smooth(20, 70, h);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * vis).toFixed(3) + ')';
      ctx.lineWidth = 4 + 6 * G.smooth(30, 200, h);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const s0 = Math.round(NS * 0.13), s1 = Math.round(NS * 0.4);
      for (let s = s0; s <= s1; s++) {
        const x = G.lerp(pts[s * 2], g.cx, 0.16), y = G.lerp(pts[s * 2 + 1], g.rimY, 0.12) + 4;
        if (s === s0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // 窓のうつりこみ
      const wx = G.lerp(pts[Math.round(NS * 0.3) * 2], g.cx, 0.35);
      const wyy = G.lerp(pts[Math.round(NS * 0.3) * 2 + 1], g.rimY, 0.3);
      const ws = 6 + 12 * G.smooth(40, 220, h);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * vis).toFixed(3) + ')';
      ctx.beginPath(); G.roundRect(ctx, wx - ws * 0.5, wyy - ws * 0.6, ws * 0.45, ws * 0.55, 2); ctx.fill();
      ctx.beginPath(); G.roundRect(ctx, wx + ws * 0.05, wyy - ws * 0.6, ws * 0.45, ws * 0.55, 2); ctx.fill();
      ctx.beginPath(); G.roundRect(ctx, wx - ws * 0.5, wyy + ws * 0.02, ws * 0.45, ws * 0.45, 2); ctx.fill();
      ctx.beginPath(); G.roundRect(ctx, wx + ws * 0.05, wyy + ws * 0.02, ws * 0.45, ws * 0.45, 2); ctx.fill();
      // 右下の小さなひかり
      const rs = Math.round(NS * 0.72);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * vis).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(G.lerp(pts[rs * 2], g.cx, 0.12), G.lerp(pts[rs * 2 + 1], g.rimY, 0.15), 3 + h * 0.02, 6 + h * 0.04, -0.5, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(g.cx - R * 0.35, g.rimY - R * g.kT * 0.35, R * 0.28, R * g.kT * 0.16, -0.15, 0, TAU); ctx.fill();
    }
    // ふちの上の明るい帯（光が集まる）
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(g.cx, g.rimY - 3, R - 4, (R - 4) * g.kT, 0, 0.2, Math.PI - 0.2, false); ctx.stroke();
  }

  function drawSeeps() {
    const g = L.glass;
    for (const s of st.seeps) {
      const x0 = g.cx + s.side * (g.Rt + 2);
      if (s.phase === 'roll' || s.phase === 'dry') {
        const a = s.phase === 'dry' ? Math.max(0, 1 - s.t / 2.5) : 1;
        ctx.strokeStyle = 'rgba(200,235,252,' + (0.55 * a).toFixed(3) + ')';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const yEnd = s.phase === 'dry' ? g.baseY - 3 : s.y;
        for (let y = g.rimY; y <= yEnd; y += 8) {
          const x = g.cx + s.side * (outerHalfW(y) + 2);
          if (y === g.rimY) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      if (s.phase !== 'dry' && s.r > 0.3) {
        const x = s.phase === 'roll' ? g.cx + s.side * (outerHalfW(s.y) + 3) : x0 + s.side * s.r * 0.4;
        const y = s.phase === 'roll' ? s.y : g.rimY + s.r * 0.3;
        ctx.fillStyle = 'rgba(175,228,252,0.85)';
        ctx.beginPath(); ctx.ellipse(x, y, s.r * 0.9, s.r * (s.phase === 'roll' ? 1.3 : 1), 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(x - s.r * 0.3, y - s.r * 0.35, s.r * 0.3, 0, TAU); ctx.fill();
      }
    }
  }

  // 決壊：コップの外側を流れ落ちる水のカーテン
  function drawSheets() {
    const b = st.burst;
    if (!b || !b.popped || b.sheet < 0.02) return;
    const g = L.glass, t = st.t, a = b.sheet;
    for (const side of [-1, 1]) {
      const ws = 0.55 + 0.45 * Math.cos(b.dir - (side < 0 ? Math.PI : 0));
      ctx.beginPath();
      const N = 14;
      for (let k = 0; k <= N; k++) {
        const y = G.lerp(g.rimY - 6, g.baseY + 2, k / N);
        const x = g.cx + side * (outerHalfW(y) - 2);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let k = N; k >= 0; k--) {
        const y = G.lerp(g.rimY - 6, g.baseY + 2, k / N);
        const th = a * ws * (12 + 10 * (k / N)) * (1 + 0.25 * Math.sin(y * 0.06 - t * 22));
        const x = g.cx + side * (outerHalfW(y) + th);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(165,224,250,' + (0.75 * a).toFixed(3) + ')';
      ctx.fill();
    }
    // 手前のカーテン
    ctx.save();
    glassBodyPath();
    ctx.fillStyle = 'rgba(170,228,252,' + (0.3 * a).toFixed(3) + ')';
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * a).toFixed(3) + ')';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([26, 18]);
    ctx.lineDashOffset = -t * 700;
    for (let k = -5; k <= 5; k++) {
      const x = g.cx + k * g.Rt * 0.19 + Math.sin(k * 3.1) * 6;
      ctx.beginPath(); ctx.moveTo(x, g.rimY); ctx.lineTo(x * 0.98 + g.cx * 0.02, g.baseY + 20); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
    // 足もとの白いあわ
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * a).toFixed(3) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(g.cx, g.baseY + 2, g.Rb + 10, (g.Rb + 10) * g.kB, 0, 0, TAU); ctx.stroke();
  }

  const fallSm = new Float32Array(FALLN);
  function drawFalls() {
    const front = L.tableFrontY, bw = water.w / FALLN;
    const t = st.t;
    const bottom = VH + 30;
    for (let b = 0; b < FALLN; b++) {
      fallSm[b] = (fallRate[Math.max(0, b - 1)] + 2 * fallRate[b] + fallRate[Math.min(FALLN - 1, b + 1)]) / 4;
    }
    // ひとつながりの水のカーテン
    for (let b = 0; b < FALLN; b++) {
      const r = fallSm[b];
      if (r < 0.35) continue;
      const k = G.clamp(r / 8, 0.15, 1);
      const x = water.x0 + b * bw;
      const al = 0.16 + 0.4 * k;
      const len = (bottom - front) * (0.55 + 0.45 * k);
      const gr = ctx.createLinearGradient(0, front, 0, front + len);
      gr.addColorStop(0, 'rgba(190,234,252,' + al.toFixed(3) + ')');
      gr.addColorStop(0.5, 'rgba(170,225,250,' + (al * 0.75).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(170,225,250,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - 0.6, front - 2, bw + 1.2, len);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.45 * k).toFixed(3) + ')';
      ctx.fillRect(x - 0.6, front - 1.5, bw + 1.2, 2.5);
    }
    ctx.lineWidth = 1.6;
    ctx.setLineDash([16, 30]);
    for (let b = 0; b < FALLN; b++) {
      const r = fallSm[b];
      if (r < 1.2) continue;
      const k = G.clamp(r / 8, 0.15, 1);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.2 + 0.35 * k).toFixed(3) + ')';
      ctx.lineDashOffset = -t * 520 - b * 17;
      const lx = water.x0 + (b + 0.5 + Math.sin(b * 2.7) * 0.3) * bw;
      ctx.beginPath(); ctx.moveTo(lx, front + 3); ctx.lineTo(lx, front + (bottom - front) * (0.4 + 0.5 * k)); ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawDrops() {
    for (const p of st.drops) {
      const x = p.x, y = p.d - p.z;
      const sp = Math.hypot(p.vx, p.vz);
      const stretch = 1 + Math.min(1.6, sp / 500);
      const ang = Math.atan2(-p.vz + p.vd, p.vx);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(165,225,252,0.85)';
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * stretch, p.r, 0, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(x - p.r * 0.3, y - p.r * 0.3, p.r * 0.35, 0, TAU); ctx.fill();
    }
  }

  /* ================= 起動 ================= */
  function init() {
    layout();
    buildWorld();
    st.limit = newLimit(true);
    canvas.addEventListener('pointerdown', onDown, { passive: false });
    canvas.addEventListener('pointermove', onMove, { passive: false });
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('lostpointercapture', onUp);
    ['touchend', 'click'].forEach((ev) => document.addEventListener(ev, () => A.unlock(), { passive: true }));
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    let rt = null;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const w = window.innerWidth, h = window.innerHeight;
        if (Math.abs(w - cssW) < 2 && Math.abs(h - cssH) < 2) return;
        const ox = L.glass.cx, oy = L.glass.innerBottomY;
        const keep = st.pile.slice();
        const heap = Float32Array.from(st.heap);
        layout();
        st.sinkers.length = 0; st.coins.length = 0; st.drops.length = 0;
        buildWorld();
        const dx = L.glass.cx - ox, dy = L.glass.innerBottomY - oy;
        for (const p of keep) { p.x += dx; p.y += dy; st.pile.push(p); drawPileCoin(p); }
        st.heap.set(heap);
      }, 200);
    });
    requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame); });
  }

  // 確認用（画面には出ない）
  window.D03 = { st, L, get water() { return water; }, startBurst: () => { if (isFull() && !st.burst) startBurst(); } };

  init();
})();
