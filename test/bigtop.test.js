'use strict';
/*
 * Big Top (tables/bigtop/sim.js on shared/engine.js): every rule in the sim.js header.
 * Like the canyon tests, a situation is set up by placing the ball, giving it a velocity or
 * setting state, then stepping and reading sim.events and sim.st.
 *
 *   node --test test/bigtop.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const load = require('./helpers/load');

const loadBT = load.makeTableLoader('bigtop');
const { DT, game, frame, run, park, idle, evs, seen, put, plain, ball0 } = require('./helpers/harness').makeHarness(loadBT);

/* ---------- harness ---------- */
function quiet(b) { put(b, 200, 430, 0, 0); b.hold = 0; b.hole = null; b.ign = 0; }
// Sends ball b off the bottom so it is lost on the next frame (even out of a hole or off a ramp).
function lose(g, b) {
  b = b || ball0(g);
  b.hold = 0; b.hole = null; b.rp = -1; b.fly = null;
  put(b, 200, 800);
  frame(g);
}
// a second ball next to the first, at rest
function addBallAt(g, x, y) {
  const b = Object.assign({}, ball0(g));
  put(b, x, y, 0, 0);
  g.sim.balls.push(b);
  return b;
}
// A multiball with a second ball pinned out of the way, so the multiball does not end and no queued ball wanders in.
function multiball(g) {
  g.st.mb = true;
  const b = addBallAt(g, 330, 150);
  b.hold = 1e9;
  return b;
}
const AIM = [0, 1, 2];

// Makes Math.random return a fixed value inside the sim's own context.
function fixRandom(g, u) {
  g.ctx.__fixed = u;
  vm.runInContext('Math.random = function () { return __fixed; };', g.ctx);
}

/* ---------- scenario helpers ---------- */

// Pops balloon k with a ball coming up at it from just below.
function hitBalloon(g, k) {
  const c = g.sim.balloons[k], b = ball0(g);
  put(b, c.x, c.y + c.r + 9.5, 0, -300);
  b.hold = 0; b.rp = -1;
  assert.ok(run(g, 0.2, function () { return c.off; }), 'balloon ' + k + ' did not pop');
  quiet(b);
}
function popAllBalloons(g) { for (let k = 0; k < 3; k++) hitBalloon(g, k); }

// Hits the Ringmaster once from below with the given speed. Returns the number of ringHit events seen so far.
function hitRing(g, v) {
  const r = g.sim.ring, b = ball0(g);
  const before = evs(g, 'ringHit').length;
  put(b, r.x, r.y + r.r + 9.5, 0, -(v || 300));
  b.hold = 0; b.rp = -1;
  frame(g);           // one frame is enough for the hit; any longer and the ball is back down in the Balloons
  quiet(b);
  return evs(g, 'ringHit').length - before;
}
// The state the game is in while the Ringmaster is up: Balloons gone, he is out.
function ringUpState(g) {
  g.sim.balloons.forEach(function (c) { c.off = true; });
  g.st.balloons = [true, true, true];
  g.st.ringUp = true;
  g.st.ringHits = 0;
  g.sim.ring.off = false;
}
function beatRing(g) {
  for (let i = 0; i < g.sim.ringDef.need; i++) hitRing(g, 300);
}

// Makes the next Prize Wheel result the given kind (same filter as the sim).
function forcePrize(g, kind, ebUsed) {
  const st = g.st;
  const list = g.sim.prizes.filter(function (k) {
    if (k === 'extra') return !ebUsed && !st.extraLit;
    if (k === 'lock') return !st.mb;
    if (k === 'net') return !st.net;
    return true;
  });
  const i = list.indexOf(kind);
  assert.ok(i >= 0, kind + ' is not offered in this state');
  fixRandom(g, (i + 0.5) / list.length);
}

// Drops the ball slowly into a hole (juggler or cannon) and steps until the hole has it.
function intoHole(g, h) {
  const b = ball0(g), from = g.log.length;
  b.ign = 0; b.hold = 0; b.rp = -1;
  put(b, h.x, h.y - 5, 0, 60);
  assert.ok(run(g, 0.2, function () { return seen(g, 'hole', from); }), 'the ball was not captured');
  return from;
}
function intoJuggler(g) { return intoHole(g, g.sim.juggler); }
function intoCannon(g) { return intoHole(g, g.sim.cannon); }

// The barrel is at (or very near) hoop k.
function atAim(g, k) { return g.st.cannon && Math.abs(g.st.cannon.pos - k) < 0.2; }

// With the Cannon loaded: waits for the barrel to be over hoop k, then fires with a new press of the left button.
function fireAt(g, k, key) {
  assert.ok(g.st.cannon, 'the Cannon is not loaded');
  assert.ok(run(g, 3, function () { return g.st.cannon.t > 0.15 && atAim(g, k); }), 'the barrel never reached hoop ' + k);
  g.sim.setFlipper(key || 0, true);
  frame(g);
  g.sim.setFlipper(key || 0, false);
}
// A full shot at hoop k: load, aim, fire, fly, land. Returns the log index it started at.
function shoot(g, k) {
  const from = g.log.length;
  intoCannon(g);
  fireAt(g, k);
  assert.ok(run(g, 2, function () { return seen(g, 'hoop', from) || seen(g, 'flaming', from); }), 'the cannonball never landed');
  return from;
}

// The Trapeze: a ball up the Trapeze mouth, then wait for the ride to end and park the ball.
function doRamp(g) {
  const b = ball0(g), from = g.log.length;
  b.hold = 0; b.rp = -1;
  put(b, 134, 345, 0, -700);
  assert.ok(run(g, 1.5, function () { return seen(g, 'trapeze', from); }), 'no Trapeze ride');
  assert.ok(run(g, 5, function () { return b.rp < 0; }), 'the ride did not end');
  quiet(b);
  return from;
}

// A ball falling through top lane k.
function rollTop(g, k) {
  const b = ball0(g), x = 160 + 40 * k, from = g.log.length;
  put(b, x, 98, 0, 400);
  b.hold = 0; b.rp = -1;
  assert.ok(run(g, 0.1, function () { return seen(g, 'topLane', from); }), 'no topLane ' + k);
  quiet(b);
}
function bigDone(g) { for (let k = 0; k < 3; k++) rollTop(g, k); }

/* ---------- helpers: Hoop prizes and Tonight's Act ---------- */

const HOOP_KINDS = ['saver', 'balloon', 'lock', 'spot', 'net'];
// three different kinds, all known
function allDifferent(a) {
  return a.length === 3 && new Set(a).size === 3 && a.every(function (k) { return HOOP_KINDS.indexOf(k) >= 0; });
}
// Makes Hoop k show the given prize (swapping with the Hoop that showed it, so the three stay different).
function setPrize(g, k, kind) {
  const p = plain(g.st.hoopPrize), j = p.indexOf(kind);
  if (j >= 0 && j !== k) p[j] = p[k];
  p[k] = kind;
  g.st.hoopPrize = p;
}
function setPrizes(g, a, b, c) { g.st.hoopPrize = [a, b, c]; }
// The prizes no Hoop shows now (what a collected prize can be replaced by).
function hoopRest(g) { return HOOP_KINDS.filter(function (k) { return g.st.hoopPrize.indexOf(k) < 0; }); }

// A cannonball sent straight to Hoop i (no aiming): the ball is put in the Cannon, flies and lands.
// Returns when it has landed (the same frame the rules paid it), then parks the ball. Returns the log index it started at.
function flyTo(g, i) {
  const b = ball0(g), from = g.log.length;
  quiet(b);
  put(b, g.sim.cannon.x, g.sim.cannon.y, 0, 0);
  b.hold = 9;
  b.fly = { t: 0, i: i, x0: b.x, y0: b.y };
  assert.ok(run(g, 1.5, function () { return !b.fly; }), 'the cannonball never landed');
  quiet(b);
  return from;
}
// Same as flyTo, with the hoop's prize forced to be this kind first.
function collect(g, i, kind) {
  if (kind) setPrize(g, i, kind);
  return flyTo(g, i);
}
// After a collection at Hoop i: the prize was replaced by a different one, the other two did not change, all three differ.
function checkReplaced(g, before, i, rest) {
  const after = plain(g.st.hoopPrize);
  assert.ok(allDifferent(after), 'prizes ' + after);
  assert.notStrictEqual(after[i], before[i], 'Hoop ' + i + ' got a new prize');
  for (let k = 0; k < 3; k++) if (k !== i) assert.strictEqual(after[k], before[k], 'Hoop ' + k + ' keeps its prize');
  if (rest) assert.ok(rest.indexOf(after[i]) >= 0, 'the new prize is one no Hoop showed');
}

// Back to the seeded random of the vm context (after fixRandom).
function restoreRandom(g) { vm.runInContext('Math.random = __rand;', g.ctx); }
function lastTonight(g) {
  const all = g.log.map(function (e) { return e; }).concat(g.sim.events.map(function (e) { return { t: e.t, v: e.v }; }));
  const e = all.filter(function (x) { return x.t === 'tonightStart'; }).pop();
  return e ? e.v : '';
}
// Makes the next first launch of a ball start this Act (same filter as the sim; noLion: the Balloons are on their way back).
function forceTonight(g, kind, noLion) {
  const last = lastTonight(g);
  const list = g.sim.actDef.kinds.filter(function (k) {
    if (k === last) return false;
    if (k === 'lion') return !g.st.ringUp && !noLion;
    return true;
  });
  const i = list.indexOf(kind);
  assert.ok(i >= 0, kind + ' is not offered now (' + list + ')');
  fixRandom(g, (i + 0.5) / list.length);
}
// The first launch of the ball, with the Act forced. p is outside the skill band, so nothing scores. Returns nothing; no frame is run.
function launchAct(g, kind, p, noLion) {
  forceTonight(g, kind, noLion);
  assert.ok(g.sim.launch(p === undefined ? 0.3 : p), 'no launch');
  restoreRandom(g);
}
// A launch on a quiet table: an Act is started (forced to drums) and then cleared, with its events, so nothing else changes.
function launchQuiet(g, p) {
  launchAct(g, 'drums', p);
  g.st.tonight = null;
  g.st.tonightT = 0;
  g.st.tonights = 0;
  for (let i = g.sim.events.length - 1; i >= 0; i--) if (g.sim.events[i].t === 'tonightStart') g.sim.events.splice(i, 1);
}
// Ends the ball in play for good (no ball saver).
function endBall(g) { g.st.save = 0; lose(g); }
// A Ringmaster who was just beaten with a ball in the Balloons' way: they are "on their way back". Returns the blocking ball.
function backState(g) {
  ringUpState(g);
  forcePrize(g, 'saver');
  const blocker = addBallAt(g, 200, 312);
  blocker.hold = 1e9;
  beatRing(g);
  assert.ok(seen(g, 'ringDown'));
  run(g, 0.3);
  assert.ok(!seen(g, 'balloonsBack'), 'the Balloons wait for the blocker');
  return blocker;
}

// Each act, done the way the game does it, on a fresh game. Returns after the act (ball parked).
const DO_ACT = {
  cannon: function (g) { g.st.flame = 1; shoot(g, 1); },
  big: function (g) { bigDone(g); },
  ringmaster: function (g) { ringUpState(g); forcePrize(g, 'saver'); beatRing(g); },
  trapeze: function (g) { doRamp(g); doRamp(g); },
  balloons: function (g) { popAllBalloons(g); },
  juggler: function (g) { intoJuggler(g); }
};

function setLetters(g, n) {
  g.st.letters = [false, false, false, false, false, false];
  for (let i = 0; i < n; i++) g.st.letters[i] = true;
  g.st.lit = n;
}

/* ---------- layout ---------- */

test('layout: the exports exist and have the documented shape', function () {
  const g = game();
  const s = g.sim;
  assert.strictEqual(s.id, 'bigtop');
  assert.strictEqual(s.name, 'Big Top');
  ['bumpers', 'balloons', 'ring', 'juggler', 'cannon', 'hoops', 'topLanes', 'lanes', 'turnstile', 'carousel', 'net', 'ramp', 'jugFeed', 'canFeed',
    'awards', 'acts', 'word', 'prizes', 'hoopPrizes', 'actDef', 'spotDef', 'trapDef', 'wizDef', 'ringDef', 'jugDef', 'cannonDef', 'strikerDef', 'carDef'].forEach(function (k) {
    assert.ok(s[k] !== undefined && s[k] !== null, 'sim.' + k);
  });
  assert.strictEqual(s.bumpers.length, 2);
  assert.strictEqual(s.balloons.length, 3);
  assert.strictEqual(s.hoops.length, 3);
  assert.strictEqual(s.topLanes.length, 3);
  assert.strictEqual(s.lanes.length, 4);
  assert.strictEqual(s.flippers.length, 2);
});

test('layout: six acts for the six letters of CIRCUS, in the header order', function () {
  const g = game();
  assert.strictEqual(g.sim.word, 'CIRCUS');
  assert.strictEqual(g.sim.word.length, 6);
  assert.strictEqual(g.sim.acts.length, 6);
  assert.deepStrictEqual(plain(g.sim.acts), ['cannon', 'big', 'ringmaster', 'trapeze', 'balloons', 'juggler']);
  assert.deepStrictEqual(plain(g.sim.prizes), ['points', 'saver', 'spotlight', 'lock', 'net', 'extra']);
});

test('layout: the Hoop prize kinds, the Tonight\'s Act kinds and the Catch window are the documented ones', function () {
  const s = game().sim;
  assert.deepStrictEqual(plain(s.hoopPrizes), ['saver', 'balloon', 'lock', 'spot', 'net']);
  assert.deepStrictEqual(plain(s.actDef.kinds), ['lion', 'drums', 'wire', 'fire']);
  assert.strictEqual(s.actDef.t, 20);
  assert.ok(Number.isInteger(s.actDef.drums) && s.actDef.drums > 1, 'drums multiplier ' + s.actDef.drums);
  assert.strictEqual(s.trapDef.t, 15, 'a second ramp within 15 s is a Catch');
});

test('layout: the awards table has only positive whole numbers', function () {
  const a = game().sim.awards;
  const keys = Object.keys(a);
  assert.ok(keys.length >= 20);
  keys.forEach(function (k) {
    assert.ok(Number.isInteger(a[k]) && a[k] > 0, 'awards.' + k + ' = ' + a[k]);
  });
  ['sling', 'bumper', 'carousel', 'spin', 'balloon', 'ring', 'beaten', 'lock', 'jackpot', 'superJackpot', 'hoop', 'hatTrick', 'flaming', 'ramp', 'catch',
    'topLane', 'big', 'lane', 'letter', 'show', 'prizePoints', 'skill'].forEach(function (k) { assert.ok(k in a, 'awards.' + k); });
  assert.ok(a.superJackpot > a.jackpot && a.flaming > a.hoop && a.beaten > a.ring && a.hatTrick > a.flaming);
});

test('layout: the rides, holes, hoops and lanes line up', function () {
  const s = game().sim;
  assert.strictEqual(s.ramps.length, 3);
  assert.strictEqual(s.ramps[0], s.ramp);
  assert.strictEqual(s.ramps[1], s.jugFeed);
  assert.strictEqual(s.ramps[2], s.canFeed);
  assert.strictEqual(s.ramp.name, 'Trapeze');
  assert.ok(s.jugFeed.feed && s.jugFeed.flat && s.canFeed.feed && s.canFeed.flat);
  assert.ok(!s.ramp.feed);
  assert.strictEqual(s.jugFeed.hole, s.juggler);
  assert.strictEqual(s.canFeed.hole, s.cannon);
  assert.deepStrictEqual(plain(s.holes.map(function (h) { return h.id; })), ['juggler', 'cannon']);
  s.hoops.forEach(function (h, i) {
    assert.strictEqual(h.i, i);
    assert.ok(h.x > s.topLanes[i].x0 && h.x < s.topLanes[i].x1, 'hoop ' + i + ' is over top lane ' + i);
  });
  assert.deepStrictEqual(plain(s.lanes.map(function (l) { return l.i; })), [0, 1, 2, 3]);
  assert.ok(s.ring.off, 'the Ringmaster starts down');
  assert.ok(s.balloons.every(function (c) { return c.off === false; }));
});

/* ---------- newGame ---------- */

test('newGame: every STATE field is at its documented start value, after being dirtied', function () {
  const g = game();
  const st = g.st, s = g.sim;
  // dirty everything
  st.letters = [true, true, true, true, true, true]; st.lit = 6; st.shows = 4; st.acts = 9; st.bActs = 3;
  st.balloons = [true, true, true]; st.ringUp = true; st.ringHits = 2; st.beaten = 3; st.prizes = 5;
  st.locks = 2; st.juggles = 2; st.jackpots = 7; st.cannon = { t: 1, aim: 2, pos: 2 }; st.flame = 2; st.hoops = 4; st.flames = 2;
  st.ramps = 6; st.chain = 2; st.catches = 3; st.spot = 9; st.spots = 2; st.big = [true, true, false]; st.bigs = 3;
  st.net = false; st.nets = 2; st.rides = 5; st.bumps = 8; st.extraLit = true; st.extra = 2; st.wizLit = true;
  st.wiz = { t: 5, jack: 3 }; st.wizards = 2; st.skill = true; st.mode = 'wizard'; st.match = 7; st.matchWin = true; st.lastBonus = 999;
  st.hoopPrize = ['net', 'net', 'net']; st.hoopPrizes = 6; st.hat = [true, true, false]; st.hats = 2;
  st.tonight = 'wire'; st.tonightT = 9; st.tonights = 3;
  st.score = 12345; st.ball = 3; st.mult = 4; st.mb = true; st.queue = 2; st.save = 9; st.saveUsed = true;
  s.balloons.forEach(function (c) { c.off = true; });
  s.ring.off = false;
  s.carousel.a = 5; s.carousel.av = 9;
  s.topLanes.concat(s.lanes).forEach(function (l) { l.t = 0.5; });
  s.newGame();
  const exp = {
    letters: [false, false, false, false, false, false], lit: 0, shows: 0, acts: 0, bActs: 0,
    balloons: [false, false, false], ringUp: false, ringHits: 0, beaten: 0, prizes: 0,
    locks: 0, juggles: 0, jackpots: 0, cannon: null, hoops: 0, flames: 0, hoopPrizes: 0, hat: [false, false, false], hats: 0,
    tonight: null, tonightT: 0, tonights: 0,
    ramps: 0, chain: 0, catches: 0, spot: 0, spots: 0, big: [false, false, false], bigs: 0, net: true, nets: 0, rides: 0, bumps: 0,
    extraLit: false, extra: 0, wizLit: false, wiz: null, wizards: 0, skill: false, mode: 'none', match: -1, matchWin: false, lastBonus: 0,
    score: 0, ball: 1, mult: 1, over: false, save: 0, saveUsed: false, mb: false, queue: 0
  };
  Object.keys(exp).forEach(function (k) {
    assert.deepStrictEqual(plain(st[k]), exp[k], 'st.' + k);
  });
  assert.ok(st.flame >= 0 && st.flame <= 2, 'st.flame is a hoop index');
  assert.ok(allDifferent(plain(st.hoopPrize)), 'three different Hoop prizes are drawn again: ' + st.hoopPrize);
  assert.ok(s.balloons.every(function (c) { return c.off === false; }), 'balloons are back');
  assert.strictEqual(s.ring.off, true, 'the Ringmaster is down');
  assert.strictEqual(s.carousel.a, 0);
  assert.ok(s.topLanes.concat(s.lanes).every(function (l) { return l.t === 0; }));
  assert.strictEqual(s.balls.length, 1);
  assert.ok(s.balls[0].x > s.lane.x0, 'the first ball waits in the shooter lane');
  assert.strictEqual(s.cannon.t, 0);
});

test('newGame: the Grand Finale and the Spotlight do not carry over to the next game', function () {
  const g = game();
  g.st.wiz = { t: 30, jack: 1 };
  g.st.spot = 10;
  g.sim.newGame();
  assert.strictEqual(g.st.wiz, null);
  assert.strictEqual(g.sim.pts && g.st.spot, 0);
  g.sim.pts(100);
  assert.strictEqual(g.st.score, 100, 'scoreX is back to 1');
});

/* ---------- CIRCUS ---------- */

