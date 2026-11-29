'use strict';
/*
 * The shared engine (shared/engine.js) on its own, with tiny hand-made tables built in each
 * test. The engine source runs in a vm context with a seeded Math.random, like the sims.
 *
 *   node --test test/engine.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const load = require('./helpers/load');

const engineSource = load.readFile('shared/engine.js');
const DT = 1 / 120;

/* ---------- harness ---------- */

// A box: walls, a ceiling, a shooter lane on the right (x 360..390) and, unless opts.floor is
// false, a floor at y 650 (opts.floor = extra properties for that seg). Other opts keys are
// copied onto the def (ramps, holes, sensors, flippers...).
function box(opts) {
  opts = opts || {};
  const segs = [
    { x1: 10, y1: 0, x2: 10, y2: 700 },
    { x1: 390, y1: 0, x2: 390, y2: 700 },
    { x1: 10, y1: 0, x2: 390, y2: 0 },
    { x1: 360, y1: 100, x2: 360, y2: 700 },
    { x1: 360, y1: 700, x2: 390, y2: 700 }
  ];
  if (opts.floor !== false) {
    const f = { x1: 10, y1: 650, x2: 360, y2: 650, id: 'floor' };
    Object.assign(f, opts.floor || {});
    segs.push(f);
  }
  const def = { W: 400, H: 720, segs: segs };
  Object.keys(opts).forEach(function (k) { if (k !== 'floor') def[k] = opts[k]; });
  return def;
}

// An engine built from def and rules inside a fresh context, a game started.
function mk(def, rules, noGame) {
  const ctx = vm.createContext({});
  vm.runInContext(engineSource, ctx, { filename: 'shared/engine.js' });
  ctx.__rand = load.mulberry32(1);
  vm.runInContext('Math.random = __rand;', ctx);
  ctx.__def = def;
  ctx.__rules = rules || {};
  const e = vm.runInContext('makeEngine(__def, __rules)', ctx);
  const t = { e: e, log: [], ctx: ctx };
  if (!noGame) e.newGame();
  return t;
}

function grab(t) {
  const e = t.e;
  for (let i = 0; i < e.events.length; i++) {
    const x = e.events[i];
    t.log.push({ t: x.t, v: x.v, x: x.x, y: x.y, c: e.clock() });
  }
  e.events.length = 0;
}

// Steps up to secs; each(t) runs after every step; stops early when it returns true.
function run(t, secs, each) {
  const n = Math.round(secs / DT);
  for (let i = 0; i < n; i++) {
    t.e.step(DT);
    grab(t);
    if (each && each(t) === true) return true;
  }
  return false;
}
function put(b, x, y, vx, vy) { b.x = x; b.y = y; b.vx = vx || 0; b.vy = vy || 0; }
function evs(t, name) { return t.log.filter(function (e) { return e.t === name; }); }
function names(t) { return t.log.map(function (e) { return e.t; }); }
function seen(t, name) { return evs(t, name).length > 0; }
// Sends the only ball off the bottom so it counts as lost on the next step.
function lose(t) { put(t.e.balls[0], 200, 800, 0, 0); t.e.step(DT); grab(t); }

/* ---------- physics ---------- */

test('a ball falls under gravity and comes to rest on a floor seg without tunnelling', function () {
  const t = mk(box());
  const b = t.e.balls[0];
  put(b, 200, 300);
  run(t, 0.25);
  // free fall: 300 + 0.5 g t^2 = 329.7 (the engine adds a little drag)
  assert.ok(Math.abs(b.y - 329.7) < 3, 'fell to ' + b.y);
  assert.ok(b.vy > 150, 'vy ' + b.vy);
  let maxY = 0;
  run(t, 1.75, function () { maxY = Math.max(maxY, b.y); });
  assert.ok(maxY <= 650, 'the ball centre went below the floor line: ' + maxY);
  assert.ok(Math.abs(b.y - (650 - t.e.R)) < 4, 'rests at ' + b.y);
  assert.ok(Math.abs(b.vy) < 30, 'still moving: ' + b.vy);
});

