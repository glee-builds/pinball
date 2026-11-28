'use strict';
/*
 * The left-outlane kickback: armed at each ball start, spent when it fires, and relit
 * by kickDef.spins scoring spinner half turns (a finished drop bank no longer re-arms it).
 *
 *   node --test test/kickback.test.js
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
function put(b, x, y, vx, vy) {
  b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.ign = 0; b.hold = 0; b.still = 0; b.h = 0; b.lv = 0; b.lr = 0; b.rp = -1;
}
function count(log, t) { return log.filter(function (e) { return e.t === t; }).length; }
function rollLane0(sim) {                    // a ball rolling down lane 0 across its sensor
  const l = sim.lanes[0];
  put(sim.balls[0], (l.x0 + l.x1) / 2, l.y - 6, 0, 200);
  return steps(sim, 0.2);
}
function spend(sim) {
  const log = rollLane0(sim);
  assert.strictEqual(count(log, 'kickback'), 1);
  assert.strictEqual(sim.st.kick, false);
  put(sim.balls[0], 200, 300, 0, 0);
  steps(sim, 0.02);
}
// Exactly n half turns: each is 100 points, so spin just over pi per step until n are scored.
function spinExactly(sim, n) {
  const log = [], start = sim.st.score;
  for (let g = 0; g < 4 * n + 4 && (sim.st.score - start) / 100 < n; g++) {
    put(sim.balls[0], 200, 300, 0, 0);    // keep the ball out of the way so only the spinner scores
    sim.spinner.av = Math.PI / DT * 1.001;
    sim.step(DT);
    sim.events.forEach(function (e) { log.push(e); });
    sim.events.length = 0;
  }
  sim.spinner.av = 0;
  assert.strictEqual((sim.st.score - start) / 100, n, 'scored exactly ' + n + ' half turns');
  return log;
}

test('the kickback is armed at game start and kickDef.spins is 16', function () {
  const sim = loadSim();
  assert.strictEqual(sim.st.kick, true);
  assert.strictEqual(sim.st.kickSp, 0);
  assert.strictEqual(sim.kickDef.spins, 16);
});

test('lane 0 fires the kickback once, then the next ball down it is not kicked', function () {
  const sim = loadSim();
  let log = rollLane0(sim);
  assert.strictEqual(count(log, 'kickback'), 1);
  assert.strictEqual(sim.st.kick, false);
  assert.ok(sim.balls[0].vy < 0, 'the ball is sent back up the channel');
  put(sim.balls[0], 200, 300, 0, 0);
  steps(sim, 0.02);
  log = rollLane0(sim);
  assert.strictEqual(count(log, 'kickback'), 0, 'spent: no second kick');
  assert.strictEqual(sim.balls[0].ol, 0, 'it goes down the outlane instead');
});

test('a finished drop bank does not re-arm a spent kickback', function () {
  const sim = loadSim();
  spend(sim);
  let log = [];
  for (let i = 0; i < 3; i++) {
    const d = sim.drops[i];
    put(sim.balls[0], d.x, d.y - 25, 0, 400);
    log = log.concat(steps(sim, 2, function (l) { return l.some(function (e) { return e.t === 'drop' && e.v === i; }); }));
  }
  assert.strictEqual(sim.st.banks, 1, 'the bank was completed');
  assert.strictEqual(sim.st.kick, false, 'kickback still spent');
});

test('spinner half turns count only while the kickback is spent', function () {
  const sim = loadSim();
  spinExactly(sim, 5);
  assert.strictEqual(sim.st.kickSp, 0, 'armed: nothing counts');
  spend(sim);
  spinExactly(sim, 5);
  assert.strictEqual(sim.st.kickSp, 5);
  assert.strictEqual(sim.st.kick, false);
});

test('exactly kickDef.spins half turns relight it and emit kickLit', function () {
  const sim = loadSim();
  spend(sim);
  const n = sim.kickDef.spins;
  let log = spinExactly(sim, n - 1);
  assert.strictEqual(sim.st.kick, false);
  assert.strictEqual(count(log, 'kickLit'), 0);
  assert.strictEqual(sim.st.kickSp, n - 1);
  log = spinExactly(sim, 1);
  assert.strictEqual(sim.st.kick, true);
  assert.strictEqual(sim.st.kickSp, 0);
  assert.strictEqual(count(log, 'kickLit'), 1);
  const e = log.filter(function (x) { return x.t === 'kickLit'; })[0];
  assert.strictEqual(e.x, sim.kickback.x);
  assert.strictEqual(e.y, sim.kickback.y2);
  // armed again: more spinning counts nothing and it can fire again
  spinExactly(sim, 3);
  assert.strictEqual(sim.st.kickSp, 0);
  assert.strictEqual(count(rollLane0(sim), 'kickback'), 1);
});

test('kickSp resets when the kickback fires and at a new ball', function () {
  const sim = loadSim();
  sim.st.kickSp = 7;                         // SETUP ONLY: progress left over
  rollLane0(sim);                            // armed, so it fires
  assert.strictEqual(sim.st.kickSp, 0, 'fires');
  put(sim.balls[0], 200, 300, 0, 0);
  steps(sim, 0.02);
  spinExactly(sim, 4);
  assert.strictEqual(sim.st.kickSp, 4);
  sim.st.save = 0; sim.st.luckyUsed = true;  // SETUP ONLY: no ball saver, no lucky save
  sim.balls[0].y = 800;                      // drain the ball
  steps(sim, 1);
  assert.strictEqual(sim.st.ball, 2, 'the next ball is up');
  assert.strictEqual(sim.st.kick, true, 'armed again for the next ball');
  assert.strictEqual(sim.st.kickSp, 0);
});
