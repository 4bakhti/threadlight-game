import { expect, test } from "vitest";
import { ARENA, LIGHT, TICK_SECONDS } from "./config.ts";
import { moveLights } from "./movement.ts";
import { findPlayer, type GameState } from "./state.ts";
import { roundWith } from "./testing.ts";

function move(state: GameState, seconds: number) {
  for (let time = 0; time < seconds; time += TICK_SECONDS) moveLights(state, TICK_SECONDS);
}

test("a light speeds up smoothly and never beats its top speed", () => {
  const state = roundWith([{ x: 200, y: 300 }]);
  const light = findPlayer(state, "p0");
  light.input = { x: 1, y: 0 };
  move(state, TICK_SECONDS);
  expect(light.vx).toBeGreaterThan(0);
  expect(light.vx).toBeLessThan(LIGHT.speed / 2);
  move(state, 1);
  expect(light.vx).toBeGreaterThan(LIGHT.speed * 0.95);
  expect(light.vx).toBeLessThanOrEqual(LIGHT.speed);
  expect(light.y).toBe(300);
});

test("a light comes to a stop within half a second", () => {
  const state = roundWith([{ x: 200, y: 300 }]);
  const light = findPlayer(state, "p0");
  light.vx = LIGHT.speed;
  move(state, 0.5);
  expect(Math.abs(light.vx)).toBeLessThan(LIGHT.speed * 0.02);
});

test.each([
  [{ x: -1, y: 0 }, { x: LIGHT.radius }],
  [{ x: 1, y: 0 }, { x: ARENA.width - LIGHT.radius }],
  [{ x: 0, y: -1 }, { y: LIGHT.radius }],
  [{ x: 0, y: 1 }, { y: ARENA.ground - LIGHT.radius }],
])("a light pushed toward %j stays inside the arena", (input, edge) => {
  const state = roundWith([{ x: 640, y: 360 }]);
  const light = findPlayer(state, "p0");
  light.input = input;
  move(state, 5);
  expect(light).toMatchObject(edge);
});

test("a light that is out ignores its player", () => {
  const state = roundWith([{ x: 200, y: 300 }]);
  const light = findPlayer(state, "p0");
  Object.assign(light, { lit: false, input: { x: 1, y: 0 } });
  move(state, 1);
  expect(light.x).toBe(200);
});

test("the same inputs always give the same result", () => {
  const places = [0, 1].map(() => {
    const state = roundWith([{ x: 200, y: 300 }]);
    findPlayer(state, "p0").input = { x: 0.3, y: -0.7 };
    move(state, 1.5);
    return { ...findPlayer(state, "p0") };
  });
  expect(places[0]).toEqual(places[1]);
});
