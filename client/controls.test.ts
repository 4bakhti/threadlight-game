import { expect, test } from "vitest";
import { directionOfKeys, directionTo } from "./controls.ts";

test("arrows and WASD give the same directions", () => {
  expect(directionOfKeys(["ArrowLeft"])).toEqual({ x: -1, y: 0 });
  expect(directionOfKeys(["KeyA"])).toEqual({ x: -1, y: 0 });
  expect(directionOfKeys(["KeyA", "ArrowLeft"])).toEqual({ x: -1, y: 0 });
});

test("no keys, or opposite keys, mean standing still", () => {
  expect(directionOfKeys([])).toEqual({ x: 0, y: 0 });
  expect(directionOfKeys(["KeyA", "KeyD"])).toEqual({ x: 0, y: 0 });
});

test("a diagonal is not faster than a straight line", () => {
  const { x, y } = directionOfKeys(["KeyW", "KeyD"]);
  expect(Math.hypot(x, y)).toBeCloseTo(1);
});

test("a light flies to the pointer, slows down close by and then rests", () => {
  const light = { x: 100, y: 100 };
  expect(directionTo(light, { x: 600, y: 100 })).toEqual({ x: 1, y: 0 });
  expect(directionTo(light, { x: 145, y: 100 }).x).toBeCloseTo(0.5);
  expect(directionTo(light, { x: 103, y: 100 })).toEqual({ x: 0, y: 0 });
});
