'use strict';
// 立体物を組み立てる。
// 「正しい角度」から見たカメラ空間で、絵の各点をその点を通る視線のどこか（奥行きはばらばら）に置く。
// だから正しい角度でだけ破片が重なって絵になり、少しでもずれると崩れる（アナモルフォーシス）。
window.OBJ3D = (function () {
  const D = 4.6;            // カメラから回転中心までの距離（世界単位）
  const PX = 1 / 250;       // 絵の 1px → 世界単位
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const BASE_TOP = -1.08, BASE_R = 1.04;

  // ---------- 乱数（再現できるように） ----------
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  // ---------- 回転 ----------
  function rotY(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
  function rotX(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }
  function camToObj(p, tg) { return rotY(rotX(p, -tg.elev), -tg.yaw); }
  function objToCam(p, yaw, elev) { return rotX(rotY(p, yaw), elev); }
  // 絵の点 (ux,uy)[世界単位, y 上向き] を、カメラからの奥行き d の位置に置いたときのカメラ空間座標
  function rayCam(ux, uy, d) { return [ux * d / D, uy * d / D, D - d]; }
  function viewDir(yaw, elev) { const ce = Math.cos(elev); return [-ce * Math.sin(yaw), Math.sin(elev), ce * Math.cos(yaw)]; }

  const hyp = p => Math.hypot(p[0], p[2]);
  const VOL = {
    balloon: (p, m) => hyp(p) <= 0.98 - m && p[1] >= -0.55 + m && p[1] <= 1.12 - m,
    mobile: (p, m) => hyp(p) <= 0.95 - m && p[1] >= -0.84 && p[1] <= 0.84,
    glass: (p, m) => Math.abs(p[0]) <= 0.86 - m && Math.abs(p[2]) <= 0.86 - m && p[1] >= -0.98 + m && p[1] <= 0.78 - m,
    beads: (p, m) => hyp(p) <= 1.0 - m && p[1] >= -0.84 + m && p[1] <= 1.06 - m,
    wire: (p, m) => hyp(p) <= 1.03 && p[1] >= -0.88 && p[1] <= 1.12,
  };

  // 奥行きを選ぶ：体積の中に入る候補から、希望の範囲[lo,hi]のものをランダムに
  function pickDepth(ux, uy, tg, vol, m, lo, hi, rnd) {
    const cand = [];
    for (let d = D - 1.4; d <= D + 1.4; d += 0.02) {
      if (vol(camToObj(rayCam(ux, uy, d), tg), m)) cand.push(d);
    }
    if (!cand.length) return D;
    const inR = cand.filter(d => d >= lo && d <= hi);
    if (inR.length) return inR[Math.floor(rnd() * inR.length)];
    let best = cand[0], bd = 1e9;
    for (const d of cand) { const e = d < lo ? lo - d : d - hi; if (e < bd) { bd = e; best = d; } }
    return best;
  }
  function slab(l, L) { // l=0 がいちばん奥
    const span = 2.0 / L;
    return [D + 1.0 - (l + 1) * span, D + 1.0 - l * span];
  }

  // 平らな破片：中心の奥行き dc、カメラ空間の法線 n の平面で、各頂点の視線を切る
  function flatPiece(ptsPx, dc, tilt, tg, rnd) {
    let cx = 0, cy = 0;
    for (const p of ptsPx) { cx += p[0]; cy += p[1]; }
    cx /= ptsPx.length; cy /= ptsPx.length;
    const ucx = cx * PX, ucy = -cy * PX;
    let n = [(rnd() - 0.5) * 2 * tilt, (rnd() - 0.5) * 2 * tilt, 1];
    const nl = Math.hypot(n[0], n[1], n[2]); n = [n[0] / nl, n[1] / nl, n[2] / nl];
    const C = rayCam(ucx, ucy, dc);
    const num = n[0] * C[0] + n[1] * C[1] + n[2] * (C[2] - D);
    const pts = ptsPx.map(p => {
      const ux = p[0] * PX, uy = -p[1] * PX;
      const den = n[0] * ux / D + n[1] * uy / D - n[2];
      const d = num / den;
      return camToObj(rayCam(ux, uy, d), tg);
    });
    return { pts, n: camToObj(n, tg), ux: ucx, uy: ucy };
  }

  function hexToRgb(h) { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
  function mixWhite(c, k) { return [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k]; }

  // ---------- 絵を画像にして色を拾う ----------
  function picImage(kind) {
    const cv = document.createElement('canvas'); cv.width = 400; cv.height = 400;
    const c = cv.getContext('2d'); c.translate(200, 200);
    PIC.draw[kind](c, {});
    return c.getImageData(0, 0, 400, 400).data;
  }
  function sample(data, x, y) {
    const ix = Math.max(0, Math.min(399, Math.round(x + 200))), iy = Math.max(0, Math.min(399, Math.round(y + 200)));
    const o = (iy * 400 + ix) * 4;
    return [data[o], data[o + 1], data[o + 2], data[o + 3]];
  }

  // =========================================================
  // 1) ふうせん → くま
  // =========================================================
  function buildBalloon(tg, rnd) {
    const prims = [], vol = VOL.balloon;
    const anchor = [0, BASE_TOP + 0.09, 0];
    for (const p of PIC.bearParts) {
      const ux = p.x * PX, uy = -p.y * PX, r0 = p.r * PX;
      const [lo, hi] = slab(p.L, 4);
      const d = pickDepth(ux, uy, tg, vol, r0 * 0.5, lo, hi, rnd);
      const c = camToObj(rayCam(ux, uy, d), tg);
      prims.push({ t: 'ball', c, r: r0 * d / D, col: p.col, glossy: 1, anchor, ux, uy, ph: rnd() * TAU, bob: 1 });
    }
    prims.push({ t: 'ball', c: anchor, r: 0.075, col: '#c9a3ff', glossy: 0, ux: 0, uy: -2, weight: 1 });
    return { prims };
  }

  // =========================================================
  // 2) くもの モビール → ことり
  // =========================================================
  function buildMobile(tg, rnd) {
    const prims = [], vol = VOL.mobile;
    // 支柱：正しい角度で見て右はしになる場所に立てる（絵の上をよこぎらないように）
    let best = 0, bx = -1e9;
    for (let i = 0; i < 72; i++) {
      const th = i / 72 * TAU, p = [Math.cos(th) * 1.0, BASE_TOP, Math.sin(th) * 1.0];
      const x = objToCam(p, tg.yaw, tg.elev)[0];
      if (x > bx) { bx = x; best = th; }
    }
    const P0 = [Math.cos(best) * 1.0, BASE_TOP, Math.sin(best) * 1.0];
    const TOPY = 1.14, hook = [0, 1.02, 0];
    const wood = '#c99a6b';
    const post = [], arm = [];
    for (let i = 0; i <= 8; i++) post.push([P0[0], BASE_TOP + (TOPY - BASE_TOP) * i / 8, P0[2]]);
    for (let i = 0; i <= 6; i++) arm.push([P0[0] * (1 - i / 6), TOPY, P0[2] * (1 - i / 6)]);
    chunkWire(post, wood, 0.034, prims, 3, 0, -3);
    chunkWire(arm, wood, 0.03, prims, 3, 0, -3);
    chunkWire([[0, TOPY, 0], [0, hook[1], 0]], '#9aa0b8', 0.012, prims, 2, 0, -3);
    for (const p of PIC.birdParts) {
      const ptsPx = PIC.partPts(p);
      let cx = 0, cy = 0; for (const q of ptsPx) { cx += q[0]; cy += q[1]; } cx /= ptsPx.length; cy /= ptsPx.length;
      const [lo, hi] = slab(p.L, 5);
      const d = pickDepth(cx * PX, -cy * PX, tg, vol, 0.05, lo, hi, rnd);
      let fp = flatPiece(ptsPx, d, 0.85, tg, rnd);
      if (!fp.pts.every(q => vol(q, 0))) fp = flatPiece(ptsPx, d, 0.4, tg, rnd);
      if (!fp.pts.every(q => vol(q, 0))) fp = flatPiece(ptsPx, d, 0.0, tg, rnd);
      let top = fp.pts[0];
      for (const q of fp.pts) if (q[1] > top[1]) top = q;
      const col = hexToRgb(p.col);
      prims.push({ t: 'poly', pts: fp.pts, n: fp.n, col, back: mixWhite(col, 0.78), mode: 'paper', thread: hook, top, ux: fp.ux, uy: fp.uy, ph: rnd() * TAU, bob: 1 });
    }
    return { prims };
  }

  // =========================================================
  // 3) ガラスの はこ → ちょうちょ（ステンドグラスの かけら）
  // =========================================================
  function buildGlass(tg, rnd) {
    const prims = [], vol = VOL.glass;
    const data = picImage('glass');
    const step = 22, n = Math.ceil(420 / step) + 1, x0 = -210, y0 = -210;
    const V = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let x = x0 + i * step, y = y0 + j * step;
      if (i > 0 && i < n - 1) x += (rnd() - 0.5) * step * 0.55;
      if (j > 0 && j < n - 1) y += (rnd() - 0.5) * step * 0.55;
      V.push([x, y]);
    }
    const tris = [];
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = V[j * n + i], b = V[j * n + i + 1], c = V[(j + 1) * n + i], d = V[(j + 1) * n + i + 1];
      if (rnd() < 0.5) { tris.push([a, b, d], [a, d, c]); } else { tris.push([a, b, c], [b, d, c]); }
    }
    for (const t of tris) {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
      // いくつかの点で色をしらべて多数決
      const pts = [[cx, cy]].concat(t.map(v => [cx + (v[0] - cx) * 0.55, cy + (v[1] - cy) * 0.55]));
      const cols = [];
      for (const p of pts) { const s = sample(data, p[0], p[1]); if (s[3] > 140) cols.push(s); }
      if (cols.length < 2) continue;
      let pick = cols[0], bestN = 0;
      for (const a of cols) {
        let k = 0; for (const b of cols) if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 40) k++;
        if (k > bestN) { bestN = k; pick = a; }
      }
      // すき間が出ないよう少し大きく
      const tri = t.map(v => [cx + (v[0] - cx) * 1.08, cy + (v[1] - cy) * 1.08]);
      const d = pickDepth(cx * PX, -cy * PX, tg, vol, 0.03, D - 1.0, D + 1.0, rnd);
      let fp = flatPiece(tri, d, 0.75, tg, rnd);
      if (!fp.pts.every(q => vol(q, 0))) fp = flatPiece(tri, d, 0.2, tg, rnd);
      const col = [pick[0], pick[1], pick[2]];
      prims.push({ t: 'poly', pts: fp.pts, n: fp.n, col, back: col, mode: 'glass', ux: fp.ux, uy: fp.uy });
    }
    return { prims, glass: { h: 0.95, cy: -0.1 } };
  }

  // =========================================================
  // 4) ビーズの にわ → さかな（ピンの先の まるい ビーズ）
  // =========================================================
  function buildBeads(tg, rnd) {
    const prims = [], vol = VOL.beads;
    const data = picImage('beads');
    const sp = 16.5, rowH = sp * Math.sqrt(3) / 2, rpx = 8.9;
    let row = 0;
    for (let y = -205; y <= 205; y += rowH, row++) {
      for (let x = -205 + (row & 1 ? sp / 2 : 0); x <= 205; x += sp) {
        const s = sample(data, x, y);
        if (s[3] < 128) continue;
        const ux = x * PX, uy = -y * PX;
        const d = pickDepth(ux, uy, tg, vol, 0.04, D - 1.05, D + 1.05, rnd);
        const c = camToObj(rayCam(ux, uy, d), tg);
        const col = '#' + ((1 << 24) | (s[0] << 16) | (s[1] << 8) | s[2]).toString(16).slice(1);
        prims.push({ t: 'ball', c, r: rpx * PX * d / D, col, glossy: 0, pin: [c[0], BASE_TOP, c[2]], ux, uy });
      }
    }
    return { prims };
  }

  // =========================================================
  // 5) はりがね → うさぎ（色ちがいの はりがねが 一本の 線画に なる）
  // =========================================================
  function chunkWire(pts, col, th, prims, size, ux, uy, pinTo) {
    for (let i = 0; i < pts.length - 1; i += size) {
      const seg = pts.slice(i, Math.min(pts.length, i + size + 1));
      if (seg.length < 2) break;
      prims.push({ t: 'wire', pts: seg, col, th, ux, uy });
    }
  }
  function resample(pts, spacing) {
    const out = [pts[0].slice()];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let t = spacing - carry;
      while (t <= L) { out.push([a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]); t += spacing; }
      carry = L - (t - spacing);
    }
    const last = pts[pts.length - 1];
    const ol = out[out.length - 1];
    if (Math.hypot(last[0] - ol[0], last[1] - ol[1]) > 0.5) out.push(last.slice());
    return out;
  }
  function buildWire(tg, rnd) {
    const prims = [], vol = VOL.wire;
    const strokes = PIC.rabbitStrokes();
    const TH = 7.5 * PX;
    for (const s of strokes) {
      const pts = resample(s.pts, 6);
      let len = 0; for (let i = 1; i < s.pts.length; i++) len += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
      const amp = 0.12 + 0.5 * Math.min(1, len / 500);
      const off = (rnd() - 0.5) * 1.1;
      const f1 = s.closed ? 1 + Math.floor(rnd() * 2) : 0.4 + rnd() * 0.8, f2 = s.closed ? 2 + Math.floor(rnd() * 2) : 1.3 + rnd() * 1.5;
      const p1 = rnd(), p2 = rnd();
      const obj = [];
      let mx = 0, my = 0;
      for (let i = 0; i < pts.length; i++) {
        const u = i / Math.max(1, pts.length - 1);
        let d = D + off + amp * (0.68 * Math.sin(TAU * (f1 * u + p1)) + 0.32 * Math.sin(TAU * (f2 * u + p2)));
        const ux = pts[i][0] * PX, uy = -pts[i][1] * PX;
        mx += ux; my += uy;
        let p = camToObj(rayCam(ux, uy, d), tg);
        if (!vol(p, 0)) { d = pickDepth(ux, uy, tg, vol, 0, d, d, rnd); p = camToObj(rayCam(ux, uy, d), tg); }
        obj.push(p);
      }
      mx /= pts.length; my /= pts.length;
      chunkWire(obj, s.col, TH, prims, 5, mx, my);
      // いちばん低いところから台へ、ほそい すきとおった ささえ
      let low = obj[0]; for (const q of obj) if (q[1] < low[1]) low = q;
      prims.push({ t: 'wire', pts: [low, [low[0], BASE_TOP, low[2]]], col: 'rgba(170,180,210,0.45)', th: 0.008, ux: mx, uy: my, support: 1 });
    }
    return { prims };
  }

  const BUILD = { balloon: buildBalloon, mobile: buildMobile, glass: buildGlass, beads: buildBeads, wire: buildWire };
  // 目標の角度の はんい（たて方向）。さいしょの物は よこに 回すだけで そろう。
  const ELEV_RANGE = { balloon: [12, 24], mobile: [6, 30], glass: [2, 32], beads: [4, 34], wire: [0, 32] };

  function build(kind, seed) {
    const rnd = rng(seed);
    const er = ELEV_RANGE[kind];
    const tg = { yaw: rnd() * TAU, elev: (er[0] + rnd() * (er[1] - er[0])) * DEG };
    tg.dir = viewDir(tg.yaw, tg.elev);
    const res = BUILD[kind](tg, rnd);
    const sign = rnd() < 0.5 ? -1 : 1;
    res.kind = kind;
    res.tg = tg;
    res.startYaw = tg.yaw + sign * (115 + rnd() * 100) * DEG;
    res.startElev = 18 * DEG + (rnd() - 0.5) * 6 * DEG;
    // 待っているときに 台が 通りすぎる 高さ（絵が「もう少し」で そろう くらい）
    const he = tg.elev + 9 * DEG;
    res.hintElev = he <= 40 * DEG ? he : tg.elev - 9 * DEG;
    return res;
  }

  return { D, PX, BASE_TOP, BASE_R, build, viewDir, rotY, rotX, objToCam, camToObj, hexToRgb };
})();
