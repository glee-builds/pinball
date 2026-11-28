'use strict';
/*
 * Bubble: lighting all three top lamps wraps the ball in a Bubble (no second one while held).
 * A ball about to be lost down either outlane is bounced back into play and the Bubble pops.
 * The lit kickback goes first on the left. A drain down the middle is not saved.
 *
 *   node --test test/bubble.test.js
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
  sim.st.luckyUsed = true;                  // SETUP ONLY: no random lucky ball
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
function lightLamps(sim) {
  sim.rolls.forEach(function (z) { z.lit = true; });
  return steps(sim, 0.05);
}
function rollLane(sim, k) {                 // a ball rolling down an outlane across its sensor
  const l = sim.lanes[k];
  put(sim.balls[0], (l.x0 + l.x1) / 2, l.y - 6, 0, 200);
  return steps(sim, 0.2);
}
function flipperY(sim) { return Math.min(sim.flippers[0].py, sim.flippers[1].py); }

test('completing the top lamps gives bubbleOn once, and not again while held', function () {
  const sim = fresh();
  sim.st.heroes[0] = sim.st.heroes[1] = true;       // SETUP ONLY: no showdown start from the lamps' hero
  let log = lightLamps(sim);
  assert.strictEqual(count(log, 'bubbleOn'), 1);
  assert.strictEqual(sim.st.bubble, true);
  put(sim.balls[0], 200, 300, 0, 0);
  log = lightLamps(sim);
  assert.strictEqual(count(log, 'bonus'), 1);
  assert.strictEqual(count(log, 'bubbleOn'), 0);
  assert.strictEqual(sim.st.bubble, true);
});

test('right outlane with a Bubble: pop, still one ball, back above the flippers and in play', function () {
  const sim = fresh();
  sim.st.bubble = true;
  const log = rollLane(sim, 3);
  assert.strictEqual(count(log, 'bubblePop'), 1);
  assert.strictEqual(sim.st.bubble, false);
  const score = sim.st.score;
  const log2 = steps(sim, 1.2);
  assert.strictEqual(sim.balls.length, 1);
  assert.strictEqual(count(log.concat(log2), 'drain'), 0);
  assert.ok(sim.balls[0].y < flipperY(sim), 'ball back above the flippers, y=' + sim.balls[0].y);
  assert.ok(sim.balls[0].x > 0 && sim.balls[0].x < 400);
  assert.ok(sim.st.score >= score);
});

test('right outlane without a Bubble loses the ball', function () {
  const sim = fresh();
  const log = rollLane(sim, 3).concat(steps(sim, 2));
  assert.strictEqual(count(log, 'bubblePop'), 0);
  assert.strictEqual(count(log, 'drain'), 1);
});

test('the 500 points for an outlane still score when the Bubble saves the ball', function () {
  const sim = fresh();
  sim.st.bubble = true;
  const before = sim.st.score;
  rollLane(sim, 3);
  assert.ok(sim.st.score - before >= 500, 'outlane 500 scored, got ' + (sim.st.score - before));
});

test('left outlane with the kickback lit uses the kickback and keeps the Bubble', function () {
  const sim = fresh();
  sim.st.bubble = true;
  assert.strictEqual(sim.st.kick, true);
  const log = rollLane(sim, 0);
  assert.strictEqual(count(log, 'kickback'), 1);
  assert.strictEqual(count(log, 'bubblePop'), 0);
  assert.strictEqual(sim.st.bubble, true);
});

test('left outlane with the kickback spent uses the Bubble', function () {
  const sim = fresh();
  sim.st.kick = false;                              // SETUP ONLY: kickback spent
  sim.st.bubble = true;
  const log = rollLane(sim, 0);
  assert.strictEqual(count(log, 'kickback'), 0);
  assert.strictEqual(count(log, 'bubblePop'), 1);
  assert.strictEqual(sim.st.bubble, false);
  const log2 = steps(sim, 1.2);
  assert.strictEqual(sim.balls.length, 1);
  assert.strictEqual(count(log2, 'drain'), 0);
  assert.ok(sim.balls[0].y < flipperY(sim));
});

test('a drain down the middle is not saved by the Bubble', function () {
  const sim = fresh();
  sim.st.bubble = true;
  put(sim.balls[0], 185, 740, 0, 300);
  const log = steps(sim, 1);
  assert.strictEqual(count(log, 'bubblePop'), 0);
  assert.strictEqual(count(log, 'drain'), 1);
  assert.strictEqual(sim.st.bubble, true);          // it persists across balls
});
