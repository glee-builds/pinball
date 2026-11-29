'use strict';
/*
 * Checks the table list (shared/tables.js) and the pages that use it. Nothing is skipped.
 *
 *   node --test test/tables.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const load = require('./helpers/load');

const PAGES = ['index.html', 'canyon.html', 'bigtop.html'];
const SHELL_PAGES = ['canyon.html', 'bigtop.html'];
const T = load.loadTables();

function srcs(html) {
  const out = [];
  const re = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}

test('PIN_TABLES lists comet, canyon and bigtop, in that order, with an id, a title and an href each', function () {
  assert.deepStrictEqual(Array.from(T.tables, (t) => t.id), ['comet', 'canyon', 'bigtop']);
  T.tables.forEach(function (t) {
    ['id', 'title', 'href'].forEach(function (k) { assert.ok(t[k] && typeof t[k] === 'string', t.id + ' has no ' + k); });
  });
  assert.strictEqual(new Set(T.tables.map((t) => t.id)).size, T.tables.length, 'duplicate ids');
});

test('every PIN_TABLES href points to a file that exists', function () {
  T.tables.forEach(function (t) {
    const file = t.href.replace(/[?#].*$/, '');
    assert.ok(fs.existsSync(path.join(__dirname, '..', file)), t.id + ': ' + file + ' does not exist');
  });
});

test('every table has a page, and a shell table has sim.js and art.js too', function () {
  T.tables.forEach(function (t) {
    if (t.id === 'comet') return;
    ['tables/' + t.id + '/sim.js', 'tables/' + t.id + '/art.js'].forEach(function (f) {
      assert.ok(fs.existsSync(path.join(__dirname, '..', f)), t.id + ' lacks ' + f);
    });
  });
});

PAGES.forEach(function (f) {
  const text = load.readFile(f);
  test(f + ' has an empty #pick nav and loads shared/tables.js before its other scripts', function () {
    assert.ok(/<nav class="pick cv-only" id="pick" aria-label="Tiny Tables: choose a table"><\/nav>/.test(text), 'expected an empty <nav class="pick cv-only" id="pick" aria-label="Tiny Tables: choose a table"></nav>');
    const list = srcs(text);
    assert.strictEqual(list[0], 'shared/tables.js', 'shared/tables.js should be the first script src');
    // the script that uses the list (index.html: its page script; the shell pages: shell.js, loaded by src)
    const at = text.indexOf('<script src="shared/tables.js">');
    const user = f === 'index.html' ? text.indexOf("localStorage.getItem('pinballTable')") : text.indexOf('<script src="shared/shell.js">');
    assert.ok(at >= 0 && user > at, 'tables.js must come before the script that reads PIN_TABLES');
  });
  test(f + ' lists no table link by hand', function () {
    assert.ok(!/data-table=/.test(text), 'the page still has a hand-written data-table link');
  });
});

SHELL_PAGES.forEach(function (f) {
  test(f + ' links shared/shell.css in the head, before its scripts', function () {
    const text = load.readFile(f);
    const link = text.indexOf('<link rel="stylesheet" href="shared/shell.css">');
    assert.ok(link >= 0, 'no <link rel="stylesheet" href="shared/shell.css">');
    assert.ok(link < text.indexOf('</head>'), 'the stylesheet link is not in the head');
    assert.ok(link < text.indexOf('<script'), 'the stylesheet link must come before every script');
    const fonts = text.indexOf('<link rel="stylesheet" href="shared/fonts.css">');
    assert.ok(fonts >= 0 && link > fonts, 'the stylesheet should come after the font link');
  });
});

test('every colour a page sets for shell.css exists in both pages, and shell.css uses no colour literals', function () {
  const css = load.readFile('shared/shell.css');
  const used = new Set((css.match(/var\(--[\w-]+/g) || []).map((s) => s.slice(4)));
  // --dh is set by shell.js at run time; the fonts are set in shell.css itself
  ['--font-display', '--font-body', '--dh'].forEach(function (v) { used.delete(v); });
  SHELL_PAGES.forEach(function (f) {
    const inline = (load.readFile(f).match(/<style\b[^>]*>([\s\S]*?)<\/style>/i) || [])[1] || '';
    used.forEach(function (v) { assert.ok(new RegExp(v + '\\s*:').test(inline), f + ' does not set ' + v); });
  });
  const literal = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g);
  assert.strictEqual(literal, null, 'shell.css has a colour literal: ' + literal);
});

/* ---------- the markup renderPick makes is the markup the pages used to carry by hand ---------- */

