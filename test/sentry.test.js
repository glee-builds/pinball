'use strict';
/*
 * The Sentry: a round target sliding across the mouth of the Throne Ramp on the upper
 * table. A hard hit doubles the next vault jackpot and ducks it for a few lair seconds.
 *
 *   node --test test/sentry.test.js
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
// SETUP ONLY: a ball in the lair, directly above the Sentry, falling onto it hard
function drop(sim) {
  const sn = sim.lair.sentry;
  put(sim.balls[0], sn.x, sn.y - 22, 0, 300, 1);
  return steps(sim, 0.3, function (l) { return evs(l, 'sentry').length > 0; });
}

test('the Sentry slides between x0 and x1 and keeps moving', function () {
  const sim = loadSim(), sn = sim.lair.sentry;
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < 60 * 8; i++) {
    sim.step(DT);
    lo = Math.min(lo, sn.x); hi = Math.max(hi, sn.x);
    assert.ok(sn.x >= sn.x0 - 1e-6 && sn.x <= sn.x1 + 1e-6, 'x ' + sn.x);
  }
  assert.ok(hi - lo > (sn.x1 - sn.x0) * 0.9, 'it sweeps most of its track');
});

test('a hard hit scores, doubles the next jackpot and ducks the Sentry', function () {
  const sim = loadSim(), sn = sim.lair.sentry;
  const before = sim.st.score;
  const log = drop(sim);
  const e = evs(log, 'sentry');
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].v, 1);
  assert.strictEqual(sim.st.jackX, 2);
  assert.strictEqual(sn.on, false);
  assert.ok(sn.t > sim.sentryDef.rest - 0.1 && sn.t <= sim.sentryDef.rest);
  assert.ok(sim.st.score - before >= sim.awards.sentry, 'scores awards.sentry');
});

test('a ducked Sentry has no collision', function () {
  const sim = loadSim(), sn = sim.lair.sentry;
  drop(sim);
  const b = sim.balls[0];
  put(b, sn.x, sn.y - 22, 0, 300, 1);
  const log = steps(sim, 0.1);
  assert.strictEqual(evs(log, 'sentry').length, 0);
  assert.ok(b.y > sn.y - 15, 'the ball went straight through its position');
  assert.strictEqual(sim.st.jackX, 2);
});

test('it stands back up after the rest time, counted only while a ball is upstairs', function () {
  const sim = loadSim(), sn = sim.lair.sentry;
  drop(sim);
  const b = sim.balls[0];
  put(b, 300, 200, 0, 0, 0);                // SETUP ONLY: ball on the main table, away from everything
  const t0 = sn.t;
  steps(sim, 2);
  assert.strictEqual(sn.t, t0, 'no countdown while no ball is upstairs');
  assert.strictEqual(sn.on, false);
  // back upstairs, parked clear of the Sentry
  put(b, 200, 300, 0, 0, 1);
  b.still = 0;
  steps(sim, sim.sentryDef.rest - 0.5);
  assert.strictEqual(sn.on, false, 'still down just before the rest time');
  b.vx = b.vy = 0;
  steps(sim, 1);
  assert.strictEqual(sn.on, true);
});

test('it does not stand up inside a ball', function () {
  const sim = loadSim(), sn = sim.lair.sentry;
  drop(sim);
  sn.t = 0.01;
  const b = sim.balls[0];
  for (let i = 0; i < 20; i++) {
    put(b, sn.x, sn.y, 0, 0, 1);            // SETUP ONLY: ball held at its spot
    sim.step(DT);
    assert.strictEqual(sn.on, false);
  }
});

test('a second hit while the jackpot is already doubled emits v 0', function () {
  const sim = loadSim(), sn = sim.lair.sentry;
  sim.st.jackX = 2;
  const log = drop(sim);
  const e = evs(log, 'sentry');
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].v, 0);
  assert.strictEqual(sim.st.jackX, 2);
  assert.strictEqual(sn.on, false);
});

test('a lit vault pays double with jackX 2 and puts it back to 1', function () {
  [2, 1].forEach(function (jx) {
    const sim = loadSim(), L = sim.lair, b = sim.balls[0];
    sim.st.vaultLit = true;
    sim.st.jackX = jx;
    const lv = sim.st.lairLv, before = sim.st.score;
    put(b, L.vault.x, L.vault.y + 10, 0, -40, 1);
    b.ft = 1e9;                             // SETUP ONLY: counts as a recent lair flipper shot
    const log = steps(sim, 1, function (l) { return evs(l, 'vault').length > 0; });
    assert.strictEqual(evs(log, 'vault')[0].v, 1);
    assert.ok(sim.st.score - before >= sim.awards.vault[lv - 1] * jx);
    if (jx === 2) assert.ok(sim.st.score - before >= sim.awards.vault[lv - 1] * 2);
    assert.strictEqual(sim.st.jackX, 1);
  });
});

test('a main-table ball at the same spot is not affected', function () {
  const sim = loadSim(), sn = sim.lair.sentry;
  const b = sim.balls[0];
  put(b, sn.x, sn.y - 22, 0, 300, 0);
  const log = steps(sim, 0.2);
  assert.strictEqual(evs(log, 'sentry').length, 0);
  assert.strictEqual(sim.st.jackX, 1);
  assert.strictEqual(sn.on, true);
});

test('newGame resets the Sentry and the doubling', function () {
  const sim = loadSim(), sn = sim.lair.sentry;
  drop(sim);
  sim.newGame();
  assert.strictEqual(sn.on, true);
  assert.strictEqual(sn.t, 0);
  assert.strictEqual(sim.st.jackX, 1);
});
