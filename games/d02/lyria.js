// Lyria 4 added audio layer (261217, Carbon design). Addition only: no existing audio code is modified.
// BGM and scene tracks are Lyria 4 generated files under audio/. This layer uses its own
// AudioContext, started on the first pointerdown. On file:// it stays silent (fetch fallback).
(function () {
  var CFG = window.LYRIA_CFG || { bgmGain: 0.07, sceneGain: 0.15, sceneFadeIn: 0.15 };
  var ac = null, bgmGain = null, sceneBuf = null, sceneSrc = null, started = false, phasePlayed = false, duckTimer = null;
  function url(name) { return new URL('audio/' + name, document.baseURI).href; }
  function fetchBuf(name) {
    return fetch(url(name)).then(function (r) { if (!r.ok) throw new Error('fetch'); return r.arrayBuffer(); })
      .then(function (ab) { return ac.decodeAudioData(ab); });
  }
  function start() {
    if (started) return; started = true;
    if (location.protocol === 'file:') return;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    if (ac.resume) ac.resume();
    bgmGain = ac.createGain(); bgmGain.gain.value = 0; bgmGain.connect(ac.destination);
    fetchBuf('lyria_bgm.mp3').then(function (buf) {
      var src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(bgmGain); src.start();
      bgmGain.gain.setTargetAtTime(CFG.bgmGain, ac.currentTime, 0.8);
    }).catch(function () {});
    fetchBuf('lyria_scene.mp3').then(function (buf) { sceneBuf = buf; }).catch(function () {});
  }
  function duckTo(mult, tc) { if (bgmGain && ac) bgmGain.gain.setTargetAtTime(CFG.bgmGain * mult, ac.currentTime, tc || 0.3); }
  window.LYRIA = {
    start: start,
    duck: function (mult, hold) {
      duckTo(mult, 0.1);
      if (duckTimer) clearTimeout(duckTimer);
      duckTimer = setTimeout(function () { duckTo(1, 0.8); }, (hold || 0.5) * 1000);
    },
    scene: function (delay) {
      if (!ac || !sceneBuf) return;
      var t0 = ac.currentTime + (delay || 0);
      if (sceneSrc) { try { sceneSrc.stop(); } catch (e) {} }
      var g = ac.createGain(); g.connect(ac.destination);
      var src = ac.createBufferSource(); src.buffer = sceneBuf; src.connect(g);
      var fi = CFG.sceneFadeIn || 0.15, fo = 0.4, dur = sceneBuf.duration;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(CFG.sceneGain, 0.0002), t0 + fi);
      g.gain.setValueAtTime(CFG.sceneGain, Math.max(t0 + fi, t0 + dur - fo));
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      if (bgmGain) {
        bgmGain.gain.setTargetAtTime(0.0001, t0, 0.3);
        bgmGain.gain.setTargetAtTime(CFG.bgmGain, t0 + dur, 0.8);
      }
      src.start(t0); src.stop(t0 + dur + 0.1);
      sceneSrc = src;
    },
    phase: function (p) {
      if ((p === 1 || p === 2) && !phasePlayed) { phasePlayed = true; this.scene(0); }
      if (p === 0) phasePlayed = false;
    }
  };
  window.addEventListener('pointerdown', start);
  window.addEventListener('touchstart', start);
})();
