# Tiny Tables

A pinball collection for iPhone Safari: three tables, Comet Alley, Fossil Canyon and Big Top. Plain HTML and JavaScript, no build step, no accounts. One home-screen icon (`apple-touch-icon.png`) opens whichever table was played last.

Play: https://glee-builds.github.io/pinball/

## Tables

There are three tables:

- Comet Alley (`index.html`): the original, one self-contained file.
- Fossil Canyon (`canyon.html`): a second table that runs on `shared/engine.js`, `tables/canyon/sim.js`, `shared/shell.js`, `shared/artkit.js` and `tables/canyon/art.js`.
- Big Top (`bigtop.html`): a third table, a bright daytime circus, on the same shared engine and shell, with `tables/bigtop/sim.js` and `tables/bigtop/art.js`. Both art files draw with the helpers in `shared/artkit.js` (global `PinArt`).

The home card of each page has a table picker above the Play button. Tap a table's name to go to it. The game remembers your choice on the phone and reopens on that table next time (the home-screen icon always opens `index.html`, which forwards to the table you played last). The link back to Comet Alley is `index.html?table=comet`.

Shared files:

- `shared/tables.js` is the list of tables (`PIN_TABLES`) and builds the table picker on every home card (`renderPick`). Every page loads it first.
- `shared/shell.css` is the look of the shell pages. Each page sets its own colours in a short inline `:root` block and links this file.
- `shared/engine.js`, `shared/shell.js` and `shared/artkit.js` are the engine, the page code and the drawing helpers.

To add a table:

1. Write `tables/<id>/sim.js`. It builds the layout data and a rules object, and returns `makeEngine(def, rules)`. Start the layout with `var sb = makeEngine.segBuilder(), segs = sb.segs, add = sb.add, std = makeEngine.standardLower(add);`. That adds the walls, shooter lane, top arc, lane guides, slings and lane gate that every table shares, and `std.flippers` and `std.lanes` give the lower flippers and the four bottom lanes. Add the table's own segments after it. In the rules, `makeEngine.saver(st, t)` extends the ball saver.
2. Write `tables/<id>/art.js`. It defines a TABLE object that follows the contract in `shared/shell.js`. Bind the helpers you need from `PinArt` (`shared/artkit.js`) at the top of its closure.
3. Add one entry to `PIN_TABLES` in `shared/tables.js`: `id`, `title` and `href` (`<id>.html`). The picker on every page picks it up.
4. Copy `bigtop.html` to `<id>.html`. Change the title, the `:root` colours, the text on the home card, the script names and the art object in `PinShell.start`.
5. Run `node --test "test/*.test.js"` and `node test/smoke.mjs`. Add the new page to the lists at the end of `test/smoke.mjs`.

## Play

- Touch the left or right half of the table to flip.
- Hold anywhere, then let go, to launch. A longer hold is a harder launch.
- Tap **Play** first. Sound only begins after that tap.

What to aim for:

