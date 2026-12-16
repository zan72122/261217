/* d05 みずうみの つり — 湖のほとりで糸を垂らし、影が近づいたら引き上げる
 * 操作：タップ（とドラッグ）だけ。文字なし。
 *  - 水面をタップ／ドラッグして離す → うきを投げる
 *  - うきが「ずぼっ」と沈んだら → どこでもタップ（または上へスワイプ）で引き上げる
 *  - 岸の魚をタップ → ぴょんと跳ねる
 */
(() => {
'use strict';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');

// ================= utils =================
const TAU = Math.PI * 2;
const SQ = 0.45;                       // 湖面（水平面）の縦つぶれ
const SQS = .6;                        // 水中の影（形を見やすく少し起こす）
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rand(a, b + 1));
const easeOut = t => 1 - (1 - t) * (1 - t);
const easeOut3 = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const easeOutBack = t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hexc = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const qb = (a, b, c, t) => { const u = 1 - t; return u * u * a + 2 * u * t * b + t * t * c; };

function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function ell(c, x, y, rx, ry, rot, fill, stroke) {
  c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot || 0, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.stroke(); }
}
function starPath(c, x, y, r1, r2, n, rot) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1; const a = rot + i * Math.PI / n; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  c.closePath();
}
function heartPath(c, x, y, s) {
  c.beginPath(); c.moveTo(x, y + s * .38);
  c.bezierCurveTo(x + s * .95, y - s * .2, x + s * .5, y - s * .95, x, y - s * .38);
  c.bezierCurveTo(x - s * .5, y - s * .95, x - s * .95, y - s * .2, x, y + s * .38);
  c.closePath();
}

// ================= canvas & layout =================
let DPR = 1, CW = 0, CH = 0, S = 1, W = 1194, H = 834, OY = 0, portrait = false;
const L = {};
let trees = [], shimmer = [], pebbles = [], flowers = [], reeds = [], pads = [], stars = [], clouds = [], fireflies = [], grassTufts = [];

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  CW = Math.max(320, window.innerWidth); CH = Math.max(240, window.innerHeight);
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  cv.style.width = CW + 'px'; cv.style.height = CH + 'px';
  portrait = CH > CW * 1.05;
  S = Math.min(CH / 834, CW / 1080);
  W = CW / S; H = CH / S; OY = H - 834;
  layout();
}

function layout() {
  L.horizon = 292 + OY;
  L.shore = 668 + OY;
  L.bear = { x: 150, y: 772 + OY };
  L.cast = { x0: 400, x1: W - 80, y0: L.horizon + 40, y1: L.shore - 48 };
  L.swim = { x0: 330, x1: W - 40, y0: L.horizon + 26, y1: L.shore - 24 };
  L.rowX0 = 392; L.rowX1 = W - 22;
  L.rows = [{ y: 780 + OY, sc: 1, x0: 392 }, { y: 712 + OY, sc: .84, x0: 372 }];
  L.zk = { w: 272, h: 118, x: W - 272 - 16, y: 14 };
  L.pres = { x: Math.min(W * .58, W - 260), y: 196 + OY * .6 };
  genScenery();
  relayoutShore();
  bgKey = '';
}

function bankY(x) { return L.shore + 5 * Math.sin(x * .018 + 1) + 3 * Math.sin(x * .047); }
function persp(y) { return .42 + .58 * clamp((y - L.horizon) / (L.shore - L.horizon), 0, 1); }
const floatScale = y => persp(y) * 1.3;

function hill1(x) { return L.horizon - 50 - 30 * Math.sin(x * .0045 + .8) - 15 * Math.sin(x * .013 + 2.1); }
function hill2(x) { return L.horizon - 20 - 18 * Math.sin(x * .0068 + 2.5) - 9 * Math.sin(x * .019 + .4); }

function genScenery() {
  const R = mulberry32(7);
  trees = [];
  for (let x = -10; x < W + 20; x += 22 + R() * 16) {
    const r = 9 + R() * 9;
    trees.push({ x, r, y: hill2(x) + 4 + R() * 8 });
  }
  shimmer = [];
  for (let i = 0; i < 70; i++) {
    const k = Math.pow(R(), 1.5);
    shimmer.push({ x: R() * W, y: L.horizon + 6 + k * (L.shore - L.horizon - 14), len: 14 + R() * 40, sp: .6 + R() * 1.4, ph: R() * TAU });
  }
  pebbles = [];
  for (let i = 0; i < 46; i++) {
    const x = 330 + R() * (W - 330), y = L.shore + 18 + R() * (H - L.shore - 22);
    pebbles.push({ x, y, rx: 3 + R() * 6, ry: 2 + R() * 3, c: R() < .5 ? [214, 196, 160] : [228, 214, 186], rot: R() });
  }
  flowers = [];
  const fcols = ['#FFFFFF', '#FFC1D9', '#FFE479', '#C9B8FF'];
  for (let i = 0; i < 11; i++) {
    const x = 10 + R() * 290; const yTop = moundTop(x);
    if (x > 90 && x < 215) continue;
    flowers.push({ x, y: yTop + 18 + R() * (H - yTop - 30), c: fcols[i % 4], s: 5 + R() * 3, ph: R() * TAU });
  }
  grassTufts = [];
  for (let i = 0; i < 26; i++) { const x = R() * 330; grassTufts.push({ x, y: moundTop(x) + 4 + R() * 40, h: 8 + R() * 10, ph: R() * TAU }); }
  reeds = [];
  for (let i = 0; i < 9; i++) reeds.push({ x: 266 + i * 9 + R() * 6, base: L.shore + 4 + R() * 6, h: 70 + R() * 70, ph: R() * TAU, cat: i % 3 === 1 });
  for (let i = 0; i < 8; i++) reeds.push({ x: W - 70 + i * 10 + R() * 6, base: L.shore + 2 + R() * 6, h: 80 + R() * 80, ph: R() * TAU, cat: i % 3 === 0 });
  pads = [
    { x: W - 190, y: L.shore - 58, r: 48, rot: .35, flower: false, frog: true },
    { x: W - 112, y: L.shore - 118, r: 30, rot: 2.3, flower: true },
    { x: Math.round(W * .47), y: L.horizon + 34, r: 18, rot: 1.1, flower: true },
    { x: 360, y: L.shore - 26, r: 26, rot: 4.2, flower: false },
  ];
  stars = [];
  for (let i = 0; i < 60; i++) {
    const x = 230 + R() * (W - 240), y = 12 + R() * (L.horizon - 140);
    if (x > L.zk.x - 10 && y < L.zk.y + L.zk.h + 10) continue;
    stars.push({ x, y, r: .8 + R() * 1.8, sp: 1 + R() * 2.5, ph: R() * TAU });
  }
  if (!clouds.length) {
    for (let i = 0; i < 4; i++) clouds.push({ x: R() * W, y: 50 + R() * 120, s: .7 + R() * .6, v: 5 + R() * 7 });
  }
  clouds.forEach(cl => { cl.y = Math.min(cl.y, L.horizon - 120); });
  fireflies = [];
  for (let i = 0; i < 16; i++) fireflies.push({ x: R() < .5 ? 220 + R() * 160 : W - 160 + R() * 150, y: L.shore - 120 + R() * 140, ph: R() * TAU, sp: .5 + R(), bx: 0, by: 0 });
  fireflies.forEach(f => { f.bx = f.x; f.by = f.y; });
}
function moundTop(x) {
  // 左の草の丘の上辺
  const y0 = 628 + OY;
  if (x < 140) return y0 - 8 + Math.sin(x * .02) * 4;
  return y0 + Math.pow((x - 140) / 200, 2) * 120;
}

// ================= palettes (time of day) =================
const PH_RAW = [
  { sky0: '#71C2F0', sky1: '#D6F1FF', sun: '#FFF4B8', sunX: .31, sunY: 104, sunR: 40, sunA: 1, moonA: 0, starA: 0, hill0: '#A9DBA3', hill1: '#86C987', tree: '#64B46E', water0: '#AEE0F3', water1: '#45A3CA', refl: .22, cloud: '#FFFFFF', cloudA: .95, tint: '#FFFFFF', night: 0, sunRefl: .12 },
  { sky0: '#F5A08A', sky1: '#FFDDA8', sun: '#FFB35E', sunX: .42, sunY: 262, sunR: 56, sunA: 1, moonA: 0, starA: .12, hill0: '#E0B0A0', hill1: '#C99389', tree: '#B07F7A', water0: '#FFD3AA', water1: '#C98DA6', refl: .25, cloud: '#FFD0C0', cloudA: .9, tint: '#FFEADB', night: 0, sunRefl: .5 },
  { sky0: '#1E2C66', sky1: '#41519A', sun: '#FFB35E', sunX: .5, sunY: 390, sunR: 40, sunA: 0, moonA: 1, starA: 1, hill0: '#3A4A80', hill1: '#2E3D70', tree: '#2A3866', water0: '#40609F', water1: '#22346E', refl: .25, cloud: '#7080B8', cloudA: .45, tint: '#96A0DA', night: 1, sunRefl: 0 },
  { sky0: '#A6CBF2', sky1: '#FFE6E4', sun: '#FFF8DC', sunX: .80, sunY: 214, sunR: 42, sunA: 1, moonA: 0, starA: 0, hill0: '#C4E0BE', hill1: '#A4D0A2', tree: '#86C08E', water0: '#D4ECF6', water1: '#74B8D4', refl: .2, cloud: '#FFF5F7', cloudA: .95, tint: '#FFF6F4', night: 0, sunRefl: .25 },
];
const PHS = PH_RAW.map(p => { const o = {}; for (const k in p) o[k] = typeof p[k] === 'string' ? hexc(p[k]) : p[k]; return o; });
let P = PHS[0];
function curPalette() {
  const a = PHS[G.phase], b = PHS[(G.phase + 1) % 4], t = G.phaseAnim ? easeInOut(G.phaseT) : 0;
  if (t <= 0) return a;
  const o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? mixc(a[k], b[k], t) : lerp(a[k], b[k], t);
  return o;
}

// ================= species =================
const SPECIES = [
  { body: '#5EC2F7', belly: '#E2F6FF', fin: '#3FA4E6', line: '#2B7DBB', r: .60, min: .55, max: .74, w: 30, pat: 'none', top: .32 },
  { body: '#FF9F45', belly: '#FFE8CF', fin: '#FF7E2B', line: '#CF621C', r: .64, min: .70, max: .95, w: 22, pat: 'fins', top: .34 },
  { body: '#FF8EB7', belly: '#FFE5EF', fin: '#FF6EA3', line: '#CC4B7F', r: .52, min: .80, max: 1.08, w: 16, pat: 'stripes', pc: '#F25E99', top: .3 },
  { body: '#FFD84D', belly: '#FFF8D2', fin: '#F4B41A', line: '#BF8D00', r: .78, min: .75, max: 1.0, w: 12, pat: 'dots', pc: '#FFB22A', top: .42 },
  { body: '#6CD480', belly: '#E6FBE3', fin: '#45B65C', line: '#2D8944', r: .36, min: 1.15, max: 1.5, w: 9, pat: 'lateral', pc: '#3EAE56', top: .22 },
  { body: '#A584F2', belly: '#F1EAFF', fin: '#8461DE', line: '#5C3EB1', r: .52, min: 1.3, max: 1.7, w: 6, pat: 'spots', pc: '#FFFFFF', top: .3 },
  { body: '#FFFFFF', belly: '#FFFFFF', fin: '#FFE1F4', line: '#8D76D6', r: .5, min: 1.0, max: 1.3, w: 3, pat: 'rainbow', top: .3 },
  { body: '#FFC93A', belly: '#FFF1A8', fin: '#F2A114', line: '#AE7400', r: .54, min: 1.9, max: 2.25, w: 2, pat: 'scales', pc: '#FFE899', top: .34, whisker: true },
];
SPECIES.forEach(s => { s.bodyC = hexc(s.body); s.darkC = mixc(s.bodyC, hexc(s.line), .35); });
const RAINBOW = ['#FF9AA8', '#FFC58E', '#FFF08E', '#A9E9A2', '#97D3FF', '#C6A8FF'];

