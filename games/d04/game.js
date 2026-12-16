'use strict';
/*
 * d04 こんせん でんわ ― うごき
 *
 * ・まわりの 8 まいの え（ひよこ・ぶた・やかん・あひる・いぬ・ねこ・うし・かえる）。
 *   ダイヤルの あなは それぞれの えの まっすぐ うちがわに ある。
 * ・あな（または え）を ゆびで つかんで ダイヤルを まわし、ほかの えの ところで はなすと
 *   2 まいが コードで つながり、こえが いれかわる（ねこ→ピーッ、やかん→ニャー）。
 * ・つながりの なかまは いつも「じぶんの こえ じゃない」（かんぜん いれかわり）。
 *   ちがう なかまどうしを つなぐと なかまが ふえ、いれかわる あいても ふえる。
 *   おなじ なかまどうしを つなぐと なかまの なかで こえが まぜなおされる。
 * ・じゅわきを タップすると ぜんぶ もとどおり。
 * ・せいかいも てんすうも ない。
 */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('stage');
  const $ = (id) => document.getElementById(id);
  const mk = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const now = () => performance.now() / 1000;
  const D2R = Math.PI / 180;
  const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const backOut = (x) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const f1 = (v) => Math.round(v * 10) / 10;
  // おなじ あたいなら かきかえない（iPad の でんちに やさしく）
  const setA = (e, k, v) => {
    const c = e.__a || (e.__a = {});
    const sv = String(v);
    if (c[k] !== sv) { c[k] = sv; e.setAttribute(k, sv); }
  };
  const delA = (e, k) => { const c = e.__a || (e.__a = {}); if (c[k] !== null) { c[k] = null; e.removeAttribute(k); } };

  /* ---------- ばしょ ---------- */
  const CX = 683, CY = 580;
  const R_WHEEL = 232, R_HOLE = 168, HOLE_R = 42, R_CARD = 92;
  const ORDER = ['chick', 'pig', 'kettle', 'duck', 'dog', 'cat', 'cow', 'frog'];
  const ANG = [-36, 0, 36, 72, 108, 144, 180, 216];
  const RHO = [470, 520, 470, 345, 345, 470, 520, 470];
  const N = ORDER.length;
  const IDX = {}; ORDER.forEach((id, i) => { IDX[id] = i; });
  const RING_ORDER = [7, 0, 1, 2, 3, 4, 5, 6]; // ひだりうえから とけいまわり
  const IDLE_SEC = 9;

  const L = {
    cords: $('cords'), plate: $('plate'), wheel: $('wheel'), drag: $('dragcord'), pics: $('pics'),
    fx: $('fx'), hand: $('hand'), overlay: $('overlay'), ovRing: $('ovRing'),
    shake: $('phoneShake'), handset: $('handset'), eyeL: $('fEyeL'), eyeR: $('fEyeR'), mouth: $('fMouth'),
  };

  const P = ORDER.map((id, i) => {
    const a = ANG[i] * D2R;
    return {
      id, i, def: ART.CH[id],
      x: CX + RHO[i] * Math.cos(a), y: CY + RHO[i] * Math.sin(a),
      hx: CX + R_HOLE * Math.cos(a), hy: CY + R_HOLE * Math.sin(a),
      bounceT: -9, startleT: -9, wiggleT: -9, talkStart: -9, talkUntil: -9,
      lift: 0, liftCur: 0, blinkAt: 1 + Math.random() * 3, trait: null, steamUntil: 0, nextSteam: 0,
      mouthOpen: false, lastTap: -9,
    };
  });

  /* ---------- じょうたい ---------- */
  let started = false;
  let voice = P.map((p) => p.i);     // voice[i] = i の えが だす こえの もちぬし
  let edges = [];                    // {i, j, key, g, path, len}
  let phi = 0;                       // ダイヤルの まわった かくど
  let wheelMode = 'rest';            // rest | drag | return | hint
  let dialG = null;
  let lastActivity = 0, idleCount = 0;
  let bigDone = false, resetting = false;
  let seqToken = 0, seqTimers = [], seqBusyUntil = 0;
  let hint = null, hintTimer = 0;
  let faceFocus = null, faceSquintUntil = 0;
  let shakeT = -9, shakeDur = 0, handsetT = -9, handsetKind = 'hop';
  let lastT = now();
  let lastPhiDrawn = null;
  let returnBucket = 0;

  /* ---------- くみたて ---------- */
  const circ = (cx, cy, r) => `M${f1(cx - r)},${f1(cy)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;

  function build() {
    // ダイヤルの したの いた（あなから ちいさな えが みえる）
    let plate = '';
    P.forEach((p) => {
      plate += `<g transform="translate(${f1(p.hx)},${f1(p.hy)}) scale(0.47)">` +
        `<circle r="80" fill="${p.def.color}"/><circle r="72" fill="${p.def.bg}"/>` +
        `<g clip-path="url(#clipCard)">${ART.charSVG(p.id)}</g></g>`;
    });
    L.plate.innerHTML = plate;

    // ゆびあなの ある まわる ぶぶん
    let d = circ(CX, CY, R_WHEEL);
    P.forEach((p) => { d += circ(p.hx, p.hy, HOLE_R); });
    L.wheel.innerHTML =
      `<path d="${d}" fill="url(#gWheel)" fill-rule="evenodd"/>` +
      `<circle cx="${CX}" cy="${CY}" r="${R_WHEEL - 4}" fill="none" stroke="rgba(255,255,255,.13)" stroke-width="3"/>` +
      P.map((p) => `<circle cx="${f1(p.hx)}" cy="${f1(p.hy)}" r="${HOLE_R}" fill="none" stroke="#5A5A64" stroke-width="4"/>`).join('') +
      P.map((p) => {
        // あなと あなの あいだの ちいさな ぽっち（まわったのが わかるように）
        const a = (ANG[p.i] + 18) * D2R;
        return `<circle cx="${f1(CX + 205 * Math.cos(a))}" cy="${f1(CY + 205 * Math.sin(a))}" r="4" fill="#3A3A44"/>`;
      }).join('') +
      `<circle cx="${CX}" cy="${CY}" r="${R_CARD + 14}" fill="none" stroke="#2E2E36" stroke-width="6"/>`;

    // え
    P.forEach((p) => {
      const g = mk('g', { transform: `translate(${f1(p.x)},${f1(p.y)})` }, L.pics);
      const pin = mk('g', {}, g);
      pin.innerHTML =
        `<circle class="hl" r="95" fill="none" stroke="${p.def.color}" stroke-width="12" opacity="0"/>` +
        '<circle cx="5" cy="9" r="80" fill="rgba(80,50,20,.17)"/>' +
        '<circle r="80" fill="#fff"/>' +
        `<circle r="71" fill="${p.def.bg}"/>` +
        `<circle r="75.5" fill="none" stroke="${p.def.color}" stroke-width="5"/>` +
        `<g clip-path="url(#clipCard)">${ART.charSVG(p.id)}</g>` +
        '<g class="trait"></g>' +
        '<path class="sweat" d="M58,-66 C52,-56 48,-50 48,-44 a10,10 0 0 0 20,0 C68,-50 64,-56 58,-66 Z" fill="#9AD8FF" stroke="#4BA3E3" stroke-width="2.5" opacity="0"/>';
      p.g = g; p.pin = pin;
      p.hl = pin.querySelector('.hl');
      p.eyes = pin.querySelector('.eyes');
      p.mc = pin.querySelector('.mc');
      p.mo = pin.querySelector('.mo');
      p.traitSlot = pin.querySelector('.trait');
      p.sweat = pin.querySelector('.sweat');
    });

    L.hand.innerHTML = ART.HAND;
  }

  /* ---------- コード ---------- */
  function cordSVG(d, stroke, extra = '') {
    return `<path d="${d}" fill="none" stroke="rgba(60,40,20,.2)" stroke-width="15" stroke-linecap="round" transform="translate(4,6)"/>` +
      `<path class="base" d="${d}" fill="none" stroke="${stroke}" stroke-width="12" stroke-linecap="round" ${extra}/>` +
      `<path d="${d}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="12" stroke-dasharray="2.5 4.5"/>` +
      `<path d="${d}" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="3.5" stroke-dasharray="2.5 4.5" transform="translate(-1.5,-2)"/>`;
  }

  // ひっぱっている コード（ドラッグ中・おてほん・つながる しゅんかん）
  function makeLooseCord() {
    const g = mk('g', { style: 'display:none' }, L.drag);
    g.innerHTML = cordSVG('M0,0', '#000') +
      '<circle class="plugO" r="17" fill="#222" stroke="#fff" stroke-width="4"/>' +
      '<circle class="plugI" r="8" fill="#fff" opacity=".85"/>';
    const paths = g.querySelectorAll('path');
    const base = g.querySelector('.base');
    const plugO = g.querySelector('.plugO'), plugI = g.querySelector('.plugI');
    return {
      g,
      show(from, hx, hy, alpha) {
        const p = P[from];
        const mx = (p.x + hx) / 2, my = (p.y + hy) / 2;
        const qx = mx + (CX - mx) * 0.18, qy = my + (CY - my) * 0.18 + 26;
        const d = `M${f1(p.x)},${f1(p.y)} Q${f1(qx)},${f1(qy)} ${f1(hx)},${f1(hy)}`;
        paths.forEach((e) => e.setAttribute('d', d));
        base.setAttribute('stroke', p.def.color);
        plugO.setAttribute('fill', p.def.color);
        plugO.setAttribute('cx', f1(hx)); plugO.setAttribute('cy', f1(hy));
        plugI.setAttribute('cx', f1(hx - 3)); plugI.setAttribute('cy', f1(hy - 3));
        g.setAttribute('opacity', alpha == null ? 1 : alpha);
        g.style.display = '';
      },
      hide() { g.style.display = 'none'; },
    };
  }
  let dragCord, flyCord;

  function edgeKey(a, b) { return a < b ? `${a}-${b}` : `${b}-${a}`; }

  function addEdge(a, b) {
    const key = edgeKey(a, b);
    if (edges.find((e) => e.key === key)) return false;
    const i = Math.min(a, b), j = Math.max(a, b), k = edges.length;
    const pa = P[i], pb = P[j];
    const sag = 130 + (k % 3) * 55;
    const c1x = pa.x + (CX - pa.x) * 0.22, c1y = pa.y + sag;
    const c2x = pb.x + (CX - pb.x) * 0.22, c2y = pb.y + sag;
    const d = `M${f1(pa.x)},${f1(pa.y)} C${f1(c1x)},${f1(c1y)} ${f1(c2x)},${f1(c2y)} ${f1(pb.x)},${f1(pb.y)}`;
    const gid = `cg${i}x${j}`;
    const g = mk('g', { opacity: 0 }, L.cords);
    g.innerHTML =
      `<defs><linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${f1(pa.x)}" y1="${f1(pa.y)}" x2="${f1(pb.x)}" y2="${f1(pb.y)}">` +
      `<stop offset=".3" stop-color="${pa.def.color}"/><stop offset=".7" stop-color="${pb.def.color}"/></linearGradient></defs>` +
      cordSVG(d, `url(#${gid})`);
    const path = g.querySelector('.base');
    const e = { i, j, key, g, path, len: path.getTotalLength() };
    edges.push(e);
    addFx({ dur: 0.4, step(q) { g.setAttribute('opacity', q); }, end() { g.setAttribute('opacity', 1); } });
    return true;
  }

  /* ---------- なかま（つながり） ---------- */
  function compIds() {
    const par = P.map((p) => p.i);
    const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    edges.forEach((e) => { par[find(e.i)] = find(e.j); });
    return P.map((p) => find(p.i));
  }
  function members(i) { const c = compIds(); return P.filter((p) => c[p.i] === c[i]).map((p) => p.i); }
  function route(from, to) {
    if (from === to) return [from];
    const adj = P.map(() => []);
    edges.forEach((e) => { adj[e.i].push(e.j); adj[e.j].push(e.i); });
    const prev = new Array(N).fill(-1); prev[from] = from;
    const q = [from];
    while (q.length) {
      const x = q.shift();
      for (const y of adj[x]) if (prev[y] < 0) { prev[y] = x; q.push(y); }
    }
    if (prev[to] < 0) return null;
    const r = [to];
    while (r[0] !== from) r.unshift(prev[r[0]]);
    return r;
  }
  function shuffle(a) { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; }

  // a と b を つなぐ。こえの いれかえを して、しゃべる じゅんばんを かえす。
  function applyConnect(a, b) {
    const before = voice.slice();
    const c = compIds();
    if (c[a] !== c[b]) {
      // ちがう なかまどうし：a と b の こえを とりかえる → ふたつの わが ひとつの わに なる
      const t = voice[a]; voice[a] = voice[b]; voice[b] = t;
    } else {
      const m = members(a);
      if (m.length >= 3) {
        // おなじ なかま：なかまの なかで ひとまわりの わを つくりなおす（だれも じぶんの こえに もどらない）
        for (let tries = 0; tries < 16; tries++) {
          const ring = shuffle(m.slice());
          const nv = voice.slice();
          ring.forEach((x, k) => { nv[x] = ring[(k + 1) % ring.length]; });
          if (nv[a] !== voice[a] || tries === 15) { voice = nv; break; }
        }
      }
    }
    addEdge(a, b);
    const list = [a, b];
    const rest = P.map((p) => p.i).filter((k) => voice[k] !== before[k] && !list.includes(k));
    rest.sort((x, y) => ((x - a + N) % N) - ((y - a + N) % N));
    return { list: list.concat(rest), size: members(a).length };
  }

  /* ---------- じかんで うごく もの ---------- */
  const fxList = [];
  function addFx(o) { o.t0 = now() + (o.delay || 0); fxList.push(o); return o; }
  function updateFx(t) {
    for (let k = fxList.length - 1; k >= 0; k--) {
      const f = fxList[k];
      if (t < f.t0) continue;
      const q = (t - f.t0) / f.dur;
      if (q >= 1) { fxList.splice(k, 1); if (f.end) f.end(); } else f.step(q, t);
    }
  }
  function later(sec, fn) {
    const tok = seqToken;
    seqTimers.push(setTimeout(() => { if (tok === seqToken) fn(); }, sec * 1000));
    seqBusyUntil = Math.max(seqBusyUntil, now() + sec + 1.0);
  }
  function cancelSeq() {
    seqToken++;
    seqTimers.forEach(clearTimeout); seqTimers = []; seqBusyUntil = 0;
  }

  /* ---------- こうか ---------- */
  function arcPath(x, y, r, a1, a2) {
    const x1 = x + r * Math.cos(a1), y1 = y + r * Math.sin(a1);
    const x2 = x + r * Math.cos(a2), y2 = y + r * Math.sin(a2);
    return `M${f1(x1)},${f1(y1)} A${f1(r)},${f1(r)} 0 0,1 ${f1(x2)},${f1(y2)}`;
  }
  function waves(p, color) {
    for (let side = 0; side < 2; side++) {
      const mid = side ? Math.PI : 0;
      for (let k = 0; k < 3; k++) {
        const path = mk('path', { fill: 'none', stroke: color, 'stroke-linecap': 'round', opacity: 0 }, L.fx);
        addFx({
          delay: k * 0.13, dur: 0.62,
          step(q) {
            const r = 90 + q * 58;
            path.setAttribute('d', arcPath(p.x, p.y, r, mid - 0.55, mid + 0.55));
            path.setAttribute('opacity', f1((1 - q) * 10) / 10);
            path.setAttribute('stroke-width', f1(10 - 6 * q));
          },
          end() { path.remove(); },
        });
      }
    }
  }
  function sparkle(x, y, colors, n = 9, dist = 120) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.4;
      const col = colors[k % colors.length];
      const s = mk('path', { d: 'M0,-14 L4,-4 L14,0 L4,4 L0,14 L-4,4 L-14,0 L-4,-4 Z', fill: col, stroke: '#fff', 'stroke-width': 2 }, L.fx);
      const dd = dist * (0.75 + Math.random() * 0.5);
      addFx({
        dur: 0.7,
        step(q) {
          const e = 1 - Math.pow(1 - q, 3);
          const sc = q < 0.3 ? q / 0.3 : 1 - (q - 0.3) / 0.7;
          s.setAttribute('transform', `translate(${f1(x + Math.cos(a) * dd * e)},${f1(y + Math.sin(a) * dd * e)}) rotate(${f1(q * 160)}) scale(${f1(sc * 10) / 10 + 0.05})`);
        },
        end() { s.remove(); },
      });
    }
  }
  function steamPuff(p) {
    const ox = (Math.random() - 0.5) * 26;
    const c = mk('circle', { r: 8, fill: '#fff', stroke: '#DDE9F2', 'stroke-width': 3, opacity: 0 }, L.fx);
    const sx = p.x + ox, sy = p.y + p.def.top - 22;
    addFx({
      dur: 0.95,
      step(q) {
        c.setAttribute('cx', f1(sx + Math.sin(q * 5 + ox) * 8));
        c.setAttribute('cy', f1(sy - q * 80));
        c.setAttribute('r', f1(8 + q * 13));
        c.setAttribute('opacity', f1((q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85) * 9) / 10);
      },
      end() { c.remove(); },
    });
  }
  // こえが コードを とおって くる ひかり
  function sendPulse(from, to, color) {
    const r = route(from, to);
    if (!r || r.length < 2) return;
    const segs = [];
    let total = 0;
    for (let k = 0; k < r.length - 1; k++) {
      const e = edges.find((x) => x.key === edgeKey(r[k], r[k + 1]));
      if (!e) return;
      segs.push({ e, rev: e.i !== r[k], s0: total });
      total += e.len;
    }
    const dot = mk('g', {}, L.cords);
    dot.innerHTML = `<circle r="20" fill="${color}" opacity=".35"/><circle r="10" fill="#fff" stroke="${color}" stroke-width="4"/>`;
    const dur = clamp(total / 1500, 0.35, 0.95);
    addFx({
      dur,
      step(q) {
        const s = q * total;
        let sg = segs[segs.length - 1];
        for (const x of segs) if (s >= x.s0 && s <= x.s0 + x.e.len) { sg = x; break; }
        const loc = clamp(s - sg.s0, 0, sg.e.len);
        const pt = sg.e.path.getPointAtLength(sg.rev ? sg.e.len - loc : loc);
        dot.setAttribute('transform', `translate(${f1(pt.x)},${f1(pt.y)})`);
      },
      end() { dot.remove(); },
    });
  }
  function cordShimmer(list) {
    edges.filter((e) => list.includes(e.i) && list.includes(e.j)).forEach((e, k) => {
      addFx({
        delay: k * 0.05, dur: 0.6,
        step(q) { e.path.setAttribute('stroke-width', f1(12 + 7 * Math.sin(q * Math.PI))); },
        end() { e.path.setAttribute('stroke-width', 12); },
      });
    });
  }
  function ringShake(sec, withSound, vol = 0.7) {
    shakeT = now(); shakeDur = sec;
    handsetT = now(); handsetKind = 'ring';
    if (withSound) Snd.fx('ring', { vol, dur: Math.min(0.9, sec) });
  }

  /* ---------- しるし（だれの こえか） ---------- */
  function showTrait(p, ownerId, until) {
    if (p.trait) { p.trait.el.remove(); p.trait = null; }
    const tr = ART.trait(ownerId, p.def);
    const g = mk('g', {}, p.traitSlot);
    g.innerHTML = tr.svg;
    p.trait = { el: g, t0: now(), until, ax: tr.ax, ay: tr.ay };
    if (tr.steam) { p.steamUntil = until; p.nextSteam = 0; }
  }
  function clearTrait(p) { if (p.trait) { p.trait.el.remove(); p.trait = null; } p.steamUntil = 0; }

  /* ---------- しゃべる ---------- */
  function speak(i) {
    const p = P[i], v = voice[i], owner = P[v];
    const t = now();
    const dur = Snd.voice(owner.id, { rate: 1 + (Math.random() - 0.5) * 0.04 });
    p.talkStart = t; p.talkUntil = t + Math.max(0.4, dur * 0.92);
    p.bounceT = t;
    waves(p, owner.def.color);
    if (v !== i) {
      showTrait(p, owner.id, p.talkUntil);
      owner.startleT = t + 0.2;        // ほんものの もちぬしが「えっ？」
      sendPulse(v, i, owner.def.color);
    } else {
      clearTrait(p);
    }
    faceFocus = { x: p.x, y: p.y, until: p.talkUntil + 0.4 };
    lastActivity = t;
    return dur;
  }
  function stepOf(i) { return Math.min(0.95, Snd.dur(ORDER[voice[i]]) * 0.82) + 0.12; }
  function speakList(list, start, maxStep) {
    let at = start;
    list.forEach((i) => {
      later(at, () => speak(i));
      at += maxStep ? Math.min(maxStep, stepOf(i)) : stepOf(i);
    });
    return at;
  }
  function tapPic(i) {
    const p = P[i], t = now();
    if (t - p.lastTap < 0.18) return;
    p.lastTap = t;
    speak(i);
  }
  function tapFace() {
    faceSquintUntil = now() + 0.7;
    ringShake(0.45, true, 0.45);
  }
  function rollCall(start, step) {
    let at = start;
    RING_ORDER.forEach((i) => { later(at, () => speak(i)); at += step; });
    return at;
  }

  /* ---------- つなぐ ---------- */
  function connectFlow(a, b, hx, hy) {
    // プラグが あなから あいての えへ とんでいく
    Snd.fx('pon', { rate: 1.2, vol: 0.5 });
    addFx({
      dur: 0.24,
      step(q) {
        const e = ease(q);
        flyCord.show(a, hx + (P[b].x - hx) * e, hy + (P[b].y - hy) * e, 1);
      },
      end() {
        flyCord.hide();
        Snd.fx('plug');
        sparkle(P[b].x, P[b].y, [P[a].def.color, P[b].def.color], 9, 120);
        P[b].bounceT = now(); P[a].bounceT = now();
        const res = applyConnect(a, b);
        let at = speakList(res.list, 0.35);
        later(at + 0.05, () => {
          const m = members(a);
          m.forEach((k) => { P[k].wiggleT = now(); });
          cordShimmer(m);
        });
        if (res.size === N && !bigDone) {
          bigDone = true;
          later(at + 0.7, bigChorus);
        }
        lastActivity = now();
      },
    });
  }
  // ぜんいん つながったら だいこんせん
  function bigChorus() {
    if (window.LYRIA) LYRIA.scene(0);
    ringShake(1.0, true, 0.8);
    let at = rollCall(1.0, 0.36);
    later(at + 0.5, () => {
      Snd.fx('kira');
      P.forEach((p) => { p.bounceT = now(); p.wiggleT = now(); });
      cordShimmer(P.map((p) => p.i));
      sparkle(CX, CY, P.map((p) => p.def.color), 16, 330);
      handsetT = now(); handsetKind = 'hop';
    });
  }

  /* ---------- じゅわき：もとどおり ---------- */
  function hangUp() {
    if (resetting) return;
    resetting = true;
    cancelSeq(); cancelHint();
    Snd.fx('gacha');
    handsetT = now(); handsetKind = 'lift';
    shakeT = now(); shakeDur = 0.3;
    const had = edges.length > 0;
    const old = edges; edges = [];
    old.forEach((e, k) => {
      addFx({ delay: k * 0.03, dur: 0.45, step(q) { e.g.setAttribute('opacity', f1((1 - q) * 10) / 10); }, end() { e.g.remove(); } });
    });
    voice = P.map((p) => p.i);
    bigDone = false;
    P.forEach((p) => { clearTrait(p); p.lift = 0; });
    setTimeout(() => {
      resetting = false;
      if (had) {
        P.forEach((p) => { p.bounceT = now(); });
        rollCall(0.1, 0.4);
      }
      lastActivity = now();
    }, 650);
  }

  /* ---------- おてほん ---------- */
  function startHint(a, b) {
    hint = { a, b, t0: now(), delta: wrap180(ANG[b] - ANG[a]), target: -1 };
    wheelMode = 'hint';
    L.hand.style.display = '';
  }
  function endHint() {
    if (!hint) return;
    if (hint.target >= 0) P[hint.target].lift = 0;
    P[hint.a].lift = 0;
    hint = null;
    L.hand.style.display = 'none';
    dragCord.hide();
    if (wheelMode === 'hint') { wheelMode = 'rest'; phi = 0; }
    lastActivity = now();
  }
  function cancelHint() { clearTimeout(hintTimer); endHint(); }
  function updateHint(t) {
    const h = hint, e = t - h.t0;
    const holeAt = (ph) => {
      const a = (ANG[h.a] + ph) * D2R;
      return [CX + R_HOLE * Math.cos(a), CY + R_HOLE * Math.sin(a)];
    };
    let ph = 0, hs = 1, ho = 1, off = 0, cordA = 0;
    if (e < 0.55) { const q = ease(e / 0.55); off = 1 - q; ho = q; }
    else if (e < 0.8) { hs = 1 - 0.12 * ((e - 0.55) / 0.25); P[h.a].lift = 1; }
    else if (e < 2.2) { hs = 0.88; ph = h.delta * ease((e - 0.8) / 1.4); cordA = 0.8; }
    else if (e < 2.55) { ph = h.delta; hs = 0.88 + 0.12 * ((e - 2.2) / 0.35); ho = 1 - (e - 2.2) / 0.35; cordA = 0.8 * (1 - (e - 2.2) / 0.35); }
    else if (e < 3.1) { ph = h.delta * (1 - (e - 2.55) / 0.55); ho = 0; P[h.a].lift = 0; }
    else { endHint(); return; }
    phi = ph;
    const [hx, hy] = holeAt(ph);
    L.hand.setAttribute('transform', `translate(${f1(hx + off * 70)},${f1(hy + off * 90)}) scale(${f1(hs * 100) / 100})`);
    L.hand.setAttribute('opacity', f1(ho * 10) / 10);
    if (cordA > 0) dragCord.show(h.a, hx, hy, cordA); else dragCord.hide();
    const tg = e > 0.8 && e < 2.55 ? targetFor(h.a, ph) : -1;
    if (tg !== h.target) {
      if (h.target >= 0) P[h.target].lift = 0;
      h.target = tg;
      if (tg >= 0) P[tg].lift = 0.7;
    }
  }
  function pickHintPair() {
    const cat = IDX.cat, kettle = IDX.kettle;
    const c = compIds();
    if (c[cat] !== c[kettle]) return [cat, kettle];
    // ゆびの うごきが よく みえるように、すこし はなれた え どうしを えらぶ
    const far = (a, b) => Math.abs(wrap180(ANG[b] - ANG[a])) >= 72;
    let pairs = [];
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b && c[a] !== c[b] && far(a, b)) pairs.push([a, b]);
    if (!pairs.length) for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b && c[a] !== c[b]) pairs.push([a, b]);
    if (pairs.length) return pairs[Math.floor(Math.random() * pairs.length)];
    const a = Math.floor(Math.random() * N);
    return [a, (a + 2 + Math.floor(Math.random() * 5)) % N];
  }
  function idleRun() {
    idleCount++;
    lastActivity = now();
    ringShake(1.0, idleCount <= 3, 0.5);
    const mark = lastActivity;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      if (lastActivity !== mark || hint || dialG || wheelMode !== 'rest' || resetting) return;
      const [a, b] = pickHintPair();
      startHint(a, b);
    }, 1100);
  }

  /* ---------- ダイヤル ---------- */
  function targetFor(from, ph) {
    const a = ANG[from] + ph;
    let best = -1, bd = 1e9;
    for (let k = 0; k < N; k++) {
      const dd = Math.abs(wrap180(ANG[k] - a));
      if (dd < bd) { bd = dd; best = k; }
    }
    return bd <= 20 && best !== from ? best : -1;
  }
  function nearestHole(a) {
    let best = -1, bd = 1e9;
    for (let k = 0; k < N; k++) {
      const dd = Math.abs(wrap180(ANG[k] - a));
      if (dd < bd) { bd = dd; best = k; }
    }
    return bd <= 26 ? best : -1;
  }
  const angOf = (q) => Math.atan2(q.y - CY, q.x - CX) / D2R;

  function beginDial(g) {
    g.started = true; dialG = g;
    if (hint) cancelHint();
    cancelSeq();
    g.phi0 = phi; g.acc = 0; g.bucket = Math.floor(phi / 15);
    wheelMode = 'drag';
    if (g.from >= 0) { P[g.from].lift = 1; P[g.from].bounceT = now(); }
    Snd.fx('tick', { vol: 0.5 });
  }
  function dialMove(g, q) {
    const a = angOf(q);
    let da = wrap180(a - g.lastA);
    g.lastA = a;
    if (Math.hypot(q.x - CX, q.y - CY) < 45) da = 0; // まんなか ちかくは むき が ふあんてい
    g.acc = clamp(g.acc + da, -345 - g.phi0, 345 - g.phi0);
    phi = g.phi0 + g.acc;
    const bk = Math.floor(phi / 15);
    if (bk !== g.bucket) { g.bucket = bk; Snd.fx('tick', { vol: 0.28 }); }
    let tg = -1;
    if (g.from >= 0) {
      // ゆびが えの うえに あれば その え、なければ あなの むきで きめる
      tg = pickPic(q.x, q.y);
      if (tg < 0 || tg === g.from) tg = targetFor(g.from, phi);
    }
    if (tg !== g.target) {
      if (g.target >= 0) P[g.target].lift = 0;
      g.target = tg;
      if (tg >= 0) {
        P[tg].lift = 1; P[tg].bounceT = now();
        Snd.fx('pon', { rate: 0.9 + tg * 0.06, vol: 0.55 });
      }
    }
  }
  function releaseDial(g, cancelled) {
    dialG = null;
    const from = g.from, tg = g.target;
    if (from >= 0) P[from].lift = 0;
    if (tg >= 0) P[tg].lift = 0;
    wheelMode = 'return';
    returnBucket = Math.floor(phi / 12);
    Snd.whirr(Math.abs(phi) / 270);
    const a = (ANG[Math.max(from, 0)] + phi) * D2R;
    const hx = CX + R_HOLE * Math.cos(a), hy = CY + R_HOLE * Math.sin(a);
    dragCord.hide();
    if (!cancelled && from >= 0 && tg >= 0 && tg !== from && !resetting) connectFlow(from, tg, hx, hy);
  }

  /* ---------- ゆび ---------- */
  const gestures = new Map();
  let ptCache = null;
  function toSvg(e) {
    if (!ptCache) ptCache = svg.createSVGPoint();
    ptCache.x = e.clientX; ptCache.y = e.clientY;
    const m = svg.getScreenCTM();
    return m ? ptCache.matrixTransform(m.inverse()) : { x: e.clientX, y: e.clientY };
  }
  function pickPic(x, y) {
    let best = -1, bd = 88;
    P.forEach((p) => { const d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = p.i; } });
    return best;
  }
  function onDown(e) {
    if (e.cancelable) e.preventDefault();
    Snd.unlock();
    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    const q = toSvg(e);
    if (!started) { gestures.set(e.pointerId, { kind: 'start' }); return; }
    lastActivity = now(); idleCount = 0; clearTimeout(hintTimer);
    if (hint) cancelHint();
    const g = { id: e.pointerId, sx: q.x, sy: q.y, kind: 'bg', from: -1, started: false, target: -1, acc: 0, lastA: angOf(q) };
    const dc = Math.hypot(q.x - CX, q.y - CY);
    const pi = pickPic(q.x, q.y);
    if (q.x > 392 && q.x < 974 && q.y > 176 && q.y < 318 && dc > R_WHEEL + 4) g.kind = 'handset';
    else if (pi >= 0) { g.kind = 'pic'; g.from = pi; }
    else if (dc < R_CARD) g.kind = 'face';
    else if (dc < R_WHEEL + 12) { g.kind = 'wheel'; g.from = nearestHole(angOf(q) - phi); }
    gestures.set(e.pointerId, g);
    // もどっている とちゅうの ダイヤルも つかめる
    if (g.kind === 'wheel' && wheelMode === 'return' && !dialG) beginDial(g);
  }
  function onMove(e) {
    const g = gestures.get(e.pointerId);
    if (!g || g.kind === 'start') return;
    const q = toSvg(e);
    if (!g.started && (g.kind === 'pic' || g.kind === 'wheel')) {
      if (Math.hypot(q.x - g.sx, q.y - g.sy) > 14 && !dialG && !resetting) beginDial(g);
    }
    if (g.started) { dialMove(g, q); lastActivity = now(); }
  }
  function onUp(e, cancelled) {
    const g = gestures.get(e.pointerId);
    gestures.delete(e.pointerId);
    try { svg.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
    if (!g) return;
    Snd.unlock();
    if (g.kind === 'start') { if (!started && !cancelled) begin(); return; }
    lastActivity = now();
    if (g.started) { releaseDial(g, cancelled); return; }
    if (cancelled) return;
    if (g.kind === 'pic') tapPic(g.from);
    else if (g.kind === 'wheel' && g.from >= 0) tapPic(g.from);
    else if (g.kind === 'face') tapFace();
    else if (g.kind === 'handset') hangUp();
  }
  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('pointermove', onMove);
  svg.addEventListener('pointerup', (e) => onUp(e, false));
  svg.addEventListener('pointercancel', (e) => onUp(e, true));
  svg.addEventListener('lostpointercapture', (e) => { if (gestures.has(e.pointerId)) onUp(e, true); });
  document.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('touchend', () => Snd.unlock(), { passive: true });
  svg.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  /* ---------- はじまり ---------- */
  function begin() {
    started = true;
    lastActivity = now();
    addFx({ dur: 0.45, step(q) { L.overlay.setAttribute('opacity', f1((1 - q) * 10) / 10); }, end() { L.overlay.style.display = 'none'; } });
    ringShake(0.9, true, 0.7);
    const at = rollCall(1.1, 0.5);
    later(at + 0.6, () => {
      lastActivity = now();
      const mark = lastActivity;
      hintTimer = setTimeout(() => {
        if (lastActivity !== mark || hint || dialG || wheelMode !== 'rest' || resetting) return;
        startHint(IDX.cat, IDX.kettle);
      }, 900);
    });
  }

  /* ---------- まいフレーム ---------- */
  function updatePics(t, dt) {
    P.forEach((p) => {
      let s = 1 + 0.012 * Math.sin(t * 2.1 + p.i * 0.8);
      const tb = t - p.bounceT;
      if (tb >= 0 && tb < 0.8) s += 0.16 * Math.exp(-5 * tb) * Math.sin(tb * 16);
      p.liftCur += (p.lift - p.liftCur) * Math.min(1, dt * 12);
      s += 0.1 * p.liftCur;
      let rot = 0, dy = 0;
      const ts = t - p.startleT;
      if (ts >= 0 && ts < 0.75) {
        rot = 10 * Math.exp(-4 * ts) * Math.sin(ts * 30);
        dy = -24 * Math.max(0, Math.sin(Math.min(ts / 0.32, 1) * Math.PI));
      }
      const tw = t - p.wiggleT;
      if (tw >= 0 && tw < 0.9) rot += 7 * Math.exp(-3 * tw) * Math.sin(tw * 20);
      const talking = t < p.talkUntil;
      if (talking) dy -= 5 * Math.abs(Math.sin((t - p.talkStart) * 15));
      setA(p.pin, 'transform', `translate(0,${f1(dy)}) rotate(${f1(rot)}) scale(${(Math.round(s * 1000) / 1000)})`);
      setA(p.hl, 'opacity', f1(p.liftCur * 10) / 10);
      // くち
      if (talking !== p.mouthOpen) {
        p.mouthOpen = talking;
        p.mc.style.display = talking ? 'none' : '';
        p.mo.style.display = talking ? '' : 'none';
      }
      if (talking) {
        const k = 0.5 + 0.5 * Math.abs(Math.sin((t - p.talkStart) * 14));
        const my = p.def.mouthY;
        p.mo.setAttribute('transform', `translate(0,${my}) scale(1,${f1(k * 100) / 100}) translate(0,${-my})`);
      }
      // め
      const ey = p.def.eyeY;
      if (ts >= 0 && ts < 0.75) {
        setA(p.eyes, 'transform', `translate(0,${ey}) scale(1.3) translate(0,${-ey})`);
        setA(p.sweat, 'opacity', f1(Math.min(1, (0.75 - ts) / 0.3) * 10) / 10);
      } else {
        setA(p.sweat, 'opacity', 0);
        if (t >= p.blinkAt) {
          if (t < p.blinkAt + 0.13) setA(p.eyes, 'transform', `translate(0,${ey}) scale(1,0.12) translate(0,${-ey})`);
          else { delA(p.eyes, 'transform'); p.blinkAt = t + 2 + Math.random() * 4; }
        } else {
          delA(p.eyes, 'transform');
        }
      }
      // しるし
      if (p.trait) {
        const tt = t - p.trait.t0;
        let k = tt < 0.22 ? backOut(Math.max(0, tt / 0.22)) : 1;
        if (t > p.trait.until) k = 1 - (t - p.trait.until) / 0.22;
        if (k <= 0) clearTrait(p);
        else p.trait.el.setAttribute('transform', `translate(${p.trait.ax},${p.trait.ay}) scale(${f1(k * 100) / 100}) translate(${-p.trait.ax},${-p.trait.ay})`);
      }
      if (t < p.steamUntil && t >= p.nextSteam) { steamPuff(p); p.nextSteam = t + 0.12; }
    });
  }

  function updatePhone(t) {
    // ゆれ
    const ts = t - shakeT;
    if (ts >= 0 && ts < shakeDur) {
      const a = 2.2 * Math.sin(ts * 55) * (1 - ts / shakeDur);
      setA(L.shake, 'transform', `rotate(${f1(a * 10) / 10} 683 842)`);
    } else delA(L.shake, 'transform');
    // じゅわき
    const th = t - handsetT;
    let hy = 0, hr = 0;
    if (handsetKind === 'ring' && th >= 0 && th < shakeDur) {
      hy = -6 * Math.abs(Math.sin(th * 40)); hr = 1.5 * Math.sin(th * 47);
    } else if (handsetKind === 'lift' && th >= 0 && th < 0.65) {
      hy = -70 * Math.sin((th / 0.65) * Math.PI); hr = -6 * Math.sin((th / 0.65) * Math.PI);
    } else if (handsetKind === 'hop' && th >= 0 && th < 0.5) {
      hy = -30 * Math.sin((th / 0.5) * Math.PI);
    }
    if (hy || hr) setA(L.handset, 'transform', `translate(0,${f1(hy)}) rotate(${f1(hr)} 683 250)`);
    else delA(L.handset, 'transform');
    // かお
    let fx = null;
    if (dialG && dialG.from >= 0) {
      const a = (ANG[dialG.from] + phi) * D2R; fx = [Math.cos(a), Math.sin(a)];
    } else if (hint) {
      const a = (ANG[hint.a] + phi) * D2R; fx = [Math.cos(a), Math.sin(a)];
    } else if (faceFocus && t < faceFocus.until) {
      const dx = faceFocus.x - CX, dy = faceFocus.y - CY, d = Math.hypot(dx, dy) || 1; fx = [dx / d, dy / d];
    } else {
      fx = [0.5 * Math.sin(t * 0.6), 0.35 * Math.sin(t * 0.83)];
    }
    let sy = 1;
    const blink = (t % 4.3) < 0.12;
    if (wheelMode === 'return' || t < faceSquintUntil) sy = 0.25;
    else if (blink) sy = 0.12;
    const ex = f1(fx[0] * 8), eyy = f1(fx[1] * 7);
    setA(L.eyeL, 'transform', `translate(${-28 + ex},${-12 + eyy}) scale(1,${sy})`);
    setA(L.eyeR, 'transform', `translate(${28 + ex},${-12 + eyy}) scale(1,${sy})`);
    const talkingAny = P.some((p) => t < p.talkUntil);
    setA(L.mouth, 'd', (wheelMode === 'return' || talkingAny) ? 'M-16,20 q16,24 32,0 Z' : 'M-16,22 q16,16 32,0');
    setA(L.mouth, 'fill', (wheelMode === 'return' || talkingAny) ? '#9E2F3F' : 'none');
  }

  function frame() {
    const t = now();
    const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
    if (wheelMode === 'return') {
      const sp = 270 * dt;
      if (Math.abs(phi) <= sp) phi = 0; else phi -= Math.sign(phi) * sp;
      const bk = Math.floor(phi / 12);
      if (bk !== returnBucket) { returnBucket = bk; Snd.fx('tick', { vol: 0.5 }); }
      if (phi === 0) wheelMode = 'rest';
    }
    if (hint) updateHint(t);
    if (dialG && dialG.from >= 0) {
      const a = (ANG[dialG.from] + phi) * D2R;
      dragCord.show(dialG.from, CX + R_HOLE * Math.cos(a), CY + R_HOLE * Math.sin(a), 1);
    }
    if (phi !== lastPhiDrawn) {
      L.wheel.setAttribute('transform', `rotate(${f1(phi)} ${CX} ${CY})`);
      lastPhiDrawn = phi;
    }
    updatePics(t, dt);
    updatePhone(t);
    updateFx(t);
    if (!started) {
      const q = (t % 1.4) / 1.4;
      L.ovRing.setAttribute('r', f1(128 + q * 60));
      L.ovRing.setAttribute('opacity', f1((1 - q) * 7) / 10);
    } else if (!resetting && wheelMode === 'rest' && !hint && !dialG && t > seqBusyUntil && t - lastActivity > IDLE_SEC) {
      idleRun();
    }
    requestAnimationFrame(frame);
  }

  build();
  dragCord = makeLooseCord();
  flyCord = makeLooseCord();
  requestAnimationFrame(frame);

  // しらべる ための て（あそびには つかわない）
  window.D04 = {
    state: () => ({ started, voice: voice.map((v) => ORDER[v]), edges: edges.map((e) => [ORDER[e.i], ORDER[e.j]]), phi, wheelMode }),
    names: ORDER.slice(),
    pos: (id) => { const p = P[IDX[id]]; return { x: p.x, y: p.y, hx: p.hx, hy: p.hy }; },
    idleNow: () => { lastActivity = now() - IDLE_SEC - 1; },
    connect: (a, b) => connectFlow(IDX[a], IDX[b], P[IDX[a]].hx, P[IDX[a]].hy),
    speak: (id) => speak(IDX[id]),
    hangUp,
  };
})();
