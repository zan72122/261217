/*
 * d02 sound: everything is synthesised with Web Audio (no files).
 * Each spot on the board has its own pentatonic note, so a scattered group
 * sounds like loose wind chimes and a synchronised group rings as one chord.
 */
(function (root) {
  'use strict';

  var NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

  var ctx = null, out = null, dry = null, wet = null, noiseBuf = null;
  var rollGain = null, padGain = null, unlocked = false, muted = false;

  function now() { return ctx ? ctx.currentTime : 0; }

  function makeNoise(sec) {
    var len = Math.floor(ctx.sampleRate * sec);
    var b = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function makeReverb(sec) {
    var len = Math.floor(ctx.sampleRate * sec);
    var b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c);
      for (var i = 0; i < len; i++) {
        var t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (i < 200 ? i / 200 : 1);
      }
    }
    var cv = ctx.createConvolver();
    cv.buffer = b;
    return cv;
  }

  function init() {
    if (ctx) return;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    out = ctx.createGain(); out.gain.value = 0.9;
    out.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.gain.value = 1; dry.connect(out);
    var rv = makeReverb(2.2);
    wet = ctx.createGain(); wet.gain.value = 0.32;
    wet.connect(rv); rv.connect(out);
    noiseBuf = makeNoise(1.5);

    // rolling cans: filtered noise whose level follows the board speed
    var ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.7;
    var bp = ctx.createBiquadFilter(); bp.type = 'peaking'; bp.frequency.value = 140; bp.gain.value = 8;
    rollGain = ctx.createGain(); rollGain.gain.value = 0;
    ns.connect(lp); lp.connect(bp); bp.connect(rollGain); rollGain.connect(dry);
    ns.start();

    // warm pad that swells with harmony
    padGain = ctx.createGain(); padGain.gain.value = 0;
    var plp = ctx.createBiquadFilter(); plp.type = 'lowpass'; plp.frequency.value = 900;
    padGain.connect(plp); plp.connect(dry); plp.connect(wet);
    [130.81, 196.0, 261.63, 329.63].forEach(function (f, i) {
      var o = ctx.createOscillator(); o.type = i === 3 ? 'sine' : 'triangle';
      o.frequency.value = f; o.detune.value = (i - 1.5) * 4;
      var g = ctx.createGain(); g.gain.value = [0.5, 0.35, 0.28, 0.2][i];
      o.connect(g); g.connect(padGain); o.start();
    });
  }

  function unlock() {
    init();
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume();
    if (!unlocked) {
      var b = ctx.createBuffer(1, 1, 22050);
      var s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
      unlocked = true;
    }
  }

  function ready() { return ctx && ctx.state === 'running' && !muted; }

  function panNode(pan) {
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0));
      return p;
    }
    return ctx.createGain();
  }

  function route(node, pan, wetAmt) {
    var p = panNode(pan);
    node.connect(p);
    p.connect(dry);
    if (wetAmt) { var w = ctx.createGain(); w.gain.value = wetAmt; p.connect(w); w.connect(wet); }
  }

  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function bell(freq, t, gain, pan, decay) {
    var g = ctx.createGain();
    env(g, t, 0.004, gain, decay || 0.9);
    [[1, 1, 'sine'], [2.0, 0.22, 'sine'], [3.01, 0.07, 'sine']].forEach(function (h) {
      var o = ctx.createOscillator(); o.type = h[2]; o.frequency.value = freq * h[0];
      var hg = ctx.createGain(); hg.gain.value = h[1];
      o.connect(hg); hg.connect(g);
      o.start(t); o.stop(t + (decay || 0.9) + 0.1);
    });
    route(g, pan, 0.6);
  }

  function click(t, freq, gain, pan, len) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 5;
    var g = ctx.createGain();
    env(g, t, 0.002, gain, len || 0.035);
    s.connect(f); f.connect(g);
    s.start(t, Math.random() * 1.2, 0.1);
    route(g, pan, 0.15);
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * 0.42;
    var og = ctx.createGain(); env(og, t, 0.002, gain * 0.7, 0.05);
    o.connect(og); o.start(t); o.stop(t + 0.08);
    route(og, pan, 0.1);
  }

  function sweep(t, f0, f1, dur, gain, pan, type, wetAmt) {
    var o = ctx.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = ctx.createGain(); env(g, t, 0.01, gain, dur);
    o.connect(g); o.start(t); o.stop(t + dur + 0.05);
    route(g, pan, wetAmt === undefined ? 0.3 : wetAmt);
    return o;
  }

  var api = {
    NOTES: NOTES,
    unlock: unlock,
    ready: ready,
    suspend: function () { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume: function () { if (ctx && unlocked) ctx.resume(); },

    // a metronome passes the centre: tick (dir 1) rings its note, tock (dir 2) is wood only
    tick: function (note, dir, pan, scale) {
      if (!ready()) return;
      var t = now() + 0.005;
      var s = scale || 1;
      click(t, dir === 1 ? 2600 : 1700, 0.16 * s, pan, 0.03);
      if (dir === 1) bell(NOTES[note] || 440, t, 0.17 * s, pan, 1.1);
    },

    place: function (pan) {
      if (!ready()) return;
      var t = now();
      sweep(t, 380, 820, 0.1, 0.12, pan, 'sine');
    },

    land: function (pan) {
      if (!ready()) return;
      var t = now();
      sweep(t, 150, 60, 0.16, 0.28, pan, 'sine', 0.05);
      click(t, 1200, 0.18, pan, 0.05);
    },

    // finger catches a rod
    grab: function (pan) {
      if (!ready()) return;
      var t = now();
      click(t, 700, 0.22, pan, 0.06);
      sweep(t, 160, 90, 0.12, 0.2, pan, 'sine', 0.05);
    },

    // the whole board shudders and the harmony falls apart
    collapse: function (pan, sev) {
      if (!ready()) return;
      var t = now();
      var s = 0.5 + 0.5 * (sev || 1);
      var o = sweep(t + 0.02, 560, 150, 0.6, 0.13 * s, pan, 'triangle', 0.4);
      var lfo = ctx.createOscillator(); lfo.frequency.value = 13;
      var lg = ctx.createGain(); lg.gain.value = 40;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 0.7);
      sweep(t, 110, 45, 0.25, 0.3 * s, 0, 'sine', 0.05);
      var n = Math.round(4 + 5 * s);
      for (var i = 0; i < n; i++) {
        var tt = t + 0.05 + Math.random() * 0.55;
        bell(1500 + Math.random() * 1900, tt, 0.035 * s, Math.random() * 2 - 1, 0.18);
      }
    },

    // one metronome gets knocked by the shudder
    jolt: function (note, pan) {
      if (!ready()) return;
      var t = now();
      click(t, 900 + Math.random() * 500, 0.1, pan, 0.04);
      bell((NOTES[note] || 440) * (Math.random() < 0.5 ? 1.06 : 0.944), t + 0.01, 0.05, pan, 0.35);
    },

    // the group has found its common beat
    bloom: function (notes) {
      if (!ready()) return;
      var t = now() + 0.02;
      var list = notes.slice().sort(function (a, b) { return a - b; });
      list.forEach(function (n, i) { bell(NOTES[n] * 2, t + i * 0.075, 0.07, (i / Math.max(1, list.length - 1)) * 1.4 - 0.7, 1.6); });
      var top = t + list.length * 0.075 + 0.1;
      [1046.5, 1318.5, 1568.0, 2093.0].forEach(function (f, i) { bell(f, top + i * 0.11, 0.035, 0.5 - i * 0.3, 1.8); });
    },

    remove: function (pan) {
      if (!ready()) return;
      var t = now();
      sweep(t, 300, 1400, 0.28, 0.1, pan, 'sine', 0.5);
      for (var i = 0; i < 4; i++) bell(1800 + i * 420, t + 0.12 + i * 0.05, 0.03, pan, 0.4);
    },

    noRoom: function (pan) {
      if (!ready()) return;
      var t = now();
      sweep(t, 240, 200, 0.12, 0.12, pan, 'sine', 0.1);
      sweep(t + 0.16, 220, 180, 0.14, 0.12, pan, 'sine', 0.1);
    },

    // continuous layers, called every frame
    setRoll: function (v) {
      if (!ctx || !rollGain) return;
      rollGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.5, v), ctx.currentTime, 0.06);
    },
    setPad: function (h) {
      if (!ctx || !padGain) return;
      padGain.gain.setTargetAtTime(muted ? 0 : 0.05 * h, ctx.currentTime, 0.5);
    }
  };

  root.D02Audio = api;
})(this);
