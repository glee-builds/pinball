'use strict';
/*
 * Fossil Canyon (tables/canyon/sim.js on shared/engine.js): every rule in the sim.js header.
 * Like the Comet tests, a situation is set up by placing the ball, giving it a velocity or
 * setting state, then stepping and reading sim.events and sim.st.
 *
 *   node --test test/canyon.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const load = require('./helpers/load');

const loadCanyon = load.makeCanyonLoader();
const DT = 1 / 120;

/* ---------- harness ---------- */

function game(seed) {
  const sim = loadCanyon(seed || 1);
  const g = { sim: sim, st: sim.st, ctx: loadCanyon.context, log: [] };
  sim.newGame();
  return g;
}

function frame(g) {
  const sim = g.sim;
  sim.step(DT);
  for (let i = 0; i < sim.events.length; i++) {
    const e = sim.events[i];
    g.log.push({ t: e.t, v: e.v, x: e.x, y: e.y, c: sim.clock() });
  }
  sim.events.length = 0;
}

function run(g, secs, until) {
  const n = Math.round(secs / DT);
  for (let i = 0; i < n; i++) {
    frame(g);
    if (until && until()) return true;
  }
  return false;
}

// Like run, but every free ball that is not in the shooter lane is put back at a quiet spot
// before each frame, so it scores nothing and a long wait does not lose the ball.
function park(g) {
  let i = 0;
  g.sim.balls.forEach(function (b) {
    if (b.hold > 0 || b.rp >= 0 || b.x > 360) return;
    b.x = 200 + 22 * i++; b.y = 430; b.vx = 0; b.vy = 0;
  });
}
function idle(g, secs, until) {
  const n = Math.round(secs / DT);
  for (let i = 0; i < n; i++) {
    park(g);
    frame(g);
    if (until && until()) return true;
  }
  return false;
}

function evs(g, name, from) { return g.log.slice(from || 0).filter(function (e) { return e.t === name; }); }
function seen(g, name, from) { return evs(g, name, from).length > 0; }
function names(g) { return g.log.map(function (e) { return e.t; }); }
function put(b, x, y, vx, vy) { b.x = x; b.y = y; b.vx = vx || 0; b.vy = vy || 0; }
// arrays made inside the vm context have another Array prototype; compare plain copies
function plain(x) { return JSON.parse(JSON.stringify(x)); }
function ball0(g) { return g.sim.balls[0]; }
// Sends ball b off the bottom so it is lost on the next frame.
function lose(g, b) { put(b || ball0(g), 200, 800); frame(g); }

const AX = { x: -0.1275, y: -0.9918 };   // up the Rock Layers lane

// Knocks Rock Layer k down with a ball coming up the lane at it.
function hitLayer(g, k) {
  const c = g.sim.layers[k], b = ball0(g);
  put(b, c.x - AX.x * 14, c.y - AX.y * 14, AX.x * 350, AX.y * 350);
  assert.ok(run(g, 0.3, function () { return g.st.layers[k]; }), 'layer ' + k + ' did not fall');
}
function dropAllLayers(g) { for (let k = 0; k < 3; k++) hitLayer(g, k); }

// Drops the ball slowly into the Dig Pit and steps until the capture is reported.
function intoPit(g) {
  const p = g.sim.pit, from = g.log.length;
  if (ball0(g).ign > 0) idle(g, 0.7);            // a ball just kicked out of a hole is ignored for a while
  put(ball0(g), p.x, p.y - 5, 0, 60);
  assert.ok(run(g, 0.2, function () { return seen(g, 'pit', from); }), 'no pit capture');
  return evs(g, 'pit', from)[0];
}
// One bone, start to finish: layers, pit, wait for the layers to stand up again.
function boneCycle(g) {
  if (!g.st.pitLit) dropAllLayers(g);
  const p = intoPit(g);
  assert.strictEqual(p.v, 'bone');
  assert.ok(idle(g, 8, function () { return !g.st.pitLit && !g.st.layers[0]; }), 'layers did not stand up');
}

function hitSkull(g, vy, b) {
  const c = g.sim.skull, from = g.log.length;
  put(b || ball0(g), c.x, c.y - 33.5, 0, vy);
  run(g, 0.05);
  return from;
}

function hitPtero(g, b) {
  const p = g.sim.ptero, from = g.log.length;
  put(b || ball0(g), p.x, p.y + 20.5, 0, -400);
  run(g, 0.05);
  return from;
}

// Makes the next egg the given kind: stubs Math.random in the sim's own context.
function forceEgg(g, kind, used) {
  const st = g.st;
  const list = g.sim.eggs.filter(function (k) {
    if (k === 'extra') return !used && !st.extraLit;
    if (k === 'layer') return !st.pitLit;
    if (k === 'kick') return !st.kick;
    return true;
  });
  const i = list.indexOf(kind);
  assert.ok(i >= 0, kind + ' is not available in this state');
  g.ctx.__fixed = (i + 0.5) / list.length;
  vm.runInContext('Math.random = function () { return __fixed; };', g.ctx);
}

function lastEgg(g, from) { const e = evs(g, 'egg', from); return e.length ? e[e.length - 1].v : null; }

/* ---------- Dig ---------- */

test('Dig: three Rock Layers down light the pit and emit layersDown', function () {
  const g = game();
  assert.strictEqual(g.st.pitLit, false);
  hitLayer(g, 0);
  hitLayer(g, 1);
  assert.ok(!seen(g, 'layersDown'));
  assert.strictEqual(g.st.pitLit, false);
  hitLayer(g, 2);
  assert.deepStrictEqual(evs(g, 'layer').map(function (e) { return e.v; }), [0, 1, 2]);
  assert.strictEqual(evs(g, 'layersDown').length, 1);
  assert.strictEqual(g.st.pitLit, true);
  assert.deepStrictEqual(plain(g.st.layers), [true, true, true]);
  assert.ok(g.sim.segs.filter(function (s) { return s.drop !== undefined; }).every(function (s) { return s.off; }), 'fallen layers do not collide');
  assert.ok(g.st.score >= 3 * g.sim.awards.layer);
});

test('Dig: a Rock Layer hit too softly does not fall', function () {
  const g = game();
  const c = g.sim.layers[0], b = ball0(g);
  put(b, c.x - AX.x * 10.5, c.y - AX.y * 10.5, AX.x * 40, AX.y * 40);
  run(g, 0.05);
  assert.strictEqual(g.st.layers[0], false);
  assert.ok(!seen(g, 'layer'));
});

test('Dig: a pit capture with the pit lit gives a bone, then the layers stand back up', function () {
  const g = game();
  dropAllLayers(g);
  const before = g.st.score;
  const from = g.log.length;
  const p = intoPit(g);
  assert.strictEqual(p.v, 'bone');
  assert.strictEqual(evs(g, 'bone', from)[0].v, 1);
  assert.strictEqual(g.st.bones, 1);
  assert.strictEqual(g.st.score - before, g.sim.awards.bone * 1);
  assert.ok(seen(g, 'hole'));
  // the ball is held in the pit first, so the layers stay down
  run(g, 0.5);
  assert.ok(!seen(g, 'layersUp', from), 'layers up while the ball is still in the pit');
  assert.ok(ball0(g).hole);
  assert.ok(idle(g, 6, function () { return seen(g, 'layersUp', from); }), 'layersUp never came');
  assert.deepStrictEqual(plain(g.st.layers), [false, false, false]);
  assert.strictEqual(g.st.pitLit, false);
  assert.ok(g.sim.segs.filter(function (s) { return s.drop !== undefined; }).every(function (s) { return !s.off; }));
  assert.strictEqual(evs(g, 'layersUp').length, 1);
});

