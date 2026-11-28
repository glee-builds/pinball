'use strict';
/*
 * The captive ball and the vault hurry-up: three hits from below start a falling vault
 * bonus that the vault collects. Real sim in a vm context, balls placed and stepped.
 *
 *   node --test test/captive.test.js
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
function count(log, t) { return log.filter(function (e) { return e.t === t; }).length; }
// A ball shot up at the captive ball from below (the centre drop target is down, SETUP ONLY).
function shoot(sim, vy) {
  const c = sim.captive, b = sim.balls[0];
  sim.drops.forEach(function (d) { d.down = true; });   // SETUP ONLY: the bank is down, the way up is open
  put(b, c.x, c.y + 22, 0, vy);
  return steps(sim, 0.25);
}
function hitOnce(sim) {
  const b = sim.balls[0];
  b.x = 200; // keep the ball clear of the captive between shots
  const log = shoot(sim, -500);
  return log;
}

test('a hit from below counts, scores, and the third starts the hurry-up and lights the lair', function () {
  const sim = loadSim();
  sim.st.lairOpen = false;
  const s0 = sim.st.score;
  let log = hitOnce(sim);
  assert.strictEqual(count(log, 'captive'), 1);
  assert.strictEqual(log.filter(function (e) { return e.t === 'captive'; })[0].v, 1);
  assert.strictEqual(sim.st.capHits, 1);
  assert.ok(sim.st.score >= s0 + sim.awards.captive);
  assert.strictEqual(sim.st.hurry, null);
  log = hitOnce(sim);
  assert.strictEqual(sim.st.capHits, 2);
  log = hitOnce(sim);
  assert.strictEqual(count(log, 'hurryStart'), 1);
  assert.strictEqual(sim.st.capHits, 0);
  assert.ok(sim.st.hurry.v <= sim.awards.hurryMax && sim.st.hurry.v > sim.awards.hurryMax - 1000);
  assert.ok(sim.st.hurry.t <= sim.hurryDef.t);
  assert.strictEqual(sim.st.lairOpen, true);
  assert.strictEqual(count(log, 'lairOpen'), 1);
});

test('a hit from above or a slow touch does not count', function () {
  const sim = loadSim();
  const c = sim.captive, b = sim.balls[0];
  put(b, c.x, c.y - 22, 0, 500);          // coming down from above
  let log = steps(sim, 0.25);
  assert.strictEqual(count(log, 'captive'), 0);
  put(b, c.x, c.y + 22, 0, -60);          // a slow touch from below
  log = steps(sim, 0.2);
  assert.strictEqual(count(log, 'captive'), 0);
  assert.strictEqual(sim.st.capHits, 0);
});

test('hits during a hurry-up score but do not count', function () {
  const sim = loadSim();
  sim.st.hurry = { v: sim.awards.hurryMax, t: sim.hurryDef.t };
  sim.st.capHits = 1;
  const s0 = sim.st.score;
  const log = hitOnce(sim);
  const ev = log.filter(function (e) { return e.t === 'captive'; });
  assert.strictEqual(ev.length, 1);
  assert.strictEqual(ev[0].v, 0);
  assert.strictEqual(sim.st.capHits, 1);
  assert.ok(sim.st.score >= s0 + sim.awards.captive);
});

test('the value falls, bottoms out at hurryMin and the hurry-up ends', function () {
  const sim = loadSim();
  sim.st.hurry = { v: sim.awards.hurryMax, t: sim.hurryDef.t };
  const b = sim.balls[0];
  put(b, 100, 600, 0, 0);
  b.hold = 1e9;                              // SETUP ONLY: park the ball in play, out of the lane
  let log = steps(sim, 15);
  const v = sim.st.hurry.v;
  assert.ok(v < sim.awards.hurryMax && v > sim.awards.hurryMin);
  assert.strictEqual(v % 100, 0);
  assert.ok(Math.abs(v - (sim.awards.hurryMin + (sim.awards.hurryMax - sim.awards.hurryMin) / 2)) < 700);
  log = steps(sim, 16);
  assert.strictEqual(count(log, 'hurryEnd'), 1);
  assert.strictEqual(sim.st.hurry, null);
});

test('the clock does not run while the only ball sits in the shooter lane', function () {
  const sim = loadSim();
  sim.st.hurry = { v: sim.awards.hurryMax, t: sim.hurryDef.t };
  const b = sim.balls[0];
  put(b, 375, 690, 0, 0);
  b.hold = 1e9;
  steps(sim, 3);
  assert.strictEqual(sim.st.hurry.t, sim.hurryDef.t);
});

test('a vault capture collects the hurry-up', function () {
  const sim = loadSim();
  const L = sim.lair, b = sim.balls[0];
  sim.st.hurry = { v: 18400, t: 12 };
  put(b, L.vault.x, L.vault.y + 10, 0, -40, 1);
  const s0 = sim.st.score;
  const log = steps(sim, 2, function (l) { return count(l, 'hurry') > 0; });
  const ev = log.filter(function (e) { return e.t === 'hurry'; });
  assert.strictEqual(ev.length, 1);
  assert.ok(ev[0].v >= sim.awards.hurryMin && ev[0].v <= 18400);
  assert.strictEqual(sim.st.hurry, null);
  assert.strictEqual(sim.st.hurries, 1);
  assert.ok(sim.st.score >= s0 + ev[0].v * sim.st.mult);
});

test('newGame clears the captive count and the hurry-up', function () {
  const sim = loadSim();
  sim.st.capHits = 2;
  sim.st.hurry = { v: 9000, t: 5 };
  sim.st.hurries = 3;
  sim.newGame();
  assert.strictEqual(sim.st.capHits, 0);
  assert.strictEqual(sim.st.hurry, null);
  assert.strictEqual(sim.st.hurries, 0);
});
