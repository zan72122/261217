'use strict';
// 絵：お皿・模様・おばあちゃんの皿・山・人物・小物（すべてキャンバスのベクター描画）
window.ART = (() => {
  const { TAU, rr, circ, ell, starPath, heartPath, blobPath, cloudPath, shade, rgba, mix, rand, randi, pick, canvas, mulberry, clamp, lerp } = U;
  const OL = '#5a4652';
  const BASES = ['#ffffff', '#fff6e3', '#e6f3ff', '#ffecf2', '#eaf8ee', '#fff7cf', '#f1ebff'];
  const ACC = ['#ff8fab', '#5fb8ec', '#ffbf3f', '#6fd09a', '#a98cf0', '#ff9a62', '#f26d7d', '#4fc6c0'];
  const FOOD = ['#e0533d', '#e39a2f', '#b8742f', '#a8457c', '#ecb935', '#c76a3c', '#f07a45', '#d8574f'];

  // ---------- 小さな絵 ----------
  function flower5(g, x, y, r, c, cc, rot = 0) {
    g.fillStyle = c;
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * TAU;
      ell(g, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.36, a); g.fill();
    }
    g.fillStyle = cc; circ(g, x, y, r * 0.32); g.fill();
  }
  function sakura(g, x, y, r, rot = 0) {
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * TAU - Math.PI / 2;
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(r * 0.35, -r * 0.35, r * 0.95, -r * 0.45, r * 1.0, -r * 0.08);
      g.lineTo(r * 0.82, 0);
      g.lineTo(r * 1.0, r * 0.08);
      g.bezierCurveTo(r * 0.95, r * 0.45, r * 0.35, r * 0.35, 0, 0);
      g.fillStyle = '#ffc2d3'; g.fill();
      g.strokeStyle = '#f39ab4'; g.lineWidth = r * 0.06; g.stroke();
      g.restore();
    }
    g.fillStyle = '#ff7fa2'; circ(g, x, y, r * 0.22); g.fill();
    g.fillStyle = '#ffd34d';
    for (let i = 0; i < 5; i++) { const a = rot + (i / 5) * TAU; circ(g, x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32, r * 0.06); g.fill(); }
  }
  function leaf(g, x, y, l, a, c) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.35, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.35, 0, 0);
    g.fillStyle = c; g.fill();
    g.strokeStyle = shade(c, -0.2); g.lineWidth = l * 0.05; g.beginPath(); g.moveTo(l * 0.1, 0); g.lineTo(l * 0.85, 0); g.stroke();
    g.restore();
  }

  // ---------- ふつうのお皿の模様（ふち） ----------
  const RIMS = {
    dots(g, R, s) { g.fillStyle = s.acc; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; circ(g, Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, R * 0.055); g.fill(); } },
    band(g, R, s) { g.strokeStyle = s.acc; g.lineWidth = R * 0.08; circ(g, 0, 0, R * 0.86); g.stroke(); g.strokeStyle = s.acc2; g.lineWidth = R * 0.022; circ(g, 0, 0, R * 0.74); g.stroke(); },
    flowers(g, R, s) { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; flower5(g, Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, R * 0.09, s.acc, '#ffe27a', a); } },
    hearts(g, R, s) { g.fillStyle = s.acc; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.save(); g.translate(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82); g.rotate(a + Math.PI / 2); heartPath(g, 0, 0, R * 0.14); g.fill(); g.restore(); } },
    stars(g, R, s) { g.fillStyle = s.acc; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; starPath(g, Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, R * 0.075, R * 0.032, 5, a); g.fill(); } },
    scallop(g, R, s) { g.fillStyle = s.acc; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; circ(g, Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, R * 0.075); g.fill(); } },
    waves(g, R, s) {
      g.strokeStyle = s.acc; g.lineWidth = R * 0.035; g.lineJoin = 'round'; g.beginPath();
      for (let i = 0; i <= 160; i++) { const a = (i / 160) * TAU; const r = R * (0.83 + 0.035 * Math.sin(a * 14)); const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    },
    leaves(g, R, s) {
      g.strokeStyle = '#7cbf6a'; g.lineWidth = R * 0.02; circ(g, 0, 0, R * 0.82); g.stroke();
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; leaf(g, Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, R * 0.12, a + (i % 2 ? 0.9 : -0.9) + Math.PI / 2, '#8fd07a'); }
    },
    stripes(g, R, s) {
      g.fillStyle = s.acc;
      for (let i = 0; i < 28; i += 2) {
        const a0 = (i / 28) * TAU, a1 = ((i + 1) / 28) * TAU;
        g.beginPath(); g.arc(0, 0, R * 0.95, a0, a1); g.arc(0, 0, R * 0.7, a1, a0, true); g.closePath(); g.fill();
      }
    },
  };

  // ---------- まんなかの絵（単位：m） ----------
  const MOTIFS = {
    none() {},
    flower(g, m, s) { flower5(g, 0, 0, m * 0.85, s.acc, '#ffd84d'); },
    heart(g, m, s) { g.fillStyle = s.acc; heartPath(g, 0, m * 0.05, m * 1.5); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; ell(g, -m * 0.28, -m * 0.2, m * 0.14, m * 0.09, -0.6); g.fill(); },
    star(g, m) { g.fillStyle = '#ffcf3f'; starPath(g, 0, 0, m * 0.8, m * 0.36, 5, -Math.PI / 2); g.fill(); g.strokeStyle = '#e8a91a'; g.lineWidth = m * 0.05; g.stroke(); },
    fish(g, m, s) {
      g.fillStyle = s.acc;
      g.beginPath(); g.moveTo(m * 0.45, 0); g.lineTo(m * 0.8, -m * 0.3); g.lineTo(m * 0.8, m * 0.3); g.closePath(); g.fill();
      ell(g, -m * 0.05, 0, m * 0.55, m * 0.34); g.fill();
      g.fillStyle = '#fff'; circ(g, -m * 0.32, -m * 0.06, m * 0.1); g.fill(); g.fillStyle = OL; circ(g, -m * 0.32, -m * 0.06, m * 0.05); g.fill();
      g.fillStyle = 'rgba(255,255,255,.7)'; circ(g, -m * 0.75, -m * 0.4, m * 0.07); g.fill(); circ(g, -m * 0.9, -m * 0.62, m * 0.05); g.fill();
    },
    strawberry(g, m) {
      g.fillStyle = '#f2536b'; g.beginPath(); g.moveTo(0, m * 0.75);
      g.bezierCurveTo(-m * 0.75, m * 0.2, -m * 0.6, -m * 0.5, 0, -m * 0.42); g.bezierCurveTo(m * 0.6, -m * 0.5, m * 0.75, m * 0.2, 0, m * 0.75); g.fill();
      g.fillStyle = '#ffe58a'; for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * m * 0.26, y = (Math.floor(i / 3) - 0.5) * m * 0.3; ell(g, x, y, m * 0.04, m * 0.06); g.fill(); }
      g.fillStyle = '#5cb85c'; starPath(g, 0, -m * 0.45, m * 0.3, m * 0.12, 5, -Math.PI / 2); g.fill();
    },
    cat(g, m) {
      g.fillStyle = '#ffd9a8'; g.beginPath(); g.moveTo(-m * 0.62, -m * 0.15); g.lineTo(-m * 0.5, -m * 0.8); g.lineTo(-m * 0.12, -m * 0.5); g.lineTo(m * 0.12, -m * 0.5); g.lineTo(m * 0.5, -m * 0.8); g.lineTo(m * 0.62, -m * 0.15); g.fill();
      ell(g, 0, 0.05 * m, m * 0.66, m * 0.55); g.fill();
      g.fillStyle = OL; circ(g, -m * 0.25, -m * 0.02, m * 0.07); g.fill(); circ(g, m * 0.25, -m * 0.02, m * 0.07); g.fill();
      g.fillStyle = '#ff8fa3'; circ(g, 0, m * 0.15, m * 0.06); g.fill();
      g.strokeStyle = OL; g.lineWidth = m * 0.03;
      for (const sx of [-1, 1]) for (const dy of [0.12, 0.24]) { g.beginPath(); g.moveTo(sx * m * 0.3, m * 0.2); g.lineTo(sx * m * 0.75, m * dy); g.stroke(); }
    },
    bunny(g, m) {
      g.fillStyle = '#ffffff'; g.strokeStyle = '#e6c6d3'; g.lineWidth = m * 0.04;
      ell(g, -m * 0.22, -m * 0.55, m * 0.13, m * 0.4, -0.15); g.fill(); g.stroke();
      ell(g, m * 0.22, -m * 0.55, m * 0.13, m * 0.4, 0.15); g.fill(); g.stroke();
      ell(g, 0, m * 0.15, m * 0.55, m * 0.48); g.fill(); g.stroke();
      g.fillStyle = '#ffb3c6'; ell(g, -m * 0.22, -m * 0.55, m * 0.06, m * 0.28, -0.15); g.fill(); ell(g, m * 0.22, -m * 0.55, m * 0.06, m * 0.28, 0.15); g.fill();
      g.fillStyle = OL; circ(g, -m * 0.18, m * 0.08, m * 0.06); g.fill(); circ(g, m * 0.18, m * 0.08, m * 0.06); g.fill();
      g.fillStyle = '#ff8fa3'; circ(g, 0, m * 0.22, m * 0.05); g.fill();
    },
    sun(g, m) {
      g.strokeStyle = '#ffb02e'; g.lineWidth = m * 0.1; g.lineCap = 'round';
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * m * 0.55, Math.sin(a) * m * 0.55); g.lineTo(Math.cos(a) * m * 0.82, Math.sin(a) * m * 0.82); g.stroke(); }
      g.fillStyle = '#ffd23f'; circ(g, 0, 0, m * 0.42); g.fill();
      g.fillStyle = OL; circ(g, -m * 0.14, -m * 0.05, m * 0.05); g.fill(); circ(g, m * 0.14, -m * 0.05, m * 0.05); g.fill();
      g.strokeStyle = OL; g.lineWidth = m * 0.04; g.beginPath(); g.arc(0, m * 0.06, m * 0.15, 0.2, Math.PI - 0.2); g.stroke();
    },
    apple(g, m) {
      g.fillStyle = '#f0525e'; g.beginPath(); g.moveTo(0, -m * 0.38);
      g.bezierCurveTo(-m * 0.9, -m * 0.75, -m * 0.85, m * 0.75, 0, m * 0.6); g.bezierCurveTo(m * 0.85, m * 0.75, m * 0.9, -m * 0.75, 0, -m * 0.38); g.fill();
      g.strokeStyle = '#8a5a3c'; g.lineWidth = m * 0.07; g.beginPath(); g.moveTo(0, -m * 0.35); g.lineTo(m * 0.05, -m * 0.65); g.stroke();
      leaf(g, m * 0.06, -m * 0.55, m * 0.38, -0.5, '#6cc36c');
      g.fillStyle = 'rgba(255,255,255,.5)'; ell(g, -m * 0.3, -m * 0.12, m * 0.1, m * 0.16, 0.3); g.fill();
    },
    chick(g, m) {
      g.fillStyle = '#ffd84d'; circ(g, 0, m * 0.15, m * 0.55); g.fill(); circ(g, m * 0.05, -m * 0.38, m * 0.36); g.fill();
      g.fillStyle = '#ff9a3c'; g.beginPath(); g.moveTo(m * 0.36, -m * 0.4); g.lineTo(m * 0.62, -m * 0.32); g.lineTo(m * 0.36, -m * 0.24); g.fill();
      g.fillStyle = OL; circ(g, m * 0.15, -m * 0.45, m * 0.06); g.fill();
      g.fillStyle = '#ffc531'; ell(g, -m * 0.15, m * 0.2, m * 0.28, m * 0.18, -0.4); g.fill();
    },
    cherry(g, m) {
      g.strokeStyle = '#6a9a3a'; g.lineWidth = m * 0.06; g.beginPath(); g.moveTo(-m * 0.3, m * 0.25); g.quadraticCurveTo(-m * 0.1, -m * 0.4, m * 0.15, -m * 0.65); g.moveTo(m * 0.3, m * 0.3); g.quadraticCurveTo(m * 0.25, -m * 0.3, m * 0.15, -m * 0.65); g.stroke();
      leaf(g, m * 0.15, -m * 0.65, m * 0.4, -0.3, '#7cc36c');
      g.fillStyle = '#e8364f'; circ(g, -m * 0.32, m * 0.38, m * 0.28); g.fill(); circ(g, m * 0.32, m * 0.42, m * 0.28); g.fill();
      g.fillStyle = 'rgba(255,255,255,.6)'; circ(g, -m * 0.4, m * 0.3, m * 0.07); g.fill(); circ(g, m * 0.24, m * 0.34, m * 0.07); g.fill();
    },
    bear(g, m) {
      g.fillStyle = '#c98f5d'; circ(g, -m * 0.45, -m * 0.45, m * 0.22); g.fill(); circ(g, m * 0.45, -m * 0.45, m * 0.22); g.fill(); circ(g, 0, 0, m * 0.6); g.fill();
      g.fillStyle = '#f2d2b0'; ell(g, 0, m * 0.2, m * 0.26, m * 0.2); g.fill();
      g.fillStyle = OL; circ(g, -m * 0.22, -m * 0.08, m * 0.06); g.fill(); circ(g, m * 0.22, -m * 0.08, m * 0.06); g.fill(); ell(g, 0, m * 0.12, m * 0.08, m * 0.06); g.fill();
    },
    clouds(g, m) {
      const cols = ['#ff7b7b', '#ffb35c', '#ffe066', '#7ed67e', '#6cb8f0'];
      g.lineWidth = m * 0.1; g.lineCap = 'round';
      cols.forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.arc(0, m * 0.35, m * (0.75 - i * 0.1), Math.PI, TAU); g.stroke(); });
      g.fillStyle = '#ffffff'; cloudPath(g, -m * 0.62, m * 0.38, m * 0.55, m * 0.4); g.fill(); cloudPath(g, m * 0.62, m * 0.38, m * 0.55, m * 0.4); g.fill();
    },
  };
  const RIM_KEYS = Object.keys(RIMS), MOTIF_KEYS = Object.keys(MOTIFS);

  function randomSpec() {
    const base = pick(BASES);
    let acc = pick(ACC), acc2 = pick(ACC);
    if (acc2 === acc) acc2 = ACC[(ACC.indexOf(acc) + 3) % ACC.length];
    return { base, acc, acc2, rim: pick(RIM_KEYS), motif: Math.random() < 0.15 ? 'none' : pick(MOTIF_KEYS.slice(1)), rainbow: Math.random() < 0.06 };
  }

  // ---------- おばあちゃんの大切なお皿 10枚 ----------
  function goldRim(g, R) {
    const gr = g.createLinearGradient(-R, -R, R, R);
    gr.addColorStop(0, '#fff1a8'); gr.addColorStop(0.35, '#f2c14e'); gr.addColorStop(0.6, '#fff0a0'); gr.addColorStop(1, '#d9a21f');
    g.strokeStyle = gr; g.lineWidth = R * 0.075; circ(g, 0, 0, R * 0.955); g.stroke();
    g.lineWidth = R * 0.02; circ(g, 0, 0, R * 0.68); g.stroke();
    g.fillStyle = '#f2c14e';
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; circ(g, Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82, R * (i % 2 ? 0.018 : 0.03)); g.fill(); }
  }
  const GP = [
    { base: '#fff4f7', notes: [12, 14, 16, 19, 16, 14, 12], draw(g, R) { // さくら
      g.strokeStyle = '#8a5a3c'; g.lineWidth = R * 0.05; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-R * 0.62, R * 0.4); g.quadraticCurveTo(-R * 0.1, R * 0.05, R * 0.5, -R * 0.38); g.moveTo(-R * 0.1, R * 0.12); g.quadraticCurveTo(R * 0.05, R * 0.3, R * 0.35, R * 0.32); g.stroke();
      [[-0.42, 0.22, 0.17], [-0.05, -0.05, 0.2], [0.33, -0.25, 0.16], [0.3, 0.3, 0.14], [0.05, 0.36, 0.11], [-0.3, -0.25, 0.12]].forEach(([x, y, r], i) => sakura(g, x * R, y * R, r * R, i * 0.5));
      g.fillStyle = '#ffc2d3'; [[0.45, 0.05], [-0.15, -0.45], [-0.5, -0.05], [0.15, 0.52]].forEach(([x, y], i) => { ell(g, x * R, y * R, R * 0.04, R * 0.025, i); g.fill(); });
    } },
    { base: '#e9f7ff', notes: [7, 9, 12, 9, 7, 4, 7], draw(g, R) { // きんぎょ
      g.strokeStyle = 'rgba(110,180,230,.5)'; g.lineWidth = R * 0.015;
      [[0.3, 0.35, 0.12], [0.3, 0.35, 0.2], [-0.35, -0.3, 0.1], [-0.35, -0.3, 0.17]].forEach(([x, y, r]) => { ell(g, x * R, y * R, r * R, r * R * 0.5); g.stroke(); });
      const fish = (x, y, s, flip) => {
        g.save(); g.translate(x, y); g.scale(flip ? -s : s, s);
        g.fillStyle = 'rgba(255,140,90,.75)';
        g.beginPath(); g.moveTo(R * 0.12, 0); g.bezierCurveTo(R * 0.35, -R * 0.3, R * 0.5, -R * 0.15, R * 0.42, 0); g.bezierCurveTo(R * 0.5, R * 0.18, R * 0.35, R * 0.3, R * 0.12, 0); g.fill();
        g.fillStyle = '#ff5a36'; ell(g, 0, 0, R * 0.18, R * 0.12); g.fill();
        g.fillStyle = '#ff7f50'; g.beginPath(); g.moveTo(-R * 0.02, -R * 0.1); g.quadraticCurveTo(R * 0.06, -R * 0.22, R * 0.12, -R * 0.08); g.fill();
        g.fillStyle = '#fff'; circ(g, -R * 0.1, -R * 0.02, R * 0.035); g.fill(); g.fillStyle = OL; circ(g, -R * 0.11, -R * 0.02, R * 0.018); g.fill();
        g.restore();
      };
      fish(-R * 0.15, -R * 0.12, 1, false); fish(R * 0.18, R * 0.22, 0.8, true);
      g.strokeStyle = 'rgba(120,190,235,.9)'; g.lineWidth = R * 0.012; [[-0.4, -0.3, 0.03], [-0.45, -0.4, 0.022], [-0.38, -0.47, 0.016]].forEach(([x, y, r]) => { circ(g, x * R, y * R, r * R); g.stroke(); });
    } },
    { base: '#324a80', notes: [9, 12, 14, 16, 14, 12, 9], draw(g, R) { // うさぎとおつきさま
      g.fillStyle = '#26386a'; circ(g, 0, 0, R * 0.64); g.fill();
      g.fillStyle = '#fff6b0'; [[-0.4, -0.35], [0.45, 0.05], [-0.1, -0.5], [0.2, 0.45], [-0.5, 0.15]].forEach(([x, y]) => { starPath(g, x * R, y * R, R * 0.035, R * 0.014, 4, 0); g.fill(); });
      const gr = g.createRadialGradient(R * 0.1, -R * 0.2, R * 0.05, R * 0.15, -R * 0.15, R * 0.34); gr.addColorStop(0, '#fffbd0'); gr.addColorStop(1, '#ffe27a');
      g.fillStyle = gr; circ(g, R * 0.15, -R * 0.15, R * 0.33); g.fill();
      g.fillStyle = '#ffffff';
      ell(g, -R * 0.18, R * 0.28, R * 0.16, R * 0.13); g.fill(); circ(g, -R * 0.06, R * 0.17, R * 0.09); g.fill();
      ell(g, -R * 0.07, R * 0.02, R * 0.035, R * 0.12, 0.25); g.fill(); ell(g, R * 0.0, R * 0.03, R * 0.035, R * 0.12, 0.55); g.fill();
      circ(g, -R * 0.33, R * 0.3, R * 0.04); g.fill();
      g.fillStyle = '#ff9ab0'; circ(g, -R * 0.03, R * 0.17, R * 0.015); g.fill();
      g.strokeStyle = '#e8d79a'; g.lineWidth = R * 0.015; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const x = R * (0.12 + i * 0.07); g.beginPath(); g.moveTo(x, R * 0.5); g.quadraticCurveTo(x + R * 0.02, R * 0.3, x + R * 0.08, R * (0.2 + (i % 2) * 0.06)); g.stroke(); }
    } },
    { base: '#fffdf2', notes: [4, 7, 12, 11, 12, 16, 12], draw(g, R) { // いちご
      leaf(g, -R * 0.05, -R * 0.05, R * 0.3, -2.4, '#7cc36c'); leaf(g, R * 0.05, -R * 0.05, R * 0.3, -0.6, '#8fd07a'); leaf(g, 0, R * 0.02, R * 0.28, 1.7, '#7cc36c');
      [[-0.25, 0.12], [0.24, 0.1], [0.0, 0.3]].forEach(([x, y]) => { g.save(); g.translate(x * R, y * R); MOTIFS.strawberry(g, R * 0.2); g.restore(); });
      flower5(g, -R * 0.3, -R * 0.3, R * 0.11, '#ffffff', '#ffd34d'); flower5(g, R * 0.32, -R * 0.28, R * 0.09, '#ffffff', '#ffd34d');
    } },
    { base: '#fff6d2', notes: [0, 4, 7, 9, 7, 4, 12], draw(g, R) { // ひまわり
      g.strokeStyle = '#5ea84e'; g.lineWidth = R * 0.05; g.beginPath(); g.moveTo(0, R * 0.12); g.lineTo(R * 0.04, R * 0.58); g.stroke();
      leaf(g, R * 0.03, R * 0.38, R * 0.28, -0.4, '#6cc36c'); leaf(g, R * 0.02, R * 0.45, R * 0.26, Math.PI + 0.4, '#7ccf6c');
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; g.fillStyle = i % 2 ? '#ffc21a' : '#ffd84d'; ell(g, Math.cos(a) * R * 0.24, -R * 0.08 + Math.sin(a) * R * 0.24, R * 0.13, R * 0.055, a); g.fill(); }
      g.fillStyle = '#8a5a2c'; circ(g, 0, -R * 0.08, R * 0.16); g.fill();
      g.fillStyle = '#6b4220'; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = Math.sqrt(i / 16) * R * 0.13; circ(g, Math.cos(a) * r, -R * 0.08 + Math.sin(a) * r, R * 0.016); g.fill(); }
    } },
    { base: '#ddf2ff', notes: [-5, 0, 4, 7, 4, 0, 2], draw(g, R) { // くじら
      g.fillStyle = '#7cc4f0';
      g.beginPath(); g.moveTo(-R * 0.6, R * 0.38);
      for (let i = 0; i <= 12; i++) { const x = -R * 0.6 + i * R * 0.1; g.quadraticCurveTo(x + R * 0.05, R * (0.3 + (i % 2) * 0.0), x + R * 0.1, R * 0.38); }
      g.lineTo(R * 0.6, R * 0.6); g.lineTo(-R * 0.6, R * 0.6); g.closePath(); g.fill();
      g.fillStyle = '#4f8fdc';
      g.beginPath(); g.moveTo(-R * 0.42, R * 0.05);
      g.bezierCurveTo(-R * 0.42, -R * 0.28, R * 0.15, -R * 0.3, R * 0.25, -R * 0.02);
      g.quadraticCurveTo(R * 0.38, -R * 0.08, R * 0.47, -R * 0.2); g.quadraticCurveTo(R * 0.44, -R * 0.02, R * 0.52, R * 0.02); g.quadraticCurveTo(R * 0.38, R * 0.03, R * 0.3, R * 0.12);
      g.bezierCurveTo(R * 0.15, R * 0.3, -R * 0.42, R * 0.3, -R * 0.42, R * 0.05); g.fill();
      g.fillStyle = '#cfe9ff'; g.beginPath(); g.moveTo(-R * 0.4, R * 0.12); g.bezierCurveTo(-R * 0.25, R * 0.28, R * 0.1, R * 0.26, R * 0.2, R * 0.12); g.bezierCurveTo(R * 0.0, R * 0.18, -R * 0.25, R * 0.18, -R * 0.4, R * 0.12); g.fill();
      g.fillStyle = OL; circ(g, -R * 0.25, R * 0.0, R * 0.03); g.fill();
      g.fillStyle = '#ff9ab0'; circ(g, -R * 0.2, R * 0.07, R * 0.03); g.fill();
      g.strokeStyle = '#7cc4f0'; g.lineWidth = R * 0.03; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-R * 0.15, -R * 0.2); g.lineTo(-R * 0.15, -R * 0.36); g.moveTo(-R * 0.15, -R * 0.36); g.quadraticCurveTo(-R * 0.25, -R * 0.48, -R * 0.33, -R * 0.38); g.moveTo(-R * 0.15, -R * 0.36); g.quadraticCurveTo(-R * 0.05, -R * 0.48, R * 0.03, -R * 0.38); g.stroke();
      g.fillStyle = '#9fd6f5'; [[-0.35, -0.33], [0.05, -0.33], [-0.15, -0.46]].forEach(([x, y]) => { circ(g, x * R, y * R, R * 0.025); g.fill(); });
    } },
    { base: '#fff0e0', notes: [12, 7, 9, 4, 7, 2, 0], draw(g, R) { // ねこ
      g.save();
      ell(g, 0, R * 0.12, R * 0.4, R * 0.26); g.fillStyle = '#ffffff'; g.fill();
      g.save(); g.clip(); g.fillStyle = '#ffab5c'; circ(g, -R * 0.25, R * 0.02, R * 0.18); g.fill(); g.fillStyle = '#5d4a44'; circ(g, R * 0.2, R * 0.25, R * 0.15); g.fill(); g.restore();
      g.strokeStyle = '#e2c9b0'; g.lineWidth = R * 0.015; ell(g, 0, R * 0.12, R * 0.4, R * 0.26); g.stroke();
      g.strokeStyle = '#ffab5c'; g.lineWidth = R * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(R * 0.38, R * 0.2); g.quadraticCurveTo(R * 0.5, R * 0.42, R * 0.1, R * 0.38); g.stroke();
      g.fillStyle = '#ffffff'; circ(g, -R * 0.28, -R * 0.08, R * 0.19); g.fill();
      g.beginPath(); g.moveTo(-R * 0.44, -R * 0.15); g.lineTo(-R * 0.42, -R * 0.36); g.lineTo(-R * 0.28, -R * 0.25); g.lineTo(-R * 0.14, -R * 0.36); g.lineTo(-R * 0.12, -R * 0.15); g.fill();
      g.fillStyle = '#ffab5c'; g.beginPath(); g.moveTo(-R * 0.28, -R * 0.25); g.lineTo(-R * 0.14, -R * 0.36); g.lineTo(-R * 0.12, -R * 0.15); g.fill();
      g.strokeStyle = OL; g.lineWidth = R * 0.015;
      g.beginPath(); g.arc(-R * 0.35, -R * 0.08, R * 0.035, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(-R * 0.21, -R * 0.08, R * 0.035, 0.2, Math.PI - 0.2); g.stroke();
      g.fillStyle = '#ff8fa3'; circ(g, -R * 0.28, -R * 0.01, R * 0.018); g.fill();
      g.restore();
      g.fillStyle = '#ff9ab8'; circ(g, R * 0.3, -R * 0.3, R * 0.13); g.fill();
      g.strokeStyle = '#ff6f9a'; g.lineWidth = R * 0.012; for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(R * 0.3, -R * 0.3, R * 0.13, -1.2 + i * 0.25, 1.2 + i * 0.25); g.stroke(); }
      g.beginPath(); g.moveTo(R * 0.2, -R * 0.2); g.quadraticCurveTo(R * 0.05, -R * 0.1, R * 0.1, R * 0.0); g.stroke();
    } },
    { base: '#eaf5ff', notes: [0, 2, 4, 7, 9, 12, 16], draw(g, R) { // にじ
      g.fillStyle = '#ffd84d'; circ(g, R * 0.35, -R * 0.32, R * 0.1); g.fill();
      g.save(); g.translate(0, R * 0.05); MOTIFS.clouds(g, R * 0.58); g.restore();
    } },
    { base: '#effbf1', notes: [16, 14, 12, 14, 16, 16, 16], draw(g, R) { // ことり
      g.strokeStyle = '#8a5a3c'; g.lineWidth = R * 0.045; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-R * 0.6, R * 0.25); g.quadraticCurveTo(0, R * 0.15, R * 0.6, R * 0.3); g.stroke();
      leaf(g, -R * 0.45, R * 0.23, R * 0.2, -0.9, '#7cc36c'); leaf(g, R * 0.35, R * 0.26, R * 0.2, -0.5, '#8fd07a'); leaf(g, R * 0.4, R * 0.28, R * 0.18, 0.6, '#7cc36c');
      flower5(g, -R * 0.25, R * 0.25, R * 0.08, '#ffb3c6', '#ffe066'); flower5(g, R * 0.5, R * 0.17, R * 0.07, '#ffffff', '#ffe066');
      g.fillStyle = '#4a8fd8'; g.beginPath(); g.moveTo(R * 0.2, R * 0.02); g.lineTo(R * 0.42, R * 0.1); g.lineTo(R * 0.36, -R * 0.02); g.fill();
      g.fillStyle = '#5aa7e8'; ell(g, R * 0.05, -R * 0.02, R * 0.2, R * 0.17); g.fill(); circ(g, -R * 0.1, -R * 0.16, R * 0.12); g.fill();
      g.fillStyle = '#ffffff'; ell(g, R * 0.0, R * 0.06, R * 0.13, R * 0.09); g.fill();
      g.fillStyle = '#ff9a3c'; g.beginPath(); g.moveTo(-R * 0.21, -R * 0.18); g.lineTo(-R * 0.3, -R * 0.14); g.lineTo(-R * 0.21, -R * 0.11); g.fill();
      g.fillStyle = OL; circ(g, -R * 0.12, -R * 0.19, R * 0.022); g.fill();
      g.fillStyle = '#3f7dc4'; ell(g, R * 0.1, -R * 0.03, R * 0.12, R * 0.07, 0.4); g.fill();
      g.fillStyle = '#ffb3c6'; circ(g, -R * 0.05, -R * 0.12, R * 0.025); g.fill();
    } },
    { base: '#fff0f6', notes: [12, 16, 19, 24, 19, 16, 24], draw(g, R) { // ばら
      leaf(g, -R * 0.1, R * 0.15, R * 0.3, 2.4, '#6cb86c'); leaf(g, R * 0.1, R * 0.15, R * 0.3, 0.7, '#7cc36c'); leaf(g, 0, R * 0.2, R * 0.3, 1.57, '#6cb86c');
      const rose = (x, y, r, c) => {
        g.fillStyle = c; circ(g, x, y, r); g.fill();
        g.strokeStyle = shade(c, -0.22); g.lineWidth = r * 0.12; g.lineCap = 'round';
        for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, y, r * (0.8 - i * 0.25), i * 1.4, i * 1.4 + 4.2); g.stroke(); }
      };
      rose(-R * 0.2, -R * 0.08, R * 0.16, '#ff6f91'); rose(R * 0.2, -R * 0.1, R * 0.15, '#ff9ab8'); rose(0, -R * 0.3, R * 0.14, '#f04f78');
      g.fillStyle = '#ffb3d0'; g.beginPath(); g.moveTo(0, R * 0.35); g.lineTo(-R * 0.22, R * 0.22); g.lineTo(-R * 0.22, R * 0.45); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0, R * 0.35); g.lineTo(R * 0.22, R * 0.22); g.lineTo(R * 0.22, R * 0.45); g.closePath(); g.fill();
      g.fillStyle = '#ff8fb8'; circ(g, 0, R * 0.34, R * 0.05); g.fill();
    } },
  ];

  // ---------- お皿（上から見た図） ----------
  function plateTop(g, R, spec) {
    g.save();
    circ(g, 0, 0, R);
    const gr = g.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R);
    gr.addColorStop(0, shade(spec.base, 0.5)); gr.addColorStop(1, shade(spec.base, -0.07));
    g.fillStyle = gr; g.fill();
    g.lineWidth = R * 0.025; g.strokeStyle = shade(spec.base, -0.28); g.stroke();
    circ(g, 0, 0, R * 0.64);
    const wg = g.createRadialGradient(R * 0.1, R * 0.12, R * 0.05, 0, 0, R * 0.64);
    wg.addColorStop(0, shade(spec.base, 0.3)); wg.addColorStop(0.85, spec.base); wg.addColorStop(1, shade(spec.base, -0.12));
    g.fillStyle = wg; g.fill();
    g.lineWidth = R * 0.012; g.strokeStyle = shade(spec.base, -0.16); g.stroke();
    if (spec.g != null) { GP[spec.g].draw(g, R); goldRim(g, R); }
    else {
      RIMS[spec.rim](g, R, spec);
      MOTIFS[spec.motif](g, R * 0.42, spec);
      if (spec.rainbow) {
        const cols = ['#ff7b7b', '#ffb35c', '#ffe066', '#7ed67e', '#6cb8f0', '#a98cf0'];
        cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = R * 0.03; circ(g, 0, 0, R * (0.97 - i * 0.03)); g.stroke(); });
      }
    }
    g.globalAlpha = 0.55; g.strokeStyle = '#fff'; g.lineWidth = R * 0.05; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, R * 0.87, Math.PI * 1.08, Math.PI * 1.36); g.stroke();
    g.globalAlpha = 0.35; g.beginPath(); g.arc(0, 0, R * 0.87, Math.PI * 1.43, Math.PI * 1.5); g.stroke();
    g.restore();
  }
  function renderPlate(spec, R) {
    const c = canvas(R * 2 + 8, R * 2 + 8);
    const g = c.getContext('2d');
    g.translate(R + 4, R + 4);
    plateTop(g, R, spec);
    return c;
  }
  // おばあちゃんの皿の小さい絵（棚・吹き出し用）
  const gSmall = [];
  function gPlateSmall(i) {
    if (!gSmall[i]) gSmall[i] = renderPlate({ g: i, base: GP[i].base }, 90);
    return gSmall[i];
  }

  // ---------- よごれ ----------
  function makeDirt(DS, kind, light) {
    const c = canvas(DS, DS), g = c.getContext('2d');
    const r = DS / 2;
    g.save(); g.translate(r, r);
    circ(g, 0, 0, r * 0.99); g.clip();
    const k = light ? 0.6 : 1;
    if (kind === 'g') {
      // 古いほこり（灰色のふわふわ）
      g.fillStyle = 'rgba(160,150,140,0.6)'; circ(g, 0, 0, r); g.fill();
      for (let i = 0; i < 70; i++) {
        const a = rand(0, TAU), d = Math.sqrt(Math.random()) * r * 0.95;
        g.fillStyle = `rgba(${randi(130, 175)},${randi(120, 160)},${randi(110, 150)},${rand(0.3, 0.6)})`;
        blobPath(g, Math.cos(a) * d, Math.sin(a) * d, r * rand(0.05, 0.14), 8, 0.35); g.fill();
      }
      for (let i = 0; i < 4; i++) {
        const a = rand(0, TAU), d = rand(0.1, 0.6) * r;
        g.fillStyle = rgba(pick(FOOD), 0.85); blobPath(g, Math.cos(a) * d, Math.sin(a) * d, r * rand(0.12, 0.2), 9, 0.3); g.fill();
      }
    } else {
      g.fillStyle = `rgba(175,140,100,${0.3 * k})`; circ(g, 0, 0, r); g.fill();
      const n = light ? randi(3, 4) : randi(5, 8);
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), d = Math.sqrt(Math.random()) * r * 0.78;
        const x = Math.cos(a) * d, y = Math.sin(a) * d, s = r * rand(0.13, 0.27);
        const c0 = pick(FOOD);
        g.fillStyle = rgba(c0, 0.9 * k); blobPath(g, x, y, s, 10, 0.32); g.fill();
        g.fillStyle = rgba(shade(c0, 0.22), 0.7 * k); blobPath(g, x - s * 0.12, y - s * 0.1, s * 0.5, 8, 0.3); g.fill();
        g.fillStyle = `rgba(255,255,255,${0.55 * k})`; ell(g, x - s * 0.35, y - s * 0.35, s * 0.14, s * 0.08, -0.6); g.fill();
        for (let j = 0; j < 6; j++) { const b = rand(0, TAU), e = s * rand(1.05, 1.6); g.fillStyle = rgba(c0, 0.8 * k); circ(g, x + Math.cos(b) * e, y + Math.sin(b) * e, s * rand(0.07, 0.16)); g.fill(); }
      }
      const sm = light ? 1 : randi(1, 3);
      for (let i = 0; i < sm; i++) {
        g.strokeStyle = rgba(pick(FOOD), 0.75 * k); g.lineWidth = r * rand(0.07, 0.12); g.lineCap = 'round';
        const a = rand(0, TAU), d = rand(0.1, 0.55) * r;
        g.beginPath(); g.arc(Math.cos(a) * d * 0.3, Math.sin(a) * d * 0.3, d, a, a + rand(1, 2.2)); g.stroke();
      }
      for (let i = 0; i < (light ? 8 : 22); i++) {
        const a = rand(0, TAU), d = Math.sqrt(Math.random()) * r * 0.9;
        g.fillStyle = pick(['#f3e3c0', '#e8cf9a', '#c98a2e', '#fff1d6']);
        ell(g, Math.cos(a) * d, Math.sin(a) * d, r * 0.025, r * 0.016, rand(0, 3)); g.fill();
      }
    }
    g.restore();
    return c;
  }

  // ---------- 横から見たお皿（山・ベルト・飛ぶとき） ----------
  function plateSide(g, x, y, w, base, dirty, rot, rnd) {
    const R = rnd || Math.random;
    const h = w * 0.3;
    g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    ell(g, 0, h * 0.2, w / 2, h / 2); g.fillStyle = shade(base, -0.2); g.fill();
    ell(g, 0, 0, w / 2, h / 2); g.fillStyle = base; g.fill();
    g.strokeStyle = shade(base, -0.32); g.lineWidth = Math.max(1, w * 0.025); g.stroke();
    ell(g, 0, h * 0.04, w * 0.31, h * 0.29); g.fillStyle = shade(base, -0.06); g.fill();
    if (dirty) {
      g.save(); ell(g, 0, 0, w / 2, h / 2); g.clip();
      const n = 1 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) { g.fillStyle = rgba(FOOD[Math.floor(R() * FOOD.length)], 0.85); ell(g, (R() - 0.5) * w * 0.6, (R() - 0.5) * h * 0.5, w * (0.08 + R() * 0.12), h * (0.12 + R() * 0.15)); g.fill(); }
      g.restore();
    } else {
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = Math.max(1, w * 0.03); g.beginPath(); g.ellipse(0, 0, w * 0.42, h * 0.36, 0, Math.PI * 1.1, Math.PI * 1.4); g.stroke();
    }
    g.restore();
  }
  function bowlSide(g, x, y, w, base, dirty, rot, rnd) {
    const R = rnd || Math.random;
    g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    g.beginPath(); g.moveTo(-w / 2, 0); g.quadraticCurveTo(-w * 0.45, w * 0.42, 0, w * 0.42); g.quadraticCurveTo(w * 0.45, w * 0.42, w / 2, 0); g.closePath();
    g.fillStyle = base; g.fill(); g.strokeStyle = shade(base, -0.32); g.lineWidth = Math.max(1, w * 0.025); g.stroke();
    g.fillStyle = shade(base, -0.12); g.fillRect(-w * 0.2, w * 0.38, w * 0.4, w * 0.07);
    ell(g, 0, 0, w / 2, w * 0.12); g.fillStyle = shade(base, -0.1); g.fill(); g.stroke();
    g.strokeStyle = ACC[Math.floor(R() * ACC.length)]; g.lineWidth = w * 0.05; g.beginPath(); g.moveTo(-w * 0.44, w * 0.12); g.quadraticCurveTo(0, w * 0.22, w * 0.44, w * 0.12); g.stroke();
    if (dirty) { g.fillStyle = rgba(FOOD[Math.floor(R() * FOOD.length)], 0.9); ell(g, 0, 0, w * 0.3, w * 0.07); g.fill(); }
    g.restore();
  }
  function cupSide(g, x, y, w, base, dirty, rot) {
    g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    g.strokeStyle = shade(base, -0.32); g.lineWidth = Math.max(1, w * 0.08);
    g.beginPath(); g.arc(w * 0.42, w * 0.25, w * 0.18, -1.3, 1.3); g.stroke();
    rr(g, -w * 0.38, -w * 0.1, w * 0.76, w * 0.7, w * 0.12); g.fillStyle = base; g.fill(); g.lineWidth = Math.max(1, w * 0.04); g.stroke();
    ell(g, 0, -w * 0.1, w * 0.38, w * 0.1); g.fillStyle = dirty ? '#8a5a3c' : shade(base, -0.1); g.fill(); g.stroke();
    g.restore();
  }

  // 山のテクスチャ（汚れた山・ピカピカの山）
  function mountainTexture(w, h, scale, dirty, seed) {
    const c = canvas(w * scale, h * scale), g = c.getContext('2d');
    g.scale(scale, scale);
    const R = mulberry(seed);
    g.fillStyle = dirty ? '#d9c7b0' : '#eef6ff'; g.fillRect(0, 0, w, h);
    const rows = [];
    for (let y = -10; y < h + 20; y += 17) rows.push(y);
    for (const y of rows) {
      for (let x = -40 + R() * 40; x < w + 40; x += 46 + R() * 26) {
        const base = dirty ? mix(BASES[Math.floor(R() * BASES.length)], '#d8c4a8', 0.35) : (R() < 0.5 ? BASES[Math.floor(R() * BASES.length)] : mix(ACC[Math.floor(R() * ACC.length)], '#ffffff', 0.55));
        const t = R();
        const yy = y + (R() - 0.5) * 8, rot = (R() - 0.5) * 0.35;
        if (t < 0.1) bowlSide(g, x, yy - 8, 46 + R() * 14, base, dirty, rot, R);
        else if (t < 0.16) cupSide(g, x, yy - 10, 30 + R() * 8, base, dirty, rot);
        else plateSide(g, x, yy, 58 + R() * 26, base, dirty, rot, R);
      }
    }
    return c;
  }

  // ---------- 部品のアイコン ----------
  const PART_COLS = ['#c9d3da', '#f2c14e', '#e59866', '#ff8fb1', '#7cc8f0'];
  function partIcon(g, type, x, y, s, col) {
    g.save(); g.translate(x, y);
    const c = col || PART_COLS[type % PART_COLS.length];
    g.fillStyle = c; g.strokeStyle = shade(c, -0.4); g.lineWidth = s * 0.08; g.lineJoin = 'round';
    if (type === 0) { // 歯車
      g.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; const r = i % 2 ? s * 0.38 : s * 0.5; const a2 = a + TAU / 32; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); }
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = shade(c, -0.25); circ(g, 0, 0, s * 0.14); g.fill();
    } else if (type === 1) { // ボルト
      rr(g, -s * 0.1, -s * 0.15, s * 0.2, s * 0.62, s * 0.05); g.fill(); g.stroke();
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.lineTo(Math.cos(a) * s * 0.3, -s * 0.3 + Math.sin(a) * s * 0.16); } g.closePath(); g.fill(); g.stroke();
    } else if (type === 2) { // ばね
      g.lineWidth = s * 0.12; g.strokeStyle = c; g.lineCap = 'round';
      g.beginPath(); for (let i = 0; i <= 8; i++) { const yy = -s * 0.45 + (i / 8) * s * 0.9; g.lineTo((i % 2 ? 1 : -1) * s * 0.28, yy); } g.stroke();
      g.lineWidth = s * 0.04; g.strokeStyle = shade(c, -0.4); g.stroke();
    } else if (type === 3) { // ナット
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; g.lineTo(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45); } g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(80,70,80,.55)'; circ(g, 0, 0, s * 0.18); g.fill();
    } else { // パイプ
      g.lineWidth = s * 0.26; g.strokeStyle = shade(c, -0.4); g.lineCap = 'round';
      g.beginPath(); g.moveTo(-s * 0.35, -s * 0.3); g.lineTo(-s * 0.35, s * 0.2); g.quadraticCurveTo(-s * 0.35, s * 0.35, -s * 0.1, s * 0.35); g.lineTo(s * 0.4, s * 0.35); g.stroke();
      g.lineWidth = s * 0.17; g.strokeStyle = c; g.stroke();
    }
    g.restore();
  }

  // ---------- おばあちゃん ----------
  function grandma(g, x, y, st) {
    // x,y = 顔の中心
    const t = st.t;
    const sway = Math.sin(t * 1.3) * 3 * (1 - st.sleep * 0.5);
    const cheer = st.cheer, sleep = st.sleep, sur = st.surprise;
    g.save(); g.translate(x + sway * 0.4, y);
    const tilt = Math.sin(t * 1.3) * 0.03 + sleep * 0.12 + st.look * 0.04;
    // 体
    g.save();
    g.fillStyle = '#9b8ad6'; g.strokeStyle = OL; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-70, 140); g.quadraticCurveTo(-72, 58, -30, 48); g.lineTo(30, 48); g.quadraticCurveTo(72, 58, 70, 140); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd9e4'; g.beginPath(); g.moveTo(-36, 140); g.lineTo(-30, 70); g.quadraticCurveTo(0, 62, 30, 70); g.lineTo(36, 140); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ff9ab8'; heartPath(g, 0, 98, 22); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-22, 50); g.lineTo(0, 66); g.lineTo(22, 50); g.lineTo(0, 56); g.closePath(); g.fill();
    // 腕
    const armUp = cheer;
    for (const sx of [-1, 1]) {
      const shX = sx * 52, shY = 66;
      const hx = lerp(sx * 40, sx * 70, armUp) + (sur ? -sx * 22 * sur : 0), hy = lerp(92, -40, armUp) + (sur ? -70 * sur : 0);
      g.strokeStyle = OL; g.lineWidth = 22; g.lineCap = 'round';
      g.beginPath(); g.moveTo(shX, shY); g.quadraticCurveTo(sx * 76, lerp(90, 20, armUp), hx, hy); g.stroke();
      g.strokeStyle = '#9b8ad6'; g.lineWidth = 16; g.stroke();
      g.fillStyle = '#f8d6bf'; g.strokeStyle = OL; g.lineWidth = 2.5; circ(g, hx, hy, 11); g.fill(); g.stroke();
    }
    g.restore();
    // 頭
    g.rotate(tilt);
    g.fillStyle = '#eef0f6'; g.strokeStyle = OL; g.lineWidth = 3;
    circ(g, 0, -58, 22); g.fill(); g.stroke();
    g.fillStyle = '#ff8fb1'; rr(g, -18, -52, 36, 8, 4); g.fill();
    g.fillStyle = '#f8d6bf'; circ(g, 0, 0, 46); g.fill(); g.stroke();
    g.fillStyle = '#eef0f6';
    g.beginPath(); g.arc(0, -4, 48, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(30, -30, 0, -28); g.quadraticCurveTo(-30, -30, -47, -10); g.closePath(); g.fill(); g.stroke();
    // 目
    const lx = st.look * 4;
    const eyeY = 2;
    g.strokeStyle = OL; g.fillStyle = OL; g.lineWidth = 3; g.lineCap = 'round';
    const happy = Math.max(cheer, sleep, st.happy || 0);
    for (const sx of [-1, 1]) {
      const ex = sx * 17 + lx;
      if (happy > 0.4 || st.blink) { g.beginPath(); g.arc(ex, eyeY + 3, 6, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
      else if (sur > 0.3) { circ(g, ex, eyeY, 5.5); g.fill(); }
      else { circ(g, ex, eyeY, 4); g.fill(); g.fillStyle = '#fff'; circ(g, ex + 1.2, eyeY - 1.4, 1.3); g.fill(); g.fillStyle = OL; }
    }
    // めがね
    g.strokeStyle = '#a07a5a'; g.lineWidth = 2.5;
    circ(g, -17, eyeY, 13); g.stroke(); circ(g, 17, eyeY, 13); g.stroke();
    g.beginPath(); g.moveTo(-4, eyeY - 1); g.lineTo(4, eyeY - 1); g.stroke();
    // ほっぺ
    g.fillStyle = 'rgba(255,140,160,.45)'; circ(g, -28, 18, 8); g.fill(); circ(g, 28, 18, 8); g.fill();
    // 口
    g.strokeStyle = OL; g.lineWidth = 3;
    if (cheer > 0.5 || sur > 0.5) { g.fillStyle = '#d8606f'; ell(g, 0, 24, 8, 7 + sur * 2); g.fill(); g.stroke(); }
    else { g.beginPath(); g.arc(0, 17, 9, 0.35, Math.PI - 0.35); g.stroke(); }
    g.restore();
  }

  // ---------- 指のヒント ----------
  function hand(g, x, y, s, press) {
    g.save(); g.translate(x, y); g.scale(s * (press ? 0.9 : 1), s * (press ? 0.9 : 1)); g.rotate(-0.35);
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#6d6a80'; g.lineWidth = 3.5; g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(-9, 0); g.quadraticCurveTo(-9, -10, 0, -10); g.quadraticCurveTo(9, -10, 9, 0);
    g.lineTo(9, 34); g.quadraticCurveTo(14, 28, 22, 30); g.quadraticCurveTo(30, 32, 30, 40);
    g.quadraticCurveTo(36, 36, 42, 40); g.quadraticCurveTo(48, 44, 46, 52);
    g.quadraticCurveTo(52, 52, 54, 60); g.lineTo(52, 84); g.quadraticCurveTo(48, 104, 26, 106);
    g.lineTo(6, 106); g.quadraticCurveTo(-12, 104, -18, 86); g.lineTo(-30, 58);
    g.quadraticCurveTo(-34, 46, -24, 44); g.quadraticCurveTo(-16, 44, -9, 56); g.closePath();
    g.fill(); g.shadowColor = 'transparent'; g.stroke();
    g.restore();
  }

  // ---------- スポンジ ----------
  function sponge(g, x, y, ang, sq, col) {
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(1 + sq * 0.12, 1 - sq * 0.12);
    g.fillStyle = 'rgba(0,0,0,.15)'; rr(g, -48, -26, 100, 66, 16); g.fill();
    g.fillStyle = col || '#ffd84d'; g.strokeStyle = OL; g.lineWidth = 3; rr(g, -52, -34, 104, 64, 16); g.fill(); g.stroke();
    g.fillStyle = '#5fc28a'; rr(g, -52, -34, 104, 20, 10); g.fill(); g.stroke();
    g.fillStyle = 'rgba(200,150,40,.35)';
    [[-30, 0], [-12, 14], [8, 4], [26, 16], [36, -2], [-38, 18], [14, 22]].forEach(([px, py]) => { circ(g, px, py, 3.2); g.fill(); });
    g.restore();
  }

  // ---------- ペンキ缶 ----------
  function paintCan(g, x, y, col, s, t) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = OL; g.lineWidth = 3;
    g.beginPath(); g.arc(0, -40, 34, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.fillStyle = '#d9e1e8'; rr(g, -38, -36, 76, 76, 12); g.fill(); g.stroke();
    g.fillStyle = col; rr(g, -38, -12, 76, 30, 4); g.fill();
    ell(g, 0, -36, 38, 10); g.fillStyle = shade(col, -0.05); g.fill(); g.stroke();
    g.fillStyle = col; g.beginPath(); g.moveTo(20, -32); g.quadraticCurveTo(28, -10 + Math.sin(t * 3) * 3, 24, 0); g.quadraticCurveTo(20, -10, 14, -30); g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; rr(g, -30, -28, 10, 60, 5); g.fill();
    g.restore();
  }

  return { OL, BASES, ACC, FOOD, GP, randomSpec, plateTop, renderPlate, gPlateSmall, makeDirt, plateSide, bowlSide, cupSide, mountainTexture, partIcon, grandma, hand, sponge, paintCan, flower5, sakura, leaf, MOTIFS };
})();