test('Dig: a pit capture without the lit pit is empty and pays awards.pit', function () {
  const g = game();
  const before = g.st.score;
  const p = intoPit(g);
  assert.strictEqual(p.v, 'empty');
  assert.strictEqual(g.st.bones, 0);
  assert.strictEqual(g.st.score - before, g.sim.awards.pit);
  assert.ok(!seen(g, 'bone'));
});

test('Dig: the bone award grows with the bone number', function () {
  const g = game();
  g.st.bones = 1;
  dropAllLayers(g);
  const before = g.st.score;
  intoPit(g);
  assert.strictEqual(g.st.bones, 2);
  assert.strictEqual(g.st.score - before, g.sim.awards.bone * 2);
});

test('Dig: the pit kicks the ball out after its hold time', function () {
  const g = game();
  intoPit(g);
  const c0 = evs(g, 'hole')[0].c;
  assert.ok(run(g, 3, function () { return seen(g, 'kickout'); }));
  assert.ok(Math.abs(evs(g, 'kickout')[0].c - c0 - g.sim.pit.hold) < 0.05);
});

/* ---------- skeleton and Stampede ---------- */

test('five bones give skeleton and light Stampede', function () {
  const g = game();
  g.st.bones = 4;
  dropAllLayers(g);
  const before = g.st.score;
  const from = g.log.length;
  intoPit(g);
  assert.strictEqual(g.st.bones, 5);
  assert.strictEqual(evs(g, 'skeleton', from)[0].v, 1);
  assert.ok(seen(g, 'wizardLit', from));
  assert.strictEqual(g.st.skeletons, 1);
  assert.strictEqual(g.st.wizLit, true);
  assert.strictEqual(g.st.score - before, g.sim.awards.bone * 5 + g.sim.awards.skeleton);
  assert.strictEqual(g.sim.bones.length, 5);
});

// Stampede lit, the ball dropped in the pit.
function startStampede(g) {
  g.st.wizLit = true;
  const from = g.log.length;
  const p = intoPit(g);
  return { from: from, pit: p };
}

test('Stampede: a pit capture with it lit starts it: three balls, bones back to 0, ball saver', function () {
  const g = game();
  g.st.bones = 5;
  const s = startStampede(g);
  assert.strictEqual(s.pit.v, 'wizard');
  assert.ok(seen(g, 'wizardStart', s.from));
  assert.ok(g.st.wiz, 'st.wiz set');
  assert.strictEqual(g.st.wiz.t > 39 && g.st.wiz.t <= 40, true);
  assert.strictEqual(g.st.bones, 0);
  assert.strictEqual(g.st.wizLit, false);
  assert.strictEqual(g.st.mb, true);
  assert.strictEqual(g.st.mode, 'wizard');
  assert.strictEqual(g.st.queue + g.sim.balls.length, 3, 'two balls to come, one in the pit');
  assert.ok(g.st.save >= g.sim.wizDef.save - 0.5, 'saver ' + g.st.save);
  assert.ok(!seen(g, 'bone', s.from), 'the Stampede capture is not a bone');
  // the two queued balls arrive; with the one in the pit that is three
  assert.ok(run(g, 6, function () { return g.st.queue === 0; }), 'balls never arrived');
  assert.strictEqual(g.sim.balls.length, 3);
  assert.strictEqual(evs(g, 'launch', s.from).length, 2);
});

test('Stampede: Old Rex pays a super jackpot and everything scores x3 (x2 for multiball)', function () {
  const g = game();
  g.st.bones = 5;
  startStampede(g);
  idle(g, 6, function () { return g.st.queue === 0; });
  idle(g, 1);
  assert.strictEqual(g.sim.balls.length, 3);
  const b = g.sim.balls.find(function (q) { return q.hold <= 0 && q.rp < 0; });
  const before = g.st.score, from = g.log.length;
  hitSkull(g, 400, b);
  const sj = evs(g, 'superJackpot', from);
  assert.strictEqual(sj.length, 1);
  assert.strictEqual(sj[0].v, 1);
  assert.strictEqual(g.st.wiz.jack, 1);
  assert.strictEqual(g.st.score - before, (g.sim.awards.skull + g.sim.awards.superJackpot) * 6);
  assert.strictEqual(g.st.rexHits, 0, 'no wake-up hits while a multiball runs');
});

test('Stampede: ends after wizDef.t seconds of live play with wizardEnd', function () {
  const g = game();
  g.st.bones = 5;
  const s = startStampede(g);
  idle(g, 5, function () { return g.st.queue === 0; });
  const t0 = g.sim.clock();
  idle(g, g.sim.wizDef.t - 4);
  assert.ok(g.st.wiz, 'still running before the time is up');
  assert.ok(!seen(g, 'wizardEnd', s.from));
  assert.ok(idle(g, 10, function () { return seen(g, 'wizardEnd', s.from); }), 'wizardEnd never came');
  assert.ok(g.sim.clock() - t0 >= g.sim.wizDef.t - 5, 'ended early');
  assert.strictEqual(g.st.wiz, null);
  assert.strictEqual(g.st.wizards, 1);
  assert.strictEqual(evs(g, 'wizardEnd')[0].v, 0, 'no super jackpots in this run');
});

test('Stampede: the clock only runs while a ball is in play, not while one waits in the lane', function () {
  const g = game();
  g.st.wiz = { t: 5, jack: 0 };
  // the only ball rests in the shooter lane
  run(g, 2);
  assert.ok(Math.abs(g.st.wiz.t - 5) < 0.01, 'clock ran with the ball in the lane: ' + g.st.wiz.t);
  put(ball0(g), 200, 430);
  idle(g, 1);
  assert.ok(g.st.wiz.t < 4.2);
});

/* ---------- Old Rex ---------- */

test('Old Rex: a hit counts down the hits needed, a soft hit (under 90) does not count', function () {
  const g = game();
  assert.strictEqual(g.st.rexNeed, 3);
  const before = g.st.score;
  let from = hitSkull(g, 400);
  assert.strictEqual(g.st.rexHits, 1);
  assert.strictEqual(evs(g, 'skull', from)[0].v, 2);
  assert.strictEqual(g.st.score - before, g.sim.awards.skull);
  from = hitSkull(g, 60);
  assert.strictEqual(g.st.rexHits, 1, 'a soft hit does not count');
  assert.ok(!seen(g, 'skull', from));
  from = hitSkull(g, 400);
  assert.strictEqual(g.st.rexHits, 2);
  assert.strictEqual(evs(g, 'skull', from)[0].v, 1);
});

