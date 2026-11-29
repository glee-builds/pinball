'use strict';
/*
 * Shared loader for the test files. Reads index.html, pulls out the sim script
 * body, and runs it in a fresh Node vm context with a seeded Math.random.
 * Not a test file: the CI glob is test/*.test.js, which does not match this.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PAGE = path.join(__dirname, '..', '..', 'index.html');

// The whole index.html as text.
function readPage() {
  return fs.readFileSync(PAGE, 'utf8');
}

// The body of <script id="sim">, or null if the page has no such script.
function extractSim(html) {
  const m = html.match(/<script id="sim">([\s\S]*?)<\/script>/);
  return m ? m[1] : null;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Returns loadSim(seed): each call runs the sim source in a new empty vm context
// (no window, no document), seeds Math.random inside that context only, and
// returns the object makeSim() builds.
function makeLoader(simSource) {
  return function loadSim(seed) {
    const ctx = vm.createContext({});
    vm.runInContext(simSource, ctx, { filename: 'index.html#sim' });
    ctx.__rand = mulberry32(seed);
    vm.runInContext('Math.random = __rand;', ctx);
    return vm.runInContext('makeSim()', ctx);
  };
}

// Any repo file as text, path relative to the repo root.
function readFile(rel) {
  return fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
}

// Returns loadTable(seed) for tables/<id>/sim.js: each call runs shared/engine.js then the table's
// sim.js in a new empty vm context, seeds Math.random inside it with mulberry32(seed), and returns
// makeSim(). The context of the latest call is kept in loadTable.context so a test can stub
// Math.random there.
function makeTableLoader(id) {
  const engineSource = readFile('shared/engine.js');
  const simSource = readFile('tables/' + id + '/sim.js');
  function loadTable(seed) {
    const ctx = vm.createContext({});
    vm.runInContext(engineSource, ctx, { filename: 'shared/engine.js' });
    vm.runInContext(simSource, ctx, { filename: 'tables/' + id + '/sim.js' });
    ctx.__rand = mulberry32(seed);
    vm.runInContext('Math.random = __rand;', ctx);
    loadTable.context = ctx;
    return vm.runInContext('makeSim()', ctx);
  }
  return loadTable;
}

// Same as makeTableLoader('canyon').
function makeCanyonLoader() {
  return makeTableLoader('canyon');
}

// Runs shared/tables.js in a vm context with a tiny fake DOM and returns { ctx, store, tables, render }.
// render(currentId) builds the picker in a fresh fake <nav> and returns it: nav.outerHTML is the markup,
// nav.click(target) sends a click to the nav, store holds what the click saved to localStorage.
function loadTables() {
  function el(tag) {
    const e = {
      tagName: tag.toUpperCase(), attrs: [], children: [], parentNode: null, text: '', handlers: [],
      setAttribute(k, v) {
        const at = e.attrs.find((a) => a[0] === k);
        if (at) at[1] = String(v); else e.attrs.push([k, String(v)]);
      },
      appendChild(c) { c.parentNode = e; e.children.push(c); return c; },
      removeChild(c) { e.children.splice(e.children.indexOf(c), 1); c.parentNode = null; return c; },
      get firstChild() { return e.children[0] || null; },
      set textContent(v) { e.text = String(v); },
      addEventListener(type, fn) { e.handlers.push([type, fn]); },
      get dataset() {
        const d = {};
        e.attrs.forEach((a) => { if (a[0].indexOf('data-') === 0) d[a[0].slice(5)] = a[1]; });
        return d;
      },
      get outerHTML() {
        const t = tag.toLowerCase();
        return '<' + t + e.attrs.map((a) => ' ' + a[0] + '="' + a[1] + '"').join('') + '>' +
          e.text + e.children.map((c) => c.outerHTML).join('') + '</' + t + '>';
      },
      click(target) {
        e.handlers.forEach((h) => { if (h[0] === 'click') h[1]({ target: target }); });
      }
    };
    return e;
  }
  const store = {};
  const ctx = vm.createContext({
    document: { createElement: el },
    localStorage: { setItem(k, v) { store[k] = String(v); }, getItem(k) { return k in store ? store[k] : null; } }
  });
  vm.runInContext(readFile('shared/tables.js'), ctx, { filename: 'shared/tables.js' });
  return {
    ctx: ctx,
    store: store,
    tables: vm.runInContext('PIN_TABLES', ctx),
    render(currentId) {
      const nav = el('nav');
      nav.setAttribute('class', 'pick cv-only');
      nav.setAttribute('id', 'pick');
      nav.setAttribute('aria-label', 'Tiny Tables: choose a table');
      ctx.__nav = nav;
      ctx.__cur = currentId;
      vm.runInContext('renderPick(__nav, __cur)', ctx);
      return nav;
    }
  };
}

module.exports = { loadTables, readPage, extractSim, mulberry32, makeLoader, readFile, makeCanyonLoader, makeTableLoader };
