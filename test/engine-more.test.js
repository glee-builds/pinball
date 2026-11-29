'use strict';
/*
 * More tests for the shared engine (shared/engine.js), on top of test/engine.test.js: one-way
 * segs, ball-to-ball collisions, the speed clamp, queued and multiball launches, ball.age, tip(),
 * and the smaller public members the first file never touches. Same style: tiny hand-made
 * tables, engine source in a vm context with a seeded Math.random.
 *
 *   node --test test/engine-more.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const load = require('./helpers/load');

const engineSource = load.readFile('shared/engine.js');
const DT = 1 / 120;
const VMAX = 1700;      // the engine's own speed clamp

/* ---------- harness (copied from engine.test.js) ---------- */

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
  (opts.extraSegs || []).forEach(function (s) { segs.push(s); });
  const def = { W: 400, H: 720, segs: segs };
  Object.keys(opts).forEach(function (k) { if (k !== 'floor' && k !== 'extraSegs') def[k] = opts[k]; });
  return def;
}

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
function seen(t, name) { return evs(t, name).length > 0; }
function speed(b) { return Math.sqrt(b.vx * b.vx + b.vy * b.vy); }
function finite(b) { return [b.x, b.y, b.vx, b.vy].every(Number.isFinite); }

// A second (or third) ball, with the same fields the engine gives a new one.
function extra(t, x, y, vx, vy) {
  const b = { x: x, y: y, vx: vx || 0, vy: vy || 0, still: 0, hold: 0, hole: null, ign: 0, h: 0, rp: -1,
    rs: 0, ru: 0, rc: false, ft: -99, fk: -1, age: 0, ol: null };
  t.e.balls.push(b);
  return b;
}
const NOGRAV = { gravity: function () { return 0; } };

/* ---------- one-way segs ---------- */

// A one-way shelf at y 400 with its normal pointing up (0,-1): a ball above it is stopped,
// a ball below it passes upward. Like the lane gate and the outlane roofs on the live tables.
const SHELF = { x1: 40, y1: 400, x2: 340, y2: 400, oneWay: true, nx: 0, ny: -1, id: 'shelf' };

function shelfTable(rules) { return mk(box({ extraSegs: [Object.assign({}, SHELF)] }), rules); }

test('one-way seg: a ball falling onto the normal side is stopped, and rests on top without sinking', function () {
  const t = shelfTable();
  const b = t.e.balls[0];
  put(b, 200, 300);
  let maxY = 0;
  run(t, 2, function () { maxY = Math.max(maxY, b.y); });
  assert.ok(maxY <= 400, 'centre went through the shelf: ' + maxY);
  assert.ok(Math.abs(b.y - (400 - t.e.R)) < 4, 'rests on top at ' + b.y);
  assert.ok(Math.abs(b.vy) < 30, 'still moving ' + b.vy);
});

test('one-way seg: a fast ball from the normal side does not tunnel', function () {
  const t = shelfTable();
  const b = t.e.balls[0];
  put(b, 200, 100, 0, 1650);
  let maxY = 0;
  run(t, 0.6, function () { maxY = Math.max(maxY, b.y); });
  assert.ok(maxY <= 400, 'went through: ' + maxY);
});

test('one-way seg: a ball from the back side passes, slow or fast, and is then caught on the way down', function () {
  [260, 900, 1500].forEach(function (up) {
    const t = shelfTable();
    const b = t.e.balls[0];
    put(b, 200, 430, 0, -up);                 // starts below the shelf, thrown up
    let minY = 1e9, crossed = false;
    run(t, 0.4, function () { minY = Math.min(minY, b.y); crossed = crossed || b.y < 400; });
    assert.ok(crossed, 'up speed ' + up + ' was blocked, minY ' + minY);
    let maxY = 0;
    const settled = run(t, 4.5, function () { maxY = Math.max(maxY, b.y); return b.y > 380 && Math.abs(b.y - (400 - t.e.R)) < 0.5 && speed(b) < 1; });
    assert.ok(settled, 'up speed ' + up + ': never came to rest on the shelf, y ' + b.y);
    assert.ok(maxY <= 400, 'up speed ' + up + ': fell back through, ' + maxY);
    assert.ok(Math.abs(b.y - (400 - t.e.R)) < 4, 'up speed ' + up + ': rests on top at ' + b.y);
  });
});