test('Old Rex: reaching rexNeed starts Rex Rampage: a second ball, saver, rexNeed up by one', function () {
  const g = game();
  const from = g.log.length;
  for (let i = 0; i < 3; i++) hitSkull(g, 400);
  assert.ok(seen(g, 'rampageStart', from));
  assert.deepStrictEqual(evs(g, 'skull', from).map(function (e) { return e.v; }), [2, 1, 0]);
  assert.strictEqual(g.st.mb, true);
  assert.strictEqual(g.st.mode, 'rampage');
  assert.strictEqual(g.st.rampages, 1);
  assert.strictEqual(g.st.rexNeed, 4);
  assert.strictEqual(g.st.rexHits, 0);
  assert.ok(g.st.save >= g.sim.rexDef.save - 0.5, 'saver ' + g.st.save);
  assert.strictEqual(g.st.queue + g.sim.balls.length, 2, 'one more ball is on its way');
  idle(g, 3, function () { return g.sim.balls.length === 2; });
  assert.strictEqual(g.sim.balls.length, 2, 'a second ball arrives');
  assert.strictEqual(g.st.queue, 0);
});

test('Old Rex: rexNeed rises by one each Rampage but never above rexDef.max', function () {
  const g = game();
  assert.strictEqual(g.sim.rexDef.max, 5);
  g.st.rexNeed = 4;
  g.st.rexHits = 3;
  hitSkull(g, 400);
  assert.strictEqual(g.st.rexNeed, 5);
  g.st.mb = false; g.st.queue = 0; g.sim.balls.length = 1;
  g.st.rexHits = 4;
  hitSkull(g, 400);
  assert.strictEqual(g.st.rexNeed, 5, 'capped');
  assert.strictEqual(g.st.rampages, 2);
});

test('Old Rex: a Tail Whip (ball.fk 2 within rexDef.whip seconds) counts 2 and emits tailWhip', function () {
  const g = game();
  const b = ball0(g);
  b.fk = 2; b.ft = g.sim.clock();
  const before = g.st.score;
  const from = hitSkull(g, 400);
  assert.ok(seen(g, 'tailWhip', from));
  assert.strictEqual(g.st.rexHits, 2);
  assert.strictEqual(evs(g, 'skull', from)[0].v, 1);
  assert.strictEqual(g.st.score - before, g.sim.awards.skull + g.sim.awards.tailWhip);
});

test('Old Rex: no Tail Whip from another flipper, or after rexDef.whip seconds', function () {
  const g = game();
  const b = ball0(g);
  b.fk = 0; b.ft = g.sim.clock();
  let from = hitSkull(g, 400);
  assert.ok(!seen(g, 'tailWhip', from));
  assert.strictEqual(g.st.rexHits, 1);
  b.fk = 2; b.ft = g.sim.clock() - 3.5;
  from = hitSkull(g, 400);
  assert.ok(!seen(g, 'tailWhip', from), 'too long ago');
  assert.strictEqual(g.st.rexHits, 2);
});

test('Old Rex: during multiball a hit pays superJackpot instead of counting', function () {
  const g = game();
  for (let i = 0; i < 3; i++) hitSkull(g, 400);
  idle(g, 3, function () { return g.sim.balls.length === 2; });
  assert.strictEqual(g.st.mb, true);
  const b = g.sim.balls[0];
  const before = g.st.score;
  const from = hitSkull(g, 400, b);
  assert.strictEqual(evs(g, 'superJackpot', from).length, 1);
  assert.strictEqual(evs(g, 'skull', from)[0].v, 0);
  assert.strictEqual(g.st.rexHits, 0);
  assert.strictEqual(g.st.jackpots, 1);
  assert.strictEqual(g.st.score - before, (g.sim.awards.skull + g.sim.awards.superJackpot) * 2);
});

test('Old Rex: a lone ball bounces off the skull with real impact', function () {
  const g = game();
  const b = ball0(g);
  hitSkull(g, 400);
  assert.ok(b.vy < 0, 'bounced back up');
});

/* ---------- Canyon Loop and Gold Rush ---------- */

function shootLoop(g, vy) {
  put(ball0(g), 45, 380, 0, vy === undefined ? -600 : vy);
  run(g, 0.05);
}

test('Canyon Loop: a fast ball up the lane rides ramps[1], emits loop n and ends below the channel on the right', function () {
  const g = game();
  const b = ball0(g);
  const before = g.st.score;
  put(b, 45, 380, 0, -600);
  assert.ok(run(g, 3, function () { return seen(g, 'loop'); }), 'no loop');
  assert.strictEqual(b.rp, 1, 'riding the Canyon Loop');
  assert.strictEqual(b.h, 0, 'the loop stays on the floor');
  assert.strictEqual(evs(g, 'loop')[0].v, 1);
  assert.strictEqual(evs(g, 'ramp')[0].v, 1, 'the engine ramp event carries the loop index');
  assert.strictEqual(g.st.loops, 1);
  assert.strictEqual(g.st.bLoops, 1);
  assert.ok(run(g, 3, function () { return b.rp < 0; }), 'never left the loop');
  assert.ok(b.x > 326 && b.x < 360, 'comes out at x ' + b.x);
  assert.ok(b.y >= 290, 'comes out low in the channel at y ' + b.y);
  assert.ok(g.st.score - before >= g.sim.awards.loop);
});

test('Canyon Loop: a slow ball does not ride it', function () {
  const g = game();
  shootLoop(g, -250);
  assert.strictEqual(ball0(g).rp, -1);
  run(g, 1);
  assert.ok(!seen(g, 'loop'));
});

test('Canyon Loop: a ball coming down the left lane does not start the loop', function () {
  const g = game();
  put(ball0(g), 45, 300, 0, 500);
  run(g, 0.3);
  assert.ok(!seen(g, 'loop'));
});

test('Canyon Loop: every goldDef.loops-th loop starts Gold Rush: x2 scores, then goldEnd', function () {
  const g = game();
  assert.strictEqual(g.sim.goldDef.loops, 3);
  g.st.loops = 1;
  shootLoop(g);
  run(g, 3, function () { return seen(g, 'loop'); });
  assert.strictEqual(g.st.loops, 2);
  assert.ok(!seen(g, 'goldStart'), 'not on the 2nd loop');
  idle(g, 3, function () { return ball0(g).rp < 0; });
  g.st.loops = 2;
  shootLoop(g);
  assert.ok(run(g, 3, function () { return seen(g, 'goldStart'); }), 'no Gold Rush on the 3rd loop');
  assert.strictEqual(g.st.loops, 3);
  assert.strictEqual(g.st.golds, 1);
  assert.ok(g.st.gold > 19 && g.st.gold <= g.sim.goldDef.t, 'gold ' + g.st.gold);
  const s = g.st.score;
  g.sim.pts(100);
  assert.strictEqual(g.st.score - s, 200, 'scores double');
  // it runs out after goldDef.t seconds of live play
  idle(g, 3, function () { return ball0(g).rp < 0; });
  idle(g, g.sim.goldDef.t - 3);
  assert.ok(!seen(g, 'goldEnd'));
  assert.ok(idle(g, 6, function () { return seen(g, 'goldEnd'); }), 'no goldEnd');
  assert.strictEqual(g.st.gold, 0);
  const s2 = g.st.score;
  g.sim.pts(100);
  assert.strictEqual(g.st.score - s2, 100);
});