test('a fast ball does not tunnel through a floor seg', function () {
  const t = mk(box());
  const b = t.e.balls[0];
  put(b, 200, 100, 0, 1650);
  let maxY = 0;
  run(t, 1, function () { maxY = Math.max(maxY, b.y); });
  assert.ok(maxY <= 650, 'went through: ' + maxY);
  assert.ok(b.y < 650);
});

test('a seg with off:true is ignored', function () {
  let lostOff = 0, lostOn = 0;
  const off = mk(box({ floor: { off: true } }), { ballLost: function () { lostOff++; } });
  const on = mk(box(), { ballLost: function () { lostOn++; } });
  put(off.e.balls[0], 200, 600);
  put(on.e.balls[0], 200, 600);
  run(off, 1);
  run(on, 1);
  assert.strictEqual(lostOff, 1, 'the ball should fall through the off seg and be lost');
  assert.ok(seen(off, 'drain'));
  assert.strictEqual(lostOn, 0);
  assert.ok(on.e.balls[0].y <= 650);
});

test('a kick seg emits sling and calls rules.slingHit, and throws the ball harder', function () {
  let hits = 0, segHits = 0;
  const t = mk(box({ floor: { kick: 300, id: 'sling' } }), {
    slingHit: function (s, b) { hits++; assert.strictEqual(s.id, 'sling'); },
    segHit: function () { segHits++; }
  });
  const b = t.e.balls[0];
  put(b, 200, 450);
  const got = run(t, 0.7, function () { return seen(t, 'sling'); });
  assert.ok(got, 'no sling event');
  assert.strictEqual(hits, 1);
  assert.strictEqual(evs(t, 'sling').length, 1);
  assert.strictEqual(segHits, 0, 'a sling hit is not also a segHit');
  // impact is about 600; a plain bounce (e 0.45) would give about -270, the kick adds 300
  assert.ok(b.vy < -450, 'vy ' + b.vy);
});

test('a plain wall hit calls rules.segHit with the impact speed and no sling', function () {
  const hits = [];
  const t = mk(box(), { segHit: function (s, b, v) { hits.push({ id: s.id, v: v }); } });
  put(t.e.balls[0], 200, 450);
  run(t, 0.7, function () { return hits.length > 0; });
  assert.strictEqual(hits[0].id, 'floor');
  assert.ok(hits[0].v > 500 && hits[0].v < 700, 'v ' + hits[0].v);
  assert.ok(!seen(t, 'sling'));
});

test('a circle with pop throws the ball away at least that fast and calls rules.circleHit', function () {
  let hits = 0, speed = 0;
  const pop = mk(box({ circles: [{ x: 200, y: 300, r: 20, kind: 'b', pop: 600 }] }), {
    circleHit: function (c, b, v) { hits++; speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy); assert.ok(v > 0); }
  });
  put(pop.e.balls[0], 200, 200);
  run(pop, 0.6, function () { return hits > 0; });
  assert.strictEqual(hits, 1);
  assert.ok(speed >= 599, 'left at ' + speed);

  // the same circle without pop only bounces (e 0.5) from an impact near 370
  let plain = 0;
  const flat = mk(box({ circles: [{ x: 200, y: 300, r: 20 }] }), {
    circleHit: function (c, b) { plain = Math.sqrt(b.vx * b.vx + b.vy * b.vy); }
  });
  put(flat.e.balls[0], 200, 200);
  run(flat, 0.6, function () { return plain > 0; });
  assert.ok(plain > 100 && plain < 300, 'plain bounce ' + plain);
});

test('a circle with off:true is ignored', function () {
  let hits = 0;
  const t = mk(box({ circles: [{ x: 200, y: 300, r: 20, pop: 600, off: true }] }), { circleHit: function () { hits++; } });
  put(t.e.balls[0], 200, 200);
  run(t, 0.8);
  assert.strictEqual(hits, 0);
  assert.ok(t.e.balls[0].y > 300);
});

