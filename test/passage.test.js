'use strict';
/*
 * Safe Passage: a vault JACKPOT sends the ball home protected. When it lands back on the
 * main table at the end of the exit wire the ball saver is at least passDef.save seconds,
 * saveUsed is false, a spent kickback is lit again. An unlit vault capture does nothing.
 *
 *   node --test test/passage.test.js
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

// ball upstairs; the vault is lit or not; one capture
function capture(sim, lit) {
  const L = sim.lair, b = sim.balls[0];
  sim.st.vaultLit = lit;
  put(b, L.vault.x, L.vault.y + 10, 0, -40, 1);
  b.ft = 1e9;                               // SETUP ONLY: counts as a recent lair flipper shot
  return steps(sim, 1, function (l) { return evs(l, 'vault').length > 0; });
}
// the ball drains past the lair flippers late in the visit and rides the exit wire home
function goHome(sim) {
  const b = sim.balls[0];
  sim.st.lairT = 10;                        // SETUP ONLY: past the 4 second quick save
  put(b, 185, 712, 0, 300, 1);
  return steps(sim, 8, function () { return b.lr === 0 && b.lv === 0; });
}

test('a jackpot then the exit ride gives the saver, a fresh saver and one passage event', function () {
  const sim = loadSim();
  sim.st.save = 0; sim.st.saveUsed = true;
  assert.strictEqual(evs(capture(sim, true), 'vault')[0].v, 1);
  assert.strictEqual(sim.st.passage, true);
  assert.strictEqual(sim.st.save, 0, 'nothing is handed out while the ball is still upstairs');
  const log = goHome(sim);
  assert.strictEqual(evs(log, 'passage').length, 1);
  assert.ok(sim.st.save >= sim.passDef.save - 0.5, 'saver ' + sim.st.save);
  assert.strictEqual(sim.st.saveUsed, false);
  assert.strictEqual(sim.st.passage, false);
  assert.strictEqual(sim.balls[0].lv, 0);
});

test('a spent kickback is re-armed (v 1), an armed one is left alone (v 0)', function () {
  [false, true].forEach(function (armed) {
    const sim = loadSim();
    sim.st.kick = armed; sim.st.kickSp = armed ? 0 : 5;
    capture(sim, true);
    const p = evs(goHome(sim), 'passage');
    assert.strictEqual(p.length, 1);
    assert.strictEqual(p[0].v, armed ? 0 : 1);
    assert.strictEqual(sim.st.kick, true);
    assert.strictEqual(sim.st.kickSp, 0);
  });
});

test('an unlit vault capture does not arm it: no event, no saver', function () {
  const sim = loadSim();
  sim.st.save = 0;
  assert.strictEqual(evs(capture(sim, false), 'vault')[0].v, 0);
  assert.strictEqual(sim.st.passage, false);
  const log = goHome(sim);
  assert.strictEqual(evs(log, 'passage').length, 0);
  assert.strictEqual(sim.st.save, 0);
});

test('a lair visit with no vault capture gives nothing', function () {
  const sim = loadSim();
  sim.st.save = 0; sim.st.kick = false;
  const b = sim.balls[0];
  put(b, 185, 300, 0, 0, 1);
  const log = goHome(sim);
  assert.strictEqual(evs(log, 'passage').length, 0);
  assert.strictEqual(sim.st.save, 0);
  assert.strictEqual(sim.st.kick, false);
});

test('a longer saver already running is not shortened', function () {
  const sim = loadSim();
  capture(sim, true);
  sim.st.save = 40;
  assert.strictEqual(evs(goHome(sim), 'passage').length, 1);
  assert.ok(sim.st.save > 30, 'saver ' + sim.st.save);
});

test('a second jackpot in the same visit is still one grant', function () {
  const sim = loadSim();
  capture(sim, true);
  const b = sim.balls[0];
  b.hold = 0;
  capture(sim, true);
  assert.strictEqual(evs(goHome(sim), 'passage').length, 1);
  assert.strictEqual(sim.st.passage, false);
});

test('a drain right after the grant is saved: save event, ball count unchanged', function () {
  const sim = loadSim();
  capture(sim, true);
  goHome(sim);
  const b = sim.balls[0], ball = sim.st.ball;
  put(b, 185, 900, 0, 300, 0);
  const log = steps(sim, 1, function (l) { return evs(l, 'save').length > 0; });
  assert.strictEqual(evs(log, 'save').length, 1);
  assert.strictEqual(sim.st.ball, ball);
  assert.strictEqual(sim.balls.length, 1);
});
