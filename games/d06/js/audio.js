'use strict';
// 音はすべて WebAudio の合成音。最初のタッチで はじめる。
window.SND = (function () {
  let ac = null, out = null, noiseBuf = null;
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -20; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
    out = ac.createGain(); out.gain.value = 0.6;
    out.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // iOS のロック解除用に無音を一回
    const o = ac.createOscillator(), g = ac.createGain(); g.gain.value = 0.0001; o.connect(g); g.connect(out); o.start(); o.stop(ac.currentTime + 0.02);
  }
  const ok = () => ac && ac.state === 'running';

  function osc(type, f, t0, dur, peak, a, f1) {
    a = a || 0.006;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + a + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dur);
    o.connect(g); g.connect(out);
    o.start(t0); o.stop(t0 + a + dur + 0.05);
  }
  function bell(f, t0, peak, dur) {
    osc('sine', f, t0, dur, peak, 0.004);
    osc('sine', f * 2.01, t0, dur * 0.55, peak * 0.3, 0.004);
    osc('sine', f * 3.97, t0, dur * 0.25, peak * 0.1, 0.003);
  }
  function noise(t0, dur, peak, f0, f1, q) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q || 1.2;
    bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(bp); bp.connect(g); g.connect(out); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  const T = () => ac.currentTime + 0.01;

  return {
    init,
    suspend(on) { if (!ac) return; if (on) ac.suspend(); else ac.resume(); },
    // 回すときの カチ…カチ
    tick(k) { if (!ok()) return; osc('triangle', 1500 + (k % 2) * 260, T(), 0.03, 0.02, 0.002); },
    // 近づくと 高くなる ベル
    warm(l) { if (!ok()) return; const t = T(); bell([659.25, 783.99, 1046.5][l - 1], t, 0.05 + l * 0.012, 0.7); },
    snap() { if (!ok()) return; const t = T(); bell(1046.5, t, 0.11, 1.0); bell(1318.51, t + 0.03, 0.09, 1.0); bell(1567.98, t + 0.06, 0.08, 1.1); noise(t, 0.25, 0.04, 3000, 8000, 2); },
    snapSmall() { if (!ok()) return; const t = T(); bell(1046.5, t, 0.08, 0.8); bell(1567.98, t + 0.05, 0.06, 0.9); },
    arp() { if (!ok()) return; const t = T(); for (let i = 0; i < 8; i++) bell(PENTA[i + 2], t + 0.1 + i * 0.075, 0.055, 0.5); },
    voice(kind) {
      if (!ok()) return; const t = T();
      if (kind === 'balloon') { osc('sine', 330, t, 0.16, 0.12, 0.01, 520); osc('sine', 392, t + 0.2, 0.2, 0.12, 0.01, 700); bell(1318.51, t + 0.42, 0.05, 0.5); }
      else if (kind === 'mobile') { for (let k = 0; k < 3; k++) osc('sine', 2300 + k * 120, t + k * 0.1, 0.06, 0.06, 0.004, 3600); }
      else if (kind === 'glass') { for (let i = 0; i < 7; i++) bell(PENTA[4 + (i % 6)], t + i * 0.05, 0.035, 0.45); }
      else if (kind === 'beads') { for (let i = 0; i < 5; i++) osc('sine', 320 + Math.random() * 220, t + i * 0.11, 0.07, 0.08, 0.004, 900 + Math.random() * 500); }
      else if (kind === 'wire') { osc('sine', 240, t, 0.22, 0.1, 0.01, 640); osc('sine', 300, t + 0.26, 0.2, 0.08, 0.01, 720); }
    },
    whoosh() { if (!ok()) return; noise(T(), 0.5, 0.06, 500, 2400, 1.4); },
    pop() { if (!ok()) return; const t = T(); osc('sine', 700, t, 0.08, 0.1, 0.003, 1300); bell(1760, t + 0.06, 0.05, 0.4); },
    tap() { if (!ok()) return; bell(PENTA[2 + Math.floor(Math.random() * 6)], T(), 0.045, 0.4); },
    swap() { if (!ok()) return; const t = T(); noise(t, 0.4, 0.04, 1800, 500, 1.2); bell(783.99, t + 0.25, 0.04, 0.5); bell(1046.5, t + 0.35, 0.04, 0.6); },
    finale() {
      if (!ok()) return; const t = T();
      const mel = [0, 2, 4, 5, 4, 5, 7, 9, 7, 10];
      mel.forEach((m, i) => bell(PENTA[m], t + i * 0.16, 0.06, 0.6));
      [261.63, 329.63, 392].forEach((f, i) => osc('triangle', f, t + 1.6, 1.2, 0.04, 0.02));
    },
  };
})();
