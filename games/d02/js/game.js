/*
 * d02 「ゆれる いた」
 * Tap the board to put metronomes on it. The board rests on two empty cans,
 * so it rolls sideways a little with every swing; that shared sway slowly pulls
 * every metronome onto one beat. Touch one metronome and it stops: the jolt runs
 * along the board and the whole group tumbles back into chaos.
 * No score, no goal, no words.
 */
(function () {
  'use strict';

  var Phys = window.D02Phys, Snd = window.D02Audio;
  var Q = new URLSearchParams(location.search);
  var SPEED = Math.max(0.1, Math.min(20, +Q.get('speed') || 1));
  var rng = Math.random;
  if (Q.get('seed')) rng = mulberry(+Q.get('seed'));

  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, DPR = 1, L = {};

  var MAXN = 9;
  var TAU = Math.PI * 2;

  // ------------------------------------------------------------------ helpers
  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function mix(a, b, t) {
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }
  function mixA(a, b, t) { return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))]; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function shuffle(n) {
    var a = []; for (var i = 0; i < n; i++) a.push(i);
    for (var j = n - 1; j > 0; j--) { var k = Math.floor(rng() * (j + 1)); var t = a[j]; a[j] = a[k]; a[k] = t; }
    return a;
  }

  // ------------------------------------------------------------------ palette
  var PAL = [
    ['#ff8fb8', '#d9628f', '#ffd0e2'],
    ['#ffd166', '#d6a537', '#fff0bf'],
    ['#7fdcb4', '#4caf86', '#cff5e4'],
    ['#86c5ff', '#5494d3', '#d3eaff'],
    ['#c3a2ff', '#9270d6', '#e8dcff'],
    ['#ffa27a', '#d57650', '#ffd9c8'],
    ['#6fe0e0', '#3eb0b2', '#c6f5f5'],
    ['#ffb3e6', '#d47fb8', '#ffe0f4'],
    ['#c8e86a', '#99b93e', '#ecf8c4']
  ].map(function (p) { return { c: p[0], d: p[1], l: p[2], rgb: hex(p[0]) }; });

  var COL = {
    chaosTop: hex('#1c1f4c'), chaosMid: hex('#33397a'), chaosHor: hex('#5a62a8'),
    harmTop: hex('#2b1f5a'), harmMid: hex('#71499a'), harmHor: hex('#f5a9bd'),
    tblBackC: hex('#3f3c6a'), tblFrontC: hex('#6f6aa0'), tblFaceC: hex('#2b2950'),
    tblBackH: hex('#8c5f86'), tblFrontH: hex('#e0aebf'), tblFaceH: hex('#6d4566'),
    warm: hex('#ffd9a8'), cool: hex('#b9ccff')
  };

  // glow sprites (pre-rendered, drawn additively)
  var SPR = {};
  function makeGlow(rgb) {
    var s = 128, c = document.createElement('canvas');
    c.width = c.height = s;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, rgba(rgb, 1));
    gr.addColorStop(0.25, rgba(rgb, 0.45));
    gr.addColorStop(0.6, rgba(rgb, 0.12));
    gr.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    return c;
  }
  SPR.white = makeGlow([255, 255, 255]);
  SPR.warm = makeGlow(COL.warm);
  SPR.cool = makeGlow(COL.cool);
  PAL.forEach(function (p) { p.glow = makeGlow(p.rgb); });

  function glow(spr, x, y, r, a) {
    if (a <= 0.003) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
  }

  // ------------------------------------------------------------------ layout
  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    var u = clamp(Math.min(W / 1366, H / 1024), 0.4, 1.6);
    L.u = u;
    L.cx = W / 2;
    L.contactY = H * 0.865;
    L.R = 56 * u;
    L.dx = 62 * u; L.dy = -50 * u;
    L.boardW = Math.min(W * 0.88, 1200 * u);
    L.boardT = 26 * u;
    L.boardBottomY = L.contactY - 2 * L.R;
    L.boardTopY = L.boardBottomY - L.boardT;
    L.metDepth = 0.42;
    L.baseY = L.boardTopY + L.dy * L.metDepth;
    L.baseOffX = L.dx * L.metDepth;
    L.usableHalf = L.boardW / 2 / u - 66;
    L.minGap = 118;
    L.sway = 270 * u;
    L.canRest = [-0.3 * L.boardW, 0.3 * L.boardW];
    L.tableFrontY = L.contactY + 18 * u;
    L.tableBackY = L.contactY + L.dy * 2.8;
    L.rod = 236 * u;
    L.pivot = 42 * u;
    initMotes();
  }

  // ------------------------------------------------------------------ world
  var world = new Phys.World({}, rng);
  var simT = 0, nextId = 1;
  var tCollapse = -99;
  var shake = 0, flash = 0, stringBreak = 0, beat = 0;
  var scheduled = [];
  var parts = [];
  var waves = [];
  var harm = { r: 0, rS: 0, n: 0, psi: 0, H: 0, Hs: 0, locked: false, lockT: 0, lockDur: 0, tUnsync: 0, lastBeat: -9 };
  var idleT = 0, everTouched = false;
  var hint = { a: 0, kind: null, bx: 0, m: null, t: 0 };

  function list() { return world.ms; }
  function boardOff() { return world.x * L.sway + shakeX(); }
  function shakeX() { return shake * Math.sin(simT * 53) * 6 * L.u; }
  function shakeY() { return shake * Math.cos(simT * 41) * 3 * L.u; }

  function baseScreen(m) {
    // front-centre of the metronome's plinth, in screen px
    if (m.state === 'lift' || m.state === 'remove') return { x: m.lx, y: m.ly };
    var bx = m.state === 'fall' ? m.fallX : m.bx;
    var y = L.baseY + shakeY() - (m.state === 'fall' ? m.fall * L.u : 0) - m.hy * L.u;
    return { x: L.cx + boardOff() + bx * L.u + L.baseOffX, y: y };
  }

  function rodAngle(m) { return -m.th; }

  // change a rod's swing speed while keeping the board+rods momentum unchanged
  function setW(m, w) {
    world.v -= world.beta() * (w - m.w) * Math.cos(m.th);
    m.w = w;
  }

  function tipScreen(m, b) {
    b = b || baseScreen(m);
    var a = rodAngle(m) + m.tilt;
    var px = b.x + Math.sin(m.tilt) * L.pivot, py = b.y - Math.cos(m.tilt) * L.pivot;
    var len = L.rod * (m.scale || 1);
    return { x: px + Math.sin(a) * len, y: py - Math.cos(a) * len, px: px, py: py };
  }

  function noteFor(bx) {
    var f = clamp((bx / L.usableHalf + 1) / 2, 0, 1);
    return Math.round(f * (Snd.NOTES.length - 1));
  }

  function panFor(bx) { return clamp(bx / (L.usableHalf || 500), -1, 1) * 0.7; }

  function occupied(c, ignore) {
    var ms = list();
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m === ignore || m.state === 'remove' || m.state === 'lift') continue;
      if (Math.abs(m.bx - c) < L.minGap) return true;
    }
    return false;
  }

  function findSlot(bx, ignore) {
    var half = L.usableHalf;
    bx = clamp(bx, -half, half);
    for (var s = 0; s <= 2 * half; s += 3) {
      if (bx + s <= half && !occupied(bx + s, ignore)) return bx + s;
      if (bx - s >= -half && !occupied(bx - s, ignore)) return bx - s;
    }
    return null;
  }

  function countActive() {
    var n = 0, ms = list();
    for (var i = 0; i < ms.length; i++) if (ms[i].state !== 'remove') n++;
    return n;
  }

  function pickColour() {
    var used = PAL.map(function () { return 0; });
    list().forEach(function (m) { if (m.state !== 'remove') used[m.col]++; });
    var best = 0, bi = 0;
    for (var k = 0; k < PAL.length; k++) {
      var i = (k + Math.floor(rng() * PAL.length)) % PAL.length;
      if (k === 0 || used[i] < best) { best = used[i]; bi = i; }
    }
    return bi;
  }

  function spawn(screenX, screenY) {
    if (countActive() >= MAXN) { refuse(screenX, screenY); return null; }
    var want = (screenX - L.cx - boardOff() - L.baseOffX) / L.u;
    var slot = findSlot(want, null);
    if (slot === null) { refuse(screenX, screenY); return null; }
    var m = world.makeMetronome();
    m.onBoard = false;
    m.id = nextId++;
    m.bx = slot; m.fallX = clamp(want, -L.usableHalf - 40, L.usableHalf + 40);
    m.col = pickColour();
    m.note = noteFor(slot);
    m.state = 'fall';
    m.fall = Math.max(60, (L.baseY - screenY) / L.u - 100);
    m.fallV = 0;
    m.th = 0; m.w = 0;
    m.hy = 0; m.hv = 0; m.tilt = 0; m.tv = 0; m.flash = 0; m.squash = 0; m.scale = 0.2;
    m.trail = []; m.lx = 0; m.ly = 0; m.rm = 0;
    world.add(m);
    Snd.place(panFor(slot));
    var b = baseScreen(m);
    burst(b.x, b.y - 120 * L.u, PAL[m.col], 10, 160);
    return m;
  }

  function refuse(x, y) {
    Snd.noRoom(0);
    parts.push({ type: 'ring', x: x, y: y, r0: 10 * L.u, r1: 70 * L.u, life: 0, max: 0.5, rgb: [255, 200, 210], w: 5 * L.u });
    list().forEach(function (m) { if (m.state === 'board') m.tv += (rng() - 0.5) * 2; });
  }

  function land(m) {
    m.state = 'board';
    m.fall = 0; m.fallV = 0;
    m.onBoard = true;
    m.squash = 1;
    m.note = noteFor(m.bx);
    var amp = 2 * world.p.th0 * (0.85 + 0.2 * rng());
    m.th = (rng() - 0.5) * 0.2;
    m.w = 0;
    setW(m, (rng() < 0.5 ? -1 : 1) * amp * m.om);
    Snd.land(panFor(m.bx));
    var b = baseScreen(m);
    for (var i = 0; i < 8; i++) {
      var s = i < 4 ? -1 : 1;
      parts.push({ type: 'spark', x: b.x + s * 40 * L.u, y: b.y, vx: s * (60 + rng() * 120) * L.u, vy: -(30 + rng() * 80) * L.u,
        life: 0, max: 0.5 + rng() * 0.3, size: 14 * L.u, spr: SPR.warm, g: 300 * L.u });
    }
  }

  // ------------------------------------------------------------------ the mean part: collapse
  function collapse(src) {
    if (window.LYRIA) LYRIA.duck(0.21, 1.5);
    var others = list().filter(function (m) { return m !== src && m.onBoard && !m.held; });
    var sev = 0.35 + 0.65 * harm.H;
    Snd.grab(panFor(src.bx));
    src.squash = 0.7; src.tv += (rng() - 0.5) * 1.2;
    if (others.length === 0) return;
    tCollapse = simT;
    others.sort(function (a, b) { return Math.abs(a.bx - src.bx) - Math.abs(b.bx - src.bx); });
    var M = others.length, perm = shuffle(M);
    others.forEach(function (m, i) {
      var dphi = M > 1 ? TAU * perm[i] / M + (rng() * 2 - 1) * 0.45 : Math.PI * (0.65 + 0.35 * rng());
      var delay = 0.05 + Math.abs(m.bx - src.bx) / L.minGap * 0.075;
      scheduled.push({ at: simT + delay, fn: function () {
        if (!m.onBoard || m.held) return;
        world.jolt(m, dphi, 0.8 + 0.45 * rng());
        m.hv = (260 + 220 * rng()) * (0.6 + 0.4 * sev);
        m.tv += (rng() * 2 - 1) * 4;
        m.flash = 1;
        Snd.jolt(m.note, panFor(m.bx));
        var t = tipScreen(m);
        burst(t.x, t.y, PAL[m.col], 7, 220);
      } });
    });
    Snd.collapse(panFor(src.bx), sev);
    shake = Math.max(shake, 0.6 + 0.6 * sev);
    flash = Math.max(flash, 0.35 + 0.5 * sev);
    stringBreak = 1;
    waves.push({ bx: src.bx, t: 0, sev: sev });
    // a warm harmony bursts apart like blown petals
    if (harm.H > 0.4) {
      var hc = orbCentre();
      for (var j = 0; j < Math.round(40 * harm.H); j++) {
        var an = rng() * TAU, sp = (200 + rng() * 520) * L.u;
        parts.push({ type: 'spark', x: hc.x, y: hc.y - 40 * L.u, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: 0,
          max: 0.9 + rng() * 0.9, size: (14 + rng() * 18) * L.u, spr: rng() < 0.6 ? SPR.warm : PAL[Math.floor(rng() * PAL.length)].glow, g: 220 * L.u });
      }
    }
    // the light string snaps into sparks
    var pts = orbPoints();
    for (var i = 0; i + 1 < pts.length; i++) {
      for (var k = 0; k < 6; k++) {
        var f = rng();
        parts.push({ type: 'spark', x: lerp(pts[i].x, pts[i + 1].x, f), y: lerp(pts[i].y, pts[i + 1].y, f),
          vx: (rng() - 0.5) * 420 * L.u, vy: (rng() - 0.8) * 380 * L.u, life: 0, max: 0.7 + rng() * 0.6,
          size: (10 + rng() * 14) * L.u, spr: rng() < 0.5 ? SPR.cool : PAL[pts[i].m.col].glow, g: 260 * L.u });
      }
    }
  }

  function burst(x, y, pal, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = rng() * TAU, s = (0.3 + rng() * 0.7) * speed * L.u;
      parts.push({ type: 'spark', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40 * L.u, life: 0,
        max: 0.5 + rng() * 0.5, size: (12 + rng() * 14) * L.u, spr: pal ? pal.glow : SPR.white, g: 120 * L.u });
    }
  }

  function bloom() {
    if (window.LYRIA) LYRIA.scene(0.4);
    var notes = [];
    list().forEach(function (m) {
      if (!m.onBoard || m.held) return;
      notes.push(m.note);
      var t = tipScreen(m);
      for (var i = 0; i < 5; i++) {
        var a = -Math.PI / 2 + (rng() - 0.5) * 2.2, s = (120 + rng() * 200) * L.u;
        parts.push({ type: 'flower', x: t.x, y: t.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 2.2 + rng() * 1.2,
          size: (12 + rng() * 10) * L.u, pal: PAL[m.col], rot: rng() * TAU, vr: (rng() - 0.5) * 4, g: -10 * L.u });
      }
    });
    var c = orbCentre();
    parts.push({ type: 'ring', x: c.x, y: c.y, r0: 30 * L.u, r1: Math.max(W, H) * 0.7, life: 0, max: 2.2, rgb: COL.warm, w: 18 * L.u });
    Snd.bloom(notes);
    beat = 1.4;
  }

  // ------------------------------------------------------------------ input
  var pointers = {};

  function metroAt(x, y) {
    var best = null, bd = 1e9, ms = list();
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m.state !== 'board' || m.grabbedBy != null) continue;
      var b = baseScreen(m), t = tipScreen(m, b);
      var inBox = Math.abs(x - b.x) < 72 * L.u && y > b.y - 300 * L.u && y < b.y + 26 * L.u;
      var dTip = Math.hypot(x - t.x, y - t.y);
      var dMid = Math.hypot(x - (t.x + t.px) / 2, y - (t.y + t.py) / 2);
      if (inBox || dTip < 58 * L.u || dMid < 46 * L.u) {
        var d = Math.min(Math.abs(x - b.x), dTip, dMid);
        if (d < bd) { bd = d; best = m; }
      }
    }
    return best;
  }

  function onDown(e) {
    e.preventDefault();
    Snd.unlock();
    everTouched = true; idleT = 0;
    var x = e.clientX, y = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    var m = metroAt(x, y);
    var p = { id: e.pointerId, x: x, y: y, sx: x, sy: y, mode: 'pending', m: null, t: 0, press: 0 };
    if (m) {
      p.mode = 'metro'; p.m = m;
      m.grabbedBy = e.pointerId;
      m.held = true; m.holdTh = m.th;
      var b = baseScreen(m);
      p.offX = b.x - x; p.offY = b.y - y;
      collapse(m);
    }
    pointers[e.pointerId] = p;
  }

  function onMove(e) {
    var p = pointers[e.pointerId];
    if (!p) return;
    e.preventDefault();
    idleT = 0;
    p.x = e.clientX; p.y = e.clientY;
    var dist = Math.hypot(p.x - p.sx, p.y - p.sy);
    if (p.mode === 'metro') {
      var m = p.m;
      if (m.state === 'board' && dist > 20 * L.u) {
        var b = baseScreen(m);
        m.state = 'lift'; m.onBoard = false;
        m.lx = b.x; m.ly = b.y; m.hy = 0;
        Snd.place(panFor(m.bx));
      }
    } else if (p.mode === 'pending' && dist > 26 * L.u) {
      p.mode = 'board';
      p.x0 = world.x;
      world.drag = { target: world.x, k: 320, c: 30 };
    }
    if (p.mode === 'board' && world.drag) {
      world.drag.target = clamp(p.x0 + (p.x - p.sx) / L.sway, -world.p.xMax, world.p.xMax);
    }
  }

  function onUp(e, cancelled) {
    var p = pointers[e.pointerId];
    if (!p) return;
    e.preventDefault();
    delete pointers[e.pointerId];
    if (p.mode === 'metro') {
      var m = p.m;
      m.grabbedBy = null;
      if (m.state === 'lift') drop(m, p);
      else if (m.state === 'board') {
        m.held = false;
        // the finger lets go with a little flick
        var amp = 2 * world.p.th0 * (0.8 + 0.3 * rng());
        if (Math.abs(m.w) < amp * m.om * 0.5) setW(m, (rng() < 0.5 ? -1 : 1) * amp * m.om * 0.9);
        m.flash = 0.6;
      }
    } else if (p.mode === 'board') {
      world.drag = null;
    } else if (p.mode === 'pending' && !cancelled) {
      spawn(p.x, p.y);
    }
  }

  function drop(m, p) {
    var bl = L.cx + boardOff() - L.boardW / 2, br = bl + L.boardW;
    var inside = p.y < L.boardBottomY + 40 * L.u && m.lx > bl - 50 * L.u && m.lx < br + 50 * L.u;
    var want = (m.lx - L.cx - boardOff() - L.baseOffX) / L.u;
    var slot = inside ? findSlot(want, m) : null;
    m.held = false;
    if (slot === null) {
      m.state = 'remove'; m.rm = 0; m.onBoard = false;
      Snd.remove(panFor(want));
      burst(m.lx, m.ly - 120 * L.u, PAL[m.col], 22, 300);
      return;
    }
    m.state = 'fall';
    m.bx = slot; m.fallX = want;
    m.fall = Math.max(30, (L.baseY - m.ly) / L.u);
    m.fallV = 0;
    m.th = 0; m.w = 0; m.guide = null;
    m.trail = [];
  }

  canvas.addEventListener('pointerdown', onDown, { passive: false });
  canvas.addEventListener('pointermove', onMove, { passive: false });
  canvas.addEventListener('pointerup', function (e) { onUp(e, false); }, { passive: false });
  canvas.addEventListener('pointercancel', function (e) { onUp(e, true); }, { passive: false });
  canvas.addEventListener('lostpointercapture', function (e) { if (pointers[e.pointerId]) onUp(e, true); });
  document.addEventListener('touchstart', function () { Snd.unlock(); }, { passive: true });
  document.addEventListener('touchend', function () { Snd.unlock(); }, { passive: true });
  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });

  // ------------------------------------------------------------------ update
  var STEP = 1 / 480, acc = 0;

  function update(dt) {
    simT += dt;
    idleT += dt;

    // scheduled jolts (ripple of the collapse)
    for (var i = scheduled.length - 1; i >= 0; i--) {
      if (scheduled[i].at <= simT) { var f = scheduled[i].fn; scheduled.splice(i, 1); f(); }
    }

    // how strongly the board pulls the group together right now
    var n = harm.n;
    var base = 1 + smooth(3, 10, harm.tUnsync) * 3;
    var since = simT - tCollapse;
    var post = since < 2.0 ? 0 : clamp((since - 2.0) / 2.5, 0, 1);
    var target = base * post;
    world.assistGain += (target - world.assistGain) * Math.min(1, dt / 0.5);

    // physics
    acc += dt;
    var ms = list(), nSwing = 0;
    for (i = 0; i < ms.length; i++) if (ms[i].onBoard && !ms[i].held) nSwing++;
    var tickScale = Math.min(1, 1.25 / Math.sqrt(Math.max(1, nSwing)));
    var guard = 0;
    while (acc >= STEP && guard++ < 400) {
      world.step(STEP);
      acc -= STEP;
      for (i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.tick) {
          onTick(m, m.tick, tickScale);
          m.tick = 0;
        }
        if (m.bump) { m.bump = 0; }
      }
    }
    if (guard >= 400) acc = 0;

    // metronome animation states
    for (i = ms.length - 1; i >= 0; i--) {
      m = ms[i];
      m.scale = m.scale === undefined ? 1 : m.scale + (1 - m.scale) * Math.min(1, dt * 9);
      if (m.state === 'fall') {
        m.fallV += 4200 * dt;
        m.fall -= m.fallV * dt;
        m.fallX += (m.bx - m.fallX) * Math.min(1, dt * 10);
        if (m.fall <= 0) { m.fallX = m.bx; land(m); }
      } else if (m.state === 'lift') {
        var p = pointers[m.grabbedBy];
        if (p) {
          var tx = p.x + p.offX, ty = p.y + p.offY - 30 * L.u;
          var ox = m.lx;
          m.lx += (tx - m.lx) * Math.min(1, dt * 18);
          m.ly += (ty - m.ly) * Math.min(1, dt * 18);
          m.tv += ((m.lx - ox) / Math.max(dt, 1e-3)) * -0.0009 / L.u;
        }
      } else if (m.state === 'remove') {
        m.rm += dt / 0.45;
        m.ly -= 160 * L.u * dt;
        if (m.rm >= 1) { ms.splice(i, 1); continue; }
      }
      // hop (gravity) and wobble (spring)
      if (m.hy > 0 || m.hv !== 0) {
        m.hv -= 2600 * dt;
        m.hy += m.hv * dt;
        if (m.hy <= 0) { m.hy = 0; m.hv = Math.abs(m.hv) > 160 ? -m.hv * 0.25 : 0; }
      }
      m.tv += (-90 * m.tilt - 9 * m.tv) * dt;
      m.tilt += m.tv * dt;
      m.tilt = clamp(m.tilt, -0.5, 0.5);
      m.flash = Math.max(0, m.flash - dt * 3);
      m.squash = Math.max(0, m.squash - dt * 4);
      // light trail of the rod tip
      if (m.state === 'board') {
        var tp = tipScreen(m);
        m.trail.push({ x: tp.x, y: tp.y, t: simT });
        var keep = 0.35 + 0.5 * harm.Hs;
        while (m.trail.length && simT - m.trail[0].t > keep) m.trail.shift();
      } else if (m.trail.length) m.trail.length = 0;
    }

    // harmony
    var o = world.order();
    harm.n = o.n; harm.psi = o.psi;
    if (o.n >= 2) harm.rS += (o.r - harm.rS) * Math.min(1, dt / 0.45);
    else harm.rS += (0 - harm.rS) * Math.min(1, dt / 0.45);
    var Ht = o.n >= 2 ? smooth(0.5, 0.97, harm.rS) * (0.65 + 0.35 * Math.min(1, (o.n - 2) / 4)) : (o.n === 1 ? 0.12 : 0);
    harm.H += (Ht - harm.H) * Math.min(1, dt / 0.35);
    // harmony warms up slowly but drains quickly when it breaks
    harm.Hs += (harm.H - harm.Hs) * Math.min(1, dt / (harm.H > harm.Hs ? 1.3 : 0.45));
    if (o.n >= 2 && harm.rS > 0.95) {
      harm.lockT += dt;
      if (!harm.locked && harm.lockT > 1.0) { harm.locked = true; harm.lockDur = 0; bloom(); }
    } else if (o.n < 2 || harm.rS < 0.8) {
      harm.locked = false; harm.lockT = 0;
    }
    if (harm.locked) harm.lockDur += dt;
    if (o.n >= 2 && !harm.locked) harm.tUnsync += dt; else harm.tUnsync = 0;

    // effects
    shake *= Math.exp(-dt * 3.2);
    flash *= Math.exp(-dt * 4.5);
    stringBreak = Math.max(0, stringBreak - dt / 2.2);
    beat *= Math.exp(-dt * 3);
    for (i = waves.length - 1; i >= 0; i--) { waves[i].t += dt; if (waves[i].t > 1.1) waves.splice(i, 1); }
    for (i = parts.length - 1; i >= 0; i--) {
      var q = parts[i];
      q.life += dt;
      if (q.life >= q.max) { parts.splice(i, 1); continue; }
      if (q.type !== 'ring') {
        q.vy += (q.g || 0) * dt;
        q.vx *= Math.exp(-dt * 1.4); q.vy *= Math.exp(-dt * 1.4);
        q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.rot !== undefined) q.rot += q.vr * dt;
      }
    }
    if (parts.length > 500) parts.splice(0, parts.length - 500);

    updateMotes(dt);
    updateHint(dt);

    Snd.setRoll(Math.min(0.25, Math.abs(world.v) * 0.16));
    Snd.setPad(harm.Hs);
  }

  function onTick(m, dir, scale) {
    m.flash = Math.max(m.flash, dir === 1 ? 1 : 0.55);
    Snd.tick(m.note, dir, panFor(m.bx), scale);
    if (harm.locked && dir === 1 && simT - harm.lastBeat > 0.6) {
      harm.lastBeat = simT;
      beat = 1;
      var c = orbCentre();
      parts.push({ type: 'ring', x: c.x, y: c.y + 60 * L.u, r0: 40 * L.u, r1: 520 * L.u, life: 0, max: 1.7, rgb: COL.warm, w: 10 * L.u, a: 0.35 * harm.H });
    }
  }

  // ------------------------------------------------------------------ hints (no words: a pulsing fingertip)
  function updateHint(dt) {
    var n = countActive();
    var want = null, bx = 0, m = null;
    if (n === 0 && idleT > 0.6) { want = 'place'; bx = 0; }
    else if (n > 0 && n < 3 && idleT > 7) {
      // the widest free gap
      var best = -1;
      for (var c = -L.usableHalf; c <= L.usableHalf; c += 20) {
        var d = 1e9;
        list().forEach(function (q) { if (q.state !== 'remove') d = Math.min(d, Math.abs(q.bx - c)); });
        if (d > best) { best = d; bx = c; }
      }
      if (best > L.minGap) want = 'place';
    } else if (harm.locked && harm.lockDur > 5 && idleT > 9) {
      want = 'touch';
      m = hint.kind === 'touch' && hint.m && hint.m.state === 'board' ? hint.m : null;
      if (!m) {
        var cand = list().filter(function (q) { return q.state === 'board'; });
        m = cand[Math.floor(rng() * cand.length)] || null;
      }
      if (!m) want = null;
    }
    if (want) {
      if (hint.kind !== want || (want === 'place' && Math.abs(hint.bx - bx) > 1 && hint.a < 0.05)) { hint.kind = want; hint.bx = bx; hint.t = 0; }
      if (want === 'touch') hint.m = m;
      hint.a = Math.min(1, hint.a + dt * 1.5);
      hint.t += dt;
    } else {
      hint.a = Math.max(0, hint.a - dt * 4);
      hint.t += dt;
      if (hint.a === 0) hint.kind = null;
    }
  }

  // ------------------------------------------------------------------ motes
  var motes = [];
  function initMotes() {
    if (motes.length) return;
    for (var i = 0; i < 70; i++) {
      motes.push({ x: rng(), y: rng(), z: 0.3 + rng() * 0.7, ph: rng() * TAU, sp: 0.6 + rng() * 1.6, vx: 0, vy: 0, s: 0.5 + rng() });
    }
  }
  function updateMotes(dt) {
    var chaos = 1 - harm.Hs;
    for (var i = 0; i < motes.length; i++) {
      var q = motes[i];
      q.vx += (rng() - 0.5) * 1.2 * chaos * dt;
      q.vy += (rng() - 0.5) * 1.2 * chaos * dt;
      q.vy -= 0.012 * harm.Hs * dt;
      q.vx *= Math.exp(-dt * 1.2); q.vy *= Math.exp(-dt * 1.2);
      q.x += q.vx * dt; q.y += q.vy * dt - 0.004 * dt;
      if (q.x < -0.05) q.x += 1.1; if (q.x > 1.05) q.x -= 1.1;
      if (q.y < -0.05) q.y += 1.1; if (q.y > 1.05) q.y -= 1.1;
    }
  }

  // ------------------------------------------------------------------ drawing
  function orbPoints() {
    var pts = [];
    list().forEach(function (m) {
      if (m.state !== 'board') return;
      var t = tipScreen(m);
      pts.push({ x: t.x, y: t.y, m: m });
    });
    pts.sort(function (a, b) { return a.x - b.x; });
    return pts;
  }
  function orbCentre() {
    var pts = orbPoints();
    if (!pts.length) return { x: L.cx, y: L.baseY - 280 * L.u };
    var sx = 0, sy = 0;
    pts.forEach(function (p) { sx += p.x; sy += p.y; });
    return { x: sx / pts.length, y: sy / pts.length };
  }

  function drawBackground() {
    var h = harm.Hs;
    var g = ctx.createLinearGradient(0, 0, 0, L.tableBackY);
    g.addColorStop(0, mix(COL.chaosTop, COL.harmTop, h));
    g.addColorStop(0.55, mix(COL.chaosMid, COL.harmMid, h));
    g.addColorStop(1, mix(COL.chaosHor, COL.harmHor, h));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, L.tableBackY + 2);

    // halo behind the board: grows warm with harmony, breathes with the beat
    var hx = L.cx + boardOff() * 0.3, hy = L.baseY - 230 * L.u;
    var hr = Math.max(W, H) * (0.55 + 0.1 * beat * h);
    var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
    var ha = 0.07 + 0.5 * h + 0.12 * beat * h;
    hg.addColorStop(0, rgba(mixA(COL.cool, COL.warm, smooth(0, 0.4, h)), ha));
    hg.addColorStop(0.35, rgba(COL.warm, ha * 0.35 * h));
    hg.addColorStop(1, 'rgba(255,220,200,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, W, L.tableBackY + 2);

    // slow rays when everybody swings together
    if (h > 0.25) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(simT * 0.05);
      ctx.globalCompositeOperation = 'lighter';
      var ra = (h - 0.25) * 0.09;
      for (var i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12);
        ctx.fillStyle = 'rgba(255,230,200,' + ra + ')';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.max(W, H), -60 * L.u);
        ctx.lineTo(Math.max(W, H), 60 * L.u);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // floating motes: jittery in chaos, swaying with the board in harmony
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var skyH = L.tableBackY;
    for (var k = 0; k < motes.length; k++) {
      var q = motes[k];
      var x = q.x * W + world.x * L.sway * q.z * (0.3 + 1.2 * h);
      var y = q.y * skyH;
      var tw = 0.55 + 0.45 * Math.sin(simT * q.sp + q.ph);
      var a = (0.18 + 0.35 * tw) * q.z * (0.6 + 0.4 * h) + beat * h * 0.25 * q.z;
      glow(h > 0.35 ? SPR.warm : SPR.white, x, y, (5 + 7 * q.s) * L.u * (1 + 0.4 * beat * h), a);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawTable() {
    var h = harm.Hs;
    var g = ctx.createLinearGradient(0, L.tableBackY, 0, L.tableFrontY);
    g.addColorStop(0, mix(COL.tblBackC, COL.tblBackH, h));
    g.addColorStop(1, mix(COL.tblFrontC, COL.tblFrontH, h));
    ctx.fillStyle = g;
    ctx.fillRect(0, L.tableBackY, W, L.tableFrontY - L.tableBackY);
    // soft back edge
    var eg = ctx.createLinearGradient(0, L.tableBackY - 30 * L.u, 0, L.tableBackY + 10 * L.u);
    eg.addColorStop(0, 'rgba(0,0,0,0)');
    eg.addColorStop(1, 'rgba(20,10,40,0.18)');
    ctx.fillStyle = eg;
    ctx.fillRect(0, L.tableBackY - 30 * L.u, W, 40 * L.u);
    // front face
    var fg = ctx.createLinearGradient(0, L.tableFrontY, 0, H);
    fg.addColorStop(0, mix(COL.tblFaceC, COL.tblFaceH, h));
    fg.addColorStop(1, mix([20, 18, 44], [60, 34, 60], h));
    ctx.fillStyle = fg;
    ctx.fillRect(0, L.tableFrontY, W, H - L.tableFrontY);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.18 + 0.12 * h) + ')';
    ctx.fillRect(0, L.tableFrontY - 1.5 * L.u, W, 3 * L.u);

    // beat glow on the table
    if (beat > 0.01 && h > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(SPR.warm, L.cx + boardOff(), L.contactY - 20 * L.u, L.boardW * 0.55, 0.25 * beat * h);
      ctx.restore();
    }

    // shadow of board + cans
    var ox = boardOff();
    ctx.save();
    ctx.translate(L.cx + ox + L.dx * 0.5, L.contactY + L.dy * 0.45);
    ctx.scale(1, 0.09);
    var rr = L.boardW * 0.56;
    var sg = ctx.createRadialGradient(0, 0, rr * 0.2, 0, 0, rr);
    sg.addColorStop(0, 'rgba(15,8,35,0.34)');
    sg.addColorStop(0.7, 'rgba(15,8,35,0.18)');
    sg.addColorStop(1, 'rgba(15,8,35,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function cylSeg(fx, fy, R, ta, tb, fill) {
    var dx = L.dx, dy = L.dy, dl = Math.hypot(dx, dy);
    var nx = -dy / dl * R, ny = dx / dl * R;
    var ax = fx + dx * ta, ay = fy + dy * ta, bx = fx + dx * tb, by = fy + dy * tb;
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(ax, ay, R, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ax + nx, ay + ny); ctx.lineTo(ax - nx, ay - ny); ctx.lineTo(bx - nx, by - ny); ctx.lineTo(bx + nx, by + ny);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(bx, by, R, 0, TAU); ctx.fill();
  }

  function cylGrad(fx, fy, R, c0, c1, c2) {
    var dx = L.dx, dy = L.dy, dl = Math.hypot(dx, dy);
    var nx = -dy / dl * R, ny = dx / dl * R;
    var cx = fx + dx * 0.5, cy = fy + dy * 0.5;
    var g = ctx.createLinearGradient(cx - nx, cy - ny, cx + nx, cy + ny);
    g.addColorStop(0, c0); g.addColorStop(0.45, c1); g.addColorStop(1, c2);
    return g;
  }

  function drawCan(i) {
    var R = L.R;
    var roll = world.x * L.sway / 2;
    var fx = L.cx + L.canRest[i] + roll + shake * Math.sin(simT * 61 + i * 2) * 3 * L.u;
    var fy = L.contactY - R - Math.abs(shake * Math.cos(simT * 47 + i)) * 4 * L.u;
    var ang = roll / R + i * 1.7;
    var labels = [['#ff7fa3', '#ffd1df', '#c94d76'], ['#5fd0c6', '#c9f4ef', '#2f9a92']][i];
    var metal = cylGrad(fx, fy, R, '#eef1f7', '#c3c9d6', '#8a92a6');
    cylSeg(fx, fy, R, 1.0, 0.86, metal);
    cylSeg(fx, fy, R, 0.86, 0.14, cylGrad(fx, fy, R, labels[1], labels[0], labels[2]));
    cylSeg(fx, fy, R, 0.58, 0.44, cylGrad(fx, fy, R, '#ffffff', '#fff4d6', '#d8cfb8'));
    cylSeg(fx, fy, R, 0.14, 0.0, metal);
    // lid (front end) with pull tab, which turns as the can rolls
    var lg = ctx.createRadialGradient(fx - R * 0.3, fy - R * 0.35, R * 0.1, fx, fy, R);
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.6, '#d6dbe5'); lg.addColorStop(1, '#9aa2b4');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(fx, fy, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(90,96,120,0.55)'; ctx.lineWidth = 2.5 * L.u;
    ctx.beginPath(); ctx.arc(fx, fy, R * 0.84, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(160,168,186,0.5)';
    ctx.beginPath(); ctx.arc(fx, fy, R * 0.8, 0, TAU); ctx.fill();
    ctx.save();
    ctx.translate(fx, fy); ctx.rotate(ang);
    // opening
    ctx.fillStyle = '#3a3352';
    ctx.beginPath(); ctx.ellipse(R * 0.42, 0, R * 0.2, R * 0.27, 0, 0, TAU); ctx.fill();
    // tab
    ctx.fillStyle = '#eef0f5'; ctx.strokeStyle = 'rgba(90,96,120,0.7)'; ctx.lineWidth = 2 * L.u;
    ctx.beginPath(); ctx.ellipse(-R * 0.12, 0, R * 0.36, R * 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(120,126,150,0.9)';
    ctx.beginPath(); ctx.ellipse(-R * 0.26, 0, R * 0.13, R * 0.08, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c4c9d6';
    ctx.beginPath(); ctx.arc(R * 0.08, 0, R * 0.07, 0, TAU); ctx.fill();
    ctx.restore();
    // shine
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3 * L.u;
    ctx.beginPath(); ctx.arc(fx, fy, R * 0.93, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
  }

  var grain = null;
  function makeGrain() {
    grain = [];
    var r = mulberry(7);
    for (var i = 0; i < 16; i++) grain.push({ y: r(), a: r() * TAU, f: 2 + r() * 4, amp: 0.01 + r() * 0.02, x0: r() * 0.3, x1: 0.7 + r() * 0.3 });
  }

  function drawBoard() {
    if (!grain) makeGrain();
    var ox = boardOff(), sy = shakeY();
    var x0 = L.cx - L.boardW / 2 + ox, x1 = x0 + L.boardW;
    var yt = L.boardTopY + sy, yb = L.boardBottomY + sy;
    var dx = L.dx, dy = L.dy;
    var h = harm.Hs;
    // top face
    var tg = ctx.createLinearGradient(0, yt + dy, 0, yt);
    tg.addColorStop(0, '#e9b97f'); tg.addColorStop(1, '#f6d3a2');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(x0, yt); ctx.lineTo(x1, yt); ctx.lineTo(x1 + dx, yt + dy); ctx.lineTo(x0 + dx, yt + dy); ctx.closePath(); ctx.fill();
    // grain on top
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(150,90,40,0.18)'; ctx.lineWidth = 1.6 * L.u;
    for (var i = 0; i < grain.length; i++) {
      var g = grain[i];
      var gy = g.y;
      ctx.beginPath();
      for (var s = 0; s <= 24; s++) {
        var f = g.x0 + (g.x1 - g.x0) * s / 24;
        var zz = gy + Math.sin(f * g.f * TAU + g.a) * g.amp;
        var px = x0 + f * L.boardW + dx * zz, py = yt + dy * zz;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
    // right side
    ctx.fillStyle = '#b47740';
    ctx.beginPath(); ctx.moveTo(x1, yt); ctx.lineTo(x1 + dx, yt + dy); ctx.lineTo(x1 + dx, yb + dy); ctx.lineTo(x1, yb); ctx.closePath(); ctx.fill();
    // front face
    var fg = ctx.createLinearGradient(0, yt, 0, yb);
    fg.addColorStop(0, '#dca066'); fg.addColorStop(1, '#bf8048');
    ctx.fillStyle = fg;
    ctx.fillRect(x0, yt, L.boardW, yb - yt);
    ctx.strokeStyle = 'rgba(120,70,30,0.25)'; ctx.lineWidth = 1.5 * L.u;
    ctx.beginPath(); ctx.moveTo(x0 + 10 * L.u, yt + (yb - yt) * 0.45); ctx.bezierCurveTo(x0 + L.boardW * 0.3, yt + (yb - yt) * 0.2, x0 + L.boardW * 0.6, yt + (yb - yt) * 0.75, x1 - 10 * L.u, yt + (yb - yt) * 0.5); ctx.stroke();
    // edges
    ctx.fillStyle = 'rgba(255,240,215,0.75)';
    ctx.fillRect(x0, yt - 1 * L.u, L.boardW, 2.5 * L.u);
    // harmony glow along the top edge
    if (h > 0.05) {
      ctx.fillStyle = 'rgba(255,225,180,' + (0.25 * h + 0.25 * beat * h) + ')';
      ctx.fillRect(x0, yt - 2 * L.u, L.boardW, 4 * L.u);
    }
    // ripple of the collapse running along the board
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < waves.length; i++) {
      var w = waves[i];
      var a = (1 - w.t / 1.1) * (0.5 + 0.5 * w.sev);
      var dist = w.t * (L.minGap / 0.075) * L.u;
      var cxw = L.cx + ox + w.bx * L.u + L.baseOffX;
      for (var sgn = -1; sgn <= 1; sgn += 2) {
        var wx = cxw + sgn * dist;
        if (wx < x0 - 40 * L.u || wx > x1 + 40 * L.u) continue;
        glow(SPR.cool, wx, yt + dy * 0.4, 70 * L.u, a);
        glow(SPR.white, wx, yt + dy * 0.4, 30 * L.u, a);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function roundPoly(pts, r) {
    var n = pts.length;
    ctx.beginPath();
    var mx = (pts[n - 1][0] + pts[0][0]) / 2, my = (pts[n - 1][1] + pts[0][1]) / 2;
    ctx.moveTo(mx, my);
    for (var i = 0; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n];
      ctx.arcTo(a[0], a[1], b[0], b[1], r);
    }
    ctx.closePath();
  }

  function drawMetronome(m) {
    var b = baseScreen(m);
    var u = L.u, pal = PAL[m.col];
    var sc = m.scale || 1;
    var alpha = 1;
    if (m.state === 'remove') { sc *= 1 - m.rm * 0.8; alpha = 1 - m.rm; }
    var sq = 1 - 0.14 * Math.sin(m.squash * Math.PI) * m.squash;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(b.x, b.y);
    ctx.rotate(m.tilt + (m.state === 'remove' ? m.rm * 1.5 : 0));
    ctx.scale(sc * (2 - sq), sc * sq);
    // shadow under a lifted metronome
    var sdx = L.dx * 0.3, sdy = L.dy * 0.3;
    // side face
    ctx.fillStyle = pal.d;
    ctx.beginPath();
    ctx.moveTo(50 * u, 0); ctx.lineTo(23 * u, -214 * u); ctx.lineTo(23 * u + sdx, -214 * u + sdy); ctx.lineTo(50 * u + sdx, sdy);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-27 * u, -222 * u); ctx.lineTo(27 * u, -222 * u); ctx.lineTo(27 * u + sdx, -222 * u + sdy); ctx.lineTo(-27 * u + sdx, -222 * u + sdy);
    ctx.closePath(); ctx.fill();
    // front face
    var fg = ctx.createLinearGradient(-50 * u, 0, 50 * u, 0);
    fg.addColorStop(0, pal.l); fg.addColorStop(0.35, pal.c); fg.addColorStop(1, pal.c);
    ctx.fillStyle = fg;
    roundPoly([[-50 * u, 0], [50 * u, 0], [23 * u, -214 * u], [-23 * u, -214 * u]], 10 * u);
    ctx.fill();
    // plinth
    ctx.fillStyle = pal.d;
    roundPoly([[-55 * u, 0], [55 * u, 0], [55 * u, -15 * u], [-55 * u, -15 * u]], 6 * u);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-50 * u, -15 * u, 100 * u, 3 * u);
    // cap
    ctx.fillStyle = pal.d;
    roundPoly([[-27 * u, -212 * u], [27 * u, -212 * u], [27 * u, -224 * u], [-27 * u, -224 * u]], 5 * u);
    ctx.fill();
    // window
    ctx.fillStyle = 'rgba(55,30,85,0.26)';
    roundPoly([[-21 * u, -30 * u], [21 * u, -30 * u], [10 * u, -192 * u], [-10 * u, -192 * u]], 6 * u);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (var k = 0; k < 7; k++) {
      var yy = (-62 - k * 19) * u, hw = (17 - k * 1.5) * u;
      ctx.beginPath(); ctx.arc(-hw, yy, 2.2 * u, 0, TAU); ctx.arc(hw, yy, 2.2 * u, 0, TAU); ctx.fill();
    }
    // a soft highlight stripe
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundPoly([[-42 * u, -18 * u], [-34 * u, -18 * u], [-17 * u, -200 * u], [-20 * u, -204 * u]], 3 * u);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawRod(m) {
    var b = baseScreen(m), t = tipScreen(m, b), pal = PAL[m.col];
    var u = L.u;
    var alpha = m.state === 'remove' ? 1 - m.rm : 1;
    if (m.state === 'remove') return;
    ctx.globalAlpha = alpha;
    var a = rodAngle(m) + m.tilt;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(60,40,80,0.55)'; ctx.lineWidth = 8.5 * u;
    ctx.beginPath(); ctx.moveTo(t.px, t.py); ctx.lineTo(t.x, t.y); ctx.stroke();
    ctx.strokeStyle = '#fff8ee'; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.moveTo(t.px, t.py); ctx.lineTo(t.x, t.y); ctx.stroke();
    // pivot
    ctx.fillStyle = pal.d;
    ctx.beginPath(); ctx.arc(t.px, t.py, 9 * u, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff8ee';
    ctx.beginPath(); ctx.arc(t.px, t.py, 4 * u, 0, TAU); ctx.fill();
    // sliding weight
    var wx = lerp(t.px, t.x, 0.6), wy = lerp(t.py, t.y, 0.6);
    ctx.save();
    ctx.translate(wx, wy); ctx.rotate(a);
    ctx.fillStyle = pal.d;
    roundPoly([[-15 * u, 12 * u], [15 * u, 12 * u], [11 * u, -12 * u], [-11 * u, -12 * u]], 5 * u);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-9 * u, -8 * u, 4 * u, 16 * u);
    ctx.restore();
    // orb
    var held = m.held;
    var r = 14 * u * (1 + 0.25 * m.flash);
    var og = ctx.createRadialGradient(t.x - r * 0.3, t.y - r * 0.3, r * 0.1, t.x, t.y, r);
    og.addColorStop(0, '#ffffff'); og.addColorStop(0.45, held ? pal.l : pal.l); og.addColorStop(1, held ? pal.d : pal.c);
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawLights() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var h = harm.H;
    var ms = list();
    // trails
    ctx.lineCap = 'round';
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m.state !== 'board' || m.trail.length < 2) continue;
      var pal = PAL[m.col];
      var keep = 0.35 + 0.5 * harm.Hs;
      var tr = m.trail, CH = 5;
      ctx.lineJoin = 'round';
      for (var c = 0; c < CH; c++) {
        var k0 = Math.floor(c * (tr.length - 1) / CH), k1 = Math.floor((c + 1) * (tr.length - 1) / CH);
        if (k1 <= k0) continue;
        var fresh = (c + 1) / CH;
        ctx.strokeStyle = rgba(pal.rgb, fresh * fresh * (0.2 + 0.25 * h));
        ctx.lineWidth = (4 + 10 * fresh) * L.u;
        ctx.beginPath(); ctx.moveTo(tr[k0].x, tr[k0].y);
        for (var k = k0 + 1; k <= k1; k++) ctx.lineTo(tr[k].x, tr[k].y);
        ctx.stroke();
      }
    }
    // the light string between the rod tips: straight when in step, tangled in chaos
    var pts = orbPoints();
    if (pts.length >= 2) {
      var sa = (0.18 + 0.55 * h) * (1 - stringBreak * 0.85);
      if (sa > 0.01) {
        var gr = ctx.createLinearGradient(pts[0].x, 0, pts[pts.length - 1].x, 0);
        pts.forEach(function (p, j) { gr.addColorStop(j / (pts.length - 1), PAL[p.m.col].c); });
        for (var pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = gr;
          ctx.globalAlpha = pass === 0 ? sa * 0.35 : sa;
          ctx.lineWidth = (pass === 0 ? 16 : 4) * L.u;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (var j = 0; j < pts.length - 1; j++) {
            var p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(pts.length - 1, j + 2)];
            ctx.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    // orb glows
    for (i = 0; i < ms.length; i++) {
      m = ms[i];
      if (m.state === 'remove') continue;
      var t = tipScreen(m);
      var held = m.held;
      glow(PAL[m.col].glow, t.x, t.y, (46 + 40 * m.flash + 30 * h) * L.u, held ? 0.25 : 0.5 + 0.4 * m.flash);
      if (m.flash > 0.05) glow(SPR.white, t.x, t.y, 26 * L.u * (1 + m.flash), 0.5 * m.flash);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawParts() {
    ctx.save();
    for (var i = 0; i < parts.length; i++) {
      var q = parts[i];
      var f = q.life / q.max;
      if (q.type === 'spark') {
        ctx.globalCompositeOperation = 'lighter';
        glow(q.spr, q.x, q.y, q.size * (1 - 0.5 * f), (1 - f) * 0.9);
      } else if (q.type === 'ring') {
        ctx.globalCompositeOperation = 'lighter';
        var e = 1 - Math.pow(1 - f, 2.2);
        ctx.globalAlpha = (q.a !== undefined ? q.a : 0.5) * (1 - f);
        ctx.strokeStyle = rgba(q.rgb, 1);
        ctx.lineWidth = q.w * (1 - 0.7 * f);
        ctx.beginPath(); ctx.arc(q.x, q.y, lerp(q.r0, q.r1, e), 0, TAU); ctx.stroke();
      } else if (q.type === 'flower') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.min(1, (1 - f) * 2.2) * Math.min(1, q.life * 6);
        ctx.save();
        ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        var s = q.size * (0.6 + 0.4 * Math.min(1, q.life * 4));
        ctx.fillStyle = q.pal.l;
        for (var k = 0; k < 5; k++) {
          ctx.rotate(TAU / 5);
          ctx.beginPath(); ctx.ellipse(0, -s * 0.55, s * 0.32, s * 0.5, 0, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = q.pal.c;
        ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function fingertip(x, y, t, a) {
    var cyc = (t % 1.6) / 1.6;
    var press = cyc < 0.25 ? cyc / 0.25 : cyc < 0.4 ? 1 : Math.max(0, 1 - (cyc - 0.4) / 0.3);
    var r = 26 * L.u * (1 - 0.18 * press);
    ctx.save();
    ctx.globalAlpha = a * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y - 18 * L.u * (1 - press), r, 0, TAU); ctx.fill();
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * L.u;
    ctx.stroke();
    if (cyc > 0.3) {
      var rf = (cyc - 0.3) / 0.7;
      for (var k = 0; k < 2; k++) {
        var rr = rf - k * 0.25;
        if (rr <= 0) continue;
        ctx.globalAlpha = a * 0.7 * (1 - rr);
        ctx.lineWidth = 4 * L.u * (1 - rr);
        ctx.beginPath(); ctx.arc(x, y, 30 * L.u + rr * 90 * L.u, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawHint() {
    if (hint.a <= 0.01 || !hint.kind) return;
    var a = hint.a;
    if (hint.kind === 'place') {
      // ghost of a metronome where one could go
      var bx = L.cx + boardOff() + hint.bx * L.u + L.baseOffX, by = L.baseY;
      var pulse = 0.5 + 0.5 * Math.sin(hint.t * 3);
      ctx.save();
      ctx.globalAlpha = a * (0.16 + 0.12 * pulse);
      ctx.fillStyle = '#ffffff';
      ctx.translate(bx, by);
      var u = L.u;
      roundPoly([[-50 * u, 0], [50 * u, 0], [23 * u, -214 * u], [-23 * u, -214 * u]], 10 * u);
      ctx.fill();
      ctx.fillRect(-2.5 * u, -278 * u, 5 * u, 236 * u);
      ctx.beginPath(); ctx.arc(0, -278 * u, 14 * u, 0, TAU); ctx.fill();
      ctx.restore();
      fingertip(bx, by - 150 * L.u, hint.t, a);
    } else if (hint.kind === 'touch' && hint.m) {
      var t = tipScreen(hint.m);
      fingertip(lerp(t.px, t.x, 0.55), lerp(t.py, t.y, 0.55), hint.t, a * 0.85);
    }
  }

  function drawFingers() {
    for (var id in pointers) {
      var p = pointers[id];
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, 34 * L.u, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * L.u;
      ctx.stroke();
      ctx.restore();
    }
  }

  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    drawBackground();
    drawTable();
    drawCan(0); drawCan(1);
    drawBoard();

    var ms = list().slice().sort(function (a, b) {
      var oa = a.state === 'lift' || a.state === 'remove' ? 1 : 0, ob = b.state === 'lift' || b.state === 'remove' ? 1 : 0;
      if (oa !== ob) return oa - ob;
      return baseScreen(a).x - baseScreen(b).x;
    });
    var i;
    for (i = 0; i < ms.length; i++) if (ms[i].state !== 'lift' && ms[i].state !== 'remove') { drawMetronome(ms[i]); drawRod(ms[i]); }
    drawLights();
    for (i = 0; i < ms.length; i++) if (ms[i].state === 'lift' || ms[i].state === 'remove') { drawMetronome(ms[i]); drawRod(ms[i]); }
    drawParts();
    drawHint();
    drawFingers();

    // collapse flash and a soft vignette
    if (flash > 0.01) {
      ctx.fillStyle = 'rgba(190,210,255,' + (flash * 0.16) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    var vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.45, W / 2, H * 0.55, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(10,5,30,0)');
    vg.addColorStop(1, 'rgba(10,5,30,0.35)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  // ------------------------------------------------------------------ loop
  var last = 0, paused = false;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (paused) { last = ts; return; }
    var dt = last ? (ts - last) / 1000 : 1 / 60;
    last = ts;
    dt = Math.min(dt, 1 / 20);
    update(dt * SPEED);
    render();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { paused = true; Snd.suspend(); }
    else { paused = false; last = 0; Snd.resume(); }
  });
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', function () { setTimeout(layout, 200); });

  layout();
  requestAnimationFrame(frame);

  // hooks for automated checks (screenshots / tests); not used during play
  window.__d02 = {
    world: world, harm: harm, L: L, list: list,
    tipOf: function (i) { return tipScreen(list()[i]); },
    baseOf: function (i) { return baseScreen(list()[i]); },
    state: function () {
      return { n: list().length, r: harm.rS, H: harm.H, locked: harm.locked, x: world.x, hint: hint.kind, t: simT };
    }
  };
})();
