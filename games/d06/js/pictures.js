'use strict';
// かくれた絵（ベクター）。座標は 400×400 の箱、中心が原点、y は下向き。
// 立体の破片はこの絵から作るので、正しい角度で見ると破片とこの絵がぴったり重なる。
window.PIC = (function () {
  const TAU = Math.PI * 2;

  function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function ell(c, x, y, rx, ry, rot, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); c.fill(); }
  function polyf(c, pts, col) {
    c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); c.fill();
  }

  // ---------- 形 → 多角形の点列 ----------
  function ellPts(x, y, rx, ry, rot, n) {
    const out = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0);
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU, lx = rx * Math.cos(t), ly = ry * Math.sin(t);
      out.push([x + lx * c - ly * s, y + lx * s + ly * c]);
    }
    return out;
  }
  function capsulePts(x0, y0, x1, y1, r, n) {
    const a = Math.atan2(y1 - y0, x1 - x0), out = [];
    const h = Math.max(4, n >> 1);
    for (let i = 0; i <= h; i++) { const t = a - Math.PI / 2 + i / h * Math.PI; out.push([x1 + r * Math.cos(t), y1 + r * Math.sin(t)]); }
    for (let i = 0; i <= h; i++) { const t = a + Math.PI / 2 + i / h * Math.PI; out.push([x0 + r * Math.cos(t), y0 + r * Math.sin(t)]); }
    return out;
  }
  function partPts(p) {
    if (p.s === 'c') return ellPts(p.x, p.y, p.r, p.r, 0, 28);
    if (p.s === 'e') return ellPts(p.x, p.y, p.rx, p.ry, p.rot || 0, 28);
    if (p.s === 'k') return capsulePts(p.x0, p.y0, p.x1, p.y1, p.r, 16);
    return p.pts.map(q => q.slice());
  }
  function drawPart(c, p, col) {
    col = col || p.col;
    if (p.s === 'c') circ(c, p.x, p.y, p.r, col);
    else if (p.s === 'e') ell(c, p.x, p.y, p.rx, p.ry, p.rot || 0, col);
    else polyf(c, partPts(p), col);
  }

  // =========================================================
  // 1) くま（ふうせん）
  // =========================================================
  const bearParts = [
    { s: 'c', x: -108, y: -100, r: 54, col: '#a86c43', L: 0 },
    { s: 'c', x: 108, y: -100, r: 54, col: '#a86c43', L: 0 },
    { s: 'c', x: 0, y: 18, r: 130, col: '#c4875a', L: 1 },
    { s: 'c', x: -116, y: -106, r: 27, col: '#f7a8bd', L: 2 },
    { s: 'c', x: 116, y: -106, r: 27, col: '#f7a8bd', L: 2 },
    { s: 'c', x: 0, y: 64, r: 54, col: '#f8e3c8', L: 2 },
    { s: 'c', x: -86, y: 44, r: 20, col: '#f59ab0', L: 2 },
    { s: 'c', x: 86, y: 44, r: 20, col: '#f59ab0', L: 2 },
    { s: 'c', x: -50, y: -14, r: 16, col: '#3b2822', L: 3, eye: 1 },
    { s: 'c', x: 50, y: -14, r: 16, col: '#3b2822', L: 3, eye: 1 },
    { s: 'c', x: 0, y: 40, r: 18, col: '#4a2e26', L: 3 },
  ];
  function drawBear(c, a) {
    a = a || {};
    const blink = a.blink || 0;
    for (const p of bearParts) {
      if (p.eye) continue;
      drawPart(c, p);
    }
    // 目
    for (const p of bearParts) {
      if (!p.eye) continue;
      if (blink > 0.6) {
        c.strokeStyle = p.col; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.arc(p.x, p.y - 4, 12, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      } else {
        ell(c, p.x, p.y, p.r, p.r * (1 - blink), 0, p.col);
        if (blink < 0.3) circ(c, p.x + 5, p.y - 6, 5, '#ffffff');
      }
    }
    circ(c, -6, 34, 5, 'rgba(255,255,255,0.7)');
    // くち
    const sm = a.smile == null ? 0.4 : a.smile;
    c.strokeStyle = '#3b2822'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(0, 57); c.lineTo(0, 68);
    c.moveTo(0, 68); c.quadraticCurveTo(-10, 78 + sm * 8, -24, 70);
    c.moveTo(0, 68); c.quadraticCurveTo(10, 78 + sm * 8, 24, 70);
    c.stroke();
    if (a.glow) {
      c.globalAlpha *= a.glow;
      circ(c, -86, 44, 24, 'rgba(255,120,160,0.35)');
      circ(c, 86, 44, 24, 'rgba(255,120,160,0.35)');
      c.globalAlpha /= a.glow;
    }
  }

  // =========================================================
  // 2) ことり（かみの モビール）
  // =========================================================
  const birdParts = [
    { s: 'p', pts: [[-100, -20], [-172, -58], [-158, 14], [-100, 28]], col: '#3d7fd6', L: 0 },
    { s: 'e', x: -6, y: -116, rx: 9, ry: 22, rot: -0.35, col: '#3d7fd6', L: 0 },
    { s: 'e', x: 14, y: -114, rx: 9, ry: 20, rot: 0.3, col: '#3d7fd6', L: 0 },
    { s: 'k', x0: -180, y0: 126, x1: 180, y1: 126, r: 12, col: '#a8774c', L: 0 },
    { s: 'e', x: -150, y: 106, rx: 26, ry: 12, rot: -0.5, col: '#6cc46a', L: 1 },
    { s: 'e', x: 156, y: 106, rx: 26, ry: 12, rot: 0.5, col: '#6cc46a', L: 1 },
    { s: 'c', x: 0, y: 0, r: 112, col: '#5cb0f2', L: 1 },
    { s: 'e', x: 28, y: 42, rx: 70, ry: 54, rot: 0, col: '#fff0b8', L: 2 },
    { s: 'p', pts: [[100, -28], [152, -8], [100, 12]], col: '#f7a23b', L: 2, beak: 1 },
    { s: 'e', x: -24, y: 116, rx: 13, ry: 8, rot: 0, col: '#f7a23b', L: 2 },
    { s: 'e', x: 20, y: 116, rx: 13, ry: 8, rot: 0, col: '#f7a23b', L: 2 },
    { s: 'e', x: -36, y: 18, rx: 62, ry: 40, rot: 0.3, col: '#3f86d8', L: 3, wing: 1 },
    { s: 'c', x: 70, y: 8, r: 15, col: '#ff9fb2', L: 3 },
    { s: 'c', x: 58, y: -36, r: 14, col: '#2a2d3e', L: 3, eye: 1 },
    { s: 'c', x: 63, y: -41, r: 5, col: '#ffffff', L: 4, hi: 1 },
  ];
  function drawBird(c, a) {
    a = a || {};
    const blink = a.blink || 0;
    for (const p of birdParts) {
      if (p.wing) {
        c.save(); c.translate(8, 0); c.rotate(-(a.flap || 0)); c.translate(-8, 0);
        drawPart(c, p); c.restore();
        continue;
      }
      if (p.beak && a.beak > 0) {
        const o = a.beak;
        polyf(c, [[100, -4], [146, -2], [100, 10]], '#7a3b2a');
        polyf(c, [[100, -28], [152, -8 - o * 6], [100, -4]], p.col);
        c.save(); c.translate(100, 2); c.rotate(o * 0.45); c.translate(-100, -2);
        polyf(c, [[100, -2], [146, -2], [100, 12]], '#e8902a');
        c.restore();
        continue;
      }
      if (p.eye) {
        if (blink > 0.6) {
          c.strokeStyle = p.col; c.lineWidth = 5; c.lineCap = 'round';
          c.beginPath(); c.arc(p.x, p.y - 3, 10, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
        } else ell(c, p.x, p.y, p.r, p.r * (1 - blink), 0, p.col);
        continue;
      }
      if (p.hi && blink > 0.3) continue;
      drawPart(c, p);
    }
  }

  // =========================================================
  // 3) ちょうちょ（ガラスの はこ）
  // =========================================================
  function wingUpPath(c) {
    c.beginPath(); c.moveTo(6, -14);
    c.bezierCurveTo(30, -110, 110, -178, 168, -158);
    c.bezierCurveTo(206, -140, 200, -70, 168, -36);
    c.bezierCurveTo(130, 0, 60, 4, 6, 4);
    c.closePath();
  }
  function wingLowPath(c) {
    c.beginPath(); c.moveTo(6, 6);
    c.bezierCurveTo(70, 4, 140, 30, 146, 86);
    c.bezierCurveTo(150, 140, 96, 160, 62, 138);
    c.bezierCurveTo(30, 118, 12, 70, 4, 26);
    c.closePath();
  }
  function wingsHalf(c) {
    wingLowPath(c); c.fillStyle = '#b28cff'; c.fill();
    c.save(); wingLowPath(c); c.clip();
    circ(c, 88, 86, 25, '#5ad6d6'); circ(c, 60, 46, 13, '#ff9cc8'); circ(c, 118, 126, 9, '#ffffff');
    c.restore();
    wingLowPath(c); c.strokeStyle = '#8a62e6'; c.lineWidth = 10; c.lineJoin = 'round'; c.stroke();
    wingUpPath(c); c.fillStyle = '#ff7ab6'; c.fill();
    c.save(); wingUpPath(c); c.clip();
    circ(c, 102, -92, 32, '#ffd84a'); circ(c, 50, -44, 18, '#ffa94d');
    circ(c, 168, -118, 10, '#ffffff'); circ(c, 180, -76, 9, '#ffffff'); circ(c, 146, -150, 8, '#ffffff');
    c.restore();
    wingUpPath(c); c.strokeStyle = '#e64b94'; c.lineWidth = 10; c.stroke();
  }
  function drawButterfly(c, a) {
    a = a || {};
    const fx = a.flap == null ? 1 : a.flap;
    c.save(); c.scale(fx, 1); wingsHalf(c); c.restore();
    c.save(); c.scale(-fx, 1); wingsHalf(c); c.restore();
    const body = '#5c3a64';
    polyf(c, capsulePts(0, -70, 0, 100, 14, 16), body);
    circ(c, 0, -86, 18, body);
    c.strokeStyle = body; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-5, -98); c.quadraticCurveTo(-12, -150, -46, -166);
    c.moveTo(5, -98); c.quadraticCurveTo(12, -150, 46, -166); c.stroke();
    circ(c, -46, -166, 10, body); circ(c, 46, -166, 10, body);
    if (a.face) {
      circ(c, -7, -88, 3.5, '#fff'); circ(c, 7, -88, 3.5, '#fff');
    }
  }

  // =========================================================
  // 4) さかな（ビーズの にわ）
  // =========================================================
  function fishBodyPath(c) {
    c.beginPath(); c.moveTo(-165, 2);
    c.bezierCurveTo(-160, -70, -60, -108, 20, -98);
    c.bezierCurveTo(80, -90, 112, -50, 122, -14);
    c.lineTo(122, 18);
    c.bezierCurveTo(110, 56, 80, 92, 20, 98);
    c.bezierCurveTo(-60, 106, -160, 70, -165, 2);
    c.closePath();
  }
  function drawFish(c, a) {
    a = a || {};
    const fin = '#ff7f90';
    // しっぽ
    c.save(); c.translate(112, 0); c.rotate(a.tail || 0); c.translate(-112, 0);
    c.fillStyle = fin; c.beginPath(); c.moveTo(108, 0); c.lineTo(192, -78);
    c.quadraticCurveTo(168, 0, 192, 78); c.closePath(); c.fill();
    c.restore();
    // せびれ・はらびれ
    c.fillStyle = fin;
    c.beginPath(); c.moveTo(-64, -88); c.quadraticCurveTo(-14, -170, 74, -100); c.lineTo(62, -78); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-24, 90); c.quadraticCurveTo(6, 152, 62, 98); c.lineTo(44, 84); c.closePath(); c.fill();
    // からだ
    fishBodyPath(c); c.fillStyle = '#ffd13b'; c.fill();
    c.save(); fishBodyPath(c); c.clip();
    c.fillStyle = '#39a6f2';
    c.beginPath(); c.moveTo(-82, -120); c.quadraticCurveTo(-98, 0, -82, 120); c.lineTo(-50, 120); c.quadraticCurveTo(-66, 0, -50, -120); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(14, -120); c.quadraticCurveTo(-2, 0, 14, 120); c.lineTo(46, 120); c.quadraticCurveTo(30, 0, 46, -120); c.closePath(); c.fill();
    c.restore();
    ell(c, -18, 34, 28, 14, 0.6, fin);
    // め・ほお・くち
    circ(c, -112, -24, 24, '#ffffff');
    circ(c, -116, -24, 13, '#25305c');
    circ(c, -120, -29, 5, '#ffffff');
    circ(c, -88, 26, 12, '#ff9fb0');
    ell(c, -160, 10, 8, 6, 0, '#ff6f86');
    // あわ
    const bob = a.bub || 0;
    for (const b of [[-180, -74, 13], [-160, -122, 9], [-184, -160, 7]]) {
      circ(c, b[0], b[1] - bob, b[2], '#a6dcff');
      if (a.clean) circ(c, b[0] - b[2] * 0.35, b[1] - bob - b[2] * 0.35, b[2] * 0.3, '#ffffff');
    }
  }

  // =========================================================
  // 5) うさぎ（はりがね）
  // =========================================================
  const RB = {
    H: { x: 0, y: 65, rx: 122, ry: 100, rot: 0 },
    E1: { x: -48, y: -75, rx: 34, ry: 88, rot: -0.18 },
    E2: { x: 48, y: -75, rx: 34, ry: 88, rot: 0.18 },
    I1: { x: -50, y: -86, rx: 14, ry: 48, rot: -0.18 },
    I2: { x: 50, y: -86, rx: 14, ry: 48, rot: 0.18 },
  };
  const RCOL = { line: '#8e6bd6', inner: '#ff8fb3', dark: '#2d3a6b', nose: '#ff6f9f', whisk: '#47b5c9', cheek: '#ff9b9b' };
  function inEll(x, y, e) {
    const c = Math.cos(-e.rot), s = Math.sin(-e.rot);
    const dx = x - e.x, dy = y - e.y;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    return (lx * lx) / (e.rx * e.rx) + (ly * ly) / (e.ry * e.ry) < 1;
  }
  function ellPt(e, t) {
    const c = Math.cos(e.rot), s = Math.sin(e.rot);
    const lx = e.rx * Math.cos(t), ly = e.ry * Math.sin(t);
    return [e.x + lx * c - ly * s, e.y + lx * s + ly * c];
  }
  // 楕円のうち、ほかの楕円の外にある部分を線として取り出す（境目は二分法でぴったり合わせる）
  function runsOutside(e, excl, n) {
    const ins = (t) => { const p = ellPt(e, t); return excl.some(o => inEll(p[0], p[1], o)); };
    const ts = [], flags = [];
    for (let i = 0; i < n; i++) { const t = i / n * TAU; ts.push(t); flags.push(ins(t)); }
    const st = flags.indexOf(true);
    if (st < 0) { const pts = ts.map(t => ellPt(e, t)); pts.push(pts[0].slice()); return [pts]; }
    const edge = (tIn, tOut) => { // 境目を探す
      for (let k = 0; k < 18; k++) { const m = (tIn + tOut) / 2; if (ins(m)) tIn = m; else tOut = m; }
      return ellPt(e, (tIn + tOut) / 2);
    };
    const runs = []; let cur = null;
    for (let k = 1; k <= n; k++) {
      const i = (st + k) % n, prev = (st + k - 1) % n;
      const tPrev = ts[prev] + (i === 0 ? -TAU : 0), t = ts[i];
      if (!flags[i]) {
        if (!cur) { cur = [edge(tPrev, t)]; }
        cur.push(ellPt(e, t));
      } else if (cur) {
        cur.push(edge(t, tPrev));
        runs.push(cur); cur = null;
      }
    }
    if (cur) runs.push(cur);
    return runs;
  }
  function spiral(x, y, r0, r1, turns, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, t = k * turns * TAU - Math.PI / 2, r = r0 + (r1 - r0) * k;
      out.push([x + r * Math.cos(t), y + r * Math.sin(t)]);
    }
    return out;
  }
  function arcPts(x, y, r, t0, t1, n) {
    const out = [];
    for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; out.push([x + r * Math.cos(t), y + r * Math.sin(t)]); }
    return out;
  }
  const WHISK = [
    [[-62, 86], [-130, 72]], [[-62, 96], [-134, 98]], [[-62, 106], [-128, 124]],
    [[62, 86], [130, 72]], [[62, 96], [134, 98]], [[62, 106], [128, 124]],
  ];
  function rabbitStrokes() {
    const S = [];
    for (const r of runsOutside(RB.H, [RB.E1, RB.E2], 220)) S.push({ pts: r, col: RCOL.line });
    for (const r of runsOutside(RB.E1, [RB.H], 160)) S.push({ pts: r, col: RCOL.line });
    for (const r of runsOutside(RB.E2, [RB.H], 160)) S.push({ pts: r, col: RCOL.line });
    for (const e of [RB.I1, RB.I2]) { const p = []; for (let i = 0; i <= 60; i++) p.push(ellPt(e, i / 60 * TAU)); S.push({ pts: p, col: RCOL.inner, closed: 1 }); }
    S.push({ pts: spiral(-44, 40, 12, 2, 2.2, 60), col: RCOL.dark });
    S.push({ pts: spiral(44, 40, 12, 2, 2.2, 60), col: RCOL.dark });
    S.push({ pts: [[-13, 72], [13, 72], [0, 85], [-13, 72]], col: RCOL.nose, closed: 1 });
    S.push({ pts: [[0, 85], [0, 96]], col: RCOL.dark });
    S.push({ pts: arcPts(-11, 96, 11, Math.PI, 0, 14).concat(arcPts(11, 96, 11, Math.PI, 0, 14).slice(1)), col: RCOL.dark });
    for (const w of WHISK) S.push({ pts: w, col: RCOL.whisk });
    S.push({ pts: spiral(-80, 104, 13, 2, 2, 50), col: RCOL.cheek });
    S.push({ pts: spiral(80, 104, 13, 2, 2, 50), col: RCOL.cheek });
    return S;
  }
  function strokeEll(c, e, col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(e.x, e.y, e.rx, e.ry, e.rot, 0, TAU); c.stroke(); }
  function drawRabbit(c, a) {
    a = a || {};
    const ear = a.ear || 0, blink = a.blink || 0;
    c.lineCap = 'round'; c.lineJoin = 'round';
    // みみ（根もとを中心にゆらす）
    const ears = [[RB.E1, RB.I1, -40, -10, -1], [RB.E2, RB.I2, 40, -10, 1]];
    for (const [E, I, px, py, sg] of ears) {
      c.save(); c.translate(px, py); c.rotate(ear * sg); c.translate(-px, -py);
      ell(c, E.x, E.y, E.rx, E.ry, E.rot, '#fffafc');
      strokeEll(c, E, RCOL.line, 7);
      ell(c, I.x, I.y, I.rx, I.ry, I.rot, '#ffc6da');
      strokeEll(c, I, RCOL.inner, 7);
      c.restore();
    }
    ell(c, RB.H.x, RB.H.y, RB.H.rx, RB.H.ry, 0, '#fffafc');
    strokeEll(c, RB.H, RCOL.line, 7);
    // ほお
    circ(c, -80, 104, 15, '#ffc0c0'); circ(c, 80, 104, 15, '#ffc0c0');
    // め
    for (const ex of [-44, 44]) {
      if (blink > 0.6) {
        c.strokeStyle = RCOL.dark; c.lineWidth = 6;
        c.beginPath(); c.arc(ex, 36, 11, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      } else {
        ell(c, ex, 40, 13, 13 * (1 - blink), 0, RCOL.dark);
        if (blink < 0.3) circ(c, ex + 4, 35, 4.5, '#fff');
      }
    }
    // はな・くち
    const nz = a.nose || 0;
    c.fillStyle = RCOL.nose; c.beginPath(); c.moveTo(-13, 72 - nz); c.lineTo(13, 72 - nz); c.lineTo(0, 85); c.closePath(); c.fill();
    c.strokeStyle = RCOL.nose; c.lineWidth = 6; c.stroke();
    c.strokeStyle = RCOL.dark; c.lineWidth = 6;
    c.beginPath(); c.moveTo(0, 85); c.lineTo(0, 96);
    c.moveTo(-22, 96); c.arc(-11, 96, 11, Math.PI, 0, true);
    c.arc(11, 96, 11, Math.PI, 0, true); c.stroke();
    c.strokeStyle = RCOL.whisk; c.lineWidth = 6;
    c.beginPath();
    for (const w of WHISK) { c.moveTo(w[0][0], w[0][1]); c.lineTo(w[1][0], w[1][1]); }
    c.stroke();
  }

  // =========================================================
  // たなの アイコン（まだ 絵が見つかっていない とき）
  // =========================================================
  function iconBalloon(c, r) {
    const k = r / 40;
    c.strokeStyle = 'rgba(110,110,140,0.7)'; c.lineWidth = 1.5 * k;
    c.beginPath();
    for (const b of [[-14, -14], [12, -18], [0, -2]]) { c.moveTo(b[0] * k, (b[1] + 12) * k); c.lineTo(0, 30 * k); }
    c.stroke();
    circ(c, -14 * k, -14 * k, 12 * k, '#ff8fab'); circ(c, 12 * k, -18 * k, 12 * k, '#ffd45a'); circ(c, 0, -2 * k, 12 * k, '#6cb8ff');
    for (const b of [[-14, -14], [12, -18], [0, -2]]) circ(c, (b[0] - 4) * k, (b[1] - 4) * k, 3.5 * k, 'rgba(255,255,255,0.75)');
    circ(c, 0, 31 * k, 3.5 * k, '#c9a3ff');
  }
  function iconMobile(c, r) {
    const k = r / 40;
    c.strokeStyle = '#c99a6b'; c.lineWidth = 3.5 * k; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-26 * k, -30 * k); c.lineTo(26 * k, -30 * k); c.stroke();
    c.strokeStyle = 'rgba(110,110,140,0.7)'; c.lineWidth = 1.4 * k;
    c.beginPath(); c.moveTo(-20 * k, -30 * k); c.lineTo(-20 * k, 0); c.moveTo(0, -30 * k); c.lineTo(0, 14 * k); c.moveTo(20 * k, -30 * k); c.lineTo(20 * k, -4 * k); c.stroke();
    circ(c, -20 * k, 6 * k, 9 * k, '#5cb0f2');
    polyf(c, [[-9 * k, 14 * k], [9 * k, 14 * k], [0, 30 * k]], '#f7a23b');
    ell(c, 20 * k, 4 * k, 9 * k, 7 * k, 0, '#6cc46a');
  }
  function iconGlass(c, r) {
    const k = r / 40;
    const tris = [[[-14, -4], [2, -14], [-4, 6], '#ff7ab6'], [[4, 2], [18, -6], [12, 14], '#b28cff'], [[-12, 12], [0, 8], [-4, 22], '#ffd84a']];
    for (const t of tris) polyf(c, [[t[0][0] * k, t[0][1] * k], [t[1][0] * k, t[1][1] * k], [t[2][0] * k, t[2][1] * k]], t[3]);
    c.strokeStyle = 'rgba(120,130,170,0.9)'; c.lineWidth = 2 * k; c.lineJoin = 'round';
    const f = [[-22, -12], [10, -12], [10, 22], [-22, 22]], o = [12, -12];
    c.beginPath();
    c.moveTo(f[0][0] * k, f[0][1] * k); for (const p of f) c.lineTo(p[0] * k, p[1] * k); c.closePath();
    c.moveTo(f[0][0] * k, f[0][1] * k); c.lineTo((f[0][0] + o[0]) * k, (f[0][1] + o[1]) * k); c.lineTo((f[1][0] + o[0]) * k, (f[1][1] + o[1]) * k); c.lineTo(f[1][0] * k, f[1][1] * k);
    c.moveTo((f[1][0] + o[0]) * k, (f[1][1] + o[1]) * k); c.lineTo((f[2][0] + o[0]) * k, (f[2][1] + o[1]) * k); c.lineTo(f[2][0] * k, f[2][1] * k);
    c.stroke();
  }
  function iconBeads(c, r) {
    const k = r / 40;
    ell(c, 0, 22 * k, 28 * k, 9 * k, 0, '#c2e5f7');
    const b = [[-16, -6, '#ffd13b'], [-4, -18, '#39a6f2'], [8, -2, '#ff7f90'], [18, -14, '#ffd13b'], [2, 8, '#39a6f2']];
    c.strokeStyle = 'rgba(140,140,170,0.9)'; c.lineWidth = 1.5 * k;
    c.beginPath(); for (const p of b) { c.moveTo(p[0] * k, p[1] * k); c.lineTo(p[0] * k, (22 + (p[0] + p[1]) * 0.08) * k); } c.stroke();
    for (const p of b) { circ(c, p[0] * k, p[1] * k, 6 * k, p[2]); circ(c, (p[0] - 2) * k, (p[1] - 2) * k, 2 * k, 'rgba(255,255,255,0.8)'); }
  }
  function iconWire(c, r) {
    const k = r / 40;
    ell(c, 0, 26 * k, 24 * k, 7 * k, 0, '#ffd8b0');
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 3.5 * k;
    c.strokeStyle = '#8e6bd6'; c.beginPath(); c.moveTo(-20 * k, 10 * k); c.bezierCurveTo(-30 * k, -30 * k, 0, -30 * k, -2 * k, 0); c.bezierCurveTo(-4 * k, 20 * k, 26 * k, 14 * k, 18 * k, -16 * k); c.stroke();
    c.strokeStyle = '#ff8fb3'; c.beginPath(); c.moveTo(6 * k, -26 * k); c.bezierCurveTo(16 * k, -34 * k, 26 * k, -24 * k, 22 * k, -10 * k); c.stroke();
    c.strokeStyle = '#47b5c9'; c.beginPath(); c.moveTo(-14 * k, 18 * k); c.lineTo(8 * k, 24 * k); c.stroke();
  }

  const draw = { balloon: drawBear, mobile: drawBird, glass: drawButterfly, beads: drawFish, wire: drawRabbit };
  const icon = { balloon: iconBalloon, mobile: iconMobile, glass: iconGlass, beads: iconBeads, wire: iconWire };

  return {
    draw, icon, bearParts, birdParts, partPts, rabbitStrokes, ellPts,
    circ, ell, polyf,
  };
})();
