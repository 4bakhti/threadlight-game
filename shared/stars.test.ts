import { expect, test } from "vitest";
import { ARENA, STAR, TICK_SECONDS } from "./config.ts";
import { updateStars } from "./stars.ts";
import type { GameState, Star } from "./state.ts";
import { roundWith } from "./testing.ts";

/** Runs only the star rule and returns every star that appeared. */
function fallFor(seconds: number, seed: number, state: GameState = roundWith([], seed)) {
  const seen = new Map<number, Star>();
  for (let time = 0; time < seconds; time += TICK_SECONDS) {
    updateStars(state, TICK_SECONDS);
    for (const star of state.stars) if (!seen.has(star.id)) seen.set(star.id, { ...star });
  }
  return { state, stars: [...seen.values()] };
}

test("the same seed gives the same stars, and another seed gives others", () => {
  expect(fallFor(20, 7).stars).toEqual(fallFor(20, 7).stars);
  expect(fallFor(20, 7).stars).not.toEqual(fallFor(20, 8).stars);
});

test("stars vary in place and speed, within the limits", () => {
  const { stars } = fallFor(60, 3);
  expect(stars.length).toBeGreaterThan(30);
  expect(new Set(stars.map((star) => Math.round(star.x))).size).toBeGreaterThan(20);
  for (const star of stars) {
    expect(star.vy).toBeGreaterThanOrEqual(STAR.small.minSpeed);
    expect(star.vy).toBeLessThanOrEqual(STAR.small.maxSpeed);
    expect(star.x).toBeGreaterThan(STAR.margin - STAR.drift);
    expect(star.x).toBeLessThan(ARENA.width - STAR.margin + STAR.drift);
  }
});

test("a star that reaches the ground is gone and counts as missed", () => {
  const state = roundWith([]);
  state.smallStarIn = 100;
  const y = ARENA.ground - 1;
  state.stars = [{ id: 1, kind: "small", patch: 0, x: 400, y, px: 400, py: y, vx: 0, vy: 100 }];
  updateStars(state, TICK_SECONDS);
  expect(state.stars).toEqual([]);
  expect(state.missed).toBe(1);
  expect(state.events).toEqual([{ kind: "miss", x: 400, y: ARENA.ground }]);
});

test.each([
  [2, false],
  [3, true],
  [4, true],
])("with %i players, big stars appear: %s", (players, expected) => {
  const crew = Array.from({ length: players }, () => ({ x: 640, y: 480 }));
  const { stars } = fallFor(40, 5, roundWith(crew, 5));
  expect(stars.some((star) => star.kind === "big")).toBe(expected);
});

test("a star turns back at the side of the arena", () => {
  const state = roundWith([]);
  state.smallStarIn = 100;
  state.stars = [
    { id: 1, kind: "small", patch: 0, x: 15, y: 100, px: 15, py: 100, vx: -40, vy: 0 },
  ];
  for (let tick = 0; tick < 30; tick++) updateStars(state, TICK_SECONDS);
  expect(state.stars[0]?.x).toBeGreaterThan(30);
});
