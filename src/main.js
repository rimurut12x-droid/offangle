// OFF-ANGLE: game loop and screens (attract -> setup -> play -> reveal -> ... -> initials -> board).

import {
  buildRound, simulate, isValidSpot, ROUNDS_PER_GAME, SETUP_SECONDS, SIM_DT,
} from './sim.js';
import { angleTo, dist } from './geom.js';
import { utcDay, rngFromString } from './rng.js';
import {
  W, H, MAP_Y, TILE, C, clear, drawMap, drawEntries, drawDefender, drawPlayback, drawReveal,
  text, panel, button, toTile,
} from './render.js';
import { addScore, topScores, rankFor, logPlay, boothStats, resetDay } from './storage.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const IDLE_RESET = 25; // seconds of no input on end screens before returning to attract
const REVEAL_SECONDS = 2.6;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const game = {
  screen: 'attract',
  seed: params.get('seed') || utcDay(),
  day: utcDay(),
  clock: 0,
  idle: 0,
  staff: params.has('staff'),
  // per game
  roundIndex: 0,
  round: null,
  pos: null,
  heading: null,
  dragging: false,
  setupLeft: SETUP_SECONDS,
  result: null,
  t: 0,
  played: new Set(),
  revealLeft: 0,
  score: 0,
  history: [],
  startedAt: 0,
  name: '',
  boardLeft: 0,
  lastRank: null,
  demo: null,
};

/* ---------- input ---------- */

function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

function hit(b, p) {
  return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  game.idle = 0;
  const p = toLogical(e);
  onPress(p);
});
canvas.addEventListener('pointermove', (e) => {
  if (!game.dragging) return;
  game.idle = 0;
  onDrag(toLogical(e));
});
canvas.addEventListener('pointerup', (e) => {
  game.idle = 0;
  onRelease(toLogical(e));
});
window.addEventListener('keydown', (e) => {
  game.idle = 0;
  onKey(e);
});

function onPress(p) {
  switch (game.screen) {
    case 'attract':
      if (game.staff && staffButtons().reset && hit(staffButtons().reset, p)) {
        if (confirm(`Clear today's (${game.day}) leaderboard and booth stats?`)) resetDay(game.day);
        return;
      }
      startGame();
      return;
    case 'setup': {
      if (p.y < MAP_Y) return;
      const tp = toTile(p.x, p.y);
      if (game.pos && dist(tp, game.pos) < 0.9) {
        game.dragging = true; // re-aim from the same spot
        return;
      }
      if (isValidSpot(game.round.map, tp)) {
        game.pos = tp;
        game.heading = null;
        game.dragging = true;
        sfx.place();
      }
      return;
    }
    case 'initials':
      pressInitials(p);
      return;
    case 'board':
      game.boardLeft = Math.min(game.boardLeft, 0.3);
      return;
    default:
  }
}

function onDrag(p) {
  if (game.screen !== 'setup' || !game.pos) return;
  const tp = toTile(p.x, p.y);
  if (dist(tp, game.pos) > 0.45) game.heading = angleTo(game.pos, tp);
}

function onRelease(p) {
  if (!game.dragging) return;
  game.dragging = false;
  if (game.screen !== 'setup') return;
  onDrag(p);
  if (game.pos && game.heading !== null) lockIn();
}

function onKey(e) {
  if (e.key === 'm' || e.key === 'M') { toggleMute(); return; }
  if (game.screen === 'attract') {
    if (e.key === 's' || e.key === 'S') { game.staff = !game.staff; return; }
    if (e.key === 'Enter' || e.key === ' ') startGame();
    return;
  }
  if (game.screen === 'setup') {
    const step = e.shiftKey ? 1 : 5;
    if (!game.pos) {
      const z = game.round.map.zone;
      game.pos = { x: z.x + z.w * 0.6, y: z.y + z.h / 2 };
      if (!isValidSpot(game.round.map, game.pos)) game.pos = findSpot(game.round.map);
    }
    if (game.heading === null) game.heading = 0;
    const move = (dx, dy) => {
      const np = { x: game.pos.x + dx, y: game.pos.y + dy };
      if (isValidSpot(game.round.map, np)) game.pos = np;
    };
    if (e.key === 'ArrowLeft') game.heading -= (step * Math.PI) / 180;
    else if (e.key === 'ArrowRight') game.heading += (step * Math.PI) / 180;
    else if (e.key === 'w' || e.key === 'W') move(0, -0.25);
    else if (e.key === 's' || e.key === 'S') move(0, 0.25);
    else if (e.key === 'a' || e.key === 'A') move(-0.25, 0);
    else if (e.key === 'd' || e.key === 'D') move(0.25, 0);
    else if (e.key === 'Enter' || e.key === ' ') lockIn();
    return;
  }
  if (game.screen === 'initials') {
    if (/^[a-zA-Z]$/.test(e.key) && game.name.length < 3) game.name += e.key.toUpperCase();
    else if (e.key === 'Backspace') game.name = game.name.slice(0, -1);
    else if (e.key === 'Enter' && game.name.length) submitName();
    return;
  }
  if (game.screen === 'board' && (e.key === 'Enter' || e.key === ' ')) game.boardLeft = 0;
}

