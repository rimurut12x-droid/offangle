// Geometry helpers. All map coordinates are in tile units (1 tile = 40 px on screen).

export const TAU = Math.PI * 2;

export function angleTo(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

/** Smallest absolute difference between two angles, in radians (0..PI). */
export function angleDiff(a, b) {
  let d = (a - b) % TAU;
  if (d < -Math.PI) d += TAU;
  if (d > Math.PI) d -= TAU;
  return Math.abs(d);
}

export function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function pointInRect(p, r, pad = 0) {
  return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
}

/** Liang-Barsky: does segment a->b pass through rect r (optionally shrunk by inset)? */
export function segmentHitsRect(a, b, r, inset = 0) {
  const x0 = r.x + inset, y0 = r.y + inset, x1 = r.x + r.w - inset, y1 = r.y + r.h - inset;
  if (x1 <= x0 || y1 <= y0) return false;
  const dx = b.x - a.x, dy = b.y - a.y;
  let t0 = 0, t1 = 1;
  const checks = [
    [-dx, a.x - x0],
    [dx, x1 - a.x],
    [-dy, a.y - y0],
    [dy, y1 - a.y],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 < t1;
}

/** True when nothing in `walls` blocks the straight line between a and b. */
export function lineOfSight(a, b, walls) {
  for (const w of walls) {
    if (segmentHitsRect(a, b, w, 0.02)) return false;
  }
  return true;
}

export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return total;
}

/** Position along a polyline after travelling `d` tiles. Clamps at the last point. */
export function pointAlong(points, d) {
  if (d <= 0) return { ...points[0] };
  let left = d;
  for (let i = 1; i < points.length; i++) {
    const seg = dist(points[i - 1], points[i]);
    if (left <= seg) return lerp(points[i - 1], points[i], seg === 0 ? 0 : left / seg);
    left -= seg;
  }
  return { ...points[points.length - 1] };
}

/** Distance along a ray from `o` at angle `ang` to the first wall (or `maxLen`). */
export function rayLength(o, ang, walls, maxLen) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  let best = maxLen;
  for (const r of walls) {
    let t0 = 0, t1 = best;
    const checks = [[-dx, o.x - r.x], [dx, r.x + r.w - o.x], [-dy, o.y - r.y], [dy, r.y + r.h - o.y]];
    let hit = true;
    for (const [p, q] of checks) {
      if (p === 0) { if (q < 0) { hit = false; break; } continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) { hit = false; break; } if (t > t0) t0 = t; }
      else { if (t < t0) { hit = false; break; } if (t < t1) t1 = t; }
    }
    if (hit && t0 < t1 && t0 < best) best = t0;
  }
  return best;
}
