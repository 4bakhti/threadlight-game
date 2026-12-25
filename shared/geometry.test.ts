import { expect, test } from "vitest";
import { distanceBetweenSegments, distanceToSegment } from "./geometry.ts";

const a = { x: 0, y: 0 };
const b = { x: 10, y: 0 };

test.each([
  [{ x: 5, y: 3 }, 3],
  [{ x: -4, y: 3 }, 5],
  [{ x: 14, y: -3 }, 5],
  [{ x: 7, y: 0 }, 0],
])("the distance from %j to the segment is %d", (point, distance) => {
  expect(distanceToSegment(point, a, b)).toBe(distance);
});

test("a segment without length behaves like a point", () => {
  expect(distanceToSegment({ x: 3, y: 4 }, a, a)).toBe(5);
});

test.each([
  ["crossing", { x: 5, y: -50 }, { x: 5, y: 50 }, 0],
  ["parallel", { x: 0, y: 4 }, { x: 10, y: 4 }, 4],
  ["beyond the end", { x: 13, y: -4 }, { x: 13, y: -9 }, 5],
])("the distance between %s segments", (_name, c, d, distance) => {
  expect(distanceBetweenSegments(a, b, c, d)).toBe(distance);
});