// ---- fish drawing (side view, facing right, centered at 0,0) ----
function bodyPath(c, len, hb) {
  const a = len * .5, j = -len * .24;
  c.beginPath();
  c.moveTo(a, 0);
  c.bezierCurveTo(a * .98, -hb * 1.22, -len * .08, -hb * 1.42, j, -hb * .34);
  c.quadraticCurveTo(j - len * .035, 0, j, hb * .34);
  c.bezierCurveTo(-len * .08, hb * 1.42, a * .98, hb * 1.22, a, 0);
  c.closePath();
}
function drawFish(c, si, len, o) {
  o = o || {};
  const sp = SPECIES[si];
  const h = len * sp.r, hb = h / 2;
  const wig = o.wig || 0, t = o.t || 0;
  const sil = o.sil;
  const lw = Math.max(1.3, len * .022);
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = lw;
  const finFill = sil || sp.fin, lineC = sp.line;
  // tail
  c.save();
  c.translate(-len * .22, 0); c.rotate(wig); c.translate(len * .22, 0);
  const ts = Math.max(hb * .88, len * .17);
  c.beginPath();
  c.moveTo(-len * .2, 0);
  c.quadraticCurveTo(-len * .33, -ts * .3, -len * .5, -ts);
  c.quadraticCurveTo(-len * .42, 0, -len * .5, ts);
  c.quadraticCurveTo(-len * .33, ts * .3, -len * .2, 0);
  c.closePath();
  if (sp.pat === 'rainbow' && !sil) {
    const g = c.createLinearGradient(0, -ts, 0, ts);
    RAINBOW.forEach((col, i) => g.addColorStop(i / 5, col));
    c.fillStyle = g;
  } else c.fillStyle = finFill;
  c.fill();
  if (!sil) {
    c.strokeStyle = lineC; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = lw * .8;
    c.beginPath(); c.moveTo(-len * .3, -ts * .2); c.lineTo(-len * .44, -ts * .62); c.moveTo(-len * .3, ts * .2); c.lineTo(-len * .44, ts * .62); c.stroke();
    c.lineWidth = lw;
  }
  c.restore();
  // dorsal fin
  c.beginPath();
  c.moveTo(len * .12, -hb * .9);
  c.quadraticCurveTo(-len * .02, -hb * 1.45 - len * .05, -len * .16, -hb * .6);
  c.closePath();
  c.fillStyle = finFill; c.fill(); if (!sil) { c.strokeStyle = lineC; c.stroke(); }
  // anal fin
  c.beginPath();
  c.moveTo(-len * .02, hb * .86);
  c.quadraticCurveTo(-len * .1, hb * 1.25 + len * .02, -len * .18, hb * .56);
  c.closePath();
  c.fill(); if (!sil) c.stroke();
  // body
  bodyPath(c, len, hb);
  if (sil) { c.fillStyle = sil; c.fill(); c.restore(); return; }
  if (sp.pat === 'rainbow') {
    c.save(); c.clip();
    const bh = h / RAINBOW.length;
    RAINBOW.forEach((col, i) => { c.fillStyle = col; c.fillRect(-len * .5, -hb + i * bh - .5, len, bh + 1); });
    const g = c.createLinearGradient(0, -hb, 0, hb);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.8, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,.7)');
    c.fillStyle = g; c.fillRect(-len * .5, -hb, len, h);
    // shimmer
    const sx = ((t * .6) % 1.6 - .3) * len - len * .5;
    const g2 = c.createLinearGradient(sx - len * .15, 0, sx + len * .15, 0);
    g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(.5, 'rgba(255,255,255,.55)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g2; c.fillRect(-len * .5, -hb, len, h);
    c.restore();
  } else {
    const g = c.createLinearGradient(0, -hb, 0, hb);
    g.addColorStop(0, rgba(sp.darkC)); g.addColorStop(.42, sp.body); g.addColorStop(.62, sp.body); g.addColorStop(1, sp.belly);
    c.fillStyle = g; c.fill();
    c.save(); c.clip();
    drawPattern(c, sp, len, h, hb, si, t);
    c.restore();
  }
  bodyPath(c, len, hb);
  c.strokeStyle = lineC; c.lineWidth = lw; c.stroke();
  // gill
  c.strokeStyle = rgba(hexc(lineC), .45); c.lineWidth = lw * .9;
  c.beginPath(); c.moveTo(len * .17, -hb * .5); c.quadraticCurveTo(len * .1, 0, len * .17, hb * .5); c.stroke();
  // shine
  ell(c, len * .04, -hb * .58, len * .17, Math.max(1, hb * .11), -.05, 'rgba(255,255,255,.38)');
  // pectoral fin
  const flap = Math.sin(t * 7 + si) * .25;
  c.save(); c.translate(len * .12, hb * .3); c.rotate(.35 + flap);
  const fw = len * .13, fh = Math.max(2.5, hb * .26);
  c.beginPath(); c.moveTo(0, 0);
  c.quadraticCurveTo(-fw * .5, -fh, -fw, -fh * .55);
  c.quadraticCurveTo(-fw * .8, fh * .15, 0, 0); c.closePath();
  c.globalAlpha = .9; c.fillStyle = sp.pat === 'rainbow' ? '#FFD6F0' : sp.fin; c.fill();
  c.globalAlpha = .7; c.strokeStyle = lineC; c.lineWidth = lw * .7; c.stroke();
  c.globalAlpha = 1;
  c.restore();
  // eye
  const er = clamp(Math.min(len * .078, h * .21), 2.6, 17);
  const ex = len * .31, ey = -hb * .16;
  const eyeMode = o.eye || 'open';
  if (eyeMode === 'happy') {
    c.strokeStyle = '#2B2B3A'; c.lineWidth = Math.max(1.4, er * .38);
    c.beginPath(); c.arc(ex, ey + er * .35, er * .8, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  } else if (eyeMode === 'blink') {
    c.strokeStyle = '#2B2B3A'; c.lineWidth = Math.max(1.2, er * .3);
    c.beginPath(); c.arc(ex, ey - er * .3, er * .8, Math.PI * .2, Math.PI * .8); c.stroke();
  } else {
    ell(c, ex, ey, er, er, 0, '#FFFFFF', null);
    c.strokeStyle = rgba(hexc(lineC), .5); c.lineWidth = Math.max(1, er * .12); c.stroke();
    ell(c, ex + er * .14, ey + er * .04, er * .64, er * .68, 0, '#26263A', null);
    ell(c, ex + er * .32, ey - er * .26, er * .26, er * .26, 0, '#FFFFFF', null);
    ell(c, ex - er * .06, ey + er * .3, er * .12, er * .12, 0, 'rgba(255,255,255,.8)', null);
  }
  // cheek
  ell(c, ex - er * .5, ey + er * 1.55, er * .78, er * .46, 0, 'rgba(255,120,150,.42)', null);
  // mouth
  c.strokeStyle = lineC; c.lineWidth = Math.max(1.2, lw * .9);
  c.beginPath(); c.moveTo(len * .43, hb * .14); c.quadraticCurveTo(len * .455, hb * .32, len * .485, hb * .16); c.stroke();
  // whiskers
  if (sp.whisker) {
    const sw = Math.sin(t * 3) * .06;
    c.strokeStyle = '#C98A10'; c.lineWidth = Math.max(1.2, len * .012);
    c.beginPath(); c.moveTo(len * .46, hb * .2); c.quadraticCurveTo(len * .58, hb * (.4 + sw), len * .6, hb * (.85 + sw)); c.stroke();
    c.beginPath(); c.moveTo(len * .44, hb * .26); c.quadraticCurveTo(len * .5, hb * (.6 - sw), len * .46, hb * (1.0 - sw)); c.stroke();
  }
  c.restore();
}
function drawPattern(c, sp, len, h, hb, si, t) {
  switch (sp.pat) {
    case 'stripes':
      c.fillStyle = rgba(hexc(sp.pc), .75);
      for (const x of [.2, .03, -.14]) { c.beginPath(); c.ellipse(len * x, 0, len * .035, hb * 1.1, 0, 0, TAU); c.fill(); }
      break;
    case 'dots': {
      c.fillStyle = rgba(hexc(sp.pc), .8);
      const pts = [[.05, -.45, .07], [-.1, -.25, .06], [.15, -.2, .05], [-.05, .05, .05], [-.17, -.55, .045], [.22, -.55, .04]];
      for (const p of pts) { c.beginPath(); c.arc(len * p[0], hb * p[1], len * p[2], 0, TAU); c.fill(); }
      break;
    }
    case 'lateral':
      c.fillStyle = rgba(hexc(sp.pc), .8);
      c.beginPath(); c.ellipse(-len * .02, -hb * .02, len * .36, hb * .16, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(len * (.2 - i * .09), -hb * .52, len * .018, 0, TAU); c.fill(); }
      break;
    case 'spots':
      c.fillStyle = 'rgba(255,255,255,.75)';
      for (const p of [[.1, -.5, .05], [-.06, -.3, .06], [.2, -.1, .035], [-.16, -.62, .04], [0, .1, .035], [-.15, -.1, .045]]) {
        c.beginPath(); c.arc(len * p[0], hb * p[1], len * p[2], 0, TAU); c.fill();
      }
      break;
    case 'scales': {
      c.strokeStyle = rgba(hexc(sp.pc), .9); c.lineWidth = Math.max(1, len * .01);
      const st = len * .07;
      for (let row = -2; row <= 2; row++) {
        for (let x = len * .14; x > -len * .26; x -= st) {
          const xx = x + (row % 2 ? st * .5 : 0);
          c.beginPath(); c.arc(xx, row * st * .75, st * .5, -Math.PI * .5, Math.PI * .5, true); c.stroke();
        }
      }
      const g = c.createRadialGradient(len * .05, -hb * .4, 0, len * .05, -hb * .4, len * .4);
      g.addColorStop(0, 'rgba(255,255,230,.5)'); g.addColorStop(1, 'rgba(255,255,230,0)');
      c.fillStyle = g; c.fillRect(-len * .5, -hb, len, h);
      break;
    }
    default: break;
  }
}

// ================= audio =================
const AU = { ctx: null, master: null, noise: null, amb: null, ambGain: null, ambTarget: .055, last: {} };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  let a;
  try { a = new AC(); } catch (e) { return; }
  AU.ctx = a;
  AU.master = a.createGain(); AU.master.gain.value = .75;
  const comp = a.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
  AU.master.connect(comp); comp.connect(a.destination);
  const len = a.sampleRate * 2;
  const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  AU.noise = buf;
  const bb = a.createBuffer(1, len, a.sampleRate), bd = bb.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.2; }
  // 水辺の環境音
  try {
    const s = a.createBufferSource(); s.buffer = bb; s.loop = true;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = a.createGain(); g.gain.value = 0;
    const lfo = a.createOscillator(); lfo.frequency.value = .12;
    const lg = a.createGain(); lg.gain.value = .02;
    lfo.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(AU.master); s.start(); lfo.start();
    AU.ambGain = g;
  } catch (e) { /* ignore */ }
  if (a.state !== 'running') a.resume().catch(() => {});
}
function unlockAudio() {
  audioInit();
  const a = AU.ctx; if (!a) return;
  if (a.state !== 'running') a.resume().catch(() => {});
  try { const s = a.createBufferSource(); s.buffer = a.createBuffer(1, 1, 22050); s.connect(a.destination); s.start(0); } catch (e) { /* */ }
}
function ok(name, gap) { // 同じ音の連打を間引く
  const a = AU.ctx; if (!a || a.state !== 'running') return false;
  const now = a.currentTime;
  if (gap && AU.last[name] && now - AU.last[name] < gap) return false;
  AU.last[name] = now; return true;
}
function tone(f, dur, o) {
  const a = AU.ctx; if (!a || a.state !== 'running') return;
  o = o || {};
  const t0 = a.currentTime + (o.delay || 0);
  const osc = a.createOscillator(); osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(f, t0);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur * (o.fdur || 1));
  const g = a.createGain(); const vol = o.vol || .2, at = o.at || .006;
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + at);
  g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  osc.connect(g); g.connect(AU.master); osc.start(t0); osc.stop(t0 + dur + .05);
}
function noise(dur, o) {
  const a = AU.ctx; if (!a || a.state !== 'running' || !AU.noise) return;
  o = o || {};
  const t0 = a.currentTime + (o.delay || 0);
  const s = a.createBufferSource(); s.buffer = AU.noise;
  const fl = a.createBiquadFilter(); fl.type = o.type || 'bandpass';
  fl.frequency.setValueAtTime(o.f || 1000, t0); if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
  fl.Q.value = o.q || 1;
  const g = a.createGain(); const vol = o.vol || .2;
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + (o.at || .01));
  g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  s.connect(fl); fl.connect(g); g.connect(AU.master); s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + .05);
}
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const SFX = {
  cast() { noise(.3, { f: 600, f2: 2600, q: .9, vol: .13 }); tone(700, .18, { f2: 1100, vol: .04, type: 'triangle' }); },
  plop(k) { k = k || 1; tone(560 / k, .16, { f2: 170 / k, vol: .22 }); noise(.14, { type: 'lowpass', f: 1000, vol: .07 }); },
  nibble() { if (!ok('nib', .08)) return; tone(920, .07, { f2: 640, vol: .12 }); tone(1400, .04, { vol: .03, type: 'triangle', delay: .01 }); },
  bite() {
    tone(460, .26, { f2: 85, vol: .32 }); noise(.22, { type: 'lowpass', f: 800, vol: .16 });
    tone(NOTE(91), .4, { type: 'triangle', vol: .1, delay: .04 }); tone(NOTE(96), .35, { type: 'triangle', vol: .07, delay: .1 });
  },
  splash(k) {
    noise(.55 + .25 * k, { f: 1500, f2: 500, q: .5, vol: .28 + .07 * k });
    noise(.3, { type: 'highpass', f: 3000, vol: .08, delay: .05 });
    tone(170 / Math.sqrt(k), .3, { f2: 55, vol: .28 });
  },
  fanfare(rank) {
    const seqs = [[72, 76, 79], [72, 76, 79, 84], [67, 72, 76, 79, 84], [60, 64, 67, 72, 76, 79, 84, 88]];
    const seq = seqs[rank]; const step = rank === 3 ? .11 : .085;
    seq.forEach((n, i) => {
      const last = i === seq.length - 1;
      tone(NOTE(n), last ? .6 : .22, { type: 'triangle', vol: last ? .16 : .13, delay: i * step });
      tone(NOTE(n + 12), last ? .5 : .16, { type: 'sine', vol: .05, delay: i * step });
    });
  },
  newsp() { [88, 91, 96, 100].forEach((n, i) => tone(NOTE(n), .3, { type: 'sine', vol: .07, delay: .35 + i * .07 })); },
  land(k) { tone(260 / Math.sqrt(k), .13, { f2: 520 / Math.sqrt(k), vol: .17 }); tone(480, .1, { f2: 380, vol: .07, delay: .1 }); },
  miss() { tone(600, .28, { f2: 340, vol: .09, type: 'triangle' }); },
  startle() { tone(1200, .18, { f2: 300, vol: .1, type: 'sine' }); noise(.15, { f: 2500, q: 1, vol: .05 }); },
  reel() { for (let i = 0; i < 7; i++) tone(2100 - i * 60, .025, { type: 'square', vol: .022, delay: i * .045 }); },
  squeak(k) { k = k || 1; tone(950 / k, .09, { f2: 1600 / k, vol: .12 }); tone(1600 / k, .08, { f2: 1150 / k, vol: .08, delay: .09 }); },
  bubble() { if (!ok('bub', .12)) return; tone(rand(480, 760), .07, { f2: rand(1000, 1500), vol: .035 }); },
  chime(i) { const sc = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93]; tone(NOTE(sc[i % sc.length]), .45, { type: 'sine', vol: .08 }); tone(NOTE(sc[i % sc.length] + 12), .3, { type: 'triangle', vol: .03 }); },
  pom() { tone(330, .14, { f2: 520, vol: .16 }); tone(660, .12, { f2: 500, vol: .06, delay: .08 }); },
  ribbit() { if (!ok('rib', .4)) return; for (let i = 0; i < 2; i++) { tone(210, .09, { type: 'square', vol: .045, f2: 150, delay: i * .13 }); tone(420, .08, { type: 'triangle', vol: .04, f2: 300, delay: i * .13 }); } },
  chirp() { if (!ok('chirp', 1)) return; const n = rint(2, 4); for (let i = 0; i < n; i++) tone(rand(2600, 3200), .09, { f2: rand(3400, 4200), vol: .025, delay: i * .13 }); },
  cricket() { if (!ok('cr', 1)) return; for (let i = 0; i < 3; i++) tone(4300, .04, { vol: .012, delay: i * .07, type: 'triangle' }); },
  firework() { noise(.6, { f: 900, f2: 300, q: .6, vol: .12 }); tone(NOTE(96), .4, { type: 'sine', vol: .04, delay: .05 }); },
  hop(i) { tone(NOTE(72 + (i % 8) * 2), .12, { f2: NOTE(79 + (i % 8) * 2), vol: .09 }); },
};

// ================= game state =================
const G = {
  t: 0, speed: 1, mode: 'idle', phase: 0, phaseT: 0, phaseAnim: false,
  shake: 0, freeze: 0, flashT: 0, flashX: 0, flashY: 0,
  casts: 0, catches: 0, total: 0, earlyStreak: 0, missStreak: 0, bites: 0,
  idleTime: 0, sinceGold: 0, sinceRainbow: 0,
  zukan: [0, 0, 0, 0, 0, 0, 0, 0], zGlow: [0, 0, 0, 0, 0, 0, 0, 0], zWig: [0, 0, 0, 0, 0, 0, 0, 0],
  complete: false, aim: null, rainbowA: 0, rainbowTarget: 0, rel: null,
  spawnT: 0, jumpT: 6, birdT: 8, chirpT: 4, crT: 3, flock: null,
};
const FL = { state: 'rod', x: 0, y: 0, vx: 0, vy: 0, s: 1, sx: 0, sy: 0, tx: 0, ty: 0, ts: 1, t: 0, dur: .6, arc: 160,
  sink: 0, sinkV: 0, dipT: 0, settle: 0, bobRT: 0, launched: false };
const FISH = { phase: 'idle', timer: 2, sh: null, nibLeft: 0, nibT: 0, biteT: 0, window: 1.6, lateT: 0, rippleT: 0 };
let shadows = [], parts = [], ripples = [], flyer = null, shore = [], hoppers = [];
const rod = { angle: -.9, vel: 0, target: -.9, bend: 0, bendTarget: 0, seq: [], seqT: 0, baseX: 0, baseY: 0, tipX: 0, tipY: 0, cX: 0, cY: 0 };
const bear = { lean: 0, bounce: 0, armUp: 0, eyes: 'normal', mouth: 'smile', blink: 0, blinkT: 2.5, cheerT: 0, surpriseT: 0, oopsT: 0, hopT: 0, earPerk: 0 };
const DF = { x: -40, y: 360, vx: 0, vy: 0, tx: 300, ty: 400, state: 'roam', t: 0, wait: 0, flap: 0, dir: 1, want: false, perchT: 0 };
const FROG = { jumpT: 0, blink: 0, blinkT: 3, croakT: 14, puff: 0, x: 0, y: 0 };
const HINT = { on: false, x: 0, y: 0, t: 0, kind: '' };

// ================= shadows =================
function chooseSpecies() {
  const w = SPECIES.map((s, i) => {
    let v = s.w;
    if (G.zukan[i] === 0 && G.total >= 4) v *= 2.2;
    return v;
  });
  if (G.sinceGold >= 20) w[7] += 30;
  if (G.sinceRainbow >= 12) w[6] += 24;
  // 湖にすでに居るレアは重ねない
  if (shadows.some(s => s.sp === 7)) w[7] = 0;
  if (shadows.some(s => s.sp === 6)) w[6] = 0;
  let sum = w.reduce((a, b) => a + b, 0), r = Math.random() * sum;
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
  return 0;
}
function makeShadow(x, y, sp) {
  const S_ = SPECIES[sp];
  const size = rand(S_.min, S_.max);
  return { x, y, sp, size, len: 100 * size, heading: rand(0, TAU), spd: 0, cruise: rand(24, 40), wig: rand(0, TAU),
    mode: 'wander', tx: x, ty: y, rt: 0, pause: 0, fade: 0, fadeOut: false, shy: 0, temp: false, life: 0,
    stage: '', st: 0, hes: 0, hesP: false, arrived: false, lunge: 0, shakeA: 0, fleeH: 0, leaveH: 0, alpha: rand(.82, 1) };
}
function randSwimPoint(awayFromFloat) {
  for (let k = 0; k < 20; k++) {
    const x = rand(L.swim.x0 + 20, L.swim.x1 - 20), y = rand(L.swim.y0 + 10, L.swim.y1 - 10);
    if (awayFromFloat && FL.state === 'water' && Math.hypot(x - FL.x, (y - FL.y) / SQS) < 260) continue;
    if (y > L.shore - 120 && x > W - 260) continue; // 葉っぱの近くは避ける
    return { x, y };
  }
  return { x: (L.swim.x0 + L.swim.x1) / 2, y: (L.swim.y0 + L.swim.y1) / 2 };
}
function spawnShadow(sp) {
  const p = randSwimPoint(true);
  const s = makeShadow(p.x, p.y, sp == null ? chooseSpecies() : sp);
  shadows.push(s); return s;
}
function spawnShadowNear(fx, fy) {
  for (let k = 0; k < 24; k++) {
    const a = rand(0, TAU), d = rand(230, 320), p = persp(fy);
    const x = fx + Math.cos(a) * d * p, y = fy + Math.sin(a) * d * p * SQS;
    if (x < L.swim.x0 || x > L.swim.x1 || y < L.swim.y0 || y > L.swim.y1) continue;
    const s = makeShadow(x, y, chooseSpecies()); s.heading = a + Math.PI; shadows.push(s); return s;
  }
  return spawnShadow();
}
function targetShadowCount() { return 3; }