test('CIRCUS: each act lights exactly its own letter and pays AW.letter x letters lit', function () {
  const letterPay = { cannon: 1, big: 2, ringmaster: 1, trapeze: 1, balloons: 1, juggler: 1 };   // BIG raises the multiplier before its letter pays
  // the rest of what each act pays on the way, with the Ringmaster's Prize Wheel set to 'saver' (no points)
  const A = game().sim.awards;
  const other = {
    cannon: A.flaming,
    big: 3 * A.topLane + A.big,
    ringmaster: 3 * A.ring + A.beaten,
    trapeze: 2 * A.ramp + A.catch,
    balloons: 3 * A.balloon,
    juggler: A.lock
  };
  game().sim.acts.forEach(function (name) {
    const g = game();
    const idx = g.sim.acts.indexOf(name);
    assert.ok(idx >= 0);
    DO_ACT[name](g);
    const exp = [false, false, false, false, false, false];
    exp[idx] = true;
    assert.deepStrictEqual(plain(g.st.letters), exp, name + ' lights letter ' + idx);
    assert.strictEqual(g.st.lit, 1, name);
    const l = evs(g, 'letter');
    assert.strictEqual(l.length, 1, name + ' emits one letter event');
    assert.strictEqual(l[0].v, idx, name + ' letter index');
    assert.strictEqual(l[0].x, 1, name + ': x holds how many are lit');
    assert.strictEqual(g.st.acts, 1, name + ' counts as an act');
    assert.strictEqual(g.st.bActs, 1);
    assert.strictEqual(g.st.score, other[name] + A.letter * 1 * letterPay[name], name + ' pays');
  });
});

test('CIRCUS: the letter pays AW.letter times the number of letters lit now', function () {
  const g = game();
  const A = g.sim.awards;
  setLetters(g, 2);
  g.st.acts = 2;
  const before = g.st.score;
  popAllBalloons(g);
  assert.strictEqual(g.st.lit, 3);
  assert.strictEqual(g.st.score - before, 3 * A.balloon + A.letter * 3);
  const l = evs(g, 'letter')[0];
  assert.strictEqual(l.v, 4);
  assert.strictEqual(l.x, 3);
});

test('CIRCUS: doing an act again scores but lights nothing new', function () {
  const g = game();
  const A = g.sim.awards;
  intoJuggler(g);
  assert.strictEqual(g.st.lit, 1);
  const before = g.st.score;
  idle(g, 1.3, function () { return seen(g, 'kickout'); });
  idle(g, 1.4);                                 // let the lock out and its ignore time pass
  intoJuggler(g);
  assert.strictEqual(g.st.locks, 2);
  assert.strictEqual(g.st.lit, 1);
  assert.strictEqual(evs(g, 'letter').length, 1, 'only the first lock lit a letter');
  assert.strictEqual(g.st.acts, 2);
  assert.strictEqual(g.st.bActs, 2);
  assert.strictEqual(g.st.score - before, A.lock * 2, 'the second lock pays, no letter');
});

test('CIRCUS: the sixth letter lights the Grand Finale, pays the show and counts it', function () {
  const g = game();
  const A = g.sim.awards;
  setLetters(g, 5);
  g.st.letters[5] = false; g.st.letters[0] = true; g.st.lit = 5;   // five lit, only the S missing
  g.st.letters = [true, true, true, true, true, false];
  const before = g.st.score;
  intoJuggler(g);
  assert.strictEqual(g.st.lit, 6);
  assert.ok(g.st.letters.every(Boolean));
  assert.strictEqual(g.st.shows, 1);
  assert.strictEqual(g.st.wizLit, true);
  assert.strictEqual(evs(g, 'wizardLit').length, 1);
  assert.strictEqual(evs(g, 'letter')[0].x, 6);
  assert.strictEqual(g.st.score - before, A.lock + A.letter * 6 + A.show);
  // the order: letter first, then wizardLit
  const order = g.log.map(function (e) { return e.t; });
  assert.ok(order.indexOf('letter') < order.indexOf('wizardLit'));
});

test('CIRCUS: with the Grand Finale lit (or running) acts count but light no letters', function () {
  const g = game();
  g.st.wizLit = true;
  popAllBalloons(g);
  assert.strictEqual(g.st.lit, 0);
  assert.strictEqual(g.st.acts, 1);
  assert.strictEqual(evs(g, 'letter').length, 0);
  const g2 = game();
  g2.st.wiz = { t: 30, jack: 0 };
  popAllBalloons(g2);
  assert.strictEqual(g2.st.lit, 0);
  assert.strictEqual(g2.st.acts, 1);
});

test('CIRCUS: the cannon act needs the flaming Hoop; a plain Hoop lights nothing', function () {
  const g = game();
  g.st.flame = 1;
  setPrize(g, 0, 'saver');            // a prize that lights no letter
  shoot(g, 0);
  assert.ok(seen(g, 'hoop'));
  assert.ok(!seen(g, 'flaming'));
  assert.strictEqual(evs(g, 'hoopPrize')[0].v, 'saver');
  assert.strictEqual(g.st.lit, 0);
  assert.strictEqual(g.st.acts, 0);
  assert.ok(!seen(g, 'letter'));
  const g2 = game();
  g2.st.flame = 1;
  shoot(g2, 1);
  assert.ok(seen(g2, 'flaming'));
  assert.strictEqual(g2.st.letters[0], true);
});

test('CIRCUS: the trapeze act needs a Catch: one ramp alone lights nothing', function () {
  const g = game();
  doRamp(g);
  assert.strictEqual(g.st.lit, 0);
  assert.ok(!seen(g, 'letter'));
  assert.strictEqual(g.st.acts, 0);
  doRamp(g);
  assert.strictEqual(g.st.letters[3], true);
  assert.strictEqual(g.st.acts, 1);
});

test('CIRCUS: a second ramp after trapDef.t seconds is not a Catch', function () {
  const g = game();
  doRamp(g);
  idle(g, g.sim.trapDef.t + 0.5);
  doRamp(g);
  assert.ok(!seen(g, 'catch'));
  assert.strictEqual(g.st.lit, 0);
  assert.strictEqual(g.st.chain, 1, 'the late ramp starts a new chain');
  assert.strictEqual(g.st.catches, 0);
});

test('CIRCUS: a second ramp within trapDef.t seconds is a Catch', function () {
  const g = game();
  doRamp(g);
  const t1 = evs(g, 'trapeze')[0].c;
  doRamp(g);
  const t2 = evs(g, 'trapeze')[1].c;
  assert.ok(t2 - t1 < g.sim.trapDef.t, 'the two rides were ' + (t2 - t1) + ' s apart');
  assert.strictEqual(evs(g, 'catch').length, 1);
  assert.strictEqual(g.st.catches, 1);
});

/* ---------- Grand Finale ---------- */

test('Grand Finale: a Cannon capture while lit starts it', function () {
  const g = game();
  g.st.wizLit = true;
  setLetters(g, 6);
  const from = intoCannon(g);
  assert.ok(seen(g, 'wizardStart', from));
  assert.strictEqual(evs(g, 'wizardStart').length, 1);
  assert.ok(g.st.wiz, 'st.wiz is set');
  assert.ok(g.st.wiz.t > g.sim.wizDef.t - 0.5 && g.st.wiz.t <= g.sim.wizDef.t);
  assert.strictEqual(g.st.wiz.jack, 0);
  assert.strictEqual(g.st.wizLit, false);
  assert.strictEqual(g.st.lit, 0, 'the letters go out');
  assert.deepStrictEqual(plain(g.st.letters), [false, false, false, false, false, false]);
  assert.strictEqual(g.st.mb, true);
  assert.strictEqual(g.st.queue + g.sim.balls.length, 3, 'two more balls, one in the Cannon');
  assert.ok(g.st.save >= g.sim.wizDef.save - 0.5, 'ball saver ' + g.st.save);
  run(g, 0.05);
  assert.strictEqual(g.st.mode, 'wizard');
  assert.strictEqual(g.sim.st.wiz !== null, true);
  const before = g.st.score;
  g.sim.pts(100);
  assert.strictEqual(g.st.score - before, 300, 'all scores x3');
  assert.ok(run(g, 6, function () { return g.st.queue === 0; }), 'the queued balls arrive');
  assert.strictEqual(g.sim.balls.length, 3);
});

test('Grand Finale: not lit, not started', function () {
  const g = game();
  intoCannon(g);
  assert.ok(!seen(g, 'wizardStart'));
  assert.strictEqual(g.st.wiz, null);
  assert.strictEqual(g.st.mb, false);
  assert.ok(seen(g, 'loaded'), 'the ball is loaded anyway');
});

test('Grand Finale: not started during a multiball', function () {
  const g = game();
  g.st.wizLit = true;
  multiball(g);
  intoCannon(g);
  assert.ok(!seen(g, 'wizardStart'));
  assert.strictEqual(g.st.wiz, null);
  assert.strictEqual(g.st.wizLit, true, 'still lit for later');
});

test('Grand Finale: only a Cannon capture starts it, not the Juggler', function () {
  const g = game();
  g.st.wizLit = true;
  intoJuggler(g);
  assert.ok(!seen(g, 'wizardStart'));
  assert.strictEqual(g.st.wiz, null);
  assert.strictEqual(g.st.wizLit, true);
});

test('Grand Finale: a Hoop pays a super jackpot and counts it, and gives no prize', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.wiz = { t: 40, jack: 0 };
  g.st.flame = 1;
  const before = g.st.score;
  shoot(g, 0);
  assert.strictEqual(evs(g, 'superJackpot').length, 1);
  assert.strictEqual(evs(g, 'superJackpot')[0].v, 1);
  assert.ok(!seen(g, 'jackpot'), 'a super jackpot, not a plain one');
  assert.strictEqual(g.st.wiz.jack, 1);
  assert.strictEqual(g.st.score - before, 3 * (A.superJackpot + A.hoop));
  assert.strictEqual(g.st.jackpots, 1);
  assert.ok(!seen(g, 'hoopPrize'), 'no Hoop prize in the Grand Finale');
  assert.strictEqual(g.st.hoopPrizes, 0);
});

test('Grand Finale: a second Hoop is the second super jackpot', function () {
  const g = game();
  g.st.wiz = { t: 40, jack: 4 };
  g.st.flame = 1;
  shoot(g, 2);
  assert.strictEqual(g.st.wiz.jack, 5);
  assert.strictEqual(evs(g, 'superJackpot')[0].v, 5);
});

test('Grand Finale: a ramp pays a jackpot (x3)', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.wiz = { t: 40, jack: 0 };
  multiball(g);
  const before = g.st.score;
  doRamp(g);
  assert.strictEqual(evs(g, 'jackpot').length, 1);
  assert.strictEqual(g.st.score - before, 3 * (A.ramp + A.jackpot));
});

// The header says every ramp is a jackpot in the Grand Finale. The code only pays it while st.mb is set, and the
// engine clears st.mb as soon as one ball is left, which can happen long before the 40 seconds are up.
test('Grand Finale: a ramp is still a jackpot after the multiball is down to one ball', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.wiz = { t: 30, jack: 0 };
  g.st.mb = false;
  const before = g.st.score;
  doRamp(g);
  assert.strictEqual(evs(g, 'jackpot').length, 1, 'a jackpot for the ramp');
  assert.strictEqual(g.st.score - before, 3 * (A.ramp + A.jackpot));
});

test('Grand Finale: ends after wizDef.t seconds of live play with wizardEnd n', function () {
  const g = game();
  g.st.wiz = { t: g.sim.wizDef.t, jack: 2 };
  g.st.wizards = 0;
  quiet(ball0(g));
  assert.ok(!idle(g, g.sim.wizDef.t - 1, function () { return seen(g, 'wizardEnd'); }), 'ended early');
  assert.ok(g.st.wiz);
  assert.ok(idle(g, 2, function () { return seen(g, 'wizardEnd'); }), 'never ended');
  const e = evs(g, 'wizardEnd');
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].v, 2, 'wizardEnd n = super jackpots');
  assert.strictEqual(g.st.wiz, null);
  assert.strictEqual(g.st.wizards, 1);
  assert.ok(Math.abs(e[0].c - g.sim.wizDef.t) < 0.1, 'ended at ' + e[0].c);
});

test('Grand Finale: the clock only runs while a ball is in play (not with the ball in the shooter lane)', function () {
  const g = game();
  g.st.wiz = { t: 10, jack: 0 };
  run(g, 3);
  assert.strictEqual(g.st.wiz.t, 10);
  g.st.spot = 5;
  run(g, 2);
  assert.strictEqual(g.st.spot, 5);
});

test('Grand Finale: ends at game over', function () {
  const g = game();
  g.st.ball = 3;
  g.st.wiz = { t: 30, jack: 3 };
  lose(g);
  assert.ok(g.st.over);
  assert.strictEqual(g.st.wiz, null);
  assert.strictEqual(g.st.wizards, 1);
  const e = evs(g, 'wizardEnd');
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].v, 3);
});

test('Grand Finale: it still ends with the clock when the multiball is down to its last ball', function () {
  const g = game();
  g.st.wiz = { t: 5, jack: 0 };
  multiball(g);
  quiet(ball0(g));
  assert.ok(idle(g, 6, function () { return seen(g, 'wizardEnd'); }));
  assert.strictEqual(g.st.wizards, 1);
});

/* ---------- Trapeze ---------- */

test('Trapeze: a ball up the mouth rides, emits ramp 0 and trapeze 1 and pays AW.ramp', function () {
  const g = game();
  const A = g.sim.awards;
  const b = ball0(g);
  put(b, 134, 345, 0, -700);
  assert.ok(run(g, 1, function () { return seen(g, 'trapeze'); }), 'no ride');
  assert.ok(b.rp === 0 && b.h > 0, 'the ball is on the ramp, high');
  assert.strictEqual(evs(g, 'ramp')[0].v, 0);
  assert.strictEqual(evs(g, 'trapeze')[0].v, 1);
  assert.strictEqual(g.st.ramps, 1);
  assert.strictEqual(g.st.score, A.ramp);
  assert.strictEqual(g.st.chain, 1);
  // 'ramp' comes before 'trapeze', at the same spot
  const names = g.log.map(function (e) { return e.t; });
  assert.ok(names.indexOf('ramp') < names.indexOf('trapeze'));
});

test('Trapeze: a ball that is too slow does not enter', function () {
  const g = game();
  put(ball0(g), 134, 345, 0, -150);
  run(g, 0.3);
  assert.ok(!seen(g, 'ramp'));
  assert.ok(!seen(g, 'trapeze'));
});

test('Trapeze: the second ramp in a row is a Catch that pays AW.catch x (chain - 1)', function () {
  const g = game();
  const A = g.sim.awards;
  doRamp(g);
  const before = g.st.score;
  doRamp(g);
  assert.strictEqual(g.st.chain, 2);
  const c = evs(g, 'catch');
  assert.strictEqual(c.length, 1);
  assert.strictEqual(c[0].v, 2, 'catch n = chain');
  assert.strictEqual(g.st.catches, 1);
  assert.strictEqual(g.st.ramps, 2);
  // ramp, catch for the chain so far (1), and the letter for the act
  assert.strictEqual(g.st.score - before, A.ramp + A.catch * 1 + A.letter * 1);
});

test('Trapeze: the third ramp in a row (a Triple) starts Spotlight and resets the chain', function () {
  const g = game();
  const A = g.sim.awards;
  doRamp(g);
  doRamp(g);
  assert.strictEqual(g.st.spot, 0);
  const before = g.st.score;
  doRamp(g);
  assert.strictEqual(evs(g, 'catch').length, 2);
  assert.strictEqual(evs(g, 'catch')[1].v, 3);
  assert.strictEqual(g.st.catches, 2);
  assert.strictEqual(g.st.chain, 0, 'the chain ends');
  assert.strictEqual(evs(g, 'spotStart').length, 1);
  assert.ok(g.st.spot > 0 && g.st.spot <= g.sim.spotDef.t, 'spot ' + g.st.spot);
  assert.strictEqual(g.st.spots, 1);
  // the third ramp pays: ramp + catch x 2; the Triple then runs under Spotlight only for what comes after the crest
  assert.strictEqual(g.st.score - before, A.ramp + A.catch * 2);
  // the fourth ramp starts a fresh chain, not a Catch
  const catches = evs(g, 'catch').length;
  doRamp(g);
  assert.strictEqual(evs(g, 'catch').length, catches);
  assert.strictEqual(g.st.chain, 1);
});

test('Trapeze: the ramp exit puts the ball at the left inlane, heading down', function () {
  const g = game();
  const b = ball0(g);
  put(b, 134, 345, 0, -700);
  assert.ok(run(g, 1, function () { return seen(g, 'trapeze'); }));
  assert.ok(run(g, 5, function () { return b.rp < 0; }), 'the ride ended');
  assert.ok(Math.abs(b.x - 48) < 6, 'x ' + b.x);
  assert.ok(Math.abs(b.y - 512) < 12, 'y ' + b.y);
  assert.ok(b.vy > 100, 'heading down: ' + b.vy);
  assert.strictEqual(b.h, 0);
});

test('Trapeze: a ramp during a multiball also pays a jackpot', function () {
  const g = game();
  const A = g.sim.awards;
  multiball(g);
  doRamp(g);
  assert.strictEqual(evs(g, 'jackpot').length, 1);
  assert.strictEqual(g.st.score, 2 * (A.ramp + A.jackpot));
  assert.strictEqual(g.st.jackpots, 1);
});

test('Trapeze: no jackpot for a ramp outside a multiball', function () {
  const g = game();
  doRamp(g);
  assert.ok(!seen(g, 'jackpot'));
  assert.strictEqual(g.st.jackpots, 0);
});

/* ---------- Spotlight ---------- */

test('Spotlight: all scores x2 for spotDef.t seconds, spotStart and spotEnd once each', function () {
  const g = game();
  const d = g.sim.spotDef.t;
  assert.strictEqual(d, 20);
  doRamp(g); doRamp(g); doRamp(g);
  quiet(ball0(g));
  assert.ok(g.st.spot > 0);
  const before = g.st.score;
  g.sim.pts(100);
  assert.strictEqual(g.st.score - before, 200);
  const started = evs(g, 'spotStart')[0].c;
  assert.ok(idle(g, d + 1, function () { return seen(g, 'spotEnd'); }), 'spotEnd never came');
  const ended = evs(g, 'spotEnd')[0].c;
  assert.ok(Math.abs(ended - started - d) < 3, 'lasted about ' + (ended - started) + ' s');
  assert.strictEqual(g.st.spot, 0);
  assert.strictEqual(evs(g, 'spotStart').length, 1);
  assert.strictEqual(evs(g, 'spotEnd').length, 1);
  const b2 = g.st.score;
  g.sim.pts(100);
  assert.strictEqual(g.st.score - b2, 100, 'x1 again');
});

test('Spotlight: starting it again while it runs adds no second spotStart', function () {
  const g = game();
  forcePrize(g, 'spotlight');
  ringUpState(g);
  beatRing(g);
  assert.strictEqual(evs(g, 'spotStart').length, 1);
  assert.strictEqual(g.st.spots, 1);
  idle(g, 5);
  g.st.spot = 6;
  ringUpState(g);
  forcePrize(g, 'spotlight');
  beatRing(g);
  assert.strictEqual(evs(g, 'spotStart').length, 1);
  assert.strictEqual(g.st.spots, 1);
  assert.ok(g.st.spot >= g.sim.spotDef.t - 0.5, 'topped back up to ' + g.st.spot);
});

test('Spotlight: it ends when the ball ends', function () {
  const g = game();
  g.st.spot = 12;
  lose(g);
  assert.ok(seen(g, 'drain'));
  assert.strictEqual(g.st.spot, 0);
});

test('Spotlight: cut short by the ball ending, the table is told with spotEnd', function () {
  const g = game();
  forcePrize(g, 'spotlight');
  ringUpState(g);
  beatRing(g);
  assert.strictEqual(evs(g, 'spotStart').length, 1);
  lose(g);
  assert.strictEqual(g.st.spot, 0);
  assert.strictEqual(evs(g, 'spotEnd').length, 1, 'one spotEnd for the one spotStart');
});

/* ---------- multipliers ---------- */

