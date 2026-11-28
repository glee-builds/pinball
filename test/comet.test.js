'use strict';
/*
 * Spell COMET: major shots, Top Loops and drop banks light the letters; five letters start a
 * 20 second Comet Shower in which bumpers, side targets and drop targets pay double. Letters
 * carry over between balls.
 *
 *   node --test test/comet.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const load = require('./helpers/load');

const DT = 1 / 60;

const simSource = load.extractSim(load.readPage());
assert.ok(simSource !== null, 'no <script id="sim"> found in index.html');
const loadSim = load.makeLoader(simSource);

/* ---------- harness ---------- */

// g = { sim, st, log, active, park }
// While g.park is true, every ball that is not g.active and not busy (held, on a ramp)
// is put back at a quiet spot near the top of the table before each frame, so a test
// can keep balls alive (live play counts time) without them scoring by accident.
const SLOTS = [[200, 50], [140, 50], [260, 50], [100, 80]];
function busy(b) { return b.hold > 0 || b.rp >= 0 || b.lr > 0; }

function newGame(seed) {
  const sim = loadSim(seed);
  sim.newGame();
  // SETUP ONLY: the lair starts lit on every ball, so a ramp crest would carry the ball
  // up to the lair. These scenarios test main-table rules, so close it.
  sim.st.lairOpen = false;
  return { sim: sim, st: sim.st, log: [], active: null, park: true };
}

function frame(g) {
  const sim = g.sim;
  if (g.park) {
    sim.balls.forEach(function (b, i) {
      if (b === g.active || busy(b)) return;
      const s = SLOTS[i % SLOTS.length];
      b.x = s[0]; b.y = s[1]; b.vx = 0; b.vy = 0; b.still = 0;
    });
  }
  sim.step(DT);
  for (let i = 0; i < sim.events.length; i++) {
    const e = sim.events[i];
    g.log.push({ t: e.t, v: e.v, x: e.x, y: e.y, time: sim.st.time });
  }
  sim.events.length = 0;
}

function run(g, secs) {
  const n = Math.round(secs / DT);
  for (let i = 0; i < n; i++) frame(g);
}

function runUntil(g, pred, maxSecs, what) {
  const n = Math.ceil(maxSecs / DT);
  for (let i = 0; i < n; i++) {
    frame(g);
    if (pred()) return;
  }
  assert.fail('timed out after ' + maxSecs + 's waiting for ' + what);
}

function evs(g, name, from) {
  return g.log.slice(from || 0).filter(function (e) { return e.t === name; });
}
function names(g, from) { return g.log.slice(from || 0).map(function (e) { return e.t; }); }

function freeBall(g) {                      // waits out a Hideout hold if every ball is held
  if (!g.sim.balls.some(function (q) { return !busy(q); })) {
    runUntil(g, function () { return g.sim.balls.some(function (q) { return !busy(q); }); }, 3, 'a free ball');
  }
  return g.sim.balls.find(function (q) { return !busy(q); });
}
function put(b, x, y, vx, vy) {
  b.x = x; b.y = y; b.vx = vx || 0; b.vy = vy || 0;
  b.ign = 0; b.hold = 0; b.still = 0; b.h = 0; b.mg = false; b.lv = 0; b.lr = 0;
}

/* Precondition switches shared by the mode tests. */
function quiet(g) {
  // SETUP ONLY: a Hideout capture normally also awards a random mystery prize (one of
  // them queues an extra ball and starts multiball) and the mystery star can appear.
  // Switch both off so ball counts in these tests come only from the rules under test.
  g.st.hideCd = 1e9;
  g.st.mysT = 1e9;
}

/* Drive helpers: each places a ball and lets the real rule fire. */