/* ---------- flippers ---------- */

const FLIP = { px: 122, py: 645, len: 46, side: 1, key: 0 };

test('a pressed flipper swings and throws a resting ball upward, and sets ball.fk and ball.ft', function () {
  const t = mk(box({ floor: false, flippers: [Object.assign({}, FLIP)] }));
  const e = t.e, b = e.balls[0], f = e.flippers[0];
  put(b, 150, 636);
  run(t, 0.12);                                 // let the ball settle on the bat
  assert.strictEqual(b.fk, 0, 'the resting ball touches flipper 0');
  const a0 = f.a;
  const pressedAt = e.clock();
  e.setFlipper(0, true);
  let minVy = 0;
  run(t, 0.3, function () { minVy = Math.min(minVy, b.vy); });
  assert.ok(f.a < a0 - 0.5, 'the bat swung up: ' + a0 + ' to ' + f.a);
  assert.ok(minVy < -350, 'thrown up at ' + minVy);
  assert.strictEqual(b.fk, 0);
  assert.ok(b.ft >= pressedAt, 'ft ' + b.ft + ' should be the time of the touch, after the press at ' + pressedAt);
  grab(t);
  assert.ok(seen(t, 'flip'));
});

test('an unpressed flipper does not throw the ball up', function () {
  const t = mk(box({ floor: false, flippers: [Object.assign({}, FLIP)] }));
  const b = t.e.balls[0];
  put(b, 150, 636);
  let minVy = 0;
  run(t, 0.4, function () { minVy = Math.min(minVy, b.vy); });
  assert.ok(minVy > -150, 'minVy ' + minVy);
});

test('setFlipper reports only a new press: rules.flip fires once, then again after a release', function () {
  const keys = [];
  const t = mk(box({ flippers: [Object.assign({}, FLIP), Object.assign({}, FLIP, { px: 248, side: -1, key: 1 })] }), { flip: function (k) { keys.push(k); } });
  t.e.setFlipper(0, true);
  t.e.setFlipper(0, true);
  assert.deepStrictEqual(keys, [0]);
  t.e.setFlipper(0, false);
  t.e.setFlipper(1, true);
  t.e.setFlipper(0, true);
  assert.deepStrictEqual(keys, [0, 1, 0]);
});

/* ---------- holes ---------- */

const HOLE = { id: 'h', x: 200, y: 400, r: 14, hold: 0.5, max: 400, out: { vx: 0, vy: 100, jx: 0, jy: 0 } };

test('a hole captures a slow ball, holds it for hold seconds, then emits hole and kickout', function () {
  let caps = 0, rels = 0;
  const t = mk(box({ floor: false, holes: [Object.assign({}, HOLE)] }), {
    capture: function (h) { caps++; assert.strictEqual(h.id, 'h'); },
    release: function (h) { rels++; assert.strictEqual(h.id, 'h'); }
  });
  const b = t.e.balls[0];
  put(b, 200, 380, 0, 50);
  assert.ok(run(t, 1, function () { return seen(t, 'hole'); }), 'not captured');
  assert.strictEqual(caps, 1);
  assert.strictEqual(evs(t, 'hole')[0].v, 'h');
  const c0 = evs(t, 'hole')[0].c;
  run(t, 0.3);
  assert.ok(b.hole, 'still held');
  assert.strictEqual(b.x, 200);
  assert.strictEqual(b.y, 400);
  assert.ok(!seen(t, 'kickout'));
  assert.ok(run(t, 0.5, function () { return seen(t, 'kickout'); }), 'never kicked out');
  const c1 = evs(t, 'kickout')[0].c;
  assert.ok(Math.abs(c1 - c0 - 0.5) < 0.03, 'held ' + (c1 - c0) + ' s');
  assert.strictEqual(evs(t, 'kickout')[0].v, 'h');
  assert.strictEqual(rels, 1);
  assert.ok(b.vy > 95 && b.vy < 110, 'kicked out at vy ' + b.vy);
  assert.strictEqual(b.hole, null);
  assert.deepStrictEqual(names(t).filter(function (n) { return n === 'hole' || n === 'kickout'; }), ['hole', 'kickout']);
});

