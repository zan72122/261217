/* d03 tablewater: テーブルの上を流れる水（仮想パイプ法の浅水シミュレーション）
   セル(i,j) は物理的には正方形。画面では奥行き方向(j)が短く見える。 */
(function () {
  'use strict';
  const G = window.G;

  class TableWater {
    constructor(o) {
      this.x0 = o.x0; this.y0 = o.y0; this.w = o.w; this.hgt = o.h;
      this.nx = o.nx; this.ny = o.ny;
      this.cw = o.w / o.nx; this.ch = o.h / o.ny;
      const N = this.nx * this.ny;
      this.N = N;
      this.h = new Float32Array(N);
      this.z = new Float32Array(N);
      this.fL = new Float32Array(N); this.fR = new Float32Array(N);
      this.fU = new Float32Array(N); this.fD = new Float32Array(N);
      this.block = new Uint8Array(N);
      this.wet = new Float32Array(N);
      this.fl = new Float32Array(N);
      this.edge = new Float32Array(N);
      this.gx = new Float32Array(N); this.gy = new Float32Array(N);
      this.hs = new Float32Array(N);
      this.rowWet = new Uint8Array(this.ny);
      this.outFront = new Float32Array(this.nx);
      this.grav = 2400;
      this.damp = 0.996;
      this.lip = 0.1;
      this.maxH = 0;
      this.activity = 0;
      this.volume = 0;
      this.wcan = G.makeCanvas(this.nx * 2, this.ny * 2);
      this.wctx = this.wcan.getContext('2d');
      this.wimg = this.wctx.createImageData(this.nx * 2, this.ny * 2);
      this.scan = G.makeCanvas(this.nx, this.ny);
      this.sctx = this.scan.getContext('2d');
      this.simg = this.sctx.createImageData(this.nx, this.ny);
      this.refl = new Float32Array(this.nx * 2 * this.ny * 2);
      this.stainDirty = true;
      this.waterDirty = true;
      this.everWet = false;
    }

    // ワールド座標 → セル（小数）
    ci(x) { return (x - this.x0) / this.cw - 0.5; }
    cj(y) { return (y - this.y0) / this.ch - 0.5; }
    wx(i) { return this.x0 + (i + 0.5) * this.cw; }
    wy(j) { return this.y0 + (j + 0.5) * this.ch; }

    // 地形：前にゆるく傾き、ところどころ浅いくぼみ（水たまりになる）
    genTerrain(rand, avoid) {
      const { nx, ny, z } = this;
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          z[j * nx + i] = -0.35 * (j / ny) + 0.03 * Math.sin(i * 0.21 + j * 0.13) * Math.cos(j * 0.31 - i * 0.07);
        }
      }
      const basins = [];
      let tries = 0;
      while (basins.length < 14 && tries < 400) {
        tries++;
        const bi = 8 + rand() * (nx - 16);
        const bj = 8 + rand() * (ny - 14);
        const r = 6 + rand() * 9;
        const x = this.wx(bi), y = this.wy(bj);
        let ok = true;
        for (const a of avoid) {
          const dx = (x - a.x) / (a.rx + r * this.cw);
          const dy = (y - a.y) / (a.ry + r * this.cw * (this.ch / this.cw));
          if (dx * dx + dy * dy < 1) { ok = false; break; }
        }
        if (!ok) continue;
        for (const b of basins) {
          if (Math.hypot(b.i - bi, b.j - bj) < b.r + r) { ok = false; break; }
        }
        if (!ok) continue;
        basins.push({ i: bi, j: bj, r, d: 0.35 + rand() * 0.45, sx: 0.8 + rand() * 0.6 });
      }
      for (const b of basins) {
        const R = b.r * 2.2;
        for (let j = Math.max(0, Math.floor(b.j - R)); j < Math.min(ny, Math.ceil(b.j + R)); j++) {
          for (let i = Math.max(0, Math.floor(b.i - R * b.sx)); i < Math.min(nx, Math.ceil(b.i + R * b.sx)); i++) {
            const dx = (i - b.i) / b.sx, dy = j - b.j;
            const q = (dx * dx + dy * dy) / (b.r * b.r);
            z[j * nx + i] -= b.d * Math.exp(-q * 1.6);
          }
        }
      }
      this.basins = basins;
    }

    // 楕円の障害物（コップの底など）
    addBlockEllipse(x, y, rx, ry) {
      const { nx, ny } = this;
      const list = [];
      for (let j = 0; j < ny; j++) {
        const wy = this.wy(j);
        for (let i = 0; i < nx; i++) {
          const wx = this.wx(i);
          const dx = (wx - x) / rx, dy = (wy - y) / ry;
          if (dx * dx + dy * dy <= 1) { this.block[j * nx + i] = 1; this.h[j * nx + i] = 0; list.push(j * nx + i); }
        }
      }
      return list;
    }

    // 楕円の外周のセル（あふれた水の出口）
    ringCells(x, y, rx, ry, width) {
      const { nx, ny } = this;
      const out = [];
      for (let j = 0; j < ny; j++) {
        const wy = this.wy(j);
        for (let i = 0; i < nx; i++) {
          const k = j * nx + i;
          if (this.block[k]) continue;
          const wx = this.wx(i);
          const dx = (wx - x) / rx, dy = (wy - y) / ry;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d >= 1 && d <= 1 + width) out.push({ k, ang: Math.atan2(dy, dx), x: wx, y: wy });
        }
      }
      return out;
    }

    setReflection(fn) {
      const W2 = this.nx * 2, H2 = this.ny * 2;
      for (let py = 0; py < H2; py++) {
        const y = this.y0 + (py + 0.5) * this.ch / 2;
        for (let px = 0; px < W2; px++) {
          const x = this.x0 + (px + 0.5) * this.cw / 2;
          this.refl[py * W2 + px] = fn(x, y);
        }
      }
    }

    addWaterCell(k, amt) {
      if (k < 0 || k >= this.N || this.block[k]) return;
      this.h[k] += amt;
    }

    // ワールド座標の周りに水を足す（r: 横方向のワールド px）
    addWater(x, y, amount, r) {
      const rc = Math.max(0.8, r / this.cw);
      const ic = this.ci(x), jc = this.cj(y);
      const cells = [];
      let wsum = 0;
      for (let j = Math.floor(jc - rc); j <= Math.ceil(jc + rc); j++) {
        if (j < 0 || j >= this.ny) continue;
        for (let i = Math.floor(ic - rc); i <= Math.ceil(ic + rc); i++) {
          if (i < 0 || i >= this.nx) continue;
          const k = j * this.nx + i;
          if (this.block[k]) continue;
          const d = Math.hypot(i - ic, j - jc) / rc;
          if (d > 1) continue;
          const w = 1 - d * d;
          cells.push(k, w); wsum += w;
        }
      }
      if (wsum <= 0) return;
      for (let n = 0; n < cells.length; n += 2) this.h[cells[n]] += amount * cells[n + 1] / wsum;
    }

    depthAt(x, y) {
      const i = Math.round(this.ci(x)), j = Math.round(this.cj(y));
      if (i < 0 || j < 0 || i >= this.nx || j >= this.ny) return 0;
      return this.h[j * this.nx + i];
    }

    // 指でかき回す：進行方向へ水を押す
    push(x, y, dx, dy, r, strength) {
      const rc = Math.max(1, r / this.cw);
      const ic = this.ci(x), jc = this.cj(y);
      // 画面の dy は奥行きが縮んでいるのでセル単位に直す
      const di = dx / this.cw, dj = dy / this.ch;
      const len = Math.hypot(di, dj) || 1;
      const ux = di / len, uy = dj / len;
      const mag = Math.min(1, len / 6) * strength;
      for (let j = Math.floor(jc - rc); j <= Math.ceil(jc + rc); j++) {
        if (j < 1 || j >= this.ny - 1) continue;
        for (let i = Math.floor(ic - rc); i <= Math.ceil(ic + rc); i++) {
          if (i < 1 || i >= this.nx - 1) continue;
          const k = j * this.nx + i;
          if (this.block[k] || this.h[k] < 0.02) continue;
          const d = Math.hypot(i - ic, j - jc) / rc;
          if (d > 1) continue;
          const w = (1 - d) * mag * 60;
          if (ux > 0) this.fR[k] += w * ux; else this.fL[k] -= w * ux;
          if (uy > 0) this.fD[k] += w * uy; else this.fU[k] -= w * uy;
        }
      }
    }

    // しぶき：その場をくぼませて周りに波
    splash(x, y, r, strength) {
      const rc = Math.max(1, r / this.cw);
      const ic = this.ci(x), jc = this.cj(y);
      for (let j = Math.floor(jc - rc); j <= Math.ceil(jc + rc); j++) {
        if (j < 0 || j >= this.ny) continue;
        for (let i = Math.floor(ic - rc); i <= Math.ceil(ic + rc); i++) {
          if (i < 0 || i >= this.nx) continue;
          const k = j * this.nx + i;
          if (this.block[k] || this.h[k] < 0.03) continue;
          const dI = i - ic, dJ = j - jc;
          const d = Math.hypot(dI, dJ) || 0.001;
          if (d > rc) continue;
          const w = (1 - d / rc) * strength * 80;
          if (dI > 0) this.fR[k] += w * dI / d; else this.fL[k] -= w * dI / d;
          if (dJ > 0) this.fD[k] += w * dJ / d; else this.fU[k] -= w * dJ / d;
        }
      }
    }

    velAt(x, y) {
      const i = Math.round(this.ci(x)), j = Math.round(this.cj(y));
      if (i < 1 || j < 1 || i >= this.nx - 1 || j >= this.ny - 1) return { vx: 0, vy: 0, h: 0 };
      const { nx, fL, fR, fU, fD, h } = this;
      const k = j * nx + i;
      const hk = h[k];
      if (hk < 0.03) return { vx: 0, vy: 0, h: hk };
      const hh = Math.max(hk, 0.1);
      const u = (fR[k - 1] - fL[k] + fR[k] - fL[k + 1]) * 0.5 / hh;
      const v = (fD[k - nx] - fU[k] + fD[k] - fU[k + nx]) * 0.5 / hh;
      return { vx: u * this.cw, vy: v * this.ch, h: hk };
    }

    substep(dt) {
      const { nx, ny, h, z, fL, fR, fU, fD, block } = this;
      const g = this.grav * dt, damp = this.damp, lip = this.lip;
      const jl = ny - 1, il = nx - 1;
      for (let j = 0; j < ny; j++) {
        const row = j * nx;
        for (let i = 0; i < nx; i++) {
          const k = row + i;
          const hk = h[k];
          if (block[k] || hk <= 0.0005) { fL[k] = 0; fR[k] = 0; fU[k] = 0; fD[k] = 0; continue; }
          const H = z[k] + hk;
          let l, r, u, d, kk;
          if (i > 0) { kk = k - 1; l = block[kk] ? 0 : fL[k] * damp + g * (H - z[kk] - h[kk]); }
          else { l = hk > lip ? fL[k] * damp + g * (hk - lip) : 0; }
          if (i < il) { kk = k + 1; r = block[kk] ? 0 : fR[k] * damp + g * (H - z[kk] - h[kk]); }
          else { r = hk > lip ? fR[k] * damp + g * (hk - lip) : 0; }
          if (j > 0) { kk = k - nx; u = block[kk] ? 0 : fU[k] * damp + g * (H - z[kk] - h[kk]); }
          else { u = 0; }
          if (j < jl) { kk = k + nx; d = block[kk] ? 0 : fD[k] * damp + g * (H - z[kk] - h[kk]); }
          else { d = hk > lip ? fD[k] * damp + g * (hk - lip) * 0.8 : 0; }
          if (l < 0) l = 0; if (r < 0) r = 0; if (u < 0) u = 0; if (d < 0) d = 0;
          const sum = (l + r + u + d) * dt;
          if (sum > hk) { const K = hk / sum; l *= K; r *= K; u *= K; d *= K; }
          fL[k] = l; fR[k] = r; fU[k] = u; fD[k] = d;
        }
      }
      let maxH = 0, act = 0;
      const outFront = this.outFront;
      for (let j = 0; j < ny; j++) {
        const row = j * nx;
        for (let i = 0; i < nx; i++) {
          const k = row + i;
          if (block[k]) continue;
          let inflow = 0;
          if (i > 0) inflow += fR[k - 1];
          if (i < il) inflow += fL[k + 1];
          if (j > 0) inflow += fD[k - nx];
          if (j < jl) inflow += fU[k + nx];
          const outflow = fL[k] + fR[k] + fU[k] + fD[k];
          if (inflow === 0 && outflow === 0) continue;
          let nh = h[k] + dt * (inflow - outflow);
          if (nh < 0) nh = 0;
          h[k] = nh;
          if (nh > maxH) maxH = nh;
          act += outflow;
          if (j === jl) outFront[i] += dt * fD[k];
        }
      }
      this.maxH = maxH;
      this.activity = act;
    }

    update(dt) {
      // 安定のためのサブステップ数
      const c = Math.sqrt(this.grav * Math.max(0.25, this.maxH));
      const n = G.clamp(Math.ceil(dt * c / 0.42), 1, 10);
      const sdt = dt / n;
      for (let s = 0; s < n; s++) this.substep(sdt);

      // 蒸発・しみ込み、濡れ跡
      const { nx, ny, h, wet, fl, edge, block, rowWet } = this;
      const evap = 0.0035 * dt, film = 0.09, filmRate = 0.07 * dt;
      let vol = 0, maxH = 0;
      for (let j = 0; j < ny; j++) {
        let any = 0;
        const row = j * nx;
        for (let i = 0; i < nx; i++) {
          const k = row + i;
          if (block[k]) continue;
          let hk = h[k];
          if (hk > 0) {
            hk -= evap;
            if (hk < film) hk -= filmRate;
            if (hk < 0) hk = 0;
            h[k] = hk;
          }
          if (hk > 0.04) {
            this.everWet = true;
            if (wet[k] < 0.55) { fl[k] = Math.min(0.5, fl[k] + 0.12); this.stainDirty = true; }
            if (wet[k] < 1) { wet[k] = Math.min(1, wet[k] + dt * 6); this.stainDirty = true; }
            any = 1;
            vol += hk;
            if (hk > maxH) maxH = hk;
            if (hk < 0.3 && i > 0 && i < nx - 1 && j > 0 && j < ny - 1) {
              if ((h[k - 1] < 0.02 && !block[k - 1]) || (h[k + 1] < 0.02 && !block[k + 1]) ||
                  (h[k - nx] < 0.02 && !block[k - nx]) || (h[k + nx] < 0.02 && !block[k + nx])) {
                if (edge[k] < 1) edge[k] = Math.min(1, edge[k] + dt * 0.1);
              }
            }
          } else if (hk > 0.0005) {
            any = 1;
            vol += hk;
            if (wet[k] > fl[k]) { wet[k] = Math.max(fl[k], wet[k] - dt * 0.03); this.stainDirty = true; }
          } else if (wet[k] > fl[k]) {
            wet[k] = Math.max(fl[k], wet[k] - dt * 0.03);
            this.stainDirty = true;
          }
        }
        rowWet[j] = any;
      }
      this.volume = vol;
      this.maxH = Math.max(this.maxH, maxH);
      this.waterDirty = true;
    }

    renderStain() {
      if (!this.stainDirty) return;
      this.stainDirty = false;
      const { N, wet, edge, block } = this;
      const d = this.simg.data;
      for (let k = 0; k < N; k++) {
        const p = k * 4;
        if (block[k]) { d[p + 3] = 0; continue; }
        const a = Math.min(0.66, 0.42 * wet[k] + 0.3 * edge[k]);
        d[p] = 112; d[p + 1] = 50; d[p + 2] = 10; d[p + 3] = a * 255;
      }
      this.sctx.putImageData(this.simg, 0, 0);
    }

    renderWater(time) {
      const { nx, ny, z, gx, gy, block, rowWet, refl } = this;
      // ふちがギザギザにならないよう、描画用に 3x3 で少しならす（障害物セルは 0 のまま）
      const h0 = this.h, h = this.hs;
      for (let j = 0; j < ny; j++) {
        const row = j * nx;
        if (!rowWet[j] && !(j > 0 && rowWet[j - 1]) && !(j < ny - 1 && rowWet[j + 1])) {
          for (let i = 0; i < nx; i++) h[row + i] = 0;
          continue;
        }
        for (let i = 0; i < nx; i++) {
          const k = row + i;
          if (block[k] || i === 0 || j === 0 || i === nx - 1 || j === ny - 1) { h[k] = h0[k]; continue; }
          h[k] = h0[k] * 0.4 + (h0[k - 1] + h0[k + 1] + h0[k - nx] + h0[k + nx]) * 0.1 +
                 (h0[k - nx - 1] + h0[k - nx + 1] + h0[k + nx - 1] + h0[k + nx + 1]) * 0.05;
        }
      }
      const W2 = nx * 2, H2 = ny * 2;
      // 表面の傾き
      for (let j = 1; j < ny - 1; j++) {
        if (!rowWet[j] && !rowWet[j - 1] && !rowWet[j + 1]) continue;
        const row = j * nx;
        for (let i = 1; i < nx - 1; i++) {
          const k = row + i;
          const hk = h[k];
          if (hk < 0.01) { gx[k] = 0; gy[k] = 0; continue; }
          const H = z[k] + hk;
          const hl = h[k - 1] > 0.01 ? z[k - 1] + h[k - 1] : H;
          const hr = h[k + 1] > 0.01 ? z[k + 1] + h[k + 1] : H;
          const hu = h[k - nx] > 0.01 ? z[k - nx] + h[k - nx] : H;
          const hd = h[k + nx] > 0.01 ? z[k + nx] + h[k + nx] : H;
          gx[k] = G.clamp(hr - hl, -1.5, 1.5);
          gy[k] = G.clamp(hd - hu, -1.5, 1.5);
        }
      }
      const data = this.wimg.data;
      data.fill(0);
      const LX = -0.55, LY = -0.83;
            for (let py = 0; py < H2; py++) {
        let cy = (py + 0.5) * 0.5 - 0.5;
        if (cy < 0) cy = 0;
        let j0 = Math.floor(cy); if (j0 > ny - 2) j0 = ny - 2;
        if (!rowWet[j0] && !rowWet[j0 + 1]) continue;
        const fy = cy - j0;
        const r0 = j0 * nx, r1 = r0 + nx;
        for (let px = 0; px < W2; px++) {
          let cx = (px + 0.5) * 0.5 - 0.5;
          if (cx < 0) cx = 0;
          let i0 = Math.floor(cx); if (i0 > nx - 2) i0 = nx - 2;
          const fx = cx - i0;
          const k00 = r0 + i0, k10 = k00 + 1, k01 = r1 + i0, k11 = k01 + 1;
          const h00 = h[k00], h10 = h[k10], h01 = h[k01], h11 = h[k11];
          if (h00 < 0.03 && h10 < 0.03 && h01 < 0.03 && h11 < 0.03) continue;
          const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
          const hh = h00 * w00 + h10 * w10 + h01 * w01 + h11 * w11;
          if (hh < 0.035) continue;
          let a = (hh - 0.035) / 0.05; if (a > 1) a = 1; a = a * a * (3 - 2 * a);
          const sx = gx[k00] * w00 + gx[k10] * w10 + gx[k01] * w01 + gx[k11] * w11;
          const sy = gy[k00] * w00 + gy[k10] * w10 + gy[k01] * w01 + gy[k11] * w11;
          let t = hh / 1.1; if (t > 1) t = 1;
          const edge = 4 * a * (1 - a);
          let spec = (sx * LX + sy * LY) * 3.4 - 0.05;
          if (spec < 0) spec = 0; else if (spec > 1) spec = 1;
          let rx = px + Math.round(sx * 14), ry = py + Math.round(sy * 10);
          if (rx < 0) rx = 0; else if (rx >= W2) rx = W2 - 1;
          if (ry < 0) ry = 0; else if (ry >= H2) ry = H2 - 1;
          const rf = refl[ry * W2 + rx];
          // 奥側のふちは明るく光る
          let sdir = sy * 3; if (sdir > 1) sdir = 1; else if (sdir < -1) sdir = -1;
          const backEdge = edge * (0.9 + 0.1 * sdir);
          const inner = hh < 0.16 ? (hh - 0.08) / 0.08 : 0;
          let w = backEdge + spec + rf * 0.62 + 0.035 + (inner > 0 ? 0.3 * (1 - Math.abs(inner * 2 - 1)) : 0);
          if (w > 1) w = 1;
          const ab = 0.62 + 0.26 * t;
          const R = 168 - 60 * t, Gc = 224 - 34 * t, B = 247 - 10 * t;
          const p = (py * W2 + px) * 4;
          data[p] = R + (255 - R) * w;
          data[p + 1] = Gc + (255 - Gc) * w;
          data[p + 2] = B + (255 - B) * w;
          data[p + 3] = 255 * a * (ab * (1 - w) + 0.95 * w);
        }
      }
      this.wctx.putImageData(this.wimg, 0, 0);
      this.waterDirty = false;
    }
  }

  G.TableWater = TableWater;
})();
