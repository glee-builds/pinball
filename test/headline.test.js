'use strict';
/*
 * Tonight's Headline: the first launch of each ball number starts one random mood
 * (Bumper Frenzy, Fireball Night or Moon Gravity) for headDef.t seconds.
 *
 *   node --test test/headline.test.js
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
function rig(sim, r) { vm.runInContext('Math.random = function () { return ' + r + '; }', sim.__ctx); }
const VARS = ['frenzy', 'fire', 'lowG'];

test('headDef is 20 seconds and three kinds', function () {
  const sim = loadSim();
  assert.strictEqual(sim.headDef.t, 20);
  assert.deepStrictEqual(Array.from(sim.headDef.kinds), ['frenzy', 'fire', 'moon']);
});

test('the first launch of a ball gives one headline and starts the matching effect', function () {
  [0.0, 0.4, 0.9].forEach(function (r, k) {
    const sim = loadSim();
    rig(sim, r);
    assert.strictEqual(sim.launch(0.5), true);
    assert.strictEqual(evs(sim.events, 'headline').length, 1);
    assert.deepStrictEqual(sim.st.headline && sim.st.headline.k, k);
    VARS.forEach(function (v, j) {
      if (j === k) assert.ok(sim.st[v] >= sim.headDef.t - 0.2, v + ' ' + sim.st[v]);
      else assert.strictEqual(sim.st[v], 0, v + ' stays off');
    });
  });
});

test('Fireball Night makes the ball a Fireball for headDef.t with no Ember and no score multiplier', function () {
  const sim = loadSim();
  assert.ok(!sim.st.heroes[1]);
  rig(sim, 0.4);
  assert.strictEqual(sim.launch(0.5), true);
  assert.strictEqual(sim.st.headline.k, 1);
  assert.strictEqual(sim.st.fire, sim.headDef.t);
  assert.strictEqual(evs(sim.events, 'fireStart').length, 1);
  assert.strictEqual(sim.st.gold, 0);
});

test('launch emits exactly one headline event, kind in range', function () {
  const sim = loadSim();
  sim.launch(0.5);
  const log = sim.events.slice();
  const h = evs(log, 'headline');
  assert.strictEqual(h.length, 1);
  assert.ok(h[0].v >= 0 && h[0].v < 3);
  assert.strictEqual(sim.st.headBall, sim.st.ball);
});

test('a second launch of the same ball number gives none, the next ball number gives one', function () {
  const sim = loadSim();
  sim.launch(0.5);
  sim.events.length = 0;
  inLane(sim);
  steps(sim, 0.02);
  inLane(sim);
  sim.launch(0.5);
  assert.strictEqual(evs(sim.events, 'headline').length, 0);
  sim.events.length = 0;
  sim.st.ball++;
  inLane(sim);
  sim.launch(0.5);
  assert.strictEqual(evs(sim.events, 'headline').length, 1);
});

test('no headline in multiball or Last Stand', function () {
  let sim = loadSim();
  sim.st.mb = true;
  sim.launch(0.5);
  assert.strictEqual(evs(sim.events, 'headline').length, 0);
  assert.strictEqual(sim.st.headline, null);
  sim = loadSim();
  sim.st.wiz = { jack: 0 };
  sim.launch(0.5);
  assert.strictEqual(evs(sim.events, 'headline').length, 0);
  assert.strictEqual(sim.st.headline, null);
});

test('the tag counts down and clears at 0 with no event; a drain clears it too', function () {
  const sim = loadSim();
  rig(sim, 0.4);
  sim.launch(0.5);
  put(sim.balls[0], 200, 300, 0, 0);
  const log = steps(sim, 1);
  assert.ok(sim.st.headline.t < sim.headDef.t && sim.st.headline.t > sim.headDef.t - 1.5);
  sim.st.headline.t = 0.05;
  put(sim.balls[0], 200, 300, 0, 0);
  steps(sim, 0.2);
  assert.strictEqual(sim.st.headline, null);
  // drain
  const s2 = loadSim();
  rig(s2, 0.4);
  s2.launch(0.5);
  s2.st.save = 0; s2.st.saveUsed = true; s2.st.luckyUsed = true;
  put(s2.balls[0], 185, 740, 0, 300);
  steps(s2, 2, function () { return s2.st.ball === 2; });
  assert.strictEqual(s2.st.ball, 2);
  assert.strictEqual(s2.st.headline, null);
  assert.strictEqual(s2.st.gold, 0);
});
