/* d03 art: 背景・コイン・ピッチャー・ふね・おさら・ゆびのヒント（すべてコードで描く） */
(function () {
  'use strict';
  const G = window.G;
  const TAU = Math.PI * 2;
  const ART = {};

  // 固定シードの乱数（背景が毎回同じになるように）
  function srand(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- 背景 ---------------- */
  ART.renderBackground = function (L, scale, M) {
    const W = L.VW + 2 * M, H = L.VH + 2 * M;
    const c = G.makeCanvas(W * scale, H * scale);
    const g = c.getContext('2d');
    g.setTransform(scale, 0, 0, scale, M * scale, M * scale);
    const r = srand(7);
    const back = L.tableBackY, front = L.tableFrontY, VW = L.VW, VH = L.VH;

    // かべ
    let gr = g.createLinearGradient(0, -M, 0, back);
    gr.addColorStop(0, '#f0d9c0');
    gr.addColorStop(1, '#fbeedd');
    g.fillStyle = gr;
    g.fillRect(-M, -M, VW + 2 * M, back + M);
    // たてじま
    for (let x = -M; x < VW + M; x += 52) {
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(x, -M, 22, back + M);
    }
    // 小さな水玉もよう
    for (let y = -M + 20; y < back - 10; y += 46) {
      for (let x = -M + ((y / 46) % 2 ? 13 : 39); x < VW + M; x += 52) {
        g.fillStyle = 'rgba(240,160,170,0.20)';
        g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill();
      }
    }
    // テーブルとかべの境目の影
    gr = g.createLinearGradient(0, back - 60, 0, back);
    gr.addColorStop(0, 'rgba(120,80,50,0)');
    gr.addColorStop(1, 'rgba(120,80,50,0.18)');
    g.fillStyle = gr;
    g.fillRect(-M, back - 60, VW + 2 * M, 60);

    // まど
    const w = L.win;
    // カーテンレール
    g.fillStyle = '#c99a6b';
    G.roundRect(g, w.x - 70, w.y - 34, w.w + 140, 10, 5); g.fill();
    // 窓わく影
    g.fillStyle = 'rgba(120,80,50,0.12)';
    G.roundRect(g, w.x - 10, w.y - 6, w.w + 24, w.h + 24, 14); g.fill();
    g.fillStyle = '#fffaf2';
    G.roundRect(g, w.x - 14, w.y - 14, w.w + 28, w.h + 28, 14); g.fill();
    // 空
    g.save();
    g.beginPath(); G.roundRect(g, w.x, w.y, w.w, w.h, 6); g.clip();
    gr = g.createLinearGradient(0, w.y, 0, w.y + w.h);
    gr.addColorStop(0, '#7cc6f2');
    gr.addColorStop(1, '#d8f1ff');
    g.fillStyle = gr; g.fillRect(w.x, w.y, w.w, w.h);
    // おひさま
    const sx = w.x + w.w * 0.74, sy = w.y + w.h * 0.27;
    gr = g.createRadialGradient(sx, sy, 10, sx, sy, 110);
    gr.addColorStop(0, 'rgba(255,250,210,0.95)');
    gr.addColorStop(0.35, 'rgba(255,245,200,0.45)');
    gr.addColorStop(1, 'rgba(255,245,200,0)');
    g.fillStyle = gr; g.fillRect(w.x, w.y, w.w, w.h);
    g.fillStyle = '#fff6c4';
    g.beginPath(); g.arc(sx, sy, 24, 0, TAU); g.fill();
    // くも
    const cloud = (cx, cy, s) => {
      g.fillStyle = 'rgba(255,255,255,0.95)';
      [[0, 0, 22], [24, -8, 26], [50, 2, 20], [24, 8, 22], [-18, 6, 15]].forEach((p) => {
        g.beginPath(); g.arc(cx + p[0] * s, cy + p[1] * s, p[2] * s, 0, TAU); g.fill();
      });
    };
    cloud(w.x + 52, w.y + 70, 0.9);
    cloud(w.x + w.w * 0.55, w.y + w.h * 0.55, 0.65);
    // おか
    g.fillStyle = '#9fd68c';
    g.beginPath(); g.ellipse(w.x + w.w * 0.25, w.y + w.h + 40, w.w * 0.55, 80, 0, 0, TAU); g.fill();
    g.fillStyle = '#82c873';
    g.beginPath(); g.ellipse(w.x + w.w * 0.85, w.y + w.h + 50, w.w * 0.5, 85, 0, 0, TAU); g.fill();
    g.restore();
    // 窓の桟
    g.fillStyle = '#fffaf2';
    g.fillRect(w.x + w.w / 2 - 6, w.y, 12, w.h);
    g.fillRect(w.x, w.y + w.h * 0.46 - 6, w.w, 12);
    // 窓ガラスの光
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.beginPath();
    g.moveTo(w.x + 20, w.y + w.h * 0.4); g.lineTo(w.x + 60, w.y + 10); g.lineTo(w.x + 82, w.y + 10); g.lineTo(w.x + 42, w.y + w.h * 0.4);
    g.fill();
    // 窓台
    g.fillStyle = 'rgba(120,80,50,0.15)';
    g.fillRect(w.x - 22, w.y + w.h + 24, w.w + 44, 10);
    g.fillStyle = '#fffaf2';
    G.roundRect(g, w.x - 24, w.y + w.h + 8, w.w + 48, 18, 5); g.fill();
    // カーテン
    const curtain = (x0, dir) => {
      const top = w.y - 28, bot = w.y + w.h + 20;
      g.fillStyle = '#f7b3c4';
      g.beginPath();
      g.moveTo(x0, top);
      g.lineTo(x0 + dir * 62, top);
      g.bezierCurveTo(x0 + dir * 50, top + 90, x0 + dir * 22, top + 150, x0 + dir * 30, top + 200);
      g.bezierCurveTo(x0 + dir * 40, top + 250, x0 + dir * 62, bot - 20, x0 + dir * 56, bot);
      g.lineTo(x0, bot);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(220,120,150,0.45)'; g.lineWidth = 3;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.moveTo(x0 + dir * k * 14, top + 4);
        g.quadraticCurveTo(x0 + dir * (k * 8 + 4), top + 190, x0 + dir * k * 13, bot - 4);
        g.stroke();
      }
      // タッセル
      g.fillStyle = '#f39ab0';
      G.roundRect(g, x0 + (dir > 0 ? 6 : -40), top + 190, 34, 12, 6); g.fill();
    };
    curtain(w.x - 62, 1);
    curtain(w.x + w.w + 62, -1);

    // テーブル天板
    gr = g.createLinearGradient(0, back, 0, front);
    gr.addColorStop(0, '#e5b47a');
    gr.addColorStop(1, '#d09259');
    g.fillStyle = gr;
    g.fillRect(-M, back, VW + 2 * M, front - back);
    // 板の木目
    const seams = [0, 0.2, 0.43, 0.7, 1];
    for (let s = 0; s < seams.length - 1; s++) {
      const y0 = back + seams[s] * (front - back), y1 = back + seams[s + 1] * (front - back);
      const n = 7;
      for (let k = 0; k < n; k++) {
        const yy = y0 + (k + 0.5) / n * (y1 - y0);
        g.strokeStyle = r() < 0.5 ? 'rgba(150,90,40,0.10)' : 'rgba(255,230,190,0.12)';
        g.lineWidth = 1 + r() * 1.6;
        g.beginPath();
        const ph = r() * 10, amp = 1 + r() * 3, fr = 0.004 + r() * 0.01;
        for (let x = -M; x <= VW + M; x += 16) {
          const y = yy + Math.sin(x * fr + ph) * amp;
          if (x === -M) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      // ふし
      if (r() < 0.8) {
        const kx = r() * VW, ky = (y0 + y1) / 2;
        g.strokeStyle = 'rgba(140,80,35,0.16)'; g.lineWidth = 1.5;
        for (let q = 0; q < 3; q++) {
          g.beginPath(); g.ellipse(kx, ky, 10 + q * 7, 3 + q * 2, 0, 0, TAU); g.stroke();
        }
      }
      if (s > 0) {
        g.fillStyle = 'rgba(140,85,40,0.45)';
        g.fillRect(-M, y0 - 1, VW + 2 * M, 2);
        g.fillStyle = 'rgba(255,225,180,0.35)';
        g.fillRect(-M, y0 + 1, VW + 2 * M, 1.5);
      }
    }
    // 窓からの日だまり
    g.save();
    gr = g.createLinearGradient(w.x, back, w.x + w.w + 380, front);
    gr.addColorStop(0, 'rgba(255,248,225,0.22)');
    gr.addColorStop(1, 'rgba(255,248,225,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(w.x + 10, back + 4);
    g.lineTo(w.x + w.w + 40, back + 4);
    g.lineTo(w.x + w.w + 380, back + 220);
    g.lineTo(w.x + 160, back + 250);
    g.closePath(); g.fill();
    g.restore();
    // 奥の境目
    g.fillStyle = 'rgba(110,70,35,0.35)';
    g.fillRect(-M, back - 1, VW + 2 * M, 2.5);
    // コップの影とコースティクス（光の集まり）
    const gl = L.glass;
    gr = g.createRadialGradient(gl.cx + 46, gl.baseY + 6, 10, gl.cx + 46, gl.baseY + 6, gl.Rb * 1.7);
    gr.addColorStop(0, 'rgba(90,55,25,0.25)');
    gr.addColorStop(1, 'rgba(90,55,25,0)');
    g.save(); g.translate(0, gl.baseY + 6); g.scale(1, 0.3); g.translate(0, -(gl.baseY + 6));
    g.fillStyle = gr; g.beginPath(); g.arc(gl.cx + 46, gl.baseY + 6, gl.Rb * 1.7, 0, TAU); g.fill();
    g.restore();
    gr = g.createRadialGradient(gl.cx + 120, gl.baseY + 10, 2, gl.cx + 120, gl.baseY + 10, 60);
    gr.addColorStop(0, 'rgba(255,255,235,0.75)');
    gr.addColorStop(0.4, 'rgba(255,250,220,0.35)');
    gr.addColorStop(1, 'rgba(255,250,220,0)');
    g.save(); g.translate(0, gl.baseY + 10); g.scale(1, 0.26); g.translate(0, -(gl.baseY + 10));
    g.fillStyle = gr; g.beginPath(); g.arc(gl.cx + 120, gl.baseY + 10, 60, 0, TAU); g.fill();
    g.restore();

    // 天板の手前のふち
    g.fillStyle = '#f4d3a2';
    g.fillRect(-M, front - 2, VW + 2 * M, 3);
    gr = g.createLinearGradient(0, front, 0, front + L.apronH);
    gr.addColorStop(0, '#bf8045');
    gr.addColorStop(1, '#8d5428');
    g.fillStyle = gr;
    g.fillRect(-M, front + 1, VW + 2 * M, L.apronH);
    // 下（ゆか側の暗がり）
    gr = g.createLinearGradient(0, front + L.apronH, 0, VH + M);
    gr.addColorStop(0, '#4a2f1c');
    gr.addColorStop(1, '#2b1b10');
    g.fillStyle = gr;
    g.fillRect(-M, front + L.apronH, VW + 2 * M, VH + M - front - L.apronH);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(-M, front + L.apronH, VW + 2 * M, 4);
    return c;
  };

  /* ---------------- 1円玉 ---------------- */
  ART.coinSprite = function (rpx) {
    const pad = 3;
    const size = Math.ceil(rpx * 2 + pad * 2);
    const c = G.makeCanvas(size, size);
    const g = c.getContext('2d');
    const m = size / 2, r = rpx;
    let gr = g.createRadialGradient(m - r * 0.35, m - r * 0.4, r * 0.05, m, m, r);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.55, '#e4e8ec');
    gr.addColorStop(1, '#bcc3ca');
    g.fillStyle = gr;
    g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill();
    g.strokeStyle = '#a3abb4'; g.lineWidth = r * 0.09;
    g.beginPath(); g.arc(m, m, r * 0.95, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = r * 0.035;
    g.beginPath(); g.arc(m, m, r * 0.84, 0, TAU); g.stroke();
    // わかぎ（芽）のもよう
    const sprout = (ox, oy, col, lw) => {
      g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(m + ox, m + oy + r * 0.5);
      g.quadraticCurveTo(m + ox + r * 0.06, m + oy + r * 0.1, m + ox, m + oy - r * 0.18);
      g.stroke();
      g.beginPath();
      g.moveTo(m + ox, m + oy - r * 0.05);
      g.quadraticCurveTo(m + ox - r * 0.42, m + oy - r * 0.2, m + ox - r * 0.38, m + oy - r * 0.48);
      g.quadraticCurveTo(m + ox - r * 0.08, m + oy - r * 0.4, m + ox, m + oy - r * 0.05);
      g.moveTo(m + ox, m + oy - r * 0.12);
      g.quadraticCurveTo(m + ox + r * 0.45, m + oy - r * 0.25, m + ox + r * 0.42, m + oy - r * 0.55);
      g.quadraticCurveTo(m + ox + r * 0.1, m + oy - r * 0.48, m + ox, m + oy - r * 0.12);
      g.stroke();
    };
    sprout(1.2, 1.2, 'rgba(255,255,255,0.9)', r * 0.08);
    sprout(0, 0, '#9ea7b0', r * 0.07);
    // つやの帯
    g.save();
    g.globalCompositeOperation = 'source-atop';
    gr = g.createLinearGradient(m - r, m - r, m + r, m + r);
    gr.addColorStop(0.25, 'rgba(255,255,255,0)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    g.restore();
    c.rpx = rpx;
    return c;
  };

  // 正面向き（ratio で縦につぶす）
  ART.drawCoinFace = function (ctx, spr, x, y, r, ratio, rot, alpha) {
    const sz = spr.width / spr.rpx * r;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (alpha !== undefined) ctx.globalAlpha *= alpha;
    const ar = Math.abs(ratio);
    if (ar < 0.2) {
      // ほぼ真横：ふちだけ見える
      const t = Math.max(2.6, r * ar * 2);
      ctx.fillStyle = '#9aa2aa';
      ctx.beginPath(); G.roundRect(ctx, -r, -t / 2, 2 * r, t, t / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(-r * 0.6, -t / 2 + 0.6, r * 0.9, Math.max(0.8, t * 0.25));
    } else {
      ctx.fillStyle = '#959da6';
      ctx.beginPath(); ctx.ellipse(0, 2.2 * Math.sign(ratio || 1), r, r * ar, 0, 0, TAU); ctx.fill();
      ctx.scale(1, ar);
      ctx.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
    }
    ctx.restore();
  };

  // 寝ているコイン（つみかさね用）
  ART.drawCoinLying = function (ctx, spr, x, y, r, ratio, rot, th) {
    const sz = spr.width / spr.rpx * r;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#868e97';
    ctx.beginPath(); ctx.ellipse(0, th, r, r * ratio, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a7afb7';
    ctx.fillRect(-r, 0, 2 * r, th);
    ctx.scale(1, ratio);
    ctx.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  };

  /* ---------------- ピッチャー ---------------- */
  ART.PITCHER_SPOUT = { x: 84, y: -172 };
  ART.PITCHER_SCALE = 0.86;
  function pitcherBody(g) {
    g.beginPath();
    g.moveTo(-44, 0);
    g.lineTo(44, 0);
    g.quadraticCurveTo(55, 0, 57, -12);
    g.bezierCurveTo(68, -62, 62, -104, 44, -128);
    g.bezierCurveTo(39, -137, 43, -148, 52, -156);
    g.lineTo(84, -172);
    g.quadraticCurveTo(70, -177, 50, -173);
    g.lineTo(-46, -173);
    g.bezierCurveTo(-49, -152, -40, -139, -44, -128);
    g.bezierCurveTo(-62, -104, -68, -62, -57, -12);
    g.quadraticCurveTo(-55, 0, -44, 0);
    g.closePath();
  }
  ART.drawPitcher = function (ctx, x, y, a, glow) {
    const sc = ART.PITCHER_SCALE;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.scale(sc, sc);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // さそう光（うしろに）
    if (glow > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * glow).toFixed(3) + ')';
      ctx.lineWidth = 16;
      pitcherBody(ctx); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-46, -148); ctx.bezierCurveTo(-104, -152, -108, -66, -56, -50);
      ctx.lineWidth = 30; ctx.stroke();
    }
    // とって
    ctx.strokeStyle = '#3f7fae'; ctx.lineWidth = 19;
    ctx.beginPath(); ctx.moveTo(-46, -148); ctx.bezierCurveTo(-104, -152, -108, -66, -56, -50); ctx.stroke();
    ctx.strokeStyle = '#8acdf0'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(-46, -148); ctx.bezierCurveTo(-104, -152, -108, -66, -56, -50); ctx.stroke();
    // からだ
    pitcherBody(ctx);
    const gr = ctx.createLinearGradient(-60, 0, 70, 0);
    gr.addColorStop(0, '#b4e2f7');
    gr.addColorStop(0.45, '#86c8ec');
    gr.addColorStop(1, '#5a9fd0');
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // 水玉
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let yy = -150; yy < 0; yy += 30) {
      for (let xx = -60 + ((yy / 30) % 2 ? 0 : 15); xx < 70; xx += 30) {
        ctx.beginPath(); ctx.arc(xx, yy, 5.5, 0, TAU); ctx.fill();
      }
    }
    // つや
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(-34, -70, 9, 46, 0.08, 0, TAU); ctx.fill();
    // 首のライン
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-50, -128); ctx.quadraticCurveTo(0, -120, 50, -128); ctx.stroke();
    ctx.restore();
    pitcherBody(ctx);
    ctx.strokeStyle = '#3f7fae'; ctx.lineWidth = 3.5; ctx.stroke();
    // 口（中に水）
    ctx.fillStyle = '#356f9c';
    ctx.beginPath(); ctx.ellipse(2, -173, 47, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7fd0f4';
    ctx.beginPath(); ctx.ellipse(2, -171, 40, 5.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#eaf7ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(2, -173, 47, 8, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  };
  ART.pitcherSpout = function (x, y, a) {
    const sc = ART.PITCHER_SCALE;
    const sx = ART.PITCHER_SPOUT.x * sc, sy = ART.PITCHER_SPOUT.y * sc;
    const c = Math.cos(a), s = Math.sin(a);
    return { x: x + sx * c - sy * s, y: y + sx * s + sy * c };
  };
  ART.pitcherLocal = function (px, py, x, y, a) {
    const sc = ART.PITCHER_SCALE;
    const dx = px - x, dy = py - y;
    const c = Math.cos(-a), s = Math.sin(-a);
    return { x: (dx * c - dy * s) / sc, y: (dx * s + dy * c) / sc };
  };

  /* ---------------- かみのふね ---------------- */
  ART.drawBoat = function (ctx, x, y, rot, sc) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.lineJoin = 'round';
    // ほ
    ctx.fillStyle = '#ffd3de';
    ctx.beginPath(); ctx.moveTo(-36, -26); ctx.lineTo(0, -84); ctx.lineTo(36, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(230,140,165,0.35)';
    ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(36, -26); ctx.lineTo(0, -26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#df7f9c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-36, -26); ctx.lineTo(0, -84); ctx.lineTo(36, -26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(0, -28); ctx.stroke();
    // ふなべり
    ctx.fillStyle = '#f68ba7';
    ctx.beginPath(); ctx.moveTo(-70, -32); ctx.lineTo(70, -32); ctx.lineTo(44, 6); ctx.lineTo(-44, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb0c3';
    ctx.beginPath(); ctx.moveTo(-70, -32); ctx.lineTo(70, -32); ctx.lineTo(0, -12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d9688a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-70, -32); ctx.lineTo(70, -32); ctx.lineTo(44, 6); ctx.lineTo(-44, 6); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-70, -32); ctx.lineTo(0, -12); ctx.lineTo(70, -32); ctx.stroke();
    ctx.restore();
  };

  /* ---------------- おさら（1円玉の山） ---------------- */
  const DISH_COINS = [
    [-30, 2, 0.1], [4, 6, -0.2], [32, 0, 0.15], [-14, -6, 0.3], [18, -8, -0.1],
    [-34, -10, -0.25], [36, -12, 0.2], [0, -14, 0.05], [-16, -20, -0.15], [14, -22, 0.25], [-2, -28, 0],
  ];
  ART.drawDish = function (ctx, x, y, spr, cr, lift) {
    ctx.save();
    ctx.fillStyle = 'rgba(80,50,25,0.2)';
    ctx.beginPath(); ctx.ellipse(x + 10, y + 8, 80, 20, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d7e6f4';
    ctx.beginPath(); ctx.ellipse(x, y + 4, 74, 21, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x, y, 74, 21, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8ab4e0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, 68, 18, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#eef4fa';
    ctx.beginPath(); ctx.ellipse(x, y + 1, 50, 12.5, 0, 0, TAU); ctx.fill();
    for (const c of DISH_COINS) {
      ART.drawCoinLying(ctx, spr, x + c[0] * 0.9, y + c[1] * 0.75 - 2, cr * 0.9, 0.3, c[2], 2.2);
    }
    if (lift > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * lift).toFixed(3) + ')';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(x, y - 8, 84, 34, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  };

  /* ---------------- ゆび（ヒント） ---------------- */
  // 👆 のような「ひとさしゆび」で指すかたち。
  // 立てたゆびは こぶしの はしっこ（おやゆびの となり）にあり、まげたゆびは片側だけに並ぶ。
  ART.drawHand = function (ctx, x, y, ang, sc, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(sc, sc);
    ctx.globalAlpha *= alpha;
    // うしろのふんわり光
    const gr = ctx.createRadialGradient(16, 62, 10, 16, 62, 95);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(16, 62, 95, 0, TAU); ctx.fill();
    const shapes = (g) => {
      g.beginPath();
      G.roundRect(g, -12, 0, 24, 70, 12);            // ひとさしゆび（こぶしの左はし）
      G.roundRect(g, -14, 46, 70, 60, 22);           // こぶし
      g.moveTo(26 + 12, 54); g.arc(26, 54, 12, 0, TAU);   // まげたゆび（右がわだけ）
      g.moveTo(44 + 11, 60); g.arc(44, 60, 11, 0, TAU);
      g.moveTo(56 + 9, 70); g.arc(56, 70, 9, 0, TAU);
      g.moveTo(-14 + 14, 84);
      g.ellipse(-16, 80, 13, 21, 0.45, 0, TAU);      // おやゆび（ひとさしゆびの下・左）
    };
    ctx.lineJoin = 'round';
    shapes(ctx);
    ctx.strokeStyle = 'rgba(70,110,160,0.95)'; ctx.lineWidth = 8; ctx.stroke();
    shapes(ctx);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    // まげたゆびの すきま
    ctx.strokeStyle = 'rgba(70,110,160,0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14, 56); ctx.lineTo(14, 66);
    ctx.moveTo(35, 62); ctx.lineTo(35, 72);
    ctx.moveTo(51, 70); ctx.lineTo(51, 78);
    ctx.stroke();
    // おやゆびのふち
    ctx.beginPath(); ctx.ellipse(-16, 80, 13, 21, 0.45, -1.2, 1.4); ctx.stroke();
    // つめ
    ctx.fillStyle = 'rgba(255,180,195,0.8)';
    ctx.beginPath(); ctx.ellipse(0, 11, 6, 7, 0, 0, TAU); ctx.fill();
    ctx.restore();
  };

  /* ---------------- にじ ---------------- */
  ART.rainbowCanvas = function (R, scale) {
    const cols = ['#ff7a7a', '#ffb56b', '#ffe46b', '#8fe07a', '#6bc6ff', '#a98bff'];
    const bw = 13;
    const W = (R + 30) * 2, H = R + 30;
    const c = G.makeCanvas(W * scale, H * scale);
    const g = c.getContext('2d');
    g.setTransform(scale, 0, 0, scale, 0, 0);
    const cx = W / 2, cy = H;
    cols.forEach((col, i) => {
      const rr = R - i * bw;
      [[bw + 8, 0.18], [bw + 2, 0.4], [bw - 5, 0.55]].forEach(([lw, al]) => {
        g.globalAlpha = al;
        g.strokeStyle = col; g.lineWidth = lw;
        g.beginPath(); g.arc(cx, cy, rr, Math.PI, TAU); g.stroke();
      });
    });
    // 足元をふわっと消す
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    const gr = g.createLinearGradient(0, H * 0.45, 0, H);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    c.R = R; c.W = W; c.H = H;
    return c;
  };

  /* ---------------- きらきら ---------------- */
  ART.drawSparkle = function (ctx, x, y, s, alpha, rot) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.15, -s * 0.15, s, 0);
    ctx.quadraticCurveTo(s * 0.15, s * 0.15, 0, s);
    ctx.quadraticCurveTo(-s * 0.15, s * 0.15, -s, 0);
    ctx.quadraticCurveTo(-s * 0.15, -s * 0.15, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,250,200,0.7)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.22, 0, TAU); ctx.fill();
    ctx.restore();
  };

  G.art = ART;
})();