const LEGACY = {
  comet: '<nav class="pick cv-only" id="pick" aria-label="Tiny Tables: choose a table"><span>Table</span><a data-table="comet" href="index.html?table=comet" aria-current="true">Comet Alley</a><a data-table="canyon" href="canyon.html">Fossil Canyon</a><a data-table="bigtop" href="bigtop.html">Big Top</a></nav>',
  canyon: '<nav class="pick cv-only" id="pick" aria-label="Tiny Tables: choose a table"><span>Table</span><a data-table="comet" href="index.html?table=comet">Comet Alley</a><a data-table="canyon" href="canyon.html" aria-current="true">Fossil Canyon</a><a data-table="bigtop" href="bigtop.html">Big Top</a></nav>',
  bigtop: '<nav class="pick cv-only" id="pick" aria-label="Tiny Tables: choose a table"><span>Table</span><a data-table="comet" href="index.html?table=comet">Comet Alley</a><a data-table="canyon" href="canyon.html">Fossil Canyon</a><a data-table="bigtop" href="bigtop.html" aria-current="true">Big Top</a></nav>'
};
Object.keys(LEGACY).forEach(function (id) {
  test('renderPick(nav, "' + id + '") makes exactly the old hand-written markup', function () {
    assert.strictEqual(T.render(id).outerHTML, LEGACY[id]);
  });
});

test('renderPick marks nothing current for an unknown id, and replaces what was in the nav', function () {
  assert.ok(T.render('zzz').outerHTML.indexOf('aria-current') < 0);
  const nav = T.render('comet');
  T.ctx.__nav = nav;
  T.ctx.__cur = 'bigtop';
  require('node:vm').runInContext('renderPick(__nav, __cur)', T.ctx);
  assert.strictEqual(nav.children.length, 4, 'a second render should not add links');
});

test('a tap on a picker link stores that table in pinballTable; a tap elsewhere stores nothing', function () {
  const nav = T.render('comet');
  Object.keys(T.store).forEach(function (k) { delete T.store[k]; });
  nav.click(nav);
  nav.click(nav.children[0]);   // the "Table" label
  assert.deepStrictEqual(T.store, {});
  nav.children.slice(1).forEach(function (a) {
    nav.click(a);
    assert.strictEqual(T.store.pinballTable, a.dataset.table);
  });
  const inner = { tagName: 'B', parentNode: nav.children[2], dataset: undefined };
  nav.click(inner);             // a tap on something inside a link
  assert.strictEqual(T.store.pinballTable, 'canyon');
});

test('findPinTable finds ids in the list only', function () {
  const v = require('node:vm');
  T.ctx.__id = 'canyon';
  assert.strictEqual(v.runInContext('findPinTable(__id).href', T.ctx), 'canyon.html');
  ['comet', 'bigtop'].forEach(function (id) {
    T.ctx.__id = id;
    assert.ok(v.runInContext('findPinTable(__id)', T.ctx));
  });
  [null, undefined, '', 'zzz', 'constructor', '__proto__', 'toString'].forEach(function (id) {
    T.ctx.__id = id;
    assert.strictEqual(v.runInContext('findPinTable(__id)', T.ctx), null, String(id));
  });
});

/* ---------- index.html: the redirect runs before anything paints ---------- */

test('index.html checks pinballTable against PIN_TABLES before it builds the page', function () {
  const text = load.readFile('index.html');
  const lines = text.slice(text.indexOf('<script src="shared/tables.js">'));
  const at = lines.indexOf("localStorage.getItem('pinballTable')");
  const replace = lines.indexOf('location.replace(other.href)');
  const sim = lines.indexOf('var sim = makeSim()');
  const render = lines.indexOf("renderPick(document.getElementById('pick'), 'comet')");
  assert.ok(at > 0 && replace > at && render > replace && sim > render, 'order should be: read pinballTable, replace, renderPick, then the game');
  assert.ok(/!\/\(\^\|\[\?&\]\)table=comet\(&\|\$\)\/\.test\(location\.search\)/.test(lines), 'the ?table=comet exception is gone');
  assert.ok(/tbl !== 'comet'/.test(lines), 'the page must not redirect to itself');
});

test('fonts are served from the repo: no page names a Google font host, and every font file is a real woff2', function () {
  const root = path.join(__dirname, '..');
  fs.readdirSync(root).filter(function (f) { return /\.html$/.test(f); }).forEach(function (f) {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    assert.ok(!/googleapis|gstatic/.test(text), f + ' still refers to a Google font host');
  });
  ['index.html'].concat(SHELL_PAGES).forEach(function (f) {
    assert.ok(load.readFile(f).indexOf('<link rel="stylesheet" href="shared/fonts.css">') >= 0, f + ' does not link shared/fonts.css');
  });
  const css = fs.readFileSync(path.join(root, 'shared', 'fonts.css'), 'utf8');
  const urls = css.match(/url\([^)]+\)/g) || [];
  assert.ok(urls.length >= 3, 'fonts.css should name at least three font files');
  urls.forEach(function (u) {
    const rel = u.slice(4, -1).replace(/['"]/g, '');
    assert.ok(!/^[a-z]+:/i.test(rel), rel + ' must be a path inside the repo');
    const file = path.join(root, 'shared', rel);
    assert.ok(fs.existsSync(file), rel + ' does not exist');
    assert.strictEqual(fs.readFileSync(file).subarray(0, 4).toString('latin1'), 'wOF2', rel + ' is not a woff2 file');
  });
});
