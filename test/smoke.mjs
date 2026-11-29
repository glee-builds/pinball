// Smoke test: play the game in headless Chromium and fail on any page error.
// Not named *.test.js on purpose, so `node --test "test/*.test.js"` skips it.
// Run: node test/smoke.mjs   (needs Playwright; CI installs it with --no-save)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  try { return require('playwright'); } catch {}
  const root = execSync('npm root -g', { encoding: 'utf8' }).trim();
  return require(path.join(root, 'playwright'));
}
const { chromium } = loadPlaywright();

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const RUN_MS = 20000;
const errors = [];

function rng(seed) { // mulberry32
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(12345);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));


async function run(file, opts) {
  const url = pathToFileURL(path.join(root, file)).href;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 760 },
      hasTouch: true, isMobile: true, deviceScaleFactor: 2,
    });
    // Fonts are external; abort them up front so a blocked network adds no noise.
    await context.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (r) => r.abort());
    const page = await context.newPage();
    await page.addInitScript(() => { window.__before = new Set(Object.getOwnPropertyNames(window)); });
    page.on('pageerror', (e) => errors.push(file + ' pageerror: ' + (e.stack || e.message || e)));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const loc = m.location().url || '';
      if (/fonts\.(googleapis|gstatic)\.com/.test(loc)) return;
      errors.push(file + ' console.error: ' + m.text() + (loc ? ' (' + loc + ')' : ''));
    });

    await page.goto(url);
    await sleep(500);
    await page.click('#go');

    const box = await page.locator('#pad').boundingBox();
    const scores = new Set();
    const end = Date.now() + RUN_MS;
    while (Date.now() < end) {
      if (await page.locator('#card').isVisible()) {
        await page.click('#go');
        await sleep(100);
        continue;
      }
      const left = rand() < 0.5;
      const x = box.x + box.width * (left ? 0.25 : 0.75);
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      if (await page.locator('#hint').isVisible()) await sleep(600);
      else await sleep(40 + rand() * 120);
      await page.mouse.up();
      scores.add(await page.locator('#score').innerText());
      await sleep(30 + rand() * 120);
    }

    if (!(scores.size > 1 || (scores.size === 1 && !scores.has('0')))) {
      errors.push(`assertion (${file}): #score never changed from "0"`);
    }

    const colors = await page.evaluate(() => {
      const c = document.getElementById('c');
      const ctx = c.getContext('2d');
      const seen = new Set();
      for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
        const d = ctx.getImageData(Math.floor((i + 0.5) * c.width / 40), Math.floor((j + 0.5) * c.height / 40), 1, 1).data;
        seen.add(d.join(','));
      }
      return seen.size;
    });
    if (colors <= 10) errors.push(`assertion (${file}): canvas looks blank (${colors} distinct colors, need > 10)`);

    const extra = await page.evaluate(() =>
      Object.getOwnPropertyNames(window).filter((k) => k !== '__before' && !window.__before.has(k)));
    if (extra.slice().sort().join(',') !== opts.globals.slice().sort().join(',')) {
      errors.push(`assertion (${file}): new globals should be exactly [${opts.globals.join(', ')}], got [${extra.join(', ')}]`);
    }
    console.log(`${file}: scores seen: ${[...scores].join(',')}; distinct colors: ${colors}; new globals: ${extra.join(',')}`);
  } finally {
    await browser.close();
  }
}

// A finger lift the phone never delivers must not leave a flipper held up: the next touch that ends with
// no finger down lets every flipper go. The page is served with one edit that exposes its sim to the test.
async function lostLift(file) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 760 },
      hasTouch: true, isMobile: true, deviceScaleFactor: 1,
    });
    await context.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (r) => r.abort());
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(file + ' pageerror: ' + (e.stack || e.message || e)));
    await page.route('**/' + file + '*', async (r) => {
      const html = fs.readFileSync(path.join(root, file), 'utf8')
        .replace('PinShell.start(makeSim(), CanyonArt)', 'PinShell.start((window.__sim = makeSim()), CanyonArt)')
        .replace('var sim = makeSim(),', 'var sim = (window.__sim = makeSim()),');
      await r.fulfill({ body: html, contentType: 'text/html' });
    });
    await page.goto(pathToFileURL(path.join(root, file)).href + '?table=comet');
    await sleep(400);
    await page.click('#go');
    const box = await page.locator('#pad').boundingBox();
    const y = box.y + box.height * 0.8;
    await page.evaluate(([x, yy]) => {
      document.getElementById('pad').dispatchEvent(
        new PointerEvent('pointerdown', { pointerId: 77, clientX: x, clientY: yy, bubbles: true, cancelable: true }));
    }, [box.x + box.width * 0.75, y]);
    await sleep(100);
    const pressed = () => page.evaluate(() => window.__sim.flippers.map((f) => f.pressed));
    const held = await pressed();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width * 0.25, y, id: 1 }] });
    await sleep(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(100);
    const after = await pressed();
    if (!held.some(Boolean)) errors.push(`assertion (${file}): the right flipper should be up while its finger is down`);
    if (after.some(Boolean)) errors.push(`assertion (${file}): a flipper stayed up after a lost finger lift: [${after}]`);
    console.log(`${file}: lost finger lift: held [${held}], after the next tap [${after}]`);

    // A swipe anywhere on the game must not move the page: every touchmove is cancelled and nothing scrolls.
    await page.evaluate(() => {
      window.__moves = [];
      window.addEventListener('touchmove', (e) => window.__moves.push(e.defaultPrevented));
    });
    const rail = await page.locator('.rail').boundingBox();
    for (const [sx, sy] of [[box.x + box.width / 2, box.y + box.height * 0.7], [rail.x + rail.width / 2, rail.y + rail.height - 8]]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy, id: 2 }] });
      for (let k = 1; k <= 6; k++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx, y: sy - 30 * k, id: 2 }] });
        await sleep(16);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(60);
    }
    const lock = await page.evaluate(() => ({
      moves: window.__moves, y: window.scrollY, top: document.querySelector('.rail').getBoundingClientRect().top,
      body: getComputedStyle(document.body).position, over: getComputedStyle(document.documentElement).overscrollBehaviorY,
    }));
    if (!lock.moves.length || lock.moves.some((v) => !v)) errors.push(`assertion (${file}): a swipe was not cancelled: [${lock.moves}]`);
    if (lock.y !== 0 || lock.top !== 0) errors.push(`assertion (${file}): the page moved under a swipe (scrollY ${lock.y}, rail top ${lock.top})`);
    if (lock.body !== 'fixed' || lock.over !== 'none') errors.push(`assertion (${file}): the page is not locked (body ${lock.body}, overscroll ${lock.over})`);
    console.log(`${file}: swipes cancelled ${lock.moves.filter(Boolean).length}/${lock.moves.length}, scrollY ${lock.y}`);
  } finally {
    await browser.close();
  }
}

await run('index.html', { globals: ['makeSim'] });
await lostLift('index.html');
if (fs.existsSync(path.join(root, 'canyon.html'))) {
  await run('canyon.html', { globals: ['CanyonArt', 'PinShell', 'makeEngine', 'makeSim'] });
  await lostLift('canyon.html');
} else {
  console.log('canyon.html not found, skipping');
}

if (errors.length) {
  console.error('SMOKE TEST FAILED:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('smoke test passed');
