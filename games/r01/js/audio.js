'use strict';
// 音：すべて Web Audio で合成（外部ファイルなし）
window.AUD = (() => {
  let ac = null, master, sfx, music, noiseBuf, scrubG, scrubF, waterG;
  let muted = false;
  const lim = {};
  const rand = (a, b) => a + Math.random() * (b - a);
  const now = () => ac.currentTime;
  function ok(name, gapMs) {
    const t = performance.now();
    if (lim[name] && t - lim[name] < gapMs) return false;
    lim[name] = t;
    return true;
  }
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 対応していない端末は無視 */ }
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.85;
    master.connect(comp); comp.connect(ac.destination);
    sfx = ac.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
    music = ac.createGain(); music.gain.value = 0.5; music.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // こする音（ループするノイズ）
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    scrubF = ac.createBiquadFilter(); scrubF.type = 'bandpass'; scrubF.frequency.value = 2400; scrubF.Q.value = 1.1;
    scrubG = ac.createGain(); scrubG.gain.value = 0;
    s.connect(scrubF); scrubF.connect(scrubG); scrubG.connect(sfx); s.start();
    // 水の音
    const w = ac.createBufferSource(); w.buffer = noiseBuf; w.loop = true; w.playbackRate.value = 0.6;
    const wf = ac.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 1500;
    waterG = ac.createGain(); waterG.gain.value = 0;
    w.connect(wf); wf.connect(waterG); waterG.connect(sfx); w.start();
    // iOS の解錠用の無音
    const b = ac.createBuffer(1, 1, 22050); const src = ac.createBufferSource(); src.buffer = b; src.connect(ac.destination); src.start(0);
    if (ac.state !== 'running') ac.resume().catch(() => {});
    startBgm();
  }
  function tone(f, dur, o = {}) {
    if (!ac) return;
    const t0 = o.at != null ? o.at : now() + (o.delay || 0);
    const osc = ac.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + (o.glide || dur));
    if (o.vib) {
      const lfo = ac.createOscillator(); lfo.frequency.value = o.vib;
      const lg = ac.createGain(); lg.gain.value = f * 0.012;
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    }
    const g = ac.createGain();
    const v = o.vol == null ? 0.15 : o.vol;
    const at = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(o.bus || sfx);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function noise(dur, o = {}) {
    if (!ac) return;
    const t0 = now() + (o.delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = o.rate || 1;
    const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f || 1000, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
    f.Q.value = o.q || 1;
    const g = ac.createGain(); const v = o.vol || 0.1;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(o.bus || sfx);
    s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
  }
  const N = semi => 261.63 * Math.pow(2, semi / 12); // C4 基準

  const api = {
    init,
    get ready() { return !!ac && ac.state === 'running'; },
    get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, now(), 0.05); },
    setScrub(level) {
      if (!ac) return;
      scrubG.gain.setTargetAtTime(Math.min(1, level) * 0.07, now(), 0.04);
      scrubF.frequency.setTargetAtTime(1700 + Math.min(1, level) * 1800, now(), 0.06);
    },
    setWater(level) { if (ac) waterG.gain.setTargetAtTime(level * 0.1, now(), 0.08); },
    squeak() { if (!ok('sq', 75)) return; const f = rand(1500, 2400); tone(f, 0.09, { type: 'triangle', f2: f * 1.35, vol: 0.04 }); tone(f * 2, 0.06, { vol: 0.015, f2: f * 2.6 }); },
    pop() { if (!ok('pop', 40)) return; const f = rand(600, 1300); tone(f, 0.07, { f2: f * 1.8, glide: 0.04, vol: 0.08 }); },
    bigPop() { tone(320, 0.2, { f2: 950, glide: 0.08, vol: 0.14 }); noise(0.1, { type: 'highpass', f: 3500, vol: 0.05 }); },
    clink(delay = 0) { if (!delay && !ok('clink', 45)) return; const f = rand(1900, 2600); [1, 2.76, 5.4].forEach((m, i) => tone(f * m, 0.32 - i * 0.08, { vol: 0.045 / (i + 1), delay })); },
    clatter(n = 4) { for (let i = 0; i < n; i++) api.clink(i * rand(0.05, 0.11) + 0.001); },
    part() { if (!ok('part', 45)) return; const f = rand(2500, 3300); tone(f, 0.17, { type: 'triangle', vol: 0.045 }); tone(f * 1.5, 0.11, { vol: 0.025, delay: 0.03 }); },
    sparkle() { [0, 4, 7, 12, 16].forEach((s, i) => { const f = N(s + 24); tone(f, 0.55, { vol: 0.05, delay: i * 0.065 }); tone(f * 2, 0.25, { type: 'triangle', vol: 0.015, delay: i * 0.065 }); }); },
    shine() { if (!ok('shine', 120)) return; tone(N(rand(28, 36) | 0), 0.4, { vol: 0.025 }); },
    splash() { noise(0.5, { type: 'lowpass', f: 2600, f2: 400, vol: 0.1 }); noise(0.25, { type: 'highpass', f: 3000, vol: 0.03 }); },
    drip() { if (!ok('drip', 60)) return; const f = rand(900, 1500); tone(f, 0.09, { f2: f * 1.7, glide: 0.05, vol: 0.05 }); },
    snap() { tone(170, 0.18, { f2: 70, vol: 0.28 }); noise(0.05, { type: 'highpass', f: 2200, vol: 0.09 }); tone(1300, 0.08, { type: 'square', vol: 0.02 }); },
    paint() { noise(0.4, { type: 'bandpass', f: 900, f2: 230, q: 0.8, vol: 0.18 }); tone(300, 0.16, { f2: 110, vol: 0.12, delay: 0.05 }); },
    fanfare() {
      [[0, 0], [4, 0.12], [7, 0.24], [12, 0.36], [7, 0.52], [12, 0.62]].forEach(([s, d]) => {
        tone(N(s + 12), 0.4, { type: 'triangle', vol: 0.09, delay: d });
        tone(N(s), 0.4, { vol: 0.04, delay: d });
      });
      setTimeout(() => api.sparkle(), 700);
    },
    jarFull() { for (let i = 0; i < 8; i++) tone(N(i * 2 + 12), 0.25, { type: 'triangle', vol: 0.05, delay: i * 0.05 }); },
    glint() { if (!ok('gl', 900)) return; [2093, 2637, 3136, 4186].forEach((f, i) => tone(f, 0.5, { vol: 0.025, delay: i * 0.06, vib: 7 })); },
    boing() { tone(170, 0.38, { f2: 620, glide: 0.13, vol: 0.12 }); tone(620, 0.25, { f2: 300, vol: 0.05, delay: 0.13 }); },
    whoosh() { noise(0.45, { type: 'bandpass', f: 300, f2: 2400, q: 0.7, vol: 0.11 }); },
    thump() { tone(95, 0.35, { f2: 40, vol: 0.4 }); noise(0.2, { type: 'lowpass', f: 600, vol: 0.18 }); },
    chug() { if (!ok('chug', 200)) return; noise(0.12, { type: 'lowpass', f: 320, vol: 0.05 }); },
    toot(i = 0) { const f = N([0, 4, 7, 9, 12, 16, 19, 21, 24, 28][i % 10]); tone(f, 0.3, { type: 'square', vol: 0.03 }); tone(f, 0.35, { type: 'triangle', vol: 0.07 }); },
    pon() { tone(520, 0.12, { f2: 1100, glide: 0.06, vol: 0.12 }); },
    hum() {
      // おばあちゃんの「ふふふ♪」
      [[7, 0, 0.3], [9, 0.18, 0.3], [12, 0.36, 0.5]].forEach(([s, d, du]) => tone(N(s), du, { vol: 0.07, delay: d, vib: 5, attack: 0.04 }));
    },
    note(i) { const sc = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]; const f = N(sc[i % 10] + 12); tone(f, 0.9, { vol: 0.07 }); tone(f * 2, 0.4, { vol: 0.02 }); },
    musicBox(seq, gap = 0.2) { seq.forEach((s, i) => { const f = N(s + 12); tone(f, 0.9, { vol: 0.06, delay: i * gap }); tone(f * 2, 0.4, { vol: 0.018, delay: i * gap }); }); },
    firework() { noise(0.6, { type: 'lowpass', f: 1800, f2: 200, vol: 0.12 }); for (let i = 0; i < 4; i++) tone(N(24 + [0, 4, 7, 12][i]), 0.3, { vol: 0.03, delay: 0.05 + i * 0.04 }); },
  };

  // ---- やさしい BGM（オルゴール風、ペンタトニック）----
  const CH = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]]; // C Am F G
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  let step = 0, nextT = 0, mel = 5;
  function startBgm() {
    nextT = now() + 0.3;
    setInterval(sched, 100);
  }
  function sched() {
    if (!ac || ac.state !== 'running') return;
    if (nextT < now() - 1) nextT = now() + 0.1;
    while (nextT < now() + 0.3) { playStep(step, nextT); nextT += 0.4; step++; }
  }
  function playStep(s, t) {
    if (muted) return;
    const bar = Math.floor(s / 8) % 4, st = s % 8, ch = CH[bar];
    if (st === 0) {
      ch.forEach(n => tone(N(n), 3.0, { type: 'triangle', vol: 0.016, at: t, attack: 0.6, bus: music }));
      tone(N(ch[0] - 12), 1.4, { vol: 0.05, at: t, attack: 0.02, bus: music });
    }
    if (st === 4) tone(N(ch[2] - 12), 1.2, { vol: 0.035, at: t, attack: 0.02, bus: music });
    const p = st % 2 === 0 ? 0.55 : 0.22;
    if (Math.random() < p) {
      mel = Math.max(0, Math.min(SCALE.length - 1, mel + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      let semi = SCALE[mel] + 12;
      if (st === 0) { // 小節の頭は和音の音へ寄せる
        const tgt = ch.map(n => ((n % 12) + 12) % 12);
        while (!tgt.includes(((semi % 12) + 12) % 12)) semi++;
      }
      tone(N(semi), 1.1, { vol: 0.035, at: t, bus: music });
      tone(N(semi + 12), 0.5, { vol: 0.01, at: t, bus: music });
    }
  }
  return api;
})();