test('a ball faster than the hole max is not captured', function () {
  let caps = 0;
  const t = mk(box({ floor: false, holes: [Object.assign({}, HOLE)] }), { capture: function () { caps++; } });
  put(t.e.balls[0], 200, 380, 0, 1000);
  run(t, 0.3);
  assert.strictEqual(caps, 0);
  assert.ok(!seen(t, 'hole'));
  assert.ok(t.e.balls[0].y > 420, 'the ball should have fallen past the hole');
});

/* ---------- sensors and spinners ---------- */

test('a sensor fires once per crossing, in the right direction only', function () {
  const calls = [];
  const sensors = [
    { id: 'dn', x0: 150, x1: 250, y: 300, dir: 1 },
    { id: 'any', x0: 150, x1: 250, y: 400, dir: 0 },
    { id: 'up', x0: 150, x1: 250, y: 500, dir: -1 }
  ];
  const rules = { sensor: function (sn, b, d) { calls.push(sn.id + ':' + d); } };
  const down = mk(box({ floor: false, sensors: sensors }), rules);
  put(down.e.balls[0], 200, 250);
  run(down, 2);
  assert.deepStrictEqual(calls, ['dn:1', 'any:1'], 'going down');

  calls.length = 0;
  const upT = mk(box({ floor: false, sensors: sensors.map(function (s) { return Object.assign({}, s); }) }), rules);
  put(upT.e.balls[0], 200, 560, 0, -700);
  run(upT, 0.5);
  assert.deepStrictEqual(calls, ['up:-1', 'any:-1'], 'going up');
});

test('a sensor ignores a ball outside x0..x1 and one slower than min', function () {
  const calls = [];
  const rules = { sensor: function (sn) { calls.push(sn.id); } };
  const t = mk(box({ floor: false, sensors: [{ id: 'a', x0: 150, x1: 250, y: 400, dir: 1, min: 500 }] }), rules);
  put(t.e.balls[0], 100, 300);
  run(t, 1);
  assert.strictEqual(calls.length, 0, 'outside x range');
  const slow = mk(box({ floor: false, sensors: [{ id: 'a', x0: 150, x1: 250, y: 400, dir: 1, min: 500 }] }), rules);
  put(slow.e.balls[0], 200, 395, 0, 100);
  run(slow, 0.1);
  assert.strictEqual(calls.length, 0, 'too slow');
  const fast = mk(box({ floor: false, sensors: [{ id: 'a', x0: 150, x1: 250, y: 400, dir: 1, min: 500 }] }), rules);
  put(fast.e.balls[0], 200, 395, 0, 900);
  run(fast, 0.1);
  assert.strictEqual(calls.length, 1, 'fast enough');
});

test('a spinner crossed by a ball emits spin events and calls rules.spin', function () {
  let n = 0;
  const t = mk(box({ floor: false, spinners: [{ id: 'sp', x: 200, y: 400, w: 30 }] }), { spin: function (s) { n++; assert.strictEqual(s.id, 'sp'); } });
  put(t.e.balls[0], 200, 395, 0, 600);
  run(t, 1.5);
  const spins = evs(t, 'spin');
  assert.ok(spins.length >= 3, 'spins ' + spins.length);
  assert.strictEqual(spins[0].v, 'sp');
  assert.strictEqual(n, spins.length);

  const miss = mk(box({ floor: false, spinners: [{ id: 'sp', x: 200, y: 400, w: 30 }] }));
  put(miss.e.balls[0], 300, 395, 0, 600);
  run(miss, 1);
  assert.strictEqual(evs(miss, 'spin').length, 0, 'outside the width');
});

/* ---------- ramps ---------- */