test('Multipliers: scoreX = st.mult x (3 in the Grand Finale, else 2 in a multiball or in Spotlight, else 1)', function () {
  function pays(setup) {
    const g = game();
    setup(g);
    const before = g.st.score;
    g.sim.pts(100);
    return g.st.score - before;
  }
  assert.strictEqual(pays(function () {}), 100);
  assert.strictEqual(pays(function (g) { g.st.mb = true; }), 200);
  assert.strictEqual(pays(function (g) { g.st.spot = 5; }), 200);
  assert.strictEqual(pays(function (g) { g.st.wiz = { t: 9, jack: 0 }; }), 300);
  assert.strictEqual(pays(function (g) { g.st.mult = 3; }), 300);
  assert.strictEqual(pays(function (g) { g.st.mult = 3; g.st.mb = true; }), 600);
  assert.strictEqual(pays(function (g) { g.st.mult = 3; g.st.spot = 5; }), 600);
  assert.strictEqual(pays(function (g) { g.st.mult = 5; g.st.wiz = { t: 9, jack: 0 }; }), 1500);
});

test('Multipliers: a multiball with Spotlight running does not stack (st.mult x 2)', function () {
  const g = game();
  g.st.mult = 2;
  g.st.mb = true;
  g.st.spot = 10;
  const before = g.st.score;
  g.sim.pts(100);
  assert.strictEqual(g.st.score - before, 400);
});

test('Multipliers: the Grand Finale with a multiball and Spotlight is st.mult x 3, not more', function () {
  const g = game();
  g.st.mult = 2;
  g.st.mb = true;
  g.st.spot = 10;
  g.st.wiz = { t: 30, jack: 0 };
  const before = g.st.score;
  g.sim.pts(100);
  assert.strictEqual(g.st.score - before, 600);
});

test('Multipliers: real awards follow the multiplier (a bumper hit in a multiball pays x2)', function () {
  const g = game();
  const A = g.sim.awards;
  multiball(g);
  const c = g.sim.bumpers[0];
  put(ball0(g), c.x, c.y + c.r + 9.5, 0, -300);
  assert.ok(run(g, 0.2, function () { return seen(g, 'bumper'); }));
  assert.strictEqual(g.st.score, 2 * A.bumper);
});

test('Multipliers: st.mult goes back to 1 on the next ball', function () {
  const g = game();
  g.st.mult = 4;
  lose(g);
  assert.ok(seen(g, 'drain'));
  assert.strictEqual(g.st.mult, 1);
  assert.strictEqual(g.st.ball, 2);
});

/* ---------- Cannon ---------- */

test('Cannon: a ball that drops in is loaded: hole, loaded, st.cannon {t, aim, pos}', function () {
  const g = game();
  const from = intoCannon(g);
  assert.ok(seen(g, 'hole', from));
  const l = evs(g, 'loaded');
  assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].v, 0);
  assert.strictEqual(Math.round(l[0].x), g.sim.cannon.x);
  assert.ok(g.st.cannon);
  assert.deepStrictEqual(Object.keys(g.st.cannon).sort(), ['aim', 'pos', 't']);
  assert.strictEqual(g.st.cannon.aim, 0);
  assert.strictEqual(ball0(g).hole, g.sim.cannon);
  assert.ok(ball0(g).hold > g.sim.cannonDef.aim, 'held past the auto-fire time');
});

test('Cannon: the mouth carries a ball going up into the hole', function () {
  const g = game();
  put(ball0(g), 287, 372, 0, -600);
  assert.ok(run(g, 1, function () { return seen(g, 'loaded'); }), 'not loaded');
  assert.strictEqual(evs(g, 'ramp')[0].v, 2);
  assert.ok(!seen(g, 'trapeze'), 'a mouth ride is not a Trapeze ride');
  assert.strictEqual(g.st.ramps, 0);
});

test('Cannon: any ball going up through the mouth is carried into the hole (sweep of positions, speeds and angles)', function () {
  const bad = [];
  for (let x = 266; x <= 310; x += 8) {
    [-300, -600, -1000, -1700].forEach(function (vy) {
      [-150, 0, 150].forEach(function (vx) {
        const g = game();
        put(ball0(g), x, 354, vx, vy);
        if (!run(g, 1.5, function () { return seen(g, 'loaded'); })) bad.push(x + '/' + vy + '/' + vx);
      });
    });
  }
  assert.deepStrictEqual(bad, [], 'not carried (x/vy/vx)');
});

test('Cannon: a ball falling down through the mouth is not carried', function () {
  const g = game();
  put(ball0(g), 287, 340, 0, 300);
  run(g, 0.1);
  assert.ok(!seen(g, 'ramp'));
});

test('Cannon: the sweep visits hoops 0, 1, 2, 1, 0', function () {
  const g = game();
  intoCannon(g);
  const seq = [];
  run(g, 2.4, function () {
    if (!g.st.cannon) return true;
    const a = g.st.cannon.aim;
    if (seq.length === 0 || seq[seq.length - 1] !== a) seq.push(a);
    return seq.length >= 6;
  });
  assert.deepStrictEqual(seq.slice(0, 5), [0, 1, 2, 1, 0]);
  assert.ok(g.st.cannon.pos >= 0 && g.st.cannon.pos <= 2);
});

test('Cannon: the barrel position is fractional and moves at cannonDef.sweep seconds a hoop', function () {
  const g = game();
  intoCannon(g);
  run(g, g.sim.cannonDef.sweep);
  assert.ok(Math.abs(g.st.cannon.pos - 1) < 0.05, 'pos ' + g.st.cannon.pos + ' after one sweep step');
  run(g, g.sim.cannonDef.sweep / 2);
  assert.ok(Math.abs(g.st.cannon.pos - 1.5) < 0.05);
  assert.ok(g.st.cannon.t > 0);
});

test('Cannon: a new flipper press fires at the aimed hoop (every hoop, either button)', function () {
  AIM.forEach(function (k) {
    [0, 1].forEach(function (key) {
      const g = game();
      g.st.flame = 1;
      intoCannon(g);
      fireAt(g, k, key);
      const f = evs(g, 'fire');
      assert.strictEqual(f.length, 1, 'hoop ' + k + ' button ' + key);
      assert.strictEqual(f[0].v, k);
      assert.strictEqual(g.st.cannon, null);
      assert.strictEqual(ball0(g).hole, null);
    });
  });
});

test('Cannon: a press in the first 0.12 s does not fire, and a held button is not a new press', function () {
  const g = game();
  intoCannon(g);
  g.sim.setFlipper(0, true);
  run(g, 0.05);
  assert.strictEqual(g.st.cannon.t < 0.12, true);
  assert.ok(!seen(g, 'fire'), 'too early');
  // still held: no new press, so nothing happens however long it stays down
  run(g, 0.5);
  assert.ok(!seen(g, 'fire'));
  // let go and press again
  g.sim.setFlipper(0, false);
  run(g, 0.02);
  g.sim.setFlipper(0, true);
  frame(g);
  assert.strictEqual(evs(g, 'fire').length, 1);
});

test('Cannon: a button already down when the ball is loaded does not fire it', function () {
  const g = game();
  g.sim.setFlipper(1, true);
  intoCannon(g);
  run(g, 1);
  assert.ok(!seen(g, 'fire'));
  assert.ok(g.st.cannon);
});

test('Cannon: with no press it fires by itself after cannonDef.aim seconds', function () {
  const g = game();
  intoCannon(g);
  const t0 = evs(g, 'loaded')[0].c;
  let last = null;
  assert.ok(run(g, 3.5, function () { if (g.st.cannon) last = g.st.cannon.aim; return seen(g, 'fire'); }), 'it never fired');
  const f = evs(g, 'fire')[0];
  assert.ok(Math.abs(f.c - t0 - g.sim.cannonDef.aim) < 0.05, 'fired after ' + (f.c - t0));
  assert.strictEqual(f.v, last, 'at the hoop the barrel was over');
  assert.strictEqual(g.st.cannon, null);
});

test('Cannon: the fired ball flies (b.fly, high), is carried to the aimed Hoop and drops into the top lane under it', function () {
  AIM.forEach(function (k) {
    const g = game();
    g.st.flame = (k + 1) % 3;       // never the flaming one: plain hoop
    intoCannon(g);
    fireAt(g, k);
    const b = ball0(g);
    assert.ok(b.fly, 'b.fly is set');
    assert.strictEqual(b.fly.i, k);
    run(g, 0.3);
    assert.ok(b.fly && b.h > 0.2, 'in the air, h ' + b.h);
    assert.ok(b.hold > 0, 'pinned');
    assert.ok(run(g, 1, function () { return seen(g, 'hoop'); }), 'hoop ' + k);
    assert.strictEqual(evs(g, 'hoop')[0].v, k);
    assert.ok(run(g, 1, function () { return seen(g, 'topLane'); }), 'top lane ' + k);
    assert.strictEqual(evs(g, 'topLane')[0].v, k);
    const order = g.log.map(function (e) { return e.t; }).filter(function (t) { return t === 'fire' || t === 'hoop' || t === 'topLane'; });
    assert.deepStrictEqual(order, ['fire', 'hoop', 'topLane'], 'hoop ' + k);
    assert.strictEqual(b.fly, null);
    assert.strictEqual(b.h, 0);
  });
});

test('Cannon: the flight takes cannonDef.flight seconds and ends at the hoop', function () {
  const g = game();
  g.st.flame = 0;
  intoCannon(g);
  fireAt(g, 2);
  const t0 = evs(g, 'fire')[0].c;
  assert.ok(run(g, 1.5, function () { return seen(g, 'hoop'); }));
  const e = evs(g, 'hoop')[0];
  assert.ok(Math.abs(e.c - t0 - g.sim.cannonDef.flight) < 0.05, 'flew ' + (e.c - t0));
  assert.strictEqual(Math.round(e.x), g.sim.hoops[2].x);
  assert.strictEqual(Math.round(e.y), g.sim.hoops[2].y);
});

test('Cannon: a plain Hoop pays AW.hoop, counts and collects its prize; the flaming one pays AW.flaming, lights the cannon letter and gives no prize', function () {
  const A = game().sim.awards;
  const g = game();
  g.st.flame = 1;
  setPrize(g, 0, 'saver');                       // a prize that pays no points
  const from = shoot(g, 0);
  assert.strictEqual(g.st.score, A.hoop);
  assert.strictEqual(g.st.hoops, 1);
  assert.strictEqual(g.st.flames, 0);
  assert.ok(!seen(g, 'flaming', from));
  assert.strictEqual(evs(g, 'hoop')[0].v, 0);
  assert.strictEqual(evs(g, 'hoopPrize').length, 1);
  assert.strictEqual(g.st.hoopPrizes, 1);
  const g2 = game();
  g2.st.flame = 1;
  const prizes = plain(g2.st.hoopPrize);
  shoot(g2, 1);
  assert.strictEqual(g2.st.score, A.flaming + A.letter, 'flaming pays, plus the cannon act letter');
  assert.strictEqual(g2.st.hoops, 1);
  assert.strictEqual(g2.st.flames, 1);
  assert.strictEqual(evs(g2, 'flaming')[0].v, 1);
  assert.ok(!seen(g2, 'hoop'), "'hoop' does not fire with 'flaming'");
  assert.ok(!seen(g2, 'hoopPrize'), 'the flaming Hoop gives no prize');
  assert.strictEqual(g2.st.hoopPrizes, 0);
  assert.deepStrictEqual(plain(g2.st.hoopPrize), prizes, 'no prize was taken or changed');
});

test('Cannon: after a flaming hit the fire moves to a different Hoop', function () {
  [0, 0.99].forEach(function (u) {
    AIM.forEach(function (f) {
      const g = game();
      g.st.flame = f;
      fixRandom(g, u);
      shoot(g, f);
      assert.ok(seen(g, 'flaming'), 'flame ' + f);
      assert.notStrictEqual(g.st.flame, f, 'the fire moved off hoop ' + f + ' (random ' + u + ')');
      assert.ok(g.st.flame >= 0 && g.st.flame <= 2);
    });
  });
});

test('Cannon: a plain hit leaves the fire where it is', function () {
  const g = game();
  g.st.flame = 2;
  shoot(g, 0);
  assert.strictEqual(g.st.flame, 2);
});

test('Cannon: regression: after a shot the clock returns to 0 and the hole takes a new ball', function () {
  const g = game();
  g.st.flame = 2;
  shoot(g, 0);
  assert.ok(run(g, 1, function () { return g.sim.cannon.t === 0; }), 'cannon.t is stuck at ' + g.sim.cannon.t);
  g.st.cannon = null;
  intoCannon(g);
  assert.strictEqual(evs(g, 'loaded').length, 2, 'loaded a second time');
  assert.ok(g.st.cannon);
  fireAt(g, 1);
  assert.ok(run(g, 1.5, function () { return evs(g, 'hoop').length >= 2; }), 'second shot landed');
});

test('Cannon: right after a shot the hole is shut for a moment, then opens', function () {
  const g = game();
  g.st.flame = 2;
  intoCannon(g);
  fireAt(g, 0);
  assert.ok(g.sim.cannon.t > 0, 'shut for ' + g.sim.cannon.t);
  assert.ok(g.sim.cannon.t <= 0.41);
  run(g, 0.5);
  assert.strictEqual(g.sim.cannon.t, 0);
});

test('Cannon: a flying ball is never captured by a hole and never lost', function () {
  const g = game();
  g.st.flame = 2;
  // fire from the Juggler's hole, so the flight starts right on top of a hole
  const b = ball0(g);
  quiet(b);
  put(b, g.sim.juggler.x, g.sim.juggler.y, 0, 0);
  b.hold = 9;
  b.fly = { t: 0, i: 2, x0: b.x, y0: b.y };
  const from = g.log.length;
  let n = 0, maxY = 0, minY = 999;
  while (b.fly && n++ < 400) {
    frame(g);
    maxY = Math.max(maxY, b.y); minY = Math.min(minY, b.y);
    assert.ok(g.sim.balls.indexOf(b) >= 0, 'the ball is still in play');
  }
  assert.ok(!seen(g, 'hole', from), 'captured mid-flight');
  assert.ok(!seen(g, 'drain', from));
  assert.ok(minY > -60 && maxY < 400);
  assert.ok(seen(g, 'hoop', from) || seen(g, 'flaming', from));
});

test('Cannon: the real shot goes through the air without a capture and the ball is not lost', function () {
  const g = game();
  g.st.flame = 0;
  intoCannon(g);
  const from = g.log.length;
  fireAt(g, 2);
  const b = ball0(g);
  let n = 0;
  while (b.fly && n++ < 300) {
    frame(g);
    assert.ok(b.x >= 0 && b.x <= 400 && b.y > -60 && b.y < 720, 'in bounds');
  }
  assert.ok(!seen(g, 'hole', from));
  assert.ok(!seen(g, 'kickout', from));
  assert.strictEqual(g.sim.balls.length, 1);
});

test('Cannon: a ball that leaves the Cannon some other way (lost, say) just clears the barrel', function () {
  const g = game();
  intoCannon(g);
  lose(g);
  assert.strictEqual(g.st.cannon, null, 'barrel cleared');
});

test('Cannon: in a multiball a Hoop pays a jackpot too (and the flaming one both)', function () {
  const g = game();
  const A = g.sim.awards;
  multiball(g);
  g.st.flame = 2;
  setPrize(g, 0, 'saver');
  shoot(g, 0);
  assert.strictEqual(evs(g, 'jackpot').length, 1);
  assert.strictEqual(g.st.score, 2 * (A.jackpot + A.hoop), 'jackpot and plain Hoop, both x2');
  const g2 = game();
  multiball(g2);
  g2.st.flame = 2;
  shoot(g2, 2);
  assert.strictEqual(evs(g2, 'jackpot').length, 1);
  assert.ok(seen(g2, 'flaming') && !seen(g2, 'hoop'));
  assert.strictEqual(g2.st.score, 2 * (A.jackpot + A.flaming + A.letter), 'jackpot, flaming Hoop and the cannon letter, all x2');
});

/* ---------- Balloons and Ringmaster ---------- */

test('Balloons: a hit pops the balloon (it goes off) and pays AW.balloon', function () {
  const g = game();
  const A = g.sim.awards;
  hitBalloon(g, 1);
  assert.strictEqual(g.sim.balloons[1].off, true);
  assert.strictEqual(g.st.balloons[1], true);
  assert.strictEqual(g.st.score, A.balloon);
  const e = evs(g, 'balloon');
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].v, 1);
  assert.strictEqual(g.sim.balloons[0].off, false);
  assert.strictEqual(g.sim.balloons[2].off, false);
});

test('Balloons: a popped balloon is gone: a ball passes where it was', function () {
  const g = game();
  hitBalloon(g, 1);
  const c = g.sim.balloons[1];
  const n = evs(g, 'balloon').length;
  put(ball0(g), c.x, c.y + c.r + 9.5, 0, -300);
  run(g, 0.1);
  assert.strictEqual(evs(g, 'balloon').length, n);
});

test('Balloons: the third one brings the Ringmaster up', function () {
  const g = game();
  const A = g.sim.awards;
  hitBalloon(g, 0);
  hitBalloon(g, 2);
  assert.strictEqual(g.st.ringUp, false);
  assert.strictEqual(g.sim.ring.off, true);
  assert.ok(!seen(g, 'ringUp'));
  hitBalloon(g, 1);
  assert.strictEqual(g.st.ringUp, true);
  assert.strictEqual(g.sim.ring.off, false);
  assert.strictEqual(evs(g, 'ringUp').length, 1);
  assert.strictEqual(g.st.ringHits, 0);
  assert.strictEqual(g.st.letters[4], true, 'the balloons act');
  assert.strictEqual(g.st.score, 3 * A.balloon + A.letter);
});

test('Ringmaster: while he is down a ball goes through him', function () {
  const g = game();
  assert.strictEqual(g.sim.ring.off, true);
  assert.strictEqual(hitRing(g, 300), 0);
  assert.strictEqual(g.st.score, 0);
});

test('Ringmaster: while he is up each hit pays AW.ring and counts down', function () {
  const g = game();
  const A = g.sim.awards;
  ringUpState(g);
  assert.strictEqual(hitRing(g, 300), 1);
  assert.strictEqual(g.st.ringHits, 1);
  assert.strictEqual(g.st.score, A.ring);
  assert.strictEqual(evs(g, 'ringHit')[0].v, g.sim.ringDef.need - 1, 'n = hits still needed');
  assert.strictEqual(hitRing(g, 300), 1);
  assert.strictEqual(g.st.ringHits, 2);
  assert.strictEqual(evs(g, 'ringHit')[1].v, g.sim.ringDef.need - 2);
  assert.strictEqual(g.st.score, 2 * A.ring);
  assert.strictEqual(g.st.ringUp, true);
});

test('Ringmaster: a hit slower than 90 does not count', function () {
  const g = game();
  ringUpState(g);
  put(ball0(g), g.sim.ring.x, g.sim.ring.y + g.sim.ring.r + 9.5, 0, -60);
  run(g, 0.1);
  assert.ok(!seen(g, 'ringHit'));
  assert.strictEqual(g.st.ringHits, 0);
  assert.strictEqual(g.st.score, 0);
  // just over the limit counts
  hitRing(g, 160);
  assert.strictEqual(g.st.ringHits, 1);
});

test('Ringmaster: ringDef.need hits beat him: beaten, Prize Wheel, he goes down, the Balloons come back', function () {
  const g = game();
  const A = g.sim.awards;
  assert.strictEqual(g.sim.ringDef.need, 3);
  ringUpState(g);
  forcePrize(g, 'saver');
  const before = g.st.score;
  beatRing(g);
  assert.strictEqual(evs(g, 'ringHit').length, 3);
  assert.strictEqual(evs(g, 'ringHit')[2].v, 0, 'n = 0 on the beating hit');
  assert.strictEqual(evs(g, 'ringBeaten').length, 1);
  assert.strictEqual(evs(g, 'ringBeaten')[0].v, 1);
  assert.strictEqual(evs(g, 'ringDown').length, 1);
  assert.strictEqual(evs(g, 'prize').length, 1);
  assert.strictEqual(evs(g, 'prize')[0].v, 'saver');
  assert.strictEqual(g.st.beaten, 1);
  assert.strictEqual(g.st.prizes, 1);
  assert.strictEqual(g.st.ringUp, false);
  assert.strictEqual(g.st.ringHits, 0);
  assert.strictEqual(g.sim.ring.off, true);
  assert.strictEqual(g.st.score - before, 3 * A.ring + A.beaten + A.letter);
  assert.strictEqual(g.st.letters[2], true, 'the ringmaster act');
  assert.ok(run(g, 1, function () { return seen(g, 'balloonsBack'); }), 'the Balloons came back');
  assert.strictEqual(evs(g, 'balloonsBack').length, 1);
  assert.ok(g.sim.balloons.every(function (c) { return c.off === false; }));
  assert.deepStrictEqual(plain(g.st.balloons), [false, false, false]);
});