- Light all three top lamps to raise the multiplier (up to x5). Lighting them also recruits Tide. Each new flipper press moves the lit lamps one step that way (lane change), so you can steer the ball's next lamp.
- Shoot the two ramps. Shoot the Skyline Ramp on the left or the Rooftop Run on the right, hard enough to climb. Either ramp recruits Kite. A weak shot stalls and rolls back out until Kite is recruited. After that, Kite's Updraft carries a weak shot over the top. The entrance arrow pulses when that ramp is a shot worth taking.
- Make both ramps within six seconds for a Team Relay bonus.
- Drop the ball into the Hideout on the left to recruit Ember. It also gives a mystery prize about every 20 seconds of play, and the star on it shows when one is ready.
- Recruit all three heroes of The Alley Guard (Kite on either ramp, Ember in the Hideout, Tide with the top lamps) to start a showdown with Baron Gloom. Bumpers and drop targets hit for 1, side targets, the Hideout and the Skyline Ramp for 2, the Rooftop Run and a finished drop bank for 3. Beat him for 25,000 points. The heroes reset after the showdown.
- Each hero also brings a mission, ready once that hero is recruited. Drop a ball in the Hideout to start the next ready mission: Sky Patrol (ramp crests), Fire Drill (bumper hits) or Flood Gates (drop targets). Finish it before time runs out for 8,000 points. Only one mode runs at a time, and a mission that runs out becomes ready again.
- Finish all three missions, win one showdown and collect one vault jackpot in Gloom's Lair to light Last Stand. The next Hideout capture starts it: three balls, all scores tripled, and every ramp is a super jackpot. When it ends, the heroes and missions reset so you can earn it again.
- The display above the table shows what is going on: the mission tiles and the best next shot, mission progress, Baron Gloom's health, or the Last Stand clock. Big callouts play there too, so the table stays clear. The Hideout shows an emblem and a spinning ring when a capture would start a mission or Last Stand.
- Hit both side targets to light the lock. While it is lit, the Hideout and both ramps lock a ball. Lock two balls for Team-Up Multiball: three balls, and all scores double until one is left. The Rooftop Run is a jackpot shot during multiball. Locked balls show in the score rail.
- Knock down all three drop targets in the middle for a bank bonus. They stand back up a moment later.
- Captive ball: a steel ball sits in a cradle behind the drop targets. Shoot up through a dropped target to hit it for 250. Three hits light the lair and start the Vault Hurry-Up: a bonus that starts at 25,000 and falls to 5,000 over 30 seconds. Any vault capture upstairs collects what is left, on top of what the vault pays. The clock keeps running while the ball is upstairs.
- Roll through the inlanes for small points. The left outlane has a kickback: while its arrow is lit, a ball that rolls down that lane is kicked back up once. It re-arms with each new ball. Once it is spent, 16 half turns of the spinner relight it, and the arrow fills as you go. A ball lost down either outlane still scores 500.
- Any ball crossing the spinner at the Rooftop Run entrance spins it, and every half turn scores.
- Gloom's Lair, the upper table: while the lair is lit, a crest on either ramp carries the ball up a wire and the view pans up to a full table of its own, with its own two flippers. The main table waits: its clocks (missions, showdown, Last Stand, ball saver) stand still until the ball comes back down. The lair is lit at the start of every ball, and relit by a drop bank, the start of a showdown, three ramp crests, the Signal Beacon, or every second Top Loop. It only takes a ball when one ball is in play.
  - Hit the three Gloom's Guards to light the vault. The Throne Ramp on the lair's left side lights a guard too (7,500 x your lair level), and only the lair flippers can make it.
  - A lit vault only takes a ball shot by a lair flipper. A jackpot pays 30,000 at lair level 1, 50,000 at level 2 and 75,000 at level 3, and raises the level. An unlit vault takes any slow ball for 500.
  - Safe Passage: a vault jackpot sends the ball home protected. When it lands back on the main table the ball saver runs for 15 seconds and a spent kickback is lit again.
  - The Sentry: a red target sliding back and forth across the mouth of the Throne Ramp. Hit it for 500 and it doubles your next vault jackpot, then ducks for 5 seconds. The jackpot readout shows x2 until you collect it.
  - Lair Raid: every third trip up starts a raid. All three guards light, the vault stays lit, and for 20 seconds every lair shot pays an extra bonus that grows with each shot: 1,000, then 2,000, up to 8,000. It ends when the clock runs out or the ball leaves the lair.
  - Fall between the lair flippers and the ball rides the exit wire back down to the left lane. It never costs a ball. A drain in the first 4 seconds of a visit is kicked back up once.