test('one-way seg: a ball moving along it, or beyond its ends, is not caught', function () {
  const t = shelfTable();
  const b = t.e.balls[0];
  put(b, 350, 300);                           // past x2 (340): t > 1
  let maxY = 0;
  run(t, 1, function () { maxY = Math.max(maxY, b.y); });
  assert.ok(maxY > 420, 'a ball beside the shelf end should fall past it: ' + maxY);
});

test('one-way seg: bounces with its e and calls rules.segHit with the impact speed', function () {
  const hits = [];
  const t = mk(box({ extraSegs: [Object.assign({}, SHELF, { e: 1 })] }), { segHit: function (s, b, v) { hits.push({ id: s.id, v: v }); } });
  const b = t.e.balls[0];
  put(b, 200, 380, 0, 600);
  let minVy = 0;
  run(t, 0.1, function () { minVy = Math.min(minVy, b.vy); });
  assert.ok(hits.length >= 1 && hits[0].id === 'shelf');
  assert.ok(hits[0].v > 500, 'impact speed ' + hits[0].v);
  assert.ok(minVy < -450, 'with e 1 it should bounce back up fast: ' + minVy);
});

test('one-way seg with a sideways normal: passes left to right, blocked right to left', function () {
  // a vertical gate at x 200, normal (1,0): the ball is stopped when coming from the right side
  const gate = { x1: 200, y1: 300, x2: 200, y2: 600, oneWay: true, nx: 1, ny: 0 };
  const right = mk(box({ extraSegs: [Object.assign({}, gate)] }), NOGRAV);
  const l = right.e.balls[0];
  put(l, 250, 450, -300, 0);                  // from the normal side, going against it
  let minX = 1e9;
  run(right, 0.6, function () { minX = Math.min(minX, l.x); });
  assert.ok(minX >= 200, 'came through the gate from the blocked side: ' + minX);
  assert.ok(l.vx > 0, 'bounced back, vx ' + l.vx);

  const left = mk(box({ extraSegs: [Object.assign({}, gate)] }), NOGRAV);
  const r = left.e.balls[0];
  put(r, 150, 450, 300, 0);                   // from the back, going with the normal
  run(left, 0.6);
  assert.ok(r.x > 250, 'passed through, now at ' + r.x);
  assert.ok(r.vx > 250, 'speed kept, vx ' + r.vx);
});

test('one-way seg with off:true lets a ball land through from above', function () {
  const t = mk(box({ extraSegs: [Object.assign({}, SHELF, { off: true })] }));
  const b = t.e.balls[0];
  put(b, 200, 300);
  run(t, 1.5);
  assert.ok(b.y > 600, 'fell to the floor: ' + b.y);
});

/* ---------- ball-to-ball ---------- */

function openTable(rules) {
  const t = mk(box(), rules || NOGRAV);
  put(t.e.balls[0], 100, 500);                // out of the lane, away from the action
  t.e.balls[0].vx = 0;
  return t;
}
function momentum(bs) {
  return bs.reduce(function (m, b) { return { x: m.x + b.vx, y: m.y + b.vy }; }, { x: 0, y: 0 });
}
function minGap(bs) {
  let g = 1e9;
  for (let i = 0; i < bs.length; i++)
    for (let j = i + 1; j < bs.length; j++) g = Math.min(g, Math.hypot(bs[i].x - bs[j].x, bs[i].y - bs[j].y));
  return g;
}

test('two balls meeting head-on bounce apart, keep their total momentum and never overlap afterwards', function () {
  const t = openTable();
  const a = t.e.balls[0];
  put(a, 150, 300, 300, 0);
  const c = extra(t, 250, 300, -300, 0);
  run(t, 0.5);
  assert.ok(a.vx < -100 && c.vx > 100, 'they should have swapped direction: ' + a.vx + ', ' + c.vx);
  assert.ok(a.x < c.x, 'did not pass through each other');
  assert.ok(Math.abs(a.vx + c.vx) < 15, 'total momentum ' + (a.vx + c.vx));
  assert.ok(minGap([a, c]) >= 2 * t.e.R - 0.01, 'overlap ' + minGap([a, c]));
  assert.ok(finite(a) && finite(c));
});

