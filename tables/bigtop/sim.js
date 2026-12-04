/* Big Top: the table's layout and rules. No DOM in here. Needs shared/engine.js (makeEngine) loaded first.
   An original table: a bright daytime circus. Its layout borrows ideas (not names or art) from real circus and
   carnival machines: a rival who only comes out once the targets guarding him are down, a ball lock that starts a
   three-ball multiball, a spinning disc that throws the ball about, top rollover lanes with lane change, a prize
   wheel, a strength-tester skill shot, and "finish every act and the finale opens". The cannon the player aims and
   fires with the flipper buttons is this table's own toy.

   LAYOUT (x 0..400, y 0..720; the lower third matches the other tables: flippers, slings, lanes, shooter lane on the right)
     Juggler        the lane on the far left (mouth x 12..98 at y 372) with the Turnstile spinner and a hole at its end.
                    A ball that enters the mouth going up is carried to the hole (ramps[1], flat:true, feed:true:
                    a guided ride on the floor, ball.h stays 0), so a shot that finds the mouth cannot rattle out.
     Trapeze        ramps[0], left of centre (entrance x 110..158, y 330). Its wire climbs, swings over to the left wall
                    and comes down it to the left inlane, so a ramp feeds the left flipper for another ramp (a Catch).
     Balloons       three round targets in a row in the middle. A hit pops one (it is gone). They guard the Ringmaster.
     Ringmaster     the rival, in the ring behind the Balloons. He is down (off) until all three Balloons are popped.
     Cannon         the scoop right of centre (mouth x 250..324 at y 352, hole behind). A ball that drops in is loaded.
                    The mouth carries the ball to the hole the same way as the Juggler's (ramps[2]).
                    The barrel then sweeps across the three Hoops; a press of either flipper button fires
                    (it fires by itself after cannonDef.aim seconds). The ball FLIES (not physics: the rules carry it,
                    ball.h > 0, ball.fly set) through the Hoop it was aimed at and drops into the top lane under it.
     Hoops          three hoops high in the tent, one over each top lane. One of them is on fire (st.flame).
     BIG lanes      three rollover lanes at the top (B, I, G). Every cannonball falls through them, and so does a launched ball
                    at most plunger strengths (a very soft or a full-strength plunge can bounce past them).
     Midway         under the lanes: two pop bumpers (the Drums) and between them the Carousel, a spinning disc with
                    no walls that swirls any ball crossing it.
     Safety Net     both outlanes. While lit (st.net, lit at each ball start) it throws back ONE ball that goes down
                    either outlane, then goes out. On the left it throws the ball up into the Juggler's mouth.
     High Striker   the strength tester beside the shooter lane: the plunger is its hammer.
     Two one-way slanted walls roof the outlanes; the Safety Net throws the ball up through them.

   RULES
     CIRCUS         six letters, one for each ACT. Performing an act lights its own letter (sim.acts[i] lights letter i):
                      C cannon (a ball through the FLAMING Hoop)   I big (B, I and G all lit)
                      R ringmaster (the Ringmaster beaten)    C trapeze (a Catch: two ramps in a row)
                      U balloons (the third Balloon popped)   S juggler (a ball locked)
                    Doing an act again before the word is finished scores but lights nothing new.
                    All six letters light the Grand Finale at the Cannon.
     Grand Finale   a Cannon capture while it is lit starts it: wizDef.t seconds, two more balls, ball saver, all scores x3,
                    every Hoop is a super jackpot, every ramp a jackpot. The letters go out. It ends early if the ball ends.
     Trapeze        +ramp. A ramp within trapDef.t seconds of the one before is a Catch: +catch x the chain so far.
                    The third ramp in a row (a Triple) starts Spotlight and ends the chain.
     Spotlight      all scores x2 for spotDef.t seconds (it does not stack with a multiball). It ends with the ball.
     Cannon         +hoop for the Hoop the ball flies through; the flaming Hoop pays +flaming instead and the fire
                    moves to another Hoop.
     Hoop prizes    each Hoop that is not on fire shows a prize (st.hoopPrize[i], all different), so aiming is a choice:
                      saver (10 s ball saver), balloon (pops the next Balloon), lock (a Juggler lock),
                      spot (Spotlight), net (Safety Net relit).
                    A ball through it collects the prize (a prize that cannot be used just now pays +hoop again) and
                    the Hoop gets a new one. No prizes in the Grand Finale; no lock prize in a multiball.
     Hat Trick      a ball through each of the three Hoops (st.hat, any order, over the whole game): +hatTrick, the
                    Prize Wheel spins, and the three start over.
     Tonight's Act  the first launch of each ball starts one of actDef.kinds for actDef.t seconds (never the same one
                    twice running). It ends with the ball.
                      lion   Lion Tamer: the Balloons are swept away and the Ringmaster is up; his hits pay double
                             (not picked while he is already up or the Balloons are on their way back)
                      drums  Drum Roll: the Drums and the Carousel pay x actDef.drums
                      wire   High Wire: every Trapeze ramp is a Catch (the first counts as the second of a chain, so
                             the next one is a Triple and starts Spotlight)
                      fire   Ring of Fire: every Hoop is the flaming Hoop
     Balloons       +balloon each. The third one brings the Ringmaster up.
     Ringmaster     while he is up each hit pays +ring. ringDef.need hits beat him: +beaten, the Prize Wheel spins, he
                    goes down and the Balloons come back.
     Prize Wheel    one of: points, saver (12 s ball saver), spotlight, lock (a Juggler lock), net (Safety Net relit),
                    extra (extra ball lit, once a game).
     Juggler        each capture locks a ball (it is kicked back out; the lock is a count, st.locks). The
                    jugDef.need-th lock starts the Juggling Act: two more balls, ball saver; ramps and Hoops pay a jackpot.
                    Locks go back to 0.
     BIG            rolling a top lane lights its letter. A new flipper press moves the lit letters one lane.
                    All three: +big, bonus multiplier +1 (st.mult, up to 5, back to 1 on a new ball), Safety Net relit.
     Carousel       +carousel each time a ball rides it (at most once a second).
     Extra ball     lit by the third BIG of a game (once) or the Prize Wheel. The next Juggler capture collects it.
     Skill shot     High Striker: let the plunger go while the puck is in the bell band (strikerDef.lo..hi of full
                    power): +skill. Not during multiball.
     Bonus          at the end of each ball: (letters lit x 500 + this ball's acts x 300 + BIGs x 500) x st.mult.
     Multipliers    scoreX = st.mult x (3 in the Grand Finale, else 2 in a multiball or in Spotlight, else 1). They do not stack.
     Match          at game over, as on the other tables.

   STATE (st, on top of the engine's score, ball, mult, over, save, mb, queue)
     letters [bool x6], lit 0..6 (how many), shows (CIRCUS words finished), acts, bActs (this ball),
     balloons [bool x3] popped, ringUp, ringHits, beaten, prizes,
     locks, juggles (Juggling Acts started), jackpots,
     cannon null | {t seconds loaded, aim 0..2 hoop index, pos 0..2 fractional barrel position}, flame 0..2, hoops, flames,
     hoopPrize [kind x3], hoopPrizes (collected), hat [bool x3], hats,
     tonight null | 'lion' | 'drums' | 'wire' | 'fire', tonightT seconds left, tonights,
     ramps, chain, catches, spot seconds left, spots,
     big [bool x3], bigs, net, nets, rides, bumps,
     extraLit, extra, wizLit, wiz null | {t, jack}, wizards, skill (true while the launched ball is still in the lane),
     mode 'none' | 'juggling' | 'wizard', match -1 | 0..9, matchWin, lastBonus

   EVENTS (t, v, x, y). From the engine: launch p, flip k, sling, spin id, hole id, kickout id, ramp i, rampFail i,
     save, drain, shootAgain, mbend, over. From these rules:
     wall v (a hard knock on a wall, v = speed)
     (the engine's 'ramp' fires for all three rides: v 0 the Trapeze, 1 the Juggler's mouth, 2 the Cannon's mouth)
     bumper i x y        carousel 0 x y
     balloon i x y (popped)       balloonsBack
     ringUp              ringHit n x y (n = hits still needed, 0 = beaten)       ringBeaten n (times beaten)       ringDown
     prize kind
     lock n x y          jugglingStart       jackpot n x y       superJackpot n x y (Grand Finale only)
     loaded 0 x y (a ball is in the Cannon)       fire i x y (fired at Hoop i)
     hoop i x y          flaming i x y (the flaming Hoop; 'hoop' does not fire with it)
     hoopPrize kind x y (collected; fires after 'hoop')       hatTrick n (Hat Tricks so far)
     tonightStart kind   tonightEnd kind
     trapeze n x y (n = ramps so far; the engine's 'ramp 0' fires with it)
     catch n x y (n = chain 2 or 3)       spotStart       spotEnd
     letter i n (letter i 0..5 just lit; x holds n = how many are lit now, 1..6)
     wizardLit           wizardStart         wizardEnd n (super jackpots)
     topLane i x y       bigLetter i         bigDone n       mult n
     lane i x y (the four bottom lanes, 0 left outlane .. 3 right outlane)
     net k x y (the Safety Net threw a ball back; k 0 left, 3 right)       netLit
     extraLit            extraBall           skill p         bonus v       match v */
