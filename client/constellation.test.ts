import { expect, test } from "vitest";
import { ARENA, GOAL } from "../shared/config.ts";
import { constellation } from "./constellation.ts";

test.each(Object.values(GOAL))("a goal of %i stars gives that many separate places", (goal) => {
  const places = constellation(goal);
  expect(places).toHaveLength(goal);
  for (const [index, place] of places.entries()) {
    expect(place.x).toBeGreaterThan(0);
    expect(place.x).toBeLessThan(ARENA.width);
    const next = places[(index + 1) % goal] ?? place;
    expect(Math.hypot(next.x - place.x, next.y - place.y)).toBeGreaterThan(10);
  }
});