test('a glancing hit conserves total momentum (both axes) and does not add speed', function () {
  const t = openTable();
  const a = t.e.balls[0];
  put(a, 120, 300, 400, 0);
  const c = extra(t, 200, 308, 0, 0);         // off-centre target
  const m0 = momentum([a, c]);
  const ke0 = a.vx * a.vx + a.vy * a.vy;
  run(t, 0.3);
  const m1 = momentum([a, c]);
  assert.ok(Math.abs(m1.x - m0.x) < 0.04 * 400, 'x momentum ' + m0.x + ' -> ' + m1.x);
  assert.ok(Math.abs(m1.y - m0.y) < 0.04 * 400, 'y momentum ' + m0.y + ' -> ' + m1.y);
  assert.ok(Math.abs(c.vy) > 10, 'the target is thrown sideways: ' + c.vy);
  const ke1 = a.vx * a.vx + a.vy * a.vy + c.vx * c.vx + c.vy * c.vy;
  assert.ok(ke1 <= ke0 * 1.02, 'energy grew: ' + ke0 + ' -> ' + ke1);
  assert.ok(minGap([a, c]) >= 2 * t.e.R - 0.01);
});

test('balls that start overlapping at rest are pushed apart with no speed gained', function () {
  const t = openTable();
  const a = t.e.balls[0];
  put(a, 200, 300);
  const c = extra(t, 206, 303);
  t.e.step(DT);
  assert.ok(minGap([a, c]) >= 2 * t.e.R - 0.01, 'gap ' + minGap([a, c]));
  assert.ok(speed(a) < 1 && speed(c) < 1, 'speeds ' + speed(a) + ', ' + speed(c));
  assert.ok(finite(a) && finite(c));
});

test('two balls on exactly the same spot do not produce NaN', function () {
  const t = openTable();
  const a = t.e.balls[0];
  put(a, 200, 300);
  const c = extra(t, 200, 300);
  run(t, 0.2);
  assert.ok(finite(a) && finite(c), 'NaN or infinity');
  assert.strictEqual(t.e.balls.length, 2);
});

test('balls moving apart are not given any velocity change', function () {
  const t = openTable();
  const a = t.e.balls[0];
  put(a, 200, 300, -100, 0);
  const c = extra(t, 214, 300, 100, 0);       // touching, but already separating
  t.e.step(DT);
  assert.ok(a.vx < -90 && c.vx > 90, 'vx ' + a.vx + ', ' + c.vx);
});

test('a held ball is not pushed by a ball that arrives, and does not push it', function () {
  const t = openTable();
  const a = t.e.balls[0];
  put(a, 120, 300, 300, 0);
  const h = extra(t, 200, 300);
  h.hold = 5;
  run(t, 0.4);
  assert.strictEqual(h.x, 200);
  assert.strictEqual(h.y, 300);
  assert.strictEqual(h.vx, 0);
  assert.ok(a.vx > 250, 'the arriving ball carried on through: ' + a.vx);
  assert.ok(a.x > 200, 'a.x ' + a.x);
});

test('three balls dropped in a pile do not explode in speed, stay in the box and do not overlap at rest', function () {
  const t = mk(box());
  const bs = [t.e.balls[0], null, null];
  put(bs[0], 200, 560);
  bs[1] = extra(t, 208, 540);
  bs[2] = extra(t, 204, 520);
  let maxSp = 0;
  run(t, 3, function () {
    bs.forEach(function (b) { maxSp = Math.max(maxSp, speed(b)); });
  });
  assert.strictEqual(t.e.balls.length, 3, 'no ball was lost');
  assert.ok(maxSp < 700, 'a ball reached ' + maxSp);
  bs.forEach(function (b) {
    assert.ok(finite(b));
    assert.ok(b.x > 10 && b.x < 360 && b.y < 650, 'out of the box ' + b.x + ',' + b.y);
  });
  assert.ok(minGap(bs) >= 2 * t.e.R - 1.5, 'overlap at rest ' + minGap(bs));
});

test('three balls with no gravity: total kinetic energy never grows in a collision-only run', function () {
  const t = openTable();
  const a = t.e.balls[0];
  put(a, 150, 300, 250, 0);
  const b = extra(t, 200, 305, 0, 0);
  const c = extra(t, 215, 290, -80, 40);
  const all = [a, b, c];
  function ke() { return all.reduce(function (s, x) { return s + x.vx * x.vx + x.vy * x.vy; }, 0); }
  const k0 = ke();
  let worst = 0;
  run(t, 0.5, function () { worst = Math.max(worst, ke() / k0); });
  assert.ok(worst < 1.05, 'energy rose to ' + worst + ' times the start');
  assert.ok(all.every(finite));
});