test('Ringmaster: the order of events on the beating hit is ringHit, ringBeaten, ringDown, prize', function () {
  const g = game();
  ringUpState(g);
  forcePrize(g, 'points');
  beatRing(g);
  const order = g.log.map(function (e) { return e.t; }).filter(function (t) { return ['ringHit', 'ringBeaten', 'ringDown', 'prize'].indexOf(t) >= 0; });
  assert.deepStrictEqual(order, ['ringHit', 'ringHit', 'ringHit', 'ringBeaten', 'ringDown', 'prize']);
});

test('Ringmaster: the Balloons wait while a ball is in their way, then come back', function () {
  const g = game();
  ringUpState(g);
  forcePrize(g, 'saver');
  const hold = addBallAt(g, 200, 320);
  const keepHold = function () { put(hold, 200, 320, 0, 0); };
  hitRing(g, 300); hitRing(g, 300);
  hitRing(g, 300);
  assert.ok(seen(g, 'ringDown'));
  for (let i = 0; i < 60; i++) { keepHold(); frame(g); }
  assert.ok(!seen(g, 'balloonsBack'), 'a ball is in the way');
  assert.ok(g.sim.balloons.every(function (c) { return c.off; }));
  // the ball leaves
  put(hold, 200, 430, 0, 0);
  quiet(ball0(g));
  assert.ok(run(g, 0.2, function () { return seen(g, 'balloonsBack'); }), 'back once the way is clear');
  assert.ok(g.sim.balloons.every(function (c) { return c.off === false; }));
});

test('Ringmaster: after the Balloons come back they can be popped again and bring him up again', function () {
  const g = game();
  ringUpState(g);
  forcePrize(g, 'saver');
  beatRing(g);
  run(g, 1, function () { return seen(g, 'balloonsBack'); });
  quiet(ball0(g));
  popAllBalloons(g);
  assert.strictEqual(evs(g, 'ringUp').length, 1);
  assert.strictEqual(g.st.ringUp, true);
  assert.strictEqual(g.sim.ring.off, false);
  beatRing(g);
  assert.strictEqual(g.st.beaten, 2);
  assert.strictEqual(evs(g, 'ringBeaten')[1].v, 2);
});

/* ---------- Prize Wheel ---------- */

function prizeGame(kind, setup) {
  const g = game();
  if (setup) setup(g);
  ringUpState(g);
  forcePrize(g, kind);
  const before = g.st.score;
  beatRing(g);
  g.before = before;
  return g;
}

test('Prize Wheel: points pays AW.prizePoints', function () {
  const g = prizeGame('points');
  const A = g.sim.awards;
  assert.strictEqual(evs(g, 'prize')[0].v, 'points');
  assert.strictEqual(g.st.score - g.before, 3 * A.ring + A.beaten + A.letter + A.prizePoints);
});

test('Prize Wheel: saver gives a 12 s ball saver', function () {
  const g = prizeGame('saver');
  assert.strictEqual(evs(g, 'prize')[0].v, 'saver');
  assert.ok(g.st.save >= 11.5 && g.st.save <= 12.01, 'save ' + g.st.save);
  assert.strictEqual(g.st.saveUsed, false);
});

test('Prize Wheel: saver does not shorten a longer saver', function () {
  const g = prizeGame('saver', function (g) { g.st.save = 15; });
  assert.ok(g.st.save > 14, 'save ' + g.st.save);
});

test('Prize Wheel: spotlight starts Spotlight', function () {
  const g = prizeGame('spotlight');
  assert.strictEqual(evs(g, 'prize')[0].v, 'spotlight');
  assert.ok(g.st.spot > 19);
  assert.strictEqual(evs(g, 'spotStart').length, 1);
});

test('Prize Wheel: lock is a Juggler lock (counts, pays, lights the juggler act)', function () {
  const g = prizeGame('lock');
  const A = g.sim.awards;
  assert.strictEqual(evs(g, 'prize')[0].v, 'lock');
  assert.strictEqual(g.st.locks, 1);
  assert.strictEqual(evs(g, 'lock')[0].v, 1);
  assert.strictEqual(g.st.letters[5], true);
  // three hits, the beating, the ringmaster letter (1 lit), the lock, the juggler letter (2 lit)
  assert.strictEqual(g.st.score - g.before, 3 * A.ring + A.beaten + A.letter * 1 + A.lock * 1 + A.letter * 2);
});

test('Prize Wheel: the third lock from the wheel starts the Juggling Act', function () {
  const g = prizeGame('lock', function (g) { g.st.locks = 2; });
  assert.strictEqual(g.st.locks, 0);
  assert.strictEqual(g.st.juggles, 1);
  assert.ok(seen(g, 'jugglingStart'));
  assert.strictEqual(g.st.mb, true);
});

test('Prize Wheel: net relights the Safety Net', function () {
  const g = prizeGame('net', function (g) { g.st.net = false; });
  assert.strictEqual(evs(g, 'prize')[0].v, 'net');
  assert.strictEqual(g.st.net, true);
  assert.strictEqual(evs(g, 'netLit').length, 1);
});

test('Prize Wheel: extra lights the extra ball', function () {
  const g = prizeGame('extra');
  assert.strictEqual(evs(g, 'prize')[0].v, 'extra');
  assert.strictEqual(g.st.extraLit, true);
  assert.strictEqual(evs(g, 'extraLit').length, 1);
});

// every kind the wheel can give in a state, found by trying a spread of random numbers
function offered(setup) {
  const kinds = {};
  for (let u = 0.01; u < 1; u += 0.05) {
    const g = game();
    ringUpState(g);
    if (setup) setup(g);
    fixRandom(g, u);
    beatRing(g);
    evs(g, 'prize').forEach(function (e) { kinds[e.v] = true; });
  }
  return Object.keys(kinds).sort();
}

test('Prize Wheel: every kind is offered in a plain state, but net is not (the net is lit)', function () {
  assert.deepStrictEqual(offered(), ['extra', 'lock', 'points', 'saver', 'spotlight']);
});

test('Prize Wheel: net is offered only when the net is out', function () {
  const k = offered(function (g) { g.st.net = false; });
  assert.ok(k.indexOf('net') >= 0);
  assert.ok(offered().indexOf('net') < 0);
});

test('Prize Wheel: lock is not offered during a multiball', function () {
  const k = offered(multiball);
  assert.ok(k.indexOf('lock') < 0, 'offered: ' + k);
  assert.ok(k.indexOf('points') >= 0);
});

test('Prize Wheel: extra is offered at most once a game', function () {
  const g = game();
  ringUpState(g);
  forcePrize(g, 'extra');
  beatRing(g);
  assert.strictEqual(evs(g, 'prize')[0].v, 'extra');
  // collect the extra ball, so only the once-a-game limit can keep it away
  g.st.extraLit = false;
  const seenKinds = {};
  for (let u = 0.01; u < 1; u += 0.05) {
    ringUpState(g);
    g.st.net = false;
    fixRandom(g, u);
    const n = evs(g, 'prize').length;
    beatRing(g);
    evs(g, 'prize').slice(n).forEach(function (e) { seenKinds[e.v] = true; });
    g.st.extraLit = false;
    g.sim.balloons.forEach(function (c) { c.off = true; });
  }
  assert.ok(!seenKinds.extra, 'extra offered again');
  assert.ok(seenKinds.points && seenKinds.saver);
});

test('Prize Wheel: extra is not offered while an extra ball is already lit', function () {
  const k = offered(function (g) { g.st.extraLit = true; });
  assert.ok(k.indexOf('extra') < 0);
});

/* ---------- Juggler ---------- */

test('Juggler: the mouth carries a ball going up into the hole (and turns the Turnstile)', function () {
  const g = game();
  put(ball0(g), 50, 385, 0, -600);
  assert.ok(run(g, 1, function () { return seen(g, 'lock'); }), 'no lock');
  assert.strictEqual(evs(g, 'ramp')[0].v, 1);
  assert.ok(seen(g, 'spin') || run(g, 0.5, function () { return seen(g, 'spin'); }), 'the Turnstile spun');
  assert.strictEqual(evs(g, 'spin')[0].v, 'turnstile');
  assert.ok(!seen(g, 'trapeze'));
  quiet(ball0(g));
  const A = g.sim.awards;
  assert.strictEqual(g.st.score, A.lock + A.letter + A.spin * evs(g, 'spin').length, 'each spin pays AW.spin');
});

test('Juggler: any ball going up through the mouth is carried into the hole (sweep of positions, speeds and angles)', function () {
  const bad = [];
  for (let x = 20; x <= 84; x += 8) {
    [-300, -600, -1000, -1700].forEach(function (vy) {
      [-150, 0, 150].forEach(function (vx) {
        const g = game();
        put(ball0(g), x, 374, vx, vy);
        if (!run(g, 1.5, function () { return seen(g, 'lock'); })) bad.push(x + '/' + vy + '/' + vx);
        else assert.strictEqual(evs(g, 'ramp')[0].v, 1);
      });
    });
  }
  assert.deepStrictEqual(bad, [], 'not carried (x/vy/vx)');
});

test('Juggler: a ball falling down through the mouth is not carried', function () {
  const g = game();
  put(ball0(g), 50, 360, 0, 300);
  run(g, 0.1);
  assert.ok(!seen(g, 'ramp'));
});

test('Juggler: a capture locks: lock n, AW.lock x n, then the ball is kicked back out', function () {
  const g = game();
  const A = g.sim.awards;
  const from = intoJuggler(g);
  assert.strictEqual(g.st.locks, 1);
  const l = evs(g, 'lock');
  assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].v, 1);
  assert.strictEqual(g.st.score, A.lock * 1 + A.letter);
  assert.ok(run(g, 2, function () { return seen(g, 'kickout'); }), 'kicked out');
  const k = evs(g, 'kickout')[0];
  assert.strictEqual(k.v, 'juggler');
  assert.ok(Math.abs(k.c - l[0].c - g.sim.juggler.hold) < 0.05, 'held ' + (k.c - l[0].c));
  assert.ok(ball0(g).vy > 100, 'thrown out and down');
  assert.strictEqual(g.st.locks, 1, 'the lock stays a count');
  assert.strictEqual(g.sim.balls.length, 1);
});

test('Juggler: locks pay AW.lock x the lock number', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.locks = 1;
  g.st.lit = 1; g.st.letters[5] = true;     // the letter is already lit, so only the lock pays
  intoJuggler(g);
  assert.strictEqual(g.st.locks, 2);
  assert.strictEqual(g.st.score, A.lock * 2);
});

test('Juggler: the third lock starts the Juggling Act', function () {
  const g = game();
  const A = g.sim.awards;
  assert.strictEqual(g.sim.jugDef.need, 3);
  g.st.locks = 2;
  g.st.letters[5] = true; g.st.lit = 1;
  intoJuggler(g);
  assert.strictEqual(evs(g, 'lock')[0].v, 3);
  assert.strictEqual(evs(g, 'jugglingStart').length, 1);
  assert.strictEqual(g.st.locks, 0, 'locks go back to 0');
  assert.strictEqual(g.st.juggles, 1);
  assert.strictEqual(g.st.mb, true);
  assert.strictEqual(g.st.queue + g.sim.balls.length, 3, 'two more balls');
  assert.ok(g.st.save >= g.sim.jugDef.save - 0.5, 'saver ' + g.st.save);
  run(g, 0.05);
  assert.strictEqual(g.st.mode, 'juggling');
  assert.strictEqual(g.st.wiz, null);
  assert.ok(g.st.score >= A.lock * 3);
  assert.ok(run(g, 6, function () { return g.st.queue === 0; }));
  assert.strictEqual(g.sim.balls.length, 3);
  assert.strictEqual(evs(g, 'launch').length, 2);
});

test('Juggler: in a multiball a capture pays AW.lock and does not lock', function () {
  const g = game();
  const A = g.sim.awards;
  multiball(g);
  g.st.locks = 1;
  intoJuggler(g);
  assert.strictEqual(g.st.locks, 1);
  assert.ok(!seen(g, 'lock'));
  assert.strictEqual(g.st.score, 2 * A.lock, 'AW.lock x2 for the multiball');
  assert.strictEqual(g.st.lit, 0, 'no act');
});

test('Juggler: a ramp and a Hoop pay a jackpot in the Juggling Act', function () {
  const g = game();
  multiball(g);
  g.st.mode = 'juggling';
  doRamp(g);
  assert.strictEqual(evs(g, 'jackpot').length, 1);
  g.st.flame = 2;
  setPrize(g, 0, 'saver');
  shoot(g, 0);
  assert.strictEqual(evs(g, 'jackpot').length, 2);
  assert.strictEqual(g.st.jackpots, 2);
  assert.ok(!seen(g, 'superJackpot'), 'super jackpots are for the Grand Finale only');
});

test('Juggler: a lit extra ball is collected at the Juggler', function () {
  const g = game();
  g.st.extraLit = true;
  intoJuggler(g);
  assert.strictEqual(evs(g, 'extraBall').length, 1);
  assert.strictEqual(g.st.extraLit, false);
  assert.strictEqual(g.st.extra, 1);
  assert.strictEqual(g.st.locks, 1, 'the capture locks as well');
});

test('Juggler: the extra ball is not collected at the Cannon', function () {
  const g = game();
  g.st.extraLit = true;
  intoCannon(g);
  assert.ok(!seen(g, 'extraBall'));
  assert.strictEqual(g.st.extraLit, true);
});

test('Juggler: the collected extra ball plays the same ball number again (shootAgain)', function () {
  const g = game();
  g.st.extraLit = true;
  g.st.ball = 2;
  intoJuggler(g);
  lose(g);
  assert.ok(seen(g, 'drain'));
  assert.strictEqual(evs(g, 'shootAgain').length, 1);
  assert.strictEqual(g.st.ball, 2, 'same ball number');
  assert.strictEqual(g.st.extra, 0);
  // the next drain moves on
  lose(g);
  assert.strictEqual(g.st.ball, 3);
  assert.strictEqual(evs(g, 'shootAgain').length, 1);
});

test('Juggler: an extra ball collected at the third ball keeps the game going', function () {
  const g = game();
  g.st.extraLit = true;
  g.st.ball = 3;
  intoJuggler(g);
  lose(g);
  assert.ok(!g.st.over);
  assert.strictEqual(g.st.ball, 3);
  lose(g);
  assert.ok(g.st.over);
});

/* ---------- BIG ---------- */

test('BIG: each top lane lights its letter and pays AW.topLane', function () {
  const A = game().sim.awards;
  [0, 1, 2].forEach(function (k) {
    const g = game();
    rollTop(g, k);
    const exp = [false, false, false];
    exp[k] = true;
    assert.deepStrictEqual(plain(g.st.big), exp);
    assert.strictEqual(evs(g, 'topLane')[0].v, k);
    assert.strictEqual(evs(g, 'bigLetter')[0].v, k);
    assert.strictEqual(g.st.score, A.topLane);
  });
});

test('BIG: a lit lane pays 50', function () {
  const g = game();
  rollTop(g, 1);
  const before = g.st.score;
  rollTop(g, 1);
  assert.strictEqual(g.st.score - before, 50);
  assert.strictEqual(evs(g, 'bigLetter').length, 1);
  assert.strictEqual(evs(g, 'topLane').length, 2);
  assert.deepStrictEqual(plain(g.st.big), [false, true, false]);
});

test('BIG: a ball going up through a top lane does nothing', function () {
  const g = game();
  put(ball0(g), 200, 112, 0, -100);
  run(g, 0.05);
  assert.ok(!seen(g, 'topLane'));
});

test('BIG: lane change: left press moves the lit letters left, right press moves them right', function () {
  const g = game();
  g.st.big = [true, false, false];
  g.sim.setFlipper(0, true); g.sim.setFlipper(0, false);
  assert.deepStrictEqual(plain(g.st.big), [false, false, true], 'left from 0 wraps to 2');
  g.sim.setFlipper(0, true); g.sim.setFlipper(0, false);
  assert.deepStrictEqual(plain(g.st.big), [false, true, false]);
  g.sim.setFlipper(1, true); g.sim.setFlipper(1, false);
  assert.deepStrictEqual(plain(g.st.big), [false, false, true], 'right moves the other way');
  g.sim.setFlipper(1, true); g.sim.setFlipper(1, false);
  assert.deepStrictEqual(plain(g.st.big), [true, false, false]);
});

test('BIG: lane change rotates two lit letters in opposite directions for the two buttons', function () {
  const g = game();
  g.st.big = [true, true, false];
  g.sim.setFlipper(1, true); g.sim.setFlipper(1, false);
  assert.deepStrictEqual(plain(g.st.big), [false, true, true]);
  g.sim.setFlipper(0, true); g.sim.setFlipper(0, false);
  assert.deepStrictEqual(plain(g.st.big), [true, true, false]);
  g.sim.setFlipper(0, true); g.sim.setFlipper(0, false);
  assert.deepStrictEqual(plain(g.st.big), [true, false, true]);
  g.sim.setFlipper(1, true); g.sim.setFlipper(1, false);
  assert.deepStrictEqual(plain(g.st.big), [true, true, false]);
});

test('BIG: lane change does nothing with none or all three lit', function () {
  const g = game();
  g.st.big = [false, false, false];
  g.sim.setFlipper(0, true); g.sim.setFlipper(0, false);
  g.sim.setFlipper(1, true); g.sim.setFlipper(1, false);
  assert.deepStrictEqual(plain(g.st.big), [false, false, false]);
  g.st.big = [true, true, true];
  g.sim.setFlipper(0, true); g.sim.setFlipper(0, false);
  g.sim.setFlipper(1, true); g.sim.setFlipper(1, false);
  assert.deepStrictEqual(plain(g.st.big), [true, true, true]);
});

test('BIG: lane change needs a NEW press: a button held down moves the letters once', function () {
  const g = game();
  g.st.big = [true, false, false];
  g.sim.setFlipper(1, true);
  g.sim.setFlipper(1, true);
  run(g, 0.2);
  g.sim.setFlipper(1, true);
  assert.deepStrictEqual(plain(g.st.big), [false, true, false]);
});

test('BIG: all three: bigDone, AW.big, the multiplier up by one, the Safety Net relit', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.net = false;
  rollTop(g, 0);
  rollTop(g, 1);
  const before = g.st.score;
  rollTop(g, 2);
  assert.strictEqual(evs(g, 'bigDone').length, 1);
  assert.strictEqual(evs(g, 'bigDone')[0].v, 1);
  assert.strictEqual(g.st.bigs, 1);
  assert.deepStrictEqual(plain(g.st.big), [false, false, false], 'the letters reset');
  assert.strictEqual(g.st.mult, 2);
  assert.strictEqual(evs(g, 'mult')[0].v, 2);
  assert.strictEqual(g.st.net, true);
  assert.strictEqual(evs(g, 'netLit').length, 1);
  assert.strictEqual(g.st.letters[1], true, 'the big act lights the I');
  // the last lane, the BIG, then the letter (paid at the raised multiplier)
  assert.strictEqual(g.st.score - before, A.topLane + A.big + A.letter * 2);
});

test('BIG: no netLit when the net is already lit', function () {
  const g = game();
  bigDone(g);
  assert.ok(!seen(g, 'netLit'));
});

test('BIG: the multiplier goes up to 5 and stops there', function () {
  const g = game();
  for (let i = 0; i < 5; i++) bigDone(g);
  assert.strictEqual(g.st.mult, 5);
  assert.strictEqual(evs(g, 'mult').length, 4);
  bigDone(g);
  assert.strictEqual(g.st.mult, 5);
  assert.strictEqual(evs(g, 'mult').length, 4);
  assert.strictEqual(g.st.bigs, 6);
});

