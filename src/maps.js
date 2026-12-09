// Hand-made original maps. Grid is 32 x 16 tiles. The defender stands in `zone`;
// attackers walk one of the `routes` (polylines in tile units) from the right edge.

export const GRID_W = 32;
export const GRID_H = 16;

const R = (x, y, w, h) => ({ x, y, w, h });
const P = (x, y) => ({ x, y });

export const MAPS = [
  {
    id: 'yard',
    name: 'Yard',
    zone: R(1, 4, 6.5, 8),
    walls: [R(12, 0, 2, 5), R(12, 11, 2, 5), R(18, 6, 3, 4), R(24, 2, 2, 4), R(24, 10, 2, 4), R(8, 3, 1, 3), R(8, 10, 1, 3)],
    routes: [
      [P(31.5, 1), P(22, 1), P(16, 5.5), P(10, 5.5)],
      [P(31.5, 15), P(22, 15), P(16, 10.5), P(10, 10.5)],
      [P(31.5, 8), P(22.5, 8), P(22.5, 5.2), P(17, 5.2), P(15, 8), P(10, 8)],
      [P(31.5, 8), P(22.5, 8), P(22.5, 10.8), P(17, 10.8), P(15, 8), P(10, 8)],
    ],
  },
  {
    id: 'long',
    name: 'Long Hall',
    zone: R(1, 4, 7, 10),
    walls: [R(10, 0, 22, 5), R(10, 11, 22, 5), R(17, 7, 2, 2), R(25, 7, 2, 2), R(5.5, 11, 2, 1)],
    routes: [
      [P(31.5, 6), P(11, 6), P(9, 7)],
      [P(31.5, 10), P(11, 10), P(9, 9)],
      [P(31.5, 8), P(28, 8), P(28, 6), P(20, 6), P(20, 10), P(14, 10), P(9, 8)],
      [P(9.5, 0.2), P(9.5, 3), P(8.6, 4.4)],
    ],
  },
  {
    id: 'split',
    name: 'Split',
    zone: R(1, 3, 7, 10),
    walls: [R(14, 4, 6, 8), R(9, 0, 1, 5), R(9, 11, 1, 5), R(25, 6, 1, 4)],
    routes: [
      [P(31.5, 2), P(12, 2), P(10.5, 6)],
      [P(31.5, 14), P(12, 14), P(10.5, 10)],
      [P(31.5, 5), P(22, 5), P(21, 2.5), P(14, 2.5), P(11, 7)],
      [P(31.5, 11), P(22, 11), P(21, 13.5), P(14, 13.5), P(11, 9)],
    ],
  },
];

/** Flip a map top-to-bottom so the same layout plays differently. */
export function mirrorMap(map) {
  const fy = (y) => GRID_H - y;
  return {
    ...map,
    id: `${map.id}-m`,
    name: `${map.name} (flipped)`,
    zone: { ...map.zone, y: GRID_H - map.zone.y - map.zone.h },
    walls: map.walls.map((w) => ({ ...w, y: GRID_H - w.y - w.h })),
    routes: map.routes.map((r) => r.map((p) => ({ x: p.x, y: fy(p.y) }))),
  };
}

export function allLayouts() {
  return MAPS.flatMap((m) => [m, mirrorMap(m)]);
}
