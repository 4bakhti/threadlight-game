import { expect, test } from "vitest";
import { GOAL } from "./config.ts";
import { paint } from "./painting.ts";
import { parseProgress, progressOf } from "./progress.ts";
import { roundWith } from "./testing.ts";

function saved() {
  const state = roundWith([
    { x: 1, y: 1 },
    { x: 2, y: 2 },
  ]);
  paint(state, 3, 1);
  return progressOf(state);
}

test("progress survives being saved as text", () => {
  expect(parseProgress(JSON.parse(JSON.stringify(saved())))).toEqual(saved());
});

test.each([
  ["nothing", null],
  ["another number of levels", { ...saved(), levels: 10 }],
  ["an unknown difficulty", { ...saved(), difficulty: "constructor" }],
  ["an odd number of patches", { ...saved(), patches: 26 }],
  ["a level that is too short", { ...saved(), painted: Array(5).fill("01") }],
  ["other marks than 0 and 1", { ...saved(), painted: Array(5).fill("x".repeat(GOAL[2] ?? 0)) }],
  ["more levels reached than exist", { ...saved(), reached: 6 }],
])("%s is refused", (_, raw) => {
  expect(parseProgress(raw)).toBeNull();
});
