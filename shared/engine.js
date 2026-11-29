/* Shared pinball engine: physics and ball handling for any table. No DOM in here, so it runs headless.
   It was lifted from the Comet Alley sim (index.html, <script id="sim">), which still carries its own copy.

   A table is DATA (walls, round things, flippers, ramps, holes, sensors, spinners) plus a RULES object
   whose functions the engine calls when something happens. To add a table: write tables/<id>/sim.js
   that builds both and returns makeEngine(def, rules). See tables/canyon/sim.js for a full example.

   def (all coordinates in table units, x 0..W, y 0..H, y grows downwards)
     W, H            table size (400 x 720)
     G               gravity (950)
     lane            {x, y, x0}  where a new ball rests (x,y) and the x beyond which a ball is "in the shooter lane"
     segs            [{x1,y1,x2,y2, e bounce 0.45, kick sling strength 0, oneWay+nx+ny, id, off, ...your own flags}]
     circles         [{x,y,r, kind, e bounce 0.5, pop least speed away after a hit (bumpers), off, ...your own flags}]
     flippers        [{px,py,len, side 1 = pivot on the left / -1 = pivot on the right, key 0 left button / 1 right button}]
     ramps           [{i,name, ex0,ex1,ey entrance line, min entry speed, dec climb slow-down, floor slowest climb speed (0 = can stall),
                       crest index into path, ride wire speed, path [{x,y,h}], exit {x,y,vx,vy}}]
     holes           [{id,x,y,r, hold seconds, max fastest ball it takes, out {vx,vy,jx,jy} kick-out velocity and its random spread}]
     sensors         [{id, x0,x1,y, dir 1 = crossed going down, -1 = going up, 0 = either, min least speed}]
     spinners        [{id,x,y,w half-width}]  no collision; a ball crossing y spins it
     balls           balls per game (3)

   rules (every function is optional)
     newGame()                 reset the table's own state
     scoreX()                  the multiplier pts() applies (default st.mult)
     gravity()                 factor on G (default 1)
     tick(dt)                  every physics sub-step while a game runs, before the balls move
     flip(k)                   a NEW press of button k (0 left, 1 right)
     launch(ball, p)           the plunger fired (p 0..1)
     segHit(seg, ball, v)      ball bounced off a wall at speed v (slings are handled by the engine and reported as slingHit)
     slingHit(seg, ball)
     circleHit(c, ball, v)     ball bounced off a round thing at speed v
     flipperHit(f, ball)
     sensor(sn, ball)          ball crossed a sensor line
     capture(hole, ball)       ball fell in a hole (it is held for hole.hold seconds; change ball.hold to hold longer)
     release(hole, ball)       the hole kicked the ball out
     spin(sp, ball)            a spinner turned another half turn
     rampEnter(r, ball), rampCrest(r, ball), rampFail(r, ball), rampExit(r, ball)
     ballLost(ball)            one ball left the table (other balls may still be in play)
     mbEnd()                   multiball is down to one ball
     saved()                   the ball saver returned the ball
     ballEnd()                 a ball really ended; return true to play the same ball number again (extra ball)
     nextBall()                the next ball is in the shooter lane
     gameOver()

   the object makeEngine returns (rules and the display both use it)
     st      {score, ball, mult, over, save, saveUsed, mb, queue, time, play}  plus whatever the rules add
     balls   [{x,y,vx,vy, h height 0..1 on a ramp, rp ramp index or -1, hold seconds still held, hole, ft clock of the last
               flipper touch, fk index of that flipper, age seconds since it was served, ol id of the outlane sensor it crossed}]
     events  [{t,v,x,y}] the display reads these every frame and empties the list
     emit(t,v,x,y)  pts(n)  addBall()  clock()  tip(f)
     step(dt)  launch(p)  inLane()  newGame()  setFlipper(k,on) */
