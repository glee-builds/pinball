/* Shared page shell for every table built on shared/engine.js: canvas layout, input, sound, records, the start and
   game-over card, the score rail, pop-up text, display banners and the frame loop. A table supplies its looks and its
   reactions as a TABLE object (tables/<id>/art.js). Comet Alley (index.html) predates this file and has its own copy.

   Page: <id>.html loads shared/engine.js, tables/<id>/sim.js, shared/shell.js, tables/<id>/art.js and then runs
         PinShell.start(makeSim(), TheTableObject);
   The only global this file adds is PinShell.

   ---------------------------------------------------------------------------------------------------------------
   CONTRACT between the shell (this file) and a table's art file. Both sides are written against this text.

   TABLE object (what tables/<id>/art.js defines, e.g. var CanyonArt = {...})
     id          'canyon'                      also the value stored in localStorage 'pinballTable' by the table picker
     title       'Fossil Canyon'
     recKey      'fossilCanyonRecords'         localStorage key for this table's records
     ink         '#2a1a12'                     outline colour the shell uses for pop-up text
     meta(st)    -> [{label:'Bones', value:'2/5', lit:false}]   extra fields for the score rail (after Ball and x), at most 2
     summary(st) -> 'Bones 3  Loops 4  Rampages 1'               one line for the game-over card
     stats       [{key:'bones', label:'Most bones in a game', get:function(st){return st.bones + 5*st.skeletons}}]
                 best-ever numbers the shell keeps in the records (highest value wins), at most 6
     init(env)                 called once before the first frame; keep env
     buildStatic(g)            draw everything that never moves (floor art, walls, lane guides, printed labels). Called
                               again after every resize. g is ALREADY in table units (see DRAWING below)
     draw(g, now, dt)          every frame, on top of the static layer: lamps, targets, drops, spinner, flippers, wires,
                               balls, and the table's own effects. now = ms clock, dt = seconds since last frame
     drawDisplay(g, w, h, now, dt)   the strip above the table (the "backglass"), w x h CSS px, origin top-left.
                               The table draws all of it, including the current banner: env.banner()
     drawHud(g, w, h, now)     the 30 px strip inside the score rail (progress lamps), w x h CSS px
     drawSplash(g, w, h)       the picture on the home card, w x h CSS px
     onEvent     {name: function (e) {...}}    reactions to sim events {t,v,x,y}: banners, pop-ups, sounds, flashes.
                               Written exactly as `    name: function (e) {` at 4 spaces of indent, one per event
                               (a test reads these keys). The shell runs its own handler first, then the table's.

   env (what the shell hands to init)
     sim         the object makeSim() returned (sim.st, sim.balls, sim.flippers, sim.segs, ... and the table's extras)
     calm        true when the player asked for reduced motion: no pulsing, shaking or flashing
     say(title, sub, col)      queue a banner for the display (shown about 1.6 s each, at most 3 waiting)
     banner()                  -> null or {title, sub, col, k}  the banner showing now; k runs 0 to 1 over its life
     pop(text, x, y, col)      floating text at table point x,y (rises and fades over about 0.9 s; the SHELL draws these
                               on top of everything after TABLE.draw returns)
     beep(freq, dur, type, vol, slide)   one oscillator note (type 'square' | 'triangle' | 'sawtooth' | 'sine')
     tune([[freq, dur, slide], ...])     notes 110 ms apart
     shake(a)                  shake the table canvas (a about 3..8 px); ignored when calm
     charge()                  -> 0..1 how far the plunger is pulled right now (0 when not charging)

   Events the SHELL already handles (generic sounds only; the table may also handle them to add its own look):
     launch, flip, sling, wall, save (banner 'BALL SAVED'), drain, shootAgain (banner 'SHOOT AGAIN'), over, match
   Every other event name the sim emits must have a handler in TABLE.onEvent.

   DRAWING
     The table canvas (#c) is tilted back with CSS (perspective + rotateX), exactly like Comet Alley, so art drawn flat
     looks 3D. Before buildStatic and draw the shell sets the transform so that 1 unit = 1 table unit, x 0..400 runs
     left to right, y runs from sim.top - 28 (above the top arc; room for ramp wires) down to 720. Draw in table units
     and never call setTransform or resetTransform; use save/restore.
     The static layer is cached in an offscreen canvas and blitted before draw().
     A ball with b.h > 0 is up on a ramp wire: draw it (and its wire) above everything else.

   Page elements the shell expects (same ids as index.html):
     #score #ball #mult #best #meta (span the shell fills from TABLE.meta) #snd #rld #hud #stage #back #disp #c #pad
     #card #cardTitle #splash #tag #final #match #mScore #mSpin #mWin #cardText #homeBest #cardMore #sum #recs #go
     #links #howBtn #recBtn #hint #pick (the table picker: <a> links, the current table has aria-current="true")
   --------------------------------------------------------------------------------------------------------------- */
