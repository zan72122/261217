'use strict';
(function () {
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const D = OBJ3D.D, PX = OBJ3D.PX;
  const KINDS = ['balloon', 'mobile', 'glass', 'beads', 'wire'];
  const THEME = {
    balloon: { bg0: '#fff8f0', bg1: '#ffcfdc', acc: '#ff7fa2', side: '#ffbfd0', top: '#fff5f8', dot: '#ffb3c7' },
    mobile: { bg0: '#f6fff9', bg1: '#bfe8d3', acc: '#2fb67a', side: '#b7e3cb', top: '#f5fff9', dot: '#9ad8b6' },
    glass: { bg0: '#fbf7ff', bg1: '#d3c4f3', acc: '#8f6cf0', side: '#d2c3f8', top: '#fbf9ff', dot: '#bba6f5' },
    beads: { bg0: '#f3fbff', bg1: '#b6def3', acc: '#2b9ad6', side: '#bfe2f5', top: '#f6fbff', dot: '#93cdef' },
    wire: { bg0: '#fffaf2', bg1: '#ffd6aa', acc: '#ff8a3d', side: '#ffd3a6', top: '#fffaf4', dot: '#ffbf85' },
  };
  const ELEV_MIN = -5 * DEG, ELEV_MAX = 40 * DEG;
  const YAW_K = 0.0095, ELEV_K = 0.006;          // ドラッグ 1px あたりの回転
  const SNAP_RELEASE = 13 * DEG, SNAP_DRAG = 4.5 * DEG, LEAVE_ZONE = 14 * DEG;

  let W = 0, H = 0, DPR = 1, S = 240, CX = 500, CY = 400, SHELF_W = 150;
  let slots = [];

  const game = { slot: 0, solved: [false, false, false, false, false], finaleDone: false, inst: null, seed: ((Date.now() % 100000) * 7919) >>> 0 };
  const st = {
    phase: 'boot', pt: 0, clock: 0, yaw: 0, elev: 18 * DEG, vy: 0, ve: 0, drag: null, idle: 0,
    leftZone: true, warm: 0, tickAcc: 0, tickN: 0, snapFrom: null, wobble: 0, next: -1,
    firstHint: true, aligned: false, autoRamp: 0, react: 0, land: [0, 0, 0, 0, 0], err: 1, closeness: 0,
    voiced: 0, frameMs: 0,
  };

  // ---------- 小道具 ----------
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOutBack = t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

  // ---------- レイアウト ----------
  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    SHELF_W = Math.max(110, Math.min(160, W * 0.13));
    const aw = W - SHELF_W;
    CX = aw / 2; CY = H * 0.47;
    S = Math.min(aw / 3.0, H / 2.85);
    const n = 5, r = Math.max(30, Math.min(52, (H - 60) / n / 2 - 12, SHELF_W / 2 - 16));
    const gap = Math.min(H - 60, n * (2 * r + 34)) / n;
    slots = [];
    for (let i = 0; i < n; i++) slots.push({ x: W - SHELF_W / 2, y: H / 2 + (i - (n - 1) / 2) * gap, r });
    if (game.inst) { bgCur = makeBg(game.inst.kind); bgPrev = null; bgFade = 1; }
    rebuildSlotCaches();
  }

  // ---------- はいけい ----------
  let bgCur = null, bgPrev = null, bgFade = 1;
  function makeBg(kind) {
    const th = THEME[kind];
    const c = document.createElement('canvas'); c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    const g = c.getContext('2d'); g.scale(DPR, DPR);
    const grd = g.createRadialGradient(CX, CY - 30, 30, CX, CY, Math.max(W, H) * 0.78);
    grd.addColorStop(0, th.bg0); grd.addColorStop(0.55, mix(th.bg0, th.bg1, 0.55)); grd.addColorStop(1, th.bg1);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // やわらかい まる模様
    let s = 12345;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 16; i++) {
      const x = r() * W, y = r() * H, rr = 40 + r() * 150;
      const gg = g.createRadialGradient(x, y, 0, x, y, rr);
      gg.addColorStop(0, 'rgba(255,255,255,0.22)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gg; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
    }
    for (let i = 0; i < 60; i++) {
      const x = r() * (W - SHELF_W), y = r() * H;
      g.fillStyle = 'rgba(255,255,255,' + (0.25 + r() * 0.4).toFixed(2) + ')';
      g.beginPath(); g.arc(x, y, 1 + r() * 2.2, 0, TAU); g.fill();
    }
    // たな
    const x0 = W - SHELF_W + 8;
    g.fillStyle = 'rgba(255,255,255,0.42)';
    rrect(g, x0, 14, SHELF_W - 22, H - 28, 34); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2; g.stroke();
    return c;
  }
  function mix(a, b, t) {
    const A = OBJ3D.hexToRgb(a), B = OBJ3D.hexToRgb(b);
    return 'rgb(' + Math.round(lerp(A[0], B[0], t)) + ',' + Math.round(lerp(A[1], B[1], t)) + ',' + Math.round(lerp(A[2], B[2], t)) + ')';
  }
  function rrect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // ふわふわ浮かぶ光の玉（待っている間も動き続ける）
  const motes = [];
  for (let i = 0; i < 14; i++) motes.push({ x: Math.random(), y: Math.random(), r: 6 + Math.random() * 18, v: 0.006 + Math.random() * 0.012, ph: Math.random() * TAU });

  // ---------- たな の 絵 ----------
  const slotCache = [];
  function rebuildSlotCaches() { for (let i = 0; i < 5; i++) slotCache[i] = makeSlotCanvas(i); }
  function makeSlotCanvas(i) {
    const r = slots[i].r, sz = Math.ceil(r * 2 * DPR);
    const c = document.createElement('canvas'); c.width = c.height = sz;
    const g = c.getContext('2d'); g.scale(DPR, DPR); g.translate(r, r);
    if (game.solved[i]) { const sc = r * 1.72 / 400; g.scale(sc, sc); PIC.draw[KINDS[i]](g, { clean: 1, face: 1 }); }
    else { g.globalAlpha = 0.95; PIC.icon[KINDS[i]](g, r * 0.95); }
    return c;
  }

  // ---------- ボールの絵（色ごとに一度だけ作る） ----------
  const sprites = new Map();
  function sprite(col, glossy) {
    const key = col + glossy;
    let s = sprites.get(key);
    if (s) return s;
    const Z = glossy ? 320 : 96;
    s = document.createElement('canvas'); s.width = s.height = Z;
    const g = s.getContext('2d'); g.scale(Z / 96, Z / 96);
    const c = OBJ3D.hexToRgb(col);
    const lt = c.map(v => Math.round(v + (255 - v) * 0.55)), dk = c.map(v => Math.round(v * 0.72)), dk2 = c.map(v => Math.round(v * 0.55));
    const grd = g.createRadialGradient(34, 30, 4, 48, 48, 48);
    grd.addColorStop(0, 'rgb(' + lt + ')'); grd.addColorStop(0.38, col); grd.addColorStop(0.86, 'rgb(' + dk + ')'); grd.addColorStop(1, 'rgb(' + dk2 + ')');
    g.fillStyle = grd; g.beginPath(); g.arc(48, 48, 47, 0, TAU); g.fill();
    if (glossy) {
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(32, 27, 13, 7.5, -0.7, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(64, 70, 6, 3.5, -0.7, 0, TAU); g.fill();
    } else {
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(33, 30, 8, 0, TAU); g.fill();
    }
    sprites.set(key, s);
    return s;
  }

  // ---------- 3D → 画面 ----------
  let m00 = 1, m02 = 0, m10 = 0, m11 = 1, m12 = 0, m20 = 0, m21 = 0, m22 = 1;
  let lxc = 0, lyc = 0, lzc = 0;
  function setRot(yaw, elev) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ce = Math.cos(elev), se = Math.sin(elev);
    m00 = cy; m02 = sy; m10 = sy * se; m11 = ce; m12 = -cy * se; m20 = -sy * ce; m21 = se; m22 = cy * ce;
  }
  function prj(x, y, z, arr, i) {
    lxc = m00 * x + m02 * z; lyc = m10 * x + m11 * y + m12 * z; lzc = m20 * x + m21 * y + m22 * z;
    const d = D - lzc, k = S * D / d;
    arr[i] = CX + lxc * k; arr[i + 1] = CY - lyc * k;
    return d;
  }
  const tmp = new Float32Array(2), tmpB = new Float32Array(2);
  const LX = -0.35, LY = 0.55, LZ = 0.76;

  function viewErr(yaw, elev, tg) {
    const a = OBJ3D.viewDir(yaw, elev), b = tg.dir;
    return Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
  }

  // ---------- 物を読みこむ ----------
  function loadSlot(i) {
    game.slot = i;
    const kind = KINDS[i];
    game.seed = (Math.imul(game.seed, 1103515245) + 12345) >>> 0;
    const inst = OBJ3D.build(kind, game.seed);
    inst.revealed = false;
    for (const p of inst.prims) {
      const n = p.t === 'ball' ? 3 : p.pts.length + (p.thread ? 2 : 0);
      p.s = new Float32Array(n * 2);
      p.ft = 0.12 + clamp((p.ux + 0.85) / 1.7, 0, 1) * 0.62;
      p.dk = D; p.k = S;
    }
    if (inst.glass) setupGlass(inst);
    game.inst = inst;
    st.yaw = inst.startYaw - 2.2; st.elev = inst.startElev; st.vy = st.ve = 0;
    st.leftZone = true; st.warm = 0; st.aligned = false; st.idle = 0; st.autoRamp = 0;
    bgPrev = bgCur; bgCur = makeBg(kind); bgFade = bgPrev ? 0 : 1;
  }

  // ---------- ガラスの はこ ----------
  function setupGlass(inst) {
    const h = inst.glass.h, cy = inst.glass.cy;
    const C = [];
    for (let i = 0; i < 8; i++) C.push([i & 1 ? h : -h, (i & 2 ? h : -h) + cy, i & 4 ? h : -h]);
    const faces = [
      { n: [-1, 0, 0], idx: [0, 2, 6, 4] }, { n: [1, 0, 0], idx: [1, 3, 7, 5] },
      { n: [0, -1, 0], idx: [0, 1, 5, 4] }, { n: [0, 1, 0], idx: [2, 3, 7, 6] },
      { n: [0, 0, -1], idx: [0, 1, 3, 2] }, { n: [0, 0, 1], idx: [4, 5, 7, 6] },
    ];
    const edges = [];
    const axisFace = { 1: [0, 1], 2: [2, 3], 4: [4, 5] };
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      if (a & bit) continue;
      const b = a | bit, adj = [];
      for (const ob of [1, 2, 4]) if (ob !== bit) adj.push(axisFace[ob][a & ob ? 1 : 0]);
      edges.push({ a, b, adj });
    }
    inst.glass.C = C; inst.glass.faces = faces; inst.glass.edges = edges;
    inst.glass.s = new Float32Array(16);
  }
  function glassProject(inst) {
    const G = inst.glass;
    const cc = [];
    for (let i = 0; i < 8; i++) { prj(G.C[i][0], G.C[i][1], G.C[i][2], G.s, i * 2); cc.push([lxc, lyc, lzc]); }
    for (const f of G.faces) {
      let x = 0, y = 0, z = 0; for (const i of f.idx) { x += cc[i][0]; y += cc[i][1]; z += cc[i][2]; }
      x /= 4; y /= 4; z /= 4;
      const n = f.n, nx = m00 * n[0] + m02 * n[2], ny = m10 * n[0] + m11 * n[1] + m12 * n[2], nz = m20 * n[0] + m21 * n[1] + m22 * n[2];
      f.front = (nx * -x + ny * -y + nz * (D - z)) > 0;
    }
  }
  function glassDraw(c, inst, front) {
    const G = inst.glass, s = G.s;
    for (const f of G.faces) {
      if (f.front !== front) continue;
      c.beginPath();
      f.idx.forEach((i, k) => k ? c.lineTo(s[i * 2], s[i * 2 + 1]) : c.moveTo(s[i * 2], s[i * 2 + 1]));
      c.closePath();
      c.fillStyle = front ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.20)';
      c.fill();
    }
    c.lineCap = 'round';
    for (const e of G.edges) {
      const isFront = G.faces[e.adj[0]].front || G.faces[e.adj[1]].front;
      if (isFront !== front) continue;
      c.beginPath(); c.moveTo(s[e.a * 2], s[e.a * 2 + 1]); c.lineTo(s[e.b * 2], s[e.b * 2 + 1]);
      c.strokeStyle = front ? 'rgba(130,120,190,0.45)' : 'rgba(150,140,200,0.25)'; c.lineWidth = front ? 4.5 : 3; c.stroke();
      c.strokeStyle = front ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.6)'; c.lineWidth = front ? 2.2 : 1.4; c.stroke();
    }
  }

  // ---------- 回る台 ----------
  const baseTop = new Float32Array(2 * 49), baseBot = new Float32Array(2 * 49), baseFace = new Float32Array(49);
  function drawBase(c, th) {
    const N = 48, R = OBJ3D.BASE_R, yT = OBJ3D.BASE_TOP, yB = yT - 0.13;
    // かげ
    prj(0, yB - 0.02, 0, tmp, 0);
    c.save(); c.translate(tmp[0], tmp[1] + 10);
    c.scale(1, 0.28 + 0.4 * Math.sin(Math.max(0, st.elev)));
    const sr = R * S * 1.18;
    const sg = c.createRadialGradient(0, 0, sr * 0.2, 0, 0, sr);
    sg.addColorStop(0, 'rgba(90,70,120,0.22)'); sg.addColorStop(1, 'rgba(90,70,120,0)');
    c.fillStyle = sg; c.beginPath(); c.arc(0, 0, sr, 0, TAU); c.fill();
    c.restore();
    for (let i = 0; i <= N; i++) {
      const a = i / N * TAU, ca = Math.cos(a), sa = Math.sin(a);
      prj(R * ca, yT, R * sa, baseTop, i * 2);
      const px = lxc, py = lyc, pz = lzc;
      prj(R * ca, yB, R * sa, baseBot, i * 2);
      const nx = m00 * ca + m02 * sa, ny = m10 * ca + m12 * sa, nz = m20 * ca + m22 * sa;
      baseFace[i] = nx * -px + ny * -py + nz * (D - pz);
    }
    const side = OBJ3D.hexToRgb(th.side);
    for (let i = 0; i < N; i++) {
      if (baseFace[i] + baseFace[i + 1] <= 0) continue;
      const a = (i + 0.5) / N * TAU;
      const nx = m00 * Math.cos(a) + m02 * Math.sin(a);
      const sh = 0.8 + 0.2 * clamp(-nx * 0.8 + 0.3, -1, 1);
      c.fillStyle = 'rgb(' + Math.round(side[0] * sh) + ',' + Math.round(side[1] * sh) + ',' + Math.round(side[2] * sh) + ')';
      c.beginPath();
      c.moveTo(baseTop[i * 2], baseTop[i * 2 + 1]); c.lineTo(baseTop[i * 2 + 2], baseTop[i * 2 + 3]);
      c.lineTo(baseBot[i * 2 + 2], baseBot[i * 2 + 3]); c.lineTo(baseBot[i * 2], baseBot[i * 2 + 1]);
      c.closePath(); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = 1; c.stroke();
    }
    c.beginPath();
    for (let i = 0; i < N; i++) i ? c.lineTo(baseTop[i * 2], baseTop[i * 2 + 1]) : c.moveTo(baseTop[0], baseTop[1]);
    c.closePath();
    c.fillStyle = th.top; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2; c.stroke();
    // 回っているのが分かる 目じるしの 点
    c.fillStyle = th.dot;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU, rr = R * 0.9, x = rr * Math.cos(a), z = rr * Math.sin(a);
      const big = i % 4 === 0 ? 0.06 : 0.035;
      prj(x, yT, z, tmp, 0); prj(x + big, yT, z, tmpB, 0);
      const ax = tmpB[0] - tmp[0], ay = tmpB[1] - tmp[1];
      prj(x, yT, z + big, tmpB, 0);
      const bx = tmpB[0] - tmp[0], by = tmpB[1] - tmp[1];
      c.save(); c.transform(ax, ay, bx, by, tmp[0], tmp[1]);
      c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.restore(); c.fill();
    }
  }

  // ---------- 破片を描く ----------
  function renderPrims(c, closeness, flashT) {
    const inst = game.inst, prims = inst.prims;
    const bobAmp = st.aligned ? 0 : 0.016 * (1 - closeness);
    const t = st.clock;
    for (const p of prims) {
      if (p.t === 'ball') {
        let y = p.c[1];
        if (p.bob) y += bobAmp * Math.sin(t * 1.4 + p.ph);
        p.dk = prj(p.c[0], y, p.c[2], p.s, 0); p.k = S * D / p.dk;
        if (p.anchor) { prj(p.c[0], y - p.r, p.c[2], p.s, 2); prj(p.anchor[0], p.anchor[1], p.anchor[2], p.s, 4); }
        else if (p.pin) prj(p.pin[0], p.pin[1], p.pin[2], p.s, 2);
      } else if (p.t === 'poly') {
        let ox = 0, oz = 0;
        if (p.bob) { ox = bobAmp * 0.9 * Math.sin(t * 0.9 + p.ph); oz = bobAmp * 0.9 * Math.cos(t * 0.8 + p.ph * 1.3); }
        const n = p.pts.length; let ds = 0;
        let fx = 0, fy = 0, fz = 0;
        for (let i = 0; i < n; i++) {
          const q = p.pts[i]; ds += prj(q[0] + ox, q[1], q[2] + oz, p.s, i * 2);
          if (!i) { fx = lxc; fy = lyc; fz = lzc; }
        }
        p.dk = ds / n;
        if (p.thread) { prj(p.top[0] + ox, p.top[1], p.top[2] + oz, p.s, n * 2); prj(p.thread[0], p.thread[1], p.thread[2], p.s, n * 2 + 2); }
        const nx = m00 * p.n[0] + m02 * p.n[2], ny = m10 * p.n[0] + m11 * p.n[1] + m12 * p.n[2], nz = m20 * p.n[0] + m21 * p.n[1] + m22 * p.n[2];
        p.front = (nx * -fx + ny * -fy + nz * (D - fz)) >= 0;
        p.lam = Math.abs(nx * LX + ny * LY + nz * LZ);
        p.face = Math.abs(nz);
      } else {
        const n = p.pts.length; let ds = 0;
        for (let i = 0; i < n; i++) { const q = p.pts[i]; ds += prj(q[0], q[1], q[2], p.s, i * 2); }
        p.dk = ds / n; p.k = S * D / p.dk;
      }
    }
    prims.sort((a, b) => b.dk - a.dk);
    const flashOn = flashT >= 0;
    for (const p of prims) {
      const fl = flashOn ? Math.max(0, 1 - Math.abs(flashT - p.ft) / 0.16) : 0;
      if (p.t === 'ball') drawBall(c, p, fl);
      else if (p.t === 'poly') drawPoly(c, p, fl);
      else drawWire(c, p, fl);
    }
  }
  function drawBall(c, p, fl) {
    const s = p.s, r = p.r * p.k;
    if (p.anchor && !p.weight) {
      c.strokeStyle = 'rgba(115,110,150,' + (0.5 * (1 - 0.65 * st.closeness)).toFixed(3) + ')'; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(s[2], s[3]);
      c.quadraticCurveTo((s[2] + s[4]) / 2 + 6 * Math.sin(st.clock + p.ph), (s[3] + s[5]) / 2, s[4], s[5]); c.stroke();
    } else if (p.pin) {
      c.strokeStyle = 'rgba(150,155,185,' + (0.55 * (1 - 0.5 * st.closeness)).toFixed(3) + ')'; c.lineWidth = Math.max(0.8, 0.0075 * p.k);
      c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke();
    }
    c.drawImage(sprite(p.col, p.glossy), s[0] - r, s[1] - r, r * 2, r * 2);
    if (p.anchor && !p.weight) {
      c.fillStyle = p.col; c.beginPath();
      c.moveTo(s[2], s[3] - r * 0.05); c.lineTo(s[2] - r * 0.13, s[3] + r * 0.14); c.lineTo(s[2] + r * 0.13, s[3] + r * 0.14); c.closePath(); c.fill();
    }
    if (fl > 0) { c.fillStyle = 'rgba(255,255,255,' + (fl * 0.75).toFixed(3) + ')'; c.beginPath(); c.arc(s[0], s[1], r * (1 + fl * 0.15), 0, TAU); c.fill(); }
  }
  function drawPoly(c, p, fl) {
    const s = p.s, n = p.pts.length;
    if (p.thread) {
      c.strokeStyle = 'rgba(115,110,150,' + (0.42 * (1 - 0.6 * st.closeness)).toFixed(3) + ')'; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(s[n * 2], s[n * 2 + 1]); c.lineTo(s[n * 2 + 2], s[n * 2 + 3]); c.stroke();
    }
    c.beginPath(); c.moveTo(s[0], s[1]);
    for (let i = 1; i < n; i++) c.lineTo(s[i * 2], s[i * 2 + 1]);
    c.closePath();
    const col = p.front ? p.col : p.back;
    const sh = p.front ? 0.7 + 0.3 * p.lam : 0.86 + 0.14 * p.lam;
    if (p.mode === 'glass') {
      const gl = Math.pow(p.face, 10) * 0.25;
      const r = Math.min(255, col[0] * sh + 255 * gl) | 0, g = Math.min(255, col[1] * sh + 255 * gl) | 0, b = Math.min(255, col[2] * sh + 255 * gl) | 0;
      c.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',0.9)'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 0.8; c.stroke();
    } else {
      c.fillStyle = 'rgb(' + (col[0] * sh | 0) + ',' + (col[1] * sh | 0) + ',' + (col[2] * sh | 0) + ')'; c.fill();
      c.strokeStyle = 'rgba(80,60,90,0.12)'; c.lineWidth = 1; c.stroke();
    }
    if (fl > 0) { c.fillStyle = 'rgba(255,255,255,' + (fl * 0.7).toFixed(3) + ')'; c.fill(); }
  }
  function drawWire(c, p, fl) {
    const s = p.s, n = p.pts.length;
    c.beginPath(); c.moveTo(s[0], s[1]);
    for (let i = 1; i < n; i++) c.lineTo(s[i * 2], s[i * 2 + 1]);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const w = Math.max(1, p.th * p.k);
    c.strokeStyle = p.col; c.lineWidth = w; c.stroke();
    if (!p.support && w > 2.5) {
      c.save(); c.translate(-w * 0.16, -w * 0.18);
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = w * 0.32; c.stroke();
      c.restore();
    }
    if (fl > 0 && !p.support) { c.strokeStyle = 'rgba(255,255,255,' + (fl * 0.8).toFixed(3) + ')'; c.lineWidth = w * 1.3; c.stroke(); }
  }

  // ---------- つぶつぶ ----------
  const parts = [];
  function spawn(type, x, y, o) {
    if (parts.length > 260) return;
    o = o || {};
    parts.push({
      type, x, y, vx: o.vx || 0, vy: o.vy || 0, life: 0, max: o.max || 1, size: o.size || 8, col: o.col || '#fff',
      rot: o.rot || 0, vr: o.vr || 0, g: o.g || 0,
    });
  }
  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt;
      if (p.type === 'conf') { p.vx *= 0.99; }
    }
  }
  function starPath(c, x, y, r, rot) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rot + i * Math.PI / 4, rr = i % 2 ? r * 0.36 : r;
      i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
  }
  function heartPath(c, x, y, r) {
    c.beginPath(); c.moveTo(x, y + r * 0.9);
    c.bezierCurveTo(x - r * 1.3, y + r * 0.1, x - r * 0.9, y - r * 1.0, x, y - r * 0.35);
    c.bezierCurveTo(x + r * 0.9, y - r * 1.0, x + r * 1.3, y + r * 0.1, x, y + r * 0.9);
    c.closePath();
  }
  function drawParts(c) {
    for (const p of parts) {
      const k = p.life / p.max, a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      c.globalAlpha = clamp(a, 0, 1);
      if (p.type === 'star') { c.fillStyle = p.col; starPath(c, p.x, p.y, p.size * (0.6 + 0.4 * Math.sin(k * Math.PI)), p.rot); c.fill(); }
      else if (p.type === 'heart') { c.fillStyle = p.col; heartPath(c, p.x, p.y, p.size); c.fill(); }
      else if (p.type === 'note') {
        c.fillStyle = p.col; c.strokeStyle = p.col; c.lineWidth = p.size * 0.22;
        c.beginPath(); c.ellipse(p.x, p.y, p.size * 0.55, p.size * 0.4, -0.4, 0, TAU); c.fill();
        c.beginPath(); c.moveTo(p.x + p.size * 0.48, p.y - p.size * 0.1); c.lineTo(p.x + p.size * 0.48, p.y - p.size * 1.6);
        c.quadraticCurveTo(p.x + p.size * 1.1, p.y - p.size * 1.2, p.x + p.size * 1.0, p.y - p.size * 0.8); c.stroke();
      } else if (p.type === 'bubble') {
        c.strokeStyle = 'rgba(120,190,240,0.9)'; c.lineWidth = 2;
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(p.x - p.size * 0.35, p.y - p.size * 0.35, p.size * 0.25, 0, TAU); c.fill();
      } else if (p.type === 'conf') {
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.cos(p.rot * 1.7)) + 0.2);
        c.fillStyle = p.col; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore();
      } else if (p.type === 'ring') {
        c.strokeStyle = p.col; c.lineWidth = 6 * (1 - k) + 1;
        c.beginPath(); c.arc(p.x, p.y, p.size * (0.2 + k), 0, TAU); c.stroke();
      }
    }
    c.globalAlpha = 1;
  }
  const SPARK = ['#ffffff', '#fff3a8', '#ffd1e8', '#c9f2ff'];
  const CONF = ['#ff7fa2', '#ffd45a', '#6cc46a', '#6cb8ff', '#b28cff', '#ff9b54'];

  // ---------- 生きもの の うごき ----------
  function blinkAt(t, times) { for (const b of times) { const u = (t - b) / 0.2; if (u > 0 && u < 1) return Math.sin(u * Math.PI); } return 0; }
  function creatureAnim(kind, t) {
    const a = { clean: 1, face: 1 }; let dx = 0, dy = 0, sc = 1;
    if (kind === 'balloon') {
      a.blink = blinkAt(t, [1.1, 2.4]); a.smile = 0.4 + 0.6 * Math.min(1, t * 2); a.glow = 0.5 + 0.5 * Math.sin(t * 5);
      dy = -Math.abs(Math.sin(t * 3.2)) * 12; sc = 1 + 0.03 * Math.sin(t * 6.4);
    } else if (kind === 'mobile') {
      const flapOn = (t > 0.25 && t < 1.0) || (t > 1.8 && t < 2.6) || t > 3.3;
      a.flap = flapOn ? (0.5 + 0.5 * Math.sin(t * 26)) * 0.7 : 0;
      a.beak = (t % 0.7) < 0.25 && t < 3.3 ? 1 : 0;
      a.blink = blinkAt(t, [1.4, 2.9]);
      dy = -Math.abs(Math.sin(t * 4.5)) * 8;
    } else if (kind === 'glass') {
      a.flap = 0.62 + 0.38 * Math.cos(t * 11); dy = Math.sin(t * 2.6) * 8;
    } else if (kind === 'beads') {
      a.tail = Math.sin(t * 9) * 0.3; dx = Math.sin(t * 2.3) * 10; a.bub = (t * 40) % 60;
    } else if (kind === 'wire') {
      a.ear = Math.sin(t * 7) * 0.16; a.blink = blinkAt(t, [2.0]); a.nose = Math.max(0, Math.sin(t * 22)) * 3;
      if (t > 0.5) dy = -Math.max(0, Math.sin((t - 0.5) * Math.PI * 2.4)) * 30;
    }
    if (st.react > 0) { const r = Math.sin((1 - st.react) * Math.PI); dy -= r * 34; sc *= 1 + 0.1 * r; }
    return { a, dx, dy, sc };
  }
  function creatureParticles(kind, x, y, sc, dt) {
    const rate = dt * 3.5;
    if (Math.random() > rate) return;
    const R = 160 * sc;
    if (kind === 'balloon') spawn('heart', x + (Math.random() - 0.5) * R * 1.6, y - R * 0.9, { vy: -70, vx: (Math.random() - 0.5) * 30, size: 12 + Math.random() * 8, col: '#ff8fb0', max: 1.4 });
    else if (kind === 'mobile') spawn('note', x + R * 0.6 + Math.random() * 40, y - R * 0.5, { vy: -60, vx: 40, size: 14, col: ['#3d7fd6', '#ff8fb0', '#2fb67a'][Math.random() * 3 | 0], max: 1.4 });
    else if (kind === 'glass') spawn('star', x + (Math.random() - 0.5) * R * 2.2, y + (Math.random() - 0.5) * R * 1.6, { size: 9 + Math.random() * 8, col: SPARK[Math.random() * 4 | 0], vr: 2, max: 0.9 });
    else if (kind === 'beads') spawn('bubble', x - R * 1.0, y - R * 0.3, { vy: -80, vx: -10, size: 6 + Math.random() * 8, max: 1.6 });
    else if (kind === 'wire') spawn('star', x + (Math.random() - 0.5) * R * 1.8, y + R * 0.9, { vy: -40, size: 10, col: '#ffd45a', vr: 3, max: 1.0 });
  }
  function drawPicture(c, kind, x, y, sc, a, alpha) {
    if (alpha <= 0) return;
    c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(sc, sc);
    PIC.draw[kind](c, a);
    c.restore();
  }

  // ---------- 状態の切りかえ ----------
  function setPhase(p) { st.phase = p; st.pt = 0; st.voiced = 0; }
  function nextSlot() {
    for (let k = 1; k <= 5; k++) { const i = (game.slot + k) % 5; if (!game.solved[i]) return i; }
    return (game.slot + 1) % 5;
  }
  function goSlot(i) {
    if (st.phase === 'leave' || st.phase === 'enter') return;
    st.next = i; setPhase('leave'); SND.swap();
  }
  function startSnap() {
    const tg = game.inst.tg;
    st.snapFrom = { yaw: st.yaw, elev: st.elev, dyaw: angDiff(tg.yaw, st.yaw), delev: tg.elev - st.elev };
    st.vy = st.ve = 0;
    setPhase('snap');
  }
  function onAligned() {
    if (window.LYRIA) LYRIA.duck(0.33, 4.2);
    const inst = game.inst;
    st.leftZone = false; st.aligned = true; st.idle = 0;
    spawn('ring', CX, CY, { size: S * 1.25, col: 'rgba(255,255,255,0.9)', max: 0.7 });
    if (!inst.revealed) { inst.revealed = true; setPhase('reveal'); SND.snap(); SND.arp(); }
    else { setPhase('mini'); SND.snapSmall(); }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * TAU, r = S * (0.4 + Math.random() * 0.6);
      spawn('star', CX + Math.cos(a) * r, CY + Math.sin(a) * r, { vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, size: 7 + Math.random() * 9, col: SPARK[i % 4], vr: 3, max: 0.9 + Math.random() * 0.5 });
    }
  }

  // ---------- 更新 ----------
  function update(dt) {
    st.pt += dt; st.idle += dt; st.clock += dt;
    st.wobble = Math.max(0, st.wobble - dt * 1.6);
    st.react = Math.max(0, st.react - dt * 1.8);
    for (let i = 0; i < 5; i++) st.land[i] = Math.max(0, st.land[i] - dt * 1.5);
    if (bgFade < 1) bgFade = Math.min(1, bgFade + dt * 2.2);
    updateParts(dt);
    const inst = game.inst, tg = inst.tg;
    if (st.freeze) { st.err = viewErr(st.yaw, st.elev, tg); st.closeness = clamp(1 - st.err / (45 * DEG), 0, 1); return; }
    switch (st.phase) {
      case 'enter': {
        const k = Math.min(1, st.pt / 0.9);
        st.yaw = inst.startYaw - (1 - easeOut(k)) * 2.2;
        st.elev = inst.startElev;
        if (k >= 1) setPhase('explore');
        break;
      }
      case 'explore': updateExplore(dt); break;
      case 'snap': {
        const k = Math.min(1, st.pt / 0.36), e = easeOutBack(k), f = st.snapFrom;
        st.yaw = f.yaw + f.dyaw * e; st.elev = f.elev + f.delev * e;
        if (k >= 1) { st.yaw = tg.yaw; st.elev = tg.elev; onAligned(); }
        break;
      }
      case 'reveal': if (st.pt >= 1.3) setPhase('alive'); break;
      case 'alive': {
        if (st.voiced === 0 && st.pt > 0.15) { st.voiced = 1; SND.voice(inst.kind); }
        if (st.voiced === 1 && st.pt > 1.6) { st.voiced = 2; SND.voice(inst.kind); }
        const an = creatureAnim(inst.kind, st.pt);
        creatureParticles(inst.kind, CX + an.dx, CY + an.dy, S * PX, dt);
        if (st.pt >= 3.4) { setPhase('fly'); SND.whoosh(); }
        break;
      }
      case 'fly': {
        const fp = flyPos(inst.kind, Math.min(1, st.pt / 1.5));
        if (Math.random() < dt * 20) spawn('star', fp.x, fp.y, { size: 6 + Math.random() * 6, col: SPARK[Math.random() * 4 | 0], vr: 2, max: 0.7 });
        if (st.pt >= 1.5) {
          const i = game.slot;
          const first = !game.solved[i];
          game.solved[i] = true; slotCache[i] = makeSlotCanvas(i); st.land[i] = 1;
          SND.pop();
          for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; spawn('star', slots[i].x, slots[i].y, { vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, size: 7, col: SPARK[k % 4], vr: 3, max: 0.7 }); }
          st.idle = 0;
          if (first && game.solved.every(Boolean) && !game.finaleDone) { game.finaleDone = true; setPhase('finale'); SND.finale(); if (window.LYRIA) LYRIA.scene(0); finaleConfetti(); }
          else setPhase('explore');
        }
        break;
      }
      case 'mini': if (st.pt >= 1.7) setPhase('explore'); break;
      case 'leave': {
        st.yaw += dt * 7 * Math.min(1, st.pt / 0.2);
        if (st.pt >= 0.45) { loadSlot(st.next); setPhase('enter'); }
        break;
      }
      case 'finale': {
        if (Math.random() < dt * 6) finaleConfetti(6);
        if (st.pt >= 6.8) { setPhase('explore'); st.idle = 0; }
        break;
      }
    }
    st.err = viewErr(st.yaw, st.elev, tg);
    st.closeness = clamp(1 - st.err / (45 * DEG), 0, 1);
  }

  function updateExplore(dt) {
    const inst = game.inst, tg = inst.tg;
    const err = viewErr(st.yaw, st.elev, tg);
    if (err > LEAVE_ZONE) st.leftZone = true;
    st.aligned = err < 0.6 * DEG;
    const d = st.drag;
    const speed = Math.hypot(st.vy, st.ve);
    if (d && d.rot && !d.locked) {
      st.autoRamp = 0;
      if (st.leftZone && err < SNAP_DRAG) { d.locked = true; startSnap(); return; }
    } else if (!d || !d.rot) {
      if (speed > 0.01) {
        st.yaw += st.vy * dt; st.elev = clamp(st.elev + st.ve * dt, ELEV_MIN, ELEV_MAX);
        const f = Math.exp(-dt * 2.6); st.vy *= f; st.ve *= f;
      }
      // 吸いつきは さわった直後だけ（ひとりでに回っているときは 絵の近くを 通りすぎるだけ）
      if (!st.aligned && err < SNAP_RELEASE && speed < 1.6 && st.idle < 3) {
        if (st.leftZone) { startSnap(); return; }
        // そろった後に ほんの少し ずらしただけなら、だまって もどす
        const k = Math.min(1, dt * 7);
        st.yaw += angDiff(tg.yaw, st.yaw) * k; st.elev += (tg.elev - st.elev) * k;
        st.vy *= 0.8; st.ve *= 0.8;
      }
      // しばらく さわらないと、台が ゆっくり回って 絵の近くを 通りすぎる
      if (!d && st.idle > 8 && !st.aligned) {
        st.autoRamp = Math.min(1, st.autoRamp + dt * 0.5);
        const dyaw = angDiff(tg.yaw, st.yaw);
        const near = Math.abs(dyaw) < 32 * DEG;
        st.yaw += (near ? 3.2 : 9) * DEG * dt * st.autoRamp;
        st.elev += (inst.hintElev - st.elev) * Math.min(1, dt * 0.9) * st.autoRamp;
      }
      if (inst.revealed && st.idle > 10 && !d) { goSlot(nextSlot()); return; }
    }
    // 近づくと ベルの音が 高くなる
    const lvl = err < 9 * DEG ? 3 : err < 18 * DEG ? 2 : err < 30 * DEG ? 1 : 0;
    if (lvl > st.warm && ((d && d.rot) || speed > 0.3)) SND.warm(lvl);
    st.warm = lvl;
    // 近いと きらきら
    const c = clamp(1 - err / (45 * DEG), 0, 1);
    if (c > 0.55 && Math.random() < dt * 30 * (c - 0.55) * 2) {
      const p = inst.prims[Math.random() * inst.prims.length | 0];
      if (p && p.s) spawn('star', p.s[0], p.s[1], { size: 5 + Math.random() * 6, col: SPARK[Math.random() * 4 | 0], vr: 2, max: 0.6 });
    }
  }

  function flyPos(kind, u) {
    const sl = slots[game.slot], e = easeInOut(u);
    let x = lerp(CX, sl.x, e), y = lerp(CY, sl.y, e) - Math.sin(u * Math.PI) * 130;
    const fade = 1 - u;
    if (kind === 'glass') { x += Math.sin(u * TAU * 2) * 40 * fade; y += Math.sin(u * TAU * 3) * 26 * fade; }
    else if (kind === 'beads') { y += Math.sin(u * TAU * 2.5) * 30 * fade; }
    else if (kind === 'wire') { y -= Math.abs(Math.sin(u * Math.PI * 3)) * 70 * fade; }
    else if (kind === 'mobile') { y += Math.sin(u * TAU * 1.5) * 30 * fade; }
    const sc = lerp(S * PX, sl.r * 1.72 / 400, e);
    return { x, y, sc };
  }
  function finaleConfetti(n) {
    n = n || 90;
    for (let i = 0; i < n; i++) {
      spawn('conf', Math.random() * (W - SHELF_W), -20 - Math.random() * 80, {
        vx: (Math.random() - 0.5) * 80, vy: 90 + Math.random() * 120, g: 30, size: 10 + Math.random() * 8,
        col: CONF[i % CONF.length], rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 8, max: 4 + Math.random() * 2,
      });
    }
  }

  // ---------- 描く ----------
  function draw() {
    const c = ctx, inst = game.inst, th = THEME[inst.kind];
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (bgPrev && bgFade < 1) { c.drawImage(bgPrev, 0, 0, W, H); c.globalAlpha = bgFade; }
    c.drawImage(bgCur, 0, 0, W, H); c.globalAlpha = 1;
    // 光の玉
    for (const m of motes) {
      const y = ((m.y - st.clock * m.v) % 1 + 1) % 1, x = m.x + Math.sin(st.clock * 0.3 + m.ph) * 0.02;
      c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.arc(x * (W - SHELF_W), y * H, m.r, 0, TAU); c.fill();
    }

    // 入る・出るときの 大きさ
    let sc = 1, al = 1;
    if (st.phase === 'enter') { const k = easeOut(Math.min(1, st.pt / 0.9)); sc = 0.7 + 0.3 * k; al = k; }
    else if (st.phase === 'leave') { const k = Math.min(1, st.pt / 0.45); sc = 1 - 0.3 * k; al = 1 - k; }
    c.save();
    c.globalAlpha = al;
    c.translate(CX, CY); c.scale(sc, sc); c.translate(-CX, -CY);

    // 絵が近いほど 明るくなる 光
    let glow = sstep(0.35, 1, st.closeness) * 0.75;
    if (st.phase === 'reveal') glow = Math.max(glow, 1 - st.pt / 1.3 * 0.4);
    if (st.phase === 'alive' || st.phase === 'mini') glow = Math.max(glow, 0.7);
    if (glow > 0.01) {
      const g = c.createRadialGradient(CX, CY, 10, CX, CY, S * 1.55);
      g.addColorStop(0, 'rgba(255,253,235,' + (0.95 * glow).toFixed(3) + ')');
      g.addColorStop(0.5, 'rgba(255,245,210,' + (0.45 * glow).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,245,210,0)');
      c.fillStyle = g; c.beginPath(); c.arc(CX, CY, S * 1.55, 0, TAU); c.fill();
    }

    const wob = st.wobble > 0 ? Math.sin(st.clock * 22) * 0.045 * st.wobble : 0;
    setRot(st.yaw + wob, st.elev);
    drawBase(c, th);
    // 生きものが 出ているあいだは、破片を うすくする
    let pa = 1;
    if (st.phase === 'reveal') pa = 1 - 0.72 * sstep(0.6, 1.25, st.pt);
    else if (st.phase === 'alive') pa = 0.28;
    else if (st.phase === 'fly') pa = 0.28 + 0.72 * sstep(0.15, 1.0, st.pt / 1.5);
    else if (st.phase === 'mini') pa = 1 - 0.55 * Math.min(sstep(0.15, 0.5, st.pt), 1 - sstep(1.25, 1.7, st.pt));
    c.globalAlpha = al * pa;
    if (inst.glass) { glassProject(inst); glassDraw(c, inst, false); }
    let flashT = -1;
    if (st.phase === 'reveal') flashT = st.pt;
    else if (st.phase === 'mini') flashT = st.pt * 1.3;
    renderPrims(c, st.closeness, flashT);
    if (inst.glass) glassDraw(c, inst, true);
    c.globalAlpha = al;

    // かくれていた絵
    if (st.phase === 'reveal') {
      const oa = sstep(0.6, 1.25, st.pt);
      drawPicture(c, inst.kind, CX, CY, S * PX * (1 + 0.04 * Math.sin(oa * Math.PI)), { clean: 1, face: 1 }, oa);
    } else if (st.phase === 'alive') {
      const an = creatureAnim(inst.kind, st.pt);
      drawPicture(c, inst.kind, CX + an.dx, CY + an.dy, S * PX * an.sc, an.a, 1);
    } else if (st.phase === 'mini') {
      const oa = Math.min(sstep(0.15, 0.5, st.pt), 1 - sstep(1.25, 1.7, st.pt));
      const an = creatureAnim(inst.kind, st.pt + 0.5);
      drawPicture(c, inst.kind, CX + an.dx * 0.5, CY + an.dy * 0.5, S * PX, an.a, oa * 0.95);
    }
    c.restore();

    if (st.phase === 'fly') {
      const u = Math.min(1, st.pt / 1.5), fp = flyPos(inst.kind, u);
      const an = creatureAnim(inst.kind, 3.4 + st.pt);
      drawPicture(c, inst.kind, fp.x, fp.y, fp.sc, an.a, 1);
    }
    drawParts(c);
    drawShelf(c);
    if (st.phase === 'finale') drawFinale(c);
    drawHand(c);
  }

  function drawShelf(c) {
    for (let i = 0; i < 5; i++) {
      const s = slots[i], cur = i === game.slot;
      const land = st.land[i];
      let sc = cur ? 1.1 : 1;
      if (land > 0) sc *= 1 + 0.25 * Math.sin(land * Math.PI);
      if (st.phase === 'finale') sc *= 0.0001 + clamp(Math.abs(st.pt - 3.4) - 2.6, 0, 1);
      const isNext = game.inst.revealed && st.phase === 'explore' && i === nextSlot() && !cur;
      const r = s.r * sc;
      c.fillStyle = 'rgba(120,100,160,0.16)'; c.beginPath(); c.arc(s.x + 2, s.y + 5, r + 2, 0, TAU); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(s.x, s.y, r, 0, TAU); c.fill();
      if (game.solved[i]) {
        const g = c.createRadialGradient(s.x, s.y, r * 0.3, s.x, s.y, r);
        g.addColorStop(0, '#fffdf2'); g.addColorStop(1, '#fff1c4');
        c.fillStyle = g; c.beginPath(); c.arc(s.x, s.y, r, 0, TAU); c.fill();
      }
      c.drawImage(slotCache[i], s.x - r, s.y - r, r * 2, r * 2);
      if (cur) {
        c.strokeStyle = THEME[KINDS[i]].acc; c.lineWidth = 5;
        c.beginPath(); c.arc(s.x, s.y, r + 5, 0, TAU); c.stroke();
      } else {
        c.strokeStyle = game.solved[i] ? '#ffd45a' : 'rgba(255,255,255,0.95)'; c.lineWidth = 3;
        c.beginPath(); c.arc(s.x, s.y, r + 1.5, 0, TAU); c.stroke();
      }
      if (isNext) {
        const p = 0.5 + 0.5 * Math.sin(st.clock * 5);
        c.strokeStyle = 'rgba(255,200,80,' + (0.4 + 0.5 * p).toFixed(3) + ')'; c.lineWidth = 4 + 3 * p;
        c.beginPath(); c.arc(s.x, s.y, r + 8 + 4 * p, 0, TAU); c.stroke();
      }
      if (game.solved[i] && Math.sin(st.clock * 2 + i * 1.7) > 0.97) spawn('star', s.x + (Math.random() - 0.5) * r * 1.6, s.y + (Math.random() - 0.5) * r * 1.6, { size: 6, col: '#fff3a8', vr: 3, max: 0.6 });
    }
  }

  function drawFinale(c) {
    const t = st.pt, R = Math.min(CX - 90, H / 2 - 90);
    for (let i = 0; i < 5; i++) {
      const s = slots[i];
      const ang = -Math.PI / 2 + i / 5 * TAU + t * 0.7;
      const ox = CX + Math.cos(ang) * R, oy = CY + Math.sin(ang) * R * 0.86;
      let k = 1;
      if (t < 0.9) k = easeInOut(t / 0.9); else if (t > 5.9) k = 1 - easeInOut((t - 5.9) / 0.9);
      const x = lerp(s.x, ox, k), y = lerp(s.y, oy, k) - Math.abs(Math.sin(t * 4 + i)) * 18 * k;
      const sc = lerp(s.r * 1.72 / 400, 0.4, k);
      const an = creatureAnim(KINDS[i], (t * 1.3 + i * 0.4) % 3.2 + 0.2);
      c.fillStyle = 'rgba(255,255,255,' + (0.7 * k).toFixed(3) + ')';
      c.beginPath(); c.arc(x, y, 200 * sc * 1.05, 0, TAU); c.fill();
      drawPicture(c, KINDS[i], x, y, sc, an.a, 1);
    }
  }

  // ---------- ゆびの おてほん ----------
  function handShape(c, x, y, press) {
    c.save(); c.translate(x, y); c.rotate(-0.25);
    const s = press ? 0.94 : 1; c.scale(s, s);
    c.fillStyle = 'rgba(255,255,255,0.92)'; c.strokeStyle = 'rgba(120,110,160,0.75)'; c.lineWidth = 3; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-9, 4); c.lineTo(-9, 44);
    c.quadraticCurveTo(-26, 36, -30, 50); c.quadraticCurveTo(-30, 60, -16, 72);
    c.quadraticCurveTo(-4, 92, 18, 96); c.quadraticCurveTo(44, 96, 46, 70);
    c.lineTo(46, 52); c.quadraticCurveTo(46, 42, 36, 42); c.quadraticCurveTo(34, 34, 24, 35);
    c.quadraticCurveTo(20, 28, 10, 31); c.lineTo(9, 4);
    c.quadraticCurveTo(0, -8, -9, 4); c.closePath();
    c.fill(); c.stroke();
    c.restore();
  }
  function drawHand(c) {
    if (st.phase !== 'explore' || st.drag) return;
    const inst = game.inst;
    const show = (st.firstHint && game.slot === 0 && !inst.revealed) || (!inst.revealed && st.idle > 4.5);
    if (!show) return;
    const T = 3.2, t = (st.idle + (st.firstHint ? 3 : 0)) % T;
    const tg = inst.tg;
    const dyaw = angDiff(tg.yaw, st.yaw), delev = tg.elev - st.elev;
    const vertical = Math.abs(dyaw) < 22 * DEG && Math.abs(delev) > 8 * DEG;
    const dirx = dyaw >= 0 ? 1 : -1, diry = delev >= 0 ? 1 : -1;
    let fade = 1;
    if (t < 0.35) fade = t / 0.35; else if (t > 2.6) fade = Math.max(0, 1 - (t - 2.6) / 0.4);
    const u = sstep(0.55, 2.2, t);
    let x, y, x0, y0, x1, y1;
    if (!vertical) { x0 = CX - dirx * S * 0.55; x1 = CX + dirx * S * 0.55; y0 = y1 = CY + S * 0.45; x = lerp(x0, x1, u); y = y0 - Math.sin(u * Math.PI) * 24; }
    else { x0 = x1 = CX + S * 0.62; y0 = CY - diry * S * 0.42; y1 = CY + diry * S * 0.42; x = x0; y = lerp(y0, y1, u); }
    c.save(); c.globalAlpha = fade * 0.9;
    // 動きの あと
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i <= 10; i++) {
      const k = i / 10; if (k > u) break;
      const px = vertical ? x0 : lerp(x0, x1, k), py = vertical ? lerp(y0, y1, k) : y0 - Math.sin(k * Math.PI) * 24;
      c.beginPath(); c.arc(px, py, 4 + 3 * k, 0, TAU); c.fill();
    }
    const press = t > 0.45 && t < 2.3;
    if (press) { c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 16 + 4 * Math.sin(st.clock * 8), 0, TAU); c.stroke(); }
    handShape(c, x, y, press);
    c.restore();
  }

  // ---------- 入力 ----------
  function ptOf(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function hitSlot(x, y) {
    for (let i = 0; i < 5; i++) { const s = slots[i]; if (Math.hypot(x - s.x, y - s.y) < s.r + 14) return i; }
    return -1;
  }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    SND.init();
    if (st.drag) return;
    const p = ptOf(e), now = performance.now();
    st.idle = 0; st.firstHint = false;
    st.drag = { id: e.pointerId, x0: p.x, y0: p.y, lx: p.x, ly: p.y, t0: now, lt: now, moved: 0, slot: hitSlot(p.x, p.y), rot: false, locked: false, vy: 0, ve: 0 };
    if (st.phase === 'explore') { st.vy = 0; st.ve = 0; }
    try { cv.setPointerCapture(e.pointerId); } catch (_) { /* なし */ }
  });
  cv.addEventListener('pointermove', e => {
    const d = st.drag;
    if (!d || d.id !== e.pointerId) return;
    e.preventDefault();
    const p = ptOf(e), now = performance.now();
    const dx = p.x - d.lx, dy = p.y - d.ly, dts = Math.max(4, now - d.lt) / 1000;
    d.lx = p.x; d.ly = p.y; d.lt = now; d.moved += Math.hypot(dx, dy);
    st.idle = 0;
    if (d.slot >= 0) return;
    if (!d.rot && d.moved > 8) d.rot = true;
    if (d.rot && !d.locked && st.phase === 'explore') {
      const ay = dx * YAW_K, e0 = st.elev;
      st.yaw += ay; st.elev = clamp(st.elev + dy * ELEV_K, ELEV_MIN, ELEV_MAX);
      const ae = st.elev - e0;
      d.vy = d.vy * 0.5 + (ay / dts) * 0.5; d.ve = d.ve * 0.5 + (ae / dts) * 0.5;
      st.vy = 0; st.ve = 0;
      st.tickAcc += Math.abs(ay) + Math.abs(ae);
      if (st.tickAcc > 9 * DEG) { st.tickAcc = 0; SND.tick(st.tickN++); }
    }
  });
  function endDrag(e) {
    const d = st.drag;
    if (!d || d.id !== e.pointerId) return;
    st.drag = null; st.idle = 0;
    const p = ptOf(e), dur = performance.now() - d.t0;
    if (d.moved < 14 && dur < 700) { handleTap(p.x, p.y, d.slot); return; }
    if (d.rot && !d.locked && st.phase === 'explore' && performance.now() - d.lt < 90) {
      st.vy = clamp(d.vy, -9, 9); st.ve = clamp(d.ve, -3, 3);
    }
  }
  cv.addEventListener('pointerup', endDrag);
  // iOS では 指をはなしたときにも 音を はじめる
  document.addEventListener('touchend', () => SND.init(), { passive: true });
  document.addEventListener('click', () => SND.init());
  cv.addEventListener('pointercancel', endDrag);
  function handleTap(x, y, slot) {
    if (slot >= 0) {
      if (slot !== game.slot && (st.phase === 'explore' || st.phase === 'mini')) goSlot(slot);
      else { st.land[slot] = 0.8; SND.tap(); }
      return;
    }
    if (st.phase === 'alive') {
      st.react = 1; SND.voice(game.inst.kind);
      for (let i = 0; i < 8; i++) creatureParticles(game.inst.kind, CX, CY, S * PX, 1);
      return;
    }
    if (st.phase === 'explore' || st.phase === 'mini' || st.phase === 'finale') {
      st.wobble = 1; SND.tap();
      for (let i = 0; i < 7; i++) { const a = Math.random() * TAU; spawn('star', x, y, { vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, size: 6 + Math.random() * 5, col: SPARK[i % 4], vr: 3, max: 0.6 }); }
    }
  }
  ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  document.addEventListener('visibilitychange', () => SND.suspend(document.hidden));
  window.addEventListener('resize', layout);

  // ---------- ループ ----------
  let lastT = 0;
  function frame(ts) {
    const now = ts / 1000;
    const dt = lastT ? Math.min(0.05, Math.max(0, now - lastT)) : 0.016;
    lastT = now;
    const t0 = performance.now();
    update(dt);
    draw();
    st.frameMs = st.frameMs * 0.95 + (performance.now() - t0) * 0.05;
    requestAnimationFrame(frame);
  }

  layout();
  loadSlot(0);
  setPhase('enter');
  requestAnimationFrame(frame);

  // テストや スクリーンショット用
  window.__d06 = {
    st, game, slots,
    target() { const t = game.inst.tg; return { yaw: t.yaw / DEG, elev: t.elev / DEG }; },
    setView(yawDeg, elevDeg) { st.yaw = yawDeg * DEG; st.elev = elevDeg * DEG; st.vy = st.ve = 0; },
    offset(dyDeg, deDeg) { const t = game.inst.tg; st.yaw = t.yaw + dyDeg * DEG; st.elev = t.elev + deDeg * DEG; st.vy = st.ve = 0; },
    goto(i) { goSlot(i); },
    screenOfTarget() { return { cx: CX, cy: CY, S, yawK: YAW_K, elevK: ELEV_K }; },
  };
})();
