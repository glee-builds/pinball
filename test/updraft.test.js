'use strict';
/*
 * Kite's Updraft: while Kite is recruited, a ball climbing a MAIN ramp before the crest never falls
 * below updraftDef.u, so a weak shot is carried over the top. Not the Throne Ramp.
 *
 *   node --test test/updraft.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DT = 1 / 60;
const MARGIN = 40;                          // over the entrance minimum, so gravity in the first step cannot spoil the entry
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const simSource = html.match(/<script id="sim">([\s\S]*?)<\/script>/)[1];

function loadSim() {
  const ctx = vm.createContext({});
  vm.runInContext(simSource, ctx, { filename: 'index.html#sim' });
  let a = 7;
  ctx.__rand = function () { a = (a * 16807) % 2147483647; return a / 2147483647; };
  vm.runInContext('Math.random = __rand;', ctx);
  const sim = vm.runInContext('makeSim()', ctx);
  sim.newGame();
  sim.st.mysT = 1e9;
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
function count(log, t) { return log.filter(function (e) { return e.t === t; }).length; }
// Fire a ball up into ramp k (or the Throne Ramp when lair is true) at speed sp, just under the entrance line.
function shoot(sim, k, sp, lair) {
  const r = lair ? sim.lair.ramp : sim.ramps[k], b = sim.balls[0];
  b.x = (r.ex0 + r.ex1) / 2; b.y = r.ey + 4; b.vx = 0; b.vy = -sp;
  b.ign = 0; b.hold = 0; b.still = 0; b.h = 0; b.lv = lair ? 1 : 0; b.lr = 0; b.rp = -1;
  sim.st.lairOpen = false;                   // SETUP ONLY: keep the diverter out of the way
  return steps(sim, 6, function (l) { return count(l, 'ramp') + count(l, 'rampFail') + count(l, 'throneFail') + count(l, 'throne') > 0; });
}

[0, 1].forEach(function (k) {
  test('ramp ' + k + ': before Kite, a weak shot rolls back out', function () {
    const sim = loadSim(), r = sim.ramps[k];
    assert.strictEqual(sim.st.heroes[0], false);
    const log = shoot(sim, k, r.min + MARGIN);
    assert.strictEqual(count(log, 'rampFail'), 1);
    assert.strictEqual(count(log, 'ramp'), 0);
    assert.strictEqual(count(log, 'updraft'), 0);
  });
  test('ramp ' + k + ': with Kite, the same weak shot crests, with one updraft', function () {
    const sim = loadSim(), r = sim.ramps[k];
    sim.st.heroes[0] = true;                 // SETUP ONLY: Kite already recruited
    const log = shoot(sim, k, r.min + MARGIN);
    assert.strictEqual(count(log, 'rampFail'), 0);
    assert.strictEqual(count(log, 'ramp'), 1);
    assert.strictEqual(count(log, 'updraft'), 1);
    assert.strictEqual(log.filter(function (e) { return e.t === 'updraft'; })[0].v, k);
    assert.ok(sim.balls[0].ru >= sim.updraftDef.u - 1e-9 || sim.balls[0].rc, 'never below the floor');
  });
  test('ramp ' + k + ': with Kite, a strong shot gets no updraft', function () {
    const sim = loadSim();
    sim.st.heroes[0] = true;
    const log = shoot(sim, k, 900);
    assert.strictEqual(count(log, 'ramp'), 1);
    assert.strictEqual(count(log, 'updraft'), 0);
  });
});

test('a second weak climb fires the updraft again (the flag is per climb)', function () {
  const sim = loadSim();
  sim.st.heroes[0] = true;
  let n = 0;
  for (let i = 0; i < 2; i++) {
    n += count(shoot(sim, 1, sim.ramps[1].min + MARGIN), 'updraft');
    steps(sim, 3);                           // ride out the wire
  }
  assert.strictEqual(n, 2);
});

test('the Throne Ramp gets no updraft: a weak shot upstairs still fails', function () {
  const sim = loadSim(), r = sim.lair.ramp;
  sim.st.heroes[0] = true;
  const log = shoot(sim, 0, r.min + MARGIN, true);
  assert.strictEqual(count(log, 'throneFail'), 1);
  assert.strictEqual(count(log, 'throne'), 0);
  assert.strictEqual(count(log, 'updraft'), 0);
});