test('Canyon Loop: the Drill spins as the ball enters, and a hit on loop in Rampage pays a jackpot', function () {
  const g = game();
  for (let i = 0; i < 3; i++) hitSkull(g, 400);
  idle(g, 3, function () { return g.sim.balls.length === 2; });
  const from = g.log.length;
  const b = g.sim.balls[0];
  put(b, 45, 380, 0, -600);
  run(g, 3, function () { return seen(g, 'loop', from); });
  assert.ok(seen(g, 'spin', from), 'the Drill spun');
  assert.strictEqual(evs(g, 'jackpot', from).length, 1);
  assert.strictEqual(g.st.jackpots, 1);
});

/* ---------- Rope Bridge ---------- */

function shootRamp(g, b) {
  put(b || ball0(g), 286, 320, 0, -500);
}

test('Rope Bridge: the crest pays awards.ramp and the ball comes out at the left inlane', function () {
  const g = game();
  const b = ball0(g);
  shootRamp(g);
  const before = g.st.score;
  assert.ok(run(g, 3, function () { return seen(g, 'ramp'); }), 'no crest');
  assert.strictEqual(evs(g, 'ramp')[0].v, 0);
  assert.strictEqual(g.st.ramps, 1);
  assert.strictEqual(g.st.bRamps, 1);
  assert.strictEqual(g.st.score - before, g.sim.awards.ramp);
  assert.ok(b.h > 0.9, 'it is up on the bridge');
  assert.ok(run(g, 6, function () { return b.rp < 0; }), 'never came down');
  assert.ok(Math.abs(b.x - 48) < 3 && b.y > 505 && b.y < 530, 'exit at ' + b.x + ',' + b.y);
  assert.ok(run(g, 2, function () { return seen(g, 'lane'); }), 'it should roll over the left inlane');
  assert.strictEqual(evs(g, 'lane')[0].v, 1);
});

test('Rope Bridge: a ball too slow for the entrance does not ride it', function () {
  const g = game();
  put(ball0(g), 286, 320, 0, -200);
  run(g, 0.5);
  assert.ok(!seen(g, 'ramp'));
  assert.strictEqual(g.st.ramps, 0);
});

test('Rope Bridge: every 2nd ramp raises st.mult, up to 5, with a mult event', function () {
  const g = game();
  const b = ball0(g);
  const crest = function () {
    shootRamp(g, b);
    assert.ok(run(g, 3, function () { return b.rp >= 0 && b.h > 0.9; }));
    assert.ok(run(g, 6, function () { return b.rp < 0; }));
    idle(g, 0.2);
  };
  crest();
  assert.strictEqual(g.st.mult, 1, 'after 1 ramp');
  assert.ok(!seen(g, 'mult'));
  crest();
  assert.strictEqual(g.st.mult, 2, 'after 2 ramps');
  assert.strictEqual(evs(g, 'mult')[0].v, 2);
  crest();
  assert.strictEqual(g.st.mult, 2);
  crest();
  assert.strictEqual(g.st.mult, 3);
  assert.strictEqual(evs(g, 'mult')[1].v, 3);
  // at the top it stays
  g.st.mult = 5; g.st.ramps = 9;
  crest();
  assert.strictEqual(g.st.ramps, 10);
  assert.strictEqual(g.st.mult, 5);
  assert.strictEqual(evs(g, 'mult').length, 2);
});

/* ---------- Expedition ---------- */

function rampThenLoopFree(g) {
  const b = ball0(g);
  shootRamp(g);
  assert.ok(run(g, 3, function () { return seen(g, 'ramp'); }));
  assert.ok(run(g, 6, function () { return b.rp < 0; }));
}
function loopFree(g) {
  const b = ball0(g);
  shootLoop(g);
  assert.ok(run(g, 3, function () { return seen(g, 'loop'); }));
  assert.ok(run(g, 4, function () { return b.rp < 0; }));
}

test('Expedition: a ramp then a loop within 6 s emits combo2 expedition', function () {
  const g = game();
  rampThenLoopFree(g);
  assert.ok(!seen(g, 'combo2'));
  const before = g.st.score;
  loopFree(g);
  const c = evs(g, 'combo2');
  assert.strictEqual(c.length, 1);
  assert.strictEqual(c[0].v, 'expedition');
  assert.strictEqual(g.st.expeditions, 1);
  assert.ok(g.st.score - before >= g.sim.awards.expedition + g.sim.awards.loop);
});

test('Expedition: a loop then a ramp within 6 s emits combo2 expedition too', function () {
  const g = game();
  loopFree(g);
  assert.ok(!seen(g, 'combo2'));
  rampThenLoopFree(g);
  assert.strictEqual(evs(g, 'combo2').length, 1);
  assert.strictEqual(evs(g, 'combo2')[0].v, 'expedition');
});

test('Expedition: no combo when the two shots are more than 6 s apart', function () {
  const g = game();
  rampThenLoopFree(g);
  idle(g, 7);
  loopFree(g);
  assert.ok(!seen(g, 'combo2'));
  assert.strictEqual(g.st.expeditions, 0);
});

test('Expedition: it pays once, not again for the next shot', function () {
  const g = game();
  rampThenLoopFree(g);
  loopFree(g);
  assert.strictEqual(g.st.expeditions, 1);
  idle(g, 0.3);
  loopFree(g);
  assert.strictEqual(g.st.expeditions, 1, 'a second loop alone is not a combo');
});

/* ---------- Ptero and eggs ---------- */

test('Ptero: a hit emits ptero and egg, goes off for pteroDef.rest s, then pteroBack', function () {
  const g = game();
  const before = g.st.score;
  const from = hitPtero(g);
  assert.strictEqual(evs(g, 'ptero', from).length, 1);
  assert.strictEqual(evs(g, 'egg', from).length, 1);
  assert.ok(g.sim.eggs.indexOf(evs(g, 'egg', from)[0].v) >= 0, 'egg kind ' + evs(g, 'egg', from)[0].v);
  assert.strictEqual(g.st.eggs, 1);
  assert.ok(g.st.score - before >= g.sim.awards.ptero);
  assert.strictEqual(g.sim.ptero.off, true);
  // while it is off a hit does nothing
  const f2 = hitPtero(g);
  assert.ok(!seen(g, 'ptero', f2));
  assert.ok(idle(g, 7, function () { return seen(g, 'pteroBack'); }), 'never came back');
  const gap = evs(g, 'pteroBack')[0].c - evs(g, 'ptero')[0].c;
  assert.ok(Math.abs(gap - g.sim.pteroDef.rest) < 0.2, 'off for ' + gap);
  assert.strictEqual(g.sim.ptero.off, false);
  const f3 = hitPtero(g);
  assert.ok(seen(g, 'ptero', f3), 'hittable again');
});

test('Ptero: a soft touch (under 60) does not count', function () {
  const g = game();
  const p = g.sim.ptero, b = ball0(g);
  put(b, p.x, p.y + 20.8, 0, -30);
  run(g, 0.03);
  assert.ok(!seen(g, 'ptero'));
  assert.strictEqual(g.sim.ptero.off, false);
});

