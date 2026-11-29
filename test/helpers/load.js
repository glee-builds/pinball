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

module.exports = { readPage, extractSim, mulberry32, makeLoader, readFile, makeCanyonLoader, makeTableLoader };
