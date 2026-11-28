'use strict';
/*
 * Fireball: a Hideout kick-out with Ember recruited starts it. While it burns one drop target hit
 * drops the whole bank (one bank completion), one Gloom Shield hit destroys the shield, and it
 * runs out after powerDef.fire seconds.
 *
 *   node --test test/fireball.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const load = require('./helpers/load');

const DT = 1 / 60;
const simSource = load.extractSim(load.readPage());
assert.ok(simSource !== null, 'no <script id="sim"> found in index.html');
const loadSim = load.makeLoader(simSource);

function fresh() {
  const sim = loadSim(7);
  sim.newGame();
  sim.st.mysT = 1e9;                        // SETUP ONLY: no mystery star wandering into the shots
  sim.st.hideCd = 1e9;                      // SETUP ONLY: no hideout award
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
function put(b, x, y, vx, vy) {
  b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.ign = 0; b.hold = 0; b.still = 0; b.h = 0; b.lv = 0; b.lr = 0; b.rp = -1;
}
function count(log, t) { return log.filter(function (e) { return e.t === t; }).length; }

// capture a ball in the Hideout and let it be kicked out; ember says whether Ember is recruited at the kick-out
function hideoutKick(sim, ember) {
  const H = sim.hideout;
  put(sim.balls[0], H.x, H.y, 0, 0);
  steps(sim, 0.1, function () { return sim.st.heroes[1]; });
  sim.st.heroes[1] = ember;                 // SETUP ONLY: Ember in or out at the moment of the kick-out
  return steps(sim, 2, function (l) { return sim.balls[0].hold <= 0 && l.length > 0 && sim.hideout.t <= 0; });
}
function hitBank(sim) {
  put(sim.balls[0], 200, 462, 0, -600);     // up into the middle drop target from below
  return steps(sim, 0.3);
}

test('powerDef.fire is 12', function () {
  assert.strictEqual(fresh().powerDef.fire, 12);
});

test('a Hideout kick-out with Ember recruited starts a Fireball, once', function () {
  const sim = fresh();
  const log = hideoutKick(sim, true);
  assert.strictEqual(count(log, 'fireStart'), 1);
  assert.ok(sim.st.fire > 0 && sim.st.fire <= sim.powerDef.fire);
});

test('a Hideout kick-out without Ember does not', function () {
  const sim = fresh();
  const log = hideoutKick(sim, false);
  assert.strictEqual(count(log, 'fireStart'), 0);
  assert.strictEqual(sim.st.fire, 0);
});

test('a second kick-out while burning tops the clock up with no second event', function () {
  const sim = fresh();
  hideoutKick(sim, true);
  sim.st.fire = 3;
  sim.hideout.t = 0;
  const log = hideoutKick(sim, true);
  assert.strictEqual(count(log, 'fireStart'), 0);
  assert.ok(sim.st.fire > 3);
});

test('without a Fireball one hit drops one target', function () {
  const sim = fresh();
  const log = hitBank(sim);
  assert.strictEqual(count(log, 'drop'), 1);
  assert.strictEqual(count(log, 'bank'), 0);
});

test('with a Fireball one hit drops all three: three drops, one bank', function () {
  const sim = fresh();
  sim.st.fire = 5;                          // SETUP ONLY
  const banks = sim.st.banks;
  const log = hitBank(sim);
  assert.strictEqual(count(log, 'drop'), 3);
  assert.strictEqual(count(log, 'bank'), 1);
  assert.strictEqual(sim.st.banks, banks + 1);
});

test('with a Fireball one shield hit gives shieldDown', function () {
  const sim = fresh();
  sim.st.heroes[0] = sim.st.heroes[1] = true;       // SETUP ONLY: the third lamp starts the showdown
  for (let k = 0; k < sim.rolls.length; k++) {
    put(sim.balls[0], sim.rolls[k].x, sim.rolls[k].y, 0, 0);
    steps(sim, 10 * DT);
  }
  steps(sim, 10);
  assert.ok(sim.st.boss, 'showdown did not start');
  put(sim.balls[0], 200, 500, 0, 0);
  steps(sim, 10);
  assert.strictEqual(sim.shield.up, true);
  sim.st.fire = 20;
  const log = [];
  for (let g = 0; g < 10 && sim.shield.up; g++) {
    put(sim.balls[0], 327, 400, 0, -600);
    steps(sim, 0.5).forEach(function (e) { log.push(e); });
  }
  assert.strictEqual(count(log, 'shieldHit'), 1);
  assert.strictEqual(count(log, 'shieldDown'), 1);
  assert.strictEqual(sim.shield.up, false);
});

test('fireEnd fires after powerDef.fire seconds of table time', function () {
  const sim = fresh();
  sim.st.fire = sim.powerDef.fire;
  put(sim.balls[0], 200, 300, 0, 0);
  sim.balls[0].ft = 0;
  let log = steps(sim, sim.powerDef.fire - 1, function () { put(sim.balls[0], 200, 300, 0, 0); return false; });
  assert.strictEqual(count(log, 'fireEnd'), 0);
  assert.ok(sim.st.fire > 0);
  log = steps(sim, 2, function () { put(sim.balls[0], 200, 300, 0, 0); return false; });
  assert.strictEqual(count(log, 'fireEnd'), 1);
  assert.strictEqual(sim.st.fire, 0);
});

test('losing the last ball clears the Fireball without an event', function () {
  const sim = fresh();
  sim.st.fire = 9;
  sim.st.luckyUsed = true;                  // SETUP ONLY: no random lucky ball
  put(sim.balls[0], 200, 800, 0, 100);
  const log = steps(sim, 0.3);
  assert.strictEqual(count(log, 'drain'), 1);
  assert.strictEqual(sim.st.fire, 0);
  assert.strictEqual(count(log, 'fireEnd'), 0);
});
