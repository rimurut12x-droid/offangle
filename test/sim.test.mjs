import test from 'node:test';
import assert from 'node:assert/strict';

import { allLayouts, GRID_W, GRID_H } from '../src/maps.js';
import { segmentHitsRect, angleDiff, angleTo, pointAlong } from '../src/geom.js';
import {
  buildRound, simulate, isValidSpot, defenderShotTime, attackerPos,
  PRE_AIM, PRE_AIM_SHOT, ROUNDS_PER_GAME, ENEMY_REACTION,
} from '../src/sim.js';

test('every route stays out of walls and inside the grid', () => {
  for (const map of allLayouts()) {
    for (const [ri, route] of map.routes.entries()) {
      for (const p of route) {
        assert.ok(p.x >= 0 && p.x <= GRID_W && p.y >= 0 && p.y <= GRID_H, `${map.id} route ${ri} point out of grid`);
      }
      for (let i = 1; i < route.length; i++) {
        for (const w of map.walls) {
          assert.ok(!segmentHitsRect(route[i - 1], route[i], w, 0.05), `${map.id} route ${ri} seg ${i} hits wall ${JSON.stringify(w)}`);
        }
      }
    }
  }
});

test('every zone has room to stand', () => {
  for (const map of allLayouts()) {
    let ok = 0;
    for (let x = map.zone.x; x <= map.zone.x + map.zone.w; x += 0.5) {
      for (let y = map.zone.y; y <= map.zone.y + map.zone.h; y += 0.5) if (isValidSpot(map, { x, y })) ok++;
    }
    assert.ok(ok > 40, `${map.id} zone too cramped (${ok})`);
  }
});

test('same seed gives the same rounds', () => {
  for (let r = 0; r < ROUNDS_PER_GAME; r++) {
    const a = buildRound('2026-12-09', r);
    const b = buildRound('2026-12-09', r);
    assert.equal(a.map.id, b.map.id);
    assert.deepEqual(a.attackers.map((x) => x.delay), b.attackers.map((x) => x.delay));
  }
  assert.notDeepEqual(
    [0, 1, 2, 3, 4].map((r) => buildRound('2026-12-09', r).map.id).join(),
    [0, 1, 2, 3, 4].map((r) => buildRound('2026-12-10', r).map.id).join(),
  );
});

test('shot time: pre-aimed is fastest, wide angles lose to enemy reaction', () => {
  assert.equal(defenderShotTime(PRE_AIM * 0.5), PRE_AIM_SHOT);
  assert.ok(defenderShotTime(Math.PI / 12) < ENEMY_REACTION); // 15 degrees off still wins
  assert.ok(defenderShotTime(Math.PI / 3) > ENEMY_REACTION + 0.08); // 60 degrees off always loses
});

function soloRound() {
  // One attacker walking straight at the defender down an open lane.
  const map = { id: 't', zone: { x: 0, y: 0, w: 10, h: 10 }, walls: [{ x: 5, y: 0, w: 1, h: 4 }], routes: [] };
  const route = [{ x: 20, y: 2 }, { x: 8, y: 2 }, { x: 8, y: 6 }];
  return { map, attackers: [{ id: 0, route, length: 16, delay: 0, speed: 5, reaction: ENEMY_REACTION }] };
}

test('holding the angle the attacker walks into wins the duel', () => {
  const round = soloRound();
  const pos = { x: 2, y: 6 };
  // First line of sight happens when the attacker rounds the wall corner. Aim there.
  let t = 0, seen = null;
  while (t < 6) {
    const p = attackerPos(round.attackers[0], t);
    if (!segmentHitsRect(pos, p, round.map.walls[0], 0.02)) { seen = p; break; }
    t += 1 / 120;
  }
  assert.ok(seen, 'attacker becomes visible');
  const res = simulate(round, { pos, heading: angleTo(pos, seen) });
  assert.equal(res.kills, 1);
  assert.equal(res.preAimKills, 1);
  assert.ok(res.survived && res.cleared);
  assert.equal(res.total, 100 + 50 + 100 + 50);
});

test('facing the wrong way loses the duel', () => {
  const round = soloRound();
  const res = simulate(round, { pos: { x: 2, y: 6 }, heading: Math.PI });
  assert.equal(res.kills, 0);
  assert.equal(res.survived, false);
  assert.equal(res.total, 0);
});

test('a full seeded game scores within bounds', () => {
  for (let r = 0; r < ROUNDS_PER_GAME; r++) {
    const round = buildRound('booth', r);
    const pos = { x: round.map.zone.x + round.map.zone.w / 2, y: round.map.zone.y + round.map.zone.h / 2 };
    const res = simulate(round, { pos, heading: 0 });
    assert.ok(res.total >= 0 && res.total <= round.attackers.length * 150 + 150);
    assert.ok(res.endAt > 0 && res.endAt <= 6);
  }
});

test('geometry helpers', () => {
  assert.ok(Math.abs(angleDiff(0.1, -0.1) - 0.2) < 1e-9);
  assert.ok(Math.abs(angleDiff(Math.PI - 0.05, -Math.PI + 0.05) - 0.1) < 1e-9);
  assert.deepEqual(pointAlong([{ x: 0, y: 0 }, { x: 10, y: 0 }], 4), { x: 4, y: 0 });
});