function findSpot(map) {
  const z = map.zone;
  for (let k = 0; k < 400; k++) {
    const p = { x: z.x + ((k * 0.37) % 1) * z.w, y: z.y + ((k * 0.61) % 1) * z.h };
    if (isValidSpot(map, p)) return p;
  }
  return { x: z.x + z.w / 2, y: z.y + z.h / 2 };
}

/* ---------- flow ---------- */

function startGame() {
  sfx.start();
  game.day = utcDay();
  if (!params.get('seed')) game.seed = game.day;
  game.roundIndex = 0;
  game.score = 0;
  game.history = [];
  game.name = '';
  game.startedAt = performance.now();
  beginRound();
}

function beginRound() {
  game.round = buildRound(game.seed, game.roundIndex);
  game.pos = null;
  game.heading = null;
  game.dragging = false;
  game.setupLeft = SETUP_SECONDS;
  game.screen = 'setup';
}

function lockIn() {
  if (game.screen !== 'setup') return;
  if (!game.pos) game.pos = findSpot(game.round.map);
  if (game.heading === null) game.heading = 0;
  sfx.lock();
  game.result = simulate(game.round, { pos: game.pos, heading: game.heading });
  game.t = 0;
  game.played = new Set();
  game.screen = 'play';
}

function finishRound() {
  game.score += game.result.total;
  game.history.push(game.result);
  game.revealLeft = REVEAL_SECONDS;
  game.screen = 'reveal';
}

function nextAfterReveal() {
  game.roundIndex++;
  if (game.roundIndex < ROUNDS_PER_GAME) {
    beginRound();
    return;
  }
  const kills = game.history.reduce((s, r) => s + r.kills, 0);
  const preAim = game.history.reduce((s, r) => s + r.preAimKills, 0);
  logPlay({
    day: game.day,
    seconds: (performance.now() - game.startedAt) / 1000,
    score: game.score,
    kills,
    preAim,
    finished: true,
  });
  game.lastRank = rankFor(game.score, game.day);
  game.idle = 0;
  game.screen = 'initials';
}

function submitName() {
  addScore(game.name.padEnd(3, '-'), game.score, game.day);
  game.boardLeft = 8;
  game.screen = 'board';
}

/* ---------- initials keypad ---------- */

function keypad() {
  const cols = 9, size = 62, gap = 10;
  const totalW = cols * size + (cols - 1) * gap;
  const x0 = (W - totalW) / 2, y0 = 400;
  const keys = LETTERS.map((ch, i) => ({
    ch, x: x0 + (i % cols) * (size + gap), y: y0 + Math.floor(i / cols) * (size + gap), w: size, h: size,
  }));
  keys.push({ ch: 'DEL', x: x0 + 8 * (size + gap), y: y0 + 2 * (size + gap), w: size, h: size });
  const ok = { x: W / 2 - 150, y: y0 + 3 * (size + gap) + 14, w: 300, h: 64 };
  const skip = { x: W - 200, y: H - 70, w: 170, h: 46 };
  return { keys, ok, skip };
}

function pressInitials(p) {
  const { keys, ok, skip } = keypad();
  for (const k of keys) {
    if (!hit(k, p)) continue;
    if (k.ch === 'DEL') game.name = game.name.slice(0, -1);
    else if (game.name.length < 3) game.name += k.ch;
    sfx.tick();
    return;
  }
  if (hit(ok, p) && game.name.length) submitName();
  if (hit(skip, p)) { game.boardLeft = 6; game.screen = 'board'; }
}

/* ---------- attract demo ---------- */

