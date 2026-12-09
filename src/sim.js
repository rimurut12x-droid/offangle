// Round generation and the duel simulation. Pure functions: no DOM, so they run in tests.

import { allLayouts } from './maps.js';
import { rngFromString, shuffle } from './rng.js';
import { angleDiff, angleTo, lineOfSight, pathLength, pointAlong, pointInRect } from './geom.js';

export const ROUNDS_PER_GAME = 5;
export const SETUP_SECONDS = 7;
export const SIM_MAX_SECONDS = 6;
export const SIM_DT = 1 / 120;

/** Within this cone the defender is "pre-aimed": near-instant shot. */
export const PRE_AIM = (10 * Math.PI) / 180;
export const PRE_AIM_SHOT = 0.12; // seconds
export const BASE_REACTION = 0.18; // seconds to react off-angle
export const TURN_SPEED = (300 * Math.PI) / 180; // radians per second
export const ENEMY_REACTION = 0.27; // seconds
export const ENEMY_JITTER = 0.08; // + up to this much per attacker

export const SCORE = { kill: 100, preAim: 50, clear: 100, survive: 50 };

/** Attackers per round ramps up: 2, 2, 3, 3, 4. */
export function attackersFor(roundIndex) {
  return [2, 2, 3, 3, 4][Math.min(roundIndex, 4)];
}

export function buildRound(seed, roundIndex) {
  const rng = rngFromString(`${seed}#${roundIndex}`);
  const layouts = allLayouts();
  const order = shuffle(rngFromString(`${seed}#order`), layouts.map((_, i) => i));
  const map = layouts[order[roundIndex % layouts.length]];
  const count = Math.min(attackersFor(roundIndex), map.routes.length);
  const routeIdx = shuffle(rng, map.routes.map((_, i) => i)).slice(0, count);
  const attackers = routeIdx.map((ri, k) => ({
    id: k,
    route: map.routes[ri],
    length: pathLength(map.routes[ri]),
    delay: k === 0 ? 0 : 0.15 + rng() * 1.1,
    speed: 7.5 + rng() * 2, // tiles per second
    reaction: ENEMY_REACTION + rng() * ENEMY_JITTER,
  }));
  return { seed, roundIndex, map, attackers };
}

export function attackerPos(a, t, frozenAt = Infinity) {
  const tt = Math.min(t, frozenAt);
  return pointAlong(a.route, Math.max(0, tt - a.delay) * a.speed);
}

export function isValidSpot(map, p) {
  if (!pointInRect(p, map.zone)) return false;
  return !map.walls.some((w) => pointInRect(p, w, 0.35));
}

/** Seconds the defender needs to fire at a target `off` radians away from the held angle. */
export function defenderShotTime(off) {
  return off <= PRE_AIM ? PRE_AIM_SHOT : BASE_REACTION + off / TURN_SPEED;
}

/**
 * Run the round. `defender` = { pos: {x,y}, heading: radians }.
 * Returns a timeline the renderer replays, plus the scored outcome.
 */
export function simulate(round, defender) {
  const { map, attackers } = round;
  const state = attackers.map(() => ({ seenAt: null, diesAt: Infinity, duel: null }));
  const duels = [];
  let heading = defender.heading;
  let busyUntil = 0;
  let deathAt = Infinity;
  let killer = null;

  for (let t = 0; t <= SIM_MAX_SECONDS; t += SIM_DT) {
    if (t >= deathAt) break;
    for (let i = 0; i < attackers.length; i++) {
      const s = state[i];
      if (s.seenAt !== null) continue;
      const a = attackers[i];
      if (t < a.delay) continue;
      const pos = attackerPos(a, t);
      if (!lineOfSight(defender.pos, pos, map.walls)) continue;

      s.seenAt = t;
      const start = Math.max(t, busyUntil);
      const dir = angleTo(defender.pos, pos);
      const off = angleDiff(heading, dir);
      const shotAt = start + defenderShotTime(off);
      const enemyShotAt = t + a.reaction;
      const won = shotAt < enemyShotAt;
      const duel = { attacker: i, seenAt: t, off, preAimed: off <= PRE_AIM, shotAt, enemyShotAt, won, dir, from: heading };
      s.duel = duel;
      duels.push(duel);
      if (won) {
        s.diesAt = shotAt;
        busyUntil = shotAt;
        heading = dir;
      } else if (enemyShotAt < deathAt) {
        deathAt = enemyShotAt;
        killer = i;
      }
    }
    if (state.every((s) => s.diesAt !== Infinity)) break;
  }

  // A kill only counts if it lands before the defender goes down.
  const kills = duels.filter((d) => d.won && d.shotAt < deathAt);
  for (const s of state) if (s.diesAt >= deathAt) s.diesAt = Infinity;
  const survived = deathAt === Infinity;
  const cleared = kills.length === attackers.length;
  const lastEvent = Math.max(0, ...kills.map((d) => d.shotAt), survived ? 0 : deathAt);
  const endAt = Math.min(SIM_MAX_SECONDS, (cleared || !survived ? lastEvent : SIM_MAX_SECONDS) + 0.8);

  const points = {
    kills: kills.length * SCORE.kill,
    preAim: kills.filter((d) => d.preAimed).length * SCORE.preAim,
    clear: cleared ? SCORE.clear : 0,
    survive: survived ? SCORE.survive : 0,
  };
  const total = points.kills + points.preAim + points.clear + points.survive;

  return {
    defender,
    duels,
    kills: kills.length,
    preAimKills: kills.filter((d) => d.preAimed).length,
    attackers: attackers.length,
    deathAt,
    killer,
    survived,
    cleared,
    endAt,
    diesAt: state.map((s) => s.diesAt),
    points,
    total,
  };
}

/** Defender heading at time t during playback (snaps toward each target as it fires). */
export function headingAt(result, t) {
  let h = result.defender.heading;
  for (const d of result.duels) {
    if (!d.won || d.shotAt >= result.deathAt) continue;
    if (t >= d.shotAt) h = d.dir;
  }
  return h;
}