test('Ptero: it glides between pteroDef.x0 and x1 while on', function () {
  const g = game();
  let lo = 999, hi = -999;
  idle(g, 6, function () { lo = Math.min(lo, g.sim.ptero.x); hi = Math.max(hi, g.sim.ptero.x); return false; });
  assert.ok(lo >= g.sim.pteroDef.x0 - 0.01 && lo < g.sim.pteroDef.x0 + 2, 'left end ' + lo);
  assert.ok(hi <= g.sim.pteroDef.x1 + 0.01 && hi > g.sim.pteroDef.x1 - 2, 'right end ' + hi);
  assert.strictEqual(g.sim.ptero.y, g.sim.pteroDef.y);
});

test('Ptero: it stands still while it is off', function () {
  const g = game();
  g.sim.ptero.x = 250;
  hitPtero(g);
  const x = g.sim.ptero.x;
  idle(g, 2);
  assert.strictEqual(g.sim.ptero.x, x);
});

test('egg points: awards.eggPoints', function () {
  const g = game();
  g.sim.ptero.x = 250;
  forceEgg(g, 'points');
  const before = g.st.score;
  const from = hitPtero(g);
  assert.strictEqual(lastEgg(g, from), 'points');
  assert.strictEqual(g.st.score - before, g.sim.awards.ptero + g.sim.awards.eggPoints);
});

test('egg saver: a 12 s ball saver', function () {
  const g = game();
  g.sim.ptero.x = 250;
  forceEgg(g, 'saver');
  const from = hitPtero(g);
  assert.strictEqual(lastEgg(g, from), 'saver');
  assert.ok(g.st.save > 11.9 && g.st.save <= 12, 'save ' + g.st.save);
  assert.strictEqual(g.st.saveUsed, false);
});

test('egg gold: starts Gold Rush', function () {
  const g = game();
  g.sim.ptero.x = 250;
  forceEgg(g, 'gold');
  const from = hitPtero(g);
  assert.strictEqual(lastEgg(g, from), 'gold');
  assert.ok(seen(g, 'goldStart', from));
  assert.ok(g.st.gold > 19);
  assert.strictEqual(g.st.golds, 1);
});

test('egg layer: the next Rock Layer falls', function () {
  const g = game();
  hitLayer(g, 0);
  g.sim.ptero.x = 250;
  forceEgg(g, 'layer');
  const from = hitPtero(g);
  assert.strictEqual(lastEgg(g, from), 'layer');
  assert.strictEqual(evs(g, 'layer', from).length, 1);
  assert.strictEqual(evs(g, 'layer', from)[0].v, 1, 'layer 1 is the next one');
  assert.deepStrictEqual(plain(g.st.layers), [true, true, false]);
});

test('egg kick: the kickback is relit', function () {
  const g = game();
  g.st.kick = false;
  g.sim.ptero.x = 250;
  forceEgg(g, 'kick');
  const from = hitPtero(g);
  assert.strictEqual(lastEgg(g, from), 'kick');
  assert.strictEqual(g.st.kick, true);
  assert.ok(seen(g, 'kickLit', from));
});

test('egg extra: lights the extra ball, once a game', function () {
  const g = game();
  g.sim.ptero.x = 250;
  forceEgg(g, 'extra');
  let from = hitPtero(g);
  assert.strictEqual(lastEgg(g, from), 'extra');
  assert.strictEqual(g.st.extraLit, true);
  assert.ok(seen(g, 'extraLit', from));
  // collected, then no second extra egg this game, however many eggs come
  g.st.extraLit = false;
  const kinds = {};
  for (let i = 0; i < 40; i++) {
    g.sim.ptero.off = false; g.sim.ptero.x = 250;
    g.ctx.__rand = load.mulberry32(100 + i);
    vm.runInContext('Math.random = __rand;', g.ctx);
    from = hitPtero(g);
    const k = lastEgg(g, from);
    kinds[k] = true;
    assert.notStrictEqual(k, 'extra', 'a second extra egg');
  }
  assert.ok(Object.keys(kinds).length >= 3, 'a mix of other eggs: ' + Object.keys(kinds));
});

/* ---------- DINO lanes ---------- */

// Rolls a ball down lane i (0 left outlane .. 3 right outlane) over its sensor.
function rollLane(g, i, b) {
  const l = g.sim.lanes[i];
  put(b || ball0(g), (l.x0 + l.x1) / 2, l.y - 5, 0, 200);
  const from = g.log.length;
  run(g, 0.1);
  return from;
}

test('DINO: rolling over a lane lights its letter and emits dinoLetter', function () {
  const g = game();
  let before = g.st.score;
  let from = rollLane(g, 1);
  assert.strictEqual(g.st.dino[1], true);
  assert.strictEqual(evs(g, 'dinoLetter', from)[0].v, 1);
  assert.strictEqual(evs(g, 'lane', from)[0].v, 1);
  assert.strictEqual(g.st.score - before, g.sim.awards.lane);
  from = rollLane(g, 2);
  assert.strictEqual(evs(g, 'dinoLetter', from)[0].v, 2);
  assert.deepStrictEqual(plain(g.st.dino), [false, true, true, false]);
  // a lit lane again gives no new letter
  before = g.st.score;
  from = rollLane(g, 2);
  assert.ok(!seen(g, 'dinoLetter', from));
  assert.ok(seen(g, 'lane', from));
  assert.ok(g.st.score > before);
});

test('DINO: a ball rolling up a lane does not count', function () {
  const g = game();
  const l = g.sim.lanes[1];
  put(ball0(g), 48, l.y + 5, 0, -300);
  run(g, 0.1);
  assert.ok(!seen(g, 'dinoLetter'));
});

test('DINO: a new flipper press rotates the lit letters one lane', function () {
  const g = game();
  g.st.dino = [false, true, false, true];
  g.sim.setFlipper(0, true);
  assert.deepStrictEqual(plain(g.st.dino), [true, false, true, false], 'left press: one lane to the left');
  g.sim.setFlipper(0, true);
  assert.deepStrictEqual(plain(g.st.dino), [true, false, true, false], 'holding the button does not rotate');
  g.sim.setFlipper(0, false);
  g.sim.setFlipper(1, true);
  assert.deepStrictEqual(plain(g.st.dino), [false, true, false, true], 'right press: one lane to the right');
  g.st.dino = [true, false, false, false];
  g.sim.setFlipper(1, false);
  g.sim.setFlipper(0, true);
  assert.deepStrictEqual(plain(g.st.dino), [false, false, false, true], 'wraps round');
});

test('DINO: nothing rotates with no letter lit', function () {
  const g = game();
  g.sim.setFlipper(0, true);
  assert.deepStrictEqual(plain(g.st.dino), [false, false, false, false]);
});

test('DINO: all four letters: dinoDone, ball saver of at least 10 s, kickback relit, letters cleared', function () {
  const g = game();
  // (completed on the right outlane: on the left one the relit kickback would fire at once for the same ball)
  g.st.dino = [true, true, true, false];
  g.st.kick = false;
  g.st.geyser = false;
  const before = g.st.score;
  const from = rollLane(g, 3);
  assert.strictEqual(evs(g, 'dinoDone', from)[0].v, 1);
  assert.strictEqual(g.st.dinos, 1);
  assert.deepStrictEqual(plain(g.st.dino), [false, false, false, false]);
  assert.ok(g.st.save >= 9.9, 'saver ' + g.st.save);
  assert.strictEqual(g.st.kick, true);
  assert.ok(seen(g, 'kickLit', from));
  assert.strictEqual(g.st.geyser, true, 'the Geyser is relit by a DINO word');
  assert.strictEqual(g.st.score - before, g.sim.awards.lane + g.sim.awards.dino);
});