function buildDemo() {
  const round = buildRound(game.seed, 0);
  const rng = rngFromString(`${game.seed}#demo`);
  let best = null;
  for (let k = 0; k < 160; k++) {
    const z = round.map.zone;
    const pos = { x: z.x + rng() * z.w, y: z.y + rng() * z.h };
    if (!isValidSpot(round.map, pos)) continue;
    const res = simulate(round, { pos, heading: (rng() - 0.5) * Math.PI * 1.4 });
    if (!best || res.total > best.total) best = res;
  }
  return { round, result: best, t: 0 };
}

function staffButtons() {
  return { reset: { x: W - 330, y: 600, w: 290, h: 50 } };
}

/* ---------- update ---------- */

function update(dt) {
  game.clock += dt;
  game.idle += dt;
  switch (game.screen) {
    case 'attract': {
      if (!game.demo || game.demo.round.seed !== game.seed) game.demo = buildDemo();
      game.demo.t += dt;
      if (game.demo.t > game.demo.result.endAt + 2.5) game.demo.t = 0;
      break;
    }
    case 'setup': {
      const before = Math.ceil(game.setupLeft);
      game.setupLeft -= dt;
      if (Math.ceil(game.setupLeft) !== before && game.setupLeft <= 3 && game.setupLeft > 0) sfx.tick();
      if (game.setupLeft <= 0) lockIn();
      break;
    }
    case 'play': {
      game.t += dt;
      const r = game.result;
      if (!r) return;
      r.duels.forEach((d, i) => {
        const key = `s${i}`;
        if (game.t >= d.seenAt && !game.played.has(key)) { game.played.add(key); sfx.spot(); }
        const kk = `k${i}`;
        if (d.won && d.shotAt < r.deathAt && game.t >= d.shotAt && !game.played.has(kk)) {
          game.played.add(kk);
          (d.preAimed ? sfx.preAim : sfx.hit)();
        }
      });
      if (!r.survived && game.t >= r.deathAt && !game.played.has('down')) { game.played.add('down'); sfx.down(); }
      if (game.t >= r.endAt) finishRound();
      break;
    }
    case 'reveal':
      game.revealLeft -= dt;
      if (game.revealLeft <= 0) nextAfterReveal();
      break;
    case 'initials':
      if (game.idle > IDLE_RESET) { game.screen = 'attract'; }
      break;
    case 'board':
      game.boardLeft -= dt;
      if (game.boardLeft <= 0) game.screen = 'attract';
      break;
    default:
  }
}

/* ---------- draw ---------- */

function hud(title) {
  text(ctx, 'OFF', 28, 52, { size: 34, weight: 800, color: C.me });
  text(ctx, '-ANGLE', 90, 52, { size: 34, weight: 800 });
  text(ctx, title, W / 2, 50, { size: 24, align: 'center', weight: 700 });
  if (game.screen !== 'attract') {
    for (let i = 0; i < ROUNDS_PER_GAME; i++) {
      const done = i < game.history.length;
      const cur = i === game.roundIndex && !done;
      ctx.fillStyle = done ? (game.history[i].cleared ? C.gold : game.history[i].survived ? C.me : C.bad) : cur ? C.text : 'rgba(232,238,252,0.18)';
      ctx.fillRect(W - 420 + i * 26, 34, 18, 18);
    }
    text(ctx, String(game.score).padStart(4, '0'), W - 28, 54, { size: 36, align: 'right', weight: 800, color: C.gold });
  }
}

function footer(msg, color = C.sub) {
  text(ctx, msg, W / 2, H - 30, { size: 22, align: 'center', color, weight: 600 });
  text(ctx, isMuted() ? 'M: sound off' : 'M: sound on', W - 24, H - 30, { size: 14, align: 'right', color: 'rgba(138,152,184,0.6)' });
}

