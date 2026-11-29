/* Fossil Canyon: the table's layout and rules. No DOM in here. Needs shared/engine.js (makeEngine) loaded first.
   An original table. Its layout borrows ideas (not names or art) from modern machines: in-line drop targets with a
   hole behind them and a "finish them all and the game is beaten" goal, a spinner in an orbit, lanes that spell a
   word for a ball saver, a third flipper fed by the orbit, a bash target that starts a multiball, a roaming target.

   LAYOUT (x 0..400, y 0..720; the lower third matches Comet Alley: flippers, slings, lanes, shooter lane on the right)
     Canyon Loop    left lane (mouth x 12..78 at y 372) with the Drill spinner. A ball that enters it going up is carried
                    round under the top arc and down the channel on the right (x 326..360), onto the upper flipper.
                    It is ramps[1] with flat:true: a guided ride on the floor (ball.h stays 0), so it cannot fall short.
     Rock Layers    a lane up the left middle with three in-line drop targets (layers 0,1,2, nearest first) and the
                    Dig Pit (a hole) behind the last one.
     Old Rex        the big skull in the middle (a round bash target).
     Rope Bridge    the ramp on the right (entrance x 250..322, y 318). Its wire crosses the top of the table and
                    comes down the left side to the left inlane.
     Boulders       two pop bumpers under the top arc.
     Ptero          a round target gliding left and right under the arc. After a hit it is gone for a few seconds.
     Upper flipper  flippers[2], on the right wall below the channel; it moves with the right button.
     DINO lanes     the four lanes at the bottom (left outlane, left inlane, right inlane, right outlane) = D I N O.
     Kickback       left outlane, armed at each ball start. It fires the ball up through the one-way deflector into the
                    Canyon Loop, so a kickback save is also a loop.
     Geyser         between the flippers. While lit (st.geyser, lit at each ball start) it blows one ball that falls down the
                    middle back up into play, then goes out. geyserDef.spins Drill spins or a DINO word relight it.
                    It holds its fire while the ball saver is on.
     Two slanted walls keep the outlanes sheltered from above: the deflector under the Canyon Loop and the upper flipper.

   RULES
     Dig            knock down all three Rock Layers, then drop the ball in the Dig Pit: one bone found. The layers
                    stand back up once the ball has left. Five bones (def.bones: Tail, Legs, Ribs, Arms, Skull)
                    finish the skeleton and light Stampede.
     Stampede       the finale. A Dig Pit capture while it is lit starts it: 40 s, two more balls, ball saver 20 s,
                    all scores x3, every hit on Old Rex is a super jackpot. Bones go back to 0 when it starts.
     Old Rex        each hit counts 1 toward waking him (a Tail Whip, a hit within 3 s of the upper flipper, counts 2).
                    At st.rexNeed hits Rex Rampage starts: a second ball, ball saver 15 s; ramp and loop pay a
                    jackpot, Old Rex a super jackpot. The next one needs one more hit (up to 5).
     Canyon Loop    +loop. Every 3rd loop starts Gold Rush: all scores x2 for 20 s.
     Rope Bridge    +ramp. Every 2nd ramp raises the bonus multiplier (st.mult, up to 5, back to 1 on a new ball).
     Expedition     a ramp and a loop within 6 s of each other, either order: +expedition.
     Ptero          a hit pays +ptero and hands out an egg, one of: points, saver (12 s ball saver), gold (Gold Rush),
                    layer (the next Rock Layer falls), kick (kickback relit), extra (extra ball lit, once a game).
     DINO           rolling over a lane lights its letter. A new flipper press moves the lit letters one lane.
                    All four: +dino, 10 s ball saver, kickback relit, letters start over.
     Extra ball     lit by the 3rd bone (once a game) or the egg. The next Dig Pit capture collects it.
     Skill shot     if the first thing a launched ball scores on (within 5 s) is a Boulder or the Ptero: +skill.
     Bonus          at the end of each ball: (bones x 1000 + this ball's loops and ramps x 250 + DINO words x 500) x st.mult.
     Multipliers    scoreX = st.mult x (multiball 2) x (Gold Rush 2) x (Stampede 3).
     Match          at game over, as on Comet Alley.

   STATE (st, on top of the engine's score, ball, mult, over, save, mb, queue)
     bones 0..5, skeletons, layers [bool x3] down, pitLit (all three down), dino [bool x4], dinos, kick,
     geyser, geySp, geysers, jackpots, expeditions,
     rexHits, rexNeed, rampages, loops, ramps, bLoops, bRamps (this ball), gold seconds left, golds,
     eggs (the Ptero itself is sim.ptero {x,y,r,off,t}, not in st), extraLit, extra, wizLit, wiz null | {t, jack}, wizards, skill, bumps,
     mode 'none' | 'rampage' | 'wizard', match -1 | 0..9, matchWin, lastBonus

   EVENTS (t, v, x, y). From the engine: launch p, flip k, sling, spin id, hole id, kickout id, ramp i, rampFail i,
     save, drain, shootAgain, mbend, over. From these rules:
     wall v (a hard knock on a wall, v = speed)
     bumper i x y        layer i x y (a Rock Layer fell)      layersDown        layersUp
     pit v x y           v 'empty' | 'bone' | 'wizard' (an extra ball collected there is its own event, extraBall)
     bone n              skeleton n      wizardLit      wizardStart      wizardEnd n (super jackpots)
     skull n x y         n = hits still needed (0 while a multiball runs)       tailWhip 0 x y
     rampageStart        jackpot v x y   superJackpot n x y
     loop n x y (the engine's 'ramp 1' fires with it; 'ramp 0' is the Rope Bridge)
     goldStart       goldEnd        mult n        combo2 'expedition' x y
     ptero 0 x y         egg kind        pteroBack      geyser 0 x y      geyserLit
     lane i x y          dinoLetter i    dinoDone n     kickback 0 x y        kickLit
     extraLit            extraBall       skill          bonus v       match v */