function makeEngine(def, rules) {
  'use strict';
  rules = rules || {};
  var W = def.W || 400,
    H = def.H || 720,
    R = 9,
    FR = 7,
    SUB = 8,
    VMAX = 1700,
    G = def.G || 950,
    REST = 0.5,
    UP = -0.55,
    FS = 20;
  var lane = def.lane || { x: 375, y: 690, x0: 360 };
  var segs = def.segs || [],
    circles = def.circles || [],
    flippers = def.flippers || [],
    ramps = def.ramps || [],
    holes = def.holes || [],
    sensors = def.sensors || [],
    spinners = def.spinners || [];
  var k;
  segs.forEach(function (s) {
    if (s.e === undefined) s.e = 0.45;
    if (!s.kick) s.kick = 0;
  });
  circles.forEach(function (c) {
    if (c.e === undefined) c.e = 0.5;
  });
  flippers.forEach(function (f) {
    if (f.rest === undefined) f.rest = REST;
    if (f.up === undefined) f.up = UP;
    f.a = f.rest;
    f.av = 0;
    f.pressed = false;
  });
  function cumOf(P) {
    var c = [0],
      j;
    for (j = 1; j < P.length; j++) {
      var a = P[j - 1],
        b = P[j];
      c.push(c[j - 1] + Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)));
    }
    return c;
  }
  ramps.forEach(function (r) {
    r.cum = cumOf(r.path);
    r.len = r.cum[r.cum.length - 1];
    r.cs = r.cum[r.crest];
    if (!r.ride) r.ride = 340;
    if (!r.floor) r.floor = 0;
  });
  holes.forEach(function (h) {
    h.t = 0;
    if (!h.hold) h.hold = 1;
    if (!h.max) h.max = 900;
  });
  spinners.forEach(function (s) {
    s.a = 0;
    s.av = 0;
    s.acc = 0;
    s.cd = 0;
  });

  var st = {
    score: 0,
    ball: 1,
    mult: 1,
    over: true,
    save: 0,
    saveUsed: false,
    mb: false,
    queue: 0,
    time: 0,
    play: 0
  };
  var nBalls = def.balls || 3,
    clk = 0,
    events = [],
    balls = [],
    ball = null;
  function emit(t, v, x, y) {
    events.push({ t: t, v: v, x: x, y: y });
  }
  function pts(n) {
    st.score += Math.round(n * (rules.scoreX ? rules.scoreX() : st.mult));
  }
  function newBall() {
    return {
      x: lane.x,
      y: lane.y,
      vx: 0,
      vy: 0,
      still: 0,
      hold: 0,
      hole: null,
      ign: 0,
      h: 0,
      rp: -1,
      rs: 0,
      ru: 0,
      rc: false,
      ft: -99,
      fk: -1,
      age: 0,
      ol: null
    };
  }
  function placeBall() {
    balls.length = 0;
    balls.push(newBall());
  }
  function addBall() {
    st.queue++;
  }
  function tip(f) {
    return { x: f.px + f.side * f.len * Math.cos(f.a), y: f.py + f.len * Math.sin(f.a) };
  }

  function newGame() {
    st.score = 0;
    st.ball = 1;
    st.mult = 1;
    st.over = false;
    st.save = 0;
    st.saveUsed = false;
    st.mb = false;
    st.queue = 0;
    st.time = 0;
    st.play = 0;
    clk = 0;
    events.length = 0;
    segs.forEach(function (s) {
      if (s.drop !== undefined) s.off = false;
    });
    holes.forEach(function (h) {
      h.t = 0;
    });
    spinners.forEach(function (s) {
      s.a = s.av = s.acc = s.cd = 0;
    });
    flippers.forEach(function (f) {
      f.a = f.rest;
      f.av = 0;
      f.pressed = false;
    });
    if (rules.newGame) rules.newGame();
    placeBall();
  }
  function laneBall() {
    for (var j = 0; j < balls.length; j++) {
      var b = balls[j];
      if (b.x > lane.x0 && b.y > lane.y - 30 && Math.abs(b.vx) + Math.abs(b.vy) < 40) return b;
    }
    return null;
  }
  function inLane() {
    return !st.over && !st.mb && laneBall() !== null;
  }
  function launch(p) {
    var b = laneBall();
    if (st.over || !b) return false;
    p = Math.max(0, Math.min(1, p));
    b.vy = -(1080 + 560 * p);
    b.vx = 0;
    b.age = 0;
    if (!st.saveUsed && st.save < 6) st.save = 6;
    if (rules.launch) rules.launch(b, p);
    emit('launch', p);
    return true;
  }

  function hitSeg(s) {
    if (s.off) return;
    var dx = s.x2 - s.x1,
      dy = s.y2 - s.y1,
      l2 = dx * dx + dy * dy;
    var t = ((ball.x - s.x1) * dx + (ball.y - s.y1) * dy) / l2,
      nx,
      ny,
      pen,
      vn;
    if (s.oneWay) {
      if (t < 0 || t > 1) return;
      var d = (ball.x - s.x1) * s.nx + (ball.y - s.y1) * s.ny;
      vn = ball.vx * s.nx + ball.vy * s.ny;
      if (d <= 0 || d >= R || vn >= 0) return;
      nx = s.nx;
      ny = s.ny;
      pen = R - d;
    } else {
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ox = ball.x - (s.x1 + dx * t),
        oy = ball.y - (s.y1 + dy * t),
        dd = Math.sqrt(ox * ox + oy * oy);
      if (dd >= R) return;
      if (dd < 1e-6) {
        var l = Math.sqrt(l2);
        nx = -dy / l;
        ny = dx / l;
      } else {
        nx = ox / dd;
        ny = oy / dd;
      }
      pen = R - dd;
      vn = ball.vx * nx + ball.vy * ny;
    }
    ball.x += nx * pen;
    ball.y += ny * pen;
    if (vn < 0) {
      ball.vx -= (1 + s.e) * vn * nx;
      ball.vy -= (1 + s.e) * vn * ny;
      if (s.kick && -vn > 70) {
        ball.vx += nx * s.kick;
        ball.vy += ny * s.kick;
        emit('sling', 0, ball.x, ball.y);
        if (rules.slingHit) rules.slingHit(s, ball);
      } else if (rules.segHit) rules.segHit(s, ball, -vn);
    }
  }
  function hitCircle(c) {
    if (c.off) return;
    var ox = ball.x - c.x,
      oy = ball.y - c.y,
      d = Math.sqrt(ox * ox + oy * oy),
      m = R + c.r;
    if (d >= m || d < 1e-6) return;
    var nx = ox / d,
      ny = oy / d,
      vn = ball.vx * nx + ball.vy * ny;
    ball.x += nx * (m - d);
    ball.y += ny * (m - d);
    if (vn < 0) {
      ball.vx -= (1 + c.e) * vn * nx;
      ball.vy -= (1 + c.e) * vn * ny;
      if (c.pop) {
        var out = ball.vx * nx + ball.vy * ny;
        if (out < c.pop) {
          ball.vx += nx * (c.pop - out);
          ball.vy += ny * (c.pop - out);
        }
      }
      if (rules.circleHit) rules.circleHit(c, ball, -vn);
    }
  }
  function hitFlipper(f, fi) {
    var tp = tip(f),
      dx = tp.x - f.px,
      dy = tp.y - f.py,
      l2 = dx * dx + dy * dy;
    var t = ((ball.x - f.px) * dx + (ball.y - f.py) * dy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var cx = f.px + dx * t,
      cy = f.py + dy * t,
      ox = ball.x - cx,
      oy = ball.y - cy,
      d = Math.sqrt(ox * ox + oy * oy),
      m = R + FR;
    if (d >= m || d < 1e-6) return;
    var nx = ox / d,
      ny = oy / d;
    var w = f.side === 1 ? f.av : -f.av; // canvas angular velocity of the bat
    var sx = -w * (cy - f.py),
      sy = w * (cx - f.px);
    var vn = (ball.vx - sx) * nx + (ball.vy - sy) * ny;
    ball.x += nx * (m - d);
    ball.y += ny * (m - d);
    if (vn < 0) {
      ball.vx -= 1.35 * vn * nx;
      ball.vy -= 1.35 * vn * ny;
    }
    ball.ft = clk;
    ball.fk = fi;
    if (rules.flipperHit) rules.flipperHit(f, ball);
  }
  function stepFlippers(dt) {
    for (var j = 0; j < flippers.length; j++) {
      var f = flippers[j],
        target = f.pressed ? f.up : f.rest,
        old = f.a;
      if (f.a < target) f.a = Math.min(target, f.a + FS * dt);
      else if (f.a > target) f.a = Math.max(target, f.a - FS * dt);
      f.av = (f.a - old) / dt;
    }
  }
  function stepSpinners(dt) {
    for (var j = 0; j < spinners.length; j++) {
      var s = spinners[j];
      if (s.cd > 0) s.cd -= dt;
      if (s.av !== 0) {
        s.a += s.av * dt;
        s.acc += Math.abs(s.av) * dt;
        s.av *= Math.max(0, 1 - 1.6 * dt);
        if (Math.abs(s.av) < 1.5) s.av = 0;
        while (s.acc >= Math.PI) {
          s.acc -= Math.PI;
          if (s.cd <= 0) {
            s.cd = 1 / 12;
            emit('spin', s.id, s.x, s.y);
            if (rules.spin) rules.spin(s, ball);
          }
        }
      }
    }
  }

  function pathPos(b, P, c) {
    // place the ball on the path at b.rs; velocity = b.ru along the segment
    var j = 1,
      s = b.rs;
    while (j < c.length - 1 && s > c[j]) j++;
    var a = P[j - 1],
      e = P[j],
      sl = c[j] - c[j - 1],
      t = sl > 0 ? (s - c[j - 1]) / sl : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    b.x = a.x + (e.x - a.x) * t;
    b.y = a.y + (e.y - a.y) * t;
    b.h = a.h + (e.h - a.h) * t;
    if (sl > 0) {
      b.vx = ((e.x - a.x) / sl) * b.ru;
      b.vy = ((e.y - a.y) / sl) * b.ru;
    }
  }
  function offRamp(b) {
    b.h = 0;
    b.rp = -1;
    b.rs = 0;
    b.ru = 0;
    b.rc = false;
    b.still = 0;
  }
  function rampStep(b, dt) {
    var r = ramps[b.rp];
    if (!b.rc) {
      b.ru -= r.dec * dt;
      if (r.floor > 0 && b.ru < r.floor) b.ru = r.floor;
      if (b.ru < -900) b.ru = -900;
    }
    b.rs += b.ru * dt;
    if (b.rs <= 0) {
      // stalled and rolled back out of the entrance
      var p0 = r.path[0];
      b.x = p0.x;
      b.y = r.ey + 14;
      b.vx = 0;
      b.vy = 160;
      offRamp(b);
      emit('rampFail', r.i, p0.x, r.ey);
      if (rules.rampFail) rules.rampFail(r, b);
      return;
    }
    if (!b.rc && b.rs >= r.cs) {
      b.rc = true;
      b.ru = r.ride;
      b.rs = r.cs;
      pathPos(b, r.path, r.cum);
      emit('ramp', r.i, b.x, b.y);
      if (rules.rampCrest) rules.rampCrest(r, b);
    }
    if (b.rs >= r.len) {
      var ex = r.exit;
      b.x = ex.x;
      b.y = ex.y;
      b.vx = ex.vx;
      b.vy = ex.vy;
      offRamp(b);
      b.ign = 0.3;
      if (rules.rampExit) rules.rampExit(r, b);
      return;
    }
    pathPos(b, r.path, r.cum);
  }
  function enterRamp(py) {
    for (var j = 0; j < ramps.length; j++) {
      var rm = ramps[j];
      if (ball.x > rm.ex0 && ball.x < rm.ex1 && py >= rm.ey && ball.y < rm.ey && -ball.vy >= rm.min) {
        ball.rp = j;
        ball.rs = 0;
        ball.ru = Math.min(-ball.vy, VMAX);
        ball.rc = false;
        pathPos(ball, rm.path, rm.cum);
        if (rules.rampEnter) rules.rampEnter(rm, ball);
        return;
      }
    }
  }
  function releaseHold(dt) {
    // held in a hole: pinned, no physics. Returns true while still held
    ball.hold -= dt;
    var h = ball.hole;
    if (h) h.t = Math.max(0, ball.hold);
    if (ball.hold > 0) return true;
    ball.hold = 0;
    ball.ign = 0.6;
    if (h) {
      var o = h.out || { vx: 0, vy: 200, jx: 100, jy: 0 };
      ball.vx = o.vx + (Math.random() - 0.5) * (o.jx || 0);
      ball.vy = o.vy + (Math.random() - 0.5) * (o.jy || 0);
      ball.hole = null;
      emit('kickout', h.id, ball.x, ball.y);
      if (rules.release) rules.release(h, ball);
    }
    return false;
  }
  function captureHoles(sp) {
    if (ball.ign > 0) return false;
    for (var j = 0; j < holes.length; j++) {
      var h = holes[j];
      if (h.off || h.t > 0 || sp >= h.max) continue;
      var hx = ball.x - h.x,
        hy = ball.y - h.y;
      if (hx * hx + hy * hy < h.r * h.r) {
        ball.x = h.x;
        ball.y = h.y;
        ball.vx = ball.vy = 0;
        ball.still = 0;
        ball.hole = h;
        ball.hold = h.t = h.hold;
        emit('hole', h.id, h.x, h.y);
        if (rules.capture) rules.capture(h, ball);
        return true;
      }
    }
    return false;
  }
  function crossSensors(py) {
    for (var j = 0; j < sensors.length; j++) {
      var sn = sensors[j];
      if (ball.x <= sn.x0 || ball.x >= sn.x1) continue;
      var down = py < sn.y && ball.y >= sn.y,
        up = py >= sn.y && ball.y < sn.y;
      if (!((down && sn.dir >= 0) || (up && sn.dir <= 0))) continue;
      if (sn.min && Math.abs(ball.vy) < sn.min) continue;
      if (rules.sensor) rules.sensor(sn, ball, down ? 1 : -1);
    }
  }
  function crossSpinners(py, sp) {
    for (var j = 0; j < spinners.length; j++) {
      var s = spinners[j];
      if (ball.x > s.x - s.w && ball.x < s.x + s.w && py < s.y !== ball.y < s.y)
        s.av = 0.05 * sp * (ball.vy > 0 ? 1 : -1);
    }
  }
  function stepBall(bi, dt) {
    ball = balls[bi];
    ball.age += dt;
    if (ball.ign > 0) ball.ign -= dt;
    if (ball.hold > 0 && releaseHold(dt)) return;
    if (ball.rp >= 0) {
      rampStep(ball, dt);
      return;
    }
    var py = ball.y,
      j;
    ball.vy += G * (rules.gravity ? rules.gravity() : 1) * dt;
    ball.vx *= 1 - 0.04 * dt;
    ball.vy *= 1 - 0.04 * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    for (j = 0; j < segs.length; j++) hitSeg(segs[j]);
    for (j = 0; j < circles.length; j++) hitCircle(circles[j]);
    for (j = 0; j < flippers.length; j++) hitFlipper(flippers[j], j);
    var sp = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (sp > VMAX) {
      ball.vx *= VMAX / sp;
      ball.vy *= VMAX / sp;
    }
    enterRamp(py);
    if (ball.rp >= 0) return;
    crossSensors(py);
    crossSpinners(py, sp);
    if (captureHoles(sp)) return;
    // a ball that stops dead on the table gets a nudge
    if (sp < 10 && !(ball.x > lane.x0 && ball.y > lane.y - 90)) {
      ball.still += dt;
      if (ball.still > 2.5) {
        ball.vy = -320;
        ball.vx = (ball.x < W / 2 ? 1 : -1) * 140;
        ball.still = 0;
      }
    } else ball.still = 0;
    if (ball.y > H + 30 || ball.x < -20 || ball.x > W + 20 || ball.y < -60 || ball.x !== ball.x) {
      balls.splice(bi, 1);
      if (rules.ballLost) rules.ballLost(ball);
    }
  }
  function collideBalls() {
    var a, b;
    for (a = 0; a < balls.length; a++)
      for (b = a + 1; b < balls.length; b++) {
        var p = balls[a],
          q = balls[b],
          bx = q.x - p.x,
          by = q.y - p.y,
          bd = Math.sqrt(bx * bx + by * by);
        if (bd < 2 * R && bd > 1e-6 && !(p.hold > 0) && !(q.hold > 0) && p.rp < 0 && q.rp < 0) {
          var ux = bx / bd,
            uy = by / bd,
            ov = (2 * R - bd) / 2;
          p.x -= ux * ov;
          p.y -= uy * ov;
          q.x += ux * ov;
          q.y += uy * ov;
          var rv = (q.vx - p.vx) * ux + (q.vy - p.vy) * uy;
          if (rv < 0) {
            p.vx += rv * ux;
            p.vy += rv * uy;
            q.vx -= rv * ux;
            q.vy -= rv * uy;
          }
        }
      }
  }
  function stepLaunches() {
    var j, b;
    // feed queued balls up the lane, and in multiball relaunch any that fall back in
    if (st.queue > 0) {
      var busy = false;
      for (j = 0; j < balls.length; j++) if (balls[j].x > lane.x0 && balls[j].y > lane.y - 210) busy = true;
      if (!busy) {
        b = newBall();
        b.vy = -(1350 + Math.random() * 250);
        balls.push(b);
        st.queue--;
        emit('launch', 0.7);
      }
    }
    if (st.mb) {
      b = laneBall();
      if (b) {
        b.vy = -(1350 + Math.random() * 250);
        emit('launch', 0.7);
      }
    }
  }
  function stepSave(dt) {
    if (st.save > 0)
      for (var j = 0; j < balls.length; j++)
        if (balls[j].x <= lane.x0) {
          st.save = Math.max(0, st.save - dt);
          break;
        }
  }
  function stepEnd() {
    if (st.mb && balls.length + st.queue <= 1) {
      st.mb = false;
      emit('mbend');
      if (rules.mbEnd) rules.mbEnd();
    }
    if (balls.length > 0 || st.queue > 0) return;
    if (st.save > 0) {
      st.save = 0;
      st.saveUsed = true;
      placeBall();
      emit('save');
      if (rules.saved) rules.saved();
      return;
    }
    var again = rules.ballEnd ? rules.ballEnd() === true : false;
    if (!again) st.ball++;
    st.mult = 1;
    st.save = 0;
    st.saveUsed = false;
    if (!again && st.ball > nBalls) {
      st.ball = nBalls;
      st.over = true;
      if (rules.gameOver) rules.gameOver();
      emit('over');
    } else {
      placeBall();
      emit('drain');
      if (again) emit('shootAgain');
      if (rules.nextBall) rules.nextBall();
    }
  }
  function sub(dt) {
    stepFlippers(dt);
    if (st.over) return;
    clk += dt;
    st.play += dt;
    stepSpinners(dt);
    if (rules.tick) rules.tick(dt);
    stepLaunches();
    for (var bi = balls.length - 1; bi >= 0; bi--) stepBall(bi, dt);
    collideBalls();
    stepSave(dt);
    stepEnd();
  }
  function step(dt) {
    if (dt > 0.034) dt = 0.034;
    var h = dt / SUB;
    for (var j = 0; j < SUB; j++) sub(h);
    st.time += dt;
  }
  function setFlipper(key, on) {
    var fresh = false;
    for (var j = 0; j < flippers.length; j++) {
      var f = flippers[j];
      if (f.key !== key) continue;
      if (f.pressed !== on) {
        f.pressed = on;
        if (on) fresh = true;
      }
    }
    if (fresh) {
      emit('flip', key);
      if (!st.over && rules.flip) rules.flip(key);
    }
  }
  return {
    W: W,
    H: H,
    R: R,
    FR: FR,
    lane: lane,
    segs: segs,
    circles: circles,
    flippers: flippers,
    ramps: ramps,
    holes: holes,
    sensors: sensors,
    spinners: spinners,
    balls: balls,
    st: st,
    events: events,
    emit: emit,
    pts: pts,
    addBall: addBall,
    clock: function () {
      return clk;
    },
    tip: tip,
    step: step,
    launch: launch,
    inLane: inLane,
    newGame: newGame,
    setFlipper: setFlipper
  };
}
/* Pieces every table shares, attached to makeEngine so no new global exists.
   makeEngine.segBuilder()      returns {segs, add}: the segment list and add(x1,y1,x2,y2,o), which pushes one and returns it
   makeEngine.standardLower(add) pushes the layout every table has, in this order: left wall, right wall, shooter lane
     inner wall, plunger rest, the 28-piece top arc, two lane guides, two inlane slopes, two slings, the lane gate.
     It returns {flippers, lanes}: the lower flipper pair and the four bottom lanes (outlane, inlane, inlane, outlane).
     Call it first, so these segments keep their place at the start of the list. A table adds the rest after it.
   makeEngine.saver(st, t)       ball-saver extension: raise st.save to t at least and re-arm it */
makeEngine.segBuilder = function () {
  var segs = [];
  function add(x1, y1, x2, y2, o) {
    var s = { x1: x1, y1: y1, x2: x2, y2: y2 };
    if (o) for (var k in o) s[k] = o[k];
    segs.push(s);
    return s;
  }
  return { segs: segs, add: add };
};
makeEngine.standardLower = function (add) {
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
  return {
    flippers: [
      { px: 122, py: 645, len: 46, side: 1, key: 0 },
      { px: 248, py: 645, len: 46, side: -1, key: 1 }
    ],
    lanes: [
      { id: 'lane', i: 0, x0: 10, x1: 36, y: 590, dir: 1, t: 0 },
      { id: 'lane', i: 1, x0: 36, x1: 60, y: 560, dir: 1, t: 0 },
      { id: 'lane', i: 2, x0: 310, x1: 334, y: 560, dir: 1, t: 0 },
      { id: 'lane', i: 3, x0: 334, x1: 360, y: 590, dir: 1, t: 0 }
    ]
  };
};
makeEngine.saver = function (st, t) {
  if (st.save < t) st.save = t;
  st.saveUsed = false;
};
if (typeof module !== 'undefined' && module.exports) module.exports = { makeEngine: makeEngine };