function rampShot(g, i) {                   // fast ball crossing the entrance line upward
  const r = g.sim.ramps[i], b = freeBall(g), mark = g.log.length;
  // SETUP ONLY: a lit lair would carry this shot upstairs
  g.st.lairOpen = false;
  put(b, (r.ex0 + r.ex1) / 2, r.ey + 4, 0, -(r.min + 400));
  g.active = b;
  runUntil(g, function () { return evs(g, 'ramp', mark).some(function (e) { return e.v === i; }); }, 3, 'ramp ' + i + ' crest');
  g.active = null;
  runUntil(g, function () { return b.rp < 0 && !(b.lr > 0); }, 5, 'the ball to leave ramp ' + i);
  return mark;
}
function bumperHit(g) {                     // ball dropped onto the centre bumper
  const bp = g.sim.bumpers[2], b = freeBall(g), mark = g.log.length;
  put(b, bp.x, bp.y - 45, 0, 300);
  g.active = b;
  runUntil(g, function () { return evs(g, 'bumper', mark).length > 0; }, 2, 'a bumper hit');
  g.active = null;
  return mark;
}
function drainBalls(g, n) {                 // push n balls below the table; the sim removes them
  const bs = g.sim.balls.slice(0, n);
  const was = g.park;
  g.park = false;
  bs.forEach(function (b) { b.y = 800; });
  run(g, 0.1);
  g.park = was;
}
function game() {
  const g = newGame(11);
  g.st.mysT = 1e9;                          // SETUP ONLY: no mystery star wandering into the shots
  return g;
}
function spell(g, n) {                      // n ramp crests, alternating ramps
  for (let i = 0; i < n; i++) rampShot(g, i % 2);
}
function bumperScore(g) {                   // points one 100 point bumper hit adds
  g.st.comboT = 0;                          // SETUP ONLY: no combo bonus in the number
  const before = g.st.score;
  bumperHit(g);
  return g.st.score - before;
}

test('a ramp crest lights letter 1', function () {
  const g = game();
  assert.strictEqual(g.sim.cometDef.word, 'COMET');
  rampShot(g, 0);
  const l = evs(g, 'cometLetter');
  assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].v, 1);
  assert.strictEqual(g.st.comet, 1);
});

test('five major shots give letters 1..5, then a shower and an empty word', function () {
  const g = game();
  spell(g, 5);
  assert.deepStrictEqual(evs(g, 'cometLetter').map(function (e) { return e.v; }), [1, 2, 3, 4, 5]);
  assert.strictEqual(evs(g, 'showerStart').length, 1);
  assert.strictEqual(g.st.comet, 0);
  assert.ok(g.st.shower > g.sim.cometDef.t - 3 && g.st.shower <= g.sim.cometDef.t, 'shower ' + g.st.shower);
  assert.strictEqual(g.st.showers, 1);
});

test('no letter lights while a shower runs', function () {
  const g = game();
  spell(g, 5);
  const mark = g.log.length;
  rampShot(g, 0);
  assert.strictEqual(evs(g, 'cometLetter', mark).length, 0);
  assert.strictEqual(g.st.comet, 0);
});

test('a 100 point bumper pays double during a shower and normal after it', function () {
  const g = game();
  assert.strictEqual(bumperScore(g), 100, 'before the shower');
  spell(g, 5);
  g.st.dbl = 0; // SETUP ONLY: the ramp shots used to spell can also start a Double Score; this test is about the shower alone
  assert.strictEqual(bumperScore(g), 200, 'during the shower');
  runUntil(g, function () { return evs(g, 'showerEnd').length > 0; }, g.sim.cometDef.t + 2, 'showerEnd');
  assert.strictEqual(bumperScore(g), 100, 'after the shower');
});

test('letters survive a drained ball', function () {
  const g = game();
  spell(g, 3);
  assert.strictEqual(g.st.comet, 3);
  const ball = g.st.ball;
  drainBalls(g, g.sim.balls.length);
  run(g, 1);
  assert.ok(evs(g, 'drain').length > 0 && g.st.ball === ball + 1, 'the ball drained and the next one is up');
  assert.strictEqual(g.st.comet, 3);
});

test('showerEnd fires once after cometDef.t seconds of main table time', function () {
  const g = game();
  spell(g, 5);
  const t0 = g.st.time, mark = g.log.length;
  runUntil(g, function () { return evs(g, 'showerEnd', mark).length > 0; }, g.sim.cometDef.t + 2, 'showerEnd');
  assert.ok(g.st.shower === 0);
  assert.ok(g.st.time - t0 >= g.sim.cometDef.t - 3, 'ended after ' + (g.st.time - t0));
  run(g, 2);
  assert.strictEqual(evs(g, 'showerEnd').length, 1);
});
