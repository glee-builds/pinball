'use strict';
/*
 * The shared lower layout (makeEngine.standardLower in shared/engine.js). Every table starts its
 * segment list with it, so a new table that calls it gets the same lower third.
 *
 *   node --test test/layout.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const load = require('./helpers/load');

// The standard layout is 4 walls and rests, 28 arc pieces, 2 guides, 2 slopes, 6 sling segments and the gate.
const STANDARD = 4 + 28 + 2 + 2 + 6 + 1;

function standard() {
  const ctx = vm.createContext({});
  vm.runInContext(load.readFile('shared/engine.js'), ctx);
  return vm.runInContext('var sb = makeEngine.segBuilder(); var std = makeEngine.standardLower(sb.add); ({ segs: sb.segs, std: std })', ctx);
}

function plain(x) {
  return JSON.parse(JSON.stringify(x));
}

test('standardLower pushes the expected number of segments', () => {
  const r = standard();
  assert.strictEqual(r.segs.length, STANDARD);
  assert.strictEqual(r.segs.filter((s) => s.arc).length, 28);
  assert.strictEqual(r.segs.filter((s) => s.id === 'sling').length, 2);
  assert.strictEqual(r.segs[STANDARD - 1].id, 'gate');
});

test('standardLower returns the lower flipper pair and four bottom lanes', () => {
  const r = standard();
  assert.strictEqual(r.std.flippers.length, 2);
  assert.deepStrictEqual(plain(r.std.flippers.map((f) => f.key)), [0, 1]);
  assert.strictEqual(r.std.lanes.length, 4);
  assert.deepStrictEqual(plain(r.std.lanes.map((l) => l.i)), [0, 1, 2, 3]);
});

test('add returns the segment it pushes and copies the extra properties', () => {
  const ctx = vm.createContext({});
  vm.runInContext(load.readFile('shared/engine.js'), ctx);
  const s = plain(vm.runInContext('var b = makeEngine.segBuilder(); b.add(1, 2, 3, 4, { id: "x", e: 0.3 })', ctx));
  assert.deepStrictEqual(s, { x1: 1, y1: 2, x2: 3, y2: 4, id: 'x', e: 0.3 });
});

test('every table starts with the standard segments, identical across tables', () => {
  const std = plain(standard().segs);
  const first = {};
  ['canyon', 'bigtop'].forEach((id) => {
    const sim = load.makeTableLoader(id)(1);
    assert.ok(sim.segs.length > STANDARD, id + ' adds its own segments after the standard ones');
    first[id] = plain(sim.segs.slice(0, STANDARD));
    // the engine fills in defaults (e, kick) on each segment, so compare only what the layout sets
    first[id].forEach((s, k) => {
      Object.keys(std[k]).forEach((key) => assert.strictEqual(s[key], std[k][key], id + ' segment ' + k + ' ' + key));
    });
    assert.deepStrictEqual(plain(sim.flippers.slice(0, 2)), plain(standard().std.flippers).map((f, k) => Object.assign({}, sim.flippers[k], f)), id);
    assert.deepStrictEqual(plain(sim.sensors.filter((n) => n.id === 'lane').map((n) => n.i)), [0, 1, 2, 3], id);
  });
  assert.deepStrictEqual(first.canyon, first.bigtop);
});

test('makeEngine.saver raises the saver and re-arms it, never lowers it', () => {
  const ctx = vm.createContext({});
  vm.runInContext(load.readFile('shared/engine.js'), ctx);
  const r = plain(
    vm.runInContext(
      'var st = { save: 5, saveUsed: true }; makeEngine.saver(st, 3); var a = { save: st.save, used: st.saveUsed };' +
        'makeEngine.saver(st, 12); ({ a: a, b: { save: st.save, used: st.saveUsed } })',
      ctx
    )
  );
  assert.deepStrictEqual(r, { a: { save: 5, used: false }, b: { save: 12, used: false } });
});