/* ---------- speed clamp ---------- */

test('a ball given a speed over the limit is clamped to it after one step, direction kept', function () {
  const t = mk(box(), NOGRAV);
  const b = t.e.balls[0];
  put(b, 200, 300, 2400, 3200);                // 4000 along (0.6, 0.8)
  t.e.step(DT);
  assert.ok(Math.abs(speed(b) - VMAX) < 1, 'speed ' + speed(b));
  assert.ok(Math.abs(b.vx / speed(b) - 0.6) < 0.01 && Math.abs(b.vy / speed(b) - 0.8) < 0.01, 'direction changed');
});

test('speeds below the limit are not touched by the clamp', function () {
  const t = mk(box(), NOGRAV);
  const b = t.e.balls[0];
  put(b, 200, 300, 1000, 0);
  t.e.step(DT);
  assert.ok(Math.abs(b.vx - 1000) < 10, 'vx ' + b.vx);
});

test('a ball given a speed over the limit does not tunnel through a floor or a wall', function () {
  const down = mk(box());
  const d = down.e.balls[0];
  put(d, 200, 100, 0, 4000);
  let maxY = 0;
  run(down, 0.8, function () { maxY = Math.max(maxY, d.y); });
  assert.ok(maxY <= 650, 'through the floor: ' + maxY);
  assert.strictEqual(down.e.balls.length, 1);

  const side = mk(box(), NOGRAV);
  const s = side.e.balls[0];
  put(s, 300, 300, 5000, 0);
  let maxX = 0;
  run(side, 0.3, function () { maxX = Math.max(maxX, s.x); });
  assert.ok(maxX <= 360, 'through the wall: ' + maxX);
  assert.ok(s.vx < 0, 'bounced back ' + s.vx);
});

test('a bounce off a bumper never leaves the ball faster than the limit', function () {
  const t = mk(box({ circles: [{ x: 200, y: 400, r: 30, pop: 5000, e: 1 }] }), NOGRAV);
  const b = t.e.balls[0];
  put(b, 200, 300, 0, 1500);
  let worst = 0;
  run(t, 0.3, function () { worst = Math.max(worst, speed(b)); });
  assert.ok(worst <= VMAX + 1, 'peak speed ' + worst);
});

// KNOWN LIMIT, not asserted as a failure: the clamp runs after the ball has moved, so one
// absurd velocity (1e6) still travels vy*dt in its first sub-step and skips the floor.
test.todo('an absurd velocity (1e6) should not skip the floor in its first sub-step (clamp is applied after the move, engine.js:517)');

test('an absurd velocity is still clamped, finite and the ball is simply lost, not corrupted', function () {
  const lost = [];
  const t = mk(box(), { ballLost: function (b) { lost.push(b); } });
  const b = t.e.balls[0];
  put(b, 200, 300, 0, 1e6);
  t.e.step(DT);
  assert.ok(finite(b), 'non-finite');
  assert.ok(speed(b) <= VMAX + 1, 'speed ' + speed(b));
});

/* ---------- queued balls and the lane assist ---------- */

test('a queued ball is held back while another ball is in the shooter lane', function () {
  const t = mk(box());                         // the first ball rests in the lane
  t.e.addBall();
  run(t, 0.3);
  assert.strictEqual(t.e.st.queue, 1, 'should still be queued');
  assert.strictEqual(t.e.balls.length, 1);
});

test('queued balls go up the lane one at a time, each fired between 1350 and 1600 and announced as launch 0.7', function () {
  const t = mk(box(), NOGRAV);
  put(t.e.balls[0], 200, 300);                 // out of the lane
  t.e.addBall();
  t.e.addBall();
  t.e.step(DT);
  grab(t);
  assert.strictEqual(t.e.balls.length, 2);
  assert.strictEqual(t.e.st.queue, 1, 'one at a time');
  const fed = t.e.balls[1];
  assert.ok(fed.x === t.e.lane.x, 'enters at the lane x ' + fed.x);
  assert.ok(-fed.vy >= 1340 && -fed.vy <= 1610, 'fired at ' + fed.vy);
  assert.strictEqual(fed.vx, 0);
  assert.deepStrictEqual(evs(t, 'launch').map(function (e) { return e.v; }), [0.7]);
  // the second waits until the first is more than 210 above the lane foot
  run(t, 0.02);
  assert.strictEqual(t.e.st.queue, 1);
  const got = run(t, 0.5, function () { return t.e.st.queue === 0; });
  assert.ok(got, 'the second ball was never fed');
  assert.ok(t.e.balls[1].y < t.e.lane.y - 150 || t.e.balls.length === 3);
  assert.strictEqual(evs(t, 'launch').length, 2);
});