function rampDef(over) {
  const r = Object.assign({
    i: 0, name: 'r', ex0: 150, ex1: 250, ey: 500, min: 300, dec: 500, floor: 100, crest: 2, ride: 400,
    path: [{ x: 200, y: 500, h: 0 }, { x: 200, y: 400, h: 0.5 }, { x: 200, y: 300, h: 1 }, { x: 200, y: 200, h: 1 }],
    exit: { x: 100, y: 150, vx: 0, vy: 200 }
  }, over || {});
  // a small shelf for the exit to land on, off to the left of the ramp
  return box({ floor: false, ramps: [r] });
}
function rampTable(over, rules) {
  const def = rampDef(over);
  def.segs.push({ x1: 20, y1: 300, x2: 180, y2: 300 });
  return mk(def, rules);
}

test('a ramp is entered at or above min speed inside ex0..ex1, emits ramp at the crest and rides to the exit', function () {
  const order = [];
  const t = rampTable({}, {
    rampEnter: function (r) { order.push('enter'); },
    rampCrest: function (r, b) { order.push('crest'); assert.ok(b.h > 0.9, 'height at the crest ' + b.h); },
    rampExit: function () { order.push('exit'); }
  });
  const b = t.e.balls[0];
  put(b, 200, 500.1, 0, -400);
  t.e.step(DT);
  grab(t);
  assert.strictEqual(b.rp, 0, 'entered the ramp');
  assert.ok(b.h >= 0);
  assert.ok(run(t, 2, function () { return seen(t, 'ramp'); }), 'no crest');
  const ramp = evs(t, 'ramp')[0];
  assert.strictEqual(ramp.v, 0);
  assert.ok(Math.abs(ramp.x - 200) < 1 && Math.abs(ramp.y - 300) < 1, 'crest at ' + ramp.x + ',' + ramp.y);
  assert.strictEqual(b.rp, 0, 'still on the ramp just after the crest');
  assert.ok(run(t, 1, function () { return b.rp < 0; }), 'never left the ramp');
  assert.deepStrictEqual(order, ['enter', 'crest', 'exit']);
  assert.ok(Math.abs(b.x - 100) < 4 && b.y > 140 && b.y < 175, 'exit at ' + b.x + ',' + b.y);
  assert.strictEqual(b.h, 0);
  assert.ok(!seen(t, 'rampFail'));
});

test('a ramp is not entered below min speed, or outside ex0..ex1', function () {
  let enters = 0;
  const rules = { rampEnter: function () { enters++; } };
  const slow = rampTable({}, rules);
  put(slow.e.balls[0], 200, 500.1, 0, -200);
  run(slow, 0.1);
  assert.strictEqual(enters, 0, 'too slow');
  assert.strictEqual(slow.e.balls[0].rp, -1);
  const wide = rampTable({}, rules);
  put(wide.e.balls[0], 120, 500.1, 0, -600);
  run(wide, 0.1);
  assert.strictEqual(enters, 0, 'outside ex0..ex1');
  const side = rampTable({}, rules);
  put(side.e.balls[0], 200, 520, 0, 400);       // coming down through the entrance does not count
  run(side, 0.2);
  assert.strictEqual(enters, 0, 'wrong direction');
  const ok = rampTable({}, rules);
  put(ok.e.balls[0], 200, 500.1, 0, -600);
  run(ok, 0.05);
  assert.strictEqual(enters, 1, 'control: fast enough and inside');
});