function makeSim() {
  'use strict';
  var AW = {
    sling: 25,
    bumper: 100,
    carousel: 250,
    spin: 100,
    balloon: 300,
    ring: 750,
    beaten: 5000,
    lock: 1500,
    jackpot: 3000,
    superJackpot: 7500,
    hoop: 1500,
    hatTrick: 6000,
    flaming: 4000,
    ramp: 1000,
    catch: 1500,
    topLane: 250,
    big: 2500,
    lane: 250,
    letter: 1000,
    show: 10000,
    prizePoints: 5000,
    skill: 3000
  };
  var WORD = 'CIRCUS',
    ACTS = ['cannon', 'big', 'ringmaster', 'trapeze', 'balloons', 'juggler'],
    PRIZES = ['points', 'saver', 'spotlight', 'lock', 'net', 'extra'],
    HOOP_PRIZES = ['saver', 'balloon', 'lock', 'spot', 'net'],
    actDef = { t: 20, kinds: ['lion', 'drums', 'wire', 'fire'], drums: 5 },
    spotDef = { t: 20 },
    trapDef = { t: 15 },
    wizDef = { t: 40, save: 20 },
    ringDef = { need: 3 },
    jugDef = { need: 3, save: 15 },
    cannonDef = { aim: 2.6, sweep: 0.42, flight: 0.6 },
    strikerDef = { lo: 0.55, hi: 0.85 },
    carDef = { x: 200, y: 178, r: 32, push: 1500, turn: 2.2 };

  var sb = makeEngine.segBuilder(),
    segs = sb.segs,
    add = sb.add,
    std = makeEngine.standardLower(add);
  // one-way roofs over the two outlanes: a ball coming down is sent out into play, the Safety Net fires up through them
  add(10, 385, 42, 425, { oneWay: true, nx: 0.7809, ny: -0.6247, e: 0.3, id: 'roof' });
  add(360, 385, 328, 425, { oneWay: true, nx: -0.7809, ny: -0.6247, e: 0.3, id: 'roof' });
  // Juggler lane (far left): inner guide and a sloped back wall; the hole sits under the back wall
  add(100, 372, 70, 262, { id: 'jugGuide' });
  add(10, 244, 70, 262, { id: 'jugBack', e: 0.2 });
  // Cannon scoop (right of centre): two guides and a sloped back, capped to the shooter lane wall
  add(250, 352, 262, 290, { id: 'scoop' });
  add(324, 352, 312, 276, { id: 'scoop' });
  add(262, 290, 312, 276, { id: 'scoop', e: 0.2 });
  add(312, 276, 360, 250, { id: 'scoopCap', e: 0.2 });
  // the stop under the top of the arc: a launched ball comes round from the right, hits it and drops into the BIG lanes
  add(143, 8, 147, 58, { id: 'stop', e: 0.25 });
  // BIG lane dividers
  [140, 180, 220, 260].forEach(function (x) {
    add(x, 88, x, 124, { id: 'divider', e: 0.3 });
  });

  var bumpers = [
      { kind: 'bumper', i: 0, x: 126, y: 192, r: 18, e: 0.5, pop: 520 },
      { kind: 'bumper', i: 1, x: 274, y: 192, r: 18, e: 0.5, pop: 520 }
    ],
    balloons = [
      { kind: 'balloon', i: 0, x: 171, y: 326, r: 11, e: 0.6, off: false },
      { kind: 'balloon', i: 1, x: 200, y: 319, r: 11, e: 0.6, off: false },
      { kind: 'balloon', i: 2, x: 229, y: 326, r: 11, e: 0.6, off: false }
    ],
    ring = { kind: 'ring', x: 200, y: 264, r: 22, e: 0.5, pop: 380, off: true };
  var flippers = std.flippers;
  var ramp = {
    i: 0,
    name: 'Trapeze',
    ex0: 110,
    ex1: 158,
    ey: 330,
    min: 250,
    dec: 1500,
    floor: 220,
    crest: 3,
    ride: 380,
    exit: { x: 48, y: 512, vx: 0, vy: 260 },
    path: [
      { x: 134, y: 330, h: 0 },
      { x: 128, y: 296, h: 0.35 },
      { x: 118, y: 264, h: 0.75 },
      { x: 106, y: 236, h: 1 },
      { x: 94, y: 192, h: 1 },
      { x: 82, y: 152, h: 1 },
      { x: 64, y: 130, h: 1 },
      { x: 44, y: 136, h: 1 },
      { x: 30, y: 168, h: 1 },
      { x: 24, y: 235, h: 1 },
      { x: 22, y: 330, h: 1 },
      { x: 24, y: 420, h: 1 },
      { x: 30, y: 465, h: 0.8 },
      { x: 40, y: 497, h: 0.4 },
      { x: 48, y: 512, h: 0 }
    ]
  };
  var juggler = { id: 'juggler', x: 46, y: 318, r: 18, hold: 1.1, max: 1700, out: { vx: 70, vy: 250, jx: 30, jy: 30 } },
    cannon = { id: 'cannon', x: 287, y: 306, r: 16, hold: cannonDef.aim + 1, max: 1700, out: { vx: -60, vy: 240, jx: 40, jy: 20 } };
  // the two mouths: short guided rides on the floor that carry a ball going up into its hole
  function feed(i, name, ex0, ex1, ey, h) {
    var mx = (ex0 + ex1) / 2;
    return {
      i: i,
      name: name,
      flat: true,
      feed: true,
      hole: h,
      ex0: ex0,
      ex1: ex1,
      ey: ey,
      min: 220,
      dec: 0,
      floor: 300,
      ride: 420,
      crest: 1,
      exit: { x: h.x, y: h.y, vx: 0, vy: 30 },
      path: [
        { x: mx, y: ey, h: 0 },
        { x: (mx + h.x) / 2, y: (ey + h.y) / 2, h: 0 },
        { x: h.x, y: h.y, h: 0 }
      ]
    };
  }
  var jugFeed = feed(1, 'Juggler', 12, 98, 372, juggler),
    canFeed = feed(2, 'Cannon', 252, 322, 352, cannon);
  var hoops = [
    { i: 0, x: 160, y: 66 },
    { i: 1, x: 200, y: 58 },
    { i: 2, x: 240, y: 66 }
  ];
  var topLanes = [
    { id: 'top', i: 0, x0: 140, x1: 180, y: 106, dir: 1, t: 0 },
    { id: 'top', i: 1, x0: 180, x1: 220, y: 106, dir: 1, t: 0 },
    { id: 'top', i: 2, x0: 220, x1: 260, y: 106, dir: 1, t: 0 }
  ];
  var lanes = std.lanes;
  var turnstile = { id: 'turnstile', x: 50, y: 352, w: 34 };
  var carousel = { x: carDef.x, y: carDef.y, r: carDef.r, a: 0, av: carDef.turn };
  var net = { xl: 23, xr: 347, y1: 520, y2: 590 };

  var E, st;
  var lastRampT = -99,
    ebBig = false,
    ebPrize = false,
    back = false,
    fresh = true,
    lastTonight = '',
    rideT = 0;

  function emit(t, v, x, y) {
    E.emit(t, v, x, y);
  }
  function pts(n) {
    E.pts(n);
  }
  function mode() {
    return st.wiz ? 'wizard' : st.mb ? 'juggling' : 'none';
  }
  function saver(t) {
    makeEngine.saver(st, t);
  }
  function spotStart() {
    var was = st.spot > 0;
    st.spot = Math.max(st.spot, spotDef.t);
    if (!was) {
      st.spots++;
      emit('spotStart');
    }
  }
  function litExtra() {
    if (!st.extraLit) {
      st.extraLit = true;
      emit('extraLit');
    }
  }
  function relightNet() {
    if (!st.net) {
      st.net = true;
      emit('netLit');
    }
  }
  // one act performed: light its CIRCUS letter
  function act(name) {
    var k = ACTS.indexOf(name);
    st.acts++;
    st.bActs++;
    if (st.wizLit || st.wiz || st.letters[k]) return;
    st.letters[k] = true;
    st.lit++;
    pts(AW.letter * st.lit);
    emit('letter', k, st.lit);
    if (st.lit >= WORD.length) {
      st.shows++;
      pts(AW.show);
      st.wizLit = true;
      emit('wizardLit');
    }
  }
  function setRing() {
    ring.off = !st.ringUp;
  }
  function ringUp() {
    st.ringUp = true;
    st.ringHits = 0;
    setRing();
    emit('ringUp');
  }
  // one Balloon popped (by a ball, or by a Hoop prize); quiet = swept away by the Lion Tamer: no points, no act
  function pop(c, quiet) {
    c.off = true;
    st.balloons[c.i] = true;
    if (quiet) return;
    pts(AW.balloon);
    emit('balloon', c.i, c.x, c.y);
    if (st.balloons[0] && st.balloons[1] && st.balloons[2]) {
      act('balloons');
      if (!st.ringUp) ringUp();
    }
  }
  // a new prize for Hoop i: not the one it had, not one another Hoop shows
  function newHoopPrize(i) {
    var list = HOOP_PRIZES.filter(function (k) {
      return st.hoopPrize.indexOf(k) < 0;
    });
    st.hoopPrize[i] = list[(Math.random() * list.length) | 0];
  }
  function hoopPrize(i, x, y) {
    var kind = st.hoopPrize[i],
      k,
      ok = true;
    if (kind === 'saver') saver(10);
    else if (kind === 'spot') spotStart();
    else if (kind === 'net') {
      ok = !st.net;
      relightNet();
    } else if (kind === 'lock') {
      ok = !st.mb;
      if (ok) lock(juggler.x, juggler.y);
    } else {
      ok = false;
      if (!st.ringUp && !back)
        for (k = 0; k < 3 && !ok; k++)
          if (!st.balloons[k]) {
            pop(balloons[k]);
            ok = true;
          }
    }
    if (!ok) pts(AW.hoop);
    st.hoopPrizes++;
    emit('hoopPrize', kind, x, y);
    newHoopPrize(i);
  }
  function tonightStart() {
    var list = actDef.kinds.filter(function (k) {
      if (k === lastTonight) return false;
      if (k === 'lion') return !st.ringUp && !back;
      return true;
    });
    if (!list.length) return;
    var kind = list[(Math.random() * list.length) | 0];
    lastTonight = kind;
    st.tonight = kind;
    st.tonightT = actDef.t;
    st.tonights++;
    emit('tonightStart', kind);
    if (kind === 'lion') {
      balloons.forEach(function (c) {
        pop(c, true);
      });
      ringUp();
    }
  }
  function tonightEnd() {
    var kind = st.tonight;
    if (!kind) return;
    st.tonight = null;
    st.tonightT = 0;
    emit('tonightEnd', kind);
  }
  function balloonsBack() {
    back = false;
    for (var k = 0; k < 3; k++) {
      balloons[k].off = false;
      st.balloons[k] = false;
    }
    emit('balloonsBack');
  }
  function jugglingStart() {
    st.locks = 0;
    st.juggles++;
    st.mb = true;
    E.addBall();
    E.addBall();
    saver(jugDef.save);
    emit('jugglingStart');
  }
  function lock(x, y) {
    st.locks++;
    pts(AW.lock * st.locks);
    emit('lock', st.locks, x, y);
    act('juggler');
    if (st.locks >= jugDef.need) jugglingStart();
  }
  function prize() {
    var list = PRIZES.filter(function (k) {
      if (k === 'extra') return !ebPrize && !st.extraLit;
      if (k === 'lock') return !st.mb;
      if (k === 'net') return !st.net;
      return true;
    });
    var kind = list[(Math.random() * list.length) | 0];
    st.prizes++;
    emit('prize', kind);
    if (kind === 'points') pts(AW.prizePoints);
    else if (kind === 'saver') saver(12);
    else if (kind === 'spotlight') spotStart();
    else if (kind === 'lock') lock(juggler.x, juggler.y);
    else if (kind === 'net') relightNet();
    else {
      ebPrize = true;
      litExtra();
    }
  }
  function wizStart() {
    st.wizLit = false;
    st.wiz = { t: wizDef.t, jack: 0 };
    st.letters = [false, false, false, false, false, false];
    st.lit = 0;
    st.mb = true;
    E.addBall();
    E.addBall();
    saver(wizDef.save);
    emit('wizardStart');
  }
  function wizEnd() {
    var n = st.wiz.jack;
    st.wiz = null;
    st.wizards++;
    emit('wizardEnd', n);
  }
  function jackpot(x, y) {
    st.jackpots++;
    pts(AW.jackpot);
    emit('jackpot', st.jackpots, x, y);
  }
  function superJackpot(x, y) {
    st.jackpots++;
    if (st.wiz) st.wiz.jack++;
    pts(AW.superJackpot);
    emit('superJackpot', st.wiz ? st.wiz.jack : st.jackpots, x, y);
  }
  function loadedBall() {
    for (var k = 0; k < E.balls.length; k++) if (E.balls[k].hole === cannon) return E.balls[k];
    return null;
  }
  // fire the Cannon: from here the rules carry the ball (pinned by ball.hold, moved in tick) to the Hoop it is aimed at
  function fire() {
    var b = loadedBall(),
      c = st.cannon;
    st.cannon = null;
    if (!b || !c) return;
    b.hole = null;
    b.hold = 9;
    b.fly = { t: 0, i: c.aim, x0: b.x, y0: b.y };
    cannon.t = 0.4;
    emit('fire', c.aim, cannon.x, cannon.y);
  }
  function land(b) {
    var f = b.fly,
      hp = hoops[f.i];
    b.fly = null;
    b.h = 0;
    b.x = hp.x;
    b.y = hp.y + 14;
    b.vx = 0;
    b.vy = 170;
    b.hold = 1e-6;
    st.hoops++;
    if (st.wiz) superJackpot(hp.x, hp.y);
    else if (st.mb) jackpot(hp.x, hp.y);
    if (f.i === st.flame || st.tonight === 'fire') {
      st.flames++;
      pts(AW.flaming);
      emit('flaming', f.i, hp.x, hp.y);
      if (f.i === st.flame) st.flame = (st.flame + 1 + ((Math.random() * 2) | 0)) % 3;
      act('cannon');
    } else {
      pts(AW.hoop);
      emit('hoop', f.i, hp.x, hp.y);
      if (!st.wiz) hoopPrize(f.i, hp.x, hp.y);
    }
    st.hat[f.i] = true;
    if (st.hat[0] && st.hat[1] && st.hat[2]) {
      st.hat = [false, false, false];
      st.hats++;
      pts(AW.hatTrick);
      emit('hatTrick', st.hats);
      prize();
    }
  }

  var rules = {
    scoreX: function () {
      return st.mult * (st.wiz ? 3 : st.mb || st.spot > 0 ? 2 : 1);
    },
    newGame: function () {
      st.letters = [false, false, false, false, false, false];
      st.lit = 0;
      st.shows = 0;
      st.acts = 0;
      st.bActs = 0;
      st.balloons = [false, false, false];
      st.ringUp = false;
      st.ringHits = 0;
      st.beaten = 0;
      st.prizes = 0;
      st.locks = 0;
      st.juggles = 0;
      st.jackpots = 0;
      st.cannon = null;
      st.flame = 1;
      st.hoops = 0;
      st.flames = 0;
      st.hoopPrize = ['', '', ''];
      st.hoopPrizes = 0;
      st.hat = [false, false, false];
      st.hats = 0;
      st.tonight = null;
      st.tonightT = 0;
      st.tonights = 0;
      st.ramps = 0;
      st.chain = 0;
      st.catches = 0;
      st.spot = 0;
      st.spots = 0;
      st.big = [false, false, false];
      st.bigs = 0;
      st.net = true;
      st.nets = 0;
      st.rides = 0;
      st.bumps = 0;
      st.extraLit = false;
      st.extra = 0;
      st.wizLit = false;
      st.wiz = null;
      st.wizards = 0;
      st.skill = false;
      st.mode = 'none';
      st.match = -1;
      st.matchWin = false;
      st.lastBonus = 0;
      balloons.forEach(function (c) {
        c.off = false;
      });
      ring.off = true;
      carousel.a = 0;
      carousel.av = carDef.turn;
      topLanes.concat(lanes).forEach(function (l) {
        l.t = 0;
      });
      lastRampT = -99;
      ebBig = ebPrize = false;
      back = false;
      fresh = true;
      lastTonight = '';
      rideT = 0;
      for (var hk = 0; hk < 3; hk++) newHoopPrize(hk);
    },
    tick: function (dt) {
      var k, b, dx, dy, d;
      for (k = 0; k < 4; k++) if (lanes[k].t > 0) lanes[k].t = Math.max(0, lanes[k].t - dt);
      for (k = 0; k < 3; k++) if (topLanes[k].t > 0) topLanes[k].t = Math.max(0, topLanes[k].t - dt);
      var live = false,
        inLane = false;
      for (k = 0; k < E.balls.length; k++) {
        if (E.balls[k].x <= E.lane.x0) live = true;
        else inLane = true;
      }
      st.skill = inLane && !st.mb;
      if (live) {
        if (st.spot > 0) {
          st.spot -= dt;
          if (st.spot <= 0) {
            st.spot = 0;
            emit('spotEnd');
          }
        }
        if (st.wiz) {
          st.wiz.t -= dt;
          if (st.wiz.t <= 0) wizEnd();
        }
        if (st.tonight) {
          st.tonightT -= dt;
          if (st.tonightT <= 0) tonightEnd();
        }
      }
      // the Cannon: the barrel sweeps over the three Hoops and back until a flipper press (or the clock) fires it
      if (st.cannon) {
        var c = st.cannon;
        c.t += dt;
        var ph = (c.t / cannonDef.sweep) % 4; // 0..4: hoops 0,1,2,1 and round again
        c.pos = ph <= 2 ? ph : 4 - ph;
        c.aim = Math.max(0, Math.min(2, Math.round(c.pos)));
        if (c.t >= cannonDef.aim || !loadedBall()) fire();
      } else if (cannon.t > 0 && !loadedBall()) cannon.t = Math.max(0, cannon.t - dt); // the engine only runs a hole's clock while a ball sits in it
      // cannonballs in the air
      for (k = 0; k < E.balls.length; k++) {
        b = E.balls[k];
        if (!b.fly) continue;
        var f = b.fly,
          hp = hoops[f.i];
        f.t += dt;
        var u = Math.min(1, f.t / cannonDef.flight);
        b.x = f.x0 + (hp.x - f.x0) * u;
        b.y = f.y0 + (hp.y - f.y0) * u - 46 * Math.sin(Math.PI * u);
        b.h = 0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.15));
        b.vx = b.vy = 0;
        b.hold = 9;
        if (u >= 1) land(b);
      }
      // the Carousel turns, and swirls any ball on it
      carousel.a += carousel.av * dt;
      if (carousel.av > carDef.turn) carousel.av = Math.max(carDef.turn, carousel.av - 3 * dt);
      if (rideT > 0) rideT -= dt;
      for (k = 0; k < E.balls.length; k++) {
        b = E.balls[k];
        if (b.rp >= 0 || b.hold > 0) continue;
        dx = b.x - carousel.x;
        dy = b.y - carousel.y;
        d = Math.sqrt(dx * dx + dy * dy);
        if (d < carousel.r && d > 1e-6) {
          b.vx += (-dy / d) * carDef.push * dt;
          b.vy += (dx / d) * carDef.push * dt;
          if (rideT <= 0) {
            rideT = 1;
            st.rides++;
            pts(AW.carousel * (st.tonight === 'drums' ? actDef.drums : 1));
            carousel.av = carDef.turn * 4;
            emit('carousel', 0, carousel.x, carousel.y);
          }
        }
      }
      // the Balloons come back once the Ringmaster is beaten and no ball is in their way
      if (back) {
        var clear = true;
        for (k = 0; k < E.balls.length; k++) {
          b = E.balls[k];
          if (b.rp < 0 && !b.fly && b.x > 148 && b.x < 252 && b.y > 272 && b.y < 350) clear = false;
        }
        if (clear) balloonsBack();
      }
      st.mode = mode();
    },
    launch: function (b, p) {
      if (!st.saveUsed && st.save < 10) st.save = 10;
      if (!st.mb && p >= strikerDef.lo && p <= strikerDef.hi) {
        pts(AW.skill);
        emit('skill', p);
      }
      if (fresh) {
        fresh = false;
        tonightStart();
      }
    },
    flip: function (key) {
      if (st.cannon && st.cannon.t > 0.12) fire();
      // lane change: a new press moves the lit BIG letters one lane that way
      var L = st.big.slice(),
        n = 0,
        q;
      for (q = 0; q < 3; q++) if (L[q]) n++;
      if (n > 0 && n < 3) for (q = 0; q < 3; q++) st.big[q] = key === 0 ? L[(q + 1) % 3] : L[(q + 2) % 3];
    },
    slingHit: function () {
      pts(AW.sling);
    },
    segHit: function (s, b, v) {
      if (v > 220) emit('wall', v);
    },
    circleHit: function (c, b, v) {
      if (c.kind === 'bumper') {
        st.bumps++;
        pts(AW.bumper * (st.tonight === 'drums' ? actDef.drums : 1));
        carousel.av = Math.min(carDef.turn * 5, carousel.av + 2);
        emit('bumper', c.i, c.x, c.y);
      } else if (c.kind === 'balloon') {
        pop(c);
      } else if (c.kind === 'ring') {
        if (v < 90) return;
        pts(AW.ring * (st.tonight === 'lion' ? 2 : 1));
        st.ringHits++;
        if (st.ringHits >= ringDef.need) {
          st.ringUp = false;
          st.ringHits = 0;
          st.beaten++;
          setRing();
          back = true;
          pts(AW.beaten);
          emit('ringHit', 0, c.x, c.y);
          emit('ringBeaten', st.beaten);
          emit('ringDown');
          act('ringmaster');
          prize();
        } else emit('ringHit', ringDef.need - st.ringHits, c.x, c.y);
      }
    },
    sensor: function (sn, b) {
      var k = sn.i;
      if (sn.id === 'top') {
        sn.t = 0.6;
        emit('topLane', k, b.x, b.y);
        if (!st.big[k]) {
          st.big[k] = true;
          pts(AW.topLane);
          emit('bigLetter', k);
          if (st.big[0] && st.big[1] && st.big[2]) {
            st.big = [false, false, false];
            st.bigs++;
            pts(AW.big);
            emit('bigDone', st.bigs);
            if (st.mult < 5) {
              st.mult++;
              emit('mult', st.mult);
            }
            relightNet();
            if (st.bigs === 3 && !ebBig) {
              ebBig = true;
              litExtra();
            }
            act('big');
          }
        } else pts(50);
      } else if (sn.id === 'lane') {
        sn.t = 0.6;
        pts(k === 1 || k === 2 ? AW.lane : 50);
        emit('lane', k, b.x, b.y);
        if (k === 0 || k === 3) {
          if (st.net) {
            st.net = false;
            st.nets++;
            b.x = k === 0 ? net.xl : net.xr;
            b.vx = 0;
            b.vy = -900;
            emit('net', k, b.x, b.y);
          } else b.ol = k;
        }
      }
    },
    spin: function () {
      pts(AW.spin);
    },
    rampEnter: function (r, b) {
      if (r === jugFeed) turnstile.av = -0.05 * b.ru; // the Turnstile stands in the Juggler's mouth
    },
    rampExit: function (r, b) {
      if (r.feed) b.ign = 0; // straight into the hole
    },
    rampCrest: function (r, b) {
      if (r.feed) return;
      var now = E.clock();
      st.ramps++;
      pts(AW.ramp);
      emit('trapeze', st.ramps, b.x, b.y);
      if (st.mb || st.wiz) jackpot(b.x, b.y);
      if (now - lastRampT < trapDef.t || st.tonight === 'wire') {
        st.chain = Math.max(1, st.chain) + 1;
        st.catches++;
        pts(AW.catch * (st.chain - 1));
        emit('catch', st.chain, b.x, b.y);
        act('trapeze');
        if (st.chain >= 3) {
          st.chain = 0;
          lastRampT = -99;
          spotStart();
          return;
        }
      } else st.chain = 1;
      lastRampT = now;
    },
    capture: function (h, b) {
      if (h === cannon) {
        if (st.wizLit && !st.wiz && !st.mb) wizStart();
        b.hold = h.t = cannonDef.aim + 1;
        st.cannon = { t: 0, aim: 0, pos: 0 };
        emit('loaded', 0, h.x, h.y);
        return;
      }
      var hadExtra = st.extraLit; // lit before this capture: collect it now
      if (st.mb) pts(AW.lock);
      else lock(h.x, h.y);
      if (hadExtra) {
        st.extraLit = false;
        st.extra++;
        emit('extraBall');
      }
    },
    ballLost: function (b) {
      if (b.ol !== null && b.ol !== undefined) pts(500);
    },
    ballEnd: function () {
      var bonus = (st.lit * 500 + st.bActs * 300 + st.bigs * 500) * st.mult;
      st.lastBonus = bonus;
      st.score += bonus;
      emit('bonus', bonus);
      if (st.spot > 0) {
        st.spot = 0;
        emit('spotEnd');
      }
      if (st.wiz) wizEnd();
      tonightEnd();
      st.bActs = 0;
      st.chain = 0;
      st.cannon = null;
      lastRampT = -99;
      if (st.extra > 0) {
        st.extra--;
        return true;
      }
      return false;
    },
    nextBall: function () {
      st.net = true;
      fresh = true;
    },
    gameOver: function () {
      if (st.wiz) wizEnd();
      st.match = (Math.random() * 10) | 0;
      st.matchWin = st.match === Math.floor(st.score / 10) % 10;
      emit('match', st.match * 10);
    }
  };

  E = makeEngine(
    {
      W: 400,
      H: 720,
      segs: segs,
      circles: bumpers.concat(balloons, [ring]),
      flippers: flippers,
      ramps: [ramp, jugFeed, canFeed],
      holes: [juggler, cannon],
      sensors: topLanes.concat(lanes),
      spinners: [turnstile]
    },
    rules
  );
  st = E.st;
  rules.newGame();
  E.id = 'bigtop';
  E.name = 'Big Top';
  E.awards = AW;
  E.top = -30;
  E.word = WORD;
  E.acts = ACTS;
  E.prizes = PRIZES;
  E.hoopPrizes = HOOP_PRIZES;
  E.actDef = actDef;
  E.spotDef = spotDef;
  E.trapDef = trapDef;
  E.wizDef = wizDef;
  E.ringDef = ringDef;
  E.jugDef = jugDef;
  E.cannonDef = cannonDef;
  E.strikerDef = strikerDef;
  E.carDef = carDef;
  E.bumpers = bumpers;
  E.balloons = balloons;
  E.ring = ring;
  E.juggler = juggler;
  E.cannon = cannon;
  E.hoops = hoops;
  E.topLanes = topLanes;
  E.lanes = lanes;
  E.turnstile = turnstile;
  E.carousel = carousel;
  E.net = net;
  E.ramp = ramp;
  E.jugFeed = jugFeed;
  E.canFeed = canFeed;
  return E;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { makeSim: makeSim };