function drawAttract() {
  const { round, result } = game.demo;
  drawMap(ctx, round.map);
  drawPlayback(ctx, round, result, Math.min(game.demo.t, result.endAt));
  ctx.fillStyle = 'rgba(10,15,28,0.72)';
  ctx.fillRect(0, 0, W, H);

  const pulse = 0.6 + 0.4 * Math.sin(game.clock * 3);
  text(ctx, 'OFF', W / 2 - 8, 230, { size: 120, weight: 800, color: C.me, align: 'right' });
  text(ctx, '-ANGLE', W / 2 - 8, 230, { size: 120, weight: 800, align: 'left' });
  text(ctx, 'Hold the angle they walk into.', W / 2, 290, { size: 30, align: 'center', color: C.text, weight: 500 });
  text(ctx, '5 rounds  ·  under a minute  ·  one finger', W / 2, 332, { size: 20, align: 'center', color: C.sub, weight: 500 });
  text(ctx, 'TAP ANYWHERE TO PLAY', W / 2, 430, { size: 36, align: 'center', color: `rgba(255,209,102,${pulse})`, weight: 800 });

  const top = topScores(game.day, 5);
  panel(ctx, W / 2 - 250, 480, 500, 230, 0.85);
  text(ctx, `TODAY'S TOP 5`, W / 2, 516, { size: 20, align: 'center', color: C.me, weight: 700 });
  if (!top.length) text(ctx, 'No scores yet. Be the first.', W / 2, 600, { size: 22, align: 'center', color: C.sub });
  top.forEach((s, i) => {
    const y = 556 + i * 34;
    text(ctx, `${i + 1}.`, W / 2 - 180, y, { size: 24, color: C.sub });
    text(ctx, s.name, W / 2 - 130, y, { size: 24, weight: 800 });
    text(ctx, String(s.score), W / 2 + 180, y, { size: 24, align: 'right', color: C.gold, weight: 800 });
  });
  text(ctx, `Daily course ${game.seed} (UTC)`, W / 2, H - 30, { size: 16, align: 'center', color: 'rgba(138,152,184,0.7)' });

  if (game.staff) drawStaff();
}

function drawStaff() {
  const s = boothStats(game.day);
  const x = W - 350, y = 330;
  panel(ctx, x, y, 330, 340, 0.95);
  text(ctx, 'BOOTH STAFF', x + 20, y + 36, { size: 20, color: C.me, weight: 800 });
  const rows = [
    ['Games today', String(s.games)],
    ['Avg game length', `${s.avgSeconds.toFixed(1)} s`],
    ['Games per hour (est.)', s.avgSeconds ? String(Math.floor(3600 / (s.avgSeconds + 10))) : '-'],
    ['Avg score', s.avgScore.toFixed(0)],
    ['Kills pre-aimed', `${Math.round(s.preAimShare * 100)}%`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 20, y + 80 + i * 36, { size: 17, color: C.sub, weight: 500 });
    text(ctx, v, x + 310, y + 80 + i * 36, { size: 19, align: 'right', weight: 700 });
  });
  button(ctx, staffButtons().reset, "Reset today's board", { size: 18 });
  text(ctx, 'S toggles this panel', x + 20, y + 330, { size: 13, color: C.sub });
}

function drawSetup() {
  const r = game.round;
  if (!r) return;
  drawMap(ctx, r.map, { zone: true, pulse: game.clock });
  drawEntries(ctx, r, game.clock);
  if (game.pos) drawDefender(ctx, game.pos, game.heading, { walls: r.map.walls });

  // timer bar
  const frac = Math.max(0, game.setupLeft / SETUP_SECONDS);
  ctx.fillStyle = 'rgba(232,238,252,0.08)';
  ctx.fillRect(0, MAP_Y - 6, W, 6);
  ctx.fillStyle = frac < 0.35 ? C.bad : C.me;
  ctx.fillRect(0, MAP_Y - 6, W * frac, 6);

  hud(`Round ${game.roundIndex + 1}  ·  ${r.map.name}  ·  ${r.attackers.length} attackers`);
  const msg = !game.pos
    ? 'Tap inside YOUR SIDE to stand there'
    : game.heading === null
      ? 'Now drag toward where they will appear, then let go'
      : 'Let go to lock in  ·  the bright cone is your pre-aim';
  footer(msg, C.text);
  if (game.roundIndex === 0 && !game.pos) {
    panel(ctx, W / 2 - 300, MAP_Y + 30, 600, 92, 0.9);
    text(ctx, 'Orange arrows = where they come in.', W / 2, MAP_Y + 66, { size: 22, align: 'center' });
    text(ctx, 'Pre-aimed shots win every duel. Off-angle shots are slower.', W / 2, MAP_Y + 100, { size: 18, align: 'center', color: C.sub });
  }
}

