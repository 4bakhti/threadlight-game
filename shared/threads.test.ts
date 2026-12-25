import { expect, test } from "vitest";
import { THREAD, TICK_SECONDS } from "./config.ts";
import { DIFFICULTY } from "./difficulty.ts";
import { findPlayer, type GameState, type Thread } from "./state.ts";
import { roundWith } from "./testing.ts";
import { breakThread, updateThreads } from "./threads.ts";

const SNAP = DIFFICULTY.medium.snap;

function only(state: GameState): Thread {
  const [thread] = state.threads;
  if (!thread) throw new Error("There is no thread");
  return thread;
}

function pairAt(distance: number) {
  const state = roundWith([
    { x: 100, y: 300 },
    { x: 100 + distance, y: 300 },
  ]);
  updateThreads(state, TICK_SECONDS);
  return state;
}

function moveApart(state: GameState, distance: number) {
  findPlayer(state, "p1").x = 100 + distance;
  state.events = [];
  updateThreads(state, TICK_SECONDS);
}

test("lights connect when they are close, and not before", () => {
  expect(only(pairAt(THREAD.connect)).connected).toBe(true);
  expect(only(pairAt(THREAD.connect + 1)).connected).toBe(false);
});

test("a thread shows strain while it stretches, but holds", () => {
  const state = pairAt(300);
  moveApart(state, SNAP);
  expect(only(state)).toMatchObject({ connected: true, strain: 1 });
  expect(state.events).toEqual([]);
});

test("a thread snaps in the middle when it is stretched too far", () => {
  const state = pairAt(300);
  moveApart(state, SNAP + 10);
  expect(only(state).connected).toBe(false);
  expect(state.events).toEqual([{ kind: "snap", x: 100 + (SNAP + 10) / 2, y: 300 }]);
});

test("a snapped thread connects again only when the lights come close", () => {
  const state = pairAt(300);
  moveApart(state, SNAP + 10);
  moveApart(state, SNAP - 10);
  expect(only(state).connected).toBe(false);
  moveApart(state, THREAD.connect);
  expect(only(state).connected).toBe(true);
});

test("a locked thread stays broken until the lock runs out", () => {
  const state = pairAt(300);
  breakThread(state, only(state), "cut", 1);
  updateThreads(state, 0.9);
  expect(only(state).connected).toBe(false);
  updateThreads(state, 0.2);
  expect(only(state).connected).toBe(true);
});

test("a light that is out holds no threads", () => {
  const state = pairAt(300);
  findPlayer(state, "p1").lit = false;
  updateThreads(state, TICK_SECONDS);
  expect(only(state).connected).toBe(false);
});
