// Canvas drawing. Logical canvas is 1280 x 800: 80 px HUD, 640 px map, 80 px footer.

import { GRID_W, GRID_H } from './maps.js';
import { attackerPos, headingAt, PRE_AIM } from './sim.js';
import { TAU, rayLength } from './geom.js';

export const W = 1280;
export const H = 800;
export const TILE = 40;
export const MAP_Y = 80;

export const C = {
  bg: '#0a0f1c',
  grid: 'rgba(120,150,200,0.06)',
  wall: '#26314a',
  wallTop: '#3a4868',
  zone: 'rgba(56,214,196,0.10)',
  zoneEdge: 'rgba(56,214,196,0.55)',
  me: '#38d6c4',
  meDim: 'rgba(56,214,196,0.18)',
  foe: '#ff8a3d',
  foeDim: 'rgba(255,138,61,0.35)',
  text: '#e8eefc',
  sub: '#8a98b8',
  gold: '#ffd166',
  bad: '#ff4d6d',
};

const FONT = '"Chakra Petch", "Segoe UI", system-ui, sans-serif';

export const toPx = (p) => ({ x: p.x * TILE, y: MAP_Y + p.y * TILE });
export const toTile = (x, y) => ({ x: x / TILE, y: (y - MAP_Y) / TILE });

export function text(ctx, str, x, y, { size = 20, color = C.text, align = 'left', weight = 600, base = 'alphabetic' } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(str, x, y);
}

export function clear(ctx) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
}

export function drawMap(ctx, map, { zone = false, pulse = 0 } = {}) {
  ctx.save();
  ctx.fillStyle = '#0d1426';
  ctx.fillRect(0, MAP_Y, GRID_W * TILE, GRID_H * TILE);
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= GRID_W; x++) { ctx.moveTo(x * TILE + 0.5, MAP_Y); ctx.lineTo(x * TILE + 0.5, MAP_Y + GRID_H * TILE); }
  for (let y = 0; y <= GRID_H; y++) { ctx.moveTo(0, MAP_Y + y * TILE + 0.5); ctx.lineTo(GRID_W * TILE, MAP_Y + y * TILE + 0.5); }
  ctx.stroke();

  if (zone) {
    const z = toPx(map.zone);
    ctx.fillStyle = C.zone;
    ctx.fillRect(z.x, z.y, map.zone.w * TILE, map.zone.h * TILE);
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -pulse * 30;
    ctx.strokeStyle = C.zoneEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(z.x + 1, z.y + 1, map.zone.w * TILE - 2, map.zone.h * TILE - 2);
    ctx.setLineDash([]);
    text(ctx, 'YOUR SIDE', z.x + 10, z.y + 22, { size: 14, color: C.zoneEdge, weight: 700 });
  }

  drawWalls(ctx, map.walls);
  ctx.restore();
}