function updShadows(dt) {
  G.spawnT -= dt;
  let regular = 0;
  for (const s of shadows) if (!s.temp && !s.fadeOut) regular++;
  if (regular < targetShadowCount() && G.spawnT <= 0) { spawnShadow(); G.spawnT = rand(1.2, 2.6); }
  for (let i = shadows.length - 1; i >= 0; i--) {
    const s = shadows[i];
    updShadow(s, dt);
    if (s.dead) {
      shadows.splice(i, 1);
      if (FISH.sh === s) { FISH.sh = null; if (FISH.phase !== 'idle') { FISH.phase = 'idle'; FISH.timer = rand(1.5, 2.5); } }
    }
  }
}
function updShadow(s, dt) {
  const p = persp(s.y);
  s.wig += dt * (3 + s.spd * .07);
  s.lunge *= Math.exp(-dt * 7);
  if (s.fadeOut) { s.fade -= dt * 1.1; if (s.fade <= 0) { s.dead = true; return; } }
  else s.fade = Math.min(1, s.fade + dt * .6);
  if (s.shy > 0) s.shy -= dt;
  if (s.temp && !s.fadeOut) { s.life -= dt; if (s.life <= 0) s.fadeOut = true; }
  let desired = s.heading, tgt = 0, turn = 1.5, acc = 1.8;
  switch (s.mode) {
    case 'wander': {
      s.rt -= dt;
      if (s.pause > 0) { s.pause -= dt; tgt = 0; break; }
      const dx = (s.tx - s.x) / p, dy = (s.ty - s.y) / (p * SQS);
      if (s.rt <= 0 || dx * dx + dy * dy < 500) {
        const q = randSwimPoint(false); s.tx = q.x; s.ty = q.y; s.rt = rand(4, 9);
        if (Math.random() < .35) s.pause = rand(.8, 2.4);
      }
      desired = Math.atan2(dy, dx); tgt = s.cruise;
      break;
    }
    case 'approach': {
      const dx = (FL.x - s.x) / p, dy = (FL.y - s.y) / (p * SQS);
      const d = Math.hypot(dx, dy), remain = d - s.len * .6;
      desired = Math.atan2(dy, dx); s.st += dt;
      if (s.stage === 'notice') { tgt = 0; turn = 2.6; if (s.st > .65) { s.stage = 'swim'; s.st = 0; } }
      else if (s.stage === 'swim') {
        tgt = remain > 160 ? 125 : 50; turn = 3; acc = 2.5;
        if (remain < 160) { s.stage = 'creep'; s.st = 0; s.hes = rand(.5, .9); s.hesP = false; }
      } else {
        turn = 3.2; s.hes -= dt;
        if (s.hes < 0) { s.hesP = !s.hesP; s.hes = s.hesP ? rand(.35, .7) : rand(.55, 1.1); }
        tgt = s.hesP ? 0 : 36; acc = 3;
        if (remain < 4) { s.arrived = true; s.mode = 'hold'; s.spd = 0; tgt = 0; }
      }
      if (Math.random() < dt * 1.4) addBubble(s, true);
      break;
    }
    case 'hold': {
      const dx = (FL.x - s.x) / p, dy = (FL.y - s.y) / (p * SQS);
      desired = Math.atan2(dy, dx); turn = 4; tgt = 0; s.spd = 0;
      const d = Math.hypot(dx, dy), want = s.len * .6;
      const k = (d - want) * Math.min(1, dt * 5);
      s.x += Math.cos(desired) * k * p; s.y += Math.sin(desired) * k * p * SQS;
      s.shakeA = FISH.phase === 'bite' ? Math.sin(G.t * 40) * .14 : s.shakeA * .85;
      if (Math.random() < dt * (FISH.phase === 'bite' ? 6 : 1.2)) addBubble(s, true);
      break;
    }
    case 'flee': desired = s.fleeH; tgt = 380; turn = 6; acc = 7; break;
    case 'leave': s.st += dt; desired = s.leaveH; tgt = 70; turn = 2; if (s.st > 2) { s.mode = 'wander'; s.shy = 4; s.rt = 0; } break;
  }
  if (s.mode === 'wander' || s.mode === 'leave') {
    const m = 10;
    if (s.x < L.swim.x0 + m || s.x > L.swim.x1 - m || s.y < L.swim.y0 + m * .5 || s.y > L.swim.y1 - m * .5) {
      desired = Math.atan2(((L.swim.y0 + L.swim.y1) / 2 - s.y) / SQS, (L.swim.x0 + L.swim.x1) / 2 - s.x); turn = 2.5;
      if (s.pause > 0) s.pause = 0;
      if (tgt === 0) tgt = s.cruise;
    }
  }
  s.heading += clamp(angDiff(s.heading, desired), -turn * dt, turn * dt);
  s.spd += (tgt - s.spd) * Math.min(1, dt * acc);
  s.x += Math.cos(s.heading) * s.spd * p * dt;
  s.y += Math.sin(s.heading) * s.spd * p * SQS * dt;
  if (s.mode === 'flee') {
    if (s.x < L.swim.x0 - 80 || s.x > W + 80 || s.y < L.horizon || s.y > L.shore) s.dead = true;
    s.y = clamp(s.y, L.horizon + 4, L.shore - 6);
  } else {
    s.y = clamp(s.y, L.swim.y0 - 6, L.swim.y1 + 6);
  }
  if (s.sp === 7 && s.fade > .5 && Math.random() < dt * 3) addSpark(s.x + rand(-30, 30) * p, s.y + rand(-8, 8), rand(4, 8), '#FFE27A', .7);
  if (s.sp === 6 && s.fade > .5 && Math.random() < dt * 2) addSpark(s.x + rand(-25, 25) * p, s.y + rand(-6, 6), rand(3, 6), RAINBOW[rint(0, 5)], .6);
}
function softBlob(c, x, y, rx, ry, col, a) {
  c.save(); c.translate(x, y); c.scale(Math.max(.1, rx), Math.max(.1, ry));
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(.55, rgba(col, a * .9)); g.addColorStop(.8, rgba(col, a * .45)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
}
const SH_DAY = [14, 46, 74], SH_NIGHT = [140, 230, 255];
function drawShadow(c, s) {
  const p = persp(s.y), len = s.len * 1.4;
  const sp = SPECIES[s.sp];
  const n = P.night;
  const depthA = lerp(.48, .62, (p - .42) / .58);
  const a = s.alpha * s.fade * (n > .5 ? .55 : depthA);
  const col = mixc(SH_DAY, SH_NIGHT, n);
  const lx = Math.cos(s.heading) * s.lunge * 8 * p, ly = Math.sin(s.heading) * s.lunge * 8 * p * SQS;
  c.save();
  if (n > .5) c.globalCompositeOperation = 'lighter';
  c.translate(s.x + lx, s.y + ly); c.scale(p, p * SQS); c.rotate(s.heading + s.shakeA);
  const bw = len * sp.top * .55 + len * .06;
  softBlob(c, len * .05, 0, len * .4, bw, col, a);
  softBlob(c, len * .16, 0, len * .24, bw * .8, col, a * .55);
  c.save(); c.translate(-len * .27, 0); c.rotate(Math.sin(s.wig) * .45);
  softBlob(c, -len * .13, 0, len * .17, len * .14, col, a * .9);
  c.restore();
  // ひれ
  const fl = Math.sin(s.wig * 1.3) * .3;
  c.save(); c.translate(len * .1, bw * .85); c.rotate(.5 + fl); softBlob(c, -len * .04, 0, len * .1, len * .05, col, a * .6); c.restore();
  c.save(); c.translate(len * .1, -bw * .85); c.rotate(-.5 - fl); softBlob(c, -len * .04, 0, len * .1, len * .05, col, a * .6); c.restore();
  if (s.sp === 6) { // にじいろの影はうっすら色がゆらめく
    const hue = RAINBOW[Math.floor((G.t * 2 + s.wig) % 6)];
    softBlob(c, len * .06, 0, len * .3, bw * .7, hexc(hue), a * .5);
  }
  if (s.sp === 7) softBlob(c, len * .06, 0, len * .32, bw * .7, [255, 220, 120], a * .4);
  c.restore();
}

// ================= particles =================
function addRipple(x, y, r0, r1, a, w, delay, life) {
  if (ripples.length > 80) return;
  ripples.push({ x, y, r0, r1, a, w: w || 2, t: -(delay || 0), life: life || 1.1 });
}
function addSpark(x, y, size, col, life, vx, vy) {
  parts.push({ type: 'spark', x, y, vx: vx || 0, vy: vy || -20, size, col, life: life || .8, t: 0, rot: rand(0, TAU), vr: rand(-3, 3) });
}
function addBubble(s, sound) {
  const p = persp(s.y);
  const nx = s.x + Math.cos(s.heading) * s.len * .6 * p + rand(-6, 6) * p;
  const ny = s.y + Math.sin(s.heading) * s.len * .6 * p * SQS + rand(-3, 3) * p;
  parts.push({ type: 'bubble', x: nx, y: ny, r: rand(2, 4.5) * p, t: 0, life: rand(.5, .9), p });
  if (sound) SFX.bubble();
}
function splashBig(x, y, len) {
  const p = persp(y), k = clamp(len / 100, .55, 2.3), sk = Math.sqrt(k);
  const n = Math.round(30 + 26 * k);
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI * .96, -Math.PI * .04); const sp = rand(160, 560) * sk * p;
    parts.push({ type: 'drop', x: x + rand(-10, 10) * p * k, y, vx: Math.cos(a) * sp * .85, vy: Math.sin(a) * sp * 1.3, r: rand(2.2, 6) * p * sk, life: 1.4, t: 0, ground: y + rand(-14, 16) * p, water: true });
  }
  parts.push({ type: 'column', x, y, t: 0, life: .55, w: 40 * k * p, h: 150 * k * p });
  for (let i = 0; i < 3; i++) addRipple(x, y, 10 * p, (90 + 50 * i) * k, .9, 3.5 - i * .6, i * .16, 1.4);
}
function splashSmall(x, y, k) {
  const p = persp(y); k = k || 1;
  for (let i = 0; i < 12 * k; i++) {
    const a = rand(-Math.PI * .9, -Math.PI * .1), sp = rand(80, 220) * p * k;
    parts.push({ type: 'drop', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 1.2, r: rand(1.6, 3.4) * p, life: 1, t: 0, ground: y + rand(-6, 8) * p, water: true });
  }
  addRipple(x, y, 4, 40 * k, .85, 2.6);
  addRipple(x, y, 4, 70 * k, .6, 2, .15);
}
function sparkleBurst(x, y, n, rad, cols) {
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + rand(-.2, .2), sp = rand(.6, 1) * rad;
    addSpark(x, y, rand(6, 13), cols[i % cols.length], rand(.6, 1.1), Math.cos(a) * sp, Math.sin(a) * sp);
  }
}
function updParticles(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.t += dt;
    switch (q.type) {
      case 'drop':
        q.vy += 1500 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.vy > 0 && q.y > q.ground) {
          if (q.water && q.y < L.shore && Math.random() < .25) addRipple(q.x, q.ground, 2, 12 + q.r * 2, .5, 1.4, 0, .6);
          q.t = q.life;
        }
        break;
      case 'spark': q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= Math.exp(-dt * 2.5); q.vy = q.vy * Math.exp(-dt * 2.5) + 18 * dt; q.rot += q.vr * dt; break;
      case 'heart': q.y += q.vy * dt; q.x += Math.sin(q.t * 5 + q.ph) * 20 * dt; break;
      case 'puff': q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .95; break;
      case 'fw': q.vy += 60 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= Math.exp(-dt * 1.6); q.vy *= Math.exp(-dt * 1.2); break;
      case 'bubble': if (q.t >= q.life) addRipple(q.x, q.y, 1, 9 * q.p + 4, .55, 1.2, 0, .5); break;
      default: break;
    }
    if (q.t >= q.life) parts.splice(i, 1);
  }
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.t += dt; if (r.t >= r.life) ripples.splice(i, 1); }
}

// ================= casting / fishing logic =================
function clampCast(x, y) {
  let tx = clamp(x, L.cast.x0, L.cast.x1), ty = clamp(y, L.cast.y0, L.cast.y1);
  for (const pd of pads) {
    const dx = tx - pd.x, dy = (ty - pd.y) / SQ, d = Math.hypot(dx, dy), need = pd.r + (pd.frog ? 95 : 30);
    if (d < need) { const a = Math.atan2(dy, dx || .01); tx = pd.x + Math.cos(a) * need; ty = pd.y + Math.sin(a) * need * SQ; }
  }
  return { x: clamp(tx, L.cast.x0, L.cast.x1), y: clamp(ty, L.cast.y0, L.cast.y1) };
}
function startCast(x, y) {
  if (G.mode !== 'idle') return;
  const tg = clampCast(x, y);
  G.mode = 'casting'; G.casts++; G.idleTime = 0; HINT.on = false;
  FL.state = 'air'; FL.t = -.17; FL.launched = false; FL.tx = tg.x; FL.ty = tg.y; FL.ts = floatScale(tg.y);
  const dist = Math.hypot(tg.x - rod.tipX, tg.y - rod.tipY);
  FL.dur = .5 + dist * .00045; FL.arc = 120 + dist * .18;
  rod.seq = [{ at: 0, target: -1.8 }, { at: .17, target: -.5 }, { at: .55, target: -.85 }]; rod.seqT = 0;
  SFX.cast();
  dragonflyLeave();
}
function landFloat() {
  FL.state = 'water'; FL.x = FL.tx; FL.y = FL.ty; FL.s = FL.ts; FL.sink = 16; FL.sinkV = 0; FL.settle = 0; FL.bobRT = 1;
  splashSmall(FL.x, FL.y, .8);
  SFX.plop(1);
  G.mode = 'waiting';
  FISH.phase = 'idle'; FISH.sh = null;
  let base = G.catches === 0 ? rand(.6, 1.0) : rand(1.4, 4.0);
  let near = 1e9;
  for (const s of shadows) if (s.mode === 'wander' && !s.temp) near = Math.min(near, Math.hypot(s.x - FL.x, (s.y - FL.y) / SQS));
  if (near < 200) base *= .5;
  if (G.earlyStreak >= 2) base *= .6;
  DF.want = Math.random() < .5 && G.catches > 0;
  if (DF.want) base = Math.max(base, rand(3.6, 5)); // トンボがとまる「待つ間」
  FISH.timer = base;
}
function beginApproach() {
  let best = null, bd = 1e9;
  for (const s of shadows) {
    if (s.mode !== 'wander' || s.shy > 0 || s.fade < .8 || s.fadeOut || s.temp) continue;
    const d = Math.hypot(s.x - FL.x, (s.y - FL.y) / SQS);
    if (d < bd) { bd = d; best = s; }
  }
  if (!best || bd > 560) best = spawnShadowNear(FL.x, FL.y);
  if (G.catches === 0 && best.sp !== 1) { best.sp = 1; best.size = .9; best.len = 90; } // はじめての1匹は見栄えのよい子に
  best.mode = 'approach'; best.stage = 'notice'; best.st = 0; best.arrived = false; best.pause = 0;
  FISH.phase = 'approach'; FISH.sh = best; FISH.apT = 0;
  dragonflyLeave();
}
function nibCount() {
  if (G.catches === 0 || G.earlyStreak >= 2) return 1;
  return rint(1, 3);
}
function doNibble() {
  FL.dipT = .34;
  addRipple(FL.x, FL.y, 4, 30, .75, 2.2, 0, .8);
  if (FISH.sh) { FISH.sh.lunge = 1; addBubble(FISH.sh, false); }
  SFX.nibble();
  rod.bend = 8;
}
function startBite() {
  const F = FISH;
  F.phase = 'bite';
  F.window = 1.5 + (G.catches < 2 ? .4 : 0) + Math.min(2, G.missStreak) * .45;
  F.biteT = F.window; F.rippleT = 0;
  FL.sinkV = 260;
  SFX.bite();
  sparkleBurst(FL.x, FL.y - 24 * FL.s, 8, 160, ['#FFFFFF', '#FFF27A', '#B8F0FF']);
  addRipple(FL.x, FL.y, 8, 90, 1, 3.2, 0, .9);
  G.bites++;
  bear.surpriseT = F.window;
}
function missed() {
  const F = FISH;
  if (F.sh) { F.sh.mode = 'leave'; F.sh.st = 0; F.sh.leaveH = F.sh.heading + Math.PI + rand(-.6, .6); F.sh.arrived = false; }
  F.phase = 'idle'; F.sh = null; F.timer = rand(2.2, 3.8);
  G.missStreak++;
  SFX.miss();
  bear.oopsT = .9;
}
function pull() {
  if (G.mode !== 'waiting') return;
  const F = FISH;
  if (F.phase === 'bite' || F.phase === 'late' || (F.phase === 'nibble' && F.nibLeft === 0 && F.nibT < .14)) { doCatch(); return; }
  if ((F.phase === 'approach' || F.phase === 'nibble') && F.sh) {
    const s = F.sh; s.mode = 'flee'; s.fadeOut = true; s.fleeH = s.heading + Math.PI + rand(-.5, .5);
    for (let i = 0; i < 5; i++) addBubble(s, false);
    SFX.startle();
    G.earlyStreak++;
    bear.oopsT = .9;
  }
  F.phase = 'idle'; F.sh = null;
  reelIn();
}
function reelIn() {
  G.mode = 'reeling';
  splashSmall(FL.x, FL.y, .5);
  FL.state = 'reel'; FL.t = 0; FL.dur = .48; FL.sx = FL.x; FL.sy = FL.y - FL.sink * FL.s; FL.ts = FL.s; FL.sink = 0; FL.sinkV = 0;
  rod.seq = [{ at: 0, target: -1.35 }, { at: .32, target: -.9 }]; rod.seqT = 0;
  SFX.reel();
  dragonflyLeave();
}
function doCatch() {
  const F = FISH, s = F.sh;
  const sp = s ? s.sp : 0, len = s ? s.len : 70;
  if (s) { s.dead = true; }
  shadows = shadows.filter(q => q !== s);
  F.phase = 'idle'; F.sh = null;
  G.mode = 'catching';
  G.freeze = .085; G.shake = .32; G.flashT = .34; G.flashX = FL.x; G.flashY = FL.y;
  splashBig(FL.x, FL.y, len);
  const p0 = persp(FL.y);
  flyer = { sp, len, x: FL.x, y: FL.y, sx: FL.x, sy: FL.y, t: 0, phase: 'burst', rot: 0, dl: len * p0, d0: len * p0,
    presLen: clamp(110 + len * 1.15, 150, 360), isNew: G.zukan[sp] === 0, wig: 0, slot: null, eye: 'open', face: -1 };
  FL.state = 'hidden'; FL.sink = 0; FL.sinkV = 0;
  rod.seq = [{ at: 0, target: -1.6 }]; rod.seqT = 0; rod.bend = 0; rod.bendTarget = 0;
  bear.cheerT = 2.2; bear.surpriseT = 0;
  const k = len / 100;
  SFX.splash(k);
  G.earlyStreak = 0; G.missStreak = 0;
  dragonflyLeave();
}
function rankOf(len) { return len < 80 ? 0 : len < 115 ? 1 : len < 175 ? 2 : 3; }

