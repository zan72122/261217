// Headless check of the board physics: how long a random group takes to fall into step,
// and how long it takes to come back after one metronome is stopped.
// Run: node games/d02/tools/sim_check.js
var P = require('../js/physics.js');

function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function smooth(a, b, v) { var t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }

// same pull schedule as game.js (stronger the longer the group stays scattered, silent just after a collapse)
function gain(tUnsync, sinceCollapse) {
  var base = 1 + smooth(3, 10, tUnsync) * 3;
  var post = sinceCollapse < 2.0 ? 0 : Math.min(1, (sinceCollapse - 2.0) / 2.5);
  return base * post;
}

function run(N, seed) {
  var rng = mulberry(seed);
  var w = new P.World({}, rng);
  for (var i = 0; i < N; i++) w.add(w.makeMetronome());
  var dt = 1 / 480, tUn = 0, tc = -99, firstLock = null, resync = null, held = null, above = 0;
  for (var k = 0; k < 480 * 90; k++) {
    var t = k * dt;
    w.assistGain += (gain(tUn, t - tc) - w.assistGain) * Math.min(1, dt / 0.5);
    if (firstLock !== null && tc < 0 && t > firstLock + 5) {
      // a finger stops the middle one: everyone else gets knocked onto a scattered phase
      tc = t; held = w.ms[Math.floor(N / 2)]; held.held = true; held.holdTh = held.th;
      var others = w.ms.filter(function (m) { return m !== held; });
      others.forEach(function (m, j) { w.jolt(m, (others.length > 1 ? 2 * Math.PI * j / others.length : 2.5) + (rng() - 0.5) * 0.9, 0.8 + 0.4 * rng()); });
      tUn = 0; above = 0;
    }
    if (held && held.held && t - tc > 1.0) { held.held = false; held.w = 0.5 * held.om; }
    w.step(dt);
    if (k % 24 === 0) {
      var r = w.order().r;
      if (r > 0.95) { above += 24 * dt; tUn = 0; } else { above = 0; tUn += 24 * dt; }
      if (above > 1 && firstLock === null) firstLock = t;
      if (above > 1 && tc > 0 && resync === null && t - tc > 2) resync = t - tc;
    }
  }
  return [firstLock, resync];
}

[2, 3, 5, 8].forEach(function (N) {
  var a = [], b = [];
  for (var s = 1; s <= 10; s++) { var r = run(N, s * 101 + N); a.push(r[0] === null ? 'none' : r[0].toFixed(1)); b.push(r[1] === null ? 'none' : r[1].toFixed(1)); }
  console.log('N=' + N + '  first sync (s): ' + a.join(' ') + '\n      back in step after a stop (s): ' + b.join(' '));
});