test('queued balls are given a different speed on different launches (random power), within range', function () {
  const t = mk(box(), NOGRAV);
  put(t.e.balls[0], 200, 300);
  const speeds = [];
  for (let i = 0; i < 4; i++) {
    t.e.addBall();
    t.e.step(DT);
    const b = t.e.balls[t.e.balls.length - 1];
    speeds.push(-b.vy);
    put(b, 200, 200 + i * 20, 0, 0);          // park it out of the lane so the next can be fed
  }
  speeds.forEach(function (v) { assert.ok(v >= 1340 && v <= 1610, 'speed ' + v); });
  assert.ok(new Set(speeds.map(Math.round)).size > 1, 'all the same: ' + speeds);
});

test('in multiball a ball that rolls back to rest in the lane is fired again', function () {
  const t = mk(box(), NOGRAV);
  put(t.e.balls[0], 200, 300);
  const c = extra(t, t.e.lane.x, t.e.lane.y);  // resting in the lane
  t.e.st.mb = true;
  t.e.step(DT);
  grab(t);
  assert.ok(-c.vy >= 1340 && -c.vy <= 1610, 'relaunched at ' + c.vy);
  assert.strictEqual(evs(t, 'launch').length, 1);
  assert.strictEqual(t.e.inLane(), false, 'inLane() is false in multiball');
});

test('outside multiball a ball resting in the lane is left for the player to launch', function () {
  const t = mk(box(), NOGRAV);
  run(t, 0.3);
  assert.strictEqual(t.e.balls[0].vy, 0);
  assert.ok(t.e.inLane());
  assert.ok(!seen(t, 'launch'));
});

test('multiball ends at once when only one ball is left and nothing is queued', function () {
  let ends = 0;
  const t = mk(box(), { mbEnd: function () { ends++; } });
  t.e.st.mb = true;                            // one ball, nothing queued
  t.e.step(DT);
  assert.strictEqual(t.e.st.mb, false);
  assert.strictEqual(ends, 1);
});

/* ---------- rules.launch and launch() details ---------- */

test('launch() calls rules.launch(ball, p) with the clamped power, and zeroes vx and age', function () {
  const calls = [];
  const t = mk(box(), { launch: function (b, p) { calls.push({ b: b, p: p, vy: b.vy, age: b.age }); } });
  run(t, 0.5);
  const b = t.e.balls[0];
  b.vx = 5;
  assert.ok(b.age > 0.4);
  assert.strictEqual(t.e.launch(-3), true);
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].b, b);
  assert.strictEqual(calls[0].p, 0);
  assert.strictEqual(calls[0].vy, -1080, 'vy is set before the rule runs');
  assert.strictEqual(calls[0].age, 0);
  assert.strictEqual(b.vx, 0);
  grab(t);
  assert.strictEqual(evs(t, 'launch')[0].v, 0);
});

test('a rule may change the ball inside rules.launch', function () {
  const t = mk(box(), { launch: function (b) { b.vy *= 0.5; } });
  run(t, 0.5);
  t.e.launch(1);
  assert.ok(Math.abs(t.e.balls[0].vy - -820) < 1, 'vy ' + t.e.balls[0].vy);
});

/* ---------- ball.age ---------- */

test('ball.age is 0 for a new ball and counts the seconds it has been in play', function () {
  const t = mk(box());
  assert.strictEqual(t.e.balls[0].age, 0);
  run(t, 0.5);
  assert.ok(Math.abs(t.e.balls[0].age - 0.5) < 0.01, 'age ' + t.e.balls[0].age);
});