test('BIG: the third BIG of a game lights the extra ball, once', function () {
  const g = game();
  bigDone(g); bigDone(g);
  assert.ok(!seen(g, 'extraLit'));
  assert.strictEqual(g.st.extraLit, false);
  bigDone(g);
  assert.strictEqual(g.st.bigs, 3);
  assert.strictEqual(g.st.extraLit, true);
  assert.strictEqual(evs(g, 'extraLit').length, 1);
  // collected and then a fourth BIG: no second one
  g.st.extraLit = false;
  bigDone(g);
  assert.strictEqual(g.st.bigs, 4);
  assert.strictEqual(g.st.extraLit, false);
  assert.strictEqual(evs(g, 'extraLit').length, 1);
});

test('BIG: the multiplier goes back to 1 on the next ball but the BIG count stays for the bonus', function () {
  const g = game();
  bigDone(g);
  assert.strictEqual(g.st.mult, 2);
  lose(g);
  assert.strictEqual(g.st.mult, 1);
  assert.strictEqual(g.st.bigs, 1);
});

/* ---------- Carousel ---------- */

test('Carousel: a ball on the disc is pushed sideways with no collision', function () {
  const g = game();
  const c = g.sim.carousel;
  const b = ball0(g);
  put(b, c.x, c.y - 28, 0, 0);
  b.hold = 0;
  run(g, 0.05);
  assert.ok(b.vx > 40, 'pushed: vx ' + b.vx);
  const g2 = game();
  const b2 = ball0(g2);
  put(b2, c.x + 100, c.y - 28, 0, 0);
  run(g2, 0.05);
  assert.ok(Math.abs(b2.vx) < 2, 'a ball away from the disc is not pushed: ' + b2.vx);
});

test('Carousel: the push is a swirl: it goes the other way on the other side', function () {
  const g = game();
  const c = g.sim.carousel;
  const b = ball0(g);
  put(b, c.x, c.y + 28, 0, 0);
  run(g, 0.05);
  assert.ok(b.vx < -40, 'vx ' + b.vx);
});

test('Carousel: pays AW.carousel at most once a second and counts rides', function () {
  const g = game();
  const A = g.sim.awards;
  const c = g.sim.carousel, b = ball0(g);
  for (let i = 0; i < Math.round(2.5 / DT); i++) {
    put(b, c.x, c.y - 28, 0, 0);
    frame(g);
  }
  const e = evs(g, 'carousel');
  assert.ok(e.length >= 2 && e.length <= 3, 'rides ' + e.length);
  for (let i = 1; i < e.length; i++) assert.ok(e[i].c - e[i - 1].c >= 0.99, 'gap ' + (e[i].c - e[i - 1].c));
  assert.strictEqual(g.st.rides, e.length);
  assert.strictEqual(g.st.score, A.carousel * e.length);
  assert.strictEqual(e[0].v, 0);
});

test('Carousel: a ball held in a hole or riding a ramp is not swirled or paid', function () {
  const g = game();
  const c = g.sim.carousel, b = ball0(g);
  put(b, c.x, c.y - 28, 0, 0);
  b.hold = 5;
  run(g, 0.3);
  assert.strictEqual(g.st.rides, 0);
  assert.ok(!seen(g, 'carousel'));
});

test('Carousel: a ball that never touches the disc scores nothing from it', function () {
  const g = game();
  put(ball0(g), 300, 120, 0, 0);
  run(g, 0.2);
  assert.ok(!seen(g, 'carousel'));
  assert.strictEqual(g.st.rides, 0);
});

/* ---------- Bumpers, slings, walls ---------- */

test('Bumpers: a hit pays AW.bumper, counts, and emits bumper i', function () {
  const A = game().sim.awards;
  [0, 1].forEach(function (i) {
    const g = game();
    const c = g.sim.bumpers[i];
    put(ball0(g), c.x, c.y + c.r + 9.5, 0, -300);
    assert.ok(run(g, 0.2, function () { return seen(g, 'bumper'); }));
    assert.strictEqual(evs(g, 'bumper')[0].v, i);
    assert.strictEqual(g.st.bumps, 1);
    assert.strictEqual(g.st.score, A.bumper);
  });
});

test('Sling: a hard hit on a slingshot pays AW.sling and emits sling', function () {
  const g = game();
  put(ball0(g), 90, 520, -250, 0);
  assert.ok(run(g, 0.2, function () { return seen(g, 'sling'); }));
  assert.strictEqual(g.st.score, g.sim.awards.sling);
});

test('Walls: a hard knock emits wall v; a soft one does not', function () {
  const g = game();
  put(ball0(g), 340, 330, 500, 0);
  run(g, 0.05);
  const w = evs(g, 'wall');
  assert.ok(w.length >= 1);
  assert.ok(w[0].v > 220 && w[0].v < 520, 'v ' + w[0].v);
  const g2 = game();
  put(ball0(g2), 340, 330, 150, 0);
  run(g2, 0.08);
  assert.ok(!seen(g2, 'wall'));
});

/* ---------- Safety Net ---------- */

test('Safety Net: lit at game start and at each new ball', function () {
  const g = game();
  assert.strictEqual(g.st.net, true);
  g.st.net = false;
  lose(g);
  assert.ok(seen(g, 'drain'));
  assert.strictEqual(g.st.net, true);
});

test('Safety Net: an outlane ball is thrown back up once (net k), then the net is out', function () {
  [[0, 23], [3, 347]].forEach(function (p) {
    const g = game();
    const b = ball0(g);
    put(b, p[1], 588, 0, 300);
    assert.ok(run(g, 0.2, function () { return seen(g, 'net'); }), 'no net on lane ' + p[0]);
    const n = evs(g, 'net');
    assert.strictEqual(n.length, 1);
    assert.strictEqual(n[0].v, p[0]);
    assert.strictEqual(n[0].x, p[0] === 0 ? g.sim.net.xl : g.sim.net.xr);
    assert.strictEqual(g.st.net, false);
    assert.strictEqual(g.st.nets, 1);
    assert.ok(b.vy < -700, 'thrown up: ' + b.vy);
    assert.strictEqual(b.ol, null, 'not marked as lost');
  });
});

test('Safety Net: the next outlane ball is lost, with the 500 consolation', function () {
  [[0, 23], [3, 347]].forEach(function (p) {
    const g = game();
    const b = ball0(g);
    g.st.net = false;
    put(b, p[1], 588, 0, 300);
    assert.ok(run(g, 0.2, function () { return seen(g, 'lane'); }));
    assert.ok(!seen(g, 'net'));
    assert.strictEqual(b.ol, p[0]);
    const before = g.st.score;
    lose(g);
    assert.strictEqual(g.st.score - before, 500, 'consolation on lane ' + p[0]);
    assert.ok(seen(g, 'drain'));
  });
});

test('Safety Net: a ball that drains the middle gets no consolation', function () {
  const g = game();
  const before = g.st.score;
  lose(g);
  assert.strictEqual(g.st.score - before, 0);
});

test('Safety Net: on the left the thrown ball ends up captured by the Juggler', function () {
  const g = game();
  put(ball0(g), 23, 588, 0, 300);
  assert.ok(run(g, 3, function () { return seen(g, 'lock'); }), 'never locked');
  const order = g.log.map(function (e) { return e.t; }).filter(function (t) { return ['net', 'ramp', 'hole', 'lock'].indexOf(t) >= 0; });
  assert.deepStrictEqual(order, ['net', 'ramp', 'hole', 'lock']);
  assert.strictEqual(evs(g, 'ramp')[0].v, 1);
  assert.strictEqual(g.st.locks, 1);
});

test('Safety Net: the bottom lanes pay: inlanes AW.lane, outlanes 50', function () {
  const A = game().sim.awards;
  [[1, 48, 555, A.lane], [2, 322, 555, A.lane], [0, 23, 588, 50], [3, 347, 588, 50]].forEach(function (p) {
    const g = game();
    g.st.net = false;
    put(ball0(g), p[1], p[2], 0, 300);
    assert.ok(run(g, 0.2, function () { return seen(g, 'lane'); }), 'lane ' + p[0]);
    assert.strictEqual(evs(g, 'lane')[0].v, p[0]);
    assert.strictEqual(g.st.score, p[3], 'lane ' + p[0]);
  });
});

/* ---------- roofs and BIG lanes from the plunger ---------- */

test('Roofs: a ball falling onto a one-way outlane roof is sent out into play, not down the outlane', function () {
  [[20, 1], [350, -1]].forEach(function (p) {
    const g = game();
    g.st.net = false;
    put(ball0(g), p[0], 372, 0, 150);
    run(g, 0.4);
    assert.ok(!seen(g, 'lane'), 'it did not reach the outlane at x ' + p[0]);
    assert.ok(ball0(g).vx * p[1] > 0, 'sent toward the middle: vx ' + ball0(g).vx);
  });
});

test('BIG lanes: a launched ball comes round the top and falls through them', function () {
  [0.3, 0.5, 0.7, 0.9].forEach(function (p) {
    const g = game();
    g.sim.launch(p);
    assert.ok(run(g, 5, function () { return seen(g, 'topLane'); }), 'p ' + p + ': no top lane crossed');
  });
});


/* ---------- event payloads ---------- */

test('Events: jackpot n counts the jackpots, trapeze n the ramps, and the x, y are where it happened', function () {
  const g = game();
  multiball(g);
  doRamp(g);
  doRamp(g);
  assert.deepStrictEqual(evs(g, 'trapeze').map(function (e) { return e.v; }), [1, 2]);
  assert.deepStrictEqual(evs(g, 'jackpot').map(function (e) { return e.v; }), [1, 2]);
  const t = evs(g, 'trapeze')[0];
  assert.ok(Math.abs(t.x - 118) < 20 && t.y < 330, 'at the crest ' + t.x + ',' + t.y);
  const c = evs(g, 'catch')[0];
  assert.strictEqual(c.v, 2);
  assert.ok(c.y < 330);
});

test('Events: ringHit, balloon, bumper, lane and topLane carry the place they happened', function () {
  const g = game();
  hitBalloon(g, 2);
  const b = evs(g, 'balloon')[0];
  assert.strictEqual(b.x, g.sim.balloons[2].x);
  assert.strictEqual(b.y, g.sim.balloons[2].y);
  ringUpState(g);
  hitRing(g, 300);
  assert.strictEqual(evs(g, 'ringHit')[0].x, g.sim.ring.x);
  assert.strictEqual(evs(g, 'ringHit')[0].y, g.sim.ring.y);
  rollTop(g, 2);
  const t = evs(g, 'topLane')[0];
  assert.strictEqual(t.v, 2);
  assert.ok(t.x > 220 && t.x < 260 && Math.abs(t.y - 106) < 8);
});

/* ---------- Skill shot ---------- */

test('Skill shot: a plunger inside the bell band pays AW.skill and emits skill p', function () {
  const A = game().sim.awards;
  const d = game().sim.strikerDef;
  [d.lo, 0.7, d.hi].forEach(function (p) {
    const g = game();
    launchQuiet(g, p);
    assert.strictEqual(evs(g, 'skill').length, 0);
    frame(g);
    assert.strictEqual(evs(g, 'skill').length, 1, 'p ' + p);
    assert.strictEqual(evs(g, 'skill')[0].v, p);
    assert.strictEqual(g.st.score, A.skill);
  });
});

test('Skill shot: outside the band it does not pay', function () {
  const d = game().sim.strikerDef;
  [0, 0.3, d.lo - 0.01, d.hi + 0.01, 1].forEach(function (p) {
    const g = game();
    launchQuiet(g, p);
    run(g, 0.1);
    assert.ok(!seen(g, 'skill'), 'p ' + p);
    assert.strictEqual(g.st.score, 0);
    assert.ok(seen(g, 'launch'));
  });
});

test('Skill shot: not during a multiball', function () {
  const g = game();
  multiball(g);
  launchQuiet(g, 0.7);
  run(g, 0.1);
  assert.ok(!seen(g, 'skill'));
  assert.strictEqual(g.st.score, 0);
});

test('Skill shot: st.skill is true while the launched ball is in the lane, and not in a multiball', function () {
  const g = game();
  run(g, 0.05);
  assert.strictEqual(g.st.skill, true);
  quiet(ball0(g));
  run(g, 0.05);
  assert.strictEqual(g.st.skill, false);
  const g2 = game();
  multiball(g2);
  run(g2, 0.05);
  assert.strictEqual(g2.st.skill, false);
});

test('Launch: the plunger always gets the ball out of the shooter lane, at every strength', function () {
  for (let i = 0; i <= 20; i++) {
    const p = i / 20;
    const g = game();
    assert.ok(g.sim.launch(p));
    assert.ok(run(g, 3, function () { return ball0(g) && ball0(g).x < 360; }), 'p ' + p + ': still in the lane');
    assert.ok(run(g, 2, function () { return ball0(g).x < 300; }), 'p ' + p + ': never reached the table');
    assert.strictEqual(g.sim.balls.length, 1);
  }
});

test('Launch: the plunger sets a ball saver of at least 10 s', function () {
  const g = game();
  g.sim.launch(0.3);
  assert.ok(g.st.save >= 10, 'save ' + g.st.save);
  assert.strictEqual(g.st.saveUsed, false);
});

test('Launch: there is no launch when no ball waits in the lane', function () {
  const g = game();
  quiet(ball0(g));
  assert.strictEqual(g.sim.launch(0.5), false);
});

/* ---------- Bonus, ball end, match ---------- */

test('Bonus: at the end of a ball (letters x 500 + this ball\'s acts x 300 + BIGs x 500) x mult', function () {
  const g = game();
  setLetters(g, 2);
  g.st.bActs = 3;
  g.st.bigs = 1;
  g.st.mult = 3;
  const before = g.st.score;
  lose(g);
  const exp = (2 * 500 + 3 * 300 + 1 * 500) * 3;
  assert.strictEqual(exp, 7200);
  assert.strictEqual(evs(g, 'bonus').length, 1);
  assert.strictEqual(evs(g, 'bonus')[0].v, exp);
  assert.strictEqual(g.st.score - before, exp);
  assert.strictEqual(g.st.lastBonus, exp);
});

test('Bonus: it is not multiplied again by a multiball or Spotlight', function () {
  const g = game();
  setLetters(g, 1);
  g.st.spot = 8;
  const before = g.st.score;
  lose(g);
  assert.strictEqual(g.st.score - before, 500);
});

test('Bonus: with nothing done it is 0', function () {
  const g = game();
  lose(g);
  assert.strictEqual(evs(g, 'bonus')[0].v, 0);
  assert.strictEqual(g.st.lastBonus, 0);
});

test('Bonus: the next ball starts with this ball\'s acts at 0, the letters kept, mult back to 1, no chain', function () {
  const g = game();
  setLetters(g, 2);
  g.st.bActs = 4;
  g.st.mult = 3;
  g.st.chain = 2;
  g.st.spot = 5;
  lose(g);
  assert.ok(seen(g, 'drain'));
  assert.strictEqual(g.st.ball, 2);
  assert.strictEqual(g.st.bActs, 0);
  assert.strictEqual(g.st.lit, 2, 'the letters stay');
  assert.strictEqual(g.st.mult, 1);
  assert.strictEqual(g.st.chain, 0);
  assert.strictEqual(g.st.spot, 0);
  assert.strictEqual(g.sim.balls.length, 1);
  assert.ok(g.sim.balls[0].x > g.sim.lane.x0, 'the new ball is in the shooter lane');
});

test('Bonus: acts done on ball 1 count for ball 1 only; acts count for the whole game', function () {
  const g = game();
  intoJuggler(g);
  assert.strictEqual(g.st.bActs, 1);
  lose(g);
  assert.strictEqual(evs(g, 'bonus')[0].v, 1 * 500 + 1 * 300);
  assert.strictEqual(g.st.acts, 1);
  assert.strictEqual(g.st.bActs, 0);
  lose(g);
  assert.strictEqual(evs(g, 'bonus')[1].v, 1 * 500, 'ball 2: the letter still counts, no acts');
});

test('Bonus: a cannon that was loaded when the ball ended is cleared', function () {
  const g = game();
  intoCannon(g);
  lose(g);
  assert.strictEqual(g.st.cannon, null);
  assert.ok(seen(g, 'drain'));
});

test('Match: at game over st.match is 0..9, the match event is v x 10, and the game ends', function () {
  const g = game();
  g.st.ball = 3;
  fixRandom(g, 0.35);
  g.st.score = 1230;
  lose(g);
  assert.strictEqual(g.st.over, true);
  assert.strictEqual(g.st.match, 3);
  assert.strictEqual(evs(g, 'match').length, 1);
  assert.strictEqual(evs(g, 'match')[0].v, 30);
  assert.strictEqual(g.st.matchWin, true, 'the last digit of the tens place matches');
  assert.strictEqual(evs(g, 'over').length, 1);
  const order = g.log.map(function (e) { return e.t; }).filter(function (t) { return ['bonus', 'match', 'over'].indexOf(t) >= 0; });
  assert.deepStrictEqual(order, ['bonus', 'match', 'over']);
  assert.strictEqual(g.st.ball, 3);
});

test('Match: no win when the digits differ', function () {
  const g = game();
  g.st.ball = 3;
  fixRandom(g, 0.35);
  g.st.score = 1240;
  lose(g);
  assert.strictEqual(g.st.match, 3);
  assert.strictEqual(g.st.matchWin, false);
});

test('Match: the match digit is always 0..9, over many games', function () {
  for (let i = 0; i < 40; i++) {
    const g = game(i + 1);
    g.st.ball = 3;
    lose(g);
    assert.ok(g.st.match >= 0 && g.st.match <= 9 && Number.isInteger(g.st.match), 'match ' + g.st.match);
  }
});

test('Game: three balls, then over; nothing scores after the game is over', function () {
  const g = game();
  lose(g); lose(g);
  assert.ok(!g.st.over);
  assert.strictEqual(g.st.ball, 3);
  lose(g);
  assert.ok(g.st.over);
  const s = g.st.score;
  assert.strictEqual(g.sim.launch(0.7), false, 'no launch after game over');
  run(g, 0.3);
  assert.strictEqual(g.st.score, s);
  assert.strictEqual(g.st.ball, 3);
});

test('The ball saver gives the ball back instead of ending it', function () {
  const g = game();
  g.sim.launch(0.3);
  run(g, 0.1);
  assert.ok(g.st.save > 0);
  lose(g);
  assert.ok(seen(g, 'save'));
  assert.ok(!seen(g, 'drain'));
  assert.strictEqual(g.st.ball, 1);
});

/* ---------- mode ---------- */

test('mode follows the Juggling Act and the Grand Finale', function () {
  const g = game();
  run(g, 0.05);
  assert.strictEqual(g.st.mode, 'none');
  multiball(g);
  run(g, 0.05);
  assert.strictEqual(g.st.mode, 'juggling');
  g.st.wiz = { t: 30, jack: 0 };
  run(g, 0.05);
  assert.strictEqual(g.st.mode, 'wizard');
});

test('STATE: every field the header lists exists after newGame', function () {
  const g = game();
  const fields = ('score ball mult over save mb queue letters lit shows acts bActs balloons ringUp ringHits beaten prizes locks juggles jackpots ' +
    'cannon flame hoops flames hoopPrize hoopPrizes hat hats tonight tonightT tonights ramps chain catches spot spots big bigs net nets rides bumps extraLit extra wizLit wiz wizards skill mode match ' +
    'matchWin lastBonus').split(' ');
  fields.forEach(function (k) { assert.ok(k in g.st, 'st.' + k); });
});

/* ---------- Trapeze: the 15 s Catch window ---------- */

test('Trapeze: a second ramp 10 s after the first is still a Catch (the window is 15 s, not 8)', function () {
  const g = game();
  const A = g.sim.awards;
  doRamp(g);
  const t1 = evs(g, 'trapeze')[0].c;
  idle(g, 10);
  const before = g.st.score;
  doRamp(g);
  const t2 = evs(g, 'trapeze')[1].c;
  assert.ok(t2 - t1 > 10 && t2 - t1 < 15, 'the ramps were ' + (t2 - t1) + ' s apart');
  assert.strictEqual(evs(g, 'catch').length, 1);
  assert.strictEqual(g.st.catches, 1);
  assert.strictEqual(g.st.score - before, A.ramp + A.catch + A.letter);
});