- Signal Beacon: the yellow light sweeping back and forth under the top arc. Hit it for 2,000 and to light the lair. It rests 12 seconds after a hit.
- Top Loop: shoot up the far left side, around the top arc and down the Rooftop Run channel for 1,500. Every second loop lights the lair.
- The Gloom Shield: during a showdown an energy barrier blocks the Rooftop Run entrance. Hit it three times to smash it. Each hit also hurts Baron Gloom.
- Tide's Undertow: once Tide is recruited, the whirlpool between the flippers catches the next ball that drops through it once per ball, when only one ball is in play and the ball saver is off. It holds it a moment, then flings it back up the table.
- Fireball: once Ember is recruited, every ball the Hideout kicks out burns for 12 seconds. While it burns, one hit on a drop target knocks down the whole bank, and one hit on the Gloom Shield destroys it.
- Bubble: lighting all three top lamps wraps the ball in a Bubble. If the ball would roll down either outlane, the Bubble pops and bounces it back up the table. The lit kickback still goes first on the left. You keep the Bubble until it pops, even if you lose the ball. A drain down the middle is not saved.
- Chain hits quickly to build a combo. Chain major shots (ramps, Hideout, the lair) within 5 seconds for a COMBO counter. The same ramp twice within 6 seconds is an Encore, a ramp within 5 seconds of the Hideout kicking the ball out is a Hideout Hustle, and three ramps in 8 seconds is a Three-Ramp Rally.
- Spell COMET. Each major shot (a ramp crest, the Hideout, the lair) and each Top Loop or finished drop bank lights the next letter of COMET. Letters carry over between balls and nothing takes one away. Light all five for a 20 second Comet Shower, when bumpers, side targets and drop targets pay double.
- Extra ball: your 2nd drop bank and your first vault jackpot each light it once, then drop a ball in the Hideout to collect it. If you drain with one banked, SHOOT AGAIN lights by the plunger and you replay the same ball.
- Rooftop Chase: spin the spinner to light it (every 14 half turns), then drop a ball in the Hideout. The table freezes and a rooftop run takes over. Tap the left or right half of the screen to dodge falling hazards. Three hits or 12 seconds ends it. Every dodge scores 1,000, and getting through with no hits adds 5,000.
- Super skill shot: make a ramp crest within 4 seconds of a plunger launch, before the ball touches a bumper, for 5,000. It does not count in multiball.
- Tonight's Headline: the first launch of each ball number starts one random mood for 20 seconds: Bumper Frenzy, Fireball Night (the ball is a Fireball, no Ember needed) or Moon Gravity. A saved ball or an extra ball replaying the same ball number does not get a second one. Not in multiball or Last Stand.
- Double Score: all points are doubled for 15 seconds. Three ways to start it: a Team Relay, an Encore, or the skill shot. A new one while it runs resets the time to 15 seconds, never shorter. It survives a lost ball.
- Match: when the game ends, the two-digit match spins. If its tens digit equals the tens digit of your score, you win the match.
- Catch the mystery star when it appears. There are 16 surprises to find, including a secret run down the Rooftop Run lane the wrong way and the super skill shot.

Your top scores and records are saved in the browser on your phone. Clearing Safari data clears them.

## Fossil Canyon rules