var PinShell = (function () {
  'use strict';
  function start(sim, table) {
    var W = sim.W,
      H = sim.H;
    var el = function (id) {
      return document.getElementById(id);
    };
    var cv = el('c'),
      ctx = cv.getContext('2d'),
      stage = el('stage'),
      pad = el('pad'),
      backEl = el('back'),
      dsp = el('disp'),
      dg = dsp.getContext('2d'),
      hud = el('hud'),
      hc = hud.getContext('2d'),
      card = el('card');
    var css = getComputedStyle(document.documentElement);
    var C = {
      coral: css.getPropertyValue('--coral').trim() || '#d9482b',
      yel: css.getPropertyValue('--yel').trim() || '#ffcf3a',
      mint: css.getPropertyValue('--mint').trim() || '#3aa7a0'
    };
    var FD = '"Bungee","Arial Black",sans-serif';
    var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    /* ---------- layout constants (same as Comet Alley) ---------- */
    var TILT = 20,
      PK = 1.7,
      QS = 1.02,
      TP = 28 - sim.top,
      SA = Math.sin((TILT * Math.PI) / 180),
      CA = Math.cos((TILT * Math.PI) / 180);
    var DOV = 26,
      DMIN = 50,
      DMAX = 190;
    var sx = 1,
      sy = 1,
      dpr = 1,
      cwp = 1,
      chp = 1,
      dW = 360,
      dH = 100,
      hudW = 358,
      baseTf = '';
    var statCv = document.createElement('canvas');

    /* ---------- state ---------- */
    var shk = { t: 0, a: 0 },
      pops = [],
      bq = [],
      bcur = null,
      charge = null,
      keysCharge = null,
      ptrs = {},
      keys = { l: false, r: false },
      matchAnim = null,
      overTimer = 0,
      nw = {},
      ac = null,
      soundOn = true;

    /* ---------- sound ---------- */
    function initAudio() {
      if (ac) return;
      try {
        var A = window.AudioContext || window.webkitAudioContext;
        if (A) ac = new A();
      } catch (e) {
        ac = null;
      }
    }
    function wake() {
      if (ac && ac.state !== 'running') {
        try {
          ac.resume().catch(function () {});
        } catch (e) {}
      }
    }
    function beep(freq, dur, type, vol, slide) {
      if (!ac || !soundOn || ac.state !== 'running') return;
      try {
        var o = ac.createOscillator(),
          g = ac.createGain(),
          t = ac.currentTime;
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, t);
        if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
        g.gain.setValueAtTime(vol || 0.08, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t);
        o.stop(t + dur + 0.02);
      } catch (e) {}
    }
    function tune(a) {
      a.forEach(function (n, i) {
        setTimeout(function () {
          beep(n[0], n[1], 'square', 0.09, n[2]);
        }, i * 110);
      });
    }
    el('snd').addEventListener('click', function () {
      soundOn = !soundOn;
      this.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      this.textContent = soundOn ? 'Sound on' : 'Sound off';
      if (soundOn) {
        initAudio();
        wake();
        beep(660, 0.08, 'square', 0.07);
      }
    });
    el('rld').addEventListener('click', function () {
      if (!sim.st.over && !confirm('Reload the game? The current game will end. Your records are kept.')) return;
      location.replace(location.pathname + '?v=' + Date.now());
    });

    /* ---------- banners, pops, shake ---------- */
    function say(title, sub, col) {
      if (bq.length >= 3) bq.shift();
      bq.push({ title: title, sub: sub || '', col: col || C.yel, age: 0, dur: 1.6 });
    }
    function banner() {
      if (!bcur) return null;
      return { title: bcur.title, sub: bcur.sub, col: bcur.col, k: Math.max(0, Math.min(1, bcur.age / bcur.dur)) };
    }
    function bannerTick(dt) {
      if (bcur) {
        bcur.age += dt;
        if (bcur.age >= bcur.dur) bcur = null;
      }
      if (!bcur && bq.length) bcur = bq.shift();
    }
    function pop(text, x, y, col) {
      if (pops.length > 7) pops.shift();
      pops.push({ text: String(text), x: x, y: y, col: col || C.coral, t: 0.9, life: 0.9 });
    }
    function shake(a) {
      if (calm) return;
      shk.t = 0.32;
      shk.a = a;
    }
    function chargeNow() {
      var t0 = charge !== null ? charge : keysCharge;
      if (t0 === null) return 0;
      return Math.max(0, Math.min(1, (performance.now() - t0) / 900));
    }

    /* ---------- records ---------- */
    function blankRec() {
      return { top: [], games: 0, stats: {} };
    }
    // keep only what the game itself could have saved; anything else falls back to the default
    function cleanRec(raw) {
      var out = blankRec(),
        i,
        t,
        s,
        g = Number(raw.games);
      for (i = 0; Array.isArray(raw.top) && i < raw.top.length; i++) {
        t = raw.top[i];
        s = t && typeof t === 'object' ? Number(t.s) : 0;
        if (isFinite(s) && s > 0) out.top.push({ s: s, d: String(t.d === undefined || t.d === null ? '' : t.d).slice(0, 12) });
      }
      out.top.sort(function (a, b) {
        return b.s - a.s;
      });
      out.top = out.top.slice(0, 5);
      if (isFinite(g) && g >= 0) out.games = g;
      if (raw.stats && typeof raw.stats === 'object' && !Array.isArray(raw.stats)) out.stats = raw.stats;
      return out;
    }
    var rec = blankRec();
    try {
      var raw = JSON.parse(localStorage.getItem(table.recKey) || 'null');
      if (raw && typeof raw === 'object') rec = cleanRec(raw);
    } catch (e) {}
    function saveRec() {
      try {
        localStorage.setItem(table.recKey, JSON.stringify(rec));
      } catch (e) {}
    }
    function bestScore() {
      return rec.top.length ? Number(rec.top[0].s) || 0 : 0;
    }
    function renderRecs() {
      function row(label, val, isNew) {
        return '<div><dt>' + label + '</dt><dd>' + val + (isNew ? '<span class="new">NEW</span>' : '') + '</dd></div>';
      }
      var h = '<div class="rh">Your top scores</div><ol class="top">';
      rec.top.forEach(function (t, i) {
        h +=
          '<li><b>' +
          Number(t.s).toLocaleString() +
          (nw.rank === i ? '<span class="new">NEW</span>' : '') +
          '</b><span>' +
          String(t.d).replace(/[^0-9a-z\/]/gi, '') +
          '</span></li>';
      });
      h += '</ol><dl class="st">';
      (table.stats || []).forEach(function (s) {
        h += row(s.label, (Number(rec.stats[s.key]) || 0).toLocaleString(), nw[s.key]);
      });
      h += row('Games played', Number(rec.games) || 0, false);
      el('recs').innerHTML = h + '</dl>';
      el('recs').hidden = false;
    }

    /* ---------- the card ---------- */
    function drawSplash() {
      var c2 = el('splash'),
        r,
        w,
        h,
        g;
      if (!c2 || card.hidden || !card.classList.contains('cv') || !table.drawSplash) return;
      r = c2.getBoundingClientRect();
      w = Math.round(c2.clientWidth || r.width);
      h = Math.round(c2.clientHeight || r.height);
      if (w < 20 || h < 20) return;
      if (c2.width !== Math.round(w * dpr) || c2.height !== Math.round(h * dpr)) {
        c2.width = Math.round(w * dpr);
        c2.height = Math.round(h * dpr);
      }
      g = c2.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      table.drawSplash(g, w, h);
    }
    function closePanels() {
      card.classList.remove('pn');
      el('cardMore').hidden = true;
      el('recs').hidden = true;
      el('howBtn').textContent = 'How to play';
      el('howBtn').setAttribute('aria-expanded', 'false');
      el('recBtn').textContent = 'Records';
      el('recBtn').setAttribute('aria-expanded', 'false');
      drawSplash();
    }
    function togglePanel(btn, panel) {
      var open = btn.getAttribute('aria-expanded') === 'true';
      closePanels();
      if (open) return;
      card.classList.add('pn');
      el(panel).hidden = false;
      btn.textContent = 'Back';
      btn.setAttribute('aria-expanded', 'true');
    }
    el('howBtn').addEventListener('click', function () {
      togglePanel(el('howBtn'), 'cardMore');
    });
    el('recBtn').addEventListener('click', function () {
      togglePanel(el('recBtn'), 'recs');
    });
    var pick = el('pick');
    if (pick)
      pick.addEventListener('click', function (e) {
        var a = e.target;
        while (a && a !== pick && a.tagName !== 'A') a = a.parentNode;
        if (!a || a === pick || !a.dataset || !a.dataset.table) return;
        try {
          localStorage.setItem('pinballTable', a.dataset.table);
        } catch (x) {}
      });

    function startMatch(v) {
      matchAnim = { t: 0, v: v, done: false, win: sim.st.matchWin, n: 0 };
      if (calm) matchAnim.t = 1.4;
    }
    function tickMatch(dt) {
      var m = matchAnim,
        k,
        T;
      if (!m) return;
      m.t += dt;
      T = m.t;
      if (T < 1.6) {
        k = Math.floor(T * (T < 0.9 ? 18 : T < 1.3 ? 9 : 5));
        if (k !== m.n) {
          m.n = k;
          el('mSpin').textContent = ((Math.random() * 10) | 0) + '0';
          beep(700 + (k % 5) * 60, 0.02, 'square', 0.03);
        }
      } else if (!m.done) {
        m.done = true;
        el('mSpin').textContent = String(m.v).length < 2 ? '0' + m.v : String(m.v);
        if (m.win) {
          el('mSpin').className = 'reel win';
          el('mScore').className = 'reel win';
          el('mWin').hidden = false;
          say('MATCH!', 'THE TENS LINE UP', C.yel);
          tune([
            [523, 0.08],
            [659, 0.08],
            [784, 0.08],
            [1046, 0.08],
            [1318, 0.35, 1760]
          ]);
        } else beep(300, 0.15, 'triangle', 0.06, 200);
      }
    }

    function gameOver() {
      var g = sim.st,
        dd = new Date(),
        entry;
      nw = {};
      if (g.score > 0) {
        entry = {
          s: g.score,
          d: dd.getMonth() + 1 + '/' + dd.getDate() + '/' + String(dd.getFullYear()).slice(2)
        };
        rec.top.push(entry);
        rec.top.sort(function (a, b) {
          return b.s - a.s;
        });
        rec.top = rec.top.slice(0, 5);
        nw.rank = rec.top.indexOf(entry);
        if (nw.rank < 0) nw.rank = -1;
      }
      (table.stats || []).forEach(function (s) {
        var v = 0;
        try {
          v = Number(s.get(g)) || 0;
        } catch (e) {}
        if (v > (Number(rec.stats[s.key]) || 0)) {
          rec.stats[s.key] = v;
          nw[s.key] = 1;
        }
      });
      rec.games++;
      saveRec();
      el('best').textContent = bestScore().toLocaleString();
      ptrs = {};
      charge = null;
      keysCharge = null;
      refreshFlippers();
      clearTimeout(overTimer);
      overTimer = setTimeout(showOverCard, 1000);
    }
    function showOverCard() {
      var g = sim.st;
      overTimer = 0;
      el('cardTitle').textContent = 'Game over';
      card.classList.remove('cv', 'pn');
      el('homeBest').hidden = true;
      closePanels();
      el('final').hidden = false;
      el('final').textContent = g.score.toLocaleString() + ' points';
      el('mScore').textContent = (Math.floor(g.score / 10) % 10) + '0';
      el('mSpin').textContent = '--';
      el('mSpin').className = 'reel';
      el('mScore').className = 'reel';
      el('mWin').hidden = true;
      el('match').hidden = false;
      el('cardText').hidden = true;
      try {
        el('sum').textContent = table.summary(g);
      } catch (e) {
        el('sum').textContent = '';
      }
      el('sum').hidden = false;
      renderRecs();
      el('go').textContent = 'Play again';
      card.hidden = false;
      card.scrollTop = 0;
      if (g.match >= 0) startMatch(g.match * 10);
    }

    el('go').addEventListener('click', function () {
      document.body.classList.remove('home');
      initAudio();
      wake();
      clearTimeout(overTimer);
      overTimer = 0;
      sim.newGame();
      pops.length = 0;
      bq.length = 0;
      bcur = null;
      matchAnim = null;
      shk.t = 0;
      cv.style.transform = baseTf;
      el('match').hidden = true;
      el('mWin').hidden = true;
      card.hidden = true;
      el('sum').hidden = true;
      beep(520, 0.12, 'triangle', 0.09, 880);
    });

    /* ---------- events ---------- */
    var GENERIC = {
      launch: function (e) {
        beep(160, 0.25, 'sawtooth', 0.07, 700);
      },
      flip: function (e) {
        beep(130, 0.04, 'square', 0.05, 90);
      },
      sling: function (e) {
        beep(190, 0.07, 'sawtooth', 0.07, 120);
      },
      wall: function (e) {
        beep(110, 0.03, 'sine', Math.min(0.06, (e.v || 0) / 12000));
      },
      save: function (e) {
        say('BALL SAVED', '', C.mint);
        beep(500, 0.2, 'triangle', 0.09, 750);
      },
      drain: function (e) {
        beep(330, 0.4, 'sawtooth', 0.08, 70);
      },
      shootAgain: function (e) {
        say('SHOOT AGAIN', 'SAME BALL, NEW LAUNCH', C.coral);
        tune([
          [392, 0.1],
          [523, 0.1],
          [784, 0.25, 1046]
        ]);
      },
      over: function (e) {
        beep(260, 0.7, 'sawtooth', 0.09, 50);
        bq.length = 0;
        gameOver();
      },
      match: function (e) {
        // the animation starts when the card shows (see showOverCard)
      }
    };
    var hop = Object.prototype.hasOwnProperty;
    function handleEvents() {
      var ev = sim.events,
        i,
        e,
        oe = table.onEvent || {};
      for (i = 0; i < ev.length; i++) {
        e = ev[i];
        if (hop.call(GENERIC, e.t)) GENERIC[e.t](e);
        if (hop.call(oe, e.t)) oe[e.t](e);
      }
      ev.length = 0;
    }

    /* ---------- layout ---------- */
    function T(g) {
      g.setTransform(dpr * sx, 0, 0, dpr * sy, 0, dpr * TP * sy);
    }
    function buildStatic() {
      var sg = statCv.getContext('2d');
      sg.setTransform(1, 0, 0, 1, 0, 0);
      sg.clearRect(0, 0, statCv.width, statCv.height);
      T(sg);
      sg.save();
      table.buildStatic(sg);
      sg.restore();
    }
    function resize() {
      var r = stage.getBoundingClientRect(),
        w = r.width,
        h = r.height,
        hp,
        k,
        room,
        ch;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      sx = (w - 4) / W;
      sy = sx * QS;
      chp = (H + TP) * sy;
      hp = (chp * CA) / (1 + SA / PK);
      DMIN = Math.round(Math.max(50, Math.min(66, h * 0.085)));
      if (hp > h - DMIN) {
        k = (h - DMIN) / hp;
        sx *= k;
        sy *= k;
        chp *= k;
        hp = h - DMIN;
      }
      cwp = W * sx;
      cv.style.width = cwp + 'px';
      cv.style.height = chp + 'px';
      cv.style.left = (w - cwp) / 2 + 'px';
      cv.style.top = h - chp + 'px';
      baseTf = 'perspective(' + (chp * PK).toFixed(1) + 'px) rotateX(' + TILT + 'deg)';
      cv.style.transform = baseTf;
      cv.width = Math.max(1, Math.round(cwp * dpr));
      cv.height = Math.max(1, Math.round(chp * dpr));
      statCv.width = cv.width;
      statCv.height = cv.height;
      room = h - hp;
      ch = Math.max(DMIN - 3, Math.min(DMAX, room - 3));
      backEl.style.top = room - ch - 3 + 'px';
      backEl.style.height = ch + DOV + 'px';
      stage.style.setProperty('--dh', room + 'px');
      dW = w;
      dH = ch;
      dsp.width = Math.max(1, Math.round(dW * dpr));
      dsp.height = Math.max(1, Math.round((dH + DOV) * dpr));
      hudW = hud.clientWidth || 358;
      hud.width = Math.round(hudW * dpr);
      hud.height = Math.round(30 * dpr);
      buildStatic();
      drawSplash();
    }
    var rq = 0;
    function askResize() {
      if (rq) return;
      rq = requestAnimationFrame(function () {
        rq = 0;
        resize();
      });
    }
    window.addEventListener('resize', askResize);
    if (window.ResizeObserver) new ResizeObserver(askResize).observe(stage);

    /* ---------- input ---------- */
    function sideOf(e) {
      var r = stage.getBoundingClientRect();
      return e.clientX - r.left < r.width / 2 ? 0 : 1;
    }
    function refreshFlippers() {
      var on = [false, false];
      for (var id in ptrs) on[ptrs[id]] = true;
      sim.setFlipper(0, on[0] || keys.l);
      sim.setFlipper(1, on[1] || keys.r);
    }
    pad.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      wake();
      if (sim.st.over) return;
      ptrs[e.pointerId] = sideOf(e);
      try {
        pad.setPointerCapture(e.pointerId);
      } catch (x) {}
      if (sim.inLane() && charge === null) charge = performance.now();
      refreshFlippers();
    });
    function up(e) {
      if (!(e.pointerId in ptrs)) return;
      delete ptrs[e.pointerId];
      var any = false;
      for (var id in ptrs) any = true;
      if (charge !== null && !any) {
        sim.launch((performance.now() - charge) / 900);
        charge = null;
      }
      refreshFlippers();
    }
    pad.addEventListener('pointerup', up);
    pad.addEventListener('pointercancel', up);
    pad.addEventListener('lostpointercapture', up);
    // A phone can swallow a finger lift (a system gesture, a notification, a third finger), which would leave
    // a flipper held up for good. The touch list is the truth: once no finger is down, every flipper is let go.
    function allUp(fire) {
      var any = false;
      for (var id in ptrs) any = true;
      if (!any && charge === null) return;
      ptrs = {};
      if (charge !== null) {
        if (fire) sim.launch((performance.now() - charge) / 900);
        charge = null;
      }
      refreshFlippers();
    }
    function touchSync(e) {
      if (e.touches && e.touches.length === 0) allUp(true);
    }
    // The page must never slide under a finger. CSS already says so; this is the backstop for iOS, which
    // can still drag or bounce a home-screen app. Only the two lists on the card may scroll.
    document.addEventListener(
      'touchmove',
      function (e) {
        var t = e.target;
        if (t && t.closest && t.closest('.recs,.how')) return;
        if (e.cancelable) e.preventDefault();
      },
      { passive: false }
    );
    window.addEventListener('scroll', function () {
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    });
    document.addEventListener('touchend', touchSync, true);
    document.addEventListener('touchcancel', touchSync, true);
    window.addEventListener('blur', function () {
      allUp(false);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) allUp(false);
    });
    pad.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
    document.addEventListener('gesturestart', function (e) {
      e.preventDefault();
    });
    document.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft' || e.key === 'z' || e.key === 'Z') {
        keys.l = true;
        refreshFlippers();
      } else if (e.key === 'ArrowRight' || e.key === 'm' || e.key === 'M' || e.key === '/') {
        keys.r = true;
        refreshFlippers();
      } else if (e.key === ' ' && !sim.st.over && document.activeElement.tagName !== 'BUTTON') {
        e.preventDefault();
        if (sim.inLane() && keysCharge === null) keysCharge = performance.now();
      }
    });
    document.addEventListener('keyup', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'z' || e.key === 'Z') {
        keys.l = false;
        refreshFlippers();
      } else if (e.key === 'ArrowRight' || e.key === 'm' || e.key === 'M' || e.key === '/') {
        keys.r = false;
        refreshFlippers();
      } else if (e.key === ' ' && keysCharge !== null) {
        sim.launch((performance.now() - keysCharge) / 900);
        keysCharge = null;
      }
    });

    /* ---------- drawing ---------- */
    function drawPops(g) {
      var k, pp, age;
      g.save();
      g.font = '13px ' + FD;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.strokeStyle = table.ink || '#2a1a12';
      for (k = 0; k < pops.length; k++) {
        pp = pops[k];
        age = 1 - pp.t / pp.life;
        g.globalAlpha = Math.max(0, Math.min(1, pp.t / (pp.life * 0.4)));
        g.fillStyle = pp.col;
        g.strokeText(pp.text, pp.x, pp.y - 26 * age);
        g.fillText(pp.text, pp.x, pp.y - 26 * age);
      }
      g.restore();
    }
    function draw(now, dt) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(statCv, 0, 0);
      T(ctx);
      ctx.save();
      table.draw(ctx, now, dt);
      ctx.restore();
      drawPops(ctx);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    function drawDisp(now, dt) {
      dg.setTransform(dpr, 0, 0, dpr, 0, 0);
      dg.clearRect(0, 0, dW, dH + DOV);
      dg.save();
      table.drawDisplay(dg, dW, dH, now, dt);
      dg.restore();
    }
    function drawHud(now) {
      hc.setTransform(dpr, 0, 0, dpr, 0, 0);
      hc.clearRect(0, 0, hudW, 30);
      hc.save();
      table.drawHud(hc, hudW, 30, now);
      hc.restore();
    }

    /* ---------- init ---------- */
    table.init({
      sim: sim,
      calm: calm,
      say: say,
      banner: banner,
      pop: pop,
      beep: beep,
      tune: tune,
      shake: shake,
      charge: chargeNow
    });
    // a display problem with the saved records must never stop the game starting; the saved data is left alone
    try {
      if (rec.games > 0 || rec.top.length) {
        renderRecs();
        el('recs').hidden = true;
        el('recBtn').hidden = false;
        if (bestScore() > 0) {
          el('cardText').hidden = true;
          el('homeBest').hidden = false;
          el('homeBest').innerHTML = 'Your best: <b>' + bestScore().toLocaleString() + '</b>';
        }
      }
    } catch (e) {
      rec = blankRec();
      el('recs').hidden = true;
      el('recBtn').hidden = true;
      el('cardText').hidden = false;
      el('homeBest').hidden = true;
    }
    el('best').textContent = bestScore().toLocaleString();
    resize();
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(function () {
        resize();
      });

    /* ---------- loop ---------- */
    var last = performance.now(),
      shown = { score: -1, ball: -1, mult: -1, meta: null };
    function metaHtml() {
      var m = table.meta(sim.st) || [],
        h = '',
        i;
      for (i = 0; i < m.length && i < 2; i++)
        h += '<span' + (m[i].lit ? ' class="litlock"' : '') + '>' + m[i].label + ' <b>' + m[i].value + '</b></span>';
      return h;
    }
    function frame(now) {
      var dt = (now - last) / 1000,
        s = sim.st,
        k,
        mh;
      last = now;
      if (dt > 0.1) dt = 0.016;
      sim.step(dt);
      handleEvents();
      if (charge !== null && !sim.inLane()) charge = null;
      for (k = pops.length - 1; k >= 0; k--) {
        pops[k].t -= dt;
        if (pops[k].t <= 0) pops.splice(k, 1);
      }
      bannerTick(dt);
      if (s.score !== shown.score) {
        shown.score = s.score;
        el('score').textContent = s.score.toLocaleString();
      }
      if (s.ball !== shown.ball) {
        shown.ball = s.ball;
        el('ball').textContent = s.ball;
      }
      if (s.mult !== shown.mult) {
        shown.mult = s.mult;
        el('mult').textContent = s.mult;
      }
      mh = metaHtml();
      if (mh !== shown.meta) {
        shown.meta = mh;
        el('meta').innerHTML = mh;
      }
      el('hint').hidden = !(!s.over && sim.inLane() && charge === null && keysCharge === null);
      if (shk.t > 0) {
        shk.t -= dt;
        if (shk.t > 0) {
          k = (shk.t / 0.32) * shk.a;
          cv.style.transform =
            'translate(' +
            ((Math.random() - 0.5) * 2 * k).toFixed(1) +
            'px,' +
            ((Math.random() - 0.5) * 2 * k).toFixed(1) +
            'px) ' +
            baseTf;
        } else cv.style.transform = baseTf;
      }
      tickMatch(dt);
      draw(now, dt);
      drawDisp(now, dt);
      drawHud(now);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  return { start: start };
})();
