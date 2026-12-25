import { expect, test } from "vitest";
import { catchStars } from "./catching.ts";
import { STAR, TICK_SECONDS } from "./config.ts";
import type { Star } from "./state.ts";
import { step } from "./step.ts";
import { roundWith } from "./testing.ts";

const left = { x: 400, y: 400 };
const right = { x: 700, y: 400 };

function starAt(x: number, y: number, change: Partial<Star> = {}): Star {
  return { id: 99, kind: "small", x, y, px: x, py: y, vx: 0, vy: 0, ...change };
}

/** Two lights with a connected thread at height 400, and one star. */
function threadAnd(star: Star) {
  const state = roundWith([left, right]);
  for (const thread of state.threads) thread.connected = true;
  state.stars = [star];
  return state;
}

test("a star that touches the thread is caught once", () => {
  const state = threadAnd(starAt(550, 400 - STAR.small.radius));
  catchStars(state);
  catchStars(state);
  expect(state.collected).toBe(1);
  expect(state.stars).toEqual([]);
  expect(state.events).toEqual([{ kind: "catch", x: 550, y: 400 - STAR.small.radius }]);
});

test("a star just out of reach is not caught", () => {
  const state = threadAnd(starAt(550, 400 - STAR.small.radius - 1));
  catchStars(state);
  expect(state.collected).toBe(0);
  expect(state.stars).toHaveLength(1);
});

test("a fast star cannot jump over the thread between two steps", () => {
  const state = threadAnd(starAt(550, 500, { py: 300 }));
  catchStars(state);
  expect(state.collected).toBe(1);
});

test("a star that hits a light instead of the thread is not caught", () => {
  const state = threadAnd(starAt(left.x - 5, left.y));
  catchStars(state);
  expect(state.collected).toBe(0);
});

test("a player alone cannot catch anything", () => {
  const state = roundWith([left]);
  state.stars = [starAt(left.x, left.y)];
  step(state, TICK_SECONDS);
  expect(state.collected).toBe(0);
});

test("a broken thread catches nothing", () => {
  const state = threadAnd(starAt(550, 400));
  for (const thread of state.threads) thread.connected = false;
  catchStars(state);
  expect(state.collected).toBe(0);
});

test("two lights that touch have no open thread between them", () => {
  const state = roundWith([left, { x: left.x + 20, y: left.y }]);
  for (const thread of state.threads) thread.connected = true;
  state.stars = [starAt(left.x + 10, left.y)];
  catchStars(state);
  expect(state.collected).toBe(0);
});
