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
    // built by the shell worker
  }
  return { start: start };
})();