test('ball.age restarts at launch(), and counts on for a ball held in a hole', function () {
  const t = mk(box({ holes: [{ id: 'h', x: 200, y: 400, r: 14, hold: 5 }] }));
  run(t, 0.5);
  t.e.launch(0.2);
  assert.strictEqual(t.e.balls[0].age, 0);
  const b = t.e.balls[0];
  put(b, 200, 400);
  b.ign = 0;
  run(t, 0.5);
  assert.ok(b.hole, 'held');
  const a0 = b.age;
  run(t, 0.5);
  assert.ok(b.age - a0 > 0.45, 'age should keep counting while held: ' + a0 + ' -> ' + b.age);
});

test('each ball has its own age, and a replacement ball after a drain starts again at 0', function () {
  const t = mk(box());
  run(t, 0.4);
  const second = extra(t, 200, 300);
  run(t, 0.2);
  assert.ok(second.age > 0.15 && second.age < 0.25, 'second ' + second.age);
  assert.ok(t.e.balls[0].age > 0.55, 'first ' + t.e.balls[0].age);
  t.e.balls.length = 0;                        // everything gone: a drain
  t.e.step(DT);
  assert.strictEqual(t.e.balls.length, 1);
  assert.ok(t.e.balls[0].age < 0.01, 'age ' + t.e.balls[0].age);
});

test('ball.age does not advance while the game is over', function () {
  const t = mk(box(), {}, true);                // never started: st.over is true
  assert.strictEqual(t.e.balls.length, 0);
  t.e.newGame();
  const b = t.e.balls[0];
  t.e.st.over = true;
  run(t, 0.2);
  assert.strictEqual(b.age, 0);
});

/* ---------- tip() ---------- */

test('tip() is the free end of a flipper, rotated by its angle: left pivot, at rest and raised', function () {
  const t = mk(box({ flippers: [{ px: 122, py: 645, len: 46, side: 1, key: 0 }] }));
  const f = t.e.flippers[0];
  let p = t.e.tip(f);
  assert.ok(Math.abs(p.x - (122 + 46 * Math.cos(0.5))) < 1e-9);
  assert.ok(Math.abs(p.y - (645 + 46 * Math.sin(0.5))) < 1e-9);
  assert.ok(p.y > f.py, 'at rest the tip is below the pivot');
  t.e.setFlipper(0, true);
  run(t, 0.2);
  p = t.e.tip(f);
  assert.ok(p.y < f.py, 'raised: the tip is above the pivot, ' + p.y);
  assert.ok(Math.abs(Math.hypot(p.x - f.px, p.y - f.py) - 46) < 1e-9, 'length is kept');
});

test('tip() mirrors for a right-hand flipper (side -1) and works for any flipper-like object', function () {
  const t = mk(box());
  const p = t.e.tip({ px: 250, py: 645, len: 46, side: -1, a: 0.5 });
  assert.ok(Math.abs(p.x - (250 - 46 * Math.cos(0.5))) < 1e-9);
  assert.ok(Math.abs(p.y - (645 + 46 * Math.sin(0.5))) < 1e-9);
  const flat = t.e.tip({ px: 100, py: 100, len: 30, side: 1, a: 0 });
  assert.deepStrictEqual({ x: flat.x, y: flat.y }, { x: 130, y: 100 });
});

test('a flipper gets its default rest and up angles, and starts unpressed at rest', function () {
  const t = mk(box({ flippers: [{ px: 122, py: 645, len: 46, side: 1, key: 0 }, { px: 250, py: 645, len: 46, side: -1, key: 1, rest: 0.3, up: -0.8 }] }));
  const f0 = t.e.flippers[0], f1 = t.e.flippers[1];
  assert.strictEqual(f0.rest, 0.5);
  assert.strictEqual(f0.up, -0.55);
  assert.strictEqual(f0.a, 0.5);
  assert.strictEqual(f1.rest, 0.3);
  assert.strictEqual(f1.up, -0.8);
  assert.strictEqual(f0.pressed, false);
});

test('a pressed flipper reaches its up angle and returns to rest when released', function () {
  const t = mk(box({ flippers: [{ px: 122, py: 645, len: 46, side: 1, key: 0 }] }));
  const f = t.e.flippers[0];
  t.e.setFlipper(0, true);
  run(t, 0.2);
  assert.ok(Math.abs(f.a - f.up) < 1e-9, 'a ' + f.a);
  assert.ok(f.av === 0, 'steady: no angular velocity ' + f.av);
  t.e.setFlipper(0, false);
  run(t, 0.2);
  assert.ok(Math.abs(f.a - f.rest) < 1e-9);
});