/** Orange chevrons where attackers will enter: the only hint you get. */
export function drawEntries(ctx, round, pulse) {
  const seen = new Set();
  for (const a of round.attackers) {
    const p0 = a.route[0];
    const key = `${p0.x},${p0.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const p1 = a.route[1];
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const c = toPx(p0);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(ang);
    for (let k = 0; k < 3; k++) {
      const alpha = 0.25 + 0.6 * ((Math.sin(pulse * 6 - k) + 1) / 2);
      ctx.strokeStyle = `rgba(255,138,61,${alpha})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-6 + k * 14, -12);
      ctx.lineTo(4 + k * 14, 0);
      ctx.lineTo(-6 + k * 14, 12);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawWalls(ctx, walls) {
  for (const w of walls) {
    const p = toPx(w);
    ctx.fillStyle = C.wall;
    ctx.fillRect(p.x, p.y, w.w * TILE, w.h * TILE);
    ctx.fillStyle = C.wallTop;
    ctx.fillRect(p.x, p.y, w.w * TILE, 4);
  }
}

export function drawDefender(ctx, pos, heading, { ghost = false, cone = true, walls = null } = {}) {
  const c = toPx(pos);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, MAP_Y, GRID_W * TILE, GRID_H * TILE);
  ctx.clip();
  if (cone && heading !== null) {
    const len = 1600;
    // Visibility-clipped cone: cast rays across the pre-aim wedge and stop at walls.
    const reach = (ang) => (walls ? rayLength(pos, ang, walls, 40) * TILE : len);
    ctx.fillStyle = ghost ? 'rgba(56,214,196,0.10)' : 'rgba(56,214,196,0.22)';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const ang = heading - PRE_AIM + (2 * PRE_AIM * i) / steps;
      const l = reach(ang);
      ctx.lineTo(c.x + Math.cos(ang) * l, c.y + Math.sin(ang) * l);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ghost ? 'rgba(56,214,196,0.35)' : 'rgba(56,214,196,0.9)';
    ctx.lineWidth = 2;
    const l0 = reach(heading);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + Math.cos(heading) * l0, c.y + Math.sin(heading) * l0);
    ctx.stroke();
  }
  ctx.fillStyle = ghost ? C.meDim : C.me;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 14, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#0a0f1c';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (heading !== null) {
    ctx.fillStyle = '#0a0f1c';
    ctx.beginPath();
    ctx.arc(c.x + Math.cos(heading) * 7, c.y + Math.sin(heading) * 7, 4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawX(ctx, c, size, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(c.x - size, c.y - size); ctx.lineTo(c.x + size, c.y + size);
  ctx.moveTo(c.x + size, c.y - size); ctx.lineTo(c.x - size, c.y + size);
  ctx.stroke();
}

/** Replay of the simulated round at time t. */
export function drawPlayback(ctx, round, result, t) {
  const { attackers } = round;
  const def = result.defender;
  const dc = toPx(def.pos);
  const alive = t < result.deathAt;

  // shots and spots
  for (const d of result.duels) {
    const a = attackers[d.attacker];
    if (t >= d.seenAt && t < Math.min(d.seenAt + 0.35, d.shotAt, result.deathAt)) {
      const p = toPx(attackerPos(a, d.seenAt));
      text(ctx, '!', p.x, p.y - 22, { size: 22, color: C.gold, align: 'center', weight: 800 });
    }
    if (d.won && d.shotAt < result.deathAt && t >= d.shotAt && t < d.shotAt + 0.3) {
      const p = toPx(attackerPos(a, d.shotAt));
      ctx.strokeStyle = d.preAimed ? C.gold : C.me;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(dc.x, dc.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
  }
  if (!alive && t < result.deathAt + 0.4 && result.killer !== null) {
    const p = toPx(attackerPos(attackers[result.killer], result.deathAt));
    ctx.strokeStyle = C.bad;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(dc.x, dc.y); ctx.stroke();
  }

  for (let i = 0; i < attackers.length; i++) {
    const a = attackers[i];
    if (t < a.delay) continue;
    const dies = result.diesAt[i];
    const frozen = Math.min(dies, result.deathAt);
    const p = toPx(attackerPos(a, t, frozen));
    if (t >= dies) {
      drawX(ctx, p, 9, 'rgba(232,238,252,0.55)');
      continue;
    }
    const ahead = attackerPos(a, Math.min(t, frozen) + 0.05);
    const pa = toPx(ahead);
    const ang = Math.atan2(pa.y - p.y, pa.x - p.x) || Math.PI;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = C.foe;
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(-10, -11); ctx.lineTo(-5, 0); ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (alive) {
    drawDefender(ctx, def.pos, headingAt(result, t), { walls: round.map.walls });
  } else {
    drawDefender(ctx, def.pos, null, { ghost: true, cone: false });
    drawX(ctx, dc, 12, C.bad);
  }
}

/** After the round: show every route and how far off each duel was. */
export function drawReveal(ctx, round, result) {
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  for (const a of round.attackers) {
    ctx.strokeStyle = C.foeDim;
    ctx.beginPath();
    a.route.forEach((p, i) => { const c = toPx(p); i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y); });
    ctx.stroke();
  }
  ctx.setLineDash([]);
  drawDefender(ctx, result.defender.pos, result.defender.heading, { ghost: true, walls: round.map.walls });
  const placed = [];
  for (const d of result.duels) {
    const a = round.attackers[d.attacker];
    const p = toPx(attackerPos(a, d.seenAt));
    const ok = d.won && d.shotAt < result.deathAt;
    ctx.fillStyle = ok ? (d.preAimed ? C.gold : C.me) : C.bad;
    ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, TAU); ctx.fill();
    const deg = Math.round((d.off * 180) / Math.PI);
    const label = d.preAimed ? 'PRE-AIMED' : `${deg}° OFF`;
    ctx.font = `700 15px ${FONT}`;
    const box = { x: p.x + 10, y: p.y - 26, w: ctx.measureText(label).width + 14, h: 24 };
    // nudge labels down until they stop overlapping earlier ones
    while (placed.some((b) => box.x < b.x + b.w && b.x < box.x + box.w && box.y < b.y + b.h && b.y < box.y + box.h)) box.y += 26;
    placed.push(box);
    ctx.fillStyle = 'rgba(10,15,28,0.85)';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    text(ctx, label, box.x + 7, box.y + 17, { size: 15, color: d.preAimed ? C.gold : ok ? C.text : C.bad, weight: 700 });
  }
  ctx.restore();
}

export function panel(ctx, x, y, w, h, alpha = 0.9) {
  ctx.fillStyle = `rgba(10,15,28,${alpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(56,214,196,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

export function button(ctx, b, label, { hot = false, size = 26 } = {}) {
  ctx.fillStyle = hot ? C.me : 'rgba(56,214,196,0.12)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = C.me;
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
  text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, { size, color: hot ? '#0a0f1c' : C.text, align: 'center', weight: 700, base: 'middle' });
}
