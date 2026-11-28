'use strict';
/*
 * Lair Raid: on every 3rd lair visit all lair shots are lit for raidDef.t seconds
 * and each pays awards.raid x n.
 *
 *   node --test test/raid.test.js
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
function put(b, x, y, vx, vy, lv) {
  b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.ign = 0; b.hold = 0; b.still = 0; b.h = 0; b.lv = lv || 0; b.lr = 0; b.rp = -1;
}
function has(log, t) { return log.some(function (e) { return e.t === t; }); }
function count(log, t) { return log.filter(function (e) { return e.t === t; }).length; }
function rampUp(sim, i) {
  const r = sim.ramps[i], b = sim.balls[0];
  sim.st.lairOpen = true;
  put(b, (r.ex0 + r.ex1) / 2, r.ey + 4, 0, -(r.min + 400));
  return steps(sim, 6, function (l) { return has(l, 'lairEnter'); });
}
// a ball standing in the lair, with the raid running
function inRaid(sim) {
  sim.st.lairVisits = 2;
  const log = rampUp(sim, 0);
  assert.ok(has(log, 'raidStart'));
  return log;
}
// a lair ball dropped onto guard k from above, slow; repeat until it is hit
function hitGuard(sim, k) {
  const g = sim.lair.guards[k], b = sim.balls[0];
  put(b, g.x, g.y - g.r - sim.R - 2, 0, 200, 1);
  return steps(sim, 1, function (l) { return has(l, 'guard'); });
}
function vals(log, t) { return log.filter(function (e) { return e.t === t; }).map(function (e) { return e.v; }); }

test('visits 1 and 2 start nothing, the 3rd starts the raid and lights everything', function () {
  const sim = loadSim();
  let log = rampUp(sim, 0);
  assert.ok(!has(log, 'raidStart'));
  assert.strictEqual(sim.st.raid, null);
  sim.balls[0].lv = 0;
  log = rampUp(sim, 1);
  assert.ok(!has(log, 'raidStart'));
  assert.strictEqual(sim.st.lairVisits, 2);
  log = rampUp(sim, 0);
  assert.strictEqual(sim.st.lairVisits, 3);
  assert.ok(has(log, 'raidStart'));
  assert.ok(sim.st.raid.t > sim.raidDef.t - 0.1);
  sim.lair.guards.forEach(function (g) { assert.ok(g.lit); });
  assert.strictEqual(sim.st.vaultLit, true);
});

test('each lair shot pays awards.raid x n and n rises, then caps', function () {
  const sim = loadSim();
  inRaid(sim);
  const log = [];
  for (let i = 0; i < 12; i++) {
    sim.st.mult = 1;
    const l = hitGuard(sim, i % 3);
    l.forEach(function (e) { log.push(e); });
  }
  const v = vals(log, 'raidShot');
  assert.deepStrictEqual(v.slice(0, 3), [1, 2, 3]);
  assert.ok(Math.max.apply(null, v) === sim.raidDef.cap);
  assert.strictEqual(sim.st.raid.n, sim.raidDef.cap);
  let want = 0;
  v.forEach(function (n) { want += sim.awards.raid * n; });
  assert.strictEqual(sim.st.raid.total, want);
});

test('the clock runs only while a ball is upstairs and the raid ends at 0 with the total', function () {
  const sim = loadSim();
  inRaid(sim);
  const t0 = sim.st.raid.t;
  sim.balls[0].lv = 1;
  steps(sim, 2, null);
  assert.ok(sim.st.raid.t < t0 - 1.5, 'clock runs upstairs');
  sim.st.raid.total = 4321;
  const log = steps(sim, sim.raidDef.t + 5, function (l) { return has(l, 'raidEnd'); });
  const e = log.find(function (x) { return x.t === 'raidEnd'; });
  assert.ok(e, 'raid ended');
  assert.strictEqual(e.v, 4321);
  assert.strictEqual(sim.st.raid, null);
  assert.strictEqual(sim.st.raids, 1);
});

test('the clock stands still with no ball upstairs', function () {
  const sim = loadSim();
  inRaid(sim);
  put(sim.balls[0], 200, 600, 0, 0, 0);
  sim.st.raid.t = 10;
  steps(sim, 1, null);
  assert.strictEqual(sim.st.raid.t, 10);
});

test('leaving the lair ends the raid early', function () {
  const sim = loadSim();
  inRaid(sim);
  const b = sim.balls[0];
  sim.st.raid.total = 777;
  put(b, 200, sim.H + 50, 0, 100, 1);
  sim.st.lairT = 99; // no quick save
  const log = steps(sim, 1, function (l) { return has(l, 'raidEnd'); });
  const e = log.find(function (x) { return x.t === 'raidEnd'; });
  assert.ok(e);
  assert.strictEqual(e.v, 777);
  assert.strictEqual(sim.st.raid, null);
});

test('a vault jackpot during the raid leaves the vault lit', function () {
  const sim = loadSim();
  inRaid(sim);
  const v = sim.lair.vault, b = sim.balls[0];
  put(b, v.x, v.y + 6, 0, -50, 1);
  b.ft = 1e9; // a lit vault only takes a ball a lair flipper just hit
  const log = steps(sim, 1, function (l) { return has(l, 'vault'); });
  assert.ok(log.some(function (e) { return e.t === 'vault' && e.v === 1; }), 'a jackpot');
  assert.strictEqual(sim.st.vaultLit, true);
  sim.lair.guards.forEach(function (g) { assert.ok(g.lit); });
  assert.ok(has(log, 'raidShot'));
  assert.ok(!has(log, 'vaultLit'));
});

test('no raidShot outside a raid, and newGame clears it', function () {
  const sim = loadSim();
  rampUp(sim, 0);
  const log = hitGuard(sim, 0);
  assert.ok(has(log, 'guard'));
  assert.ok(!has(log, 'raidShot'));
  sim.st.lairVisits = 2;
  sim.balls[0].lv = 0;
  rampUp(sim, 0);
  assert.ok(sim.st.raid);
  sim.newGame();
  assert.strictEqual(sim.st.raid, null);
  assert.strictEqual(sim.st.raids, 0);
});