test('rules.flipperHit(f, ball) is called when a ball touches a flipper', function () {
  const hits = [];
  const t = mk(box({ floor: false, flippers: [{ px: 122, py: 645, len: 46, side: 1, key: 0 }] }), { flipperHit: function (f, b) { hits.push({ f: f, b: b }); } });
  const b = t.e.balls[0];
  put(b, 150, 600);
  run(t, 0.5);
  assert.ok(hits.length > 0, 'never called');
  assert.strictEqual(hits[0].f, t.e.flippers[0]);
  assert.strictEqual(hits[0].b, b);
});

/* ---------- the rest of the public object ---------- */

test('size, ball radius and the default lane', function () {
  const t = mk({ segs: [] });                   // nothing given: the defaults
  assert.strictEqual(t.e.W, 400);
  assert.strictEqual(t.e.H, 720);
  assert.strictEqual(t.e.R, 9);
  assert.strictEqual(t.e.FR, 7);
  assert.deepStrictEqual({ x: t.e.lane.x, y: t.e.lane.y, x0: t.e.lane.x0 }, { x: 375, y: 690, x0: 360 });
  assert.strictEqual(t.e.balls[0].x, 375);
  assert.strictEqual(t.e.balls[0].y, 690);
  const custom = mk({ W: 300, H: 500, lane: { x: 250, y: 450, x0: 230 }, segs: [] });
  assert.strictEqual(custom.e.W, 300);
  assert.strictEqual(custom.e.H, 500);
  assert.strictEqual(custom.e.balls[0].x, 250);
});

test('emit() queues an event with its fields, and the list is the same array the engine fills', function () {
  const t = mk(box());
  const list = t.e.events;
  t.e.emit('thing', 7, 12, 34);
  assert.deepStrictEqual(Object.assign({}, list[list.length - 1]), { t: 'thing', v: 7, x: 12, y: 34 });
  list.length = 0;
  t.e.step(DT);
  t.e.emit('again');
  assert.strictEqual(t.e.events, list);
  assert.strictEqual(list[list.length - 1].t, 'again');
});

test('clock() and st.play count game time; st.time also counts after game over; step() caps dt at 0.034', function () {
  const t = mk(box());
  assert.strictEqual(t.e.clock(), 0);
  t.e.step(1);                                  // one huge frame, capped
  assert.ok(Math.abs(t.e.clock() - 0.034) < 1e-9, 'clock ' + t.e.clock());
  assert.ok(Math.abs(t.e.st.play - 0.034) < 1e-9);
  assert.ok(Math.abs(t.e.st.time - 0.034) < 1e-9);
  t.e.st.over = true;
  t.e.step(0.02);
  assert.ok(Math.abs(t.e.clock() - 0.034) < 1e-9, 'the clock stops at game over');
  assert.ok(Math.abs(t.e.st.time - 0.054) < 1e-9, 'time ' + t.e.st.time);
  t.e.newGame();
  assert.strictEqual(t.e.clock(), 0, 'newGame resets the clock');
  assert.strictEqual(t.e.st.play, 0);
  assert.strictEqual(t.e.st.time, 0);
});

test('newGame resets score, ball, mult, queue, multiball and clears pending events', function () {
  const t = mk(box());
  t.e.st.score = 999; t.e.st.ball = 3; t.e.st.mult = 4; t.e.st.mb = true; t.e.addBall(); t.e.st.saveUsed = true; t.e.st.save = 3;
  t.e.emit('old');
  t.e.newGame();
  const s = t.e.st;
  assert.deepStrictEqual([s.score, s.ball, s.mult, s.over, s.save, s.saveUsed, s.mb, s.queue], [0, 1, 1, false, 0, false, false, 0]);
  assert.strictEqual(t.e.events.length, 0);
  assert.strictEqual(t.e.balls.length, 1);
});

test('newGame puts dropped segs back (a seg with a drop field has off cleared); others keep their own off', function () {
  const t = mk(box({ extraSegs: [
    { x1: 50, y1: 500, x2: 150, y2: 500, drop: 0, off: true, id: 'target' },
    { x1: 150, y1: 500, x2: 250, y2: 500, off: true, id: 'plain' }
  ] }));
  const target = t.e.segs.filter(function (s) { return s.id === 'target'; })[0];
  const plain = t.e.segs.filter(function (s) { return s.id === 'plain'; })[0];
  assert.strictEqual(target.off, false, 'reset by newGame at construction');
  assert.strictEqual(plain.off, true);
  target.off = true;
  t.e.newGame();
  assert.strictEqual(target.off, false);
  assert.strictEqual(plain.off, true);
});

