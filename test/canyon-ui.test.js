'use strict';
/*
 * Static checks for the Fossil Canyon page and its files. They are written to pass only once
 * the other files exist (canyon.html, shared/shell.js, tables/canyon/art.js), and each one is
 * skipped until the thing it checks is there.
 *
 *   node --test test/canyon-ui.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const load = require('./helpers/load');

const ROOT = path.join(__dirname, '..');
function has(rel) { return fs.existsSync(path.join(ROOT, rel)); }
function read(rel) { return load.readFile(rel); }

const SCRIPT_ORDER = ['shared/engine.js', 'tables/canyon/sim.js', 'shared/shell.js', 'tables/canyon/art.js'];

/* ---------- canyon.html ---------- */

const pageThere = has('canyon.html');
const page = pageThere ? read('canyon.html') : '';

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

test('canyon.html: every inline script compiles', { skip: pageThere ? false : 'canyon.html does not exist yet' }, function () {
  const list = inlineScripts(page);
  list.forEach(function (s, i) {
    if (/type\s*=\s*["']module/i.test(s.attrs)) return;            // modules cannot be checked with vm.Script
    assert.doesNotThrow(function () { new vm.Script(s.code, { filename: 'canyon.html#script' + i }); }, 'inline script ' + i);
  });
});

test('canyon.html: loads engine.js, canyon sim.js, shell.js and art.js, in that order', { skip: pageThere ? false : 'canyon.html does not exist yet' }, function () {
  const list = srcs(page);
  const at = SCRIPT_ORDER.map(function (f) { return list.findIndex(function (s) { return s === f || s.endsWith('/' + f); }); });
  SCRIPT_ORDER.forEach(function (f, i) { assert.ok(at[i] >= 0, f + ' is not referenced'); });
  for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1], SCRIPT_ORDER[i] + ' must come after ' + SCRIPT_ORDER[i - 1]);
});

/* ---------- each file compiles ---------- */

SCRIPT_ORDER.forEach(function (f) {
  test(f + ' compiles', { skip: has(f) ? false : f + ' does not exist yet' }, function () {
    assert.doesNotThrow(function () { new vm.Script(read(f), { filename: f }); });
  });
});

/* ---------- event coverage ---------- */

const shellText = has('shared/shell.js') ? read('shared/shell.js') : '';
const artText = has('tables/canyon/art.js') ? read('tables/canyon/art.js') : '';
const shellOk = shellText.indexOf('var GENERIC = {\n') >= 0;
const artOk = artText !== '' && !/^\s*\/\* PLACEHOLDER/.test(artText);
const eventsSkip = !shellOk ? 'shared/shell.js has no "var GENERIC = {" yet'
  : !has('tables/canyon/art.js') ? 'tables/canyon/art.js does not exist yet'
    : !artOk ? 'tables/canyon/art.js is still a placeholder'
      : false;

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

test('every event the engine or the canyon sim emits has a handler in shell.js GENERIC or art.js onEvent', { skip: eventsSkip }, function () {
  const names = Object.keys(emitted());
  assert.ok(names.length > 30, 'found only ' + names.length + ' emitted events');
  const handled = {};
  genericKeys().concat(artKeys()).forEach(function (k) { handled[k] = true; });
  const missing = names.filter(function (n) { return !handled[n]; });
  assert.deepStrictEqual(missing, [], 'events nobody handles: ' + missing.join(', '));
});

test('neither handler table handles an event that is never emitted', { skip: eventsSkip }, function () {
  const names = emitted();
  const extra = genericKeys().concat(artKeys()).filter(function (k) { return !names[k]; });
  assert.deepStrictEqual(extra, [], 'handlers for events that never fire: ' + extra.join(', '));
});

/* ---------- table picker ---------- */

['index.html', 'canyon.html'].forEach(function (f) {
  const there = has(f);
  const text = there ? read(f) : '';
  const skip = !there ? f + ' does not exist yet' : text.indexOf('id="pick"') < 0 ? f + ' has no id="pick" yet' : false;
  test(f + ' has a table picker linking to both tables', { skip: skip }, function () {
    const at = text.indexOf('id="pick"');
    assert.ok(at >= 0);
    // the element that holds the id: from its opening tag to its matching close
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
    const inside = text.slice(open, end);
    ['comet', 'canyon'].forEach(function (id) {
      assert.ok(new RegExp('<a\\b[^>]*data-table="' + id + '"').test(inside), '#pick has no link with data-table="' + id + '"');
    });
  });
});
