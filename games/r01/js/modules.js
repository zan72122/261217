'use strict';
// 自分だけの皿洗い機：10個のモジュール（手洗い→機械化→全自動）
// 座標はすべて仮想画面（1400×1000）上の絶対座標
window.MODS = (() => {
  const { TAU, rr, circ, ell, shade, clamp, lerp, starPath, cloudPath } = U;
  const OL = ART.OL;
  function pal(c) { return { main: c, dark: shade(c, -0.22), light: shade(c, 0.42), metal: '#c9d3da', metalD: '#98a6b1', ol: OL, glass: 'rgba(190,233,255,.85)', belt: '#5d6470', ghost: false }; }
  const W22 = 'rgba(255,255,255,.38)';
  const GHOST = { main: W22, dark: W22, light: W22, metal: W22, metalD: W22, ol: 'rgba(120,85,175,.8)', glass: 'rgba(255,255,255,.12)', belt: W22, ghost: true };
  const RAW = pal('#b6c0ca');
  function fs(g, P, fill, lw = 3) { g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = P.ol; g.stroke(); }
  function line(g, P, x0, y0, x1, y1, w, fill) {
    g.lineCap = 'round';
    g.strokeStyle = P.ol; g.lineWidth = w + 6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  function miniPlate(g, x, y, r, col, spin) {
    g.save(); g.translate(x, y); g.rotate(spin || 0);
    circ(g, 0, 0, r); g.fillStyle = col || '#ffffff'; g.fill(); g.strokeStyle = 'rgba(90,70,82,.6)'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#ff8fab'; g.lineWidth = r * 0.18; circ(g, 0, 0, r * 0.72); g.stroke();
    g.restore();
  }

  const L = [];

  // 0：じどうシュート（山のふもと→流し）
  L.push({
    id: 'chute', cost: 6, colors: ['#ff8fb1', '#5fc8e8', '#ffd04d'], layer: 'fg',
    A: [338, 690], B: [512, 795],
    pieces: [{ cx: 425, cy: 742, w: 230, h: 150 }, { cx: 318, cy: 676, w: 96, h: 84 }],
    homes: [[600, 510], [780, 520]], box: [270, 630, 270, 190], cans: [700, 520], emit: [318, 650],
    draw(g, P, st, show) {
      const [ax, ay] = this.A, [bx, by] = this.B;
      const ang = Math.atan2(by - ay, bx - ax), Ln = Math.hypot(bx - ax, by - ay);
      if (show(0)) {
        g.save(); g.translate((ax + bx) / 2, (ay + by) / 2); g.rotate(ang);
        rr(g, -Ln / 2 - 14, -42, Ln + 28, 84, 20); fs(g, P, P.main);
        rr(g, -Ln / 2, -29, Ln, 58, 10); fs(g, P, P.belt, 2);
        if (!P.ghost) {
          g.save(); rr(g, -Ln / 2, -29, Ln, 58, 10); g.clip();
          g.strokeStyle = '#7c8594'; g.lineWidth = 5;
          const off = (st.t * 40 * (0.4 + st.run)) % 24;
          for (let x = -Ln / 2 - 24 + off; x < Ln / 2 + 24; x += 24) { g.beginPath(); g.moveTo(x, -29); g.lineTo(x, 29); g.stroke(); }
          g.restore();
        }
        g.fillStyle = P.light;
        for (const x of [-Ln / 2 - 2, Ln / 2 + 2]) for (const y of [-35, 35]) { circ(g, x, y, 4); g.fill(); }
        g.restore();
      }
      if (show(1)) {
        g.save(); g.translate(318, 676);
        rr(g, -46, -40, 92, 80, 18); fs(g, P, P.main);
        circ(g, 0, 2, 25); fs(g, P, P.light);
        g.save(); g.translate(0, 2); g.rotate(st.t * 2.2 * (0.3 + st.run));
        g.fillStyle = P.dark; for (let i = 0; i < 6; i++) { g.save(); g.rotate((i / 6) * TAU); rr(g, -5, -23, 10, 12, 3); g.fill(); g.restore(); }
        circ(g, 0, 0, 9); g.fill(); g.restore();
        circ(g, 32, -27, 6); g.fillStyle = P.ghost ? P.main : (st.run && Math.sin(st.t * 6) > 0 ? '#7dff9a' : '#3a8a50'); g.fill(); g.strokeStyle = P.ol; g.lineWidth = 2; g.stroke();
        g.restore();
      }
    },
  });

  // 1：シャワー（よごれを先に流す）
  L.push({
    id: 'shower', cost: 10, colors: ['#7fd6a0', '#b39cf2', '#ff9f68'], layer: 'fg',
    pieces: [{ cx: 262, cy: 722, w: 76, h: 240 }, { cx: 350, cy: 630, w: 210, h: 70 }],
    homes: [[600, 500], [790, 520]], box: [220, 590, 250, 260], cans: [700, 510], emit: [420, 640],
    draw(g, P, st, show) {
      if (show(0)) {
        ell(g, 262, 836, 38, 14); fs(g, P, P.dark);
        rr(g, 251, 606, 22, 232, 9); fs(g, P, P.main);
        g.save(); g.translate(262, 748); g.rotate(st.t * 0.8 * st.run);
        circ(g, 0, 0, 19); fs(g, P, P.light);
        g.strokeStyle = P.ol; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -17); g.stroke(); }
        g.restore();
      }
      if (show(1)) {
        rr(g, 251, 604, 182, 22, 11); fs(g, P, P.main);
        circ(g, 262, 615, 15); fs(g, P, P.light);
        g.beginPath(); g.moveTo(405, 622); g.lineTo(437, 622); g.lineTo(462, 656); g.lineTo(380, 656); g.closePath(); fs(g, P, P.light);
        ell(g, 421, 656, 41, 9); fs(g, P, P.dark, 2.5);
        if (!P.ghost) { g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = -3; i <= 3; i++) { circ(g, 421 + i * 10, 656, 2); g.fill(); } }
      }
    },
  });

  // 2：おてつだいアーム（ロボットの腕が自動でこする・のびちぢみ式）
  const ARM = { sx: 988, sy: 846, rest: [928, 758] };
  L.push({
    id: 'arm', cost: 15, colors: ['#ff8fb1', '#6fb8ff', '#ffd04d'], layer: 'fg', ARM,
    pieces: [{ cx: 988, cy: 912, w: 120, h: 150 }, { cx: 958, cy: 802, w: 96, h: 120 }, { cx: 926, cy: 752, w: 96, h: 80 }],
    homes: [[590, 500], [760, 520], [930, 480]], box: [890, 690, 150, 310], cans: [720, 520], emit: [988, 846],
    restPose() { return { W: ARM.rest }; },
    draw(g, P, st, show) {
      const pose = st.pose || this.restPose();
      const [wx, wy] = pose.W;
      const dx = wx - ARM.sx, dy = wy - ARM.sy, d = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / d, uy = dy / d, sl = Math.min(d, 140);
      if (show(0)) {
        rr(g, 936, 906, 104, 74, 20); fs(g, P, P.main);
        circ(g, 958, 982, 13); fs(g, P, P.dark); circ(g, 1018, 982, 13); fs(g, P, P.dark);
        rr(g, 977, ARM.sy, 22, 64, 6); fs(g, P, P.metal);
        circ(g, 960, 940, 6); g.fillStyle = P.ghost ? P.main : (Math.sin(st.t * 5) > 0 ? '#7dff9a' : '#3a8a50'); g.fill();
        circ(g, 1016, 940, 6); g.fillStyle = P.ghost ? P.main : '#ffd84d'; g.fill();
      }
      if (show(1)) {
        line(g, P, ARM.sx, ARM.sy, wx - ux * 20, wy - uy * 20, 11, P.metal);
        line(g, P, ARM.sx, ARM.sy, ARM.sx + ux * sl, ARM.sy + uy * sl, 26, P.main);
        circ(g, ARM.sx + ux * sl, ARM.sy + uy * sl, 14); fs(g, P, P.light);
        circ(g, ARM.sx, ARM.sy, 19); fs(g, P, P.light);
        if (!P.ghost) { g.fillStyle = P.dark; circ(g, ARM.sx, ARM.sy, 6); g.fill(); }
      }
      if (show(2)) {
        const a = Math.atan2(uy, ux);
        g.save(); g.translate(wx, wy); g.rotate(a * 0.2);
        rr(g, -34, -22, 68, 44, 12); fs(g, P, P.ghost ? P.main : '#7cc8f0');
        rr(g, -34, -22, 68, 14, 7); fs(g, P, P.ghost ? P.main : '#ffd84d');
        circ(g, 0, -26, 12); fs(g, P, P.dark);
        g.restore();
      }
    },
  });

  // 3：ぽよよんトランポリン（洗えたお皿をピカピカの山へ）
  L.push({
    id: 'tramp', cost: 22, colors: ['#ff7a7a', '#6fd1c0', '#b39cf2'], layer: 'fg',
    C: [936, 664],
    pieces: [{ cx: 936, cy: 684, w: 116, h: 62 }, { cx: 936, cy: 662, w: 92, h: 36 }],
    homes: [[640, 500], [820, 520]], box: [880, 630, 112, 80], cans: [720, 510], emit: [936, 664],
    draw(g, P, st, show) {
      const [cx, cy] = this.C; const dip = (st.dip || 0) * 10;
      if (show(0)) {
        g.strokeStyle = P.ol; g.lineWidth = 9; g.lineCap = 'round';
        for (const dx of [-38, 0, 38]) { g.beginPath(); g.moveTo(cx + dx, cy + 4); g.lineTo(cx + dx * 1.15, cy + 40); g.stroke(); }
        g.strokeStyle = P.metalD; g.lineWidth = 4;
        for (const dx of [-38, 0, 38]) { g.beginPath(); g.moveTo(cx + dx, cy + 4); g.lineTo(cx + dx * 1.15, cy + 40); g.stroke(); }
        ell(g, cx, cy, 52, 19); g.lineWidth = 14; g.strokeStyle = P.ol; g.stroke(); g.lineWidth = 9; g.strokeStyle = P.main; g.stroke();
      }
      if (show(1)) {
        ell(g, cx, cy + dip * 0.5, 42, 14 + dip * 0.3); fs(g, P, P.light, 2.5);
        if (!P.ghost) { g.fillStyle = P.main; starPath(g, cx, cy + dip * 0.5, 11, 5, 5, -Math.PI / 2); g.fill(); }
      }
    },
  });

  // 4：あわあわマシン（全自動の洗い箱・ベルトつき）
  L.push({
    id: 'washer', cost: 30, colors: ['#ff8fb1', '#5fc8e8', '#ffd04d'], layer: 'mg',
    pieces: [{ cx: 642, cy: 534, w: 170, h: 132 }, { cx: 642, cy: 430, w: 196, h: 96 }, { cx: 642, cy: 527, w: 96, h: 96 }],
    homes: [[560, 300], [740, 250], [910, 310]], box: [548, 390, 190, 212], cans: [642, 300], emit: [693, 392],
    draw(g, P, st, show) {
      const bob = st.run ? Math.sin(st.t * 9) * 1.5 : 0;
      g.save(); g.translate(0, bob);
      if (show(0)) {
        rr(g, 560, 470, 165, 128, 22); fs(g, P, P.main);
        rr(g, 572, 574, 141, 18, 8); fs(g, P, P.dark, 2);
        if (!P.ghost) { [['#ff6b6b', 590], ['#ffd84d', 608], ['#7be08a', 626]].forEach(([c, x]) => { circ(g, x, 583, 5); g.fillStyle = (st.run && Math.sin(st.t * 5 + x) > 0) ? c : shade(c, -0.35); g.fill(); }); }
        g.strokeStyle = P.ol; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(700, 490 + i * 12); g.lineTo(714, 490 + i * 12); g.stroke(); }
        circ(g, 642, 527, 48); fs(g, P, P.dark);
      }
      if (show(1)) {
        rr(g, 677, 396, 32, 52, 6); fs(g, P, P.light);
        rr(g, 671, 389, 44, 15, 6); fs(g, P, P.main);
        g.beginPath(); g.moveTo(548, 480); g.quadraticCurveTo(642, 400, 737, 480); g.closePath(); fs(g, P, P.dark);
        if (!P.ghost) { g.fillStyle = P.light; for (let i = 0; i < 5; i++) { circ(g, 585 + i * 28, 470 - Math.sin((i / 4) * Math.PI) * 24, 5); g.fill(); } }
      }
      if (show(2)) {
        circ(g, 642, 527, 44); fs(g, P, P.metal);
        circ(g, 642, 527, 34); fs(g, P, P.glass, 2);
        if (!P.ghost) {
          g.save(); circ(g, 642, 527, 33); g.clip();
          g.fillStyle = 'rgba(120,200,240,.6)'; g.fillRect(605, 527 + Math.sin(st.t * 3) * 4, 80, 40);
          if (st.run) miniPlate(g, 642, 527, 20, '#fff6e3', st.t * 6);
          g.fillStyle = 'rgba(255,255,255,.85)';
          for (let i = 0; i < 6; i++) { const a = st.t * (1.5 + i * 0.3) + i; circ(g, 642 + Math.cos(a) * 22, 527 + Math.sin(a * 1.3) * 22, 3 + (i % 3)); g.fill(); }
          g.restore();
          g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.beginPath(); g.arc(642, 527, 26, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
        }
      }
      g.restore();
    },
  });

  // 5：ドームマシン（2号機）
  L.push({
    id: 'dome', cost: 45, colors: ['#b39cf2', '#7fd6a0', '#ff9f68'], layer: 'mg',
    pieces: [{ cx: 825, cy: 569, w: 166, h: 62 }, { cx: 825, cy: 494, w: 152, h: 108 }, { cx: 825, cy: 426, w: 70, h: 50 }],
    homes: [[600, 260], [770, 300], [940, 250]], box: [742, 395, 166, 206], cans: [825, 290], emit: [825, 420],
    draw(g, P, st, show) {
      if (show(1)) {
        g.beginPath(); g.ellipse(825, 545, 72, 100, 0, Math.PI, TAU); g.closePath(); fs(g, P, P.glass);
        if (!P.ghost) {
          g.save(); g.beginPath(); g.ellipse(825, 545, 70, 98, 0, Math.PI, TAU); g.closePath(); g.clip();
          g.fillStyle = 'rgba(140,210,245,.5)'; g.fillRect(750, 515 + Math.sin(st.t * 2) * 5, 150, 40);
          for (let i = 0; i < 3; i++) { const a = st.t * 2.4 * st.run + (i * TAU) / 3; ART.plateSide(g, 825 + Math.cos(a) * 40, 500 + Math.sin(a) * 26, 40, ['#fff6e3', '#e6f3ff', '#ffecf2'][i], false, Math.sin(a) * 0.5); }
          g.fillStyle = 'rgba(255,255,255,.85)';
          for (let i = 0; i < 9; i++) { const y = 540 - (((st.t * 40 + i * 37) % 100)); circ(g, 780 + ((i * 29) % 90), y, 3 + (i % 3)); g.fill(); }
          g.restore();
          g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; g.beginPath(); g.ellipse(825, 545, 56, 82, 0, Math.PI * 1.15, Math.PI * 1.4); g.stroke();
        }
      }
      if (show(0)) {
        rr(g, 745, 540, 160, 58, 18); fs(g, P, P.main);
        rr(g, 748, 532, 154, 15, 7); fs(g, P, P.light, 2.5);
        if (!P.ghost) { for (let i = 0; i < 4; i++) { circ(g, 770 + i * 36, 572, 7); g.fillStyle = Math.sin(st.t * 4 + i) > 0 ? '#fff3a0' : P.dark; g.fill(); } }
      }
      if (show(2)) {
        rr(g, 821, 428, 8, 20, 3); fs(g, P, P.metal, 2);
        g.save(); g.translate(825, 426); g.rotate(st.t * 7 * st.run);
        for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); ell(g, 0, -15, 8, 15); fs(g, P, P.dark, 2.5); }
        circ(g, 0, 0, 6); fs(g, P, P.light, 2);
        g.restore();
      }
    },
  });

  // 6：シャボンの塔（大きなシャボン玉がふわふわ）
  L.push({
    id: 'tower', cost: 65, colors: ['#6fb8ff', '#ff8fb1', '#ffd04d'], layer: 'mg', ring: [990, 318],
    pieces: [{ cx: 990, cy: 580, w: 116, h: 46 }, { cx: 990, cy: 456, w: 52, h: 220 }, { cx: 990, cy: 318, w: 96, h: 96 }],
    homes: [[700, 280], [860, 320], [1150, 300]], box: [930, 266, 120, 338], cans: [990, 230], emit: [990, 318],
    draw(g, P, st, show) {
      if (show(1)) {
        rr(g, 968, 346, 44, 222, 18); fs(g, P, P.main);
        if (!P.ghost) {
          g.save(); rr(g, 968, 346, 44, 222, 18); g.clip(); g.fillStyle = P.light;
          for (let y = 330; y < 590; y += 34) { g.beginPath(); g.moveTo(960, y); g.lineTo(1020, y - 22); g.lineTo(1020, y - 8); g.lineTo(960, y + 14); g.closePath(); g.fill(); }
          g.restore(); rr(g, 968, 346, 44, 222, 18); g.strokeStyle = P.ol; g.lineWidth = 3; g.stroke();
        }
      }
      if (show(0)) { g.beginPath(); g.moveTo(940, 602); g.lineTo(956, 558); g.lineTo(1024, 558); g.lineTo(1040, 602); g.closePath(); fs(g, P, P.dark); }
      if (show(2)) {
        g.save(); g.translate(990, 318); g.rotate(Math.sin(st.t * 1.2) * 0.25);
        rr(g, -5, 30, 10, 26, 4); fs(g, P, P.metal, 2);
        circ(g, 0, 0, 36); g.lineWidth = 17; g.strokeStyle = P.ol; g.stroke(); g.lineWidth = 11; g.strokeStyle = P.light; g.stroke();
        if (!P.ghost) {
          circ(g, 0, 0, 30); g.fillStyle = 'rgba(255,255,255,.18)'; g.fill();
          g.strokeStyle = 'rgba(255,170,230,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 24, st.t * 2, st.t * 2 + 1.6); g.stroke();
          g.strokeStyle = 'rgba(150,220,255,.6)'; g.beginPath(); g.arc(0, 0, 18, -st.t * 2.5, -st.t * 2.5 + 1.4); g.stroke();
        }
        g.restore();
      }
    },
  });

  // 7：ぐるぐるすくい車（山からごっそりすくう）
  L.push({
    id: 'wheel', cost: 90, colors: ['#ffb347', '#7fd6a0', '#ff7a9c'], layer: 'mg', hub: [468, 512],
    pieces: [{ cx: 488, cy: 566, w: 120, h: 100 }, { cx: 468, cy: 512, w: 176, h: 176 }, { cx: 468, cy: 512, w: 200, h: 200 }],
    homes: [[640, 250], [820, 300], [1000, 230]], box: [380, 420, 180, 186], cans: [640, 300], emit: [468, 512],
    draw(g, P, st, show) {
      const [hx, hy] = this.hub; const rot = st.t * 0.8 * st.run;
      if (show(0)) {
        line(g, P, hx, hy, 432, 600, 12, P.dark); line(g, P, hx, hy, 514, 600, 12, P.dark);
        rr(g, 488, 552, 66, 46, 10); fs(g, P, P.main);
        circ(g, 521, 575, 10); fs(g, P, P.light, 2);
      }
      if (show(1)) {
        g.save(); g.translate(hx, hy); g.rotate(rot);
        circ(g, 0, 0, 78); g.lineWidth = 15; g.strokeStyle = P.ol; g.stroke(); g.lineWidth = 9; g.strokeStyle = P.main; g.stroke();
        for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -74); g.lineWidth = 9; g.strokeStyle = P.ol; g.stroke(); g.lineWidth = 4; g.strokeStyle = P.light; g.stroke(); }
        g.restore();
        circ(g, hx, hy, 15); fs(g, P, P.light);
      }
      if (show(2)) {
        for (let i = 0; i < 6; i++) {
          const a = rot + (i / 6) * TAU;
          const bx = hx + Math.cos(a) * 82, by = hy + Math.sin(a) * 82;
          g.save(); g.translate(bx, by);
          const n = ((a % TAU) + TAU) % TAU;
          const full = !P.ghost && st.run && n > Math.PI * 0.45 && n < Math.PI * 1.6;
          g.beginPath(); g.moveTo(-18, -12); g.lineTo(18, -12); g.lineTo(13, 12); g.quadraticCurveTo(0, 18, -13, 12); g.closePath(); fs(g, P, P.light, 2.5);
          if (full) { ART.plateSide(g, -2, -14, 30, '#e8dccb', true, 0.25, () => 0.3); ART.plateSide(g, 3, -19, 28, '#efe4d6', true, -0.2, () => 0.6); }
          g.restore();
        }
      }
    },
  });

  // 8：かんらんしゃウォッシャー（ゴンドラでまとめて洗う）
  L.push({
    id: 'ferris', cost: 125, colors: ['#ff8fb1', '#6fb8ff', '#b39cf2'], layer: 'bg', hub: [800, 238],
    pieces: [{ cx: 800, cy: 350, w: 210, h: 220 }, { cx: 800, cy: 238, w: 290, h: 290 }, { cx: 800, cy: 250, w: 330, h: 330 }],
    homes: [[560, 330], [1110, 250], [1160, 430]], box: [650, 90, 300, 360], cans: [800, 250], emit: [800, 100],
    draw(g, P, st, show) {
      const [hx, hy] = this.hub; const rot = st.t * 0.22 * st.run;
      if (show(0)) {
        line(g, P, hx, hy, 712, 440, 14, P.dark); line(g, P, hx, hy, 888, 440, 14, P.dark);
        line(g, P, 745, 360, 855, 360, 8, P.dark);
        rr(g, 690, 432, 220, 16, 8); fs(g, P, P.dark);
      }
      if (show(1)) {
        g.save(); g.translate(hx, hy); g.rotate(rot);
        circ(g, 0, 0, 135); g.lineWidth = 15; g.strokeStyle = P.ol; g.stroke(); g.lineWidth = 9; g.strokeStyle = P.main; g.stroke();
        circ(g, 0, 0, 116); g.lineWidth = 4; g.strokeStyle = P.light; g.stroke();
        for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -130); g.lineWidth = 4; g.strokeStyle = P.light; g.stroke(); }
        if (!P.ghost) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; circ(g, Math.cos(a) * 135, Math.sin(a) * 135, 4); g.fillStyle = (Math.sin(st.t * 4 + i) > 0) ? '#fff6a0' : '#ffd0e0'; g.fill(); }
        g.restore();
        circ(g, hx, hy, 18); fs(g, P, P.main);
      }
      if (show(2)) {
        for (let i = 0; i < 8; i++) {
          const a = rot + (i / 8) * TAU;
          const px = hx + Math.cos(a) * 135, py = hy + Math.sin(a) * 135;
          g.strokeStyle = P.ol; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + 10); g.stroke();
          rr(g, px - 21, py + 10, 42, 30, 10); fs(g, P, i % 2 ? P.main : P.light, 2.5);
          if (!P.ghost && st.run) {
            const n = ((a % TAU) + TAU) % TAU; const dirty = n > Math.PI * 0.5 && n < Math.PI * 1.5;
            for (let k = 0; k < 3; k++) ART.plateSide(g, px, py + 10 - k * 5, 32, dirty ? '#e3d5c2' : ['#ffffff', '#ffecf2', '#e6f3ff'][k], dirty, 0, () => 0.3 + k * 0.2);
          }
        }
        if (!P.ghost && st.run) {
          g.fillStyle = 'rgba(255,255,255,.92)';
          for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + st.t * 0.5; circ(g, hx + Math.cos(a) * 46, hy - 135 + Math.sin(a) * 14, 16 + (i % 3) * 5); g.fill(); }
        }
      }
    },
  });

  // 9：にじのレール（100万枚をいっきに！）
  const RB = { cx: 772, cy: 215, rx: 472, ry: 195 };
  L.push({
    id: 'rainbow', cost: 170, colors: ['#ffffff', '#fff3b0', '#ffd6f0'], layer: 'sky', RB,
    pieces: [{ cx: 300, cy: 214, w: 170, h: 90 }, { cx: 1244, cy: 214, w: 170, h: 90 }, { cx: 772, cy: 120, w: 960, h: 210 }],
    homes: [[520, 340], [1060, 330], [790, 380]], box: [220, 10, 1110, 260], cans: [772, 300], emit: [772, 25],
    draw(g, P, st, show) {
      if (show(2)) {
        const cols = ['#ff7b7b', '#ffb35c', '#ffe066', '#7ed67e', '#6cb8f0', '#7f8ff0', '#b99cf0'];
        if (P.ghost) {
          g.beginPath(); g.ellipse(RB.cx, RB.cy, RB.rx + 6, RB.ry + 6, 0, Math.PI, TAU); g.ellipse(RB.cx, RB.cy, RB.rx - 62, RB.ry - 62, 0, TAU, Math.PI, true); g.closePath();
          g.fillStyle = P.main; g.fill(); g.strokeStyle = P.ol; g.lineWidth = 3; g.stroke();
        } else {
          g.save(); g.globalAlpha = 0.92;
          cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 10; g.beginPath(); g.ellipse(RB.cx, RB.cy, RB.rx - i * 9, RB.ry - i * 9, 0, Math.PI, TAU); g.stroke(); });
          g.restore();
          if (st.run) {
            // にじの上をすべっていくお皿の行列（よごれ→ピカピカ）
            const N = 30;
            for (let i = 0; i < N; i++) {
              const u = (st.t * 0.22 + i / N) % 1;
              const th = Math.PI + u * Math.PI;
              const x = RB.cx + Math.cos(th) * (RB.rx - 27), y = RB.cy + Math.sin(th) * (RB.ry - 27) - 6;
              const dirty = u < 0.5;
              ART.plateSide(g, x, y, 26, dirty ? '#e3d5c2' : ['#ffffff', '#ffecf2', '#e6f3ff', '#fff7cf'][i % 4], dirty, Math.atan2(Math.cos(th) * (RB.ry - 27), -Math.sin(th) * (RB.rx - 27)) * 0.5 + (u - 0.5) * 0.4, () => (i * 0.37) % 1);
            }
            g.fillStyle = 'rgba(255,255,255,.95)';
            for (let i = 0; i < 6; i++) { const a = st.t * 3 + i; U.starPath(g, RB.cx + Math.cos(a) * 30, RB.cy - RB.ry + 22 + Math.sin(a * 1.3) * 12, 8 + 4 * Math.sin(st.t * 5 + i), 2, 4, a); g.fill(); }
          }
        }
      }
      for (const [k, x, y] of [[0, 300, 214], [1, 1244, 214]]) {
        if (!show(k)) continue;
        cloudPath(g, x, y, 170, 80);
        if (P.ghost) fs(g, P, P.main); else { g.lineWidth = 7; g.strokeStyle = P.ol; g.stroke(); g.fillStyle = P.main; g.fill(); }
        if (!P.ghost) { g.fillStyle = 'rgba(255,255,255,.7)'; ell(g, x - 30, y - 14, 26, 10, -0.2); g.fill(); }
      }
    },
  });

  return { list: L, pal, GHOST, RAW, ARM, RB };
})();