// ================= shore =================
function rowCursor(ri) {
  const row = L.rows[ri]; let x = row.x0;
  for (const f of shore) if (f.row === ri) x += f.sl + 5 * row.sc;
  return x;
}
function placeShore(sp, len, jitterSeed) {
  for (let ri = 0; ri < 2; ri++) {
    const row = L.rows[ri], sl = shoreLen(len) * row.sc, cur = rowCursor(ri);
    if (cur + sl <= L.rowX1 || ri === 1) {
      const R = mulberry32(jitterSeed || Math.floor(Math.random() * 1e6));
      const f = { sp, len, row: ri, sl, x: Math.min(cur + sl / 2, L.rowX1 - sl / 2), y: row.y + (R() - .5) * 6, rot: (R() - .5) * .08,
        hidden: false, landT: 9, jumpT: 0, spin: 0, flapT: 0, flapNext: rand(2, 7), blink: 0, blinkT: rand(1, 5), seed: jitterSeed || 1 };
      shore.push(f); return f;
    }
  }
  return null;
}
function shoreLen(len) { return len < 140 ? len : 140 + (len - 140) * .45; }
function relayoutShore() {
  if (!L.rows) return;
  const old = shore; shore = [];
  for (const f of old) {
    const n = placeShore(f.sp, f.len, f.seed);
    if (n) { n.hidden = f.hidden; n.landT = f.landT; n.jumpT = f.jumpT; n.spin = f.spin; n.flapT = f.flapT; n.flapNext = f.flapNext; n.blinkT = f.blinkT; if (flyer && flyer.slot === f) flyer.slot = n; }
  }
}
function shoreFull() {
  return rowCursor(0) + 175 > L.rowX1 && rowCursor(1) + 95 > L.rowX1;
}
function updShore(dt) {
  for (const f of shore) {
    f.landT += dt;
    if (f.jumpT > 0) f.jumpT = Math.max(0, f.jumpT - dt);
    f.flapNext -= dt;
    if (f.flapNext <= 0) { f.flapT = .55; f.flapNext = rand(3, 9); }
    if (f.flapT > 0) f.flapT -= dt;
    f.blinkT -= dt; if (f.blinkT <= 0) { f.blink = .14; f.blinkT = rand(2, 6); }
    if (f.blink > 0) f.blink -= dt;
    if (f.sp === 7 && !f.hidden && Math.random() < dt * 1.5) addSpark(f.x + rand(-.4, .4) * f.sl, f.y + rand(-.3, .3) * f.sl * .5, rand(4, 8), '#FFE27A', .7);
    if (f.sp === 6 && !f.hidden && Math.random() < dt * 1.2) addSpark(f.x + rand(-.4, .4) * f.sl, f.y + rand(-.3, .3) * f.sl * .5, rand(3, 6), RAINBOW[rint(0, 5)], .6);
  }
}
function crownFish() {
  let best = null;
  if (shore.filter(f => !f.hidden).length < 2) return null;
  for (const f of shore) if (!f.hidden && (!best || f.len > best.len + .01)) best = f;
  return best;
}
function shoreFishAt(x, y) {
  for (let ri = 0; ri < 2; ri++) {
    for (const f of shore) {
      if (f.row !== ri || f.hidden) continue;
      const h = f.sl * SPECIES[f.sp].r;
      if (Math.abs(x - f.x) < f.sl * .55 + 10 && Math.abs(y - f.y) < h * .65 + 14) return f;
    }
  }
  return null;
}
function tapShoreFish(f) {
  f.jumpT = .6; f.spin = Math.random() < .5 ? -1 : 1;
  SFX.squeak(clamp(f.len / 90, .6, 1.8));
  for (let i = 0; i < 3; i++) parts.push({ type: 'heart', x: f.x + rand(-20, 20), y: f.y - 20, vy: rand(-90, -60), size: rand(9, 15), t: 0, life: 1.1 + i * .15, ph: rand(0, TAU) });
}

// ================= flyer (catch presentation) =================
function updFlyer(dt) {
  const F = flyer; if (!F) return;
  F.t += dt;
  if (F.phase === 'burst') {
    const dur = .62, u = clamp(F.t / dur, 0, 1), e = easeOut3(u);
    const px = L.pres.x, py = L.pres.y;
    const cx = lerp(F.sx, px, .25), cy = Math.min(F.sy, py) - 230;
    F.x = qb(F.sx, cx, px, e); F.y = qb(F.sy, cy, py, e);
    F.dl = lerp(F.d0, F.presLen, e);
    F.rot = (1 - e) * TAU * .95 + Math.sin(F.t * 24) * .25 * (1 - u); F.face = -1;
    F.wig = Math.sin(F.t * 30) * .5;
    if (Math.random() < .7) parts.push({ type: 'drop', x: F.x + rand(-.3, .3) * F.dl, y: F.y + rand(-10, 10), vx: rand(-60, 60), vy: rand(-80, 40), r: rand(2, 4.5), life: 1, t: 0, ground: L.shore + 40, water: false });
    if (u >= 1) {
      F.phase = 'present'; F.t = 0; F.dur = F.isNew ? 2.0 : 1.4;
      G.zukan[F.sp]++; G.zGlow[F.sp] = F.isNew ? 3 : 1.2; G.zWig[F.sp] = .6;
      G.catches++; G.total++;
      G.sinceGold = F.sp === 7 ? 0 : G.sinceGold + 1;
      G.sinceRainbow = F.sp === 6 ? 0 : G.sinceRainbow + 1;
      SFX.fanfare(rankOf(F.len));
      sparkleBurst(F.x, F.y, 18, 300, ['#FFFFFF', '#FFF27A', '#FFC1D9', '#B8F0FF']);
      F.eye = 'happy';
      if (F.isNew) SFX.newsp();
      if (!G.complete && G.zukan.every(v => v > 0)) { G.complete = true; G.fireworks = 4.5; }
    }
  } else if (F.phase === 'present') {
    F.x = L.pres.x; F.y = L.pres.y + Math.sin(F.t * 3) * 7;
    F.face = lerp(-1, 1, easeInOut(clamp(F.t / .32, 0, 1))); // くるっと正面を向く
    F.rot = Math.sin(F.t * 4.5) * .08; F.wig = Math.sin(F.t * 9) * .35;
    if (Math.random() < dt * 8) addSpark(F.x + rand(-.6, .6) * F.dl, F.y + rand(-.4, .4) * F.dl * .6, rand(5, 10), pick(['#FFFFFF', '#FFF27A']), .7);
    if (F.t >= F.dur) toShore();
  } else if (F.phase === 'toShore') {
    const dur = .62, u = clamp(F.t / dur, 0, 1), e = easeInOut(u);
    const sl = F.slot;
    const cx = lerp(F.ox, sl.x, .5), cy = Math.min(F.oy, sl.y) - 140;
    F.x = qb(F.ox, cx, sl.x, e); F.y = qb(F.oy, cy, sl.y, e);
    F.dl = lerp(F.presLen, sl.sl, e);
    F.rot = lerp(F.orot, sl.rot, e) + Math.sin(u * Math.PI) * .5;
    F.wig = Math.sin(F.t * 18) * .3; F.face = 1;
    if (u >= 1) {
      sl.hidden = false; sl.landT = 0;
      SFX.land(clamp(F.len / 90, .6, 2));
      for (let i = 0; i < 8; i++) parts.push({ type: 'puff', x: sl.x + rand(-.5, .5) * sl.sl, y: sl.y + sl.sl * SPECIES[sl.sp].r * .4, vx: rand(-60, 60), vy: rand(-30, -5), r: rand(5, 10), t: 0, life: .55 });
      flyer = null;
      save();
      if (shoreFull()) startRelease();
    }
  }
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function toShore() {
  const F = flyer; if (!F || F.phase === 'toShore') return;
  F.phase = 'toShore'; F.t = 0; F.ox = F.x; F.oy = F.y; F.orot = F.rot;
  F.slot = placeShore(F.sp, F.len, Math.floor(Math.random() * 1e6));
  F.slot.hidden = true;
  G.mode = 'idle'; G.idleTime = 0;
  FL.state = 'rod'; FL.x = rod.tipX; FL.y = rod.tipY + 36; FL.vx = 0; FL.vy = 0; FL.s = 1;
  rod.seq = [{ at: 0, target: -.9 }]; rod.seqT = 0;
}

// ================= release (shore full → fish go home, time of day changes) =================
function cancelLine() {
  // お祝い中は糸をそっと巻き上げる（モードは変えない）
  if (FISH.sh && FISH.sh.mode !== 'flee') { FISH.sh.mode = 'wander'; FISH.sh.arrived = false; FISH.sh.rt = 0; FISH.sh.shy = 2; }
  FISH.phase = 'idle'; FISH.sh = null;
  if (FL.state === 'air' || FL.state === 'water') {
    FL.sx = FL.x; FL.sy = FL.y - (FL.state === 'water' ? FL.sink * FL.s : 0);
    FL.ts = FL.s; FL.state = 'reel'; FL.t = 0; FL.dur = .48; FL.sink = 0; FL.sinkV = 0;
  }
  G.aim = null;
  dragonflyLeave();
}
function startRelease() {
  cancelLine();
  G.mode = 'release';
  G.rel = { t: 0, order: shore.slice().sort((a, b) => b.x - a.x + (a.row - b.row) * 1000), idx: 0, waved: false, done: false };
  G.rainbowTarget = 1;
  HINT.on = false;
}
function updRelease(dt) {
  const R = G.rel; if (!R) return;
  R.t += dt;
  if (!R.waved) {
    R.waved = true;
    shore.forEach((f, i) => { f.waveAt = i * .06; });
    for (let i = 0; i < 6; i++) setTimeout(() => SFX.chime(i * 2), i * 110);
  }
  for (const f of shore) if (f.waveAt != null && R.t >= f.waveAt) { f.jumpT = .5; f.spin = 0; f.waveAt = null; }
  const startHop = 1.4;
  while (R.idx < R.order.length && R.t >= startHop + R.idx * .13) {
    const f = R.order[R.idx];
    const tg = randSwimPoint(false);
    hoppers.push({ sp: f.sp, len: f.len, sx: f.x, sy: f.y, tx: tg.x, ty: tg.y, t: 0, dur: .85, dl0: f.sl, rot0: f.rot, i: R.idx, x: f.x, y: f.y, dl: f.sl, rot: f.rot });
    shore = shore.filter(q => q !== f);
    SFX.hop(R.idx);
    R.idx++;
  }
  if (!R.done && R.idx >= R.order.length && hoppers.length === 0) {
    R.done = true;
    startPhaseChange();
    G.mode = 'idle'; G.idleTime = 0;
    G.rel = null;
    setTimeout(() => { G.rainbowTarget = 0; }, 2500);
    save();
  }
}
function updHoppers(dt) {
  for (let i = hoppers.length - 1; i >= 0; i--) {
    const h = hoppers[i]; h.t += dt;
    const u = clamp(h.t / h.dur, 0, 1);
    h.x = lerp(h.sx, h.tx, u); h.y = lerp(h.sy, h.ty, u) - Math.sin(u * Math.PI) * 200;
    h.dl = lerp(h.dl0, h.len * persp(h.ty) * .9, u);
    h.rot = lerp(h.rot0, -.9, u) + Math.sin(u * Math.PI) * -.4;
    if (u >= 1) {
      hoppers.splice(i, 1);
      splashSmall(h.tx, h.ty, .9);
      SFX.plop(.8 + (h.i % 5) * .1);
      if (shadows.length < 12) { const s = makeShadow(h.tx, h.ty, h.sp); s.size = h.len / 100; s.len = h.len; s.fade = .9; s.temp = true; s.life = rand(3, 7); s.cruise = rand(50, 80); s.heading = rand(0, TAU); s.rt = 0; shadows.push(s); }
    }
  }
}
function startPhaseChange() { G.phaseAnim = true; G.phaseT = 0; }
function updPhase(dt) {
  if (!G.phaseAnim) return;
  G.phaseT += dt / 4;
  if (G.phaseT >= 1) { G.phaseAnim = false; G.phaseT = 0; G.phase = (G.phase + 1) % 4; bgKey = ''; save(); if (window.LYRIA) LYRIA.phase(G.phase); }
}

// ================= rod / float / bear =================
function updRod(dt) {
  rod.seqT += dt;
  while (rod.seq.length && rod.seq[0].at <= rod.seqT) rod.target = rod.seq.shift().target;
  let tgt = rod.target;
  if (!rod.seq.length && G.mode === 'waiting') tgt = FISH.phase === 'bite' ? -.72 : -.85;
  if (bear.cheerT > 0 && G.mode !== 'idle') tgt = -1.45;
  const k = 170, d = 15;
  rod.vel += ((tgt - rod.angle) * k - rod.vel * d) * dt;
  rod.angle += rod.vel * dt;
  rod.bendTarget = G.mode === 'waiting' && FISH.phase === 'bite' ? 34 + Math.sin(G.t * 30) * 5 : 0;
  rod.bend += (rod.bendTarget - rod.bend) * Math.min(1, dt * 10);
  // geometry
  const len = 290, a = rod.angle + rod.bend * .005;
  rod.tipX = rod.baseX + Math.cos(a) * len;
  rod.tipY = rod.baseY + Math.sin(a) * len + rod.bend * .45;
  rod.cX = rod.baseX + Math.cos(rod.angle) * len * .55;
  rod.cY = rod.baseY + Math.sin(rod.angle) * len * .55;
}
function hangFloat(dt) {
  const hx = rod.tipX, hy = rod.tipY + 36;
  FL.vx += ((hx - FL.x) * 70 - FL.vx * 8) * dt; FL.vy += ((hy - FL.y) * 70 - FL.vy * 8) * dt + 0;
  FL.x += FL.vx * dt; FL.y += FL.vy * dt;
  FL.s = lerp(FL.s, 1, Math.min(1, dt * 6));
}
function updFloat(dt) {
  switch (FL.state) {
    case 'rod': case 'hidden': hangFloat(dt); break;
    case 'air': {
      FL.t += dt;
      if (FL.t < 0) { hangFloat(dt); break; }
      if (!FL.launched) { FL.launched = true; FL.sx = FL.x; FL.sy = FL.y; }
      const u = clamp(FL.t / FL.dur, 0, 1);
      FL.x = lerp(FL.sx, FL.tx, easeOut(u));
      FL.y = lerp(FL.sy, FL.ty, u) - Math.sin(u * Math.PI) * FL.arc;
      FL.s = lerp(1, FL.ts, u);
      if (u >= 1) landFloat();
      break;
    }
    case 'water': {
      FL.settle += dt;
      const target = (FISH.phase === 'bite') ? 36 : 0;
      FL.sinkV += ((target - FL.sink) * 95 - FL.sinkV * 9) * dt;
      FL.sink += FL.sinkV * dt;
      if (FL.dipT > 0) FL.dipT = Math.max(0, FL.dipT - dt);
      FL.bobRT -= dt;
      if (FL.bobRT <= 0 && FISH.phase !== 'bite') { FL.bobRT = rand(1.6, 2.4); addRipple(FL.x, FL.y, 6, 30, .38, 1.6, 0, 1.4); }
      break;
    }
    case 'reel': {
      FL.t += dt;
      const u = clamp(FL.t / FL.dur, 0, 1);
      const hx = rod.tipX, hy = rod.tipY + 36;
      FL.x = lerp(FL.sx, hx, easeInOut(u));
      FL.y = lerp(FL.sy, hy, easeInOut(u)) - Math.sin(u * Math.PI) * 70;
      FL.s = lerp(FL.ts, 1, u);
      if (u >= 1) { FL.state = 'rod'; FL.vx = 0; FL.vy = 0; if (G.mode === 'reeling') { G.mode = 'idle'; G.idleTime = 0; } }
      break;
    }
  }
}
function floatDip() { return FL.dipT > 0 ? Math.sin(Math.PI * (1 - FL.dipT / .34)) * 8 : 0; }
function floatAnchor() { // 糸の先（うきのアンテナ先端）
  if (FL.state === 'water') {
    const bob = Math.sin(G.t * 2.1) * 1.4 + Math.sin(G.t * 1.3) * .7;
    return { x: FL.x, y: FL.y + (FL.sink + floatDip() + bob - 30) * FL.s };
  }
  return { x: FL.x, y: FL.y - 30 * FL.s };
}
function updBear(dt) {
  const B = bear;
  B.blinkT -= dt; if (B.blinkT <= 0) { B.blink = .14; B.blinkT = rand(2, 5); }
  if (B.blink > 0) B.blink -= dt;
  if (B.cheerT > 0) B.cheerT -= dt;
  if (B.surpriseT > 0) B.surpriseT -= dt;
  if (B.oopsT > 0) B.oopsT -= dt;
  if (B.hopT > 0) B.hopT -= dt;
  let lean = 0, armUp = 0, bounce = 0;
  const fp = FISH.phase;
  if (B.cheerT > 0) {
    B.eyes = 'happy'; B.mouth = 'open'; armUp = B.cheerT > .3 ? 1 : B.cheerT / .3;
    bounce = Math.abs(Math.sin(G.t * 11)) * 12 * Math.min(1, B.cheerT);
  } else if (G.mode === 'waiting' && fp === 'bite') {
    B.eyes = 'wide'; B.mouth = 'o'; lean = .1; bounce = Math.abs(Math.sin(G.t * 20)) * 3;
  } else if (B.oopsT > 0) {
    B.eyes = 'closed'; B.mouth = 'o'; lean = -.05;
  } else if (G.mode === 'waiting' && (fp === 'approach' || fp === 'nibble')) {
    B.eyes = 'wide'; B.mouth = 'smile'; lean = .07;
  } else if (G.mode === 'release') {
    B.eyes = 'happy'; B.mouth = 'open'; bounce = Math.abs(Math.sin(G.t * 8)) * 8; armUp = .6;
  } else {
    B.eyes = 'normal'; B.mouth = 'smile'; lean = Math.sin(G.t * .9) * .02;
  }
  if (B.hopT > 0) { bounce += Math.sin((1 - B.hopT / .5) * Math.PI) * 26; B.eyes = 'happy'; B.mouth = 'open'; }
  B.lean += (lean - B.lean) * Math.min(1, dt * 6);
  B.armUp += (armUp - B.armUp) * Math.min(1, dt * 10);
  B.bounce += (bounce - B.bounce) * Math.min(1, dt * 18);
  // 手（竿の根元）の位置
  const px = lerp(52, 46, B.armUp), py = lerp(-58, -100, B.armUp);
  const ox = L.bear.x, oy = L.bear.y - 66 - B.bounce;
  const cs = Math.cos(B.lean), sn = Math.sin(B.lean);
  rod.baseX = ox + cs * px - sn * py; rod.baseY = oy + sn * px + cs * py;
}

// ================= dragonfly / frog / ambient =================
function dragonflyLeave() {
  if (DF.state === 'perch' || DF.state === 'toFloat') { DF.state = 'roam'; DF.tx = rand(200, W * .6); DF.ty = rand(L.horizon - 100, L.horizon + 40); DF.wait = 0; }
}
function updDragonfly(dt) {
  DF.t += dt; DF.flap += dt;
  if (DF.state === 'roam') {
    DF.wait -= dt;
    const dx = DF.tx - DF.x, dy = DF.ty - DF.y, d = Math.hypot(dx, dy);
    if (d < 8) {
      if (DF.wait <= 0) {
        DF.tx = rand(230, W * .72); DF.ty = rand(L.horizon - 80, L.shore - 70); DF.wait = rand(.4, 1.6);
      }
    } else {
      const sp = Math.min(260, d * 3);
      DF.vx = dx / d * sp; DF.vy = dy / d * sp;
      DF.x += DF.vx * dt; DF.y += DF.vy * dt;
      if (Math.abs(DF.vx) > 5) DF.dir = DF.vx > 0 ? 1 : -1;
    }
    if (DF.want && G.mode === 'waiting' && FISH.phase === 'idle' && FL.settle > .6 && FISH.timer > 1.2) { DF.state = 'toFloat'; DF.want = false; }
  } else if (DF.state === 'toFloat') {
    const a = floatAnchor(); const tx = a.x, ty = a.y - 4;
    const dx = tx - DF.x, dy = ty - DF.y, d = Math.hypot(dx, dy);
    if (G.mode !== 'waiting' || FISH.phase !== 'idle') { dragonflyLeave(); return; }
    if (d < 4) { DF.state = 'perch'; DF.perchT = 0; }
    else { const sp = Math.min(340, d * 3 + 30); const k = Math.min(d, sp * dt); DF.x += dx / d * k; DF.y += dy / d * k; DF.dir = dx > 0 ? 1 : -1; }
  } else if (DF.state === 'perch') {
    DF.perchT += dt;
    const a = floatAnchor(); DF.x = a.x; DF.y = a.y - 4;
    if (G.mode !== 'waiting' || FISH.phase !== 'idle' || FL.state !== 'water') dragonflyLeave();
  }
}
function updFrog(dt) {
  const pd = pads[0]; if (!pd) return;
  FROG.x = pd.x - 4; FROG.y = pd.y - 6;
  if (FROG.jumpT > 0) { FROG.jumpT -= dt; if (FROG.jumpT <= 0) { addRipple(pd.x, pd.y, 20, 80, .6, 2); } }
  FROG.blinkT -= dt; if (FROG.blinkT <= 0) { FROG.blink = .15; FROG.blinkT = rand(2, 5); }
  if (FROG.blink > 0) FROG.blink -= dt;
  FROG.croakT -= dt;
  if (FROG.croakT <= 0) { FROG.croakT = rand(14, 26); FROG.puff = .5; if (P.night < .5) SFX.ribbit(); }
  if (FROG.puff > 0) FROG.puff -= dt;
}
function frogHit(x, y) { return pads[0] && Math.hypot(x - FROG.x, (y - FROG.y + 14) * 1.4) < 46; }
function frogJump() { if (FROG.jumpT > 0) return; FROG.jumpT = .62; FROG.puff = .4; SFX.ribbit(); addRipple(pads[0].x, pads[0].y, 20, 70, .6, 2); }

function updAmbient(dt) {
  for (const cl of clouds) { cl.x += cl.v * dt; if (cl.x > W + 160) cl.x = -160; }
  // 遠くで魚がはねる
  G.jumpT -= dt;
  if (G.jumpT <= 0) {
    G.jumpT = rand(9, 16);
    const x = rand(420, W - 120), y = rand(L.horizon + 12, L.horizon + 70);
    parts.push({ type: 'farjump', x, y, t: 0, life: .9, dir: Math.random() < .5 ? -1 : 1, s: persp(y) });
    setTimeout(() => { splashSmall(x + 18 * persp(y), y, .45); }, 650);
  }
  // 鳥・虫の声
  if (AU.ctx) {
    if (P.night < .5) { G.chirpT -= dt; if (G.chirpT <= 0) { G.chirpT = rand(7, 15); SFX.chirp(); } }
    else { G.crT -= dt; if (G.crT <= 0) { G.crT = rand(1.5, 4); SFX.cricket(); } }
    if (AU.ambGain) {
      const tension = G.mode === 'waiting' && (FISH.phase === 'approach' || FISH.phase === 'nibble');
      const tgt = tension ? .028 : .055;
      try { AU.ambGain.gain.setTargetAtTime(tgt, AU.ctx.currentTime, .4); } catch (e) { /* */ }
    }
  }
  // 鳥の群れ
  G.birdT -= dt;
  if (G.birdT <= 0 && !G.flock && P.night < .3) {
    G.birdT = rand(18, 30);
    G.flock = { x: -60, y: rand(165, 215) + OY * .6, v: rand(70, 95), birds: [[0, 0], [-26, 10], [-22, -12]].map(b => ({ dx: b[0], dy: b[1], ph: rand(0, TAU) })) };
  }
  if (G.flock) { G.flock.x += G.flock.v * dt; if (G.flock.x > W + 80) G.flock = null; }
  G.rainbowA += (G.rainbowTarget - G.rainbowA) * Math.min(1, dt * 1.2);
  if (G.fireworks > 0) {
    G.fireworks -= dt;
    if (Math.random() < dt * 2.6) {
      const x = rand(W * .3, W * .85), y = rand(70, 220) + OY * .5;
      const cols = [pick(['#FF9AA8', '#FFF08E', '#97D3FF', '#C6A8FF', '#A9E9A2']), '#FFFFFF'];
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, sp = rand(120, 180); parts.push({ type: 'fw', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: cols[i % 2], t: 0, life: 1.3, r: rand(2.5, 4) }); }
      SFX.firework();
    }
  }
  for (let i = 0; i < 8; i++) { if (G.zGlow[i] > 0) G.zGlow[i] -= dt; if (G.zWig[i] > 0) G.zWig[i] -= dt; }
}

