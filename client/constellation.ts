import type { Vec } from "../shared/state.ts";

/** Outline of a whale, drawn in the sky. The last corner connects to the first. */
const WHALE: Vec[] = [
  { x: 330, y: 270 },
  { x: 380, y: 205 },
  { x: 480, y: 165 },
  { x: 610, y: 160 },
  { x: 720, y: 190 },
  { x: 815, y: 240 },
  { x: 890, y: 215 },
  { x: 940, y: 145 },
  { x: 965, y: 195 },
  { x: 1015, y: 215 },
  { x: 940, y: 250 },
  { x: 860, y: 310 },
  { x: 740, y: 345 },
  { x: 600, y: 350 },
  { x: 560, y: 395 },
  { x: 520, y: 345 },
  { x: 400, y: 325 },
];

/** Places for `count` stars, spread evenly along the outline. */
export function constellation(count: number): Vec[] {
  const sides = WHALE.map((from, index) => {
    const to = WHALE[(index + 1) % WHALE.length] as Vec;
    return { from, to, length: Math.hypot(to.x - from.x, to.y - from.y) };
  });
  const total = sides.reduce((sum, side) => sum + side.length, 0);
  return Array.from({ length: count }, (_, index) => {
    let rest = (total * index) / count;
    for (const { from, to, length } of sides) {
      if (rest <= length) {
        const share = rest / length;
        return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
      }
      rest -= length;
    }
    return WHALE[0] as Vec;
  });
}