test('Trapeze: a second ramp 16 s after the first is not a Catch', function () {
  const g = game();
  doRamp(g);
  const t1 = evs(g, 'trapeze')[0].c;
  idle(g, 14.5);
  doRamp(g);
  const t2 = evs(g, 'trapeze')[1].c;
  assert.ok(t2 - t1 > 15, 'the ramps were ' + (t2 - t1) + ' s apart');
  assert.ok(!seen(g, 'catch'));
  assert.strictEqual(g.st.chain, 1);
});

/* ---------- Hoop prizes ---------- */

test('Hoop prizes: newGame shows three different prizes from the five kinds, drawn at random', function () {
  const combos = {}, atHoop = [{}, {}, {}];
  for (let seed = 1; seed <= 60; seed++) {
    const g = game(seed);
    const p = plain(g.st.hoopPrize);
    assert.ok(allDifferent(p), 'seed ' + seed + ': ' + p);
    assert.strictEqual(g.st.hoopPrizes, 0);
    combos[p.join()] = true;
    p.forEach(function (k, i) { atHoop[i][k] = true; });
    g.sim.newGame();                         // and again on a new game of the same sim
    assert.ok(allDifferent(plain(g.st.hoopPrize)));
  }
  assert.ok(Object.keys(combos).length >= 10, 'only ' + Object.keys(combos).length + ' different draws in 60 games');
  atHoop.forEach(function (o, i) { assert.deepStrictEqual(Object.keys(o).sort(), HOOP_KINDS.slice().sort(), 'every kind can show at Hoop ' + i); });
});

test('Hoop prizes: saver gives a 10 s ball saver, pays AW.hoop, and the Hoop shows a new prize', function () {
  const g = game();
  const A = g.sim.awards, hp = g.sim.hoops[1];
  g.st.flame = 0;
  g.st.saveUsed = true;
  setPrize(g, 1, 'saver');
  const before = plain(g.st.hoopPrize), rest = hoopRest(g);
  const from = flyTo(g, 1);
  assert.strictEqual(g.st.score, A.hoop, 'the prize itself pays no points');
  assert.ok(g.st.save > 9.9 && g.st.save <= 10, 'save ' + g.st.save);
  assert.strictEqual(g.st.saveUsed, false);
  const hoop = evs(g, 'hoop', from), hpz = evs(g, 'hoopPrize', from);
  assert.strictEqual(hoop.length, 1);
  assert.strictEqual(hoop[0].v, 1);
  assert.strictEqual(hpz.length, 1);
  assert.strictEqual(hpz[0].v, 'saver');
  assert.ok(hpz[0].x === hp.x && hpz[0].y === hp.y && hoop[0].x === hp.x && hoop[0].y === hp.y, 'the events carry the Hoop position');
  const names = g.log.slice(from).map(function (e) { return e.t; });
  assert.ok(names.indexOf('hoop') < names.indexOf('hoopPrize'), "'hoopPrize' fires after 'hoop'");
  assert.strictEqual(g.st.hoopPrizes, 1);
  assert.strictEqual(g.st.hoops, 1);
  checkReplaced(g, before, 1, rest);
});

test('Hoop prizes: a saver does not shorten a longer ball saver', function () {
  const g = game();
  g.st.flame = 0;
  g.st.save = 15;
  collect(g, 1, 'saver');
  assert.ok(g.st.save > 14 && g.st.save <= 15, 'still about 15 (it ran down during the flight), save ' + g.st.save);
});

test('Hoop prizes: spot starts Spotlight (once), and starting it again just refills the time', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 0;
  collect(g, 1, 'spot');
  assert.strictEqual(g.st.score, A.hoop, 'the Hoop itself pays before the Spotlight starts');
  assert.ok(g.st.spot > 19.9 && g.st.spot <= g.sim.spotDef.t, 'spot ' + g.st.spot);
  assert.strictEqual(evs(g, 'spotStart').length, 1);
  assert.strictEqual(g.st.spots, 1);
  // already running: no second spotStart, the time goes back to full, no extra AW.hoop
  g.st.spot = 5;
  const before = g.st.score, from = g.log.length;
  collect(g, 2, 'spot');
  assert.strictEqual(g.st.score - before, 2 * A.hoop, 'one Hoop under Spotlight, no pay-again');
  assert.ok(!seen(g, 'spotStart', from));
  assert.strictEqual(g.st.spots, 1);
  assert.ok(g.st.spot > 19.9, 'refilled: ' + g.st.spot);
  assert.strictEqual(evs(g, 'hoopPrize', from)[0].v, 'spot');
});

test('Hoop prizes: net relights the Safety Net', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 0;
  g.st.net = false;
  setPrize(g, 1, 'net');
  const before = plain(g.st.hoopPrize);
  const from = flyTo(g, 1);
  assert.strictEqual(g.st.net, true);
  assert.strictEqual(evs(g, 'netLit', from).length, 1);
  assert.strictEqual(g.st.score, A.hoop);
  assert.strictEqual(evs(g, 'hoopPrize', from)[0].v, 'net');
  checkReplaced(g, before, 1);
});

test('Hoop prizes: net with the Net already lit pays AW.hoop again (and is still collected)', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 0;
  assert.strictEqual(g.st.net, true);
  setPrize(g, 1, 'net');
  const before = plain(g.st.hoopPrize);
  const from = flyTo(g, 1);
  assert.strictEqual(g.st.score, 2 * A.hoop);
  assert.ok(!seen(g, 'netLit', from));
  assert.strictEqual(evs(g, 'hoopPrize', from).length, 1, 'it still counts as collected');
  assert.strictEqual(evs(g, 'hoopPrize', from)[0].v, 'net');
  assert.strictEqual(g.st.hoopPrizes, 1);
  checkReplaced(g, before, 1);
});

test('Hoop prizes: lock is a Juggler lock (counts, pays AW.lock, lights the juggler letter)', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 0;
  const from = collect(g, 2, 'lock');
  assert.strictEqual(g.st.locks, 1);
  const l = evs(g, 'lock', from);
  assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].v, 1);
  assert.strictEqual(g.st.letters[5], true, 'the juggler act');
  assert.strictEqual(g.st.acts, 1);
  assert.strictEqual(g.st.bActs, 1);
  assert.strictEqual(g.st.score, A.hoop + A.lock * 1 + A.letter * 1);
  assert.strictEqual(evs(g, 'hoopPrize', from)[0].v, 'lock');
  assert.ok(!seen(g, 'jugglingStart'));
});

test('Hoop prizes: the third lock (prize after prize) starts the Juggling Act', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 1;
  collect(g, 0, 'lock');
  collect(g, 0, 'lock');
  assert.strictEqual(g.st.locks, 2);
  assert.ok(!seen(g, 'jugglingStart'));
  const before = g.st.score, from = g.log.length;
  collect(g, 0, 'lock');
  assert.strictEqual(evs(g, 'lock', from)[0].v, 3);
  assert.strictEqual(evs(g, 'jugglingStart').length, 1);
  assert.strictEqual(g.st.locks, 0, 'locks go back to 0');
  assert.strictEqual(g.st.juggles, 1);
  assert.strictEqual(g.st.mb, true);
  assert.strictEqual(g.st.queue + g.sim.balls.length, 3, 'two more balls');
  assert.ok(g.st.save >= g.sim.jugDef.save - 0.5, 'saver ' + g.st.save);
  assert.strictEqual(g.st.score - before, A.hoop + 3 * A.lock, 'Hoop, third lock; the letter was lit before');
  run(g, 0.05);
  assert.strictEqual(g.st.mode, 'juggling');
  assert.ok(run(g, 6, function () { return g.st.queue === 0; }), 'the queued balls arrive');
  assert.strictEqual(g.sim.balls.length, 3);
});

test('Hoop prizes: lock in a multiball pays AW.hoop again and locks nothing', function () {
  const g = game();
  const A = g.sim.awards;
  multiball(g);
  g.st.flame = 0;
  g.st.locks = 1;
  setPrize(g, 1, 'lock');
  const b2 = plain(g.st.hoopPrize);
  const from = flyTo(g, 1);
  assert.strictEqual(g.st.locks, 1);
  assert.ok(!seen(g, 'lock', from));
  assert.strictEqual(g.st.score, 2 * (A.jackpot + 2 * A.hoop), 'jackpot, Hoop, Hoop again (multiball x2)');
  assert.strictEqual(evs(g, 'hoopPrize', from)[0].v, 'lock', 'collected all the same');
  checkReplaced(g, b2, 1);
});

test('Hoop prizes: balloon pops the next standing Balloon with the normal award and event', function () {
  const g = game();
  const A = g.sim.awards, bl = g.sim.balloons;
  g.st.flame = 0;
  const from = collect(g, 1, 'balloon');
  const b = evs(g, 'balloon', from);
  assert.strictEqual(b.length, 1);
  assert.strictEqual(b[0].v, 0, 'the first standing Balloon');
  assert.ok(b[0].x === bl[0].x && b[0].y === bl[0].y);
  assert.strictEqual(bl[0].off, true);
  assert.deepStrictEqual(plain(g.st.balloons), [true, false, false]);
  assert.strictEqual(g.st.score, A.hoop + A.balloon);
  assert.strictEqual(g.st.lit, 0);
  // next time the next one: Balloon 1 was already popped by a ball, so it takes Balloon 2
  hitBalloon(g, 1);
  const b4 = g.st.score;
  const from2 = collect(g, 1, 'balloon');
  assert.strictEqual(evs(g, 'balloon', from2)[0].v, 2);
  assert.strictEqual(g.st.score - b4, A.hoop + A.balloon + A.letter, 'the third Balloon: Hoop, Balloon and the letter');
});

test('Hoop prizes: the third Balloon popped by a prize brings the Ringmaster up and lights U', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 0;
  collect(g, 1, 'balloon');
  collect(g, 1, 'balloon');
  assert.strictEqual(g.st.ringUp, false);
  assert.strictEqual(g.st.lit, 0);
  const before = g.st.score, from = g.log.length;
  collect(g, 1, 'balloon');
  assert.deepStrictEqual(plain(g.st.balloons), [true, true, true]);
  assert.strictEqual(g.st.ringUp, true);
  assert.strictEqual(g.sim.ring.off, false);
  assert.strictEqual(evs(g, 'ringUp', from).length, 1);
  assert.strictEqual(g.st.letters[4], true, 'the balloons letter');
  assert.strictEqual(evs(g, 'letter', from)[0].v, 4);
  assert.strictEqual(g.st.score - before, A.hoop + A.balloon + A.letter);
  assert.strictEqual(g.st.acts, 1);
});

test('Hoop prizes: balloon while the Ringmaster is up pays AW.hoop again and pops nothing', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 0;
  ringUpState(g);
  setPrize(g, 1, 'balloon');
  const b2 = plain(g.st.hoopPrize);
  const from = flyTo(g, 1);
  assert.ok(!seen(g, 'balloon', from));
  assert.strictEqual(g.st.score, 2 * A.hoop);
  assert.strictEqual(evs(g, 'hoopPrize', from)[0].v, 'balloon');
  checkReplaced(g, b2, 1);
});

test('Hoop prizes: balloon while the Balloons are on their way back pays AW.hoop again, then works once they are back', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 0;
  const blocker = backState(g);
  assert.strictEqual(g.st.ringUp, false, 'he is beaten');
  const before = g.st.score, from = g.log.length;
  collect(g, 1, 'balloon');
  assert.ok(!seen(g, 'balloon', from), 'no Balloon to pop yet');
  assert.ok(g.sim.balloons.every(function (c) { return c.off; }));
  assert.strictEqual(g.st.score - before, 2 * A.hoop);
  // the way clears: they are back and a prize can pop one again
  put(blocker, 200, 430, 0, 0);
  blocker.hold = 0;
  assert.ok(run(g, 0.5, function () { return seen(g, 'balloonsBack'); }), 'the Balloons come back');
  quiet(blocker);
  const from2 = collect(g, 2, 'balloon');
  assert.strictEqual(evs(g, 'balloon', from2).length, 1);
  assert.strictEqual(g.sim.balloons.filter(function (c) { return c.off; }).length, 1);
});

test('Hoop prizes: the flaming Hoop pays AW.flaming, lights the letter, gives no prize and keeps its hidden one', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 1;
  fixRandom(g, 0);
  const before = plain(g.st.hoopPrize);
  const from = flyTo(g, 1);
  assert.strictEqual(g.st.score, A.flaming + A.letter);
  assert.ok(!seen(g, 'hoopPrize', from) && !seen(g, 'hoop', from));
  assert.strictEqual(g.st.hoopPrizes, 0);
  assert.deepStrictEqual(plain(g.st.hoopPrize), before, 'the flaming Hoop\'s prize is still there, hidden');
  assert.notStrictEqual(g.st.flame, 1, 'the fire moved');
  // the fire left Hoop 1: now it is a plain Hoop and pays the prize it had all along
  const from2 = flyTo(g, 1);
  assert.ok(seen(g, 'hoop', from2));
  assert.strictEqual(evs(g, 'hoopPrize', from2)[0].v, before[1]);
  checkReplaced(g, before, 1);
});

test('Hoop prizes: the fire moving onto a Hoop shows that Hoop\'s prize, and it can be collected there', function () {
  const g = game();
  g.st.flame = 0;
  const before = plain(g.st.hoopPrize);
  const from = flyTo(g, 2);                  // plain: collects Hoop 2\'s prize
  assert.strictEqual(evs(g, 'hoopPrize', from)[0].v, before[2]);
  g.st.flame = 1;
  const mid = plain(g.st.hoopPrize);
  flyTo(g, 1);
  assert.deepStrictEqual(plain(g.st.hoopPrize), mid, 'the flaming shot changed nothing');
  g.st.flame = 0;
  const from3 = flyTo(g, 1);
  assert.strictEqual(evs(g, 'hoopPrize', from3)[0].v, mid[1]);
});

test('Hoop prizes: shot through the real Cannon, each Hoop gives its own prize', function () {
  [0, 1, 2].forEach(function (k) {
    const g = game();
    g.st.flame = (k + 1) % 3;
    setPrizes(g, 'saver', 'spot', 'net');
    shoot(g, k);
    assert.strictEqual(evs(g, 'hoopPrize')[0].v, ['saver', 'spot', 'net'][k], 'Hoop ' + k);
    assert.strictEqual(g.st.spots, k === 1 ? 1 : 0);
  });
});

test('Hoop prizes: 300 collections: the three prizes stay different, known, and each is replaced by one no Hoop showed', function () {
  const g = game(5);
  const r = load.mulberry32(99);
  const collected = {};
  for (let n = 0; n < 300; n++) {
    const i = (r() * 3) | 0;
    g.st.flame = (i + 1 + ((r() * 2) | 0)) % 3;      // never the Hoop we shoot at
    g.st.locks = 0;                                   // so no Juggling Act builds up
    g.st.net = r() < 0.5;
    const before = plain(g.st.hoopPrize), rest = hoopRest(g);
    assert.strictEqual(rest.length, 2);
    const from = flyTo(g, i);
    const e = evs(g, 'hoopPrize', from);
    assert.strictEqual(e.length, 1, 'collection ' + n);
    assert.strictEqual(e[0].v, before[i]);
    collected[e[0].v] = (collected[e[0].v] || 0) + 1;
    checkReplaced(g, before, i, rest);
    assert.ok(Number.isFinite(g.st.score), 'score');
  }
  assert.strictEqual(g.st.hoopPrizes, 300);
  assert.deepStrictEqual(Object.keys(collected).sort(), HOOP_KINDS.slice().sort(), 'every kind was collected: ' + JSON.stringify(collected));
  HOOP_KINDS.forEach(function (k) { assert.ok(collected[k] >= 20, k + ' only ' + collected[k] + ' times'); });
});

test('Hoop prizes: none in the Grand Finale (plain or flaming Hoop), and they come back after it', function () {
  const g = game();
  const A = g.sim.awards;
  multiball(g);
  g.st.wiz = { t: 40, jack: 0 };
  g.st.flame = 1;
  const before = plain(g.st.hoopPrize);
  const from = flyTo(g, 0);
  assert.ok(seen(g, 'hoop', from));
  assert.ok(!seen(g, 'hoopPrize', from));
  flyTo(g, 1);                                        // the flaming one
  assert.strictEqual(evs(g, 'flaming').length, 1);
  assert.ok(!seen(g, 'hoopPrize'));
  assert.strictEqual(g.st.hoopPrizes, 0);
  assert.deepStrictEqual(plain(g.st.hoopPrize), before);
  assert.strictEqual(evs(g, 'superJackpot').length, 2);
  assert.ok(g.st.score >= 3 * (2 * A.superJackpot));
  // the Finale is over: a Hoop pays its prize again
  g.st.wiz = null;
  g.st.mb = false;
  g.st.flame = 2;
  const from2 = flyTo(g, 0);
  assert.strictEqual(evs(g, 'hoopPrize', from2)[0].v, before[0]);
});

test('Hoop prizes: in a Juggling Act a Hoop still collects its prize (spot starts Spotlight, which does not stack)', function () {
  const g = game();
  const A = g.sim.awards;
  multiball(g);
  g.st.flame = 0;
  const from = collect(g, 1, 'spot');
  assert.strictEqual(evs(g, 'jackpot', from).length, 1);
  assert.strictEqual(g.st.spot > 19, true);
  assert.strictEqual(g.st.score, 2 * (A.jackpot + A.hoop));
  const b = g.st.score;
  g.sim.pts(100);
  assert.strictEqual(g.st.score - b, 200, 'multiball and Spotlight do not stack');
});

/* ---------- Hat Trick ---------- */

test('Hat Trick: a ball through a Hoop sets that Hoop\'s st.hat only; the same Hoop again adds nothing', function () {
  const g = game();
  g.st.flame = 2;
  assert.deepStrictEqual(plain(g.st.hat), [false, false, false]);
  collect(g, 1, 'saver');
  assert.deepStrictEqual(plain(g.st.hat), [false, true, false]);
  collect(g, 1, 'saver');
  collect(g, 1, 'saver');
  assert.deepStrictEqual(plain(g.st.hat), [false, true, false]);
  assert.strictEqual(g.st.hats, 0);
  assert.ok(!seen(g, 'hatTrick'));
  collect(g, 0, 'saver');
  assert.deepStrictEqual(plain(g.st.hat), [true, true, false]);
  assert.strictEqual(g.st.hats, 0);
});

test('Hat Trick: all three Hoops, in any order: AW.hatTrick, a count, the Prize Wheel spins, the three start over', function () {
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  orders.forEach(function (o) {
    const g = game();
    const A = g.sim.awards;
    ringUpState(g);                                   // so the balloon prize pays AW.hoop again
    g.st.flame = 5;                                   // no Hoop is on fire (out of range on purpose)
    setPrizes(g, 'saver', 'net', 'balloon');          // saver pays nothing; net (lit) and balloon (Ringmaster up) pay AW.hoop again
    collect(g, o[0]);
    collect(g, o[1]);
    assert.strictEqual(g.st.hats, 0);
    forcePrize(g, 'points');
    const from = g.log.length;
    collect(g, o[2]);
    const ht = evs(g, 'hatTrick', from);
    assert.strictEqual(ht.length, 1, 'order ' + o);
    assert.strictEqual(ht[0].v, 1, 'hatTrick n');
    assert.strictEqual(g.st.hats, 1);
    assert.deepStrictEqual(plain(g.st.hat), [false, false, false], 'starts over');
    const names = g.log.slice(from).map(function (e) { return e.t; });
    assert.ok(names.indexOf('hatTrick') < names.indexOf('prize'), 'the Prize Wheel spins after');
    assert.strictEqual(evs(g, 'prize', from)[0].v, 'points');
    assert.strictEqual(g.st.prizes, 1);
    // three Hoops (1500), net and balloon pay again (2 x 1500), the trick, the wheel's points
    assert.strictEqual(g.st.score, 3 * A.hoop + 2 * A.hoop + A.hatTrick + A.prizePoints, 'order ' + o);
  });
});

