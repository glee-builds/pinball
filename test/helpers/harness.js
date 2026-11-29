'use strict';
/*
 * Shared setup helpers for the table test files (canyon.test.js, bigtop.test.js): start a game,
 * step it while logging events, park balls, and read the event log.
 * makeHarness(loadTable) takes the loader from load.makeTableLoader(id) and returns the helpers.
 * Not a test file: the CI glob is test/*.test.js, which does not match this.
 */

const DT = 1 / 120;

function makeHarness(loadTable) {
  function game(seed) {
    const sim = loadTable(seed || 1);
    const g = { sim: sim, st: sim.st, ctx: loadTable.context, log: [] };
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

  return { DT: DT, game: game, frame: frame, run: run, park: park, idle: idle, evs: evs, seen: seen, names: names, put: put, plain: plain, ball0: ball0 };
}

module.exports = { DT, makeHarness };