/* ---------- kickback ---------- */

test('Kickback: a ball down the left outlane with st.kick is fired back up and st.kick goes false', function () {
  const g = game();
  assert.strictEqual(g.st.kick, true, 'armed at the ball start');
  const b = ball0(g);
  const from = rollLane(g, 0);
  assert.strictEqual(evs(g, 'kickback', from).length, 1);
  assert.strictEqual(g.st.kick, false);
  assert.ok(b.vy < -500, 'vy ' + b.vy);
  assert.ok(Math.abs(b.x - g.sim.kickback.x) < 3);
  assert.ok(!seen(g, 'drain'), 'the ball is not lost at once');
});

// Traced: the ball fired up x 23 hits the deflector seg (10,385)-(42,425) at y about 400, is thrown back down the
// outlane and drains, so the kickback does not really save the ball.
test('Kickback: the fired ball gets back into play instead of draining down the same outlane', { todo: 'sim.js: the deflector seg (10,385)-(42,425) roofs the left outlane, so the kickback ball bounces off it and drains' }, function () {
  const g = game();
  rollLane(g, 0);
  let top = 999;
  run(g, 2.5, function () { top = Math.min(top, ball0(g).y); return seen(g, 'drain'); });
  assert.ok(!seen(g, 'drain'), 'the ball drained after the kickback');
  assert.ok(top < 380, 'the ball only got up to y ' + top);
  assert.strictEqual(g.st.ball, 1);
});

test('Kickback: without it the ball is lost down the left outlane and pays 500', function () {
  const g = game();
  g.st.kick = false;
  const before = g.st.score;
  rollLane(g, 0);
  assert.ok(!seen(g, 'kickback'));
  assert.ok(run(g, 3, function () { return seen(g, 'drain'); }), 'ball should drain');
  assert.strictEqual(g.st.ball, 2);
  assert.strictEqual(g.st.score - before, g.sim.awards.lane + 500, 'lane letter plus the outlane loss');
});

test('Kickback: the right outlane pays 500 on loss too, and the kickback does not fire there', function () {
  const g = game();
  const before = g.st.score;
  rollLane(g, 3);
  assert.ok(!seen(g, 'kickback'));
  assert.strictEqual(g.st.kick, true);
  assert.ok(run(g, 3, function () { return seen(g, 'drain'); }));
  assert.strictEqual(g.st.score - before, g.sim.awards.lane + 500);
});

test('Kickback: it is armed again at each new ball', function () {
  const g = game();
  g.st.kick = false;
  lose(g);
  assert.strictEqual(g.st.ball, 2);
  assert.strictEqual(g.st.kick, true);
});

/* ---------- Geyser ---------- */

function fallMiddle(g, b) { put(b || ball0(g), 185, 680, 0, 300); }

test('Geyser: with st.geyser and no ball saver a ball falling between the flippers is blown back up once', function () {
  const g = game();
  assert.strictEqual(g.st.geyser, true, 'lit at the ball start');
  assert.strictEqual(g.st.save, 0);
  const b = ball0(g);
  fallMiddle(g);
  run(g, 0.03);
  assert.strictEqual(evs(g, 'geyser').length, 1);
  assert.strictEqual(g.st.geyser, false);
  assert.strictEqual(g.st.geysers, 1);
  assert.ok(b.vy < -800, 'blown up at ' + b.vy);
  // the second ball down the middle is not saved
  fallMiddle(g);
  run(g, 0.03);
  assert.strictEqual(evs(g, 'geyser').length, 1);
  assert.ok(run(g, 3, function () { return seen(g, 'drain'); }), 'drained');
});

test('Geyser: it does not fire while the ball saver is on', function () {
  const g = game();
  g.st.save = 5;
  fallMiddle(g);
  run(g, 0.03);
  assert.ok(!seen(g, 'geyser'));
  assert.strictEqual(g.st.geyser, true, 'still lit');
});

test('Geyser: only a ball falling in its gap, not one outside it', function () {
  const g = game();
  fallMiddle(g);
  put(ball0(g), 60, 685, 0, 300);               // down the left outlane
  run(g, 0.03);
  assert.ok(!seen(g, 'geyser'));
});

test('Geyser: geyserDef.spins Drill spins relight it', function () {
  const g = game();
  g.st.geyser = false;
  assert.strictEqual(g.sim.geyserDef.spins, 14);
  let guard = 0;
  while (!seen(g, 'geyserLit') && guard++ < 8) {
    g.sim.drill.av = 100;
    idle(g, 3, function () { return seen(g, 'geyserLit'); });
  }
  assert.ok(seen(g, 'geyserLit'), 'never relit');
  assert.strictEqual(g.st.geyser, true);
  const n = g.log.slice(0, g.log.findIndex(function (e) { return e.t === 'geyserLit'; })).filter(function (e) { return e.t === 'spin'; }).length;
  assert.strictEqual(n, 14, 'relit on the 14th spin');
});

test('Geyser: 13 spins are not enough', function () {
  const g = game();
  g.st.geyser = false;
  g.sim.drill.av = 100;
  let spins = 0;
  for (let i = 0; i < 2000 && spins < 13; i++) { idle(g, 0.01); spins = evs(g, 'spin').length; }
  assert.strictEqual(spins, 13);
  assert.ok(!seen(g, 'geyserLit'));
  assert.strictEqual(g.st.geyser, false);
});

test('Geyser: a ball crossing the Drill spins it (spin events pay awards.spin)', function () {
  const g = game();
  const before = g.st.score;
  put(ball0(g), 36, 331, 0, 600);
  run(g, 1.5, function () { return false; });
  const n = evs(g, 'spin').length;
  assert.ok(n >= 3, 'spins ' + n);
  assert.ok(g.st.score - before >= n * g.sim.awards.spin);
});

/* ---------- extra ball ---------- */

test('Extra ball: the third bone lights it once a game, the next pit capture collects it', function () {
  const g = game();
  g.st.bones = 2;
  dropAllLayers(g);
  let from = g.log.length;
  intoPit(g);
  assert.strictEqual(g.st.bones, 3);
  assert.strictEqual(evs(g, 'extraLit', from).length, 1);
  assert.strictEqual(g.st.extraLit, true);
  assert.ok(!seen(g, 'extraBall', from), 'not collected by the capture that lit it');
  idle(g, 8, function () { return !g.st.pitLit && !g.st.layers[0]; });
  from = g.log.length;
  intoPit(g);                                   // an empty capture collects it
  assert.strictEqual(evs(g, 'extraBall', from).length, 1);
  assert.strictEqual(g.st.extra, 1);
  assert.strictEqual(g.st.extraLit, false);
  // the 3rd bone does not light it a second time (a bone taken back to 2 and up again)
  idle(g, 8, function () { return !ball0(g).hole; });
  g.st.bones = 2;
  boneCycleFrom(g);
  assert.strictEqual(g.st.bones, 3);
  assert.strictEqual(g.st.extraLit, false, 'only once a game');
  assert.strictEqual(evs(g, 'extraLit').length, 1);
});
function boneCycleFrom(g) {
  if (!g.st.pitLit) dropAllLayers(g);
  intoPit(g);
}

