// Records a real playthrough of OFF-ANGLE frame by frame for the demo video.
// The page runs on a virtual clock (performance.now + requestAnimationFrame are replaced), so every
// frame is captured losslessly from the canvas at exactly 30 fps. Input is real pointer/keyboard events.
// Placements are planned with the game's own simulation (src/sim.js), so the shown results are genuine.
import { chromium } from 'playwright';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { buildRound, simulate, isValidSpot, ROUNDS_PER_GAME } from '../src/sim.js';

const URL = process.env.GAME_URL || 'https://rimurut12x-droid.github.io/offangle/';
const SEED = 'booth-demo';
const FPS = 30;
const OUT = 'public/frames';

// ---- plan each round with the real simulation ----
function plan(roundIndex, mode) {
  const round = buildRound(SEED, roundIndex);
  const z = round.map.zone;
  let best = null;
  for (let x = z.x + 0.25; x <= z.x + z.w; x += 0.5) {
    for (let y = z.y + 0.25; y <= z.y + z.h; y += 0.5) {
      const pos = { x, y };
      if (!isValidSpot(round.map, pos)) continue;
      for (let deg = -180; deg < 180; deg += 3) {
        const heading = (deg * Math.PI) / 180;
        const res = simulate(round, { pos, heading });
        const score = mode === 'miss' ? -res.total + (res.kills === 0 ? 0 : -500) : res.total + res.preAimKills * 5;
        if (!best || score > best.score) best = { pos, heading, score, res };
      }
    }
  }
  return best;
}
const MODES = ['best', 'miss', 'best', 'best', 'best'];
const plans = MODES.map((m, i) => plan(i, m));
plans.forEach((p, i) => console.log(`round ${i + 1}: ${MODES[i]} total=${p.res.total} kills=${p.res.kills} pre=${p.res.preAimKills} survived=${p.res.survived}`));

// ---- record ----
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await page.addInitScript(() => {
  let now = 0;
  let queue = [];
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
  window.__step = (ms) => {
    now += ms;
    const cbs = queue;
    queue = [];
    cbs.forEach((cb) => cb(now));
  };
  try { localStorage.clear(); } catch { /* ignore */ }
});
await page.goto(`${URL}?seed=${SEED}`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(800);
const rect = await page.evaluate(() => {
  const r = document.getElementById('game').getBoundingClientRect();
  return { x: r.left, y: r.top, s: r.width / 1280 };
});
const px = (tile) => ({ x: rect.x + tile.x * 40 * rect.s, y: rect.y + (80 + tile.y * 40) * rect.s });

let frame = 0;
const events = {};
const mark = (name) => { events[name] = frame; console.log(name, frame); };
async function tick() {
  const data = await page.evaluate(() => {
    window.__step(1000 / 30);
    return document.getElementById('game').toDataURL('image/png');
  });
  writeFileSync(`${OUT}/f${String(frame).padStart(5, '0')}.png`, Buffer.from(data.split(',')[1], 'base64'));
  frame++;
}
const run = async (sec) => { for (let i = 0; i < Math.round(sec * FPS); i++) await tick(); };
const screen = () => page.evaluate(() => window.__offangle.game.screen);
async function runUntil(pred, maxSec = 12) {
  for (let i = 0; i < maxSec * FPS; i++) {
    if (await pred(await screen())) return;
    await tick();
  }
}

mark('attract');
await run(4);
await page.mouse.click(rect.x + 640 * rect.s, rect.y + 500 * rect.s);
mark('start');

for (let r = 0; r < ROUNDS_PER_GAME; r++) {
  const p = plans[r];
  mark(`setup${r}`);
  await run(r === 0 ? 1.6 : 0.7);
  const a = px(p.pos);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  mark(`place${r}`);
  await run(r === 0 ? 0.6 : 0.25);
  const reach = 3.2;
  const end = px({ x: p.pos.x + Math.cos(p.heading) * reach, y: p.pos.y + Math.sin(p.heading) * reach });
  // Sweep in from a wrong angle on the first round so the cone visibly moves.
  const steps = r === 0 ? 30 : 10;
  const startAng = r === 0 ? p.heading + 1.2 : p.heading;
  for (let k = 1; k <= steps; k++) {
    const f = k / steps;
    const ang = startAng + (p.heading - startAng) * f;
    const len = 0.6 + (reach - 0.6) * f;
    const q = px({ x: p.pos.x + Math.cos(ang) * len, y: p.pos.y + Math.sin(ang) * len });
    await page.mouse.move(q.x, q.y);
    await tick();
  }
  await page.mouse.move(end.x, end.y);
  await run(r === 0 ? 0.8 : 0.3);
  await page.mouse.up();
  mark(`lock${r}`);
  await runUntil((s) => s === 'reveal');
  mark(`reveal${r}`);
  await runUntil((s) => s !== 'reveal');
}

mark('initials');
await run(0.8);
for (const ch of ['A', 'C', 'E']) {
  await page.keyboard.press(ch);
  await run(0.35);
}
await run(0.4);
await page.keyboard.press('Enter');
mark('board');
await run(4);
await page.keyboard.press('Enter');
await run(0.2);
mark('attract2');
await run(1.2);
await page.keyboard.press('s');
mark('staff');
await run(4);
mark('end');

const total = await page.evaluate(() => window.__offangle.game.score);
console.log('frames', frame, 'score', total);
writeFileSync('src/events.ts', `// Frame markers from record.mjs (30 fps). Seed "${SEED}".\nexport const EVENTS: Record<string, number> = ${JSON.stringify(events)};\nexport const FRAMES = ${frame};\nexport const ROUND_TOTALS = ${JSON.stringify(plans.map((p) => p.res.total))};\n`);
await browser.close();