// engine.js rampStep clamps the climb speed at r.floor, so with floor 0 it stops at 0 and the ball hangs on the
// ramp for ever instead of rolling back (rs never reaches 0 again). The header says floor 0 "can stall".
test('with floor 0 a weak climb stalls, rolls back and emits rampFail', { todo: 'engine: with floor 0 the climb speed is clamped at 0, so the ball sticks on the ramp and rampFail never fires' }, function () {
  let fails = 0;
  const t = rampTable({ floor: 0 }, { rampFail: function () { fails++; } });
  const b = t.e.balls[0];
  put(b, 200, 500.1, 0, -400);
  run(t, 4, function () { return seen(t, 'rampFail'); });
  assert.strictEqual(evs(t, 'rampFail').length, 1);
  assert.strictEqual(evs(t, 'rampFail')[0].v, 0);
  assert.strictEqual(fails, 1);
  assert.ok(!seen(t, 'ramp'), 'it never reached the crest');
  assert.strictEqual(b.rp, -1);
  assert.ok(b.y > 500, 'back below the entrance: ' + b.y);
});

test('with floor above 0 the same climb does not stall', function () {
  const t = rampTable({ floor: 100 });
  put(t.e.balls[0], 200, 500.1, 0, -400);
  run(t, 2);
  assert.ok(seen(t, 'ramp'));
  assert.ok(!seen(t, 'rampFail'));
});

/* ---------- plunger, ball saver, balls ---------- */

test('launch() works only with a ball resting in the lane, and sets the ball saver', function () {
  const t = mk(box());
  const e = t.e;
  run(t, 0.5);                                      // the ball settles at the foot of the lane
  assert.ok(e.inLane(), 'ball in the lane');
  const b = e.balls[0];
  assert.strictEqual(e.st.save, 0);
  assert.strictEqual(e.launch(0.5), true);
  assert.ok(Math.abs(b.vy - -(1080 + 560 * 0.5)) < 1, 'vy ' + b.vy);
  assert.strictEqual(e.st.save, 6);
  grab(t);
  assert.strictEqual(evs(t, 'launch')[0].v, 0.5);
  assert.strictEqual(e.launch(0.5), false, 'the ball is already moving');

  const out = mk(box());
  put(out.e.balls[0], 200, 300);
  assert.strictEqual(out.e.inLane(), false);
  assert.strictEqual(out.e.launch(1), false, 'no ball in the lane');

  const before = mk(box(), {}, true);
  assert.strictEqual(before.e.launch(1), false, 'no game running');
});

test('launch() power is clamped to 0..1 and a used saver is not given again', function () {
  const t = mk(box());
  run(t, 0.5);
  t.e.st.saveUsed = true;
  assert.strictEqual(t.e.launch(7), true);
  assert.ok(Math.abs(t.e.balls[0].vy - -(1080 + 560)) < 1);
  assert.strictEqual(t.e.st.save, 0, 'saver already used on this ball');
});

test('a ball lost while st.save > 0 comes back with a save event', function () {
  let saved = 0, ends = 0;
  const t = mk(box(), { saved: function () { saved++; }, ballEnd: function () { ends++; return false; } });
  const e = t.e;
  e.st.save = 5;
  lose(t);
  assert.ok(seen(t, 'save'));
  assert.strictEqual(saved, 1);
  assert.strictEqual(ends, 0, 'not a real ball end');
  assert.ok(!seen(t, 'drain'));
  assert.strictEqual(e.st.ball, 1);
  assert.strictEqual(e.st.save, 0);
  assert.strictEqual(e.st.saveUsed, true);
  assert.strictEqual(e.balls.length, 1);
  assert.strictEqual(e.balls[0].x, e.lane.x);
  assert.ok(Math.abs(e.balls[0].y - e.lane.y) < 2, 'back in the lane at ' + e.balls[0].y);
});

test('three real drains end the game with over', function () {
  let over = 0, nexts = 0;
  const t = mk(box(), { gameOver: function () { over++; }, nextBall: function () { nexts++; } });
  const e = t.e;
  lose(t);
  assert.strictEqual(e.st.ball, 2);
  assert.strictEqual(e.st.over, false);
  lose(t);
  assert.strictEqual(e.st.ball, 3);
  assert.strictEqual(e.st.over, false);
  assert.strictEqual(seen(t, 'over'), false);
  lose(t);
  assert.strictEqual(e.st.over, true);
  assert.strictEqual(e.st.ball, 3, 'ball number stays at the last ball');
  assert.deepStrictEqual(names(t).filter(function (n) { return n === 'drain' || n === 'over'; }), ['drain', 'drain', 'over']);
  assert.strictEqual(over, 1);
  assert.strictEqual(nexts, 2);
  // after game over nothing runs
  const score = e.st.score, time = e.clock();
  run(t, 0.2);
  assert.strictEqual(e.clock(), time);
  assert.strictEqual(e.st.score, score);
});

