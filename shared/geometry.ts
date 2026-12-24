import type { Vec } from "./state.ts";

/** Shortest distance from a point to the line segment between `a` and `b`. */
export function distanceToSegment(point: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const along =
    lengthSquared === 0 ? 0 : ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;
  const share = Math.min(Math.max(along, 0), 1);
  return Math.hypot(point.x - (a.x + dx * share), point.y - (a.y + dy * share));
}

/** Positive when `c` is on one side of the line through `a` and `b`, negative on the other. */
export function side(a: Vec, b: Vec, c: Vec): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** Shortest distance between two line segments. It is 0 when they cross. */
export function distanceBetweenSegments(a: Vec, b: Vec, c: Vec, d: Vec): number {
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0;
  return Math.min(
    distanceToSegment(a, c, d),
    distanceToSegment(b, c, d),
    distanceToSegment(c, a, b),
    distanceToSegment(d, a, b),
  );
}

/** True when the point is inside the triangle, whichever way round its corners are given. */
export function insideTriangle(point: Vec, a: Vec, b: Vec, c: Vec): boolean {
  const sides = [side(a, b, point), side(b, c, point), side(c, a, point)];
  return sides.every((value) => value > 0) || sides.every((value) => value < 0);
}
