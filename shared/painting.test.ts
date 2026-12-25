import { describe, expect, test } from "vitest";
import { GOAL, STAR, TICK_SECONDS } from "./config.ts";
import { canPlay, clearPainting, finishPicture, holesIn, nextLevel, paint } from "./painting.ts";
import { type GameState, returnToLobby, startRound } from "./state.ts";
import { step } from "./step.ts";
import { playRound, playTogether, roundWith, run } from "./testing.ts";

const pair = () =>
  roundWith([
    { x: 500, y: 400 },
    { x: 800, y: 400 },
  ]);

/** Ends the level that is running, with these patches still missing. */
function endLevel(state: GameState, holes: number[]) {
  const all = holesIn(state, state.level);
  for (const patch of all) if (!holes.includes(patch)) paint(state, patch, 1);
  if (holes.length > 0) state.timeLeft = TICK_SECONDS / 2;
  step(state, TICK_SECONDS);
}

describe("painting", () => {
  test("a caught star paints its own patch", () => {
    const state = pair();
    expect(paint(state, 7, 1)).toEqual([7]);
    expect(holesIn(state, 0)).not.toContain(7);
    expect(state.collected).toBe(1);
  });

  test("a star whose patch is already painted fills the closest hole", () => {
    const state = pair();
    paint(state, 7, 1);
    expect(paint(state, 7, 1)).toEqual([6]);
  });

  test("a big star paints several patches, but never more than there are holes", () => {
    const state = pair();
    expect(paint(state, 0, STAR.big.worth)).toEqual([0, 1, 2, 3]);
    for (const patch of holesIn(state, 0).slice(1)) paint(state, patch, 1);
    expect(paint(state, 0, STAR.big.worth)).toHaveLength(1);
    expect(state.collected).toBe(state.goal);
  });

  test("falling stars carry different patches that are still missing", () => {
    const state = pair();
    paint(state, 0, 5);
    run(state, 15);
    const patches = state.stars.map((star) => star.patch);
    expect(patches.length).toBeGreaterThan(1);
    expect(new Set(patches).size).toBe(patches.length);
    for (const patch of patches) expect(holesIn(state, 0)).toContain(patch);
  });
});

describe("levels", () => {
  test("a level is won without holes, and the next one starts empty", () => {
    const state = pair();
    endLevel(state, []);
    expect(state).toMatchObject({ phase: "won", reached: 1 });
    startRound(state, 2);
    expect(state).toMatchObject({ level: 1, collected: 0, goal: GOAL[2] });
  });

  test("a crew can move on with holes and fill only those later", () => {
    const state = pair();
    endLevel(state, [3, 9]);
    expect(state).toMatchObject({ phase: "lost", reached: 1 });
    startRound(state, 2, 1);
    endLevel(state, []);
    startRound(state, 3, 0);
    expect(state.collected).toBe(state.goal - 2);
    expect(holesIn(state, 0)).toEqual([3, 9]);
    paint(state, 3, 1);
    paint(state, 9, 1);
    step(state, TICK_SECONDS);
    expect(state).toMatchObject({ phase: "won", level: 0, reached: 2 });
    expect(nextLevel(state)).toBe(2);
  });

  test("only new levels in order and levels with holes can be played", () => {
    const state = pair();
    endLevel(state, []);
    startRound(state, 2);
    endLevel(state, [0]);
    expect([0, 1, 2, 3, -1, 0.5, "1", null].map((level) => canPlay(state, level))).toEqual([
      false,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  test("the whole picture shows after the last level, even with holes", () => {
    const state = pair();
    for (let level = 0; level < state.levels; level++) {
      if (level > 0) startRound(state, level);
      endLevel(state, level === 1 ? [4] : []);
      if (level < state.levels - 1) {
        finishPicture(state);
        expect(state.phase).not.toBe("finished");
      }
    }
    expect(nextLevel(state)).toBe(1);
    finishPicture(state);
    expect(state.phase).toBe("finished");
  });

  test("the lobby keeps the picture until it is cleared", () => {
    const state = pair();
    endLevel(state, []);
    returnToLobby(state);
    expect(state).toMatchObject({ phase: "lobby", reached: 1 });
    clearPainting(state);
    startRound(state, 1);
    expect(state).toMatchObject({ level: 0, collected: 0, reached: 0 });
  });

  test("a pair that plays well can finish a whole picture", () => {
    const state = pair();
    for (let round = 0; round < 15 && nextLevel(state) !== null; round++) {
      startRound(state, round + 1);
      playRound(state, playTogether);
    }
    expect(state.painted.join("")).not.toContain("0");
  });
});
