import { expect, test } from "vitest";
import { ARENA } from "./config.ts";

test("the arena is a landscape area with a positive size", () => {
  expect(ARENA.height).toBeGreaterThan(0);
  expect(ARENA.width).toBeGreaterThan(ARENA.height);
});