// ================= hint (no text: a hand) =================
function updHint(dt) {
  if (G.mode === 'idle' && !G.aim && !flyer) {
    G.idleTime += dt;
    if (!HINT.on && ((G.casts === 0 && G.idleTime > .9) || G.idleTime > 7)) {
      let best = null, bd = 1e9;
      for (const s of shadows) { if (s.temp || s.fadeOut) continue; const d = Math.abs(s.x - W * .6); if (d < bd) { bd = d; best = s; } }
      const tx = best ? clamp(best.x + 40, L.cast.x0 + 40, L.cast.x1 - 40) : W * .6;
      const ty = best ? clamp(best.y, L.cast.y0 + 30, L.cast.y1 - 20) : (L.cast.y0 + L.cast.y1) / 2;
      const c = clampCast(tx, ty);
      HINT.on = true; HINT.kind = 'cast'; HINT.x = c.x; HINT.y = c.y; HINT.t = 0;
    }
  } else if (G.mode === 'waiting' && FISH.phase === 'bite' && (G.catches < 2 || G.missStreak >= 1 || G.earlyStreak >= 2)) {
    if (!HINT.on || HINT.kind !== 'pull') { HINT.on = true; HINT.kind = 'pull'; HINT.t = 0; }
    HINT.x = FL.x + 70 * FL.s; HINT.y = FL.y - 10;
  } else if (HINT.on) HINT.on = false;
  if (HINT.on) HINT.t += dt;
}

// ================= input =================
const ptrs = new Map();
function toWorld(e) { return { x: e.clientX / S, y: e.clientY / S }; }
function bearHit(x, y) { return x > L.bear.x - 70 && x < L.bear.x + 90 && y > L.bear.y - 230 && y < L.bear.y; }
function inZukan(x, y) { const z = L.zk; return x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h; }

function onDown(id, p) {
  const ptr = ptrs.get(id);
  G.idleTime = 0;
  if (portrait) return;
  if (HINT.on && HINT.kind === 'cast') HINT.on = false;
  // 沈んでいる間は、どこをタップしても引き上げ
  if (G.mode === 'waiting' && (FISH.phase === 'bite' || FISH.phase === 'late')) { pull(); ptr.used = true; return; }
  if (inZukan(p.x, p.y)) {
    const z = L.zk, col = clamp(Math.floor((p.x - z.x - 12) / ((z.w - 24) / 4)), 0, 3), row = clamp(Math.floor((p.y - z.y - 8) / ((z.h - 16) / 2)), 0, 1);
    const i = row * 4 + col; G.zWig[i] = .6; if (G.zukan[i] > 0) SFX.squeak(1.2); else SFX.bubble();
    ptr.used = true; return;
  }
  if (frogHit(p.x, p.y) && !(G.mode === 'waiting' && (FISH.phase === 'bite' || FISH.phase === 'late' || Math.hypot(p.x - FL.x, p.y - FL.y) < 110))) { frogJump(); ptr.used = true; return; }
  const onWater = p.y < L.shore - 6;
  switch (G.mode) {
    case 'waiting':
      if (onWater) { pull(); ptr.used = true; return; }
      if (bearHit(p.x, p.y)) { pull(); ptr.used = true; return; }
      { const f = shoreFishAt(p.x, p.y); if (f) { tapShoreFish(f); ptr.used = true; } }
      return;
    case 'catching':
      if (flyer && flyer.phase === 'present' && flyer.t > .45) { toShore(); ptr.used = true; return; }
      { const f = shoreFishAt(p.x, p.y); if (f) { tapShoreFish(f); ptr.used = true; } }
      return;
    case 'idle': {
      const f = shoreFishAt(p.x, p.y);
      if (f) { tapShoreFish(f); ptr.used = true; return; }
      if (bearHit(p.x, p.y) && !onWater) { bear.hopT = .5; SFX.pom(); parts.push({ type: 'heart', x: L.bear.x + 20, y: L.bear.y - 230, vy: -70, size: 16, t: 0, life: 1.2, ph: 0 }); ptr.used = true; return; }
      if (onWater || bearHit(p.x, p.y)) { ptr.aim = true; G.aim = clampCast(p.x, Math.max(p.y, L.cast.y0)); return; }
      return;
    }
    case 'release':
      sparkleBurst(p.x, p.y, 6, 120, ['#FFFFFF', '#FFF27A', '#FFC1D9']); SFX.chime(rint(0, 9));
      ptr.used = true; return;
    default: return;
  }
}
function onMove(id, p) {
  const ptr = ptrs.get(id); if (!ptr) return;
  ptr.x = p.x; ptr.y = p.y;
  if (ptr.aim && G.aim) { G.aim = clampCast(p.x, p.y); return; }
  // 上へスワイプでも引き上げ
  if (!ptr.used && G.mode === 'waiting' && ptr.sy - p.y > 40) { ptr.used = true; pull(); }
  if (!ptr.used && G.mode === 'idle' && !ptr.aim && ptr.sy - p.y > 50) {
    // 岸から上へドラッグ → ねらいを付けて投げる
    ptr.aim = true; G.aim = clampCast(p.x, p.y);
  }
}
function onUp(id) {
  const ptr = ptrs.get(id); if (!ptr) return;
  if (ptr.aim && G.aim && G.mode === 'idle') startCast(G.aim.x, G.aim.y);
  if (ptr.aim) G.aim = null;
  ptrs.delete(id);
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); unlockAudio();
  try { cv.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  const p = toWorld(e);
  ptrs.set(e.pointerId, { sx: p.x, sy: p.y, x: p.x, y: p.y, used: false, aim: false });
  onDown(e.pointerId, p);
}, { passive: false });
cv.addEventListener('pointermove', e => { e.preventDefault(); onMove(e.pointerId, toWorld(e)); }, { passive: false });
cv.addEventListener('pointerup', e => { e.preventDefault(); unlockAudio(); onUp(e.pointerId); }, { passive: false });
cv.addEventListener('pointercancel', e => { const ptr = ptrs.get(e.pointerId); if (ptr && ptr.aim) G.aim = null; ptrs.delete(e.pointerId); });
['touchstart', 'touchmove', 'touchend'].forEach(ev => document.addEventListener(ev, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }));
document.addEventListener('touchend', unlockAudio, { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('visibilitychange', () => {
  if (!AU.ctx) return;
  if (document.hidden) AU.ctx.suspend().catch(() => {}); else AU.ctx.resume().catch(() => {});
});

// ================= save / load =================
const SAVE_KEY = 'd05-mizuumi-tsuri-v1';
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, shore: shore.filter(f => !f.hidden).map(f => [f.sp, Math.round(f.len), f.seed]), zukan: G.zukan, phase: G.phase, total: G.total, sg: G.sinceGold, sr: G.sinceRainbow, complete: G.complete }));
  } catch (e) { /* */ }
}
function load() {
  try {
    if (/[?&]new\b/.test(location.search)) { localStorage.removeItem(SAVE_KEY); return; }
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d || d.v !== 1) return;
    G.zukan = (d.zukan || G.zukan).slice(0, 8); G.phase = (d.phase | 0) % 4; G.total = d.total | 0; G.catches = G.total;
    G.sinceGold = d.sg | 0; G.sinceRainbow = d.sr | 0; G.complete = !!d.complete;
    for (const s of (d.shore || [])) { const f = placeShore(s[0] | 0, +s[1] || 70, s[2] || 1); if (f) f.landT = 9; }
  } catch (e) { /* */ }
}

