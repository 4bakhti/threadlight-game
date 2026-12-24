import { expect, test } from "vitest";
import { GLOW, SHADOW, TICK_SECONDS } from "./config.ts";
import { DIFFICULTY } from "./difficulty.ts";
import { updateShadows } from "./shadows.ts";
import { findPlayer, type GameState, type Vec } from "./state.ts";
import { roundWith } from "./testing.ts";

const left = { x: 300, y: 300 };
const right = { x: 600, y: 300 };

function withShadow(places: Vec[], at: Vec): GameState {
  const state = roundWith(places);
  state.shadowIn = 1000;
  state.shadows = [{ id: 1, ...at, life: SHADOW.life }];
  for (const thread of state.threads) thread.connected = true;
  return state;
}

function pass(state: GameState, seconds: number) {
  for (let time = 0; time < seconds; time += TICK_SECONDS) updateShadows(state, TICK_SECONDS);
}

test("a shadow chases the nearest light that is lit", () => {
  const state = withShadow([left, right], { x: 500, y: 600 });
  pass(state, 0.5);
  expect(state.shadows[0]?.x).toBeGreaterThan(500);
  findPlayer(state, "p1").lit = false;
  const before = state.shadows[0]?.x ?? 0;
  pass(state, 0.2);
  expect(state.shadows[0]?.x).toBeLessThan(before);
});

test("a shadow cuts a thread it crosses, and the thread stays locked for a while", () => {
  const state = withShadow([left, right], { x: 450, y: 310 });
  updateShadows(state, TICK_SECONDS);
  expect(state.threads[0]).toMatchObject({ connected: false, lock: SHADOW.lock });
  expect(state.events).toEqual([{ kind: "cut", x: 450, y: 300 }]);
});

test("a shadow that keeps its distance cuts nothing", () => {
  const state = withShadow([left, right], { x: 450, y: 300 + SHADOW.radius + 20 });
  updateShadows(state, TICK_SECONDS);
  expect(state.threads[0]?.connected).toBe(true);
});

test("contact dims a light until it goes out", () => {
  const state = withShadow([left], left);
  pass(state, 0.5);
  expect(findPlayer(state, "p0").glow).toBeCloseTo(1 - 0.5 * SHADOW.dims, 1);
  expect(findPlayer(state, "p0").lit).toBe(true);
  pass(state, 1 / SHADOW.dims);
  expect(findPlayer(state, "p0")).toMatchObject({ lit: false, glow: 0 });
});

test("a light gets its brightness back when no shadow touches it", () => {
  const state = roundWith([left]);
  findPlayer(state, "p0").glow = 0.5;
  pass(state, 1);
  expect(findPlayer(state, "p0").glow).toBeCloseTo(0.5 + GLOW.recovers, 1);
});

test("a teammate who stays close relights a light", () => {
  const state = roundWith([left, { x: left.x + GLOW.reviveDistance, y: left.y }]);
  Object.assign(findPlayer(state, "p0"), { lit: false, glow: 0 });
  pass(state, GLOW.reviveSeconds - 0.2);
  expect(findPlayer(state, "p0").lit).toBe(false);
  pass(state, 0.3);
  expect(findPlayer(state, "p0").lit).toBe(true);
  expect(findPlayer(state, "p0").glow).toBeGreaterThanOrEqual(GLOW.afterRevive);
});

test("a light stays out when nobody comes close", () => {
  const state = roundWith([left, right]);
  Object.assign(findPlayer(state, "p0"), { lit: false, glow: 0 });
  pass(state, 5);
  expect(findPlayer(state, "p0").lit).toBe(false);
});

test("the first shadow comes late, and every shadow leaves in the end", () => {
  const state = roundWith([left]);
  pass(state, DIFFICULTY.medium.firstShadow - 0.5);
  expect(state.shadows).toEqual([]);
  pass(state, 1);
  expect(state.shadows).toHaveLength(1);
  state.shadowIn = 1000;
  pass(state, SHADOW.life);
  expect(state.shadows).toEqual([]);
});