test('Hat Trick: it starts over, so a second one needs all three Hoops again', function () {
  const g = game();
  g.st.flame = 5;
  [0, 1, 2].forEach(function (i) { collect(g, i, 'saver'); });
  assert.strictEqual(g.st.hats, 1);
  collect(g, 0, 'saver');
  collect(g, 1, 'saver');
  collect(g, 1, 'saver');
  assert.strictEqual(g.st.hats, 1, 'two Hoops and a repeat are not a Hat Trick');
  collect(g, 2, 'saver');
  assert.strictEqual(g.st.hats, 2);
  assert.deepStrictEqual(evs(g, 'hatTrick').map(function (e) { return e.v; }), [1, 2]);
  assert.strictEqual(g.st.prizes, 2);
});

test('Hat Trick: the flaming Hoop counts too', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 1;
  flyTo(g, 1);                                        // the flaming one
  assert.deepStrictEqual(plain(g.st.hat), [false, true, false]);
  assert.strictEqual(evs(g, 'flaming').length, 1);
  g.st.flame = 1;
  collect(g, 0, 'saver');
  forcePrize(g, 'points');
  const before = g.st.score;
  collect(g, 2, 'saver');
  assert.strictEqual(g.st.hats, 1);
  assert.strictEqual(g.st.score - before, A.hoop + A.hatTrick + A.prizePoints);
});

test('Hat Trick: the three Hoops can be hit over several balls', function () {
  const g = game();
  g.st.flame = 5;
  collect(g, 0, 'saver');
  collect(g, 1, 'saver');
  assert.strictEqual(g.st.ball, 1);
  endBall(g);                                         // (the saver prize gave a ball saver: put it away)
  assert.strictEqual(g.st.ball, 2);
  assert.deepStrictEqual(plain(g.st.hat), [true, true, false], 'kept over the ball change');
  assert.strictEqual(g.st.hats, 0);
  collect(g, 2, 'saver');
  assert.strictEqual(g.st.hats, 1);
  assert.deepStrictEqual(plain(g.st.hat), [false, false, false]);
  assert.strictEqual(evs(g, 'hatTrick').length, 1);
  // and it keeps counting on the last ball
  endBall(g);
  [0, 1].forEach(function (i) { collect(g, i, 'saver'); });
  endBall(g);
  assert.ok(g.st.over);
  assert.deepStrictEqual(plain(g.st.hat), [true, true, false], 'a game that ends part-way keeps its count until the next game');
  g.sim.newGame();
  assert.deepStrictEqual(plain(g.st.hat), [false, false, false]);
  assert.strictEqual(g.st.hats, 0);
});

test('Hat Trick: in a Grand Finale (any mode) it counts and pays AW.hatTrick x3', function () {
  const g = game();
  const A = g.sim.awards;
  multiball(g);
  g.st.wiz = { t: 40, jack: 0 };
  g.st.flame = 5;
  flyTo(g, 0);
  flyTo(g, 1);
  assert.deepStrictEqual(plain(g.st.hat), [true, true, false], 'no Hoop prizes there, but the Hoops count');
  forcePrize(g, 'points');
  const before = g.st.score;
  flyTo(g, 2);
  assert.strictEqual(g.st.hats, 1);
  assert.strictEqual(g.st.score - before, 3 * (A.superJackpot + A.hoop + A.hatTrick + A.prizePoints));
  assert.ok(!seen(g, 'hoopPrize'));
  assert.strictEqual(evs(g, 'prize').length, 1);
});

test('Hat Trick: its Prize Wheel never gives a lock in a multiball', function () {
  const kinds = {};
  for (let u = 0.01; u < 1; u += 0.05) {
    const g = game();
    multiball(g);
    g.st.flame = 5;
    g.st.hat = [true, true, false];
    setPrize(g, 2, 'saver');
    fixRandom(g, u);
    flyTo(g, 2);
    evs(g, 'prize').forEach(function (e) { kinds[e.v] = true; });
    assert.strictEqual(g.st.locks, 0);
  }
  assert.ok(kinds.points && Object.keys(kinds).length >= 3, 'the wheel spun: ' + Object.keys(kinds));
  assert.ok(!kinds.lock, 'lock is not offered in a multiball');
});

test('Hat Trick: a lock from its Prize Wheel can start the Juggling Act right as the cannonball lands', function () {
  const g = game();
  const A = g.sim.awards;
  g.st.flame = 1;
  g.st.locks = 2;
  g.st.hat = [true, true, false];
  setPrize(g, 2, 'saver');
  forcePrize(g, 'lock');
  const from = g.log.length;
  flyTo(g, 2);
  const names = g.log.slice(from).map(function (e) { return e.t; });
  ['hoop', 'hoopPrize', 'hatTrick', 'prize', 'lock', 'jugglingStart'].forEach(function (n, i, a) {
    assert.ok(names.indexOf(n) >= 0, n + ' is missing: ' + names);
    if (i) assert.ok(names.indexOf(n) > names.indexOf(a[i - 1]), n + ' comes after ' + a[i - 1] + ': ' + names);
  });
  assert.ok(!seen(g, 'jackpot', from), 'the Hoop landed before the multiball: no jackpot');
  assert.strictEqual(evs(g, 'lock', from)[0].v, 3);
  assert.strictEqual(g.st.mb, true);
  assert.strictEqual(g.st.locks, 0);
  assert.strictEqual(g.st.juggles, 1);
  assert.strictEqual(g.st.hats, 1);
  assert.deepStrictEqual(plain(g.st.hat), [false, false, false]);
  assert.strictEqual(g.st.queue + g.sim.balls.length, 3);
  assert.ok(g.sim.balls.length <= 2, 'the queued balls come one at a time');
  assert.strictEqual(g.st.score, A.hoop + A.hatTrick + 3 * A.lock + A.letter, 'all paid before the multiball (x1)');
  // and the game carries on: the balls come, nothing throws, nothing is stuck
  assert.ok(run(g, 8, function () { return g.st.queue === 0; }), 'the queued balls arrive');
  assert.strictEqual(g.sim.balls.length, 3);
  run(g, 2);
  assert.strictEqual(g.st.mode, 'juggling');
  assert.ok(Number.isFinite(g.st.score));
  assert.strictEqual(evs(g, 'jugglingStart').length, 1);
  assert.ok(g.sim.balls.every(function (b) { return Number.isFinite(b.x) && Number.isFinite(b.y); }));
});

test('Hat Trick: a lock prize from the Hoop and a lock from the Hat Trick wheel on the same shot (locks 1 -> 3)', function () {
  const g = game();
  g.st.flame = 1;
  g.st.locks = 1;
  g.st.hat = [true, true, false];
  setPrize(g, 2, 'lock');
  forcePrize(g, 'lock');
  const from = g.log.length;
  flyTo(g, 2);
  assert.deepStrictEqual(evs(g, 'lock', from).map(function (e) { return e.v; }), [2, 3]);
  assert.strictEqual(evs(g, 'jugglingStart').length, 1);
  assert.strictEqual(g.st.locks, 0);
  assert.strictEqual(g.st.mb, true);
});

/* ---------- Tonight's Act ---------- */

test('Tonight: the first launch of a ball starts one of the four Acts for actDef.t seconds', function () {
  const g = game();
  assert.strictEqual(g.st.tonight, null);
  assert.ok(g.sim.launch(0.3));
  frame(g);
  const e = evs(g, 'tonightStart');
  assert.strictEqual(e.length, 1);
  assert.ok(g.sim.actDef.kinds.indexOf(e[0].v) >= 0, 'kind ' + e[0].v);
  assert.strictEqual(g.st.tonight, e[0].v);
  assert.ok(g.st.tonightT > g.sim.actDef.t - 0.1 && g.st.tonightT <= g.sim.actDef.t, 'tonightT ' + g.st.tonightT);
  assert.strictEqual(g.st.tonights, 1);
});

test('Tonight: every Act can come up (over many seeds), and the first one of a game is random', function () {
  const kinds = {};
  for (let seed = 1; seed <= 60; seed++) {
    const g = game(seed);
    g.sim.launch(0.3);
    kinds[g.st.tonight] = (kinds[g.st.tonight] || 0) + 1;
  }
  assert.deepStrictEqual(Object.keys(kinds).sort(), ['drums', 'fire', 'lion', 'wire']);
  Object.keys(kinds).forEach(function (k) { assert.ok(kinds[k] >= 5, k + ' only ' + kinds[k] + ' of 60'); });
});

test('Tonight: nothing starts before the first launch, and a game\'s first Act can be the same as the last game\'s', function () {
  const g = game();
  run(g, 1);
  assert.strictEqual(g.st.tonight, null);
  assert.strictEqual(g.st.tonights, 0);
  fixRandom(g, 0);
  g.sim.launch(0.3);
  assert.strictEqual(g.st.tonight, 'lion');
  g.sim.newGame();
  assert.strictEqual(g.st.tonight, null);
  assert.strictEqual(g.st.tonights, 0);
  g.sim.launch(0.3);
  assert.strictEqual(g.st.tonight, 'lion', 'a new game forgets the last Act');
  assert.strictEqual(g.st.tonights, 1);
});

test('Tonight: never the same Act twice running (three balls, extreme random numbers)', function () {
  [[0, ['lion', 'drums', 'wire']], [0.99, ['fire', 'wire', 'fire']]].forEach(function (c) {
    const g = game();
    fixRandom(g, c[0]);
    const got = [];
    for (let ball = 1; ball <= 3; ball++) {
      assert.ok(g.sim.launch(0.3));
      got.push(g.st.tonight);
      if (ball < 3) { endBall(g); assert.strictEqual(g.st.ball, ball + 1); }
    }
    assert.deepStrictEqual(got, c[1], 'random ' + c[0]);
  });
  // and over many seeds, with a Ringmaster who is not up, 8 balls (extra balls) never repeat
  for (let seed = 1; seed <= 40; seed++) {
    const g = game(seed);
    let last = '';
    for (let n = 0; n < 6; n++) {
      g.st.ball = 1;
      g.st.extra = 1;
      g.sim.launch(0.3);
      assert.notStrictEqual(g.st.tonight, last, 'seed ' + seed + ' ball ' + n);
      last = g.st.tonight;
      endBall(g);
    }
  }
});

test('Tonight: Lion Tamer is not picked while the Ringmaster is up', function () {
  const g = game();
  ringUpState(g);
  fixRandom(g, 0);
  g.sim.launch(0.3);
  assert.strictEqual(g.st.tonight, 'drums', 'the first Act that is allowed');
  for (let seed = 1; seed <= 40; seed++) {
    const h = game(seed);
    ringUpState(h);
    h.sim.launch(0.3);
    assert.notStrictEqual(h.st.tonight, 'lion', 'seed ' + seed);
  }
});

test('Tonight: Lion Tamer is not picked while the Balloons are on their way back', function () {
  const g = game();
  backState(g);
  addBallAt(g, g.sim.lane.x, g.sim.lane.y);
  fixRandom(g, 0);
  assert.ok(g.sim.launch(0.3));
  assert.strictEqual(g.st.tonight, 'drums');
  const h = game(3);
  backState(h);
  addBallAt(h, h.sim.lane.x, h.sim.lane.y);
  h.sim.launch(0.3);
  assert.notStrictEqual(h.st.tonight, 'lion');
});

test('Tonight: it ends with tonightEnd when its time runs out, and the clock only runs while a ball is in play', function () {
  const g = game();
  launchAct(g, 'drums');
  frame(g);
  // the ball is back in the shooter lane: not in play, the clock stands still
  const b = ball0(g);
  for (let i = 0; i < 360; i++) { put(b, g.sim.lane.x, g.sim.lane.y, 0, 0); frame(g); }
  assert.strictEqual(g.st.tonight, 'drums');
  assert.ok(g.st.tonightT > g.sim.actDef.t - 0.1, 'tonightT ' + g.st.tonightT);
  // in play: it runs down and ends after actDef.t seconds
  quiet(b);
  const c0 = g.sim.clock();
  assert.ok(!idle(g, g.sim.actDef.t - 1, function () { return seen(g, 'tonightEnd'); }), 'ended early');
  assert.strictEqual(g.st.tonight, 'drums');
  assert.ok(g.st.tonightT > 0 && g.st.tonightT < 1.1, 'tonightT ' + g.st.tonightT);
  assert.ok(idle(g, 2, function () { return seen(g, 'tonightEnd'); }), 'never ended');
  const e = evs(g, 'tonightEnd');
  assert.strictEqual(e.length, 1);
  assert.strictEqual(e[0].v, 'drums', 'tonightEnd carries the kind');
  assert.ok(Math.abs(e[0].c - c0 - g.sim.actDef.t) < 0.1, 'ended after ' + (e[0].c - c0) + ' s of play');
  assert.strictEqual(g.st.tonight, null);
  assert.strictEqual(g.st.tonightT, 0);
  run(g, 0.5);
  assert.strictEqual(evs(g, 'tonightEnd').length, 1, 'only once');
});

test('Tonight: it ends with the ball (before the next ball starts), and the next ball gets a new Act', function () {
  const g = game();
  launchAct(g, 'wire');
  frame(g);
  const first = g.st.tonight;
  endBall(g);
  assert.strictEqual(evs(g, 'tonightEnd').length, 1);
  assert.strictEqual(evs(g, 'tonightEnd')[0].v, first);
  assert.strictEqual(g.st.tonight, null);
  assert.strictEqual(g.st.tonightT, 0);
  const names = g.log.map(function (e) { return e.t; });
  assert.ok(names.indexOf('bonus') < names.indexOf('tonightEnd'));
  assert.ok(names.indexOf('tonightEnd') < names.indexOf('drain'));
  assert.strictEqual(g.st.ball, 2);
  assert.strictEqual(g.st.tonight, null, 'nothing runs before the new ball is launched');
  run(g, 1);
  assert.strictEqual(g.st.tonight, null);
  g.sim.launch(0.3);
  frame(g);
  assert.strictEqual(evs(g, 'tonightStart').length, 2);
  assert.strictEqual(g.st.tonights, 2);
  assert.notStrictEqual(g.st.tonight, first);
});

test('Tonight: it ends with the last ball too (before the game is over)', function () {
  const g = game();
  g.st.ball = 3;
  launchAct(g, 'fire');
  endBall(g);
  assert.ok(g.st.over);
  const names = g.log.map(function (e) { return e.t; });
  assert.ok(names.indexOf('tonightEnd') >= 0 && names.indexOf('tonightEnd') < names.indexOf('over'));
  assert.strictEqual(g.st.tonight, null);
});

test('Tonight: a saved ball that is plunged again does not start another Act, and the Act goes on', function () {
  const g = game();
  launchAct(g, 'wire');
  run(g, 0.5);
  const t0 = g.st.tonightT;
  assert.ok(g.st.save > 0);
  lose(g);
  assert.ok(seen(g, 'save'), 'the ball saver gave the ball back');
  assert.strictEqual(g.st.tonight, 'wire', 'the Act is still on');
  assert.ok(g.sim.launch(0.3), 'plunged again');
  run(g, 0.2);
  assert.strictEqual(evs(g, 'tonightStart').length, 1);
  assert.strictEqual(g.st.tonights, 1);
  assert.strictEqual(g.st.tonight, 'wire');
  assert.ok(g.st.tonightT <= t0 && g.st.tonightT > t0 - 1, 'the clock was not reset: ' + g.st.tonightT + ' from ' + t0);
});

test('Tonight: the balls a multiball launches do not restart it (Juggling Act and Grand Finale)', function () {
  const g = game();
  launchAct(g, 'drums');
  run(g, 0.2);
  g.st.locks = 2;
  intoJuggler(g);
  assert.ok(seen(g, 'jugglingStart'));
  assert.ok(run(g, 6, function () { return g.st.queue === 0; }));
  assert.ok(evs(g, 'launch').length >= 3, 'the queued balls were launched');
  assert.strictEqual(evs(g, 'tonightStart').length, 1);
  assert.strictEqual(g.st.tonights, 1);
  assert.strictEqual(g.st.tonight, 'drums');
  assert.ok(g.st.tonightT > 0 && g.st.tonightT < g.sim.actDef.t);
  // a Grand Finale started from the Cannon, on another ball
  const h = game();
  launchAct(h, 'wire');
  run(h, 0.2);
  h.st.wizLit = true;
  intoCannon(h);
  assert.ok(seen(h, 'wizardStart'));
  assert.ok(run(h, 6, function () { return h.st.queue === 0; }));
  assert.strictEqual(evs(h, 'tonightStart').length, 1);
  assert.strictEqual(h.st.tonight, 'wire', 'the Act goes on in the Finale');
});

test('Tonight: an extra ball is a new ball: it gets a new Act', function () {
  const g = game();
  launchAct(g, 'wire');
  const first = g.st.tonight;
  g.st.extra = 1;
  endBall(g);
  assert.ok(seen(g, 'shootAgain'));
  assert.strictEqual(g.st.ball, 1, 'the same ball number again');
  assert.strictEqual(evs(g, 'tonightEnd').length, 1);
  assert.strictEqual(g.st.tonight, null);
  g.sim.launch(0.3);
  frame(g);
  assert.strictEqual(evs(g, 'tonightStart').length, 2);
  assert.notStrictEqual(g.st.tonight, first);
  assert.strictEqual(g.st.tonights, 2);
});

/* --- Lion Tamer --- */

test('Tonight: Lion Tamer sweeps the Balloons away quietly and brings the Ringmaster up', function () {
  const g = game();
  g.st.balloons[0] = true; g.sim.balloons[0].off = true;       // one is already gone
  launchAct(g, 'lion');
  frame(g);
  assert.strictEqual(g.st.tonight, 'lion');
  assert.deepStrictEqual(plain(g.st.balloons), [true, true, true]);
  assert.ok(g.sim.balloons.every(function (c) { return c.off; }));
  assert.ok(!seen(g, 'balloon'), 'no balloon events');
  assert.strictEqual(g.st.score, 0, 'no points');
  assert.strictEqual(g.st.lit, 0, 'no balloons letter');
  assert.strictEqual(g.st.acts, 0);
  assert.strictEqual(g.st.ringUp, true);
  assert.strictEqual(g.sim.ring.off, false);
  assert.strictEqual(g.st.ringHits, 0);
  assert.strictEqual(evs(g, 'ringUp').length, 1);
  const names = g.log.map(function (e) { return e.t; });
  assert.ok(names.indexOf('tonightStart') < names.indexOf('ringUp'));
});

test('Tonight: Lion Tamer: the Ringmaster\'s hits pay AW.ring x2, and beating him works as usual', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'lion');
  frame(g);
  quiet(ball0(g));
  forcePrize(g, 'saver');
  let before = g.st.score;
  assert.strictEqual(hitRing(g, 300), 1);
  assert.strictEqual(g.st.score - before, 2 * A.ring);
  before = g.st.score;
  hitRing(g, 300);
  assert.strictEqual(g.st.score - before, 2 * A.ring);
  before = g.st.score;
  hitRing(g, 300);
  assert.strictEqual(g.st.score - before, 2 * A.ring + A.beaten + A.letter, 'the beating hit pays x2 too; beaten is not doubled');
  assert.strictEqual(evs(g, 'ringBeaten').length, 1);
  assert.strictEqual(g.st.beaten, 1);
  assert.strictEqual(g.st.ringUp, false);
  assert.strictEqual(evs(g, 'prize').length, 1, 'the Prize Wheel spins');
  assert.strictEqual(evs(g, 'prize')[0].v, 'saver');
  assert.strictEqual(g.st.letters[2], true, 'the R is lit');
  assert.strictEqual(evs(g, 'letter')[0].v, 2);
  // the Balloons come back
  assert.ok(run(g, 1, function () { return seen(g, 'balloonsBack'); }), 'the Balloons are back');
  assert.ok(g.sim.balloons.every(function (c) { return !c.off; }));
  assert.deepStrictEqual(plain(g.st.balloons), [false, false, false]);
});

