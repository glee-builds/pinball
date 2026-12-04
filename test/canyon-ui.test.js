'use strict';
/*
 * Static checks for the Fossil Canyon page and its files. Nothing is skipped: a
 * renamed or missing file fails loudly.
 *
 *   node --test test/canyon-ui.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const load = require('./helpers/load');

function read(rel) { return load.readFile(rel); }

const SCRIPT_ORDER = ['shared/tables.js', 'shared/engine.js', 'tables/canyon/sim.js', 'shared/shell.js', 'shared/artkit.js', 'tables/canyon/art.js'];

/* ---------- canyon.html ---------- */

const page = read('canyon.html');

// The inline scripts (those without a src), as {code, index}.
function inlineScripts(html) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    if (/\bsrc\s*=/.test(m[1])) continue;
    if (/\btype\s*=\s*["'](?!text\/javascript|module)/i.test(m[1])) continue;   // json and templates
    out.push({ code: m[2], attrs: m[1], index: m.index });
  }
  return out;
}
function srcs(html) {
  const out = [];
  const re = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) out.push(m[1].replace(/^\.\//, '').replace(/\?.*$/, ''));
  return out;
}

test('canyon.html: every inline script compiles', function () {
  const list = inlineScripts(page);
  list.forEach(function (s, i) {
    if (/type\s*=\s*["']module/i.test(s.attrs)) return;            // modules cannot be checked with vm.Script
    assert.doesNotThrow(function () { new vm.Script(s.code, { filename: 'canyon.html#script' + i }); }, 'inline script ' + i);
  });
});

test('canyon.html: loads tables.js, engine.js, canyon sim.js, shell.js, artkit.js and art.js, in that order', function () {
  const list = srcs(page);
  const at = SCRIPT_ORDER.map(function (f) { return list.findIndex(function (s) { return s === f || s.endsWith('/' + f); }); });
  SCRIPT_ORDER.forEach(function (f, i) { assert.ok(at[i] >= 0, f + ' is not referenced'); });
  for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1], SCRIPT_ORDER[i] + ' must come after ' + SCRIPT_ORDER[i - 1]);
});

/* ---------- each file compiles ---------- */

SCRIPT_ORDER.forEach(function (f) {
  test(f + ' compiles', function () {
    assert.doesNotThrow(function () { new vm.Script(read(f), { filename: f }); });
  });
});

/* ---------- event coverage ---------- */

const shellText = read('shared/shell.js');
const artText = read('tables/canyon/art.js');

function emitted() {
  const names = {};
  [read('shared/engine.js'), read('tables/canyon/sim.js')].forEach(function (src) {
    const re = /emit\(\s*['"](\w+)['"]/g;
    let m;
    while ((m = re.exec(src))) names[m[1]] = true;
  });
  return names;
}
const KEY = /^ {4,6}(\w+): function \(e\) \{$/gm;
function keysOf(block) {
  const out = [];
  let m;
  KEY.lastIndex = 0;
  while ((m = KEY.exec(block))) out.push(m[1]);
  return out;
}
function genericKeys() {
  const start = shellText.indexOf('var GENERIC = {\n') + 'var GENERIC = {\n'.length;
  const end = shellText.indexOf('\n    };', start);
  assert.ok(end > start, 'the GENERIC table has no closing "    };"');
  return keysOf(shellText.slice(start, end));
}
function artKeys() {
  const marker = '  onEvent: {\n';
  const at = artText.indexOf(marker);
  assert.ok(at >= 0, 'art.js has no "  onEvent: {" table');
  const start = at + marker.length;
  const rest = artText.slice(start);
  const m = /^ {2}\},?$/m.exec(rest);
  assert.ok(m, 'the onEvent table has no closing "  }," line');
  return keysOf(rest.slice(0, m.index));
}

test('every event the engine or the canyon sim emits has a handler in shell.js GENERIC or art.js onEvent', function () {
  const names = Object.keys(emitted());
  assert.ok(names.length > 30, 'found only ' + names.length + ' emitted events');
  const handled = {};
  genericKeys().concat(artKeys()).forEach(function (k) { handled[k] = true; });
  const missing = names.filter(function (n) { return !handled[n]; });
  assert.deepStrictEqual(missing, [], 'events nobody handles: ' + missing.join(', '));
});

test('neither handler table handles an event that is never emitted', function () {
  const names = emitted();
  const extra = genericKeys().concat(artKeys()).filter(function (k) { return !names[k]; });
  assert.deepStrictEqual(extra, [], 'handlers for events that never fire: ' + extra.join(', '));
});

/* ---------- table picker ---------- */

// The picker is built by renderPick from PIN_TABLES (shared/tables.js); test/tables.test.js checks the markup it makes.
test('canyon.html has an empty #pick nav, filled from PIN_TABLES, and canyon is in the list', function () {
  assert.ok(/<nav\b[^>]*\bid="pick"[^>]*><\/nav>/.test(page), 'canyon.html needs an empty <nav id="pick"></nav>');
  const t = load.loadTables().tables.find(function (x) { return x.id === 'canyon'; });
  assert.ok(t, 'PIN_TABLES has no canyon entry');
  assert.strictEqual(t.href, 'canyon.html');
});

test('canyon.html links shared/shell.css and keeps only its own colours inline', function () {
  assert.ok(/<link\b[^>]*rel="stylesheet"[^>]*href="shared\/shell\.css"/.test(page), 'canyon.html does not link shared/shell.css');
  const css = (page.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi) || []).join('\n');
  assert.ok(/:root\s*\{/.test(css) && /--felt-deep\s*:/.test(css), 'the inline style should set the :root colours');
  assert.ok(css.split('\n').length < 40, 'the inline style should stay short; shared rules belong in shared/shell.css');
});

/* ---------- the new rules show up in the art, the page and the README ---------- */

test('art.js handles the dig, weather and nest events and the cache pit result', function () {
  const keys = artKeys();
  ['dig', 'digOpen', 'weatherStart', 'weatherEnd', 'nest', 'hatch', 'pit'].forEach(function (k) {
    assert.ok(keys.indexOf(k) >= 0, 'no handler for ' + k);
  });
  assert.ok(/e\.v === 'cache'/.test(artText), "the pit handler does not handle 'cache'");
});

test('the status plate names every dig in plain words', function () {
  ['CANYON LOOPS', 'HIT OLD REX', 'HIT THE PTERO', 'BOULDER HITS', 'BREAK THE ROCK LAYERS', 'DROP IN THE DIG PIT'].forEach(function (t) {
    assert.ok(artText.indexOf(t) >= 0, 'art.js never says ' + t);
  });
  ['SANDSTORM', 'FLASH FLOOD', 'METEOR SHOWER'].forEach(function (t) {
    assert.ok(artText.indexOf(t) >= 0, 'art.js never says ' + t);
  });
});

test('canyon.html and the README describe the new rules, and no text says multipliers stack', function () {
  const how = page.slice(page.indexOf('id="cardMore"'), page.indexOf('id="sum"'));
  assert.ok(/Weather|Sandstorm/.test(how) && /nest/i.test(how), 'how-to-play does not mention weather and the nest');
  assert.ok(!/Break the three Rock Layers, then drop/.test(how), 'how-to-play still has the old single dig');
  const readme = read('README.md');
  const sec = readme.slice(readme.indexOf('## Fossil Canyon rules'), readme.indexOf('## Big Top rules'));
  ['Weather', 'Nest', 'Sandstorm', 'Flash Flood', 'Meteor Shower', 'do not stack'].forEach(function (t) {
    assert.ok(sec.indexOf(t) >= 0, 'README section lacks ' + t);
  });
  assert.ok(!/—/.test(sec + how + artText), 'no em dashes');
});