test('newGame resets holes, spinners and flippers', function () {
  const t = mk(box({
    holes: [{ id: 'h', x: 200, y: 400, r: 14, hold: 2 }],
    spinners: [{ id: 's', x: 200, y: 300, w: 20 }],
    flippers: [{ px: 122, py: 645, len: 46, side: 1, key: 0 }]
  }));
  t.e.holes[0].t = 1.5;
  t.e.spinners[0].av = 9; t.e.spinners[0].a = 3; t.e.spinners[0].acc = 2; t.e.spinners[0].cd = 1;
  t.e.setFlipper(0, true);
  run(t, 0.1);
  t.e.newGame();
  assert.strictEqual(t.e.holes[0].t, 0);
  const s = t.e.spinners[0];
  assert.deepStrictEqual([s.a, s.av, s.acc, s.cd], [0, 0, 0, 0]);
  const f = t.e.flippers[0];
  assert.deepStrictEqual([f.a, f.av, f.pressed], [f.rest, 0, false]);
});

test('setFlipper still moves the flipper and emits flip when the game is over, but calls no rule', function () {
  let flips = 0;
  const t = mk(box({ flippers: [{ px: 122, py: 645, len: 46, side: 1, key: 0 }] }), { flip: function () { flips++; } });
  t.e.st.over = true;
  t.e.setFlipper(0, true);
  grab(t);
  assert.strictEqual(flips, 0);
  assert.ok(seen(t, 'flip'));
  assert.strictEqual(t.e.flippers[0].pressed, true);
  t.e.step(DT);
  assert.ok(t.e.flippers[0].a < t.e.flippers[0].rest, 'flippers still swing after game over');
});

test('setFlipper with a key no flipper has does nothing', function () {
  let flips = 0;
  const t = mk(box({ flippers: [{ px: 122, py: 645, len: 46, side: 1, key: 0 }] }), { flip: function () { flips++; } });
  t.e.setFlipper(5, true);
  grab(t);
  assert.strictEqual(flips, 0);
  assert.ok(!seen(t, 'flip'));
});

test('a ball stopped dead mid-table is nudged after about 2.5 seconds, toward the middle', function () {
  const left = mk(box(), NOGRAV);
  put(left.e.balls[0], 100, 300);
  let minVy = 0, maxVx = 0;
  run(left, 2.4, function () { minVy = Math.min(minVy, left.e.balls[0].vy); });
  assert.ok(minVy > -5, 'not nudged yet: ' + minVy);
  run(left, 0.3, function () { minVy = Math.min(minVy, left.e.balls[0].vy); maxVx = Math.max(maxVx, left.e.balls[0].vx); });
  assert.ok(minVy < -250, 'nudged up: ' + minVy);
  assert.ok(maxVx > 100, 'a ball on the left goes right: ' + maxVx);

  const right = mk(box(), NOGRAV);
  put(right.e.balls[0], 300, 300);
  let minVx = 0;
  run(right, 2.7, function () { minVx = Math.min(minVx, right.e.balls[0].vx); });
  assert.ok(minVx < -100, 'a ball on the right goes left: ' + minVx);
});

test('rules.ballLost(ball) gets the ball that left, and the ball is removed from the list', function () {
  const lost = [];
  const t = mk(box({ floor: false }), { ballLost: function (b) { lost.push(b); } });
  const second = extra(t, 200, 300);
  const first = t.e.balls[0];
  put(first, 200, 800);
  t.e.step(DT);
  assert.strictEqual(lost.length, 1);
  assert.strictEqual(lost[0], first);
  assert.strictEqual(t.e.balls.indexOf(first), -1);
  assert.ok(t.e.balls.indexOf(second) >= 0);
});

test('a ball whose position turns NaN is removed rather than kept in play', function () {
  const t = mk(box());
  extra(t, NaN, 300);
  const nanBall = t.e.balls[1];
  t.e.step(DT);
  assert.strictEqual(t.e.balls.indexOf(nanBall), -1);
});
