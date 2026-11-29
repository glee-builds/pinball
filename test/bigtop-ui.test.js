'use strict';
/*
 * Static checks for the Big Top page and its files. Nothing is skipped: a
 * renamed or missing file fails loudly.
 *
 *   node --test test/bigtop-ui.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const load = require('./helpers/load');

function read(rel) { return load.readFile(rel); }

const SCRIPT_ORDER = ['shared/engine.js', 'tables/bigtop/sim.js', 'shared/shell.js', 'shared/artkit.js', 'tables/bigtop/art.js'];

/* ---------- bigtop.html ---------- */

const page = read('bigtop.html');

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

test('bigtop.html: every inline script compiles', function () {
  const list = inlineScripts(page);
  list.forEach(function (s, i) {
    if (/type\s*=\s*["']module/i.test(s.attrs)) return;            // modules cannot be checked with vm.Script
    assert.doesNotThrow(function () { new vm.Script(s.code, { filename: 'bigtop.html#script' + i }); }, 'inline script ' + i);
  });
});

test('bigtop.html: loads engine.js, bigtop sim.js, shell.js, artkit.js and art.js, in that order', function () {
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
const artText = read('tables/bigtop/art.js');

function emitted() {
  const names = {};
  [read('shared/engine.js'), read('tables/bigtop/sim.js')].forEach(function (src) {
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

test('every event the engine or the bigtop sim emits has a handler in shell.js GENERIC or art.js onEvent', function () {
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

/* ---------- iPhone fixes ---------- */

test('bigtop.html keeps the iPhone fixes: edge to edge, safe areas, no rubber band, a fixed body', function () {
  const meta = /<meta\b[^>]*name=["']viewport["'][^>]*>/i.exec(page);
  assert.ok(meta, 'no viewport meta');
  assert.ok(/viewport-fit\s*=\s*cover/.test(meta[0]), 'the viewport meta lacks viewport-fit=cover: ' + meta[0]);
  const css = (page.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi) || []).join('\n');
  assert.ok(css.indexOf('env(safe-area-inset-top') >= 0, 'the CSS never uses env(safe-area-inset-top');
  assert.ok(/overscroll-behavior\s*:\s*none/.test(css), 'the CSS lacks overscroll-behavior:none');
  // every rule whose selector is plain "body" (not "html,body"): one of them must pin the page
  const bodies = [];
  const re = /(?:^|[}\s])body\s*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(css))) bodies.push(m[1]);
  assert.ok(bodies.length > 0, 'no body rule in the CSS');
  assert.ok(bodies.some(function (b) { return /position\s*:\s*fixed/.test(b); }), 'the body rule lacks position:fixed');
});

/* ---------- table picker ---------- */

// the element with id="pick", from its opening tag to its matching close
function pickBlock(text) {
  const at = text.indexOf('id="pick"');
  assert.ok(at >= 0);
  const open = text.lastIndexOf('<', at);
  const tag = /^<(\w+)/.exec(text.slice(open))[1];
  const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'gi');
  re.lastIndex = open;
  let depth = 0, end = -1, m;
  while ((m = re.exec(text))) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) { end = re.lastIndex; break; }
  }
  assert.ok(end > open, 'could not find the end of the #pick element');
  return text.slice(open, end);
}

['index.html', 'canyon.html', 'bigtop.html'].forEach(function (f) {
  const text = read(f);
  test(f + ' has a table picker linking to all three tables', function () {
    const inside = pickBlock(text);
    ['comet', 'canyon', 'bigtop'].forEach(function (id) {
      assert.ok(new RegExp('<a\\b[^>]*data-table="' + id + '"').test(inside), '#pick has no link with data-table="' + id + '"');
    });
    assert.ok(/<a\b[^>]*data-table="bigtop"[^>]*href="bigtop\.html/.test(inside) || /<a\b[^>]*href="bigtop\.html[^>]*data-table="bigtop"/.test(inside), 'the bigtop link goes to bigtop.html');
  });
});

/* ---------- index.html remembers the table ---------- */

const indexText = read('index.html');
test('index.html redirects to bigtop.html when pinballTable is bigtop', function () {
  // the stored value is read, checked against 'bigtop' and the page is replaced with that table's page
  const m = /getItem\(\s*['"]pinballTable['"]\s*\)[\s\S]{0,300}?===?\s*['"]bigtop['"][\s\S]{0,300}?location\.replace\(\s*(['"]bigtop\.html['"]|\w+\s*\+\s*['"]\.html['"])\s*\)/.exec(indexText);
  assert.ok(m, 'no location.replace to bigtop.html after the pinballTable check');
});
