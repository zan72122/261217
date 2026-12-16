'use strict';
/*
 * d04 こんせん でんわ ― 音
 * すべて Web Audio で合成する（音声ファイルなし）。
 * 初回タップで AudioContext を起こし、各音を OfflineAudioContext で
 * 一度だけ描き出して音量をそろえ、以後はバッファを鳴らす。
 */
window.Snd = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let ctx = null, master = null, kicked = false;
  const bufs = {};

  /* ---------- 小道具 ---------- */
  const mkNoise = (ac) => {
    const len = Math.floor(ac.sampleRate * 1.5);
    const b = ac.createBuffer(1, len, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  };
  const noiseOf = (ac) => ac.__nz || (ac.__nz = mkNoise(ac));
  const O = (ac, type, f) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const G = (ac, v) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const F = (ac, type, f, q) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; };
  const R = (param, pts) => {
    param.setValueAtTime(pts[0][1], pts[0][0]);
    for (let k = 1; k < pts.length; k++) param.linearRampToValueAtTime(pts[k][1], pts[k][0]);
  };
  const NZ = (ac, t, dur) => {
    const s = ac.createBufferSource(); s.buffer = noiseOf(ac); s.loop = true;
    s.start(t, Math.random() * 0.5); s.stop(t + dur); return s;
  };
  const run = (nodes, t, dur) => nodes.forEach((n) => { n.start(t); n.stop(t + dur); });
  let rasp = null;
  const raspCurve = () => {
    if (rasp) return rasp;
    rasp = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; rasp[i] = Math.tanh(x * 3.2); }
    return rasp;
  };

  /* ---------- 声（8 にん分）と でんわの音 ---------- */
  const SYN = {
    // ねこ「ニャー」
    cat(ac, d, t) {
      const o = O(ac, 'sawtooth', 560);
      R(o.frequency, [[t, 540], [t + 0.13, 880], [t + 0.42, 790], [t + 0.78, 470]]);
      const v = O(ac, 'sine', 6.5), vg = G(ac, 14); v.connect(vg); vg.connect(o.frequency);
      const f1 = F(ac, 'bandpass', 900, 4); R(f1.frequency, [[t, 650], [t + 0.16, 1300], [t + 0.5, 1000], [t + 0.8, 650]]);
      const f2 = F(ac, 'bandpass', 2600, 6); R(f2.frequency, [[t, 3000], [t + 0.25, 2300], [t + 0.8, 1500]]);
      const g = G(ac, 0); R(g.gain, [[t, 0], [t + 0.07, 1], [t + 0.5, 0.85], [t + 0.82, 0]]);
      const g2 = G(ac, 0.55);
      o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g2); g2.connect(g); g.connect(d);
      run([o, v], t, 0.85);
    },
    // やかん「ピーッ」
    kettle(ac, d, t) {
      const D = 1.4;
      const o = O(ac, 'sine', 1900); R(o.frequency, [[t, 1650], [t + 0.35, 2100], [t + D, 2200]]);
      const o2 = O(ac, 'sine', 3800); R(o2.frequency, [[t, 3300], [t + 0.35, 4200], [t + D, 4400]]);
      const v = O(ac, 'sine', 7.5), vg = G(ac, 22), vg2 = G(ac, 44);
      v.connect(vg); vg.connect(o.frequency); v.connect(vg2); vg2.connect(o2.frequency);
      const g = G(ac, 0); R(g.gain, [[t, 0], [t + 0.3, 0.9], [t + D - 0.25, 1], [t + D, 0]]);
      const h = G(ac, 0.12); o2.connect(h); h.connect(g); o.connect(g); g.connect(d);
      const n = NZ(ac, t, D), nf = F(ac, 'bandpass', 2100, 5), ng = G(ac, 0);
      R(ng.gain, [[t, 0], [t + 0.12, 0.6], [t + D - 0.2, 0.35], [t + D, 0]]);
      n.connect(nf); nf.connect(ng); ng.connect(d);
      run([o, o2, v], t, D);
    },
    // いぬ「ワンワン」
    dog(ac, d, t) {
      const bark = (t0, p) => {
        const o = O(ac, 'sawtooth', 300 * p);
        R(o.frequency, [[t0, 300 * p], [t0 + 0.035, 470 * p], [t0 + 0.15, 200 * p]]);
        const lp = F(ac, 'lowpass', 600, 3); R(lp.frequency, [[t0, 450], [t0 + 0.04, 2300], [t0 + 0.16, 700]]);
        const pk = F(ac, 'peaking', 1100, 1.5); pk.gain.value = 8;
        const g = G(ac, 0); R(g.gain, [[t0, 0], [t0 + 0.015, 1], [t0 + 0.09, 0.65], [t0 + 0.17, 0]]);
        o.connect(lp); lp.connect(pk); pk.connect(g); g.connect(d);
        const n = NZ(ac, t0, 0.12), nf = F(ac, 'bandpass', 1600, 0.9), ng = G(ac, 0);
        R(ng.gain, [[t0, 0], [t0 + 0.01, 0.35], [t0 + 0.05, 0.08], [t0 + 0.11, 0]]);
        n.connect(nf); nf.connect(ng); ng.connect(d);
        run([o], t0, 0.18);
      };
      bark(t, 1); bark(t + 0.27, 0.94);
    },
    // ぶた「ブーブー」
    pig(ac, d, t) {
      const grunt = (t0, dur, p) => {
        const o = O(ac, 'sawtooth', 130 * p); R(o.frequency, [[t0, 140 * p], [t0 + dur, 100 * p]]);
        const am = O(ac, 'square', 30), amg = G(ac, 0.45), vca = G(ac, 0.55);
        am.connect(amg); amg.connect(vca.gain);
        const lp = F(ac, 'lowpass', 600, 7); R(lp.frequency, [[t0, 350], [t0 + 0.07, 850], [t0 + dur, 420]]);
        const g = G(ac, 0); R(g.gain, [[t0, 0], [t0 + 0.03, 1], [t0 + dur - 0.07, 0.8], [t0 + dur, 0]]);
        o.connect(vca); vca.connect(lp); lp.connect(g); g.connect(d);
        run([o, am], t0, dur);
      };
      grunt(t, 0.27, 1); grunt(t + 0.36, 0.32, 0.92);
    },
    // うし「モー」
    cow(ac, d, t) {
      const D = 1.35;
      const o = O(ac, 'sawtooth', 150); R(o.frequency, [[t, 155], [t + 0.3, 140], [t + D, 108]]);
      const o2 = O(ac, 'sawtooth', 150); o2.detune.value = 12; R(o2.frequency, [[t, 155], [t + 0.3, 140], [t + D, 108]]);
      const v = O(ac, 'sine', 5), vg = G(ac, 3); v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
      const lp = F(ac, 'lowpass', 300, 6); R(lp.frequency, [[t, 240], [t + 0.4, 950], [t + 0.95, 700], [t + D, 320]]);
      const g = G(ac, 0); R(g.gain, [[t, 0], [t + 0.2, 1], [t + D - 0.35, 0.85], [t + D, 0]]);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(d);
      run([o, o2, v], t, D);
    },
    // あひる「ガーガー」
    duck(ac, d, t) {
      const q = (t0, p) => {
        const dur = 0.2;
        const o = O(ac, 'sawtooth', 240 * p); R(o.frequency, [[t0, 250 * p], [t0 + 0.05, 275 * p], [t0 + dur, 190 * p]]);
        const sh = ac.createWaveShaper(); sh.curve = raspCurve();
        const b1 = F(ac, 'bandpass', 1200, 4), b2 = F(ac, 'bandpass', 2500, 5);
        const g = G(ac, 0); R(g.gain, [[t0, 0], [t0 + 0.02, 1], [t0 + 0.12, 0.8], [t0 + dur, 0]]);
        const g2 = G(ac, 0.6);
        o.connect(sh); sh.connect(b1); sh.connect(b2); b1.connect(g); b2.connect(g2); g2.connect(g); g.connect(d);
        run([o], t0, dur);
      };
      q(t, 1); q(t + 0.26, 0.95);
    },
    // かえる「ケロケロ」
    frog(ac, d, t) {
      const k = (t0, p) => {
        const dur = 0.2;
        const o = O(ac, 'sawtooth', 480 * p); R(o.frequency, [[t0, 560 * p], [t0 + dur, 400 * p]]);
        const am = O(ac, 'square', 48), amg = G(ac, 0.5), vca = G(ac, 0.5);
        am.connect(amg); amg.connect(vca.gain);
        const bp = F(ac, 'bandpass', 1000, 5); R(bp.frequency, [[t0, 1700], [t0 + 0.05, 1150], [t0 + dur, 800]]);
        const g = G(ac, 0); R(g.gain, [[t0, 0], [t0 + 0.008, 1], [t0 + 0.045, 0.35], [t0 + 0.07, 0.95], [t0 + dur, 0]]);
        o.connect(vca); vca.connect(bp); bp.connect(g); g.connect(d);
        run([o, am], t0, dur);
      };
      k(t, 1); k(t + 0.3, 0.95);
    },
    // ひよこ「ピヨピヨ」
    chick(ac, d, t) {
      const c = (t0, p) => {
        const o = O(ac, 'sine', 3000 * p); R(o.frequency, [[t0, 2500 * p], [t0 + 0.045, 3900 * p], [t0 + 0.11, 3200 * p]]);
        const g = G(ac, 0); R(g.gain, [[t0, 0], [t0 + 0.015, 1], [t0 + 0.08, 0.7], [t0 + 0.12, 0]]);
        o.connect(g); g.connect(d); run([o], t0, 0.13);
      };
      c(t, 1); c(t + 0.17, 1.04); c(t + 0.34, 0.98);
    },

    // ダイヤルの カチッ
    tick(ac, d, t) {
      const n = NZ(ac, t, 0.02), f = F(ac, 'bandpass', 3200, 2.5), g = G(ac, 0);
      R(g.gain, [[t, 0], [t + 0.002, 1], [t + 0.015, 0]]);
      n.connect(f); f.connect(g); g.connect(d);
      const o = O(ac, 'triangle', 1500), g2 = G(ac, 0);
      R(g2.gain, [[t, 0], [t + 0.002, 0.4], [t + 0.012, 0]]);
      o.connect(g2); g2.connect(d); run([o], t, 0.02);
    },
    // ベル「ジリリリン」
    ring(ac, d, t) {
      const D = 0.9;
      const am = O(ac, 'square', 22), amg = G(ac, 0.5), vca = G(ac, 0.5);
      am.connect(amg); amg.connect(vca.gain);
      [[1180, 1], [1770, 0.6], [2650, 0.35], [3540, 0.2]].forEach(([f, a]) => {
        const o = O(ac, 'sine', f), g = G(ac, a); o.connect(g); g.connect(vca); run([o], t, D);
      });
      const env = G(ac, 0); R(env.gain, [[t, 0], [t + 0.01, 1], [t + D - 0.25, 0.8], [t + D, 0]]);
      vca.connect(env); env.connect(d); run([am], t, D);
    },
    // プラグが ささる「カチャッ」
    plug(ac, d, t) {
      [0, 0.055].forEach((dt, k) => {
        const t0 = t + dt;
        const n = NZ(ac, t0, 0.04), f = F(ac, 'bandpass', k ? 2400 : 1600, 2), g = G(ac, 0);
        R(g.gain, [[t0, 0], [t0 + 0.002, 1], [t0 + 0.03, 0]]);
        n.connect(f); f.connect(g); g.connect(d);
      });
      const o = O(ac, 'sine', 180), g = G(ac, 0); R(o.frequency, [[t, 220], [t + 0.12, 90]]);
      R(g.gain, [[t, 0], [t + 0.005, 0.8], [t + 0.12, 0]]); o.connect(g); g.connect(d); run([o], t, 0.13);
    },
    // じゅわき「ガチャン」
    gacha(ac, d, t) {
      [0, 0.11].forEach((dt, k) => {
        const t0 = t + dt;
        const n = NZ(ac, t0, 0.1), f = F(ac, 'lowpass', k ? 2200 : 1100, 1), g = G(ac, 0);
        R(g.gain, [[t0, 0], [t0 + 0.004, k ? 0.6 : 1], [t0 + 0.08, 0]]);
        n.connect(f); f.connect(g); g.connect(d);
        const o = O(ac, 'sine', 140), og = G(ac, 0); R(o.frequency, [[t0, 160], [t0 + 0.1, 70]]);
        R(og.gain, [[t0, 0], [t0 + 0.004, k ? 0.5 : 1], [t0 + 0.12, 0]]); o.connect(og); og.connect(d); run([o], t0, 0.13);
      });
    },
    // ねらいが あったときの「ポン」
    pon(ac, d, t) {
      const o = O(ac, 'sine', 880), g = G(ac, 0);
      R(g.gain, [[t, 0], [t + 0.005, 1], [t + 0.3, 0]]); o.connect(g); g.connect(d);
      const o2 = O(ac, 'sine', 1760), g2 = G(ac, 0);
      R(g2.gain, [[t, 0], [t + 0.005, 0.3], [t + 0.12, 0]]); o2.connect(g2); g2.connect(d);
      run([o, o2], t, 0.32);
    },
    // もどる ダイヤルの「ジー」
    whirr(ac, d, t) {
      const D = 1.0;
      const n = NZ(ac, t, D), f = F(ac, 'bandpass', 520, 1.4), g = G(ac, 0.5);
      n.connect(f); f.connect(g); g.connect(d);
      const o = O(ac, 'sawtooth', 62), lp = F(ac, 'lowpass', 300, 1), og = G(ac, 0.25);
      o.connect(lp); lp.connect(og); og.connect(d); run([o], t, D);
    },
    // ぜんいん つながった ときの「キラリン」
    kira(ac, d, t) {
      [1568, 2093, 2637, 3136].forEach((f, k) => {
        const t0 = t + k * 0.09;
        const o = O(ac, 'triangle', f), g = G(ac, 0);
        R(g.gain, [[t0, 0], [t0 + 0.006, 1], [t0 + 0.4, 0]]); o.connect(g); g.connect(d); run([o], t0, 0.42);
      });
    },
  };

  const DUR = {
    cat: 0.85, kettle: 1.4, dog: 0.47, pig: 0.68, cow: 1.35, duck: 0.46, frog: 0.5, chick: 0.47,
    tick: 0.03, ring: 0.9, plug: 0.14, gacha: 0.25, pon: 0.32, whirr: 1.0, kira: 0.7,
  };
  // 聞こえの大きさ（だいたいの RMS）。高い音は小さめ。
  const LOUD = { cat: 0.17, kettle: 0.07, dog: 0.18, pig: 0.17, cow: 0.17, duck: 0.15, frog: 0.15, chick: 0.075 };
  const PEAK = { tick: 0.45, ring: 0.32, plug: 0.7, gacha: 0.7, pon: 0.32, whirr: 0.16, kira: 0.3 };

  function normalize(buf, key) {
    const x = buf.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > peak) peak = a; }
    if (peak < 1e-6) return;
    let gain;
    if (LOUD[key]) {
      const win = Math.floor(buf.sampleRate * 0.02), rms = [];
      for (let s = 0; s + win <= x.length; s += win) {
        let acc = 0; for (let i = s; i < s + win; i++) acc += x[i] * x[i];
        rms.push(Math.sqrt(acc / win));
      }
      rms.sort((a, b) => a - b);
      const loud = rms[Math.floor(rms.length * 0.9)] || peak;
      gain = Math.min(LOUD[key] / loud, 0.95 / peak);
    } else {
      gain = PEAK[key] / peak;
    }
    for (let i = 0; i < x.length; i++) x[i] *= gain;
  }

  function renderOne(key) {
    if (!OAC) return Promise.resolve();
    const sr = 44100, len = Math.ceil(sr * (DUR[key] + 0.06));
    let oac;
    try { oac = new OAC(1, len, sr); } catch (e) { return Promise.resolve(); }
    SYN[key](oac, oac.destination, 0.01);
    return new Promise((res) => {
      let done = false;
      const fin = (b) => { if (!done) { done = true; res(b); } };
      oac.oncomplete = (e) => fin(e.renderedBuffer);
      try {
        const p = oac.startRendering();
        if (p && p.then) p.then(fin, () => fin(null));
      } catch (e) { fin(null); }
    }).then((b) => { if (b) { normalize(b, key); bufs[key] = b; } });
  }

  async function renderAll() {
    for (const key of Object.keys(SYN)) {
      try { await renderOne(key); } catch (e) { /* その音は ライブ合成で 代用 */ }
    }
  }

  function unlock() {
    if (!AC) return;
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* noop */ }
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 4;
      comp.attack.value = 0.003; comp.release.value = 0.2;
      master = ctx.createGain(); master.gain.value = 0.9;
      master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) { /* noop */ } }
    if (!kicked) {
      kicked = true;
      const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
      s.buffer = b; s.connect(ctx.destination); s.start(0);
      renderAll();
    }
  }

  function play(key, opt = {}) {
    const rate = opt.rate || 1;
    const len = (opt.dur || DUR[key]) / rate;
    if (!ctx || ctx.state !== 'running') return len;
    const t = ctx.currentTime + (opt.delay || 0) + 0.01;
    const vol = opt.vol == null ? 1 : opt.vol;
    const g = ctx.createGain(); g.connect(master);
    g.gain.setValueAtTime(vol, t);
    if (opt.dur) { g.gain.setValueAtTime(vol, t + opt.dur - 0.06); g.gain.linearRampToValueAtTime(0, t + opt.dur); }
    const b = bufs[key];
    if (b) {
      const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
      if (opt.loop) s.loop = true;
      s.connect(g); s.start(t);
      if (opt.dur) s.stop(t + opt.dur + 0.02);
      s.onended = () => { try { g.disconnect(); } catch (e) { /* noop */ } };
    } else {
      const lg = G(ctx, LOUD[key] ? 0.35 : 0.3); lg.connect(g);
      try { SYN[key](ctx, lg, t); } catch (e) { /* noop */ }
      setTimeout(() => { try { g.disconnect(); } catch (e) { /* noop */ } }, (DUR[key] + 0.5) * 1000);
    }
    return len;
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { try { ctx.suspend(); } catch (e) { /* noop */ } }
  });

  return {
    unlock,
    voice: (id, opt) => play(id, opt),
    fx: (key, opt) => play(key, opt),
    whirr: (sec) => { if (sec > 0.05) play('whirr', { dur: Math.min(sec, 1.4), loop: true, vol: 1 }); },
    dur: (key) => DUR[key] || 0.5,
    ready: () => Object.keys(bufs).length,
    // テスト用：描き出した音の 長さと大きさ
    _stats: () => Object.fromEntries(Object.entries(bufs).map(([k, b]) => {
      const x = b.getChannelData(0); let p = 0, s = 0;
      for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; s += x[i] * x[i]; }
      return [k, { sec: +(b.duration.toFixed(2)), peak: +p.toFixed(3), rms: +Math.sqrt(s / x.length).toFixed(4) }];
    })),
    _ctx: () => ctx,
  };
})();
