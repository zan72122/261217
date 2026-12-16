/* d03 audio: WebAudio で全部合成（外部ファイルなし） */
(function () {
  'use strict';
  const G = window.G;
  let ctx = null, master = null, noiseBuf = null, unlocked = false;
  let pourNode = null, droneNode = null, flowNode = null;
  const lastPlay = {};

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(comp);
      comp.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* noop */ } }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (!c) return;
    if (!unlocked) {
      try {
        const b = c.createBuffer(1, 1, 22050);
        const s = c.createBufferSource();
        s.buffer = b; s.connect(c.destination); s.start(0);
      } catch (e) { /* noop */ }
      unlocked = true;
    }
  }

  function ready() { return ctx && ctx.state === 'running'; }
  function now() { return ctx.currentTime; }
  function throttle(key, sec) {
    if (!ctx) return false;
    const t = ctx.currentTime;
    if (lastPlay[key] && t - lastPlay[key] < sec) return false;
    lastPlay[key] = t;
    return true;
  }

  // 単音
  function tone(o) {
    if (!ready()) return;
    const t0 = now() + (o.delay || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + (o.glide || o.dur));
    const g = ctx.createGain();
    const att = o.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), t0 + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = o.lp;
      osc.connect(f); node = f;
    }
    node.connect(g);
    g.connect(o.out || master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.05);
  }

  // ノイズ
  function noise(o) {
    if (!ready()) return;
    const t0 = now() + (o.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.ftype || 'bandpass';
    f.frequency.setValueAtTime(o.f, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + (o.glide || o.dur));
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    const att = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), t0 + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + o.dur + 0.05);
  }

  // 継続音（ノイズ＋フィルタ）
  function makeLoopNoise(ftype, f, q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = ftype; filt.frequency.value = f; filt.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start();
    return { src, filt, g };
  }

  const A = {
    unlock,
    ready,
    // コインが出てくる「ちりん」
    coinSpawn() {
      if (!throttle('spawn', 0.03)) return;
      const f = 2300 + Math.random() * 500;
      tone({ f, dur: 0.16, gain: 0.05 });
      tone({ f: f * 1.51, dur: 0.12, gain: 0.025 });
    },
    // 水に入る「ぽちゃん」 tension 0..1
    plop(tension) {
      if (!throttle('plop', 0.025)) return;
      const k = 1 + tension * 0.9;
      tone({ f: 260 * k, f2: 900 * k, glide: 0.06, dur: 0.14, gain: 0.32 });
      noise({ f: 1800, dur: 0.06, gain: 0.05, q: 1.2 });
    },
    // 底に着く「ちん」（水の中でこもる）
    clink() {
      if (!throttle('clink', 0.04)) return;
      const f = 1700 + Math.random() * 600;
      tone({ f, dur: 0.12, gain: 0.05, lp: 1400 });
      tone({ f: f * 1.33, dur: 0.08, gain: 0.025, lp: 1600 });
    },
    // ドームがぷるん
    boing(h) {
      if (!throttle('boing', 0.05)) return;
      const f = 210 - Math.min(90, h * 0.3);
      tone({ f: f * 1.4, f2: f, glide: 0.18, dur: 0.28, gain: 0.07, type: 'triangle', lp: 900 });
    },
    // 満タンになった「きらん」
    full() {
      tone({ f: 1318.5, dur: 0.7, gain: 0.07 });
      tone({ f: 1975.5, dur: 0.6, gain: 0.04, delay: 0.07 });
      tone({ f: 2637, dur: 0.5, gain: 0.03, delay: 0.14 });
    },
    // しずくが縁からこぼれそう
    seep() {
      tone({ f: 1500, f2: 2600, glide: 0.08, dur: 0.12, gain: 0.05 });
    },
    // ぷるぷる（あぶない）
    wobble() {
      if (!throttle('wobble', 0.3)) return;
      tone({ f: 330, f2: 520, glide: 0.25, dur: 0.35, gain: 0.05, type: 'triangle', lp: 1200 });
      tone({ f: 340, f2: 500, glide: 0.25, dur: 0.35, gain: 0.04, type: 'triangle', lp: 1200, delay: 0.02 });
    },
    // 決壊！
    burstRise() {
      tone({ f: 300, f2: 1300, glide: 0.38, dur: 0.42, gain: 0.08, type: 'triangle' });
      tone({ f: 450, f2: 1950, glide: 0.38, dur: 0.42, gain: 0.04 });
    },
    burst(size) {
      const s = G.clamp(size, 0.3, 1);
      tone({ f: 120, f2: 38, glide: 0.4, dur: 0.55, gain: 0.55 * s + 0.2 });
      noise({ ftype: 'lowpass', f: 7000, f2: 500, glide: 1.8, dur: 2.2, gain: 0.55 * s + 0.15, attack: 0.01, q: 0.5 });
      noise({ ftype: 'bandpass', f: 900, f2: 300, glide: 2.5, dur: 3.2, gain: 0.22, attack: 0.08, q: 0.7, delay: 0.15 });
      // きらきらアルペジオ（ごほうび感）
      const notes = [1046.5, 1318.5, 1568, 2093, 2637, 3136];
      notes.forEach((f, i) => {
        tone({ f, dur: 0.9, gain: 0.06, delay: 0.45 + i * 0.085 });
        tone({ f: f * 2, dur: 0.5, gain: 0.015, delay: 0.45 + i * 0.085 });
      });
    },
    drip() {
      if (!throttle('drip', 0.06)) return;
      const f = 700 + Math.random() * 500;
      tone({ f, f2: f * 2.6, glide: 0.05, dur: 0.1, gain: 0.08 });
    },
    splash(strength) {
      if (!throttle('splash', 0.05)) return;
      const s = G.clamp(strength || 0.5, 0.1, 1);
      noise({ f: 1400, dur: 0.22, gain: 0.12 * s + 0.03, q: 0.8 });
      tone({ f: 350, f2: 1100, glide: 0.05, dur: 0.12, gain: 0.12 * s });
    },
    swish() {
      if (!throttle('swish', 0.12)) return;
      noise({ f: 700 + Math.random() * 300, dur: 0.2, gain: 0.05, q: 1.2, attack: 0.04 });
    },
    pop() {
      if (!throttle('pop', 0.05)) return;
      tone({ f: 600, f2: 1200, glide: 0.04, dur: 0.08, gain: 0.06 });
    },
    whoosh() {
      noise({ f: 500, f2: 1500, glide: 0.25, dur: 0.3, gain: 0.05, q: 0.8, attack: 0.05 });
    },
    // 注ぐ音（連続）。level 0..1 で音程が上がる
    pour(on, level) {
      if (!ready()) return;
      if (!pourNode) pourNode = makeLoopNoise('bandpass', 500, 3);
      const t = now();
      pourNode.g.gain.setTargetAtTime(on ? 0.16 : 0.0001, t, on ? 0.04 : 0.08);
      pourNode.filt.frequency.setTargetAtTime(380 + level * 1100, t, 0.05);
    },
    // テーブルを流れる音（連続）
    flow(amount) {
      if (!ready()) return;
      if (!flowNode) flowNode = makeLoopNoise('bandpass', 900, 0.6);
      const t = now();
      const a = G.clamp(amount, 0, 1);
      flowNode.g.gain.setTargetAtTime(0.0001 + a * 0.12, t, 0.15);
      flowNode.filt.frequency.setTargetAtTime(600 + a * 900, t, 0.2);
    },
    // ドキドキの持続音（tension 0..1）
    drone(tension) {
      if (!ready()) return;
      if (!droneNode) {
        const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = 196;
        const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 197.5;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 3;
        const lfoG = ctx.createGain(); lfoG.gain.value = 0.3;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
        const tremG = ctx.createGain(); tremG.gain.value = 0.7;
        const g = ctx.createGain(); g.gain.value = 0.0001;
        lfo.connect(lfoG); lfoG.connect(tremG.gain);
        o1.connect(f); o2.connect(f); f.connect(tremG); tremG.connect(g); g.connect(master);
        o1.start(); o2.start(); lfo.start();
        droneNode = { o1, o2, lfo, g, f };
      }
      const t = now();
      const k = G.clamp(tension, 0, 1);
      droneNode.g.gain.setTargetAtTime(0.0001 + k * k * 0.05, t, 0.3);
      droneNode.o1.frequency.setTargetAtTime(196 * (1 + k * 0.5), t, 0.3);
      droneNode.o2.frequency.setTargetAtTime(197.5 * (1 + k * 0.5), t, 0.3);
      droneNode.lfo.frequency.setTargetAtTime(2 + k * 7, t, 0.3);
    },
  };
  G.audio = A;
})();