test('Extra ball: a capture collects a lit extra ball (state set directly)', function () {
  const g = game();
  g.st.extraLit = true;
  const from = g.log.length;
  intoPit(g);
  assert.strictEqual(evs(g, 'extraBall', from).length, 1);
  assert.strictEqual(g.st.extra, 1);
  assert.strictEqual(g.st.extraLit, false);
});

// The header lists pit v 'extra', but the rules only ever emit 'empty', 'bone' and 'wizard'.
test('Extra ball: the pit event for a capture that collects it is v "extra"', { todo: 'sim.js header says pit v can be "extra"; capture() emits "empty" and a separate extraBall event' }, function () {
  const g = game();
  g.st.extraLit = true;
  const p = intoPit(g);
  assert.strictEqual(p.v, 'extra');
});

test('Extra ball: a drain with st.extra > 0 replays the ball', function () {
  const g = game();
  g.st.extra = 1;
  lose(g);
  assert.ok(seen(g, 'shootAgain'));
  assert.strictEqual(g.st.ball, 1, 'same ball number');
  assert.strictEqual(g.st.extra, 0);
  assert.strictEqual(g.sim.balls.length, 1);
  lose(g);
  assert.strictEqual(g.st.ball, 2, 'the next drain is a normal one');
});

/* ---------- skill shot ---------- */

// A real launch (sets the 5 s window), then the ball is moved to hit something.
function launched(g) {
  run(g, 0.6);
  assert.ok(g.sim.inLane(), 'ball resting in the lane');
  assert.strictEqual(g.sim.launch(0.5), true);
}
function hitBumper(g, i) {
  const c = g.sim.bumpers[i], from = g.log.length;
  put(ball0(g), c.x, c.y + c.r + 9.5, 0, -400);
  run(g, 0.05);
  return from;
}

test('Skill shot: a Boulder as the first scoring hit after a launch emits skill', function () {
  const g = game();
  launched(g);
  const before = g.st.score;
  const from = hitBumper(g, 2);
  assert.strictEqual(evs(g, 'skill', from).length, 1);
  assert.ok(seen(g, 'bumper', from));
  assert.strictEqual(evs(g, 'bumper', from)[0].v, 2);
  assert.strictEqual(g.st.score - before, g.sim.awards.skill + g.sim.awards.bumper);
  // it is only awarded once
  const f2 = hitBumper(g, 2);
  assert.ok(!seen(g, 'skill', f2));
});

test('Skill shot: the Ptero as the first hit counts too', function () {
  const g = game();
  launched(g);
  const from = hitPtero(g);
  assert.strictEqual(evs(g, 'skill', from).length, 1);
});

test('Skill shot: st.skill is true while the window is open', function () {
  const g = game();
  assert.strictEqual(g.st.skill, false);
  launched(g);
  run(g, 0.05);
  assert.strictEqual(g.st.skill, true);
});

test('Skill shot: not after another scoring hit first', function () {
  const g = game();
  launched(g);
  hitSkull(g, 400);
  const from = hitBumper(g, 2);
  assert.ok(!seen(g, 'skill', from));
  assert.ok(seen(g, 'bumper', from));
  assert.strictEqual(g.st.skill, false);
});

test('Skill shot: not after a sling hit first either', function () {
  const g = game();
  launched(g);
  // a ball dropped onto the left sling face
  put(ball0(g), 70, 470, 0, 300);
  run(g, 0.3, function () { return seen(g, 'sling'); });
  assert.ok(seen(g, 'sling'));
  const from = hitBumper(g, 0);
  assert.ok(!seen(g, 'skill', from));
});

test('Skill shot: not when the first Boulder hit comes after 5 s', function () {
  const g = game();
  launched(g);
  put(ball0(g), 200, 430);
  idle(g, 5.5);
  const from = hitBumper(g, 1);
  assert.ok(!seen(g, 'skill', from));
  assert.ok(seen(g, 'bumper', from));
});

test('Skill shot: a Boulder hit with no launch is plain', function () {
  const g = game();
  const from = hitBumper(g, 0);
  assert.ok(!seen(g, 'skill', from));
  assert.strictEqual(g.st.bumps, 1);
});

/* ---------- bonus, match, multipliers, newGame ---------- */

test('Bonus: (bones x 1000 + this ball\'s loops and ramps x 250 + DINO words x 500) x st.mult, added to the score', function () {
  const g = game();
  g.st.bones = 2; g.st.bLoops = 3; g.st.bRamps = 1; g.st.dinos = 2; g.st.mult = 3;
  const before = g.st.score;
  lose(g);
  const want = (2 * 1000 + (3 + 1) * 250 + 2 * 500) * 3;
  assert.strictEqual(want, 12000);
  assert.strictEqual(evs(g, 'bonus')[0].v, want);
  assert.strictEqual(g.st.lastBonus, want);
  assert.strictEqual(g.st.score - before, want);
  // the next ball starts clean: mult 1, its own loops and ramps
  assert.strictEqual(g.st.mult, 1);
  assert.strictEqual(g.st.bLoops, 0);
  assert.strictEqual(g.st.bRamps, 0);
  const b2 = g.st.score;
  lose(g);
  assert.strictEqual(evs(g, 'bonus')[1].v, 2 * 1000 + 2 * 500, 'bones and DINO stay, loops and ramps do not');
  assert.strictEqual(g.st.score - b2, 3000);
});

test('Bonus: is 0 for a ball that did nothing', function () {
  const g = game();
  lose(g);
  assert.strictEqual(evs(g, 'bonus')[0].v, 0);
});

test('Bonus: ends Gold Rush with the ball', function () {
  const g = game();
  g.st.gold = 10;
  lose(g);
  assert.strictEqual(g.st.gold, 0);
});

test('Match: at game over, match v and st.match 0..9', function () {
  const g = game();
  g.st.score = 1234560;
  lose(g); lose(g); lose(g);
  assert.strictEqual(g.st.over, true);
  const m = evs(g, 'match');
  assert.strictEqual(m.length, 1);
  assert.ok(g.st.match >= 0 && g.st.match <= 9 && Number.isInteger(g.st.match), 'match ' + g.st.match);
  assert.strictEqual(m[0].v, g.st.match * 10);
  assert.strictEqual(g.st.matchWin, g.st.match === Math.floor(g.st.score / 10) % 10);
  assert.deepStrictEqual(names(g).filter(function (n) { return n === 'drain' || n === 'over' || n === 'match'; }), ['drain', 'drain', 'match', 'over']);
});

test('Match: a win is when it equals the tens digit of the score', function () {
  let wins = 0, losses = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const g = game(seed);
    g.st.score = 7770;
    lose(g); lose(g); lose(g);
    assert.strictEqual(g.st.matchWin, g.st.match === 7);
    if (g.st.matchWin) wins++; else losses++;
  }
  assert.ok(wins >= 1 && losses >= 1, 'wins ' + wins + ' losses ' + losses);
});

test('Match: st.match is -1 until game over', function () {
  const g = game();
  assert.strictEqual(g.st.match, -1);
  lose(g);
  assert.strictEqual(g.st.match, -1);
});