// ================= rendering =================
const bgCan = document.createElement('canvas'); const bgX = bgCan.getContext('2d');
let bgKey = '';
function drawHills(c, withTrees) {
  c.fillStyle = rgba(P.hill0);
  c.beginPath(); c.moveTo(-10, L.horizon + 2);
  for (let x = -10; x <= W + 20; x += 16) c.lineTo(x, hill1(x));
  c.lineTo(W + 20, L.horizon + 2); c.closePath(); c.fill();
  c.fillStyle = rgba(P.hill1);
  c.beginPath(); c.moveTo(-10, L.horizon + 2);
  for (let x = -10; x <= W + 20; x += 16) c.lineTo(x, hill2(x));
  c.lineTo(W + 20, L.horizon + 2); c.closePath(); c.fill();
  if (withTrees) {
    const tc = rgba(P.tree), th = rgba(mixc(P.tree, [255, 255, 255], .22));
    for (const t of trees) {
      c.fillStyle = tc; c.beginPath(); c.arc(t.x, t.y - t.r * .6, t.r, 0, TAU); c.fill();
      c.fillStyle = th; c.beginPath(); c.arc(t.x - t.r * .3, t.y - t.r * .9, t.r * .45, 0, TAU); c.fill();
    }
    c.fillStyle = rgba(P.hill1); c.fillRect(-10, L.horizon - 6, W + 30, 8);
  }
}
function renderBG() {
  if (bgCan.width !== cv.width || bgCan.height !== cv.height) { bgCan.width = cv.width; bgCan.height = cv.height; }
  const c = bgX;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, bgCan.width, bgCan.height);
  c.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
  let g = c.createLinearGradient(0, 0, 0, L.horizon);
  g.addColorStop(0, rgba(P.sky0)); g.addColorStop(1, rgba(P.sky1));
  c.fillStyle = g; c.fillRect(-10, -10, W + 20, L.horizon + 12);
  if (P.sunA > .01) {
    const sx = P.sunX * W, sy = P.sunY + OY, r = P.sunR;
    g = c.createRadialGradient(sx, sy, r * .6, sx, sy, r * 3.2);
    g.addColorStop(0, rgba(P.sun, .5 * P.sunA)); g.addColorStop(1, rgba(P.sun, 0));
    c.fillStyle = g; c.fillRect(sx - r * 3.3, sy - r * 3.3, r * 6.6, r * 6.6);
    c.fillStyle = rgba(P.sun, P.sunA); c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.fill();
  }
  drawHills(c, true);
  g = c.createLinearGradient(0, L.horizon, 0, L.shore);
  g.addColorStop(0, rgba(P.water0)); g.addColorStop(1, rgba(P.water1));
  c.fillStyle = g; c.fillRect(-10, L.horizon, W + 20, L.shore - L.horizon + 60);
  c.save();
  c.beginPath(); c.rect(-10, L.horizon, W + 20, L.shore - L.horizon); c.clip();
  c.globalAlpha = P.refl;
  c.translate(0, L.horizon); c.scale(1, -.75); c.translate(0, -L.horizon);
  drawHills(c, true);
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-10, L.horizon, W + 20, 1.5);
}

