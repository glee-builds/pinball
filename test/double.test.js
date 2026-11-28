'use strict';
/*
 * Double Score: a Team Relay, an Encore or the skill shot doubles all points for dblDef.t seconds.
 *
 *   node --test test/double.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DT = 1 / 60;
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const simSource = html.match(/<script id="sim">([\s\S]*?)<\/script>/)[1];

function loadSim() {
  const ctx = vm.createContext({});
  vm.runInContext(simSource, ctx, { filename: 'index.html#sim' });
  let a = 7;
  ctx.__rand = function () { a = (a * 16807) % 2147483647; return a / 2147483647; };
  vm.runInContext('Math.random = __rand;', ctx);
  const sim = vm.runInContext('makeSim()', ctx);
  sim.__ctx = ctx;
  sim.newGame();
  sim.st.mysT = 1e9;                        // SETUP ONLY: no mystery star wandering into the shots
  return sim;
}
function steps(sim, secs, until) {
  const log = [];
  for (let i = 0; i < Math.round(secs / DT); i++) {
    sim.step(DT);
    sim.events.forEach(function (e) { log.push(e); });
    sim.events.length = 0;
    if (until && until(log)) break;
  }
  return log;
}
function put(b, x, y, vx, vy, lv) {
  b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.ign = 0; b.hold = 0; b.still = 0; b.h = 0; b.lv = lv || 0; b.lr = 0; b.rp = -1;
}
function evs(log, t) { return log.filter(function (e) { return e.t === t; }); }
function inLane(sim) { put(sim.balls[0], 380, 700, 0, 0); }
function noHeadline(sim) { sim.st.headBall = sim.st.ball; }   // SETUP ONLY: keep Tonight's Headline out of the scoring
function ramp(sim, i) {
  const r = sim.ramps[i], b = sim.balls[0];
  sim.st.lairOpen = true;
  put(b, (r.ex0 + r.ex1) / 2, r.ey + 4, 0, -(r.min + 400));
  return steps(sim, 6, function (l) { return evs(l, 'ramp').length > 0; });
}

test('dblDef is 15 seconds and st.dbl starts at 0', function () {
  const sim = loadSim();
  assert.strictEqual(sim.dblDef.t, 15);
  assert.strictEqual(sim.st.dbl, 0);
});

test('a Team Relay starts Double Score and its own 1500 is not doubled', function () {
  const sim = loadSim();
  noHeadline(sim);
  ramp(sim, 0);
  assert.strictEqual(sim.st.dbl, 0);
  const before = sim.st.score;
  const log = ramp(sim, 1);
  const d = evs(log, 'double');
  assert.strictEqual(evs(log, 'relay').length, 1);
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].v, 'relay');
  assert.ok(sim.st.dbl > sim.dblDef.t - 0.5);
  assert.ok(sim.st.score - before < 5000, 'relay award not doubled: ' + (sim.st.score - before));
});

test('an Encore starts Double Score', function () {
  const sim = loadSim();
  noHeadline(sim);
  ramp(sim, 0);
  const log = ramp(sim, 0);
  assert.strictEqual(evs(log, 'combo2').filter(function (e) { return e.v === 'encore'; }).length, 1);
  assert.strictEqual(evs(log, 'double').length, 1);
  assert.strictEqual(evs(log, 'double')[0].v, 'encore');
  assert.ok(sim.st.dbl > sim.dblDef.t - 0.5);
});

test('the skill shot starts Double Score and its 2000 is not doubled', function () {
  const sim = loadSim();
  noHeadline(sim);
  sim.launch(0.5);
  const r = sim.rolls[1], b = sim.balls[0];
  put(b, r.x, r.y, 0, 0);
  const before = sim.st.score;
  const log = steps(sim, 0.1);
  assert.strictEqual(evs(log, 'surprise').filter(function (e) { return e.v === 'skill'; }).length, 1);
  assert.strictEqual(evs(log, 'double').length, 1);
  assert.strictEqual(evs(log, 'double')[0].v, 'skill');
  assert.ok(sim.st.dbl > sim.dblDef.t - 0.5);
  assert.strictEqual(sim.st.score - before, 2000 + 150 * 2, 'skill award plain, the roll hit itself is doubled');
});

test('a 100 point bumper hit is doubled while st.dbl > 0, normal after doubleEnd', function () {
  const sim = loadSim();
  noHeadline(sim);
  const c = sim.bumpers[2];
  function bump() {
    const before = sim.st.score;
    put(sim.balls[0], c.x, c.y - (c.r + sim.R - 1), 0, 200);
    const log = steps(sim, 0.05);
    assert.strictEqual(evs(log, 'bumper').length, 1);
    return { d: sim.st.score - before, log: log };
  }
  sim.st.dbl = 5;
  assert.strictEqual(bump().d, 200);
  sim.st.comboT = 0;
  sim.st.dbl = 0.02;
  put(sim.balls[0], 200, 300, 0, 0);
  const log = steps(sim, 0.1);
  assert.strictEqual(evs(log, 'doubleEnd').length, 1);
  assert.strictEqual(sim.st.dbl, 0);
  sim.st.comboT = 0;
  assert.strictEqual(bump().d, 100);
});

test('a refresh never shortens the time left, and it survives a drained ball', function () {
  const sim = loadSim();
  noHeadline(sim);
  ramp(sim, 0);
  ramp(sim, 0);
  sim.st.dbl = 40;                          // SETUP ONLY: more than one award gives
  ramp(sim, 0);
  assert.ok(sim.st.dbl > 38, 'not cut back: ' + sim.st.dbl);
  sim.st.dbl = 3;
  sim.st.save = 0; sim.st.saveUsed = true; sim.st.luckyUsed = true;
  put(sim.balls[0], 185, 740, 0, 300);
  steps(sim, 2, function () { return sim.st.ball === 2; });
  assert.strictEqual(sim.st.ball, 2);
  assert.ok(sim.st.dbl > 0, 'kept after a drain');
});