test('the game is as long as def.balls says', function () {
  const t = mk(box({ balls: 2 }));
  lose(t);
  assert.strictEqual(t.e.st.over, false);
  lose(t);
  assert.strictEqual(t.e.st.over, true);
});

test('ballEnd() returning true replays the same ball number and emits shootAgain', function () {
  let calls = 0;
  const t = mk(box(), { ballEnd: function () { calls++; return calls === 1; } });
  const e = t.e;
  lose(t);
  assert.strictEqual(e.st.ball, 1, 'same ball number');
  assert.ok(seen(t, 'shootAgain'));
  assert.ok(seen(t, 'drain'));
  assert.strictEqual(e.balls.length, 1);
  assert.strictEqual(e.balls[0].x, e.lane.x);
  lose(t);
  assert.strictEqual(calls, 2);
  assert.strictEqual(e.st.ball, 2, 'the second drain is a normal one');
  assert.strictEqual(evs(t, 'shootAgain').length, 1);
});

test('addBall() during play feeds another ball, and with st.mb the mbend event fires when one is left', function () {
  let mbEnds = 0;
  const t = mk(box(), { mbEnd: function () { mbEnds++; } });
  const e = t.e;
  put(e.balls[0], 200, 300);
  e.addBall();
  assert.strictEqual(e.st.queue, 1);
  e.step(DT);
  grab(t);
  assert.strictEqual(e.st.queue, 0);
  assert.strictEqual(e.balls.length, 2);
  assert.ok(e.balls[1].vy < -1300, 'the fed ball is fired up the lane: ' + e.balls[1].vy);
  assert.strictEqual(evs(t, 'launch').length, 1);

  e.st.mb = true;
  run(t, 0.1);
  assert.strictEqual(e.st.mb, true, 'two balls: multiball goes on');
  assert.strictEqual(mbEnds, 0);
  put(e.balls[0], 200, 800);
  e.step(DT);
  grab(t);
  assert.strictEqual(e.balls.length, 1);
  assert.strictEqual(e.st.mb, false);
  assert.strictEqual(evs(t, 'mbend').length, 1);
  assert.strictEqual(mbEnds, 1);
  assert.strictEqual(e.st.ball, 1, 'the game goes on with the same ball');
  assert.ok(!seen(t, 'drain'));
});

/* ---------- scoring ---------- */

test('pts(n) applies rules.scoreX()', function () {
  let x = 3;
  const t = mk(box(), { scoreX: function () { return x; } });
  t.e.pts(100);
  assert.strictEqual(t.e.st.score, 300);
  x = 1.5;
  t.e.pts(5);                                    // 7.5 rounds to 8
  assert.strictEqual(t.e.st.score, 308);
});

test('pts(n) uses st.mult when the rules have no scoreX', function () {
  const t = mk(box());
  t.e.st.mult = 4;
  t.e.pts(10);
  assert.strictEqual(t.e.st.score, 40);
});

test('rules.tick and rules.gravity are honoured, and newGame calls rules.newGame', function () {
  let ticks = 0, news = 0;
  const t = mk(box(), { tick: function () { ticks++; }, gravity: function () { return 0; }, newGame: function () { news++; } });
  assert.strictEqual(news, 1);
  put(t.e.balls[0], 200, 300);
  run(t, 0.25);
  assert.strictEqual(ticks, 0.25 / DT * 8);
  assert.ok(Math.abs(t.e.balls[0].y - 300) < 1, 'no gravity, no fall: ' + t.e.balls[0].y);
});