function drawSkyDynamic(c) {
  // 虹
  if (G.rainbowA > .01) {
    c.save(); c.beginPath(); c.rect(0, 0, W, L.horizon); c.clip();
    const cx = W * .6, cy = L.horizon + 60, R0 = Math.min(W * .42, 470);
    RAINBOW.slice().reverse().forEach((col, i) => {
      c.strokeStyle = rgba(hexc(col), .55 * G.rainbowA); c.lineWidth = 13;
      c.beginPath(); c.arc(cx, cy, R0 - i * 12, Math.PI, TAU); c.stroke();
    });
    c.restore();
  }
  // 雲
  const cc = P.cloud;
  for (const cl of clouds) {
    c.save(); c.translate(cl.x, cl.y); c.scale(cl.s, cl.s);
    c.fillStyle = rgba(cc, P.cloudA);
    c.beginPath();
    c.arc(-50, 12, 26, 0, TAU); c.moveTo(23, -8); c.arc(-15, -8, 38, 0, TAU); c.moveTo(60, 2); c.arc(28, 2, 32, 0, TAU); c.moveTo(80, 16); c.arc(60, 16, 20, 0, TAU);
    c.fill();
    rr(c, -76, 6, 156, 30, 15); c.fill();
    c.restore();
  }
  // 鳥
  if (G.flock) {
    c.strokeStyle = 'rgba(70,90,120,.7)'; c.lineWidth = 2.4; c.lineCap = 'round';
    for (const b of G.flock.birds) {
      const x = G.flock.x + b.dx, y = G.flock.y + b.dy + Math.sin(G.t * 2 + b.ph) * 3;
      const f = Math.sin(G.t * 9 + b.ph) * 6;
      c.beginPath(); c.moveTo(x - 10, y - f); c.quadraticCurveTo(x - 4, y - 4, x, y); c.quadraticCurveTo(x + 4, y - 4, x + 10, y - f); c.stroke();
    }
  }
}
function drawWaterDynamic(c) {
  // 太陽・月の映りこみ
  const refl = (sx, col, a, w) => {
    for (let y = L.horizon + 3; y < L.horizon + 190; y += 6) {
      const k = (y - L.horizon) / 190;
      const ww = w * (1 - k * .5) * (.6 + .4 * Math.sin(G.t * 2 + y * .3));
      c.fillStyle = rgba(col, a * (1 - k));
      c.fillRect(sx - ww / 2 + Math.sin(G.t * 1.3 + y * .1) * 4, y, ww, 2.2);
    }
  };
  if (P.sunRefl > .01 && P.sunA > .01) refl(P.sunX * W, P.sun, P.sunRefl * P.sunA, P.sunR * 1.6);
  if (P.moonA > .01) refl(W * .24, [255, 246, 208], .5 * P.moonA, 50);
  // 遠くで跳ねる魚
  for (const q of parts) if (q.type === 'farjump') {
    const u = q.t / q.life; if (u > .78) continue;
    const s = q.s * .5;
    const x = q.x + q.dir * u * 36 * q.s, y = q.y - Math.sin(u / .78 * Math.PI) * 34 * q.s;
    c.save(); c.translate(x, y); c.rotate(q.dir * (u * 2.4 - 1.2)); c.scale(q.dir * s * .6, s * .6);
    drawFish(c, 0, 60, { sil: rgba(mixc(P.water1, [20, 40, 70], .5), .7) });
    c.restore();
  }
}
function drawShimmer(c) {
  const shine = P.night > .5 ? [200, 220, 255] : [255, 255, 255];
  for (const s of shimmer) {
    const p = persp(s.y);
    const a = (.16 + .3 * (1 - (p - .42) / .58)) * (.5 + .5 * Math.sin(G.t * s.sp + s.ph));
    if (a < .04) continue;
    c.fillStyle = rgba(shine, a);
    const x = s.x + Math.sin(G.t * .4 + s.ph) * 14;
    c.fillRect(x - s.len * p / 2, s.y, s.len * p, 1.6 * p + .6);
  }
}
function drawRipples(c) {
  c.lineCap = 'round';
  for (const r of ripples) {
    if (r.t < 0) continue;
    const u = r.t / r.life, rad = lerp(r.r0, r.r1, easeOut(u)), p = persp(r.y);
    const a = r.a * (1 - u);
    if (a < .02) continue;
    c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = r.w * p * (1 - u * .5) + .4;
    c.beginPath(); c.ellipse(r.x, r.y, Math.max(.1, rad * p), Math.max(.1, rad * p * SQ * .8), 0, 0, TAU); c.stroke();
  }
}
function drawPads(c) {
  for (const pd of pads) {
    const bob = Math.sin(G.t * 1.2 + pd.rot) * 1.2;
    c.save(); c.translate(pd.x, pd.y + bob); c.scale(1, SQ * .9);
    c.fillStyle = 'rgba(20,70,60,.18)'; c.beginPath(); c.arc(3, 6, pd.r, 0, TAU); c.fill();
    c.fillStyle = '#5DBB63'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, pd.r, pd.rot + .35, pd.rot + TAU - .05); c.closePath(); c.fill();
    c.strokeStyle = '#3E9A4A'; c.lineWidth = 2.2; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.6;
    for (let i = 1; i < 6; i++) { const a = pd.rot + .35 + i * (TAU - .4) / 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * pd.r * .85, Math.sin(a) * pd.r * .85); c.stroke(); }
    c.restore();
    if (pd.flower) {
      const fx = pd.x + pd.r * .2, fy = pd.y - 6 + bob;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * .42;
        c.save(); c.translate(fx, fy); c.rotate(a + Math.PI / 2);
        ell(c, 0, -pd.r * .24, pd.r * .1, pd.r * .26, 0, i % 2 ? '#FFC6DC' : '#FF9EC4', null);
        c.restore();
      }
      ell(c, fx, fy - 2, pd.r * .1, pd.r * .07, 0, '#FFE066', null);
    }
  }
}
function drawFrog(c) {
  const pd = pads[0]; if (!pd) return;
  const j = FROG.jumpT > 0 ? Math.sin((1 - FROG.jumpT / .62) * Math.PI) : 0;
  const x = FROG.x, y = FROG.y - j * 58;
  c.save(); c.translate(x, y);
  if (j > 0) c.rotate(Math.sin(G.t * 10) * .1);
  c.lineWidth = 2; c.strokeStyle = '#3B8A3A';
  // legs
  if (j > .2) { ell(c, -16, 10, 12, 5, .5, '#6CC254', '#3B8A3A'); ell(c, 16, 10, 12, 5, -.5, '#6CC254', '#3B8A3A'); }
  else { ell(c, -17, 2, 11, 7, 0, '#6CC254', '#3B8A3A'); ell(c, 17, 2, 11, 7, 0, '#6CC254', '#3B8A3A'); }
  ell(c, 0, -10, 22, 16, 0, '#7FD067', '#3B8A3A');
  ell(c, 0, -5, 14, 9, 0, '#DDF5C4', null);
  if (FROG.puff > 0) ell(c, 0, -1, 9 + Math.sin(FROG.puff * 20) * 2, 7, 0, 'rgba(255,240,200,.9)', '#3B8A3A');
  // eyes
  for (const ex of [-10, 10]) {
    ell(c, ex, -24, 8, 8, 0, '#7FD067', '#3B8A3A');
    if (FROG.blink > 0) { c.beginPath(); c.moveTo(ex - 4, -24); c.lineTo(ex + 4, -24); c.strokeStyle = '#223'; c.stroke(); c.strokeStyle = '#3B8A3A'; }
    else { ell(c, ex, -24, 5, 5, 0, '#FFFFFF', null); ell(c, ex + .5, -23.5, 3, 3.4, 0, '#223', null); ell(c, ex + 1.5, -25, 1.2, 1.2, 0, '#FFF', null); }
  }
  c.strokeStyle = '#2E6B2C'; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(-7, -11); c.quadraticCurveTo(0, -6, 7, -11); c.stroke();
  ell(c, -14, -12, 4, 2.6, 0, 'rgba(255,140,150,.55)', null); ell(c, 14, -12, 4, 2.6, 0, 'rgba(255,140,150,.55)', null);
  c.restore();
}
function drawFloat(c) {
  if (FL.state === 'hidden') return;
  if (FL.state === 'water') {
    const s = FL.s, bob = Math.sin(G.t * 2.1) * 1.4 + Math.sin(G.t * 1.3) * .7;
    const off = FL.sink + floatDip() + bob;
    const jit = FISH.phase === 'bite' ? Math.sin(G.t * 47) * 1.6 : 0;
    c.save(); c.translate(FL.x + jit * s, FL.y); c.scale(s, s);
    c.save(); c.translate(0, off); c.globalAlpha = .32; drawFloatShape(c); c.restore();
    c.save(); c.beginPath(); c.rect(-40, -90, 80, 90); c.clip(); c.translate(0, off); drawFloatShape(c); c.restore();
    if (off < 30) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, 14, 4, 0, 0, TAU); c.stroke(); }
    c.restore();
    if (FISH.phase === 'bite') drawBiteCue(c, FL.x, FL.y, s);
  } else {
    c.save(); c.translate(FL.x, FL.y); c.scale(FL.s, FL.s); drawFloatShape(c); c.restore();
  }
}
function drawBiteCue(c, x, y, s) {
  // 「いまだ！」の合図：光る輪と集中線（文字なし）
  const el = FISH.window - FISH.biteT;
  const pop = Math.min(1, el / .12);
  const pulse = .5 + .5 * Math.sin(G.t * 16);
  c.save();
  const r = (34 + pulse * 8) * s * pop;
  const g = c.createRadialGradient(x, y, r * .3, x, y, r * 1.6);
  g.addColorStop(0, 'rgba(255,250,170,.0)'); g.addColorStop(.5, `rgba(255,245,150,${.45 + .25 * pulse})`); g.addColorStop(1, 'rgba(255,245,150,0)');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 1.6, r * 1.6 * .55, 0, 0, TAU); c.fill();
  c.strokeStyle = `rgba(255,255,255,${.75 + .25 * pulse})`; c.lineWidth = 3.5 * s;
  c.beginPath(); c.ellipse(x, y, r, r * .5, 0, 0, TAU); c.stroke();
  c.strokeStyle = `rgba(255,226,90,${.85})`; c.lineWidth = 5 * s; c.lineCap = 'round';
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * .3 + Math.sin(G.t * 9 + i) * .03;
    if (Math.abs(a + Math.PI / 2) > 1.45) continue;
    const r0 = (50 + pulse * 6) * s * pop, r1 = r0 + (22 + (i % 2) * 12) * s;
    c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y - 16 * s + Math.sin(a) * r0 * .8); c.lineTo(x + Math.cos(a) * r1, y - 16 * s + Math.sin(a) * r1 * .8); c.stroke();
  }
  c.restore();
}
function drawFloatShape(c) {
  c.fillStyle = '#5A4A42'; c.fillRect(-1.4, 2, 2.8, 9);
  c.fillRect(-1.2, -30, 2.4, 13);
  ell(c, 0, -31, 3.4, 3.4, 0, '#FFE05A', null);
  c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(0, -7, 11, 0, Math.PI); c.closePath(); c.fill();
  c.fillStyle = '#FF5468'; c.beginPath(); c.arc(0, -7, 11, Math.PI, TAU); c.closePath(); c.fill();
  c.fillStyle = '#FFD34D'; c.fillRect(-11, -8.4, 22, 2.8);
  c.strokeStyle = 'rgba(90,50,50,.55)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -7, 11, 0, TAU); c.stroke();
  ell(c, -4, -12, 3.4, 2.2, -.6, 'rgba(255,255,255,.8)', null);
}
function drawLine(c) {
  let ex, ey, taut = false, sag = 30;
  if (flyer && flyer.phase === 'burst') {
    const mx0 = flyer.dl * .47 * flyer.face, my0 = flyer.dl * SPECIES[flyer.sp].r * .1, cr = Math.cos(flyer.rot), sr = Math.sin(flyer.rot);
    ex = flyer.x + cr * mx0 - sr * my0; ey = flyer.y + sr * mx0 + cr * my0; taut = true;
  } else if (FL.state === 'hidden') return;
  else {
    const a = floatAnchor(); ex = a.x; ey = a.y;
    if (FL.state === 'water') taut = FISH.phase === 'bite';
    if (FL.state === 'rod') sag = 2;
    if (FL.state === 'air' || FL.state === 'reel') sag = 18;
  }
  const mx = (rod.tipX + ex) / 2, my = (rod.tipY + ey) / 2;
  const d = Math.hypot(ex - rod.tipX, ey - rod.tipY);
  const cy = taut ? my : my + sag + d * .05;
  c.strokeStyle = P.night > .5 ? 'rgba(230,240,255,.75)' : 'rgba(255,255,255,.9)';
  c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(rod.tipX, rod.tipY); c.quadraticCurveTo(mx, cy, ex, ey); c.stroke();
}
function drawRod(c) {
  c.lineCap = 'round';
  c.strokeStyle = '#6B4423'; c.lineWidth = 6.5;
  c.beginPath(); c.moveTo(rod.baseX, rod.baseY); c.quadraticCurveTo(rod.cX, rod.cY, rod.tipX, rod.tipY); c.stroke();
  c.strokeStyle = '#C98B4A'; c.lineWidth = 3.6;
  c.beginPath(); c.moveTo(rod.baseX, rod.baseY); c.quadraticCurveTo(rod.cX, rod.cY, rod.tipX, rod.tipY); c.stroke();
  // 節
  c.strokeStyle = '#8A5A2E'; c.lineWidth = 2;
  for (const u of [.25, .5, .72]) {
    const x = qb(rod.baseX, rod.cX, rod.tipX, u), y = qb(rod.baseY, rod.cY, rod.tipY, u);
    c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.stroke();
  }
  ell(c, rod.tipX, rod.tipY, 2.6, 2.6, 0, '#FF5468', null);
  // リール
  const rx = qb(rod.baseX, rod.cX, rod.tipX, .1), ry = qb(rod.baseY, rod.cY, rod.tipY, .1);
  c.lineWidth = 2; ell(c, rx + 4, ry + 8, 8, 8, 0, '#9AA7B8', '#5E6A7A');
  c.save(); c.translate(rx + 4, ry + 8); c.rotate(G.mode === 'reeling' ? G.t * 30 : 0);
  c.strokeStyle = '#5E6A7A'; c.beginPath(); c.moveTo(0, 0); c.lineTo(7, 0); c.stroke(); c.restore();
}
function drawBear(c) {
  const bx = L.bear.x, by = L.bear.y, B = bear;
  // 切り株
  c.lineWidth = 3;
  c.fillStyle = '#A9713F'; rr(c, bx - 48, by - 66, 96, 80, 12); c.fill();
  c.strokeStyle = '#7D5029'; c.stroke();
  c.strokeStyle = 'rgba(90,55,25,.35)'; c.lineWidth = 2;
  for (const x of [-26, -4, 22]) { c.beginPath(); c.moveTo(bx + x, by - 56); c.lineTo(bx + x + 3, by + 8); c.stroke(); }
  c.lineWidth = 3; ell(c, bx, by - 66, 48, 13, 0, '#DCAA76', '#7D5029');
  c.strokeStyle = '#BA8552'; c.lineWidth = 1.8;
  ell(c, bx, by - 66, 32, 8.5, 0, null, '#BA8552'); ell(c, bx, by - 66, 16, 4, 0, null, '#BA8552');
  const fur = '#B9804B', furD = '#7C4F2A', lite = '#F0D5AA';
  c.save(); c.translate(bx, by - 66 - B.bounce); c.rotate(B.lean);
  c.lineWidth = 3;
  ell(c, 14, 6, 13, 19, .35, fur, furD);
  ell(c, 0, -38, 44, 44, 0, fur, furD);
  ell(c, 12, -30, 25, 28, 0, lite, null);
  ell(c, 34, 8, 14, 20, -.2, fur, furD);
  ell(c, 39, 25, 11, 7, -.2, lite, furD);
  // 頭
  const hx = 12, hy = -108, perk = B.eyes === 'wide' ? -3 : 0;
  ell(c, hx - 30, hy - 30 + perk, 15, 15, 0, fur, furD); ell(c, hx - 30, hy - 30 + perk, 8, 8, 0, '#F2B4AA', null);
  ell(c, hx + 32, hy - 32 + perk, 15, 15, 0, fur, furD); ell(c, hx + 32, hy - 32 + perk, 8, 8, 0, '#F2B4AA', null);
  ell(c, hx, hy, 46, 42, 0, fur, furD);
  ell(c, hx + 24, hy + 12, 21, 15, 0, lite, null);
  ell(c, hx + 37, hy + 6, 7, 5.5, 0, '#3B2A22', null);
  ell(c, hx + 35, hy + 4.5, 2.2, 1.4, 0, 'rgba(255,255,255,.7)', null);
  ell(c, hx - 18, hy + 12, 8, 5, 0, 'rgba(255,130,140,.5)', null);
  ell(c, hx + 44, hy + 17, 5, 3.5, 0, 'rgba(255,130,140,.5)', null);
  // 目
  const eyes = [[hx - 6, hy - 4], [hx + 22, hy - 6]];
  c.strokeStyle = '#2A1F1A'; c.lineWidth = 3; c.lineCap = 'round';
  for (const [ex, ey] of eyes) {
    if (B.eyes === 'happy') { c.beginPath(); c.arc(ex, ey + 3, 6, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    else if (B.eyes === 'closed') { c.beginPath(); c.arc(ex, ey - 3, 6, Math.PI * .2, Math.PI * .8); c.stroke(); }
    else if (B.eyes === 'wide') { ell(c, ex, ey, 7.5, 8, 0, '#FFFFFF', null); ell(c, ex + 1.5, ey, 5, 5.6, 0, '#2A1F1A', null); ell(c, ex + 3, ey - 2.4, 1.9, 1.9, 0, '#FFF', null); }
    else {
      const ry = B.blink > 0 ? .9 : 5.8;
      ell(c, ex, ey, 4.6, ry, 0, '#2A1F1A', null);
      if (B.blink <= 0) ell(c, ex + 1.5, ey - 2, 1.6, 1.6, 0, '#FFF', null);
    }
  }
  // 口
  const mx = hx + 37, my = hy + 12;
  c.strokeStyle = '#3B2A22'; c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(mx, my - 1); c.lineTo(mx, my + 3); c.stroke();
  if (B.mouth === 'o') ell(c, mx - 1, my + 9, 4, 5, 0, '#8A3A3A', null);
  else if (B.mouth === 'open') {
    c.fillStyle = '#8A3A3A'; c.beginPath(); c.moveTo(mx - 9, my + 4); c.quadraticCurveTo(mx - 1, my + 20, mx + 7, my + 4); c.closePath(); c.fill();
    ell(c, mx - 1, my + 11, 4, 2.6, 0, '#FF8FA0', null);
  } else { c.beginPath(); c.moveTo(mx - 8, my + 4); c.quadraticCurveTo(mx - 1, my + 10, mx + 6, my + 4); c.stroke(); }
  // 麦わら帽子
  c.lineWidth = 2.4;
  c.save(); c.translate(hx - 2, hy - 38); c.rotate(-.1);
  ell(c, 0, 0, 52, 12, 0, '#F6D27C', '#C79A47');
  c.fillStyle = '#F6D27C'; c.beginPath(); c.ellipse(0, -2, 29, 25, 0, Math.PI, TAU); c.closePath(); c.fill(); c.strokeStyle = '#C79A47'; c.stroke();
  c.fillStyle = '#F0606A'; c.fillRect(-29, -9, 58, 7);
  c.strokeStyle = 'rgba(200,150,70,.5)'; c.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 9, -24); c.lineTo(i * 11, -9); c.stroke(); }
  c.restore();
  c.restore();
}
function drawBearArms(c) {
  const bx = L.bear.x, by = L.bear.y, B = bear;
  const fur = '#B9804B', furD = '#7C4F2A';
  c.save(); c.translate(bx, by - 66 - B.bounce); c.rotate(B.lean);
  const px = lerp(52, 46, B.armUp), py = lerp(-58, -100, B.armUp);
  c.lineCap = 'round';
  for (const sh of [[32, -64], [18, -56]]) {
    c.strokeStyle = furD; c.lineWidth = 20; c.beginPath(); c.moveTo(sh[0], sh[1]); c.lineTo(px - 4, py + 3); c.stroke();
    c.strokeStyle = fur; c.lineWidth = 15; c.beginPath(); c.moveTo(sh[0], sh[1]); c.lineTo(px - 4, py + 3); c.stroke();
  }
  c.lineWidth = 3; ell(c, px, py, 10, 10, 0, fur, furD);
  c.restore();
}
function drawDragonfly(c) {
  const fly = DF.state !== 'perch';
  c.save(); c.translate(DF.x, DF.y + (fly ? Math.sin(DF.t * 6) * 2 : 0)); c.scale(DF.dir * 1.25, 1.25);
  const fl = fly ? Math.sin(DF.flap * 60) : (Math.sin(DF.t * 2) > .95 ? Math.sin(DF.flap * 40) : .6);
  c.fillStyle = 'rgba(225,245,255,.6)'; c.strokeStyle = 'rgba(110,160,200,.7)'; c.lineWidth = .8;
  for (const [ox, a] of [[-1, -.35], [-4, -.1]]) {
    c.save(); c.translate(ox, -2); c.rotate(a * fl - .1);
    c.beginPath(); c.ellipse(-2, -9, 3.2, 10, -.15, 0, TAU); c.fill(); c.stroke(); c.restore();
  }
  c.strokeStyle = '#2C8E9C'; c.lineWidth = 3.2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-3, 0); c.lineTo(-27, 1.5); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-7 - i * 4, -1); c.lineTo(-7 - i * 4, 2); c.stroke(); }
  ell(c, 0, 0, 5, 3.8, 0, '#38B3C4', null);
  ell(c, 5.5, -.5, 3.6, 3.6, 0, '#2E6FA8', null);
  ell(c, 6.5, -1.6, 1.2, 1.2, 0, '#FFFFFF', null);
  c.fillStyle = 'rgba(225,245,255,.65)'; c.strokeStyle = 'rgba(110,160,200,.7)'; c.lineWidth = .8;
  for (const [ox, a] of [[0, .35], [-3, .1]]) {
    c.save(); c.translate(ox, -2); c.rotate(-a * fl + .15);
    c.beginPath(); c.ellipse(3, -9, 3.2, 10, .15, 0, TAU); c.fill(); c.stroke(); c.restore();
  }
  c.restore();
}
function drawReeds(c) {
  for (const r of reeds) {
    const sw = Math.sin(G.t * 1.1 + r.ph) * 5;
    c.strokeStyle = '#5E9E4E'; c.lineWidth = 3.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(r.x, r.base); c.quadraticCurveTo(r.x + sw * .3, r.base - r.h * .5, r.x + sw, r.base - r.h); c.stroke();
    if (r.cat) {
      ell(c, r.x + sw * .95, r.base - r.h + 14, 5, 14, sw * .01, '#8A5A34', null);
    } else {
      c.fillStyle = '#7DBE65';
      c.beginPath(); c.moveTo(r.x, r.base - 4); c.quadraticCurveTo(r.x + 16 + sw, r.base - r.h * .45, r.x + 20 + sw * 1.4, r.base - r.h * .7); c.quadraticCurveTo(r.x + 8 + sw, r.base - r.h * .4, r.x + 2, r.base - 4); c.fill();
    }
  }
}
function drawBank(c) {
  // 砂浜
  c.beginPath(); c.moveTo(-10, H + 10);
  for (let x = -10; x <= W + 20; x += 18) c.lineTo(x, bankY(x));
  c.lineTo(W + 20, H + 10); c.closePath();
  let g = c.createLinearGradient(0, L.shore, 0, H);
  g.addColorStop(0, '#EAD3A0'); g.addColorStop(.12, '#F6E3B8'); g.addColorStop(1, '#EED39C');
  c.fillStyle = g; c.fill();
  for (const pb of pebbles) { ell(c, pb.x, pb.y, pb.rx, pb.ry, pb.rot, rgba(pb.c), null); }
  // 波打ちぎわ
  const fo = Math.sin(G.t * 1.1) * 2.5;
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3;
  c.beginPath();
  for (let x = 250; x <= W + 20; x += 14) { const y = bankY(x) - 1 + fo + Math.sin(x * .05 + G.t * 2) * 1.4; if (x === 250) c.moveTo(x, y); else c.lineTo(x, y); }
  c.stroke();
  // 草の丘
  c.beginPath(); c.moveTo(-10, H + 10);
  for (let x = -10; x <= 360; x += 10) c.lineTo(x, moundTop(x));
  c.lineTo(380, H + 10); c.closePath();
  g = c.createLinearGradient(0, 620 + OY, 0, H);
  g.addColorStop(0, '#9CD787'); g.addColorStop(1, '#73BA66');
  c.fillStyle = g; c.fill();
  c.strokeStyle = '#6AAE5C'; c.lineWidth = 3;
  c.beginPath(); for (let x = -10; x <= 360; x += 10) { if (x === -10) c.moveTo(x, moundTop(x)); else c.lineTo(x, moundTop(x)); } c.stroke();
  c.strokeStyle = '#6AAE5C'; c.lineWidth = 2;
  for (const t of grassTufts) {
    const sw = Math.sin(G.t * 1.4 + t.ph) * 2;
    c.beginPath(); c.moveTo(t.x - 4, t.y); c.lineTo(t.x - 6 + sw, t.y - t.h * .8); c.moveTo(t.x, t.y); c.lineTo(t.x + sw, t.y - t.h); c.moveTo(t.x + 4, t.y); c.lineTo(t.x + 6 + sw, t.y - t.h * .7); c.stroke();
  }
  for (const f of flowers) {
    const sw = Math.sin(G.t * 1.5 + f.ph) * 1.5;
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + f.ph; ell(c, f.x + sw + Math.cos(a) * f.s * .7, f.y + Math.sin(a) * f.s * .7, f.s * .55, f.s * .55, 0, f.c, null); }
    ell(c, f.x + sw, f.y, f.s * .4, f.s * .4, 0, '#FFC93C', null);
  }
}
function drawTree(c) {
  // 左の大きな木（額縁）
  const sw = Math.sin(G.t * .7) * 2;
  c.fillStyle = '#8B5E3C'; c.strokeStyle = '#6B4426'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(4, 690 + OY); c.quadraticCurveTo(30, 420 + OY, 54, 150 + OY); c.lineTo(86, 150 + OY); c.quadraticCurveTo(62, 420 + OY, 62, 690 + OY); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.moveTo(44, 680 + OY); c.quadraticCurveTo(52, 420 + OY, 76, 160 + OY); c.lineTo(84, 160 + OY); c.quadraticCurveTo(62, 420 + OY, 60, 680 + OY); c.closePath(); c.fill();
  const blobs = [[-40, 40, 80], [40, -10, 92], [130, 30, 70], [190, 80, 50], [60, 90, 70], [-20, 130, 60], [120, 120, 52]];
  for (const [x, y, r] of blobs) ell(c, x + sw, y + OY, r, r * .92, 0, '#5DAF63', null);
  for (const [x, y, r] of blobs) ell(c, x + sw - r * .18, y + OY - r * .2, r * .72, r * .62, 0, '#79C67A', null);
  c.fillStyle = '#FF7B8A';
  for (const [x, y] of [[60, 40], [150, 70], [10, 110], [100, 140], [180, 110]]) { c.beginPath(); c.arc(x + sw, y + OY, 6, 0, TAU); c.fill(); ell(c, x + sw - 2, y + OY - 2, 1.8, 1.8, 0, 'rgba(255,255,255,.7)', null); }
}
function drawShore(c) {
  const crown = crownFish();
  for (let ri = 1; ri >= 0; ri--) {
    for (const f of shore) {
      if (f.row !== ri || f.hidden) continue;
      const sp = SPECIES[f.sp], h = f.sl * sp.r;
      let dy = 0, sx = 1, sy = 1, rot = f.rot;
      if (f.landT < .7) { const u = f.landT / .7; dy = -Math.abs(Math.sin(u * Math.PI * 2.5)) * 22 * (1 - u); sx = 1 + .12 * Math.sin(u * 20) * (1 - u); sy = 2 - sx; }
      if (f.jumpT > 0) { const u = 1 - f.jumpT / .6; dy -= Math.sin(u * Math.PI) * 42; rot += f.spin * u * TAU; }
      ell(c, f.x, f.y + h * .45, f.sl * .44, h * .14 + 2, 0, 'rgba(90,70,40,.18)', null);
      ell(c, f.x, f.y + h * .4, f.sl * .5, h * .2 + 3, 0, 'rgba(120,175,205,.22)', null);
      c.save(); c.translate(f.x, f.y + dy); c.rotate(rot); c.scale(sx, sy);
      const wig = f.flapT > 0 ? Math.sin(f.flapT * 28) * .45 : Math.sin(G.t * 1.5 + f.x) * .06;
      const eye = (f.jumpT > 0 || f.landT < .7) ? 'happy' : f.blink > 0 ? 'blink' : 'open';
      drawFish(c, f.sp, f.sl, { wig, t: G.t, eye });
      c.restore();
      if (f === crown) drawCrown(c, f.x + f.sl * .2, f.y + dy - h * .55 - 10, clamp(f.sl * .16, 12, 22));
    }
  }
}
function drawCrown(c, x, y, s) {
  c.save(); c.translate(x, y + Math.sin(G.t * 3) * 2); c.rotate(-.15);
  c.fillStyle = '#FFD23F'; c.strokeStyle = '#C99400'; c.lineWidth = 1.8; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-s, s * .5); c.lineTo(-s, -s * .3); c.lineTo(-s * .5, s * .1); c.lineTo(0, -s * .6); c.lineTo(s * .5, s * .1); c.lineTo(s, -s * .3); c.lineTo(s, s * .5); c.closePath(); c.fill(); c.stroke();
  ell(c, 0, s * .2, s * .16, s * .16, 0, '#FF5C7A', null);
  ell(c, -s * .4, -s * .2, s * .18, s * .12, -.5, 'rgba(255,255,255,.6)', null);
  c.restore();
}
function drawHoppers(c) {
  for (const h of hoppers) {
    c.save(); c.translate(h.x, h.y); c.rotate(h.rot);
    drawFish(c, h.sp, h.dl, { wig: Math.sin(G.t * 20) * .4, t: G.t, eye: 'happy' });
    c.restore();
  }
}
function drawParticles(c, layer) {
  for (const q of parts) {
    const u = q.t / q.life;
    switch (q.type) {
      case 'drop':
        if (layer !== 0) break;
        c.fillStyle = P.night > .5 ? 'rgba(200,225,255,.85)' : 'rgba(235,250,255,.92)';
        c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.fill();
        break;
      case 'column': {
        if (layer !== 0) break;
        const hh = q.h * Math.sin(Math.min(1, u * 1.3) * Math.PI), ww = q.w * (1 + u * .6);
        const g = c.createLinearGradient(0, q.y - hh, 0, q.y);
        g.addColorStop(0, `rgba(255,255,255,${.85 * (1 - u)})`); g.addColorStop(1, `rgba(190,235,255,${.5 * (1 - u)})`);
        c.fillStyle = g;
        c.beginPath(); c.moveTo(q.x - ww, q.y); c.quadraticCurveTo(q.x - ww * .5, q.y - hh * .6, q.x - ww * .15, q.y - hh); c.quadraticCurveTo(q.x, q.y - hh * 1.08, q.x + ww * .15, q.y - hh); c.quadraticCurveTo(q.x + ww * .5, q.y - hh * .6, q.x + ww, q.y); c.closePath(); c.fill();
        break;
      }
      case 'bubble': {
        if (layer !== 0) break;
        const a = .7 * (1 - u);
        c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1.2; c.fillStyle = `rgba(255,255,255,${a * .25})`;
        c.beginPath(); c.arc(q.x, q.y - u * 4, q.r * (.6 + u * .6), 0, TAU); c.fill(); c.stroke();
        break;
      }
      case 'puff': if (layer !== 0) break; ell(c, q.x, q.y, q.r * (1 + u), q.r * .6 * (1 + u), 0, `rgba(240,225,190,${.7 * (1 - u)})`, null); break;
      case 'spark': {
        if (layer !== 1) break;
        const s = q.size * (u < .2 ? u / .2 : 1 - (u - .2) / .8);
        if (s <= .2) break;
        c.fillStyle = q.col; starPath(c, q.x, q.y, s, s * .32, 4, q.rot); c.fill();
        break;
      }
      case 'heart': {
        if (layer !== 1) break;
        c.globalAlpha = 1 - u * u; c.fillStyle = '#FF7FA6'; heartPath(c, q.x, q.y, q.size); c.fill();
        c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(q.x - q.size * .25, q.y - q.size * .35, q.size * .12, 0, TAU); c.fill();
        c.globalAlpha = 1; break;
      }
      case 'fw': {
        if (layer !== 2) break;
        c.fillStyle = q.col; c.globalAlpha = 1 - u; c.beginPath(); c.arc(q.x, q.y, q.r * (1 - u * .5), 0, TAU); c.fill(); c.globalAlpha = 1; break;
      }
      default: break;
    }
  }
}
function drawFlyer(c) {
  const F = flyer; if (!F) return;
  if (F.phase === 'present' || (F.phase === 'toShore' && F.t < .25)) {
    const a = F.phase === 'present' ? Math.min(1, F.t / .2) : 1 - F.t / .25;
    const R = F.presLen * .9;
    c.save(); c.translate(F.x, F.y); c.rotate(G.t * .5);
    const g = c.createRadialGradient(0, 0, 10, 0, 0, R);
    g.addColorStop(0, `rgba(255,250,210,${.75 * a})`); g.addColorStop(1, 'rgba(255,250,210,0)');
    c.fillStyle = g;
    for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, i * TAU / 12, i * TAU / 12 + TAU / 24); c.closePath(); c.fill(); }
    c.restore();
    const g2 = c.createRadialGradient(F.x, F.y, 0, F.x, F.y, F.presLen * .55);
    g2.addColorStop(0, `rgba(255,255,255,${.55 * a})`); g2.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g2; c.beginPath(); c.arc(F.x, F.y, F.presLen * .55, 0, TAU); c.fill();
  }
  c.save(); c.translate(F.x, F.y); c.rotate(F.rot); c.scale(F.face < 0 ? Math.min(-.08, F.face) : Math.max(.08, F.face), 1);
  drawFish(c, F.sp, F.dl, { wig: F.wig, t: G.t, eye: F.phase === 'burst' ? 'open' : 'happy' });
  c.restore();
  if (F.isNew && F.phase === 'present') {
    const u = clamp(F.t / .35, 0, 1), s = 26 * easeOutBack(u);
    const x = F.x - F.dl * .42, y = F.y - F.dl * SPECIES[F.sp].r * .55 - 20;
    c.save(); c.translate(x, y); c.rotate(Math.sin(G.t * 4) * .15);
    c.fillStyle = '#FFD84A'; c.strokeStyle = '#FFFFFF'; c.lineWidth = 4; c.lineJoin = 'round';
    starPath(c, 0, 0, s, s * .48, 5, -Math.PI / 2); c.stroke(); c.fill();
    c.restore();
  }
}
function drawZukan(c) {
  const z = L.zk;
  c.save();
  rr(c, z.x, z.y, z.w, z.h, 22);
  c.fillStyle = 'rgba(255,255,255,.58)'; c.fill();
  c.lineWidth = G.complete ? 5 : 3; c.strokeStyle = G.complete ? '#FFC93C' : 'rgba(255,255,255,.95)'; c.stroke();
  const cw = (z.w - 24) / 4, chh = (z.h - 16) / 2;
  for (let i = 0; i < 8; i++) {
    const col = i % 4, row = i / 4 | 0;
    const cx = z.x + 12 + cw * (col + .5), cy = z.y + 8 + chh * (row + .5);
    rr(c, cx - cw / 2 + 3, cy - chh / 2 + 3, cw - 6, chh - 6, 12);
    c.fillStyle = 'rgba(120,180,220,.16)'; c.fill();
    const got = G.zukan[i] > 0;
    if (G.zGlow[i] > 0) {
      const a = Math.min(1, G.zGlow[i]) * (.6 + .4 * Math.sin(G.t * 10));
      const g = c.createRadialGradient(cx, cy, 2, cx, cy, cw * .6);
      g.addColorStop(0, `rgba(255,240,140,${a})`); g.addColorStop(1, 'rgba(255,240,140,0)');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, cw * .6, 0, TAU); c.fill();
    }
    const len = SPECIES[i].r > .7 ? 40 : 46;
    const wig = G.zWig[i] > 0 ? Math.sin(G.zWig[i] * 30) * .4 : 0;
    const jump = G.zWig[i] > 0 ? Math.sin((1 - G.zWig[i] / .6) * Math.PI) * 6 : 0;
    c.save(); c.translate(cx, cy - jump);
    if (got) drawFish(c, i, len, { wig, t: G.t, eye: G.zGlow[i] > 0 ? 'happy' : 'open' });
    else drawFish(c, i, len, { sil: 'rgba(60,100,140,.28)', wig });
    c.restore();
    // 釣った数の点（3つまで）
    if (got) {
      const n = Math.min(3, G.zukan[i]);
      for (let k = 0; k < n; k++) ell(c, cx - (n - 1) * 4 + k * 8, cy + chh / 2 - 7, 2.4, 2.4, 0, '#FFB83A', null);
    }
  }
  if (G.complete) {
    c.save(); c.translate(z.x + 6, z.y + 6); c.rotate(G.t);
    c.fillStyle = '#FFD84A'; c.strokeStyle = '#FFF'; c.lineWidth = 3; starPath(c, 0, 0, 16, 7, 5, -Math.PI / 2); c.stroke(); c.fill();
    c.restore();
  }
  c.restore();
}
function drawAim(c) {
  if (!G.aim) return;
  const a = G.aim, p = persp(a.y);
  c.save();
  c.setLineDash([6, 8]); c.lineDashOffset = -G.t * 30;
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2.5;
  const mx = (rod.tipX + a.x) / 2, my = Math.min(rod.tipY, a.y) - 90;
  c.beginPath(); c.moveTo(rod.tipX, rod.tipY); c.quadraticCurveTo(mx, my, a.x, a.y); c.stroke();
  c.setLineDash([]);
  const r = 26 * p * (1 + .08 * Math.sin(G.t * 8));
  c.lineWidth = 3.5; c.strokeStyle = 'rgba(255,255,255,.95)';
  c.beginPath(); c.ellipse(a.x, a.y, r, r * SQ, 0, 0, TAU); c.stroke();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,240,120,.9)';
  c.beginPath(); c.ellipse(a.x, a.y, r * .5, r * .5 * SQ, 0, 0, TAU); c.stroke();
  c.restore();
}
function drawHand(c) {
  if (!HINT.on) return;
  const cyc = HINT.kind === 'pull' ? .7 : 1.2;
  const ph = (HINT.t % cyc) / cyc;
  const press = ph < .35 ? 0 : ph < .5 ? (ph - .35) / .15 : ph < .7 ? 1 : 1 - (ph - .7) / .3;
  const appear = Math.min(1, HINT.t / .3);
  const x = HINT.x, y = HINT.y;
  if (press > .5) {
    const rp = (ph - .5) / .5;
    c.strokeStyle = `rgba(255,255,255,${.9 * (1 - rp)})`; c.lineWidth = 4;
    c.beginPath(); c.ellipse(x, y, 10 + rp * 34, (10 + rp * 34) * .6, 0, 0, TAU); c.stroke();
  }
  c.save(); c.globalAlpha = appear;
  c.translate(x + 6, y + 8 + (1 - press) * 22); c.rotate(-.35);
  c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, -8, 10, 46, 64, 18); c.fill();
  c.fillStyle = '#FFFFFF'; c.strokeStyle = '#6C7B8C'; c.lineWidth = 3;
  rr(c, -9, 0, 18, 56, 9); c.fill(); c.stroke();
  rr(c, -14, 34, 52, 50, 18); c.fill(); c.stroke();
  for (let i = 0; i < 3; i++) { rr(c, 8 + i * 10, 28 + i * 2, 12, 26, 6); c.fill(); c.stroke(); }
  c.fillStyle = '#FFFFFF'; c.fillRect(-6.5, 30, 13, 14);
  ell(c, 0, 8, 4, 3, 0, 'rgba(255,180,190,.6)', null);
  c.restore();
}
function drawPortrait(c) {
  c.fillStyle = 'rgba(20,40,70,.72)'; c.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, a = (Math.sin(G.t * 1.6) * .5 + .5) * Math.PI / 2;
  c.save(); c.translate(cx, cy); c.rotate(-a);
  c.fillStyle = '#FFFFFF'; rr(c, -70, -100, 140, 200, 18); c.fill();
  c.fillStyle = '#9ED8EE'; rr(c, -58, -86, 116, 172, 8); c.fill();
  c.restore();
  c.strokeStyle = '#FFE066'; c.lineWidth = 8; c.lineCap = 'round';
  c.beginPath(); c.arc(cx, cy, 170, -Math.PI * .9, -Math.PI * .55); c.stroke();
  const ax = cx + Math.cos(-Math.PI * .55) * 170, ay = cy + Math.sin(-Math.PI * .55) * 170;
  c.fillStyle = '#FFE066'; c.beginPath(); c.moveTo(ax + 18, ay - 4); c.lineTo(ax - 10, ay - 18); c.lineTo(ax - 6, ay + 16); c.closePath(); c.fill();
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash([]);
  ctx.fillStyle = rgba(P.sky1); ctx.fillRect(0, 0, cv.width, cv.height);
  let shx = 0, shy = 0;
  if (G.shake > 0) { const k = G.shake / .32; shx = (Math.random() - .5) * 10 * k; shy = (Math.random() - .5) * 8 * k; }
  const key = G.phase + ':' + (G.phaseAnim ? Math.round(G.phaseT * 90) : 'x') + ':' + cv.width + 'x' + cv.height;
  if (key !== bgKey) { renderBG(); bgKey = key; }
  ctx.drawImage(bgCan, shx * DPR * S, shy * DPR * S);
  const c = ctx;
  c.setTransform(DPR * S, 0, 0, DPR * S, shx * DPR * S, shy * DPR * S);
  drawSkyDynamic(c);
  drawWaterDynamic(c);
  for (const s of shadows) drawShadow(c, s);
  drawShimmer(c);
  drawRipples(c);
  drawPads(c);
  drawFrog(c);
  if (FL.state === 'water') drawFloat(c);
  drawReeds(c);
  drawBank(c);
  drawShore(c);
  drawTree(c);
  drawBear(c);
  drawRod(c);
  if (!(flyer && flyer.phase === 'burst')) drawLine(c);
  drawBearArms(c);
  if (FL.state !== 'water') drawFloat(c);
  drawDragonfly(c);
  drawHoppers(c);
  drawParticles(c, 0);
  if (flyer && flyer.phase === 'burst') { drawFlyer(c); drawLine(c); }
  // 時間帯の色（夕方・夜）
  const tint = P.tint;
  if (tint[0] < 254 || tint[1] < 254 || tint[2] < 254) {
    c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = rgba(tint); c.fillRect(-20, -20, W + 40, H + 40); c.restore();
  }
  // 夜の光
  if (P.starA > .01) {
    for (const s of stars) { const a = P.starA * (.45 + .55 * Math.sin(G.t * s.sp + s.ph)); c.fillStyle = `rgba(255,255,240,${a})`; starPath(c, s.x, s.y, s.r * 2.2, s.r * .6, 4, 0); c.fill(); }
  }
  if (P.moonA > .01) {
    const mx = W * .24, my = 96 + OY;
    const g = c.createRadialGradient(mx, my, 20, mx, my, 110);
    g.addColorStop(0, `rgba(255,246,200,${.35 * P.moonA})`); g.addColorStop(1, 'rgba(255,246,200,0)');
    c.fillStyle = g; c.beginPath(); c.arc(mx, my, 110, 0, TAU); c.fill();
    ell(c, mx, my, 34, 34, 0, `rgba(255,248,214,${P.moonA})`, null);
    ell(c, mx - 10, my - 6, 7, 6, 0, `rgba(230,220,180,${.6 * P.moonA})`, null);
    ell(c, mx + 12, my + 10, 5, 4, 0, `rgba(230,220,180,${.6 * P.moonA})`, null);
  }
  if (P.night > .3) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const na = (P.night - .3) / .7;
    for (const f of fireflies) {
      const x = f.bx + Math.sin(G.t * f.sp + f.ph) * 30, y = f.by + Math.cos(G.t * f.sp * .7 + f.ph) * 18;
      const a = na * Math.max(0, Math.sin(G.t * 1.6 + f.ph * 3)) * .9;
      if (a < .03) continue;
      const g = c.createRadialGradient(x, y, 0, x, y, 14);
      g.addColorStop(0, `rgba(230,255,140,${a})`); g.addColorStop(1, 'rgba(230,255,140,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 14, 0, TAU); c.fill();
    }
    if (FL.state !== 'hidden') {
      const an = floatAnchor(); const g = c.createRadialGradient(an.x, an.y, 0, an.x, an.y, 22);
      g.addColorStop(0, `rgba(255,240,150,${.8 * na})`); g.addColorStop(1, 'rgba(255,240,150,0)');
      c.fillStyle = g; c.beginPath(); c.arc(an.x, an.y, 22, 0, TAU); c.fill();
    }
    c.restore();
  }
  // 引き上げの一瞬の光
  if (G.flashT > 0) {
    const u = 1 - G.flashT / .34;
    const r = 30 + u * 260;
    const g = c.createRadialGradient(G.flashX, G.flashY, 0, G.flashX, G.flashY, r);
    g.addColorStop(0, `rgba(255,255,255,${.95 * (1 - u)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(G.flashX, G.flashY, r, 0, TAU); c.fill();
    if (u < .25) { c.fillStyle = `rgba(255,255,255,${.25 * (1 - u / .25)})`; c.fillRect(-20, -20, W + 40, H + 40); }
  }
  if (flyer && flyer.phase !== 'burst') drawFlyer(c);
  c.save(); c.globalCompositeOperation = 'lighter'; drawParticles(c, 2); c.restore();
  drawParticles(c, 1);
  drawAim(c);
  c.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
  drawZukan(c);
  drawHand(c);
  if (portrait) drawPortrait(c);
}

// ================= main loop =================
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); // 先に次フレームを予約（万一の例外でも止まらない）
  let dt = (now - last) / 1000; last = now;
  if (!(dt > 0)) dt = 0;
  dt = Math.min(dt, .05) * G.speed;
  try { step(dt); } catch (e) { reportErr(e); }
  try { render(); } catch (e) { reportErr(e); try { ctx.restore(); } catch (e2) { /* */ } }
}
let errCount = 0;
function reportErr(e) { if (errCount++ < 5) console.error(e && e.stack || e); }
function step(dt) {
  G.t += dt;
  updPhase(dt);
  P = curPalette();
  updAmbient(dt);
  updBear(dt);
  updRod(dt);
  if (G.freeze > 0) { G.freeze -= dt; updParticles(dt * .1); return; }
  updShadows(dt);
  updFloat(dt);
  updFishLogicSafe(dt);
  updFlyer(dt);
  updShore(dt);
  updHoppers(dt);
  updRelease(dt);
  updDragonfly(dt);
  updFrog(dt);
  updParticles(dt);
  updHint(dt);
  G.shake = Math.max(0, G.shake - dt);
  G.flashT = Math.max(0, G.flashT - dt);
}
function updFishLogicSafe(dt) {
  if (G.mode !== 'waiting') return;
  const F = FISH;
  if (FL.settle < .5) return;
  switch (F.phase) {
    case 'idle': F.timer -= dt; if (F.timer <= 0) beginApproach(); break;
    case 'approach':
      if (!F.sh) { F.phase = 'idle'; F.timer = 1.5; break; }
      F.apT = (F.apT || 0) + dt;
      if (F.apT > 11) { F.apT = 0; F.sh.mode = 'wander'; F.sh.shy = 3; F.sh = null; F.phase = 'idle'; F.timer = .5; break; }
      if (F.sh.arrived) { F.phase = 'nibble'; F.nibLeft = nibCount(); F.nibT = rand(.35, .6); }
      break;
    case 'nibble':
      F.nibT -= dt;
      if (F.nibT <= 0) {
        if (F.nibLeft > 0) { doNibble(); F.nibLeft--; F.nibT = F.nibLeft > 0 ? rand(.6, 1.2) : rand(.7, 1.3); }
        else startBite();
      }
      break;
    case 'bite':
      F.biteT -= dt; F.rippleT -= dt;
      if (F.rippleT <= 0) { F.rippleT = .3; addRipple(FL.x, FL.y, 8, 50, .85, 2.6, 0, .9); }
      if (Math.random() < dt * 14) parts.push({ type: 'drop', x: FL.x + rand(-8, 8) * FL.s, y: FL.y, vx: rand(-50, 50), vy: rand(-160, -60), r: rand(1.5, 3) * FL.s, life: 1, t: 0, ground: FL.y + 2, water: true });
      if (F.biteT <= 0) { F.phase = 'late'; F.lateT = .22; }
      break;
    case 'late':
      F.lateT -= dt;
      if (F.lateT <= 0) missed();
      break;
  }
}

// ================= init =================
resize();
load();
FL.x = rod.tipX; FL.y = rod.tipY + 36;
// 最初の影たち
spawnShadow(1); spawnShadow(0); spawnShadow(2);
shadows.forEach(s => { s.fade = .9; });
updBear(0); updRod(0); FL.x = rod.tipX; FL.y = rod.tipY + 36;
if (shoreFull()) setTimeout(() => { if (G.mode === 'idle') startRelease(); }, 1500);
requestAnimationFrame(frame);

// テスト・確認用（ゲーム内容には影響しない）
window.__d05 = { G, FISH, FL, L, get shore() { return shore; }, get shadows() { return shadows; }, get flyer() { return flyer; }, get S() { return S; }, rod, DF, step, render };
})();
