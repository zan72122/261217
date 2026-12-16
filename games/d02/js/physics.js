/*
 * d02 physics: metronomes standing on a board that rests on rolling cans.
 * Pendulum i:  th'' = -Om^2 sin th - mu((th/th0)^2 - 1) th' - cos th * x''
 * Board:       x''  = F(x, v) - beta * sum(th'' cos th - th'^2 sin th)
 * x is measured in units of the pendulum length.
 */
(function (root) {
  'use strict';

  var DEF = {
    om0: 2 * Math.PI / 1.15,   // natural angular frequency (period ~1.15 s)
    detune: 0.015,             // +- spread of natural frequency
    mu: 0.9,                   // escapement strength (van der Pol)
    th0: 0.27,                 // amplitude scale (limit cycle ~ 2*th0)
    massPend: 0.07,            // pendulum mass   (board mass = 1)
    massBody: 0.10,            // metronome body mass
    boardSpring: 0.7,          // weak centring spring (rad/s)
    boardDamp: 0.3,            // rolling friction of the cans (1/s)
    thMax: 1.15,               // rod hits the case
    xMax: 0.42,                // board stops before the cans roll away
    noise: 0.05,               // tiny escapement noise (breaks metastable splay states)
    assist: 2.5,               // board-velocity coupling that favours in-phase motion
    assistN: 0.25              // the more metronomes, the gentler each pull (keeps the build-up slow)
  };

  function rnd(r) { return r ? r() : Math.random(); }

  function World(opts, rng) {
    this.p = {};
    for (var k in DEF) this.p[k] = DEF[k];
    if (opts) for (var k2 in opts) this.p[k2] = opts[k2];
    this.rng = rng || Math.random;
    this.x = 0; this.v = 0; this.a = 0;
    this.ms = [];
    this.extraDamp = 0;      // temporary friction after a collapse
    this.assistGain = 1;     // lowered for a while after a collapse
    this.drag = null;        // {target, k, c} when a finger pushes the board
    this.t = 0;
  }

  World.prototype.makeMetronome = function (opts) {
    var p = this.p, r = this.rng;
    var om = p.om0 * (1 + (r() * 2 - 1) * p.detune);
    var ph = r() * Math.PI * 2;
    var amp = 2 * p.th0 * (0.85 + 0.2 * r());
    var m = {
      om: om, th: amp * Math.cos(ph), w: -amp * om * Math.sin(ph),
      held: false, holdTh: 0, onBoard: true, acc: 0,
      lastTh: 0, tick: 0
    };
    if (opts) for (var k in opts) m[k] = opts[k];
    m.lastTh = m.th;
    return m;
  };

  World.prototype.add = function (m) { this.ms.push(m); return m; };

  World.prototype.beta = function () {
    var n = 0;
    for (var i = 0; i < this.ms.length; i++) if (this.ms[i].onBoard) n++;
    return this.p.massPend / (1 + n * (this.p.massPend + this.p.massBody));
  };

  World.prototype.step = function (dt) {
    var p = this.p, ms = this.ms, beta = this.beta();
    var i, m, c, s, A, nOn = 0;
    for (i = 0; i < ms.length; i++) if (ms[i].onBoard) nOn++;
    var assist = p.assist * this.assistGain / (1 + p.assistN * Math.max(0, nOn - 2));
    var F = -p.boardSpring * p.boardSpring * this.x - (p.boardDamp + this.extraDamp) * this.v;
    if (this.drag) F += this.drag.k * (this.drag.target - this.x) - this.drag.c * this.v;
    // soft walls
    if (this.x > p.xMax) F -= 400 * (this.x - p.xMax) + 20 * Math.max(0, this.v);
    if (this.x < -p.xMax) F -= 400 * (this.x + p.xMax) + 20 * Math.min(0, this.v);

    var rhs = F, sumC2 = 0;
    for (i = 0; i < ms.length; i++) {
      m = ms[i];
      if (!m.onBoard) { m.acc = 0; continue; }
      c = Math.cos(m.th); s = Math.sin(m.th);
      if (m.held) {
        A = -900 * (m.th - m.holdTh) - 60 * m.w;
        m.acc = A;
        rhs -= beta * (A * c - m.w * m.w * s);
      } else {
        var q = m.th / p.th0;
        A = -m.om * m.om * s - p.mu * (q * q - 1) * m.w - assist * this.v * c;
        if (p.noise) A += (rnd(this.rng) * 2 - 1) * p.noise * m.om * m.om;
        if (m.guide) {
          var g = m.guide, gt = this.t - g.t0;
          if (gt > g.dur) m.guide = null;
          else {
            var psi = g.ph0 + g.dphi + m.om * gt;
            var env = Math.min(1, gt / 0.04);
            A += env * (g.k * (g.amp * Math.cos(psi) - m.th) + g.d * (-g.amp * m.om * Math.sin(psi) - m.w));
          }
        }
        m.acc = A;
        sumC2 += c * c;
        rhs -= beta * (A * c - m.w * m.w * s);
      }
    }
    var xa = rhs / (1 - beta * sumC2);
    this.a = xa;
    for (i = 0; i < ms.length; i++) {
      m = ms[i];
      if (!m.onBoard) continue;
      if (!m.held) m.acc -= Math.cos(m.th) * xa;
      m.w += m.acc * dt;
      m.lastTh = m.th;
      m.th += m.w * dt;
      if (m.th > p.thMax) { m.th = p.thMax; if (m.w > 0) m.w = -0.35 * m.w; m.bump = 1; }
      if (m.th < -p.thMax) { m.th = -p.thMax; if (m.w < 0) m.w = -0.35 * m.w; m.bump = 1; }
      // tick when the rod passes the centre
      if (!m.held) {
        if (m.lastTh < 0 && m.th >= 0) m.tick = 1;
        else if (m.lastTh > 0 && m.th <= 0) m.tick = 2;
      }
    }
    this.v += xa * dt;
    this.x += this.v * dt;
    this.t += dt;
  };

  // Jolt a metronome onto a phase-shifted swing (used by the collapse).
  World.prototype.jolt = function (m, dphi, ampScale, dur) {
    var amp = 2 * this.p.th0 * (ampScale || 1);
    m.guide = { t0: this.t, ph0: this.phase(m), dphi: dphi, amp: amp, dur: dur || 0.32, k: 420, d: 34 };
  };

  World.prototype.phase = function (m) { return Math.atan2(-m.w / m.om, m.th); };

  // Kuramoto order parameter over swinging metronomes
  World.prototype.order = function () {
    var sx = 0, sy = 0, n = 0;
    for (var i = 0; i < this.ms.length; i++) {
      var m = this.ms[i];
      if (!m.onBoard || m.held) continue;
      var ph = this.phase(m);
      sx += Math.cos(ph); sy += Math.sin(ph); n++;
    }
    if (n === 0) return { r: 0, n: 0, psi: 0 };
    return { r: Math.sqrt(sx * sx + sy * sy) / n, n: n, psi: Math.atan2(sy, sx) };
  };

  var api = { World: World, DEF: DEF };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D02Phys = api;
})(this);