function drawPlay() {
  const r = game.round;
  if (!r) return;
  drawMap(ctx, r.map);
  drawPlayback(ctx, r, game.result, game.t);
  hud(`Round ${game.roundIndex + 1}  ·  ${r.map.name}`);
  const res = game.result;
  if (!res) return;
  const shown = res.duels.filter((d) => d.won && d.shotAt < res.deathAt && game.t >= d.shotAt).length;
  footer(`${shown} / ${r.attackers.length} down`, C.text);
}

function drawRevealScreen() {
  const r = game.round;
  if (!r) return;
  const res = game.result;
  if (!res) return;
  drawMap(ctx, r.map);
  drawReveal(ctx, r, res);
  hud(`Round ${game.roundIndex + 1} result`);
  const headline = res.cleared ? 'ROUND CLEARED' : res.survived ? 'HELD ON' : 'TRADED OUT';
  const color = res.cleared ? C.gold : res.survived ? C.me : C.bad;
  const px = W - 490, py = MAP_Y + 410;
  panel(ctx, px, py, 470, 210, 0.92);
  text(ctx, headline, px + 235, py + 52, { size: 40, align: 'center', color, weight: 800 });
  const lines = [
    [`Kills ${res.kills}/${res.attackers}`, res.points.kills],
    [`Pre-aimed ${res.preAimKills}`, res.points.preAim],
    ['Clear bonus', res.points.clear],
    ['Survived', res.points.survive],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, px + 40, py + 94 + i * 28, { size: 20, color: C.sub });
    text(ctx, `+${v}`, px + 430, py + 94 + i * 28, { size: 20, align: 'right', weight: 700 });
  });
  footer('Dots show where you first saw each attacker, and how far off your aim was.');
}

function drawInitials() {
  hud('Game over');
  const rank = game.lastRank;
  text(ctx, String(game.score), W / 2, 210, { size: 110, align: 'center', color: C.gold, weight: 800 });
  const kills = game.history.reduce((s, r) => s + r.kills, 0);
  const pre = game.history.reduce((s, r) => s + r.preAimKills, 0);
  const total = game.history.reduce((s, r) => s + r.attackers, 0);
  text(ctx, `#${rank} today  ·  ${kills}/${total} attackers  ·  ${pre} pre-aimed`, W / 2, 262, { size: 24, align: 'center', color: C.text });
  text(ctx, 'ENTER YOUR INITIALS', W / 2, 322, { size: 22, align: 'center', color: C.me, weight: 700 });
  const slots = game.name.padEnd(3, '_').split('');
  slots.forEach((ch, i) => text(ctx, ch, W / 2 - 60 + i * 60, 384, { size: 52, align: 'center', weight: 800 }));
  const { keys, ok, skip } = keypad();
  for (const k of keys) button(ctx, k, k.ch, { size: k.ch === 'DEL' ? 18 : 28 });
  button(ctx, ok, 'SAVE SCORE', { hot: game.name.length > 0, size: 26 });
  button(ctx, skip, 'Skip', { size: 18 });
}

function drawBoard() {
  hud("Today's leaderboard");
  const top = topScores(game.day, 10);
  panel(ctx, W / 2 - 330, 110, 660, 600, 0.9);
  top.forEach((s, i) => {
    const y = 170 + i * 52;
    const mine = s.score === game.score && s.name === game.name.padEnd(3, '-');
    text(ctx, `${i + 1}`, W / 2 - 270, y, { size: 30, color: C.sub, weight: 700 });
    text(ctx, s.name, W / 2 - 200, y, { size: 30, weight: 800, color: mine ? C.me : C.text });
    text(ctx, String(s.score), W / 2 + 270, y, { size: 30, align: 'right', weight: 800, color: C.gold });
  });
  if (!top.length) text(ctx, 'No saved scores yet.', W / 2, 400, { size: 26, align: 'center', color: C.sub });
  footer('Tap to continue · next player is up');
}

function draw() {
  clear(ctx);
  switch (game.screen) {
    case 'attract': drawAttract(); break;
    case 'setup': drawSetup(); break;
    case 'play': drawPlay(); break;
    case 'reveal': drawRevealScreen(); break;
    case 'initials': drawInitials(); break;
    case 'board': drawBoard(); break;
    default:
  }
}

/* ---------- loop ---------- */

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function fit() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

// Expose a tiny hook for automated playtests and the demo-video recorder.
window.__offangle = { game, lockIn, startGame, SIM_DT, TILE };

requestAnimationFrame(frame);
