'use strict';
// おさらの やま — 本体（状態・更新・入力・描画）
(() => {
  const { TAU, clamp, lerp, rand, randi, pick, dist, easeOut, easeIn, easeInOut, easeOutBack, rr, circ, ell, shade, rgba, mix, starPath, heartPath, cloudPath, fmt } = U;
  const ML = MODS.list;
  const VW = 1400, VH = 1000, TOTAL = 1000000;
  // おばあちゃんのお皿が顔を出す「洗った枚数」
  const G_TH = [3, 14, 40, 110, 320, 1200, 6000, 40000, 250000, 990000];
  // 機械の数 → 1秒あたり自動で洗う枚数
  const RATE = [0, 0, 0, 0, 0, 0.6, 1.5, 4, 15, 150, 1500];
  const DAY = 360; // 1日 = 6分
  const KEY = 'r01-sara-arai-v1';
  const Q = new URLSearchParams(location.search);
  const SPEED = clamp(parseFloat(Q.get('speed') || '1') || 1, 0.1, 400);
  if (Q.has('reset')) { try { localStorage.removeItem(KEY); } catch (e) { /* 保存できない環境 */ } }

  // ---------- 配置 ----------
  const SINK = { x: 700, y: 826, R: 170 };
  const BASIN = { x: 482, y: 650, w: 436, h: 372 };
  const JAR = { x: 46, y: 706, w: 170, h: 276, mx: 131, my: 728 };
  const PICK = { x: 358, y: 718 };
  const CAB = { x: 1036, y: 778, w: 356, h: 226 };
  const GMA = { x: 1214, y: 694 };
  const SLOT = i => ({ x: CAB.x + 46 + (i % 5) * 66, y: CAB.y + 62 + Math.floor(i / 5) * 92 });
  const FAUCET = { x: 700, y: 646 };
  const MT = { cx: 190, base: 644 };
  const CMT = { cx: 1255, base: 644 };
  const BELT = { x0: 470, x1: 1090, y: 598 };
  const IMG_R = 230, DS = 360;
  const ARM = MODS.ARM;

  // ---------- キャンバス ----------
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  let W = 0, H = 0, DPR = 1, SC = 1, OX = 0, OY = 0, VX0 = 0, VY0 = 0, VX1 = VW, VY1 = VH;
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
    cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
    SC = Math.min(W / VW, H / VH);
    OX = (W - VW * SC) / 2; OY = (H - VH * SC) / 2;
    VX0 = -OX / SC; VY0 = -OY / SC; VX1 = (W - OX) / SC; VY1 = (H - OY) / SC;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- 保存 ----------
  function fresh() { return { v: 1, lapW: 0, totW: 0, hand: 0, parts: 0, built: [], g: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], lap: 0, decor: 0, bld: -1, t: Date.now() }; }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return Object.assign(fresh(), s); } catch (e) { /* 壊れた保存は捨てる */ }
    return fresh();
  }
  const S = load();
  function save() { S.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 保存できない環境 */ } }
  const nBuilt = () => S.built.length;
  const has = i => S.built.length > i;
  const remaining = () => Math.max(0, TOTAL - S.lapW);
  // おばあちゃんのお皿は 山の いちばん さいごまで 残っている（機械が山を消しきっても 取り残さない）
  const reserve = () => (S.lap > 0 ? 0 : S.g.reduce((n, v) => n + (v ? 0 : 1), 0));
  const room = () => Math.max(0, remaining() - reserve());
  const machineRate = () => (room() <= 0 ? 0 : RATE[Math.min(nBuilt(), 10)]);
  const partRate = r => 0.3 * Math.sqrt(r);
  const decorCost = () => Math.round(80 * Math.pow(1.7, S.decor));

  // ---------- 実行中の状態 ----------
  const RT = {
    mode: 'title', t: 0, rt: 0, camY: 640, introT: 0, dayT: 0.1,
    sink: { p: null, st: 'empty', t: 0, arr: null, drag: null, measT: 0 },
    pickup: null, chute: null, chuteWait: 0.5,
    fx: [], parts: [], flights: [], belt: [], beltT: 0, beltOff: 0, bubbles: [], bubbleT: 1,
    glint: null, present: null, build: null,
    ptr: new Map(), touchT: 0, hint: null,
    arm: { ph: 0, x: ARM.rest[0], y: ARM.rest[1], lx: null, ly: null, pose: null },
    tramp: { dip: 0, busy: null },
    wob: 0, cwob: 0, shake: 0, disp: TOTAL - S.lapW, jarBump: 0, modWig: [], partFrac: 0,
    scrubE: 0, faucet: 0, finale: null, decorPop: 0, slideT: 4, birdT: 10, birds: [], saveT: 4,
    cabWig: [], gSpark: 0, gardenT: 0,
  };
  const GM = { t: 0, cheer: 0, sur: 0, look: 0, blink: false, blinkT: 2, happy: 0, sleep: 0, cheerT: 0, surT: 0, happyT: 0, bubble: 0, zT: 0 };
  const CLOUDS = [];
  for (let i = 0; i < 8; i++) CLOUDS.push({ x: rand(-150, 1500), y: rand(30, 340), w: rand(150, 270), v: rand(5, 15), near: i % 3 === 0 });

  // ---------- お皿 ----------
  const MC = U.canvas(40, 40); const MX = MC.getContext('2d', { willReadFrequently: true });
  function measure(P) {
    MX.clearRect(0, 0, 40, 40); MX.drawImage(P.dirt, 0, 0, 40, 40);
    const d = MX.getImageData(0, 0, 40, 40).data; let s = 0;
    for (let i = 3; i < d.length; i += 4) s += d[i];
    return s;
  }
  let plateSeq = 0;
  function newPlate(kind, gi) {
    const spec = kind === 'g' ? { g: gi, base: ART.GP[gi].base } : ART.randomSpec();
    const img = ART.renderPlate(spec, IMG_R);
    const dirt = ART.makeDirt(DS, kind === 'g' ? 'g' : 'n', kind !== 'g' && has(1));
    const P = { id: ++plateSeq, kind, gi, spec, img, dirt, dctx: dirt.getContext('2d'), d0: 1, frac: 1, clean: false, fade: 1, changed: false, shine: 0 };
    P.d0 = Math.max(1, measure(P));
    return P;
  }
  function drawPlate(g, P, x, y, r, rot) {
    const s = (IMG_R + 4) * (r / IMG_R);
    g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    g.drawImage(P.img, -s, -s, s * 2, s * 2);
    if (!P.clean || P.fade > 0) { g.globalAlpha = P.clean ? P.fade : 1; g.drawImage(P.dirt, -r, -r, r * 2, r * 2); }
    g.restore();
  }
  const BRUSH = (() => {
    const c = U.canvas(128, 128), g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
  })();
  function dab(P, lx, ly, rad, alpha) {
    const k = DS / 2 / SINK.R;
    const x = DS / 2 + lx * k, y = DS / 2 + ly * k, r = rad * k;
    const g = P.dctx;
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = alpha;
    g.drawImage(BRUSH, x - r, y - r, r * 2, r * 2);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    P.changed = true; P.rub = 0.3;
  }
  // しあげのおてつだい：残りが少なくなったら、こすっている間 汚れ全体がうすくなる（最後の1つを探し回らなくていい）
  function finishHelp(P, dt) {
    P.rub = Math.max(0, (P.rub || 0) - dt);
    if (!P.rub || P.frac == null || P.frac > 0.35) return;
    P.helpT = (P.helpT || 0) - dt;
    if (P.helpT > 0) return;
    P.helpT = 0.15;
    const g = P.dctx;
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.16;
    g.fillRect(0, 0, DS, DS);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    P.changed = true;
  }
  function dabLine(P, x0, y0, x1, y1, rad, alpha, step) {
    const d = Math.hypot(x1 - x0, y1 - y0); const n = Math.max(1, Math.ceil(d / step));
    const lim = (SINK.R + rad * 0.5) ** 2;
    for (let i = 1; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); if (x * x + y * y < lim) dab(P, x, y, rad, alpha); }
  }

  // ---------- 山 ----------
  const dirtyH = rem => (rem <= 0 ? 0 : Math.max(70, 1150 * Math.pow(rem / TOTAL, 0.32) + 14));
  const dirtyHW = h => Math.min(330, 34 + h * 0.62);
  const cleanH = w => (w < 0.5 ? 0 : Math.min(600, 36 + 70 * Math.pow(Math.log10(1 + w), 1.25)));
  const cleanHW = h => Math.min(250, 44 + h * 0.72);
  const mtY = (x, cx, base, h, hw) => { const s = Math.abs(x - cx) / hw; return s >= 1 ? base : base - h * (1 - Math.pow(s, 1.12)); };
  const mtHalf = (y, base, h, hw) => { const f = (base - y) / h; if (f <= 0) return hw; if (f >= 1) return 0; return hw * Math.pow(1 - f, 1 / 1.12); };
  function mtPath(g, cx, base, h, hw, seed) {
    g.beginPath(); g.moveTo(cx - hw - 12, base + 8);
    for (let x = cx - hw; x <= cx + hw; x += 9) g.lineTo(x, mtY(x, cx, base, h, hw) + Math.sin(x * 0.23 + seed) * 3 + Math.sin(x * 0.071 + seed * 2) * 4);
    g.lineTo(cx + hw + 12, base + 8); g.closePath();
  }
  const hsh = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const TEX_S = 1.4;
  const TD = { x0: -175, y0: MT.base - 1240, w: 730, h: 1262 };
  const TC = { x0: 985, y0: CMT.base - 640, w: 560, h: 662 };
  const texD = ART.mountainTexture(TD.w, TD.h, TEX_S, true, 7);
  const texC = ART.mountainTexture(TC.w, TC.h, TEX_S, false, 11);

  // ---------- 空 ----------
  const SKY = [
    [0.0, '#9aa6dc', '#ffc9ad', 0.12], [0.08, '#7cc6f2', '#dff3ff', 0], [0.56, '#7cc6f2', '#e6f5ff', 0],
    [0.64, '#7f86d6', '#ffbf98', 0.06], [0.71, '#414680', '#a77fae', 0.18], [0.78, '#232a5c', '#4a4583', 0.28],
    [0.93, '#232a5c', '#4a4583', 0.28], [1.0, '#9aa6dc', '#ffc9ad', 0.12],
  ];
  function skyAt(t) {
    for (let i = 0; i < SKY.length - 1; i++) {
      const a = SKY[i], b = SKY[i + 1];
      if (t >= a[0] && t <= b[0]) { const k = (t - a[0]) / (b[0] - a[0]); return { top: mix(a[1], b[1], k), bot: mix(a[2], b[2], k), dim: lerp(a[3], b[3], k) }; }
    }
    return { top: SKY[0][1], bot: SKY[0][2], dim: SKY[0][3] };
  }
  const isNight = () => RT.dayT > 0.72 && RT.dayT < 0.95;

  // ---------- 効果（つぶつぶ） ----------
  function fx(o) { if (RT.fx.length < 520) { o.t = 0; RT.fx.push(o); } }
  function sparkles(x, y, n, spread = 60, cols) {
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), s = rand(40, 200); fx({ type: 'spark', x: x + Math.cos(a) * rand(0, spread), y: y + Math.sin(a) * rand(0, spread), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rand(0.5, 1.0), r: rand(6, 13), col: cols ? pick(cols) : pick(['#fff7a8', '#ffffff', '#ffd1e8', '#c8f0ff']), rot: rand(0, TAU) }); }
  }
  function foamAt(x, y, n = 1) { for (let i = 0; i < n; i++) fx({ type: 'foam', x: x + rand(-30, 30), y: y + rand(-24, 24), vx: rand(-15, 15), vy: rand(-25, -5), r: rand(5, 15), life: rand(0.9, 2.2) }); }
  function splashAt(x, y, n = 14) { for (let i = 0; i < n; i++) { const a = rand(Math.PI * 1.05, Math.PI * 1.95); const s = rand(120, 330); fx({ type: 'drop', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rand(4, 8), life: rand(0.5, 0.9) }); } }
  function hearts(x, y, n) { for (let i = 0; i < n; i++) fx({ type: 'heart', x: x + rand(-50, 50), y: y + rand(-20, 20), vx: rand(-30, 30), vy: rand(-110, -60), s: rand(18, 34), life: rand(1.2, 2.0) }); }
  function confetti(x, y, n) {
    for (let i = 0; i < n; i++) { const a = rand(Math.PI * 1.1, Math.PI * 1.9), s = rand(200, 520); fx({ type: 'conf', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, rot: rand(0, TAU), vr: rand(-10, 10), col: pick(['#ff8fb1', '#ffd04d', '#5fc8e8', '#7fd6a0', '#b39cf2', '#ff9f68']), w: rand(8, 14), h: rand(5, 9), life: rand(1.4, 2.4) }); }
  }
  function firework(x, y) {
    const col = pick(['#ff8fb1', '#ffd04d', '#5fc8e8', '#7fd6a0', '#b39cf2', '#ffffff']);
    const col2 = pick(['#ffffff', '#fff3a0', '#ffd1e8']);
    for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU, s = rand(150, 260); fx({ type: 'fw', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, col: i % 3 ? col : col2, r: rand(6, 11), life: rand(1.1, 1.8) }); }
    sparkles(x, y, 8, 30, [col, col2]);
    AUD.firework();
  }

  // ---------- 部品（飛んでビンへ） ----------
  function spawnParts(n, x, y, val = 1, gap = 0.09) {
    for (let i = 0; i < n; i++) RT.parts.push({ x0: x + rand(-35, 35), y0: y + rand(-35, 35), t: -i * gap, dur: rand(0.65, 0.85), type: randi(0, 4), rot: rand(0, TAU), vr: rand(-9, 9), h: rand(140, 240), val, x1: JAR.mx + rand(-40, 40), y1: JAR.my + 10 });
  }
  function updateParts(dt) {
    for (let i = RT.parts.length - 1; i >= 0; i--) {
      const p = RT.parts[i]; p.t += dt / p.dur; p.rot += p.vr * dt;
      if (p.t >= 1) { RT.parts.splice(i, 1); S.parts += p.val; RT.jarBump = Math.min(1.4, RT.jarBump + 0.5); AUD.part(); }
    }
  }
  function emitMachinePart(val) {
    const em = [];
    for (let i = 4; i < nBuilt(); i++) em.push(ML[i].emit);
    if (!em.length) return;
    const [x, y] = pick(em);
    RT.parts.push({ x0: x, y0: y, t: 0, dur: rand(0.9, 1.3), type: randi(0, 4), rot: rand(0, TAU), vr: rand(-6, 6), h: rand(80, 200), val, x1: JAR.mx + rand(-40, 40), y1: JAR.my + 10 });
  }

  // ---------- 流し ----------
  function receivePlate(P, fx0, fy0, fr0) {
    const sk = RT.sink;
    sk.p = P; sk.st = 'arriving'; sk.t = 0; sk.arr = { x: fx0, y: fy0, r: fr0 }; sk.drag = null;
  }
  function sinkAccepts() { return RT.sink.st === 'empty' || (RT.sink.st === 'clean' && RT.sink.p && RT.sink.p.kind !== 'g'); }
  function clearCleanForNew() { if (RT.sink.st === 'clean' && RT.sink.p && RT.sink.p.kind !== 'g') sendClean(SINK.x, SINK.y, SINK.R); }
  function cleanTop() { const h = cleanH(S.lapW); return { x: CMT.cx, y: CMT.base - Math.max(20, h) }; }
  function sendClean(x, y, r) {
    const P = RT.sink.p; if (!P) return;
    RT.sink.p = null; RT.sink.st = 'empty'; RT.sink.drag = null;
    const top = cleanTop();
    RT.flights.push({ kind: 'clean', P, x0: x, y0: y, r0: r, x1: top.x + rand(-50, 50), y1: top.y + rand(8, 28), r1: 24, h: 230, t: 0, dur: 0.85, spin: rand(-5, 5), onEnd: landClean });
    AUD.whoosh();
  }
  function landClean(f) { RT.cwob = 1; AUD.clink(); sparkles(f.x1, f.y1, 6, 20); }
  function plateCleaned() {
    const sk = RT.sink, P = sk.p;
    P.clean = true; sk.st = 'clean'; sk.t = 0; P.fade = 1; P.shine = 1;
    AUD.sparkle(); RT.faucet = Math.max(RT.faucet, 0.8);
    sparkles(SINK.x, SINK.y, 18, SINK.R);
    if (P.kind === 'g') { GM.surT = 0.6; GM.happyT = 2; S.lapW = Math.min(TOTAL, S.lapW + 1); S.totW += 1; S.hand++; }
    else {
      S.lapW = Math.max(S.lapW, Math.min(TOTAL - reserve(), S.lapW + 1)); S.totW += 1; S.hand++;
      spawnParts(P.spec.rainbow ? 8 : 3, SINK.x, SINK.y);
      GM.happyT = 1.1;
    }
  }
  function spawnPickup() {
    RT.pickup = { p: newPlate('n'), st: 'drop', t: 0, x: 300, y: 600, drag: null };
    AUD.clatter(2);
  }
  function pickupPos() {
    const pk = RT.pickup;
    if (pk.st === 'drop') { const k = clamp(pk.t / 0.55, 0, 1); return { x: lerp(300, PICK.x, k), y: lerp(600, PICK.y, k) - Math.sin(k * Math.PI) * 70, r: 58 }; }
    if (pk.st === 'drag') return { x: pk.x, y: pk.y, r: 74 };
    if (pk.st === 'fly') { const k = easeInOut(clamp(pk.t, 0, 1)); return { x: lerp(pk.fx, SINK.x, k), y: lerp(pk.fy, SINK.y, k) - Math.sin(k * Math.PI) * 80, r: lerp(pk.fr, SINK.R, k) }; }
    if (pk.st === 'back') { const k = easeOut(clamp(pk.t, 0, 1)); return { x: lerp(pk.fx, PICK.x, k), y: lerp(pk.fy, PICK.y, k), r: lerp(74, 58, k) }; }
    return { x: PICK.x, y: PICK.y + Math.sin(RT.t * 3) * 3, r: 58 };
  }
  function dropPickup() {
    const pk = RT.pickup; if (!pk) return;
    const pos = { x: pk.x, y: pk.y };
    if (sinkAccepts()) { clearCleanForNew(); pk.st = 'fly'; pk.t = 0; pk.fx = pos.x; pk.fy = pos.y; pk.fr = 74; RT.sink.st = 'reserved'; AUD.whoosh(); }
    else { pk.st = 'back'; pk.t = 0; pk.fx = pos.x; pk.fy = pos.y; AUD.boing(); }
  }
  function launchTramp() {
    const sk = RT.sink; const P = sk.p;
    sk.p = null; sk.st = 'empty';
    RT.tramp.busy = { P, t: 0, launched: false };
  }
  function updateTramp(dt) {
    RT.tramp.dip = Math.max(0, RT.tramp.dip - dt * 3);
    const b = RT.tramp.busy; if (!b) return;
    b.t += dt;
    if (b.t > 0.35 && !b.bounced) { b.bounced = true; RT.tramp.dip = 1; AUD.boing(); }
    if (b.t > 0.55 && !b.launched) {
      b.launched = true;
      const [cx, cy] = ML[3].C; const top = cleanTop();
      RT.flights.push({ kind: 'clean', P: b.P, x0: cx, y0: cy - 14, r0: 34, x1: top.x + rand(-50, 50), y1: top.y + rand(8, 28), r1: 24, h: 340, t: 0, dur: 0.95, spin: rand(-8, 8), onEnd: landClean });
      RT.tramp.busy = null;
    }
  }
  function trampPlatePos(b) {
    const [cx, cy] = ML[3].C;
    if (b.t < 0.35) { const k = easeInOut(b.t / 0.35); return { x: lerp(SINK.x, cx, k), y: lerp(SINK.y, cy - 14, k) - Math.sin(k * Math.PI) * 120, r: lerp(SINK.R, 34, k) }; }
    const k = (b.t - 0.35) / 0.2; return { x: cx, y: cy - 14 + Math.sin(k * Math.PI) * 8, r: 34 };
  }
  function armRestTarget() { return [ARM.rest[0], ARM.rest[1] + Math.sin(RT.t * 2) * 5]; }
  function updateArm(dt, working) {
    const a = RT.arm;
    let tx, ty, k;
    if (working) {
      a.ph += dt * (has(6) ? 1.35 : 1);
      tx = SINK.x + Math.sin(a.ph * 2.3) * SINK.R * 0.74;
      ty = SINK.y + Math.sin(a.ph * 3.1 + 0.7) * SINK.R * 0.7;
      k = 1 - Math.exp(-dt * 14);
    } else { [tx, ty] = armRestTarget(); k = 1 - Math.exp(-dt * 5); }
    a.x = lerp(a.x, tx, k); a.y = lerp(a.y, ty, k);
    if (working) {
      const P = RT.sink.p;
      if (a.lx != null) dabLine(P, a.lx - SINK.x, a.ly - SINK.y, a.x - SINK.x, a.y - SINK.y, 42, 0.16, 12);
      a.lx = a.x; a.ly = a.y;
      if (Math.random() < dt * 9) foamAt(a.x, a.y, 1);
    } else { a.lx = null; a.ly = null; }
    a.pose = { W: [a.x, a.y] };
  }
  function updateSink(dt) {
    const sk = RT.sink;
    if (sk.st === 'arriving') { sk.t += dt; if (sk.t >= 0.32) { sk.st = 'dirty'; sk.t = 0; sk.arr = null; splashAt(SINK.x, SINK.y - 60, 10); AUD.splash(); } }
    const ok = room() > 0 && !RT.finale;
    if (has(0)) {
      if (!RT.chute && ok && !gBusySink()) { RT.chuteWait -= dt; if (RT.chuteWait <= 0) { RT.chute = { t: 0, p: newPlate('n') }; AUD.clink(); } }
      if (RT.chute) {
        RT.chute.t = Math.min(1, RT.chute.t + dt / 1.1);
        if (RT.chute.t >= 1 && sinkAccepts() && !gBusySink()) { clearCleanForNew(); receivePlate(RT.chute.p, ML[0].B[0], ML[0].B[1], 66); RT.chute = null; RT.chuteWait = 0.45; }
      }
    } else if (!RT.pickup && ok) spawnPickup();
    if (RT.pickup) {
      const pk = RT.pickup;
      if (pk.st === 'drop') { pk.t += dt; if (pk.t >= 0.55) { pk.st = 'wait'; AUD.clink(); } }
      else if (pk.st === 'fly') { pk.t += dt / 0.42; if (pk.t >= 1) { receivePlate(pk.p, SINK.x, SINK.y, SINK.R * 0.97); RT.pickup = null; } }
      else if (pk.st === 'back') { pk.t += dt / 0.35; if (pk.t >= 1) pk.st = 'wait'; }
    }
    const P = sk.p;
    const working = has(2) && sk.st === 'dirty' && P && P.kind !== 'g';
    if (has(2)) updateArm(dt, working);
    if (sk.st === 'dirty' && P) {
      finishHelp(P, dt);
      sk.measT -= dt;
      if (sk.measT <= 0 && P.changed) { sk.measT = 0.12; P.changed = false; P.frac = measure(P) / P.d0; if (P.frac < 0.07) plateCleaned(); }
    }
    if (sk.st === 'clean' && P) {
      sk.t += dt; P.fade = Math.max(0, 1 - sk.t / 0.35); P.shine = Math.max(0, P.shine - dt * 1.2);
      if (P.kind === 'g') { if (sk.t > 0.9) startPresent(); }
      else if (has(3) && !RT.tramp.busy && sk.t > 0.6 && !sk.drag) launchTramp();
    }
    updateTramp(dt);
    RT.faucet = Math.max(0, RT.faucet - dt);
    AUD.setWater(RT.faucet > 0 ? 1 : 0);
    if (RT.faucet > 0 && Math.random() < dt * 30) fx({ type: 'drop', x: FAUCET.x + rand(-4, 4), y: FAUCET.y + 30, vx: rand(-20, 20), vy: rand(150, 260), r: rand(3, 6), life: 0.35 });
  }

  // ---------- おばあちゃんのお皿 ----------
  function nextG() { if (S.lap > 0) return -1; for (let i = 0; i < 10; i++) if (!S.g[i]) return S.lapW >= G_TH[i] ? i : -1; return -1; }
  function gBusySink() { return (RT.sink.p && RT.sink.p.kind === 'g') || RT.flights.some(f => f.kind === 'g'); }
  function gBusy() { return !!RT.glint || !!RT.present || gBusySink() || RT.flights.some(f => f.kind === 'gdeliver'); }
  function glintPos() {
    const h = dirtyH(remaining());
    if (h < 120) return { x: MT.cx + rand(25, 50), y: MT.base - h * 0.5 };
    const yTop = Math.max(260, MT.base - h + 50), yBot = 600;
    const y = rand(Math.min(yTop, yBot - 10), yBot);
    const hw = mtHalf(y, MT.base, h, dirtyHW(h));
    const x = rand(Math.max(MT.cx - hw + 40, 40), Math.min(MT.cx + hw - 60, 390));
    return { x, y };
  }
  function updateGlint(dt) {
    if (!RT.glint && !gBusy() && !RT.finale && RT.mode === 'play') {
      const i = nextG();
      if (i >= 0) { const p = glintPos(); RT.glint = { i, x: p.x, y: p.y, t: 0, pull: null, ox: 0, oy: 0 }; GM.surT = 0.8; AUD.glint(); sparkles(p.x, p.y, 10, 20); }
    }
    const gl = RT.glint; if (!gl) return;
    gl.t += dt;
    const h = dirtyH(remaining());
    if (h < 40) { gl.y = lerp(gl.y, MT.base - 14, 0.1); }
    else if (gl.y < MT.base - h + 40) gl.y = MT.base - h * 0.5;
    if (!gl.pull) { gl.ox *= 0.8; gl.oy *= 0.8; if ((gl.t % 2.4) < dt) { AUD.glint(); sparkles(gl.x, gl.y, 5, 16); } }
  }
  function popGlint() {
    const gl = RT.glint; if (!gl) return;
    RT.glint = null; RT.wob = 1; GM.surT = 1.0;
    AUD.pon(); AUD.clatter(5); setTimeout(() => AUD.sparkle(), 120);
    for (let i = 0; i < 5; i++) fx({ type: 'tumble', x: gl.x + rand(-30, 30), y: gl.y + rand(-20, 10), vx: rand(-60, 120), vy: rand(-160, -60), rot: rand(0, TAU), vr: rand(-6, 6), base: pick(ART.BASES), life: 1.4 });
    const sx = gl.x + gl.ox, sy = gl.y + gl.oy;
    sparkles(sx, sy, 16, 30);
    const sk = RT.sink;
    if (sk.p && sk.p.kind !== 'g') {
      if (sk.st === 'clean') sendClean(SINK.x, SINK.y, SINK.R);
      else { const P = sk.p; sk.p = null; sk.st = 'empty'; RT.flights.push({ kind: 'bump', P, x0: SINK.x, y0: SINK.y, r0: SINK.R, x1: 330, y1: 610, r1: 30, h: 160, t: 0, dur: 0.6, spin: 3 }); }
    }
    if (RT.pickup && RT.pickup.st === 'fly') { RT.pickup.st = 'back'; RT.pickup.t = 0; RT.pickup.fx = SINK.x; RT.pickup.fy = SINK.y; }
    sk.st = 'reserved';
    const P = newPlate('g', gl.i);
    RT.flights.push({ kind: 'g', P, x0: sx, y0: sy, r0: 40, x1: SINK.x, y1: SINK.y, r1: SINK.R, h: 260, t: 0, dur: 0.8, spin: 0, onEnd: f => receivePlate(f.P, SINK.x, SINK.y, SINK.R) });
  }
  function startPresent() {
    const sk = RT.sink, P = sk.p;
    sk.p = null; sk.st = 'empty';
    RT.present = { i: P.gi, P, x: SINK.x, y: SINK.y, r: SINK.R, t: 0, drag: null };
    AUD.musicBox(ART.GP[P.gi].notes);
    GM.cheerT = 0.8;
  }
  function updatePresent(dt) {
    const pr = RT.present; if (!pr) return;
    pr.t += dt;
    if (!pr.drag) { const k = 1 - Math.exp(-dt * 4); pr.x = lerp(pr.x, 700, k); pr.y = lerp(pr.y, 430 + Math.sin(pr.t * 2) * 8, k); pr.r = lerp(pr.r, 120, k); }
    else pr.r = lerp(pr.r, 90, 1 - Math.exp(-dt * 8));
    if (Math.random() < dt * 8) sparkles(pr.x, pr.y, 1, pr.r);
    if (pr.t > 16 && !pr.drag) deliverPresent();
  }
  function deliverPresent() {
    const pr = RT.present; if (!pr) return;
    RT.present = null;
    const s = SLOT(pr.i);
    RT.flights.push({ kind: 'gdeliver', P: pr.P, gi: pr.i, x0: pr.x, y0: pr.y, r0: pr.r, x1: s.x, y1: s.y, r1: 29, h: 120, t: 0, dur: 0.8, spin: 0, onEnd: f => {
      S.g[f.gi] = 1; save();
      GM.cheerT = 2.6; RT.cabWig[f.gi] = 1;
      hearts(GMA.x, GMA.y - 40, 10); sparkles(s.x, s.y, 20, 30);
      AUD.fanfare(); setTimeout(() => AUD.hum(), 900);
      spawnParts(10, GMA.x - 40, GMA.y - 60, 1, 0.07);
      if (S.g.every(v => v)) { confetti(700, 300, 80); setTimeout(() => { firework(500, 200); firework(900, 160); }, 600); }
    } });
    AUD.whoosh();
  }

  // ---------- 機械を組み立てる ----------
  function startBuild(i, fromSave) {
    const M = ML[i];
    if (!fromSave) S.parts -= M.cost;
    S.bld = i;
    const pieces = M.pieces.map((pc, k) => ({ k, x: JAR.mx, y: JAR.my, hx: M.homes[k][0], hy: M.homes[k][1], tx: pc.cx, ty: pc.cy, s: Math.min(1, 150 / Math.max(pc.w, pc.h)), placed: false, drag: null, ft: -k * 0.18, snapT: 0, ret: 0, bob: rand(0, TAU), sx0: 0, sy0: 0, rx0: 0, ry0: 0 }));
    RT.build = { i, ph: 'pop', t: 0, pieces, color: -1, cans: null };
    RT.jarBump = 1.5; AUD.jarFull();
    save();
  }
  function piecePos(pc) {
    if (pc.placed) { const k = easeOut(clamp(pc.snapT, 0, 1)); return { x: lerp(pc.sx0, pc.tx, k), y: lerp(pc.sy0, pc.ty, k), s: lerp(pc.s * 1.1, 1, k) }; }
    if (pc.drag != null) return { x: pc.x, y: pc.y, s: pc.s * 1.12 };
    if (pc.ft < 1) { const k = easeOut(clamp(pc.ft, 0, 1)); return { x: lerp(JAR.mx, pc.hx, k), y: lerp(JAR.my, pc.hy, k) - Math.sin(k * Math.PI) * 160, s: pc.s * clamp(pc.ft * 2, 0.2, 1) }; }
    if (pc.ret > 0) { const k = easeOut(1 - pc.ret); return { x: lerp(pc.rx0, pc.hx, k), y: lerp(pc.ry0, pc.hy, k), s: pc.s }; }
    return { x: pc.hx, y: pc.hy + Math.sin(RT.t * 2 + pc.bob) * 7, s: pc.s };
  }
  function dropPiece(pc) {
    const M = ML[RT.build.i];
    const [bx, by, bw, bh] = M.box;
    const d = dist(pc.x, pc.y, pc.tx, pc.ty);
    const inBox = pc.x > bx - 30 && pc.x < bx + bw + 30 && pc.y > by - 30 && pc.y < by + bh + 30;
    pc.drag = null;
    if (d < 160 || (inBox && M.pieces.length > 1 && d < 260)) {
      pc.placed = true; pc.snapT = 0; pc.sx0 = pc.x; pc.sy0 = pc.y;
      AUD.snap(); RT.shake = Math.max(RT.shake, 0.18); sparkles(pc.tx, pc.ty, 12, 40);
    } else { pc.ret = 1; pc.rx0 = pc.x; pc.ry0 = pc.y; AUD.boing(); }
  }
  function updateBuild(dt) {
    if (!RT.build && !RT.finale && RT.mode === 'play') {
      const i = nBuilt();
      if (S.bld >= 0 && S.bld === i) startBuild(i, true);
      else if (i < ML.length) { if (S.parts >= ML[i].cost) startBuild(i); }
      else if (S.parts >= decorCost()) {
        S.parts -= decorCost(); S.decor++; RT.decorPop = 1; save();
        AUD.fanfare(); firework(rand(500, 900), rand(120, 260)); confetti(700, 420, 40);
      }
    }
    RT.decorPop = Math.max(0, RT.decorPop - dt);
    const b = RT.build; if (!b) return;
    b.t += dt;
    for (const pc of b.pieces) {
      if (pc.ft < 1) pc.ft += dt / 0.7;
      if (pc.ret > 0) pc.ret = Math.max(0, pc.ret - dt / 0.35);
      if (pc.placed && pc.snapT < 1) pc.snapT += dt / 0.22;
    }
    if (b.ph === 'pop' && b.pieces.every(pc => pc.ft >= 1)) { b.ph = 'pieces'; b.t = 0; }
    if (b.ph === 'pieces' && b.pieces.every(pc => pc.placed && pc.snapT >= 1)) {
      b.ph = 'assembled'; b.t = 0; AUD.snap(); setTimeout(() => AUD.snap(), 120); RT.shake = 0.45;
      const [bx, by, bw, bh] = ML[b.i].box; sparkles(bx + bw / 2, by + bh / 2, 30, Math.max(bw, bh) / 2);
    }
    if (b.ph === 'assembled' && b.t > 0.7) {
      b.ph = 'paint'; b.t = 0;
      const [cx, cy] = ML[b.i].cans;
      b.cans = ML[b.i].colors.map((c, j) => ({ c, j, x: clamp(cx + (j - 1) * 130, 120, 1280), y: clamp(cy, 140, 560) }));
      AUD.pop();
    }
    if (b.ph === 'painting' && b.t > 0.9) { b.ph = 'active'; b.t = 0; AUD.fanfare(); const [bx, by, bw, bh] = ML[b.i].box; confetti(bx + bw / 2, by + bh / 2, 50); }
    if (b.ph === 'active' && b.t > 1.3) finishBuild();
  }
  function choosePaint(j) {
    const b = RT.build; if (!b || b.ph !== 'paint') return;
    b.color = j; b.ph = 'painting'; b.t = 0; AUD.paint();
    const can = b.cans[j]; const [bx, by, bw, bh] = ML[b.i].box;
    for (let i = 0; i < 18; i++) fx({ type: 'blob', x0: can.x, y0: can.y - 30, x1: bx + rand(0, bw), y1: by + rand(0, bh), col: can.c, r: rand(10, 22), life: rand(0.4, 0.7), h: rand(60, 160) });
  }
  function finishBuild() {
    const b = RT.build; const i = b.i;
    S.built.push(b.color); S.bld = -1; RT.build = null; save();
    RT.modWig[i] = 1;
    if (i === 0 && RT.pickup && RT.pickup.st !== 'fly') { if (!RT.chute) RT.chute = { t: 0.2, p: RT.pickup.p }; RT.pickup = null; }
    if (i === 0) RT.chuteWait = 0.3;
  }

  // ---------- 機械（全自動） ----------
  function updateMachines(dt) {
    const rate = machineRate();
    if (rate > 0) {
      const add = Math.min(room(), rate * dt);
      S.lapW += add; S.totW += add;
      const pr = partRate(rate);
      const per = Math.max(1, Math.ceil(pr / 3));
      RT.partFrac += pr * dt;
      while (RT.partFrac >= per) { RT.partFrac -= per; emitMachinePart(per); }
      RT.beltT -= dt;
      if (RT.beltT <= 0) { RT.beltT = (1 / Math.min(rate, 3.2)) * rand(0.8, 1.2); RT.belt.push({ x: BELT.x0 + 8, base: pick(ART.BASES), n: rate < 2 ? 1 : rate < 10 ? 2 : rate < 100 ? 3 : 5, clean: false }); }
      if (Math.random() < dt * 2) AUD.chug();
    }
    const bs = 70 + 45 * Math.log10(1 + rate);
    RT.beltOff = (RT.beltOff + bs * dt) % 26;
    for (let i = RT.belt.length - 1; i >= 0; i--) {
      const it = RT.belt[i]; it.x += bs * dt;
      if (it.x > 642) it.clean = true;
      if (it.x >= BELT.x1 - 6) {
        RT.belt.splice(i, 1);
        const top = cleanTop();
        RT.flights.push({ kind: 'hop', base: it.base, n: it.n, x0: it.x, y0: BELT.y - 8, x1: top.x + rand(-60, 60), y1: top.y + rand(10, 40), r0: 40, r1: 36, h: 120, t: 0, dur: 0.6, spin: rand(-2, 2), onEnd: f => { RT.cwob = Math.min(1, RT.cwob + 0.3); if (Math.random() < 0.5) AUD.clink(); } });
      }
    }
    if (!has(4)) RT.belt.length = 0;
    if (has(6)) {
      RT.bubbleT -= dt;
      if (RT.bubbleT <= 0 && RT.bubbles.length < 7) { RT.bubbleT = rand(1.6, 2.8); RT.bubbles.push({ x: 990, y: 318, r: 6, R: rand(30, 54), vx: rand(-38, -8), vy: rand(-24, -8), t: 0, life: rand(12, 18), ph: rand(0, TAU) }); }
    }
    for (let i = RT.bubbles.length - 1; i >= 0; i--) {
      const b = RT.bubbles[i]; b.t += dt; b.r = lerp(b.r, b.R, 1 - Math.exp(-dt * 2));
      b.x += (b.vx + Math.sin(b.t * 1.3 + b.ph) * 14) * dt; b.y += (b.vy + Math.cos(b.t * 1.1 + b.ph) * 8) * dt;
      if (b.t > b.life || b.y < VY0 - 80 || b.x < VX0 - 80) { RT.bubbles.splice(i, 1); }
    }
    for (let i = 0; i < ML.length; i++) if (RT.modWig[i]) RT.modWig[i] = Math.max(0, RT.modWig[i] - dt * 1.6);
    for (let i = 0; i < 10; i++) if (RT.cabWig[i]) RT.cabWig[i] = Math.max(0, RT.cabWig[i] - dt * 1.5);
    if (has(1) && (Math.random() < dt * 14)) fx({ type: 'drop', x: 421 + rand(-34, 34), y: 660, vx: rand(-10, 10), vy: rand(200, 280), r: rand(2.5, 4.5), life: 0.32 });
    if (has(4) && rate > 0 && Math.random() < dt * 3) fx({ type: 'puff', x: 693 + rand(-6, 6), y: 388, vx: rand(-10, 10), vy: rand(-50, -30), r: rand(8, 16), life: rand(1.5, 2.5) });
  }

  // ---------- まわりの世界 ----------
  function updateAmbient(dt) {
    RT.dayT = (RT.dayT + dt / DAY) % 1;
    for (const c of CLOUDS) { c.x += c.v * dt; if (c.x > VX1 + 200) { c.x = VX0 - 200; c.y = rand(30, 340); } }
    RT.slideT -= dt;
    const h = dirtyH(remaining());
    if (RT.slideT <= 0 && h > 60 && RT.mode !== 'title') {
      RT.slideT = rand(5, 12);
      const y = rand(Math.max(80, MT.base - h + 30), 520);
      const x = MT.cx + mtHalf(y, MT.base, h, dirtyHW(h)) - 10;
      fx({ type: 'tumble', x, y, vx: rand(30, 90), vy: rand(-40, 0), rot: rand(0, TAU), vr: rand(-4, 4), base: pick(ART.BASES), life: 1.6 });
      AUD.clink();
    }
    RT.birdT -= dt;
    if (RT.birdT <= 0) { RT.birdT = rand(14, 30); if (!isNight()) RT.birds.push({ x: VX1 + 40, y: rand(60, 220), v: rand(60, 95), ph: rand(0, TAU), n: randi(2, 3) }); }
    for (let i = RT.birds.length - 1; i >= 0; i--) { const b = RT.birds[i]; b.x -= b.v * dt; if (b.x < VX0 - 100) RT.birds.splice(i, 1); }
    RT.gardenT = remaining() <= 0 ? RT.gardenT + dt : 0;
    RT.wob = Math.max(0, RT.wob - dt * 1.4); RT.cwob = Math.max(0, RT.cwob - dt * 2);
    RT.shake = Math.max(0, RT.shake - dt * 2.2); RT.jarBump = Math.max(0, RT.jarBump - dt * 3);
  }
  function updateFx(dt) {
    for (let i = RT.fx.length - 1; i >= 0; i--) {
      const f = RT.fx[i]; f.t += dt;
      if (f.t >= f.life) { if (f.type === 'foam' && Math.random() < 0.15) AUD.pop(); RT.fx.splice(i, 1); continue; }
      switch (f.type) {
        case 'drop': case 'tumble': case 'conf': case 'fw': f.vy += (f.type === 'fw' ? 160 : f.type === 'conf' ? 380 : 700) * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.vr) f.rot += f.vr * dt; if (f.type === 'conf' || f.type === 'fw') { f.vx *= 0.985; } break;
        case 'spark': f.vx *= 0.92; f.vy *= 0.92; f.x += f.vx * dt; f.y += f.vy * dt; break;
        case 'foam': case 'heart': case 'puff': case 'zz': f.x += f.vx * dt; f.y += f.vy * dt; break;
        default: break;
      }
    }
  }
  function updateGrandma(dt) {
    GM.t += dt;
    GM.blinkT -= dt; if (GM.blinkT < 0) { GM.blink = true; if (GM.blinkT < -0.14) { GM.blink = false; GM.blinkT = rand(2, 5); } }
    GM.cheerT -= dt; GM.surT -= dt; GM.happyT -= dt;
    const k = 1 - Math.exp(-dt * 8);
    GM.cheer = lerp(GM.cheer, GM.cheerT > 0 ? 1 : RT.present ? 0.45 : 0, k);
    GM.sur = lerp(GM.sur, GM.surT > 0 ? 1 : 0, k);
    GM.happy = lerp(GM.happy, GM.happyT > 0 ? 1 : 0, k);
    const tgt = RT.glint ? -1 : RT.present ? -0.7 : RT.sink.st === 'dirty' ? -0.5 : 0;
    GM.look = lerp(GM.look, tgt, 1 - Math.exp(-dt * 4));
    const sleepy = isNight() && !RT.glint && !RT.present && GM.cheerT <= 0 && GM.surT <= 0;
    GM.sleep = lerp(GM.sleep, sleepy ? 1 : 0, 1 - Math.exp(-dt * 1.5));
    GM.bubble = lerp(GM.bubble, RT.glint ? 1 : 0, 1 - Math.exp(-dt * 5));
    if (GM.sleep > 0.7) { GM.zT -= dt; if (GM.zT <= 0) { GM.zT = 1.1; fx({ type: 'zz', x: GMA.x + 40, y: GMA.y - 50, vx: rand(10, 25), vy: -28, r: rand(6, 10), life: 2.2 }); } }
  }
  function updateFinale(dt) {
    if (!RT.finale && RT.mode === 'play' && remaining() <= 0) {
      const allG = S.lap > 0 || S.g.every(v => v);
      if (allG && !gBusy() && !RT.sink.p && !RT.flights.length && !RT.build && !RT.tramp.busy) { RT.finale = { t: 0, fwT: 0 }; AUD.fanfare(); GM.cheerT = 9; confetti(700, 300, 90); }
    }
    const F = RT.finale; if (!F) return;
    F.t += dt;
    if (F.t < 9) { F.fwT -= dt; if (F.fwT <= 0) { F.fwT = rand(0.35, 0.7); firework(rand(300, 1100), rand(80, 300)); } GM.cheerT = Math.max(GM.cheerT, 0.4); }
    F.balloon = clamp((F.t - 6) / 1.5, 0, 1);
    F.lift = clamp((F.t - 9) / 6, 0, 1);
    F.dropP = F.t > 15 ? clamp((F.t - 15) / 2.2, 0, 1) : null;
    if (F.t >= 17.2 && !F.landed) {
      F.landed = true; AUD.thump(); AUD.clatter(8); RT.shake = 1.2;
      S.lap++; S.lapW = 0; RT.disp = TOTAL; RT.belt.length = 0; save();
    }
    if (F.t > 20) RT.finale = null;
  }

  // ---------- ヒント（ことばのかわりに指で見せる） ----------
  function hintTarget() {
    const b = RT.build;
    if (b && b.ph === 'pieces') { const pc = b.pieces.find(p => !p.placed && p.drag == null && p.ret <= 0); if (pc) { const pp = piecePos(pc); return { key: 'pc' + b.i + pc.k, type: 'drag', fx: pp.x, fy: pp.y, tx: pc.tx, ty: pc.ty }; } }
    if (b && b.ph === 'paint') return { key: 'paint' + b.i, type: 'tap', x: b.cans[1].x, y: b.cans[1].y - 10 };
    if (RT.present && !RT.present.drag) return { key: 'present', type: 'drag', fx: RT.present.x, fy: RT.present.y, tx: GMA.x, ty: GMA.y + 20 };
    if (RT.glint && !RT.glint.pull) return { key: 'glint' + RT.glint.i, type: 'drag', fx: RT.glint.x, fy: RT.glint.y, tx: SINK.x, ty: SINK.y };
    const sk = RT.sink;
    if (sk.st === 'clean' && sk.p && sk.p.kind !== 'g' && !has(3)) { const t = cleanTop(); return { key: 'clean', type: 'drag', fx: SINK.x, fy: SINK.y, tx: t.x - 40, ty: t.y + 40 }; }
    if (sk.st === 'dirty' && (!has(2) || (sk.p && sk.p.kind === 'g'))) return { key: 'scrub', type: 'scrub', x: SINK.x, y: SINK.y };
    if (RT.pickup && RT.pickup.st === 'wait' && sk.st === 'empty') return { key: 'pick', type: 'drag', fx: PICK.x, fy: PICK.y, tx: SINK.x, ty: SINK.y };
    return null;
  }
  function updateHint(rdt) {
    if (RT.mode !== 'play' || RT.ptr.size || RT.finale) { RT.hint = null; return; }
    const idle = RT.rt - RT.touchT;
    const need = nBuilt() < 4 ? 3.5 : 7;
    if (idle < need) { RT.hint = null; return; }
    const h = hintTarget();
    if (!h) { RT.hint = null; return; }
    if (!RT.hint || RT.hint.key !== h.key) { RT.hint = h; RT.hint.t = 0; }
    else { Object.assign(RT.hint, h, { t: RT.hint.t + rdt }); }
  }

  // ---------- 入力 ----------
  function toV(e) { return { x: (e.clientX - OX) / SC, y: (e.clientY - OY) / SC - RT.camY }; }
  function startGame() {
    RT.mode = 'intro'; RT.introT = 0; AUD.whoosh();
    try { const el = document.documentElement; const rf = el.requestFullscreen || el.webkitRequestFullscreen; if (rf) { const r = rf.call(el); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* 全画面にできない端末は無視 */ }
  }
  function inDirtyMt(p) {
    const h = dirtyH(remaining()); if (h <= 0 || p.y > MT.base) return false;
    return Math.abs(p.x - MT.cx) < mtHalf(p.y, MT.base, h, dirtyHW(h));
  }
  function onDown(e) {
    e.preventDefault();
    AUD.init();
    RT.touchT = RT.rt; RT.hint = null;
    if (H > W * 1.05) return;
    if (RT.mode === 'title') { startGame(); return; }
    if (RT.mode !== 'play') return;
    try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* 古いブラウザ */ }
    const p = toV(e);
    if (dist(p.x, p.y, VX1 - 52, 50) < 46) { AUD.setMuted(!AUD.muted); return; }
    const P = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, mode: 'air', moved: 0, lx: 0, ly: 0, ang: 0, ox: 0, oy: 0, sq: 0, obj: null };
    RT.ptr.set(e.pointerId, P);
    fx({ type: 'ring', x: p.x, y: p.y, life: 0.45 });
    const b = RT.build, sk = RT.sink;
    if (b && (b.ph === 'pieces' || b.ph === 'pop')) {
      let best = null, bd = 1e9;
      for (const pc of b.pieces) { if (pc.placed || pc.drag != null || pc.ft < 0.6) continue; const pp = piecePos(pc); const d = dist(p.x, p.y, pp.x, pp.y); if (d < 100 && d < bd) { bd = d; best = pc; } }
      if (best) { const pp = piecePos(best); best.drag = P.id; best.ret = 0; best.x = pp.x; best.y = pp.y; P.ox = pp.x - p.x; P.oy = pp.y - p.y; P.mode = 'piece'; P.obj = best; AUD.pop(); return; }
    }
    if (b && b.ph === 'paint') { for (const c of b.cans) if (dist(p.x, p.y, c.x, c.y - 10) < 75) { choosePaint(c.j); P.mode = 'done'; return; } }
    if (RT.present && !RT.present.drag && dist(p.x, p.y, RT.present.x, RT.present.y) < RT.present.r + 30) { RT.present.drag = P.id; P.mode = 'present'; P.ox = RT.present.x - p.x; P.oy = RT.present.y - p.y; AUD.shine(); return; }
    if (RT.glint && !RT.glint.pull && dist(p.x, p.y, RT.glint.x, RT.glint.y) < 90) { RT.glint.pull = P.id; P.mode = 'glint'; AUD.glint(); GM.surT = 0.6; return; }
    if (sk.st === 'clean' && sk.p && sk.p.kind !== 'g' && !has(3) && dist(p.x, p.y, SINK.x, SINK.y) < SINK.R + 30) { sk.drag = { id: P.id, x: SINK.x, y: SINK.y }; P.ox = SINK.x - p.x; P.oy = SINK.y - p.y; P.mode = 'clean'; AUD.squeak(); return; }
    if (RT.pickup && RT.pickup.st === 'wait' && dist(p.x, p.y, PICK.x, PICK.y) < 92) { RT.pickup.st = 'drag'; RT.pickup.x = PICK.x; RT.pickup.y = PICK.y; P.ox = PICK.x - p.x; P.oy = PICK.y - p.y; P.mode = 'pickup'; AUD.clink(); return; }
    if (sk.st === 'dirty' && sk.p && dist(p.x, p.y, SINK.x, SINK.y) < SINK.R + 45) {
      P.mode = 'scrub'; P.lx = p.x - SINK.x; P.ly = p.y - SINK.y;
      dab(sk.p, P.lx, P.ly, 52, 0.2); foamAt(p.x, p.y, 2); AUD.squeak(); return;
    }
    for (let i = RT.bubbles.length - 1; i >= 0; i--) {
      const bb = RT.bubbles[i];
      if (dist(p.x, p.y, bb.x, bb.y) < bb.r + 22) { RT.bubbles.splice(i, 1); AUD.bigPop(); sparkles(bb.x, bb.y, 10, bb.r, ['#ffffff', '#c8f0ff', '#ffd1e8']); spawnParts(1, bb.x, bb.y); P.mode = 'done'; return; }
    }
    for (let i = 0; i < 10; i++) { if (!S.g[i]) continue; const s = SLOT(i); if (dist(p.x, p.y, s.x, s.y) < 36) { RT.cabWig[i] = 1; AUD.musicBox(ART.GP[i].notes.slice(0, 4), 0.16); sparkles(s.x, s.y, 6, 20); P.mode = 'done'; return; } }
    if (dist(p.x, p.y, GMA.x, GMA.y) < 62) { GM.happyT = 1.2; GM.sleep = 0; AUD.hum(); hearts(GMA.x, GMA.y - 40, 4); P.mode = 'done'; return; }
    if (dist(p.x, p.y, FAUCET.x, FAUCET.y - 4) < 42) { RT.faucet = 1.4; AUD.splash(); P.mode = 'done'; return; }
    for (let i = 0; i < nBuilt(); i++) {
      const [bx, by, bw, bh] = ML[i].box;
      if (p.x > bx && p.x < bx + bw && p.y > by && p.y < by + bh && !(i === 0 && dist(p.x, p.y, SINK.x, SINK.y) < SINK.R)) {
        RT.modWig[i] = 1; AUD.toot(i); sparkles(p.x, p.y, 5, 12);
        if (i === 6) for (let k = 0; k < 2; k++) RT.bubbles.push({ x: 990, y: 318, r: 6, R: rand(26, 44), vx: rand(-40, -8), vy: rand(-30, -10), t: 0, life: rand(10, 14), ph: rand(0, TAU) });
        P.mode = 'done'; return;
      }
    }
    if (inDirtyMt(p)) {
      RT.wob = Math.max(RT.wob, 0.5); AUD.clatter(3);
      for (let i = 0; i < 2; i++) fx({ type: 'tumble', x: p.x + rand(-20, 20), y: p.y, vx: rand(-80, 80), vy: rand(-150, -60), rot: rand(0, TAU), vr: rand(-6, 6), base: pick(ART.BASES), life: 1.2 });
      P.mode = 'done'; return;
    }
  }
  function onMove(e) {
    const P = RT.ptr.get(e.pointerId); if (!P) return;
    e.preventDefault();
    const p = toV(e);
    const dx = p.x - P.x, dy = p.y - P.y, d = Math.hypot(dx, dy);
    P.moved += d;
    if (d > 1) P.ang = lerp(P.ang, clamp(dx * 0.012, -0.5, 0.5), 0.3);
    P.sq = clamp(P.sq + d * 0.01, 0, 1);
    P.x = p.x; P.y = p.y;
    RT.touchT = RT.rt;
    const sk = RT.sink;
    if ((P.mode === 'air' || P.mode === 'done') && sk.st === 'dirty' && sk.p && dist(p.x, p.y, SINK.x, SINK.y) < SINK.R + 20) { P.mode = 'scrub'; P.lx = p.x - SINK.x; P.ly = p.y - SINK.y; }
    switch (P.mode) {
      case 'scrub': {
        if (sk.st !== 'dirty' || !sk.p) break;
        const lx = p.x - SINK.x, ly = p.y - SINK.y;
        dabLine(sk.p, P.lx, P.ly, lx, ly, 52, 0.2, 9);
        P.lx = lx; P.ly = ly;
        RT.scrubE += d; P.sqd = (P.sqd || 0) + d;
        if (P.sqd > 70) { P.sqd = 0; AUD.squeak(); }
        if (Math.random() < d * 0.035) foamAt(p.x, p.y, 1);
        break;
      }
      case 'piece': if (P.obj) { P.obj.x = p.x + P.ox; P.obj.y = p.y + P.oy; } break;
      case 'present': if (RT.present) { RT.present.x = p.x + P.ox * 0.5; RT.present.y = p.y + P.oy * 0.5; } break;
      case 'glint': {
        const gl = RT.glint; if (!gl) break;
        const ox = p.x - gl.x, oy = p.y - gl.y, L = Math.hypot(ox, oy);
        const m = Math.min(L, 55) / Math.max(L, 1);
        gl.ox = ox * m * 0.8; gl.oy = oy * m * 0.8;
        if (L > 110) { popGlint(); P.mode = 'done'; }
        break;
      }
      case 'clean': if (sk.drag) { sk.drag.x = p.x + P.ox * 0.4; sk.drag.y = p.y + P.oy * 0.4; } break;
      case 'pickup': if (RT.pickup) { RT.pickup.x = p.x + P.ox * 0.5; RT.pickup.y = p.y + P.oy * 0.5; } break;
      default: break;
    }
  }
  function onUp(e) {
    const P = RT.ptr.get(e.pointerId); if (!P) return;
    RT.ptr.delete(e.pointerId);
    const sk = RT.sink;
    switch (P.mode) {
      case 'piece': if (P.obj && RT.build) dropPiece(P.obj); break;
      case 'present': if (RT.present) { RT.present.drag = null; deliverPresent(); } break;
      case 'glint': if (RT.glint) popGlint(); break;
      case 'clean': if (sk.drag && sk.p) sendClean(sk.drag.x, sk.drag.y, SINK.R * 0.7); break;
      case 'pickup': dropPickup(); break;
      default: break;
    }
  }
  cvs.addEventListener('pointerdown', onDown, { passive: false });
  cvs.addEventListener('pointermove', onMove, { passive: false });
  cvs.addEventListener('pointerup', onUp);
  cvs.addEventListener('pointercancel', onUp);
  cvs.addEventListener('lostpointercapture', onUp);
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else { AUD.init(); } });
  window.addEventListener('pagehide', save);

  // ---------- 描画 ----------
  function drawSky() {
    const s = skyAt(RT.dayT);
    const y0 = VY0 - RT.camY - 20;
    const gr = ctx.createLinearGradient(0, Math.min(y0, -700), 0, 640);
    gr.addColorStop(0, shade(s.top, -0.08)); gr.addColorStop(0.55, s.top); gr.addColorStop(1, s.bot);
    ctx.fillStyle = gr; ctx.fillRect(VX0 - 20, y0, VX1 - VX0 + 40, 700 - y0);
    const na = s.dim / 0.28;
    if (na > 0.02) {
      for (let i = 0; i < 70; i++) {
        const x = VX0 + hsh(i) * (VX1 - VX0), y = -650 + hsh(i + 99) * 1150;
        const a = na * (0.5 + 0.5 * Math.sin(RT.t * (1 + hsh(i + 7) * 2) + i));
        ctx.fillStyle = `rgba(255,250,210,${a * 0.9})`; starPath(ctx, x, y, 3 + hsh(i + 3) * 3, 1.3, 4, 0); ctx.fill();
      }
    }
    const d = RT.dayT;
    if (d > 0.02 && d < 0.7) {
      const p = (d - 0.02) / 0.68;
      const x = lerp(1330, 120, p), y = 300 - Math.sin(p * Math.PI) * 250;
      ctx.fillStyle = 'rgba(255,240,170,.35)'; circ(ctx, x, y, 70); ctx.fill();
      ctx.fillStyle = '#ffe37a'; circ(ctx, x, y, 46); ctx.fill();
      ctx.strokeStyle = 'rgba(255,200,80,.6)'; ctx.lineWidth = 4; ctx.stroke();
    }
    if (d > 0.68 && d < 0.99) {
      const p = (d - 0.68) / 0.31;
      const x = lerp(1300, 160, p), y = 280 - Math.sin(p * Math.PI) * 220;
      ctx.fillStyle = 'rgba(255,250,220,.25)'; circ(ctx, x, y, 60); ctx.fill();
      ctx.fillStyle = '#fff6c8'; circ(ctx, x, y, 38); ctx.fill();
      ctx.fillStyle = skyAt(d).top; circ(ctx, x + 16, y - 10, 32); ctx.fill();
    }
    for (const b of RT.birds) {
      for (let k = 0; k < b.n; k++) {
        const bx = b.x + k * 34, by = b.y + k * 16 + Math.sin(RT.t * 2 + k) * 4, fl = Math.sin(RT.t * 9 + b.ph + k) * 7;
        ctx.strokeStyle = '#5a5a7a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx - 12, by - fl); ctx.quadraticCurveTo(bx - 6, by - 4, bx, by); ctx.quadraticCurveTo(bx + 6, by - 4, bx + 12, by - fl); ctx.stroke();
      }
    }
  }
  function drawHills() {
    ctx.fillStyle = '#b6dcc0';
    ctx.beginPath(); ctx.moveTo(VX0 - 10, 640);
    for (let x = VX0 - 10; x <= VX1 + 10; x += 20) ctx.lineTo(x, 500 + Math.sin(x * 0.006 + 1) * 34 + Math.sin(x * 0.017) * 14);
    ctx.lineTo(VX1 + 10, 640); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9fd09a';
    ctx.beginPath(); ctx.moveTo(VX0 - 10, 640);
    for (let x = VX0 - 10; x <= VX1 + 10; x += 20) ctx.lineTo(x, 560 + Math.sin(x * 0.009 + 3) * 22 + Math.sin(x * 0.021 + 1) * 10);
    ctx.lineTo(VX1 + 10, 640); ctx.closePath(); ctx.fill();
  }
  function drawClouds(near) {
    for (const c of CLOUDS) {
      if (c.near !== near) continue;
      ctx.fillStyle = near ? 'rgba(255,255,255,.78)' : 'rgba(255,255,255,.92)';
      cloudPath(ctx, c.x, c.y, c.w, c.w * 0.45); ctx.fill();
    }
  }
  function drawGround() {
    const g = ctx;
    const gr = g.createLinearGradient(0, 606, 0, 660); gr.addColorStop(0, '#a6da84'); gr.addColorStop(1, '#86c46a');
    g.fillStyle = gr; g.fillRect(VX0 - 10, 606, VX1 - VX0 + 20, 60);
    g.fillStyle = '#7bb85e';
    for (let i = 0; i < 40; i++) { const x = VX0 + hsh(i + 50) * (VX1 - VX0); g.beginPath(); g.moveTo(x - 6, 640); g.lineTo(x, 618 + hsh(i) * 8); g.lineTo(x + 6, 640); g.fill(); }
    for (let i = 0; i < 14; i++) { const x = VX0 + hsh(i + 200) * (VX1 - VX0); ART.flower5(g, x, 630 + hsh(i + 9) * 14, 7, pick2(i, ['#ffffff', '#ffd1e0', '#fff1a0']), '#ffcf3f'); }
    const dg = g.createLinearGradient(0, 652, 0, VY1); dg.addColorStop(0, '#f0cf9f'); dg.addColorStop(1, '#ddb27c');
    g.fillStyle = dg; g.fillRect(VX0 - 10, 652, VX1 - VX0 + 20, VY1 - 652 + 10);
    g.strokeStyle = 'rgba(150,100,60,.35)'; g.lineWidth = 2;
    for (let y = 700; y < VY1; y += 56) { g.beginPath(); g.moveTo(VX0, y); g.lineTo(VX1, y); g.stroke(); }
    for (let r = 0; r < 8; r++) { const y = 652 + r * 56; for (let k = 0; k < 6; k++) { const x = VX0 + ((k * 260 + r * 130) % 1560); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 56); g.stroke(); } }
    g.fillStyle = 'rgba(120,80,50,.25)'; g.fillRect(VX0 - 10, 652, VX1 - VX0 + 20, 6);
  }
  const pick2 = (i, arr) => arr[i % arr.length];
  function drawDirtyMt() {
    const F = RT.finale;
    let h = dirtyH(remaining()), oy = 0;
    if (F && F.dropP != null && !F.landed) { h = dirtyH(TOTAL); oy = -1500 * (1 - easeIn(F.dropP)); }
    if (h <= 0) { drawGarden(); return; }
    const hw = dirtyHW(h);
    ctx.save(); ctx.translate(0, oy);
    if (RT.wob > 0) { ctx.translate(MT.cx, MT.base); ctx.transform(1, 0, RT.wob * 0.05 * Math.sin(RT.t * 24), 1, 0, 0); ctx.translate(-MT.cx, -MT.base); }
    ctx.save(); mtPath(ctx, MT.cx, MT.base, h, hw, 3); ctx.clip();
    ctx.drawImage(texD, TD.x0, TD.y0, TD.w, TD.h);
    const sh = ctx.createLinearGradient(MT.cx - hw, 0, MT.cx + hw, 0);
    sh.addColorStop(0, 'rgba(70,50,40,.25)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(255,255,255,.12)');
    ctx.fillStyle = sh; ctx.fillRect(MT.cx - hw - 20, MT.base - h - 20, hw * 2 + 40, h + 40);
    ctx.restore();
    const vy0 = VY0 - RT.camY - 40 - oy;
    for (let i = 0, x = MT.cx - hw + 14; x < MT.cx + hw - 10; x += 34, i++) {
      const y = mtY(x, MT.cx, MT.base, h, hw);
      if (y < vy0 || y > MT.base - 6) continue;
      const sl = (mtY(x + 2, MT.cx, MT.base, h, hw) - mtY(x - 2, MT.cx, MT.base, h, hw)) / 4;
      const r = hsh(i);
      if (r < 0.15) ART.bowlSide(ctx, x, y - 2, 40, mix(pick2(i, ART.BASES), '#d8c4a8', 0.35), true, Math.atan(sl) * 0.7, () => hsh(i + 5));
      else ART.plateSide(ctx, x, y + 2, 50 + r * 16, mix(pick2(i, ART.BASES), '#d8c4a8', 0.3), true, Math.atan(sl) * 0.8, () => hsh(i + 9));
    }
    const py = MT.base - h;
    if (py > vy0 - 100) {
      ctx.strokeStyle = '#8a6a50'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(MT.cx, py + 8); ctx.lineTo(MT.cx, py - 70); ctx.stroke();
      const wv = Math.sin(RT.t * 4) * 6;
      ctx.fillStyle = '#ff8fb1'; ctx.strokeStyle = ART.OL; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(MT.cx, py - 70); ctx.quadraticCurveTo(MT.cx + 40, py - 66 + wv, MT.cx + 74, py - 52 + wv); ctx.quadraticCurveTo(MT.cx + 40, py - 44 - wv, MT.cx, py - 36); ctx.closePath(); ctx.fill(); ctx.stroke();
      ART.plateSide(ctx, MT.cx + 32, py - 53 + wv * 0.5, 30, '#ffffff', false, 0);
    }
    ctx.restore();
  }
  function drawGarden() {
    // 山の下から出てきた おばあちゃんのお花畑
    const T = RT.gardenT;
    for (let i = 0; i < 46; i++) {
      const k = clamp((T - hsh(i + 400) * 2.5) / 0.6, 0, 1); if (k <= 0) continue;
      const x = -40 + hsh(i + 300) * 520, y = 560 + hsh(i + 350) * 80;
      const s = easeOutBack(k) * (16 + hsh(i + 450) * 14);
      ctx.strokeStyle = '#5ea84e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + s * 1.6); ctx.lineTo(x, y); ctx.stroke();
      ART.flower5(ctx, x, y, s, pick2(i, ['#ff8fb1', '#ffd04d', '#ffffff', '#b39cf2', '#ff9f68', '#7fc8f0']), '#ffcf3f', i);
    }
  }
  function drawCleanMt() {
    const F = RT.finale;
    const h = cleanH(S.lapW);
    if (h <= 0) {
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ell(ctx, CMT.cx, CMT.base + 4, 90, 12); ctx.fill();
      return;
    }
    let oy = 0; if (F && F.lift) oy = -1100 * easeIn(F.lift);
    if (F && F.landed) return;
    const hw = cleanHW(h);
    ctx.save(); ctx.translate(0, oy);
    if (RT.cwob > 0) { ctx.translate(CMT.cx, CMT.base); ctx.scale(1 + RT.cwob * 0.02 * Math.sin(RT.t * 30), 1 - RT.cwob * 0.02 * Math.sin(RT.t * 30)); ctx.translate(-CMT.cx, -CMT.base); }
    ctx.save(); mtPath(ctx, CMT.cx, CMT.base, h, hw, 7); ctx.clip();
    ctx.drawImage(texC, TC.x0, TC.y0, TC.w, TC.h);
    const sh = ctx.createLinearGradient(CMT.cx - hw, 0, CMT.cx + hw, 0);
    sh.addColorStop(0, 'rgba(255,255,255,.25)'); sh.addColorStop(1, 'rgba(120,150,200,.18)');
    ctx.fillStyle = sh; ctx.fillRect(CMT.cx - hw - 20, CMT.base - h - 20, hw * 2 + 40, h + 40);
    ctx.restore();
    for (let i = 0, x = CMT.cx - hw + 12; x < CMT.cx + hw - 8; x += 32, i++) {
      const y = mtY(x, CMT.cx, CMT.base, h, hw); if (y > CMT.base - 6) continue;
      const sl = (mtY(x + 2, CMT.cx, CMT.base, h, hw) - mtY(x - 2, CMT.cx, CMT.base, h, hw)) / 4;
      ART.plateSide(ctx, x, y + 2, 48 + hsh(i + 30) * 14, hsh(i + 40) < 0.5 ? pick2(i, ART.BASES) : mix(pick2(i + 3, ART.ACC), '#ffffff', 0.55), false, Math.atan(sl) * 0.8);
    }
    for (let i = 0; i < 14; i++) {
      const u = hsh(i + 70), v = hsh(i + 90);
      const y = CMT.base - v * h * 0.9; const half = mtHalf(y, CMT.base, h, hw);
      const x = CMT.cx + (u * 2 - 1) * half * 0.85;
      const a = Math.max(0, Math.sin(RT.t * 2.2 + i * 1.7));
      if (a > 0.1) { ctx.fillStyle = `rgba(255,255,255,${a})`; starPath(ctx, x, y, 9 * a + 2, 2.5, 4, RT.t); ctx.fill(); }
    }
    if (F && F.balloon > 0) {
      const cols = ['#ff8fb1', '#ffd04d', '#5fc8e8', '#7fd6a0', '#b39cf2', '#ff9f68', '#ff7a7a'];
      for (let k = 0; k < 7; k++) {
        const ax = CMT.cx + (k - 3) * hw * 0.24, ay = mtY(ax, CMT.cx, CMT.base, h, hw) + 14;
        const bx = ax + (k - 3) * 14 + Math.sin(RT.t * 2 + k) * 6, by = Math.max(ay - 130, 90) - (k % 2) * 34 - (1 - F.balloon) * 500;
        ctx.strokeStyle = 'rgba(90,70,82,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by + 30); ctx.stroke();
        ctx.fillStyle = cols[k]; ell(ctx, bx, by, 26, 32); ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ell(ctx, bx - 8, by - 10, 6, 10, -0.4); ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawGlint() {
    const gl = RT.glint; if (!gl) return;
    const x = gl.x + gl.ox, y = gl.y + gl.oy;
    const pulse = 0.5 + 0.5 * Math.sin(gl.t * 4);
    const gr = ctx.createRadialGradient(x, y, 5, x, y, 90);
    gr.addColorStop(0, `rgba(255,245,170,${0.5 + pulse * 0.3})`); gr.addColorStop(1, 'rgba(255,245,170,0)');
    ctx.fillStyle = gr; circ(ctx, x, y, 90); ctx.fill();
    const img = ART.gPlateSmall(gl.i);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25 + Math.sin(gl.t * 3) * 0.05);
    ctx.drawImage(img, -48, -48, 96, 96);
    ctx.restore();
    if (!gl.pull) {
      ART.plateSide(ctx, x - 22, y + 30, 62, '#e3d2bc', true, 0.15, () => 0.3);
      ART.plateSide(ctx, x + 26, y + 34, 58, '#e8dccb', true, -0.2, () => 0.6);
      ART.bowlSide(ctx, x + 2, y + 40, 46, '#efe2d0', true, 0.05, () => 0.2);
    }
    const s = 14 + pulse * 10;
    ctx.fillStyle = '#ffffff'; starPath(ctx, x + 28, y - 30, s, s * 0.22, 4, gl.t); ctx.fill();
    ctx.fillStyle = '#fff6a8'; starPath(ctx, x - 34, y - 10, s * 0.6, s * 0.15, 4, -gl.t); ctx.fill();
  }
  function drawBelt() {
    const y = BELT.y;
    ctx.fillStyle = '#8b95a2'; ctx.strokeStyle = ART.OL; ctx.lineWidth = 2.5;
    for (const x of [500, 770, 1050]) { rr(ctx, x, y + 14, 14, 34, 4); ctx.fill(); ctx.stroke(); }
    rr(ctx, BELT.x0, y, BELT.x1 - BELT.x0, 20, 10); ctx.fillStyle = '#5d6470'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); rr(ctx, BELT.x0, y, BELT.x1 - BELT.x0, 20, 10); ctx.clip();
    ctx.strokeStyle = '#7c8594'; ctx.lineWidth = 4;
    for (let x = BELT.x0 - 26 + RT.beltOff; x < BELT.x1; x += 26) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 20); ctx.stroke(); }
    ctx.restore();
    for (const it of RT.belt) {
      for (let k = 0; k < it.n; k++) ART.plateSide(ctx, it.x, y - 6 - k * 6, 44, it.clean ? it.base : mix(it.base, '#d8c4a8', 0.4), !it.clean, 0, () => 0.4 + k * 0.1);
      if (it.clean && Math.sin(RT.t * 8 + it.x) > 0.6) { ctx.fillStyle = '#fff'; starPath(ctx, it.x + 14, y - 18 - it.n * 6, 7, 2, 4, 0); ctx.fill(); }
    }
  }
  function modSt(i, run) { return { t: RT.t, run: run ? 1 : 0, pose: i === 2 ? RT.arm.pose : null, dip: RT.tramp.dip }; }
  const ALL = () => true;
  function drawModule(i) {
    const M = ML[i];
    const b = RT.build && RT.build.i === i ? RT.build : null;
    const [bx, by, bw, bh] = M.box;
    if (has(i)) {
      const P = MODS.pal(M.colors[S.built[i]] || M.colors[0]);
      const w = RT.modWig[i] || 0;
      ctx.save();
      if (w > 0) { const cx = bx + bw / 2, cy = by + bh; const s = 1 + Math.sin(w * 22) * 0.05 * w; ctx.translate(cx, cy); ctx.scale(s, 2 - s); ctx.translate(-cx, -cy); }
      if (RT.finale && RT.finale.t < 9) { const cx = bx + bw / 2, cy = by + bh; const s = 1 + Math.sin(RT.t * 10 + i) * 0.03; ctx.translate(cx, cy); ctx.scale(s, 2 - s); ctx.translate(-cx, -cy); }
      M.draw(ctx, P, modSt(i, room() > 0 || i < 4), ALL);
      ctx.restore();
      return;
    }
    if (b) {
      const st0 = modSt(i, false);
      if (b.ph === 'pop' || b.ph === 'pieces') {
        ctx.save(); ctx.setLineDash([10, 8]); ctx.globalAlpha = 0.65 + 0.3 * Math.sin(RT.t * 4);
        M.draw(ctx, MODS.GHOST, st0, k => !b.pieces[k].placed || b.pieces[k].snapT < 1);
        ctx.restore();
        M.draw(ctx, MODS.RAW, st0, k => b.pieces[k].placed && b.pieces[k].snapT >= 1);
      } else if (b.ph === 'assembled' || b.ph === 'paint') {
        ctx.save();
        if (b.ph === 'assembled') { const s = 1 + Math.sin(b.t * 30) * 0.02; const cx = bx + bw / 2, cy = by + bh; ctx.translate(cx, cy); ctx.scale(s, 2 - s); ctx.translate(-cx, -cy); }
        M.draw(ctx, MODS.RAW, st0, ALL); ctx.restore();
      } else if (b.ph === 'painting') {
        M.draw(ctx, MODS.RAW, st0, ALL);
        const k = easeOut(clamp(b.t / 0.75, 0, 1));
        ctx.save(); ctx.beginPath(); ctx.rect(bx - 40, by - 40, bw + 80, (bh + 80) * k); ctx.clip();
        M.draw(ctx, MODS.pal(M.colors[b.color]), st0, ALL); ctx.restore();
      } else {
        const s = 1 + Math.sin(b.t * 16) * 0.04 * (1 - b.t / 1.3); const cx = bx + bw / 2, cy = by + bh;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(s, 2 - s); ctx.translate(-cx, -cy);
        M.draw(ctx, MODS.pal(M.colors[b.color]), modSt(i, true), ALL); ctx.restore();
      }
      return;
    }
    if (i === nBuilt() && RT.mode === 'play' && !RT.build) {
      const T = jarTarget();
      const fill = clamp(S.parts / T.cost, 0, 1);
      ctx.save(); ctx.setLineDash([10, 8]); ctx.globalAlpha = 0.22 + 0.35 * fill + 0.1 * Math.sin(RT.t * 2.5);
      M.draw(ctx, MODS.GHOST, modSt(i, false), ALL); ctx.restore();
    }
  }
  function jarTarget() {
    const i = RT.build ? RT.build.i + 1 : nBuilt();
    return i < ML.length ? { i, cost: ML[i].cost } : { i: -1, cost: decorCost() };
  }
  function drawJar() {
    const T = jarTarget();
    const fill = clamp(S.parts / T.cost, 0, 1);
    const b = RT.jarBump;
    const { x, y, w, h } = JAR;
    ctx.save();
    ctx.translate(x + w / 2, y + h); ctx.scale(1 + b * 0.04, 1 - b * 0.03); ctx.translate(-(x + w / 2), -(y + h));
    if (fill >= 1 && !RT.build) ctx.translate(Math.sin(RT.t * 40) * 2, 0);
    ctx.fillStyle = 'rgba(90,70,60,.2)'; ell(ctx, x + w / 2, y + h + 4, w * 0.55, 12); ctx.fill();
    rr(ctx, x, y + 26, w, h - 26, 34); ctx.fillStyle = 'rgba(225,245,255,.55)'; ctx.fill();
    const inner = { x: x + 12, y: y + 40, w: w - 24, h: h - 54 };
    const top = inner.y + inner.h * (1 - fill);
    ctx.save(); rr(ctx, inner.x, inner.y, inner.w, inner.h, 24); ctx.clip();
    const cols = 6, rows = 8, cw = inner.w / cols, rh = inner.h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const iy = inner.y + inner.h - (r + 0.5) * rh;
      if (iy < top - rh * 0.3) continue;
      const idx = r * cols + c;
      ART.partIcon(ctx, idx % 5, inner.x + (c + 0.5) * cw + (hsh(idx) - 0.5) * 8, iy + (hsh(idx + 3) - 0.5) * 6, 28, null);
    }
    ctx.restore();
    rr(ctx, x, y + 26, w, h - 26, 34); ctx.strokeStyle = ART.OL; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 22, y + 70); ctx.lineTo(x + 22, y + h - 40); ctx.stroke();
    ctx.setLineDash([8, 6]); ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 14, inner.y + 4); ctx.lineTo(x + w - 14, inner.y + 4); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = fill >= 1 ? '#ffe14d' : '#ffd04d'; starPath(ctx, x + w - 14, inner.y + 2, 16 + (fill >= 1 ? Math.sin(RT.t * 8) * 4 : 0), 7, 5, -Math.PI / 2); ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 2.5; ctx.stroke();
    rr(ctx, x - 6, y, w + 12, 34, 12); ctx.fillStyle = '#ff9ab8'; ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    // ふたの上：つぎに作る機械の小さな絵
    const icx = x + w / 2, icy = y - 44;
    ctx.save();
    circ(ctx, icx, icy, 40); ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 3; ctx.stroke();
    circ(ctx, icx, icy, 40); ctx.clip();
    if (T.i >= 0) {
      const M = ML[T.i]; const [bx, by, bw, bh] = M.box; const s = 60 / Math.max(bw, bh);
      ctx.translate(icx, icy); ctx.scale(s, s); ctx.translate(-(bx + bw / 2), -(by + bh / 2));
      M.draw(ctx, MODS.pal(M.colors[0]), modSt(T.i, false), ALL);
    } else { ctx.fillStyle = '#ffd04d'; starPath(ctx, icx, icy, 28, 12, 5, -Math.PI / 2); ctx.fill(); }
    ctx.restore();
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffb020'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(icx, icy, 46, -Math.PI / 2, -Math.PI / 2 + TAU * fill); ctx.stroke();
  }
  function drawSink() {
    const { x, y, w, h } = BASIN;
    ctx.fillStyle = 'rgba(90,60,40,.18)'; rr(ctx, x + 8, y + 12, w, h, 44); ctx.fill();
    const wg = ctx.createLinearGradient(0, y, 0, y + h); wg.addColorStop(0, '#d9a978'); wg.addColorStop(1, '#c08a58');
    rr(ctx, x, y, w, h, 44); ctx.fillStyle = wg; ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 3.5; ctx.stroke();
    const ig = ctx.createLinearGradient(0, y + 20, 0, y + h); ig.addColorStop(0, '#bfe9f7'); ig.addColorStop(1, '#8fd0ea');
    rr(ctx, x + 20, y + 20, w - 40, h - 36, 30); ctx.fillStyle = ig; ctx.fill(); ctx.strokeStyle = 'rgba(90,70,82,.5)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); rr(ctx, x + 20, y + 20, w - 40, h - 36, 30); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const yy = y + 50 + i * 55 + Math.sin(RT.t * 1.5 + i) * 6; ctx.beginPath(); ctx.moveTo(x + 30 + (i % 2) * 40, yy); ctx.quadraticCurveTo(x + w / 2, yy - 10, x + w - 40, yy); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(120,80,50,.4)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + 6, y + i * 90); ctx.lineTo(x + 18, y + i * 90); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + w - 18, y + i * 90); ctx.lineTo(x + w - 6, y + i * 90); ctx.stroke(); }
  }
  function drawFaucet() {
    const { x, y } = FAUCET;
    ctx.save();
    ctx.strokeStyle = ART.OL; ctx.lineWidth = 3;
    rr(ctx, x - 16, y - 40, 32, 30, 8); ctx.fillStyle = '#c9d3da'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 10, y - 26); ctx.quadraticCurveTo(x - 10, y - 56, x + 14, y - 56); ctx.quadraticCurveTo(x + 36, y - 56, x + 36, y - 30); ctx.lineTo(x + 36, y - 16);
    ctx.lineWidth = 18; ctx.strokeStyle = ART.OL; ctx.stroke(); ctx.lineWidth = 12; ctx.strokeStyle = '#dfe6ec'; ctx.stroke();
    ctx.fillStyle = '#ff8fb1'; circ(ctx, x, y - 44, 12); ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    if (RT.faucet > 0) {
      const a = Math.min(1, RT.faucet * 3);
      ctx.fillStyle = `rgba(170,225,250,${0.75 * a})`; rr(ctx, x + 30, y - 16, 12, 70, 6); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.6 * a})`; rr(ctx, x + 33, y - 12, 4, 60, 2); ctx.fill();
    } else if (Math.sin(RT.t * 1.3) > 0.97) { ctx.fillStyle = 'rgba(170,225,250,.9)'; ell(ctx, x + 36, y - 6 + (RT.t % 1) * 20, 4, 6); ctx.fill(); }
  }
  function drawSinkPlate() {
    const sk = RT.sink; const P = sk.p;
    if (!P || sk.st === 'reserved') return;
    let x = SINK.x, y = SINK.y, r = SINK.R;
    if (sk.st === 'arriving' && sk.arr) { const k = easeOut(clamp(sk.t / 0.32, 0, 1)); x = lerp(sk.arr.x, SINK.x, k); y = lerp(sk.arr.y, SINK.y, k); r = lerp(sk.arr.r, SINK.R, k); }
    if (sk.drag) { x = sk.drag.x; y = sk.drag.y; r = SINK.R * 0.72; }
    const bounce = P.clean ? 1 + Math.sin(clamp(sk.t, 0, 0.6) * 18) * 0.03 * (1 - sk.t / 0.6) : 1;
    ctx.fillStyle = 'rgba(30,80,110,.22)'; ell(ctx, x + 8, y + 12, r, r * 0.96); ctx.fill();
    drawPlate(ctx, P, x, y, r * bounce, 0);
    if (P.clean && P.shine > 0) {
      ctx.save(); circ(ctx, x, y, r); ctx.clip();
      const sx = x - r * 1.5 + (1 - P.shine) * r * 3;
      const gr = ctx.createLinearGradient(sx - 60, y - r, sx + 60, y + r);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    }
    if (P.clean && Math.sin(RT.t * 6) > 0.4) { ctx.fillStyle = '#ffffff'; starPath(ctx, x + r * 0.55, y - r * 0.6, 14, 3, 4, RT.t); ctx.fill(); }
  }
  function drawChutePlate() {
    if (RT.chute) {
      const [ax, ay] = ML[0].A, [bx, by] = ML[0].B; const k = easeInOut(RT.chute.t);
      const x = lerp(ax + 10, bx, k), y = lerp(ay + 6, by, k), r = lerp(44, 66, k);
      ctx.fillStyle = 'rgba(30,40,50,.25)'; ell(ctx, x + 5, y + 7, r, r * 0.9); ctx.fill();
      drawPlate(ctx, RT.chute.p, x, y, r, k * 3);
      if (has(1) && Math.abs(x - 421) < 40) fx({ type: 'drop', x: x + rand(-20, 20), y: y - 20, vx: rand(-60, 60), vy: rand(-140, -60), r: rand(3, 5), life: 0.4 });
    }
    if (RT.pickup) {
      const pp = pickupPos();
      if (RT.pickup.st === 'wait') { const a = 0.35 + 0.25 * Math.sin(RT.t * 4); ctx.fillStyle = `rgba(255,255,200,${a})`; circ(ctx, pp.x, pp.y, pp.r + 22); ctx.fill(); }
      ctx.fillStyle = 'rgba(60,40,30,.25)'; ell(ctx, pp.x + 6, pp.y + 9, pp.r, pp.r * 0.9); ctx.fill();
      drawPlate(ctx, RT.pickup.p, pp.x, pp.y, pp.r, 0);
    }
  }
  function drawTrampPlate() {
    const b = RT.tramp.busy; if (!b) return;
    const p = trampPlatePos(b);
    drawPlate(ctx, b.P, p.x, p.y, p.r, b.t * 4);
  }
  function drawRestSponge() {
    if ([...RT.ptr.values()].some(p => p.mode === 'scrub')) return;
    const w = RT.sink.st === 'dirty' ? Math.sin(RT.t * 5) * 0.08 : 0;
    ART.sponge(ctx, 548, 968, -0.2 + w, 0);
  }
  function drawSponges() {
    for (const P of RT.ptr.values()) {
      if (P.mode !== 'scrub') continue;
      P.sq = Math.max(0, P.sq - 0.05);
      ART.sponge(ctx, P.x, P.y, P.ang, P.sq);
    }
  }
  function drawCabinet() {
    const { x, y, w, h } = CAB;
    ctx.fillStyle = 'rgba(80,50,30,.2)'; rr(ctx, x + 8, y + 10, w, h, 16); ctx.fill();
    const g1 = ctx.createLinearGradient(0, y, 0, y + h); g1.addColorStop(0, '#c98d5c'); g1.addColorStop(1, '#a8703f');
    rr(ctx, x, y, w, h + 20, 16); ctx.fillStyle = g1; ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 3.5; ctx.stroke();
    rr(ctx, x - 12, y - 12, w + 24, 26, 10); ctx.fillStyle = '#d9a06c'; ctx.fill(); ctx.stroke();
    for (let r = 0; r < 2; r++) {
      const sy = y + 22 + r * 92;
      rr(ctx, x + 14, sy, w - 28, 82, 10); ctx.fillStyle = '#7d4f2c'; ctx.fill(); ctx.strokeStyle = 'rgba(60,40,30,.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e0aa74'; ctx.fillRect(x + 14, sy + 74, w - 28, 8);
    }
    for (let i = 0; i < 10; i++) {
      const s = SLOT(i);
      const wig = RT.cabWig[i] || 0;
      const hl = (RT.glint && RT.glint.i === i) || (RT.present && RT.present.i === i) || (RT.sink.p && RT.sink.p.kind === 'g' && RT.sink.p.gi === i);
      if (S.g[i]) {
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.sin(wig * 20) * 0.2 * wig); const sc = 1 + wig * 0.25; ctx.scale(sc, sc);
        ctx.drawImage(ART.gPlateSmall(i), -31, -31, 62, 62); ctx.restore();
        if (Math.sin(RT.t * 1.7 + i * 2.3) > 0.93) { ctx.fillStyle = '#fff'; starPath(ctx, s.x + 16, s.y - 18, 8, 2, 4, 0); ctx.fill(); }
      } else {
        ctx.save(); ctx.globalAlpha = hl ? 0.45 + 0.25 * Math.sin(RT.t * 6) : 0.16;
        ctx.drawImage(ART.gPlateSmall(i), -29 + s.x, -29 + s.y, 58, 58); ctx.restore();
        ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = hl ? '#fff6a8' : 'rgba(255,240,220,.7)'; ctx.lineWidth = hl ? 4 : 2.5; circ(ctx, s.x, s.y, 29 + (hl ? Math.sin(RT.t * 6) * 3 : 0)); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = '#5c3a22'; rr(ctx, s.x - 14, s.y + 28, 28, 6, 3); ctx.fill();
    }
  }
  function drawThought() {
    const a = GM.bubble; if (a < 0.02 || !RT.glint) return;
    ctx.save(); ctx.globalAlpha = a;
    const bx = GMA.x - 112, by = GMA.y - 150 + Math.sin(RT.t * 2) * 4;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = ART.OL; ctx.lineWidth = 3;
    for (const [px, py, pr] of [[GMA.x - 46, GMA.y - 58, 7], [GMA.x - 66, GMA.y - 80, 11]]) { circ(ctx, px, py, pr); ctx.fill(); ctx.stroke(); }
    cloudPath(ctx, bx, by, 150, 110); ctx.lineWidth = 6; ctx.stroke(); ctx.fill();
    ctx.drawImage(ART.gPlateSmall(RT.glint.i), bx - 38, by - 40, 76, 76);
    ctx.fillStyle = '#ffd84d'; starPath(ctx, bx + 46, by - 34, 10 + Math.sin(RT.t * 5) * 3, 3, 4, RT.t); ctx.fill();
    ctx.restore();
  }
  function drawGrandma() {
    ART.grandma(ctx, GMA.x, GMA.y, { t: GM.t, cheer: GM.cheer, surprise: GM.sur, look: GM.look, blink: GM.blink, happy: GM.happy, sleep: GM.sleep });
  }
  function drawFlights() {
    for (const f of RT.flights) {
      const t = clamp(f.t, 0, 1);
      const e = f.kind === 'g' || f.kind === 'gdeliver' ? easeInOut(t) : t;
      const x = lerp(f.x0, f.x1, e), y = lerp(f.y0, f.y1, e) - f.h * 4 * e * (1 - e);
      const r = lerp(f.r0, f.r1, e);
      if (f.kind === 'hop') { for (let k = 0; k < f.n; k++) ART.plateSide(ctx, x, y - k * 6, 44, f.base, false, f.spin * e, () => 0.5); continue; }
      if (f.kind === 'bump') { ctx.globalAlpha = 1 - t * 0.6; }
      ctx.fillStyle = 'rgba(40,40,60,.12)'; ell(ctx, x + 6, y + 10 + f.h * 4 * e * (1 - e) * 0.15, r, r * 0.5); ctx.fill();
      drawPlate(ctx, f.P, x, y, r, f.spin * e);
      ctx.globalAlpha = 1;
      if (f.kind === 'g' || f.kind === 'gdeliver') if (Math.random() < 0.5) sparkles(x, y, 1, r);
    }
  }
  function drawParts() {
    for (const p of RT.parts) {
      if (p.t < 0) continue;
      const t = clamp(p.t, 0, 1), e = easeInOut(t);
      const x = lerp(p.x0, p.x1, e), y = lerp(p.y0, p.y1, e) - p.h * 4 * t * (1 - t);
      const s = (t < 0.15 ? easeOutBack(t / 0.15) : 1) * (p.val > 1 ? 34 : 28);
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot); ART.partIcon(ctx, p.type, 0, 0, s, null); ctx.restore();
    }
  }
  function drawBubbles() {
    for (const b of RT.bubbles) {
      const fade = Math.min(1, (b.life - b.t) * 0.8);
      ctx.save(); ctx.globalAlpha = fade;
      const gr = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
      gr.addColorStop(0, 'rgba(255,255,255,.08)'); gr.addColorStop(0.8, 'rgba(200,240,255,.18)'); gr.addColorStop(1, 'rgba(255,200,240,.5)');
      ctx.fillStyle = gr; circ(ctx, b.x, b.y, b.r); ctx.fill();
      ctx.strokeStyle = `hsla(${(RT.t * 60 + b.ph * 50) % 360},90%,75%,.8)`; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.7, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
      ctx.restore();
    }
  }
  function drawFx() {
    for (const f of RT.fx) {
      const k = f.t / f.life;
      switch (f.type) {
        case 'foam': {
          const r = f.r * (k < 0.15 ? k / 0.15 : 1);
          ctx.fillStyle = 'rgba(255,255,255,.75)'; circ(ctx, f.x, f.y, r); ctx.fill();
          ctx.strokeStyle = 'rgba(150,200,230,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,1)'; circ(ctx, f.x - r * 0.35, f.y - r * 0.35, r * 0.25); ctx.fill();
          break;
        }
        case 'spark': ctx.fillStyle = f.col; ctx.globalAlpha = 1 - k; starPath(ctx, f.x, f.y, f.r * (1 - k * 0.5), f.r * 0.25, 4, f.rot + k * 3); ctx.fill(); ctx.globalAlpha = 1; break;
        case 'drop': ctx.fillStyle = `rgba(150,215,245,${1 - k})`; ell(ctx, f.x, f.y, f.r * 0.8, f.r); ctx.fill(); break;
        case 'heart': ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ff7aa2'; heartPath(ctx, f.x, f.y, f.s); ctx.fill(); ctx.globalAlpha = 1; break;
        case 'conf': ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.globalAlpha = Math.min(1, (1 - k) * 3); ctx.fillStyle = f.col; ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); ctx.restore(); break;
        case 'fw': ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; starPath(ctx, f.x, f.y, f.r * (1 - k * 0.4), f.r * 0.4, 4, f.t * 4); ctx.fill(); ctx.globalAlpha = (1 - k) * 0.35; circ(ctx, f.x - f.vx * 0.03, f.y - f.vy * 0.03, f.r * 0.6); ctx.fill(); ctx.globalAlpha = 1; break;
        case 'puff': ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - k)})`; circ(ctx, f.x, f.y, f.r * (0.6 + k)); ctx.fill(); ctx.strokeStyle = `rgba(180,220,255,${0.6 * (1 - k)})`; ctx.lineWidth = 2; ctx.stroke(); break;
        case 'zz': ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`; ctx.lineWidth = 2.5; circ(ctx, f.x, f.y, f.r * (0.7 + k * 0.6)); ctx.stroke(); break;
        case 'ring': ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.lineWidth = 4; circ(ctx, f.x, f.y, 20 + k * 40); ctx.stroke(); break;
        case 'tumble': ctx.globalAlpha = Math.min(1, (1 - k) * 3); ART.plateSide(ctx, f.x, f.y, 48, mix(f.base, '#d8c4a8', 0.35), true, f.rot, () => 0.4); ctx.globalAlpha = 1; break;
        case 'blob': {
          const e = easeOut(k); const x = lerp(f.x0, f.x1, e), y = lerp(f.y0, f.y1, e) - f.h * 4 * e * (1 - e);
          ctx.fillStyle = f.col; circ(ctx, x, y, f.r * (1 - k * 0.3)); ctx.fill(); ctx.strokeStyle = 'rgba(90,70,82,.5)'; ctx.lineWidth = 2; ctx.stroke(); break;
        }
        default: break;
      }
    }
  }
  function drawPresent() {
    const pr = RT.present; if (!pr) return;
    ctx.save(); ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.t * 0.4);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.fillStyle = i % 2 ? 'rgba(255,245,170,.35)' : 'rgba(255,220,240,.3)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-pr.r * 0.35, -pr.r * 2.2); ctx.lineTo(pr.r * 0.35, -pr.r * 2.2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(40,40,60,.15)'; ell(ctx, pr.x + 8, pr.y + 14, pr.r, pr.r * 0.9); ctx.fill();
    drawPlate(ctx, pr.P, pr.x, pr.y, pr.r, Math.sin(pr.t * 2) * 0.06);
  }
  function drawBuildUI() {
    const b = RT.build; if (!b) return;
    const M = ML[b.i]; const st0 = modSt(b.i, false);
    for (const pc of b.pieces) {
      if (pc.placed && pc.snapT >= 1) continue;
      if (pc.ft <= 0) continue;
      const pp = piecePos(pc);
      if (!pc.placed && pc.drag == null) {
        const br = 84 * Math.min(1, pc.ft);
        const gr = ctx.createRadialGradient(pp.x - br * 0.3, pp.y - br * 0.3, br * 0.1, pp.x, pp.y, br);
        gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(0.85, 'rgba(210,240,255,.35)'); gr.addColorStop(1, 'rgba(255,210,240,.7)');
        ctx.fillStyle = gr; circ(ctx, pp.x, pp.y, br); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.stroke();
      }
      const pd = M.pieces[pc.k];
      ctx.save(); ctx.translate(pp.x, pp.y); ctx.scale(pp.s, pp.s); ctx.translate(-pd.cx, -pd.cy);
      M.draw(ctx, MODS.RAW, st0, k => k === pc.k);
      ctx.restore();
      if (pc.drag != null) {
        const d = dist(pc.x, pc.y, pc.tx, pc.ty);
        if (d < 160) { ctx.strokeStyle = `rgba(255,246,150,${0.6 + 0.4 * Math.sin(RT.t * 12)})`; ctx.lineWidth = 6; circ(ctx, pc.tx, pc.ty, 40); ctx.stroke(); }
      }
    }
    if (b.ph === 'paint' && b.cans) {
      for (const c of b.cans) {
        const s = easeOutBack(clamp(b.t * 3 - c.j * 0.3, 0, 1)) * (1 + Math.sin(RT.t * 4 + c.j) * 0.04);
        if (s <= 0) continue;
        ART.paintCan(ctx, c.x, c.y, c.c, s, RT.t + c.j);
      }
    }
  }
  function drawDecor() {
    const n = S.decor; if (!n) return;
    const pop = RT.decorPop;
    const flags = (x0, y0, x1, y1, sag, cnt) => {
      ctx.strokeStyle = '#8a6a50'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1); ctx.stroke();
      const cols = ['#ff8fb1', '#ffd04d', '#5fc8e8', '#7fd6a0', '#b39cf2'];
      for (let i = 1; i < cnt; i++) {
        const t = i / cnt; const x = U.quad(x0, (x0 + x1) / 2, x1, t), y = U.quad(y0, (y0 + y1) / 2 + sag, y1, t);
        ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.lineTo(x, y + 22 + Math.sin(RT.t * 3 + i) * 2); ctx.closePath(); ctx.fill();
      }
    };
    if (n >= 1) flags(548, 440, 905, 430, 40, 12);
    if (n >= 2) { for (let k = 0; k < 3; k++) { const bx = 693 + (k - 1) * 30 + Math.sin(RT.t * 1.5 + k) * 5, by = 300 - k % 2 * 20; ctx.strokeStyle = 'rgba(90,70,82,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(693, 392); ctx.lineTo(bx, by + 28); ctx.stroke(); ctx.fillStyle = ['#ff8fb1', '#ffd04d', '#5fc8e8'][k]; ell(ctx, bx, by, 20, 26); ctx.fill(); ctx.strokeStyle = ART.OL; ctx.stroke(); } }
    if (n >= 3) { ctx.fillStyle = '#ffd84d'; starPath(ctx, 800, 238 - 135 - 26, 22 + Math.sin(RT.t * 3) * 3, 9, 5, -Math.PI / 2); ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 2.5; ctx.stroke(); }
    if (n >= 4) flags(1020, 560, 1200, 470, 30, 8);
    if (n >= 5) { for (let k = 0; k < 4; k++) { const x = 260 + k * 52; ctx.fillStyle = '#d97a4a'; rr(ctx, x - 18, 980, 36, 30, 6); ctx.fill(); ART.flower5(ctx, x, 966, 14, ['#ff8fb1', '#ffd04d', '#b39cf2', '#ffffff'][k], '#ffcf3f'); } }
    if (n >= 6) { const c = cleanTop(); ctx.fillStyle = '#ffd84d'; ctx.strokeStyle = ART.OL; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(c.x - 26, c.y - 4); ctx.lineTo(c.x - 30, c.y - 34); ctx.lineTo(c.x - 12, c.y - 18); ctx.lineTo(c.x, c.y - 40); ctx.lineTo(c.x + 12, c.y - 18); ctx.lineTo(c.x + 30, c.y - 34); ctx.lineTo(c.x + 26, c.y - 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    if (n >= 7) flags(CAB.x - 6, CAB.y - 10, CAB.x + CAB.w + 6, CAB.y - 10, 26, 9);
    if (pop > 0) sparkles(700, 400, 1, 300);
  }
  function drawNight() {
    const s = skyAt(RT.dayT); if (s.dim <= 0.005) return;
    ctx.fillStyle = `rgba(25,30,85,${s.dim})`; ctx.fillRect(VX0 - 20, VY0 - RT.camY - 20, VX1 - VX0 + 40, VY1 - VY0 + 40);
    const a = s.dim / 0.28;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, c) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; circ(ctx, x, y, r); ctx.fill(); };
    glow(GMA.x, GMA.y + 40, 220 * a, `rgba(255,190,110,${0.22 * a})`);
    if (has(4)) glow(642, 527, 90, `rgba(140,220,255,${0.3 * a})`);
    if (has(5)) glow(825, 500, 110, `rgba(190,160,255,${0.3 * a})`);
    if (has(8)) glow(800, 238, 200, `rgba(255,220,150,${0.18 * a})`);
    glow(SINK.x, SINK.y, 230, `rgba(160,220,255,${0.12 * a})`);
    ctx.restore();
  }
  function drawHUD() {
    const rem = RT.disp;
    const intro = RT.mode === 'title' ? 0 : RT.mode === 'intro' ? easeInOut(clamp(RT.introT / 2.6, 0, 1)) : 1;
    const sc = lerp(1.45, 1, intro);
    const x = lerp(700 - 200 * 1.45, VX0 + 16, intro), y = lerp(36, 14, intro);
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(80,50,30,.25)'; rr(ctx, 4, 6, 400, 84, 20); ctx.fill();
    rr(ctx, 0, 0, 400, 84, 20); ctx.fillStyle = '#f3d9b1'; ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 3.5; ctx.stroke();
    rr(ctx, 8, 8, 384, 68, 14); ctx.strokeStyle = 'rgba(160,110,70,.5)'; ctx.lineWidth = 2; ctx.stroke();
    for (let k = 0; k < 4; k++) ART.plateSide(ctx, 52, 60 - k * 11, 60 - k * 3, mix(ART.BASES[k + 1], '#d8c4a8', 0.35), true, (k % 2 ? 0.08 : -0.08), () => 0.3 + k * 0.15);
    ctx.font = '900 46px "Hiragino Maru Gothic ProN","Arial Rounded MT Bold","Nunito","Varela Round",system-ui,sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const txt = fmt(rem);
    ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.strokeText(txt, 380, 45);
    ctx.fillStyle = '#6b4a3a'; ctx.fillText(txt, 380, 45);
    for (let k = 0; k < Math.min(S.lap, 6); k++) { ctx.fillStyle = '#ffd04d'; starPath(ctx, 110 + k * 26, 90, 11, 5, 5, -Math.PI / 2); ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore();
    if (RT.mode !== 'title') {
      const mx = VX1 - 52, my = 50;
      ctx.save(); ctx.globalAlpha = 0.85;
      circ(ctx, mx, my, 34); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = ART.OL; ctx.beginPath(); ctx.moveTo(mx - 18, my - 8); ctx.lineTo(mx - 8, my - 8); ctx.lineTo(mx + 4, my - 18); ctx.lineTo(mx + 4, my + 18); ctx.lineTo(mx - 8, my + 8); ctx.lineTo(mx - 18, my + 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ART.OL; ctx.lineWidth = 3; ctx.lineCap = 'round';
      if (AUD.muted) { ctx.beginPath(); ctx.moveTo(mx + 10, my - 9); ctx.lineTo(mx + 22, my + 9); ctx.moveTo(mx + 22, my - 9); ctx.lineTo(mx + 10, my + 9); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(mx + 6, my, 9, -0.8, 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(mx + 6, my, 16, -0.8, 0.8); ctx.stroke(); }
      ctx.restore();
    }
  }
  function drawHint() {
    const h = RT.hint; if (!h) return;
    const T = h.t;
    ctx.save();
    if (h.type === 'drag') {
      const u = (T % 2.4) / 2.4;
      let x = h.fx, y = h.fy, press = false, a = 1;
      if (u < 0.15) { a = u / 0.15; }
      else if (u < 0.25) { press = true; }
      else if (u < 0.75) { const k = easeInOut((u - 0.25) / 0.5); x = lerp(h.fx, h.tx, k); y = lerp(h.fy, h.ty, k) - Math.sin(k * Math.PI) * 60; press = true; }
      else { x = h.tx; y = h.ty; a = 1 - (u - 0.75) / 0.25; }
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([4, 14]); ctx.lineCap = 'round'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(h.fx, h.fy); ctx.quadraticCurveTo((h.fx + h.tx) / 2, (h.fy + h.ty) / 2 - 120, h.tx, h.ty); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = a;
      if (press) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4; circ(ctx, x, y, 22); ctx.stroke(); }
      ART.hand(ctx, x, y, 1.1, press);
    } else if (h.type === 'tap') {
      const u = (T % 1.2) / 1.2; const press = u > 0.4 && u < 0.6;
      if (press) { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; circ(ctx, h.x, h.y, 26 + (u - 0.4) * 120); ctx.stroke(); }
      ART.hand(ctx, h.x, h.y + (press ? 0 : 18), 1.1, press);
    } else if (h.type === 'scrub') {
      const x = h.x + Math.sin(T * 5) * 110, y = h.y + Math.sin(T * 2.5) * 70;
      ctx.globalAlpha = 0.6; ART.sponge(ctx, x, y, Math.sin(T * 5) * 0.3, 0.5); ctx.globalAlpha = 1;
      ART.hand(ctx, x + 10, y + 10, 1.1, true);
    }
    ctx.restore();
  }
  function drawTitle() {
    if (RT.mode !== 'title') return;
    const x = 700, y = 800 + Math.sin(RT.rt * 2) * 6;
    const s = 1 + Math.sin(RT.rt * 3) * 0.04;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(80,40,60,.25)'; circ(ctx, 6, 10, 92); ctx.fill();
    circ(ctx, 0, 0, 92); ctx.fillStyle = '#ff8fb1'; ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 5; ctx.stroke();
    circ(ctx, 0, 0, 74); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-26, -40); ctx.lineTo(44, 0); ctx.lineTo(-26, 40); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ART.OL; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    if (RT.rt > 2.5) ART.hand(ctx, x + 40, y + 50 + (Math.sin(RT.rt * 5) > 0 ? 0 : 14), 1.1, Math.sin(RT.rt * 5) > 0);
  }
  function drawPortrait() {
    if (H <= W * 1.05) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = 'rgba(40,40,80,.92)'; ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, s = Math.min(W, H) / 900;
    const a = Math.min(1, ((RT.rt % 3) / 1.5)) * (Math.PI / 2);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.rotate(-a);
    rr(ctx, -130, -190, 260, 380, 30); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#ffd04d'; ctx.lineWidth = 10; ctx.stroke();
    rr(ctx, -110, -165, 220, 330, 14); ctx.fillStyle = '#7cc6f2'; ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, 260, -2.2, -1.1); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(Math.cos(-1.1) * 260 + 22, Math.sin(-1.1) * 260 + 4); ctx.lineTo(Math.cos(-1.1) * 260 - 18, Math.sin(-1.1) * 260 - 26); ctx.lineTo(Math.cos(-1.1) * 260 - 10, Math.sin(-1.1) * 260 + 30); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(DPR * SC, 0, 0, DPR * SC, DPR * OX, DPR * OY);
    ctx.save();
    if (RT.shake > 0) ctx.translate(rand(-1, 1) * RT.shake * 9, rand(-1, 1) * RT.shake * 9);
    ctx.translate(0, RT.camY);
    drawSky();
    drawHills();
    drawClouds(false);
    if (has(9) || (RT.build && RT.build.i === 9) || nBuilt() === 9) drawModule(9);
    if (has(8) || (RT.build && RT.build.i === 8) || nBuilt() === 8) drawModule(8);
    drawDirtyMt();
    drawCleanMt();
    drawClouds(true);
    drawGlint();
    drawGround();
    if (has(4)) drawBelt();
    for (const i of [7, 4, 5, 6]) drawModule(i);
    drawDecor();
    drawJar();
    drawModule(1);
    drawSink();
    drawModule(0);
    drawChutePlate();
    drawRestSponge();
    drawSinkPlate();
    drawFaucet();
    drawModule(3);
    drawTrampPlate();
    drawModule(2);
    drawGrandma();
    drawCabinet();
    drawThought();
    drawNight();
    drawBubbles();
    drawFlights();
    drawParts();
    drawFx();
    drawPresent();
    drawBuildUI();
    drawSponges();
    ctx.restore();
    drawHUD();
    drawHint();
    drawTitle();
    drawPortrait();
  }

  // ---------- 更新 ----------
  function update(dt, rdt) {
    RT.t += dt;
    updateAmbient(dt);
    updateFx(dt);
    if (RT.mode === 'title') { RT.disp = remaining(); return; }
    if (RT.mode === 'intro') {
      RT.introT += rdt;
      RT.camY = 640 * (1 - easeInOut(clamp(RT.introT / 2.6, 0, 1)));
      if (RT.introT >= 2.6) { RT.mode = 'play'; RT.camY = 0; RT.touchT = RT.rt; }
    }
    updateMachines(dt);
    updateSink(dt);
    updateGlint(dt);
    updatePresent(dt);
    updateBuild(dt);
    const fl = RT.flights.length; updateFlightsOnly(dt); if (fl && !RT.flights.length && RT.sink.st === 'reserved' && !gBusySink()) RT.sink.st = 'empty';
    updateParts(dt);
    updateGrandma(dt);
    updateFinale(dt);
    RT.disp = lerp(RT.disp, remaining(), 1 - Math.exp(-dt * 6));
    if (Math.abs(RT.disp - remaining()) < 0.5) RT.disp = remaining();
    RT.saveT -= dt; if (RT.saveT <= 0) { RT.saveT = 4; save(); }
  }
  function updateFlightsOnly(dt) {
    for (let i = RT.flights.length - 1; i >= 0; i--) {
      const f = RT.flights[i]; f.t += dt / f.dur;
      if (f.t >= 1) { RT.flights.splice(i, 1); if (f.onEnd) f.onEnd(f); }
    }
  }
  function catchUp(sec) {
    sec = Math.min(sec, 1800);
    if (sec < 2) return;
    let rate = machineRate();
    const loop = has(0) && has(2) && has(3);
    if (loop) rate += 0.1;
    if (rate <= 0) return;
    const add = Math.min(room(), rate * sec);
    S.lapW += add; S.totW += add;
    S.parts += Math.floor(partRate(machineRate()) * sec + (loop ? 0.3 * sec : 0));
  }

  // 前回からの「おやすみ中」のぶんを進める
  catchUp((Date.now() - S.t) / 1000);
  RT.disp = remaining();

  let last = performance.now();
  function frame(now) {
    let rdt = (now - last) / 1000; last = now;
    if (rdt > 1.5) { if (RT.mode === 'play') catchUp(rdt * SPEED); rdt = 0.016; }
    rdt = Math.min(rdt, 0.1);
    RT.rt += rdt;
    let rem = rdt * SPEED, guard = 0;
    while (rem > 1e-6 && guard++ < 60) { const s = Math.min(0.05, rem); update(s, s / SPEED); rem -= s; }
    if (RT.scrubE > 0 || AUD.ready) { AUD.setScrub(clamp(RT.scrubE / (rdt * 900 + 1e-6), 0, 1)); RT.scrubE = 0; }
    updateHint(rdt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 確認用（自動テストから状態を見るため）
  window.__dish = { S, RT, GM, has, nBuilt, remaining, machineRate, save, ML, SINK, PICK, JAR, SLOT, GMA, CAB, piecePos, get VIEW() { return { SC, OX, OY, VX0, VY0, VX1, VY1, W, H }; } };
})();