test('Multipliers: scoreX = mult x (multiball 2) x (Gold Rush 2) x (Stampede 3)', function () {
  const g = game();
  const pay = function () { const s = g.st.score; g.sim.pts(100); return g.st.score - s; };
  assert.strictEqual(pay(), 100);
  g.st.mult = 3;
  assert.strictEqual(pay(), 300, 'bonus multiplier');
  g.st.mult = 1; g.st.mb = true;
  assert.strictEqual(pay(), 200, 'multiball');
  g.st.mb = false; g.st.gold = 5;
  assert.strictEqual(pay(), 200, 'Gold Rush');
  g.st.gold = 0; g.st.wiz = { t: 10, jack: 0 };
  assert.strictEqual(pay(), 300, 'Stampede');
  g.st.mult = 2; g.st.mb = true; g.st.gold = 5;
  assert.strictEqual(pay(), 100 * 2 * 2 * 2 * 3, 'all together');
});

test('newGame resets everything listed in STATE', function () {
  const fresh = game();
  const want = JSON.parse(JSON.stringify(fresh.st));
  const g = game(2);
  const st = g.st;
  // dirty it all
  Object.assign(st, {
    bones: 4, skeletons: 2, layers: [true, true, true], pitLit: true, dino: [true, true, false, true], dinos: 3, kick: false,
    geyser: false, geySp: 5, geysers: 2, jackpots: 7, expeditions: 2, rexHits: 2, rexNeed: 5, rampages: 3, loops: 8, ramps: 6,
    bLoops: 2, bRamps: 2, gold: 12, golds: 2, eggs: 4, extraLit: true, extra: 1, wizLit: true, wiz: { t: 3, jack: 2 }, wizards: 1,
    skill: true, bumps: 30, mode: 'wizard', match: 4, matchWin: true, lastBonus: 999, score: 123456, ball: 3, mult: 4, save: 7,
    saveUsed: true, mb: true, queue: 2, over: true
  });
  g.sim.ptero.off = true; g.sim.ptero.x = 290;
  g.sim.layers.forEach(function (l) { l.down = true; });
  g.sim.segs.forEach(function (s) { if (s.drop !== undefined) s.off = true; });
  g.sim.newGame();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st)), want);
  assert.strictEqual(st.over, false);
  assert.strictEqual(g.sim.ptero.off, false);
  assert.strictEqual(g.sim.ptero.x, 210);
  assert.ok(g.sim.layers.every(function (l) { return !l.down; }));
  assert.ok(g.sim.segs.filter(function (s) { return s.drop !== undefined; }).every(function (s) { return !s.off; }));
  assert.strictEqual(g.sim.balls.length, 1);
  assert.ok(g.sim.inLane() || g.sim.balls[0].x > g.sim.lane.x0);
  assert.strictEqual(g.sim.events.length, 0);
  // and the odd private state: no leftover skill shot window, expedition memory or egg flags
  g.sim.step(DT);
  assert.strictEqual(g.st.skill, false);
});

test('newGame after a played game starts a clean game', function () {
  const g = game(3);
  g.st.bones = 3; g.st.mult = 4;
  lose(g); lose(g); lose(g);
  assert.strictEqual(g.st.over, true);
  g.sim.newGame();
  assert.strictEqual(g.st.over, false);
  assert.strictEqual(g.st.score, 0);
  assert.strictEqual(g.st.ball, 1);
  assert.strictEqual(g.st.bones, 0);
  assert.strictEqual(g.st.match, -1);
});

// The header lists st.ptero {x,y,on,t}; the sim keeps the Ptero as sim.ptero (a circle with .off) and puts nothing in st.
test('STATE: st.ptero {x,y,on,t} exists', { todo: 'sim.js header lists st.ptero {x,y,on,t}; the sim has sim.ptero (x,y,off,t) and no st.ptero' }, function () {
  const g = game();
  assert.ok(g.st.ptero, 'st.ptero');
  ['x', 'y', 'on', 't'].forEach(function (k) { assert.ok(k in g.st.ptero, k); });
});

test('STATE: every other field the header lists exists after newGame', function () {
  const g = game();
  const fields = ('score ball mult over save saveUsed mb queue bones skeletons layers pitLit dino dinos kick geyser geySp geysers jackpots ' +
    'expeditions rexHits rexNeed rampages loops ramps bLoops bRamps gold golds eggs extraLit extra wizLit wiz wizards skill bumps mode ' +
    'match matchWin lastBonus').split(' ');
  fields.forEach(function (k) { assert.ok(k in g.st, 'st.' + k); });
  assert.strictEqual(g.st.mode, 'none');
});

test('mode follows rampage and wizard', function () {
  const g = game();
  run(g, 0.05);
  assert.strictEqual(g.st.mode, 'none');
  for (let i = 0; i < 3; i++) hitSkull(g, 400);
  run(g, 0.05);
  assert.strictEqual(g.st.mode, 'rampage');
});

/* ---------- determinism and soak ---------- */

// A random-flipping bot, like the one in bot-example.js, on the vm-loaded sim.
function bot(seed, maxSecs) {
  const sim = loadCanyon(seed);
  const r = load.mulberry32(seed * 7919 + 1);
  sim.newGame();
  const counts = {};
  let t = 0, nan = false;
  const next = [0, 0];
  while (!sim.st.over && t < maxSecs) {
    if (sim.inLane()) sim.launch(0.3 + r() * 0.7);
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
    for (let i = 0; i < sim.balls.length; i++) {
      const b = sim.balls[i];
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.vx) || !Number.isFinite(b.vy)) nan = true;
    }
    if (!Number.isFinite(sim.st.score)) nan = true;
  }
  return { score: sim.st.score, secs: t, over: sim.st.over, nan: nan, counts: counts, ball: sim.st.ball };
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
const WANT = ['layer', 'pit', 'bone', 'skull', 'rampageStart', 'loop', 'ramp', 'ptero', 'egg', 'dinoLetter', 'kickback', 'geyser', 'bumper'];
const soakTotals = {};

[1000, 2000].forEach(function (base) {
  test('soak: ' + SOAK_GAMES + ' random-flipping games from seed ' + base, function () {
    let scored = 0;
    for (let i = 0; i < SOAK_GAMES; i++) {
      const r = bot(base + i, 1200);
      assert.ok(!r.nan, 'NaN in the game from seed ' + (base + i));
      assert.ok(r.over && r.secs < 1200, 'game from seed ' + (base + i) + ' is stuck: not over after ' + Math.round(r.secs) + ' s');
      if (r.score > 0) scored++;
      Object.keys(r.counts).forEach(function (k) { soakTotals[k] = (soakTotals[k] || 0) + r.counts[k]; });
    }
    assert.ok(scored >= SOAK_GAMES * 0.9, 'only ' + scored + ' of ' + SOAK_GAMES + ' games scored');
  });
});

test('soak: over all the games every main event happened at least once', function () {
  assert.ok(Object.keys(soakTotals).length > 0, 'the soak tests have not run');
  const missing = WANT.filter(function (k) { return !soakTotals[k]; });
  assert.deepStrictEqual(missing, [], 'never seen in the soak: ' + missing.join(', ') + ' (totals ' + JSON.stringify(soakTotals) + ')');
  if (process.env.SOAK_TOTALS) console.log(JSON.stringify(soakTotals));
});