- Dig: five bones (Tail, Legs, Ribs, Arms, Skull), found in that order, each a different way. The open dig is on the display. Tail: 2 Canyon Loops. Legs: 3 hits on Old Rex (they still count toward waking him). Ribs: one hit on the Ptero, or 12 Boulder hits. Arms: knock down all three Rock Layers (300 each), then drop the ball in the Dig Pit. Skull: the Rock Layers fall by themselves, just drop the ball in the Dig Pit. A bone pays 5,000 times its number. Five bones finish the skeleton for 20,000 and light Stampede. The third bone also lights an extra ball, once a game.
- Rock Layers: they always work. When they are not the open dig, knocking down all three and dropping the ball in the Dig Pit pays a 2,500 cache. They stand back up once the ball has left (not while the Skull dig or Stampede is waiting). An empty pit pays 500.
- Weather: the first launch of each ball starts Sandstorm, Flash Flood or Meteor Shower for 20 seconds (never the same one twice running). It ends with the ball. Sandstorm: Boulders and slings pay x5. Flash Flood: the Geyser lights and stays lit when it blows. Meteor Shower: one hit knocks down every Rock Layer still standing.
- Nest: every egg the Ptero drops also goes in the nest. The third egg hatches a hatchling: 7,500, a 15 second ball saver, and the Geyser and kickback relit. The nest is then empty again.
- Stampede: with it lit, the next Dig Pit capture starts it. It lasts 40 seconds with two more balls, a 20 second ball saver, and all scores tripled. Every hit on Old Rex is a super jackpot (10,000). Your bones go back to 0 when it starts.
- Old Rex: the big skull in the middle. Each hit scores 500 and counts 1 toward waking him. A Tail Whip, a hit within 3 seconds of the upper flipper, scores 2,500 and counts 2. At 3 hits Rex Rampage starts: a second ball and a 15 second ball saver. The ramp and the loop pay a jackpot (5,000) and Old Rex pays a super jackpot (10,000). The next Rampage needs one more hit, up to 5.
- Canyon Loop: the left lane with the Drill spinner (100 per spin). A ball that goes up it rides round the top and down the channel on the right, onto the upper flipper. Each loop scores 1,500. Every third loop starts Gold Rush: all scores doubled for 20 seconds.
- Rope Bridge: the ramp on the right scores 1,000. Every second ramp raises the bonus multiplier, up to x5. It goes back to x1 on a new ball.
- Expedition: make a ramp and a loop within 6 seconds of each other, in either order, for 3,000.
- Ptero: a round target gliding under the top arc. A hit scores 750 and hands out an egg, then it is gone for 6 seconds. An egg is one of: 5,000 points, a 12 second ball saver, Gold Rush, the next Rock Layer falls, the kickback relit, or an extra ball (once a game).
- DINO: the four lanes at the bottom (left outlane, left inlane, right inlane, right outlane) spell D, I, N, O. Each lane scores 250 and lights its letter. A new flipper press moves the lit letters one lane. Light all four for 2,000, a 10 second ball saver, a relit kickback, and the letters start over.
- Kickback: the left outlane kicks a ball back up once. It is armed at the start of each ball.
- Geyser: between the flippers. While it is lit (at the start of each ball) it blows one ball that falls down the middle back up into play, then goes out. It holds its fire while the ball saver is on. 14 spins of the Drill, or a DINO word, relight it.
- Extra ball: lit by the third bone or an egg. The next Dig Pit capture collects it.
- Skill shot: if the first thing a launched ball scores on, within 5 seconds, is a Boulder (pop bumper, 100) or the Ptero, you get 2,000.
- Bonus: at the end of each ball, (bones x 1,000 + this ball's loops and ramps x 250 + DINO words x 500 + hatchlings x 1,000) x the bonus multiplier.
- Multipliers: every score is multiplied by the bonus multiplier (x1 to x5), and again by x3 in Stampede, otherwise by x2 in a multiball or in Gold Rush. Those do not stack: the best one applies. Slings score 25 each.
- Match: when the game ends, the two-digit match spins, as on Comet Alley.

## Big Top rules

- CIRCUS: six acts, one letter each. Fire a ball through the flaming Hoop (C), light all of B, I and G (I), beat the Ringmaster (R), make a Catch on the Trapeze (C), pop the third Balloon (U), lock a ball at the Juggler (S). Each new letter pays 1,000 x the number of letters lit so far. Doing an act again before the word is finished scores but lights nothing new. The sixth letter pays 10,000 and lights the Grand Finale.
- Grand Finale: with it lit, the next Cannon capture starts it. It lasts 40 seconds with two more balls, a 20 second ball saver, and all scores tripled. Every Hoop is a super jackpot (7,500) and every Trapeze ride a jackpot (3,000). The letters go out when it starts.
- Cannon and Hoops: the scoop right of centre. A ball that drops in is loaded, and the barrel sweeps across the three Hoops. Tap either flipper side to fire it, or it fires by itself after 2.6 seconds. The ball flies through the Hoop it was aimed at and drops into the top lane under it. A Hoop scores 1,500. One Hoop is on fire: it pays 4,000 instead, lights the C act, and the fire moves to another Hoop.
- Hoop prizes: each Hoop that is not on fire shows a prize, all different, so aiming is a choice: SAVER (10 second ball saver), POP (pops the next Balloon), LOCK (a Juggler lock), SPOT (Spotlight) or NET (Safety Net relit). The prize shows on the Hoop and on the display while the Cannon is loaded. A ball through the Hoop collects it (a prize that cannot be used just now pays the Hoop's 1,500 again) and the Hoop gets a new prize. No prizes in the Grand Finale, and no lock prize in a multiball.
- Hat Trick: a ball through each of the three Hoops, in any order and over the whole game, pays 6,000 and spins the Prize Wheel. The three start over. Hoops already flown through wear a small mark, and the score rail counts them.
- Tonight's Act: the first launch of each ball starts one act for 20 seconds (never the same one twice running). It ends with the ball. Lion Tamer: the Balloons are swept away, the Ringmaster comes up, and his hits pay double. Drum Roll: the Drums and the Carousel pay x5. High Wire: every Trapeze ride is a Catch. Ring of Fire: every Hoop is the flaming Hoop. The display shows the act and the seconds left.
- Balloons: three round targets in the middle. Each pop scores 300 and the balloon stays gone. The third one lights the U act and brings out the Ringmaster.
- Ringmaster: while he is up, each hit scores 750. Three hits beat him: 5,000, the R act and a spin of the Prize Wheel. Then he goes down and the Balloons come back.
- Prize Wheel: spins when the Ringmaster is beaten. It gives one of: 5,000 points, a 12 second ball saver, Spotlight, a Juggler lock, the Safety Net relit, or an extra ball (once a game).
- Juggler: the lane on the far left, with the Turnstile spinner (100 per spin). Each capture locks a ball (the ball is kicked back out) for 1,500 x the locks so far and lights the S act. The third lock starts the Juggling Act: two more balls and a 15 second ball saver, and every Trapeze ride and Hoop pays a jackpot (3,000). The locks go back to 0.
- Trapeze: the ramp left of centre scores 1,000. A ride within 15 seconds of the one before is a Catch: 1,500 x the chain so far (1,500, then 3,000) and the C act. The third ride in a row (a Triple) starts Spotlight and ends the chain. The Trapeze comes down the left wall to the left inlane.
- Spotlight: all scores doubled for 20 seconds. It does not stack with a multiball.
- BIG lanes: the three lanes at the top. Each rolls for 250 and lights its letter, and a new flipper press moves the lit letters one lane. B, I and G all lit pays 2,500, lights the I act, raises the bonus multiplier by 1 (up to x5, back to x1 on a new ball) and relights the Safety Net. Every launched ball and every cannonball falls through these lanes.
- Midway: two pop bumpers, the Drums (100 each), and between them the Carousel, a spinning disc with no walls. A ball that rides it scores 250 (at most once a second). Slings score 25 each.
- Safety Net: it is lit at the start of each ball. It throws back one ball that goes down either outlane, then goes out. On the left it throws the ball up into the Juggler's mouth. The Prize Wheel or a BIG relights it.
- High Striker: the strength tester beside the shooter lane. The plunger is its hammer. Let go while the puck is in the bell band (55 to 85 percent of full power) for 3,000. Not in a multiball.
- Extra ball: lit by the third BIG of a game or by the Prize Wheel, once. The next Juggler capture collects it.
- Bonus: at the end of each ball, (CIRCUS letters lit x 500 + this ball's acts x 300 + BIGs x 500) x the bonus multiplier.
- Multipliers: every score is multiplied by the bonus multiplier (x1 to x5), and again by x3 in the Grand Finale, otherwise by x2 in a multiball or in Spotlight. These do not stack: the best one applies.
- Match: when the game ends, the two-digit match spins, as on Comet Alley.

## Put it on your iPhone home screen

1. Open the game URL in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Turn off **Open as Web App**, so the icon opens in regular Safari. Sound has been more reliable there.

## Run the test

```
node test/sim.test.js          # 40 seeded games
node test/sim.test.js 200      # 200 games
node test/sim.test.js 1 17     # replay only seed 17
node --test "test/*.test.js"   # every test, as CI runs them
```

By default it plays 40 seeded games with random flipper input and fails if a ball escapes the table, a value goes NaN, or a game never ends. Run it after any gameplay change.

## How changes reach the live site

- Every push and pull request runs the test on GitHub.
- When a change lands on `main` and the test passes, GitHub copies `main` to the `gh-pages` branch, and the site at https://glee-builds.github.io/pinball/ updates about a minute later.
- If the test fails, the site stays as it was.

## How the code is laid out

- `index.html` holds the game for Comet Alley. It also loads `shared/tables.js` for the table list and the picker.
- `<script id="sim">` is the physics and rules, with no page access, so the test can run it in Node.
- Award sizes live in one table, `sim.awards`. The display reads its text from it, and the numbers in this README must match it.
- The second script handles touch input, drawing, sound, records, and the start and game-over card. The table is a 2D canvas tilted with CSS, with raised parts faked by shifting them up the table over a soft shadow.

Rules for changes: keep Comet Alley in one file (plus `shared/tables.js`), keep the sim free of page access, and do not add a service worker or web app manifest.