test('Tonight: Lion Tamer: after the Ringmaster is beaten the balloons letter can still be won', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'lion');
  frame(g);
  quiet(ball0(g));
  forcePrize(g, 'saver');
  beatRing(g);
  run(g, 1, function () { return seen(g, 'balloonsBack'); });
  quiet(ball0(g));
  assert.strictEqual(g.st.letters[4], false);
  const before = g.st.score;
  popAllBalloons(g);
  assert.strictEqual(evs(g, 'balloon').length, 3, 'three real Balloons now');
  assert.strictEqual(g.st.letters[4], true);
  assert.strictEqual(g.st.lit, 2, 'R and U');
  assert.strictEqual(g.st.score - before, 3 * A.balloon + A.letter * 2);
  assert.strictEqual(g.st.ringUp, true, 'and the Ringmaster is up again');
  assert.strictEqual(evs(g, 'ringUp').length, 2);
  assert.strictEqual(g.st.tonight, 'lion', 'still Lion Tamer');
  const b2 = g.st.score;
  hitRing(g, 300);
  assert.strictEqual(g.st.score - b2, 2 * A.ring);
});

test('Tonight: Lion Tamer ends with its time: the Ringmaster stays up, his hits pay AW.ring again, and he can still be beaten', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'lion');
  frame(g);
  quiet(ball0(g));
  assert.ok(idle(g, g.sim.actDef.t + 1, function () { return seen(g, 'tonightEnd'); }));
  assert.strictEqual(evs(g, 'tonightEnd')[0].v, 'lion');
  assert.strictEqual(g.st.ringUp, true);
  assert.ok(g.sim.balloons.every(function (c) { return c.off; }));
  let before = g.st.score;
  hitRing(g, 300);
  assert.strictEqual(g.st.score - before, A.ring, 'x1 now');
  forcePrize(g, 'saver');
  hitRing(g, 300);
  hitRing(g, 300);
  assert.strictEqual(g.st.beaten, 1);
  assert.ok(run(g, 1, function () { return seen(g, 'balloonsBack'); }), 'nothing is stuck: the Balloons come back');
});

test('Tonight: Lion Tamer, with the ball lost: the next ball starts with the Ringmaster still up (no stuck state)', function () {
  const g = game();
  launchAct(g, 'lion');
  frame(g);
  endBall(g);
  assert.strictEqual(g.st.ball, 2);
  assert.strictEqual(g.st.ringUp, true);
  assert.strictEqual(g.sim.ring.off, false);
  forcePrize(g, 'saver');
  beatRing(g);
  assert.strictEqual(g.st.beaten, 1);
  assert.ok(run(g, 1, function () { return seen(g, 'balloonsBack'); }));
});

/* --- Drum Roll --- */

test('Tonight: Drum Roll: the Drums pay AW.bumper x actDef.drums, the Carousel AW.carousel x actDef.drums', function () {
  const g = game();
  const A = g.sim.awards, d = g.sim.actDef.drums;
  launchAct(g, 'drums');
  frame(g);
  const b = ball0(g), c = g.sim.bumpers[0];
  put(b, c.x, c.y + c.r + 9.5, 0, -300);
  b.hold = 0;
  const before = g.st.score;
  assert.ok(run(g, 0.2, function () { return seen(g, 'bumper'); }));
  assert.strictEqual(g.st.score - before, A.bumper * d);
  assert.strictEqual(g.st.bumps, 1);
  quiet(b);
  const car = g.sim.carousel, from = g.st.score;
  for (let i = 0; i < Math.round(1.5 / DT); i++) { put(b, car.x, car.y - 28, 0, 0); frame(g); }
  assert.ok(g.st.rides >= 1);
  assert.strictEqual(g.st.score - from, A.carousel * d * g.st.rides);
  // other scores are not multiplied
  quiet(b);
  const t0 = g.st.score;
  rollTop(g, 0);
  assert.strictEqual(g.st.score - t0, A.topLane);
});

test('Tonight: Drum Roll is over when the Act is: the Drums pay AW.bumper again', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'drums');
  frame(g);
  quiet(ball0(g));
  assert.ok(idle(g, g.sim.actDef.t + 1, function () { return seen(g, 'tonightEnd'); }));
  const c = g.sim.bumpers[1], b = ball0(g);
  put(b, c.x, c.y + c.r + 9.5, 0, -300);
  const before = g.st.score;
  assert.ok(run(g, 0.2, function () { return evs(g, 'bumper').length > 0; }));
  assert.strictEqual(g.st.score - before, A.bumper);
});

test('Tonight: Drum Roll is multiplied by scoreX once: bonus multiplier, multiball, Spotlight and Grand Finale', function () {
  const A = game().sim.awards, d = game().sim.actDef.drums;
  function bump(setup) {
    const g = game();
    launchAct(g, 'drums');
    frame(g);
    quiet(ball0(g));
    setup(g);
    const c = g.sim.bumpers[0], b = ball0(g);
    put(b, c.x, c.y + c.r + 9.5, 0, -300);
    const before = g.st.score;
    assert.ok(run(g, 0.2, function () { return seen(g, 'bumper'); }));
    return g.st.score - before;
  }
  assert.strictEqual(bump(function (g) { g.st.mult = 3; }), A.bumper * d * 3, 'bonus multiplier x3');
  assert.strictEqual(bump(function (g) { g.st.spot = 10; }), A.bumper * d * 2, 'Spotlight x2');
  assert.strictEqual(bump(function (g) { g.st.mult = 2; g.st.spot = 10; }), A.bumper * d * 2 * 2, 'bonus multiplier x2 and Spotlight');
  assert.strictEqual(bump(function (g) { multiball(g); }), A.bumper * d * 2, 'multiball x2');
  assert.strictEqual(bump(function (g) { multiball(g); g.st.spot = 10; g.st.mult = 2; }), A.bumper * d * 2 * 2, 'multiball and Spotlight do not stack');
  assert.strictEqual(bump(function (g) { multiball(g); g.st.wiz = { t: 30, jack: 0 }; g.st.spot = 10; }), A.bumper * d * 3, 'Grand Finale x3');
});

/* --- High Wire --- */

test('Tonight: High Wire: every ramp is a Catch, the first one counts as chain 2', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'wire');
  frame(g);
  g.st.tonightT = 100;                  // so a slow test does not run the Act out
  const before = g.st.score;
  doRamp(g);
  const c = evs(g, 'catch');
  assert.strictEqual(c.length, 1, 'the first ramp is a Catch');
  assert.strictEqual(c[0].v, 2, 'chain 2');
  assert.strictEqual(g.st.chain, 2);
  assert.strictEqual(g.st.catches, 1);
  assert.strictEqual(g.st.letters[3], true, 'the trapeze letter');
  assert.strictEqual(g.st.score - before, A.ramp + A.catch * 1 + A.letter * 1);
  assert.strictEqual(evs(g, 'trapeze')[0].v, 1);
  assert.strictEqual(g.st.spot, 0);
});

test('Tonight: High Wire does not need the ramps to be close together', function () {
  const g = game();
  launchAct(g, 'wire');
  frame(g);
  g.st.tonightT = 100;
  doRamp(g);
  idle(g, g.sim.trapDef.t + 5);
  const n = evs(g, 'catch').length;
  doRamp(g);
  assert.ok(g.st.tonight === 'wire', 'still on');
  assert.strictEqual(evs(g, 'catch').length, n + 1, 'a late ramp is a Catch too');
});

test('Tonight: High Wire followed by a Triple: the chain reaches 3 on the second ramp, which starts Spotlight and ends the chain', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'wire');
  frame(g);
  g.st.tonightT = 100;
  doRamp(g);
  assert.strictEqual(g.st.spot, 0);
  const before = g.st.score;
  doRamp(g);
  assert.strictEqual(evs(g, 'catch')[1].v, 3, 'chain 3');
  assert.strictEqual(evs(g, 'spotStart').length, 1, 'Spotlight starts');
  assert.ok(g.st.spot > 0);
  assert.strictEqual(g.st.chain, 0);
  assert.strictEqual(g.st.score - before, A.ramp + A.catch * 2);
  // the next ramp starts again at chain 2
  doRamp(g);
  assert.strictEqual(evs(g, 'catch')[2].v, 2);
  assert.strictEqual(g.st.chain, 2);
});

test('Tonight: after High Wire ends the ramps are normal again', function () {
  const g = game();
  launchAct(g, 'wire');
  frame(g);
  quiet(ball0(g));
  assert.ok(idle(g, g.sim.actDef.t + 1, function () { return seen(g, 'tonightEnd'); }));
  doRamp(g);
  assert.ok(!seen(g, 'catch'), 'a lone ramp is no Catch');
  assert.strictEqual(g.st.chain, 1);
});

/* --- Ring of Fire --- */

test('Tonight: Ring of Fire: every Hoop pays as the flaming one, lights the cannon letter once and gives no prize', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'fire');
  frame(g);
  g.st.tonightT = 100;
  g.st.flame = 1;
  const prizes = plain(g.st.hoopPrize);
  let before = g.st.score;
  flyTo(g, 0);
  assert.strictEqual(g.st.score - before, A.flaming + A.letter, 'flaming, and the C');
  assert.strictEqual(g.st.letters[0], true);
  assert.strictEqual(g.st.flame, 1, 'the real fire only moves when the real flaming Hoop is hit');
  before = g.st.score;
  flyTo(g, 2);
  assert.strictEqual(g.st.score - before, A.flaming, 'a letter already lit: no new letter');
  assert.strictEqual(g.st.flame, 1);
  assert.ok(!seen(g, 'hoop') && !seen(g, 'hoopPrize'));
  assert.strictEqual(g.st.hoopPrizes, 0);
  assert.deepStrictEqual(plain(g.st.hoopPrize), prizes);
  assert.strictEqual(g.st.flames, 2);
  assert.strictEqual(g.st.hoops, 2);
  assert.strictEqual(evs(g, 'flaming').length, 2);
  assert.strictEqual(evs(g, 'letter').length, 1);
  // the real flaming Hoop: it moves now (the Hat Trick's wheel is forced to points)
  forcePrize(g, 'points');
  flyTo(g, 1);
  assert.notStrictEqual(g.st.flame, 1);
  assert.strictEqual(g.st.hats, 1, 'all three Hoops: a Hat Trick');
  assert.strictEqual(g.st.acts, 3);
});

test('Tonight: Ring of Fire pays flaming after flaming, and Hoop prizes are back when it is over', function () {
  const g = game();
  launchAct(g, 'fire');
  frame(g);
  quiet(ball0(g));
  g.st.flame = 1;
  assert.ok(idle(g, g.sim.actDef.t + 1, function () { return seen(g, 'tonightEnd'); }));
  const before = plain(g.st.hoopPrize);
  const from = flyTo(g, 0);
  assert.ok(seen(g, 'hoop', from) && !seen(g, 'flaming', from));
  assert.strictEqual(evs(g, 'hoopPrize', from)[0].v, before[0]);
});

test('Tonight: Ring of Fire during a multiball: a jackpot and the flaming pay (x2) for every Hoop', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'fire');
  frame(g);
  g.st.tonightT = 100;
  quiet(ball0(g));
  multiball(g);
  g.st.flame = 1;
  const before = g.st.score;
  flyTo(g, 0);
  assert.strictEqual(evs(g, 'jackpot').length, 1);
  assert.ok(seen(g, 'flaming') && !seen(g, 'hoop') && !seen(g, 'hoopPrize'));
  assert.strictEqual(g.st.score - before, 2 * (A.jackpot + A.flaming + A.letter));
  assert.strictEqual(g.st.flame, 1, 'the real fire stays');
  flyTo(g, 2);
  assert.strictEqual(evs(g, 'jackpot').length, 2);
  assert.strictEqual(g.st.jackpots, 2);
  assert.strictEqual(g.st.tonight, 'fire');
});

/* --- the Grand Finale --- */

test('Tonight: an Act running when the Grand Finale starts goes on, and ends with the ball together with the Finale', function () {
  const g = game();
  launchAct(g, 'drums');
  frame(g);
  g.st.wizLit = true;
  setLetters(g, 6);
  intoCannon(g);
  assert.ok(seen(g, 'wizardStart'));
  assert.strictEqual(g.st.tonight, 'drums');
  // Drum Roll x the Finale's x3
  const A = g.sim.awards, d = g.sim.actDef.drums;
  const c = g.sim.bumpers[0], b = ball0(g);
  g.st.cannon = null;
  put(b, c.x, c.y + c.r + 9.5, 0, -300);
  b.hold = 0; b.hole = null;
  const before = g.st.score;
  assert.ok(run(g, 0.2, function () { return seen(g, 'bumper'); }));
  assert.strictEqual(g.st.score - before, A.bumper * d * 3);
  // the Finale and the Act end with the ball
  g.sim.balls.length = 0;
  g.st.queue = 0;
  g.st.mb = false;
  g.st.save = 0;
  frame(g);
  const names = g.log.map(function (e) { return e.t; });
  assert.ok(names.indexOf('wizardEnd') >= 0 && names.indexOf('tonightEnd') >= 0);
  assert.ok(names.indexOf('wizardEnd') < names.indexOf('tonightEnd'));
  assert.strictEqual(g.st.wiz, null);
  assert.strictEqual(g.st.tonight, null);
});

test('Tonight: Ring of Fire in the Grand Finale: every Hoop is a super jackpot and flaming, with no prize and no letter', function () {
  const g = game();
  const A = g.sim.awards;
  launchAct(g, 'fire');
  frame(g);
  g.st.tonightT = 100;
  quiet(ball0(g));
  multiball(g);
  g.st.wiz = { t: 40, jack: 0 };
  g.st.flame = 1;
  const prizes = plain(g.st.hoopPrize);
  const before = g.st.score;
  flyTo(g, 0);
  assert.strictEqual(evs(g, 'superJackpot').length, 1);
  assert.ok(seen(g, 'flaming') && !seen(g, 'hoop') && !seen(g, 'hoopPrize'));
  assert.strictEqual(g.st.score - before, 3 * (A.superJackpot + A.flaming), 'x3, and no letter in the Finale');
  assert.strictEqual(g.st.lit, 0);
  assert.strictEqual(g.st.hoopPrizes, 0);
  assert.deepStrictEqual(plain(g.st.hoopPrize), prizes);
  assert.strictEqual(g.st.hat[0], true);
});

test('Tonight: Lion Tamer in the Grand Finale pops the Balloons quietly (no points, no letter) and the Ringmaster comes up', function () {
  const g = game();
  g.st.wiz = { t: 40, jack: 0 };
  g.st.mb = true;
  launchAct(g, 'lion');
  frame(g);
  assert.strictEqual(g.st.tonight, 'lion');
  assert.ok(!seen(g, 'balloon'));
  assert.strictEqual(g.st.score, 0);
  assert.strictEqual(g.st.ringUp, true);
  const before = g.st.score;
  hitRing(g, 300);
  assert.strictEqual(g.st.score - before, 3 * 2 * g.sim.awards.ring, 'x3 Finale and x2 Lion Tamer');
});

/* ---------- determinism and soak ---------- */

// A random-flipping bot with a random plunger, on the vm-loaded sim. Checks the invariants as it goes.
function bot(seed, maxSecs) {
  const sim = loadBT(seed);
  const r = load.mulberry32(seed * 7919 + 1);
  sim.newGame();
  const counts = {};
  const problems = [];
  let t = 0, lastScore = 0;
  const next = [0, 0];
  const still = new Map();
  function problem(msg) { if (problems.length < 5) problems.push(msg + ' (t ' + t.toFixed(1) + ')'); }
  while (!sim.st.over && t < maxSecs) {
    if (sim.inLane()) sim.launch(r());
    for (let k = 0; k < 2; k++) {
      if (t >= next[k]) {
        const on = !sim.flippers[k].pressed;
        sim.setFlipper(k, on);
        next[k] = t + (on ? 0.08 + r() * 0.15 : 0.1 + r() * 0.5);
      }
    }
    sim.step(1 / 30);
    t += 1 / 30;
    for (let i = 0; i < sim.events.length; i++) counts[sim.events[i].t] = (counts[sim.events[i].t] || 0) + 1;
    sim.events.length = 0;
    const st = sim.st;
    if (!Number.isFinite(st.score)) problem('score is not finite');
    if (st.score < lastScore) problem('score went down from ' + lastScore + ' to ' + st.score);
    lastScore = st.score;
    if (st.lit !== st.letters.filter(Boolean).length) problem('st.lit ' + st.lit + ' != letters ' + JSON.stringify(st.letters));
    if (!allDifferent(Array.prototype.slice.call(st.hoopPrize))) problem('Hoop prizes ' + JSON.stringify(st.hoopPrize));
    if (st.hat.length !== 3 || st.hat.every(Boolean)) problem('st.hat ' + JSON.stringify(st.hat));
    if (st.tonight === null ? st.tonightT !== 0 : !(sim.actDef.kinds.indexOf(st.tonight) >= 0 && st.tonightT > 0 && st.tonightT <= sim.actDef.t)) problem('Tonight ' + st.tonight + ' ' + st.tonightT);
    for (let i = 0; i < sim.balls.length; i++) {
      const b = sim.balls[i];
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.vx) || !Number.isFinite(b.vy)) problem('ball is not finite');
      if (b.x < 0 || b.x > 400 || b.y < -35 || b.y > 750) problem('ball outside the table at ' + Math.round(b.x) + ',' + Math.round(b.y));
      const s = Math.abs(b.vx) + Math.abs(b.vy);
      if (b.x <= 360 && !(b.hold > 0) && !b.hole && b.rp < 0 && !b.fly && s < 10) {
        const n = (still.get(b) || 0) + 1 / 30;
        still.set(b, n);
        if (n > 6) { problem('a ball sat still at ' + Math.round(b.x) + ',' + Math.round(b.y)); still.set(b, -1e9); }
      } else still.set(b, 0);
    }
  }
  return { score: sim.st.score, secs: t, over: sim.st.over, counts: counts, problems: problems, ball: sim.st.ball };
}

test('determinism: the same seed and the same inputs give the same game', function () {
  const a = bot(7, 1200), b = bot(7, 1200);
  assert.strictEqual(a.score, b.score);
  assert.strictEqual(a.secs, b.secs);
  assert.deepStrictEqual(a.counts, b.counts);
  const c = bot(8, 1200);
  assert.ok(c.score !== a.score || c.secs !== a.secs, 'a different seed plays a different game');
});

const SOAK_GAMES = 30;
const WANT = ['bumper', 'launch', 'flip', 'topLane', 'bigLetter', 'lane', 'ramp', 'trapeze', 'hole', 'lock', 'kickout', 'carousel', 'wall', 'sling', 'drain', 'bonus', 'over', 'match',
  'balloon', 'ringUp', 'ringHit', 'ringBeaten', 'prize', 'loaded', 'fire', 'hoop', 'hoopPrize', 'tonightStart', 'tonightEnd', 'flaming', 'bigDone', 'jugglingStart', 'wizardLit', 'wizardStart', 'wizardEnd', 'spotStart', 'extraBall', 'shootAgain', 'net'];
const soakTotals = {};

test('soak: ' + SOAK_GAMES + ' random-flipping games: no NaN, nothing out of bounds, no stuck ball, every game ends', function () {
  let scored = 0;
  const bad = [];
  for (let i = 0; i < SOAK_GAMES; i++) {
    const seed = 3000 + i;
    const r = bot(seed, 1200);
    if (r.problems.length) bad.push('seed ' + seed + ': ' + r.problems.join('; '));
    if (!(r.over && r.secs < 1200)) bad.push('seed ' + seed + ' is stuck: not over after ' + Math.round(r.secs) + ' s');
    if (r.score > 0) scored++;
    Object.keys(r.counts).forEach(function (k) { soakTotals[k] = (soakTotals[k] || 0) + r.counts[k]; });
  }
  assert.deepStrictEqual(bad, []);
  assert.ok(scored >= SOAK_GAMES * 0.9, 'only ' + scored + ' of ' + SOAK_GAMES + ' games scored');
});

test('soak: over all the games every main event happened at least once', function () {
  assert.ok(Object.keys(soakTotals).length > 0, 'the soak test has not run');
  assert.strictEqual(soakTotals.wizardStart, soakTotals.wizardEnd, 'every Grand Finale ends');
  const missing = WANT.filter(function (k) { return !soakTotals[k]; });
  assert.deepStrictEqual(missing, [], 'never seen in the soak: ' + missing.join(', ') + ' (totals ' + JSON.stringify(soakTotals) + ')');
  if (process.env.SOAK_TOTALS) console.log(JSON.stringify(soakTotals));
});