function makeSim() {
  'use strict';
  var AW = {
    sling: 25,
    bumper: 100,
    layer: 300,
    pit: 500,
    bone: 5000,
    skeleton: 20000,
    skull: 500,
    tailWhip: 2500,
    jackpot: 5000,
    superJackpot: 10000,
    loop: 1500,
    spin: 100,
    ramp: 1000,
    expedition: 3000,
    ptero: 750,
    eggPoints: 5000,
    lane: 250,
    dino: 2000,
    skill: 2000
  };
  var BONES = ['Tail', 'Legs', 'Ribs', 'Arms', 'Skull'],
    EGGS = ['points', 'saver', 'gold', 'layer', 'kick', 'extra'],
    goldDef = { t: 20, loops: 3 },
    wizDef = { t: 40, save: 20 },
    rexDef = { need: 3, max: 5, save: 15, whip: 3 },
    pteroDef = { x0: 130, x1: 290, y: 92, speed: 60, rest: 6 },
    geyserDef = { x0: 150, x1: 220, y: 676, spins: 14 };

  var segs = [];
  function add(x1, y1, x2, y2, o) {
    var s = { x1: x1, y1: y1, x2: x2, y2: y2 };
    if (o) for (var k in o) s[k] = o[k];
    segs.push(s);
    return s;
  }
  add(10, 190, 10, 720); // left wall
  add(390, 190, 390, 720); // right wall
  add(360, 250, 360, 720); // shooter lane inner wall
  add(360, 708, 390, 708, { e: 0.1 }); // plunger rest
  var N = 28,
    i;
  for (i = 0; i < N; i++) {
    var t0 = Math.PI + (Math.PI * i) / N,
      t1 = Math.PI + (Math.PI * (i + 1)) / N;
    add(200 + 190 * Math.cos(t0), 190 + 190 * Math.sin(t0), 200 + 190 * Math.cos(t1), 190 + 190 * Math.sin(t1), {
      e: 0.5,
      arc: true
    });
  }
  add(36, 520, 36, 579); // left lane guide
  add(334, 470, 334, 579); // right lane guide
  add(36, 579, 116, 638, { e: 0.3 }); // inlane slopes
  add(334, 579, 254, 638, { e: 0.3 });
  add(60, 490, 60, 560);
  add(60, 560, 105, 590);
  add(60, 490, 105, 590, { kick: 430, id: 'sling' });
  add(310, 490, 310, 560);
  add(310, 560, 265, 590);
  add(310, 490, 265, 590, { kick: 430, id: 'sling' });
  var gl = Math.sqrt(25 * 25 + 30 * 30);
  add(360, 250, 390, 225, { oneWay: true, nx: -25 / gl, ny: -30 / gl, e: 0.3, id: 'gate' }); // lane gate: up only
  add(40, 90, 80, 135, { oneWay: true, nx: 0.7474, ny: -0.6644, e: 0.3, id: 'loopGate' }); // one-way gate under the arc: a launched ball (coming from the right) drops off into the Boulders, a loop shot (coming up the left) passes
  add(80, 372, 56, 240, { id: 'loopGuide' }); // Canyon Loop inner guide (the lane narrows upwards)
  add(10, 385, 42, 425, { oneWay: true, nx: 0.7809, ny: -0.6247, e: 0.3, id: 'deflector' }); // one-way: sends a ball coming down the loop out into play and roofs the left outlane; the kickback fires up through it from below, into the Canyon Loop
  add(326, 200, 326, 330, { id: 'chanRail' }); // channel on the right: loop balls come down it onto the upper flipper

  // Rock Layers lane: axis from S going up and a little left; three drops across it, the Dig Pit behind them
  var S = { x: 146, y: 440 },
    DX = -0.1275,
    DY = -0.9918,
    PX = 0.9918,
    PY = -0.1275,
    HW = 20,
    LEN = 150;
  function ax(s, o) {
    return { x: S.x + DX * s + PX * o, y: S.y + DY * s + PY * o };
  }
  var a0 = ax(0, -HW),
    a1 = ax(LEN, -HW),
    b0 = ax(0, HW),
    b1 = ax(LEN, HW);
  add(a0.x, a0.y, a1.x, a1.y, { id: 'laneWall' });
  add(b0.x, b0.y, b1.x, b1.y, { id: 'laneWall' });
  add(a1.x, a1.y, b1.x, b1.y, { id: 'laneWall', e: 0.2 });
  var layers = [],
    lsegs = [];
  [30, 62, 94].forEach(function (s, k) {
    var p = ax(s, -HW + 2),
      q = ax(s, HW - 2),
      c = ax(s, 0);
    lsegs.push(add(p.x, p.y, q.x, q.y, { drop: k, e: 0.3 }));
    layers.push({ i: k, x: c.x, y: c.y, x1: p.x, y1: p.y, x2: q.x, y2: q.y, down: false });
  });
  var pc = ax(126, 0);
  var pit = { id: 'pit', x: Math.round(pc.x), y: Math.round(pc.y), r: 13, hold: 1.2, max: 900, out: { vx: 32, vy: 248, jx: 20, jy: 30 } };

  var skull = { kind: 'skull', x: 222, y: 268, r: 24, e: 0.5 },
    ptero = { kind: 'ptero', x: 210, y: pteroDef.y, r: 12, e: 0.6, off: false, dir: 1, t: 0 },
    bumpers = [
      { kind: 'bumper', i: 0, x: 150, y: 195, r: 20, e: 0.5, pop: 520 },
      { kind: 'bumper', i: 1, x: 262, y: 190, r: 20, e: 0.5, pop: 520 },
      { kind: 'bumper', i: 2, x: 206, y: 148, r: 20, e: 0.5, pop: 520 }
    ];
  var flippers = [
    { px: 122, py: 645, len: 46, side: 1, key: 0 },
    { px: 248, py: 645, len: 46, side: -1, key: 1 },
    { px: 356, py: 405, len: 36, side: -1, key: 1, upper: true }
  ];
  var ramp = {
    i: 0,
    name: 'Rope Bridge',
    ex0: 250,
    ex1: 322,
    ey: 318,
    min: 250,
    dec: 1500,
    floor: 220,
    crest: 3,
    exit: { x: 48, y: 512, vx: 0, vy: 260 },
    path: [
      { x: 286, y: 318, h: 0 },
      { x: 290, y: 280, h: 0.35 },
      { x: 292, y: 245, h: 0.75 },
      { x: 288, y: 212, h: 1 },
      { x: 272, y: 172, h: 1 },
      { x: 236, y: 128, h: 1 },
      { x: 180, y: 104, h: 1 },
      { x: 120, y: 112, h: 1 },
      { x: 72, y: 150, h: 1 },
      { x: 42, y: 215, h: 1 },
      { x: 28, y: 300, h: 1 },
      { x: 24, y: 400, h: 1 },
      { x: 28, y: 455, h: 0.8 },
      { x: 38, y: 495, h: 0.4 },
      { x: 48, y: 512, h: 0 }
    ]
  };
  // The Canyon Loop is a guided ride, like a ramp that stays on the floor (h 0): a ball that enters the lane fast enough
  // is carried up the left side, round under the arc and down the channel on the right, onto the upper flipper.
  var loop = {
    i: 1,
    name: 'Canyon Loop',
    flat: true,
    ex0: 12,
    ex1: 78,
    ey: 372,
    min: 300,
    dec: 0,
    floor: 300,
    ride: 560,
    crest: 6,
    exit: { x: 343, y: 300, vx: 0, vy: 300 },
    path: [
      { x: 40, y: 372, h: 0 },
      { x: 32, y: 300, h: 0 },
      { x: 26, y: 240, h: 0 },
      { x: 25, y: 185, h: 0 },
      { x: 48, y: 102, h: 0 },
      { x: 112, y: 38, h: 0 },
      { x: 200, y: 15, h: 0 },
      { x: 288, y: 38, h: 0 },
      { x: 350, y: 104, h: 0 },
      { x: 348, y: 170, h: 0 },
      { x: 343, y: 235, h: 0 },
      { x: 343, y: 300, h: 0 }
    ]
  };
  var lanes = [
    { id: 'lane', i: 0, x0: 10, x1: 36, y: 590, dir: 1, t: 0 },
    { id: 'lane', i: 1, x0: 36, x1: 60, y: 560, dir: 1, t: 0 },
    { id: 'lane', i: 2, x0: 310, x1: 334, y: 560, dir: 1, t: 0 },
    { id: 'lane', i: 3, x0: 334, x1: 360, y: 590, dir: 1, t: 0 }
  ];
  var sensors = lanes.slice();
  var drill = { id: 'drill', x: 36, y: 335, w: 26 };
  var kickback = { x: 23, y1: 520, y2: 590 };
  var geyser = { x: 185, y: 690, x0: geyserDef.x0, x1: geyserDef.x1 };

  var E, st;
  var rising = false,
    lastRamp = -99,
    lastLoop = -99,
    ebBone = false,
    ebEgg = false,
    skillT = 0;

  function emit(t, v, x, y) {
    E.emit(t, v, x, y);
  }
  function pts(n) {
    E.pts(n);
  }
  function scored() {
    // anything that scores ends the skill shot window
    skillT = 0;
  }
  function mode() {
    return st.wiz ? 'wizard' : st.mb ? 'rampage' : 'none';
  }
  function saver(t) {
    if (st.save < t) st.save = t;
    st.saveUsed = false;
  }
  function goldStart() {
    var was = st.gold > 0;
    st.gold = Math.max(st.gold, goldDef.t);
    if (!was) {
      st.golds++;
      emit('goldStart');
    }
  }
  function litExtra() {
    if (!st.extraLit) {
      st.extraLit = true;
      emit('extraLit');
    }
  }
  function relightGeyser() {
    st.geySp = 0;
    if (!st.geyser) {
      st.geyser = true;
      emit('geyserLit');
    }
  }
  function relightKick() {
    if (!st.kick) {
      st.kick = true;
      emit('kickLit');
    }
  }
  function dropLayer(k, b) {
    if (lsegs[k].off) return;
    lsegs[k].off = true;
    layers[k].down = st.layers[k] = true;
    pts(AW.layer);
    emit('layer', k, layers[k].x, layers[k].y);
    if (st.layers[0] && st.layers[1] && st.layers[2]) {
      st.pitLit = true;
      emit('layersDown');
    }
  }
  function layersUp() {
    rising = false;
    for (var k = 0; k < 3; k++) {
      lsegs[k].off = false;
      layers[k].down = st.layers[k] = false;
    }
    st.pitLit = false;
  }
  function expedition(x, y) {
    if (Math.abs(lastRamp - lastLoop) < 6) {
      lastRamp = lastLoop = -99;
      pts(AW.expedition);
      st.expeditions++;
      emit('combo2', 'expedition', x, y);
    }
  }
  function egg() {
    var list = EGGS.filter(function (k) {
      if (k === 'extra') return !ebEgg && !st.extraLit;
      if (k === 'layer') return !st.pitLit;
      if (k === 'kick') return !st.kick;
      return true;
    });
    var kind = list[(Math.random() * list.length) | 0];
    st.eggs++;
    if (kind === 'points') pts(AW.eggPoints);
    else if (kind === 'saver') saver(12);
    else if (kind === 'gold') goldStart();
    else if (kind === 'layer') {
      for (var k = 0; k < 3; k++)
        if (!st.layers[k]) {
          dropLayer(k);
          break;
        }
    } else if (kind === 'kick') relightKick();
    else {
      ebEgg = true;
      litExtra();
    }
    emit('egg', kind);
  }
  function wizStart() {
    st.wizLit = false;
    st.wiz = { t: wizDef.t, jack: 0 };
    st.bones = 0;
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

  var rules = {
    scoreX: function () {
      return st.mult * (st.mb ? 2 : 1) * (st.gold > 0 ? 2 : 1) * (st.wiz ? 3 : 1);
    },
    newGame: function () {
      st.bones = 0;
      st.skeletons = 0;
      st.layers = [false, false, false];
      st.pitLit = false;
      st.dino = [false, false, false, false];
      st.dinos = 0;
      st.kick = true;
      st.geyser = true;
      st.geySp = 0;
      st.geysers = 0;
      st.rexHits = 0;
      st.rexNeed = rexDef.need;
      st.rampages = 0;
      st.loops = 0;
      st.ramps = 0;
      st.bLoops = 0;
      st.bRamps = 0;
      st.gold = 0;
      st.golds = 0;
      st.eggs = 0;
      st.extraLit = false;
      st.extra = 0;
      st.wizLit = false;
      st.wiz = null;
      st.wizards = 0;
      st.skill = false;
      st.bumps = 0;
      st.mode = 'none';
      st.match = -1;
      st.matchWin = false;
      st.lastBonus = 0;
      st.jackpots = 0;
      st.expeditions = 0;
      layersUp();
      ptero.off = false;
      ptero.t = 0;
      ptero.x = 210;
      ptero.dir = 1;
      lanes.forEach(function (l) {
        l.t = 0;
      });
      rising = false;
      lastRamp = lastLoop = -99;
      ebBone = ebEgg = false;
      skillT = 0;
    },
    tick: function (dt) {
      var k;
      for (k = 0; k < 4; k++) if (lanes[k].t > 0) lanes[k].t = Math.max(0, lanes[k].t - dt);
      // the Ptero glides, and comes back after a rest
      if (ptero.off) {
        ptero.t -= dt;
        if (ptero.t <= 0) {
          ptero.off = false;
          ptero.t = 0;
          emit('pteroBack');
        }
      } else {
        ptero.x += ptero.dir * pteroDef.speed * dt;
        if (ptero.x > pteroDef.x1) {
          ptero.x = pteroDef.x1;
          ptero.dir = -1;
        } else if (ptero.x < pteroDef.x0) {
          ptero.x = pteroDef.x0;
          ptero.dir = 1;
        }
      }
      var live = false;
      for (k = 0; k < E.balls.length; k++) if (E.balls[k].x <= E.lane.x0) live = true;
      if (live) {
        if (skillT > 0) skillT -= dt;
        if (st.gold > 0) {
          st.gold -= dt;
          if (st.gold <= 0) {
            st.gold = 0;
            emit('goldEnd');
          }
        }
        if (st.wiz) {
          st.wiz.t -= dt;
          if (st.wiz.t <= 0) wizEnd();
        }
      }
      if (rising) {
        // the Rock Layers stand back up once no ball is in or near their lane
        var clear = true;
        for (k = 0; k < E.balls.length; k++) {
          var b = E.balls[k];
          if (b.rp < 0 && b.x > 95 && b.x < 185 && b.y > 270 && b.y < 470) clear = false;
        }
        if (clear) {
          layersUp();
          emit('layersUp');
        }
      }
      // the Geyser: once lit, it blows a ball falling between the flippers back up
      if (st.geyser && st.save <= 0)
        for (k = 0; k < E.balls.length; k++) {
          var gb = E.balls[k];
          if (gb.rp < 0 && gb.y > geyserDef.y && gb.y < 720 && gb.x > geyserDef.x0 && gb.x < geyserDef.x1 && gb.vy > 0) {
            st.geyser = false;
            st.geySp = 0;
            st.geysers++;
            gb.vy = -1050;
            gb.vx = (Math.random() - 0.5) * 160;
            emit('geyser', 0, gb.x, gb.y);
            break;
          }
        }
      st.skill = skillT > 0;
      st.mode = mode();
    },
    launch: function (b) {
      if (!st.saveUsed && st.save < 10) st.save = 10;
      if (!st.mb) skillT = 5;
    },
    flip: function (key) {
      // lane change: a new press moves the lit DINO letters one lane that way
      var L = st.dino.slice(),
        n = 0,
        q;
      for (q = 0; q < 4; q++) if (L[q]) n++;
      if (n > 0 && n < 4) for (q = 0; q < 4; q++) st.dino[q] = key === 0 ? L[(q + 1) % 4] : L[(q + 3) % 4];
    },
    slingHit: function () {
      pts(AW.sling);
      scored();
    },
    segHit: function (s, b, v) {
      if (s.drop !== undefined && v > 90) {
        dropLayer(s.drop, b);
        scored();
      } else if (v > 220) emit('wall', v);
    },
    circleHit: function (c, b, v) {
      if (c.kind === 'bumper') {
        if (skillT > 0) {
          pts(AW.skill);
          emit('skill');
        }
        scored();
        st.bumps++;
        pts(AW.bumper);
        emit('bumper', c.i, c.x, c.y);
      } else if (c.kind === 'ptero') {
        if (v < 60) return;
        if (skillT > 0) {
          pts(AW.skill);
          emit('skill');
        }
        scored();
        pts(AW.ptero);
        ptero.off = true;
        ptero.t = pteroDef.rest;
        emit('ptero', 0, c.x, c.y);
        egg();
      } else if (c.kind === 'skull') {
        if (v < 90) return;
        scored();
        var whip = b.fk === 2 && E.clock() - b.ft < rexDef.whip;
        pts(AW.skull);
        if (whip) {
          pts(AW.tailWhip);
          emit('tailWhip', 0, c.x, c.y);
        }
        if (st.wiz) {
          st.wiz.jack++;
          st.jackpots++;
          pts(AW.superJackpot);
          emit('superJackpot', st.wiz.jack, c.x, c.y);
          emit('skull', 0, c.x, c.y);
        } else if (st.mb) {
          st.jackpots++;
          pts(AW.superJackpot);
          emit('superJackpot', st.jackpots, c.x, c.y);
          emit('skull', 0, c.x, c.y);
        } else {
          st.rexHits += whip ? 2 : 1;
          if (st.rexHits >= st.rexNeed) {
            st.rexHits = 0;
            st.rexNeed = Math.min(rexDef.max, st.rexNeed + 1);
            st.rampages++;
            st.mb = true;
            E.addBall();
            saver(rexDef.save);
            emit('skull', 0, c.x, c.y);
            emit('rampageStart');
          } else emit('skull', st.rexNeed - st.rexHits, c.x, c.y);
        }
      }
    },
    sensor: function (sn, b) {
      if (sn.id === 'lane') {
        var k = sn.i;
        sn.t = 0.6;
        emit('lane', k, b.x, b.y);
        if (!st.dino[k]) {
          st.dino[k] = true;
          pts(AW.lane);
          emit('dinoLetter', k);
          if (st.dino[0] && st.dino[1] && st.dino[2] && st.dino[3]) {
            st.dino = [false, false, false, false];
            st.dinos++;
            pts(AW.dino);
            saver(10);
            relightKick();
            relightGeyser();
            emit('dinoDone', st.dinos);
          }
        } else pts(50);
        if (k === 0 && st.kick) {
          st.kick = false;
          b.x = kickback.x;
          b.vx = 0;
          b.vy = -900;
          emit('kickback', 0, b.x, b.y);
        } else if (k === 0 || k === 3) b.ol = k;
      }
    },
    spin: function () {
      pts(AW.spin);
      if (!st.geyser && ++st.geySp >= geyserDef.spins) relightGeyser();
    },
    rampEnter: function (r, b) {
      if (r.flat) drill.av = -0.05 * b.ru; // the Drill sits in the mouth of the loop
    },
    rampCrest: function (r, b) {
      scored();
      if (r.flat) {
        st.loops++;
        st.bLoops++;
        pts(AW.loop);
        emit('loop', st.loops, b.x, b.y);
        if (st.mb) {
          st.jackpots++;
          pts(AW.jackpot);
          emit('jackpot', st.jackpots, b.x, b.y);
        }
        if (st.loops % goldDef.loops === 0) goldStart();
        lastLoop = E.clock();
        expedition(b.x, b.y);
        return;
      }
      st.ramps++;
      st.bRamps++;
      pts(AW.ramp);
      if (st.mb) {
        st.jackpots++;
        pts(AW.jackpot);
        emit('jackpot', st.jackpots, b.x, b.y);
      }
      if (st.ramps % 2 === 0 && st.mult < 5) {
        st.mult++;
        emit('mult', st.mult);
      }
      lastRamp = E.clock();
      expedition(b.x, b.y);
    },
    capture: function (h, b) {
      scored();
      var v = 'empty',
        hadExtra = st.extraLit; // lit before this capture: collect it now
      if (st.wizLit && !st.wiz && !st.mb) {
        wizStart();
        v = 'wizard';
      } else if (st.pitLit) {
        st.bones++;
        pts(AW.bone * st.bones);
        rising = true;
        v = 'bone';
      } else pts(AW.pit);
      emit('pit', v, h.x, h.y);
      if (v === 'bone') {
        emit('bone', st.bones);
        if (st.bones === 3 && !ebBone) {
          ebBone = true;
          litExtra();
        } else if (st.bones >= BONES.length) {
          st.skeletons++;
          pts(AW.skeleton);
          st.wizLit = true;
          emit('skeleton', st.skeletons);
          emit('wizardLit');
        }
      }
      if (hadExtra) {
        st.extraLit = false;
        st.extra++;
        emit('extraBall');
      }
    },
    release: function () {
      if (st.pitLit) rising = true;
    },
    ballLost: function (b) {
      if (b.ol !== null && b.ol !== undefined) pts(500);
    },
    saved: function () {},
    ballEnd: function () {
      var bonus = (st.bones * 1000 + (st.bLoops + st.bRamps) * 250 + st.dinos * 500) * st.mult;
      st.lastBonus = bonus;
      st.score += bonus;
      emit('bonus', bonus);
      st.gold = 0;
      st.bLoops = st.bRamps = 0;
      if (st.extra > 0) {
        st.extra--;
        return true;
      }
      return false;
    },
    nextBall: function () {
      st.kick = true;
      st.geyser = true;
      st.geySp = 0;
      skillT = 0;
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
      circles: bumpers.concat([skull, ptero]),
      flippers: flippers,
      ramps: [ramp, loop],
      holes: [pit],
      sensors: sensors,
      spinners: [drill]
    },
    rules
  );
  st = E.st;
  rules.newGame();
  E.id = 'canyon';
  E.name = 'Fossil Canyon';
  E.awards = AW;
  E.top = -30;
  E.bones = BONES;
  E.eggs = EGGS;
  E.goldDef = goldDef;
  E.wizDef = wizDef;
  E.rexDef = rexDef;
  E.pteroDef = pteroDef;
  E.bumpers = bumpers;
  E.skull = skull;
  E.ptero = ptero;
  E.layers = layers;
  E.pit = pit;
  E.rockLane = { a0: a0, a1: a1, b0: b0, b1: b1 };
  E.lanes = lanes;
  E.drill = drill;
  E.kickback = kickback;
  E.geyser = geyser;
  E.geyserDef = geyserDef;
  E.ramp = ramp;
  E.loop = loop;
  return E;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { makeSim: makeSim };
