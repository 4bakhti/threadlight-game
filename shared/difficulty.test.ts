import { expect, test } from "vitest";
import { SHADOW, TICK_SECONDS } from "./config.ts";
import { DIFFICULTY, type Difficulty, tuningOf } from "./difficulty.ts";
import { addPlayer, createState, startRound } from "./state.ts";
import { playRound, playTogether } from "./testing.ts";
import { updateThreads } from "./threads.ts";

function round(difficulty: Difficulty, seed: number) {
  const state = createState();
  state.difficulty = difficulty;
  addPlayer(state, "p0", "Ada");
  addPlayer(state, "p1", "Grace");
  startRound(state, seed);
  return state;
}

function wins(difficulty: Difficulty): number {
  const seeds = Array.from({ length: 20 }, (_, index) => index + 1);
  return seeds.filter((seed) => playRound(round(difficulty, seed), playTogether).phase === "won")
    .length;
}

test("a careful pair nearly always wins on easy, and wins less often on hard", () => {
  const [easy, hard] = [wins("easy"), wins("hard")];
  expect(easy).toBeGreaterThanOrEqual(17);
  expect(hard).toBeGreaterThan(0);
  expect(hard).toBeLessThan(easy);
});

test("the difficulty sets the length of the round and survives a new round", () => {
  const state = round("hard", 1);
  expect(state.timeLeft).toBe(DIFFICULTY.hard.seconds);
  startRound(state, 2);
  expect(state.difficulty).toBe("hard");
});

test("a thread stretches further on easy than on hard", () => {
  const length = (DIFFICULTY.easy.snap + DIFFICULTY.hard.snap) / 2;
  const holds = (["easy", "hard"] as const).map((difficulty) => {
    const state = round(difficulty, 1);
    const [thread] = state.threads;
    if (thread) thread.connected = true;
    Object.assign(state.players[0] ?? {}, { x: 100, y: 300 });
    Object.assign(state.players[1] ?? {}, { x: 100 + length, y: 300 });
    updateThreads(state, TICK_SECONDS);
    return thread?.connected;
  });
  expect(holds).toEqual([true, false]);
});

test("the last level is harder than the first, and two shadows can meet there on hard", () => {
  const first = tuningOf({ difficulty: "hard", level: 0, levels: 10 });
  const last = tuningOf({ difficulty: "hard", level: 9, levels: 10 });
  expect(first).toEqual(DIFFICULTY.hard);
  expect(last.starSpeed).toBeGreaterThan(first.starSpeed);
  expect(last.shadowEvery).toBeLessThan(SHADOW.life);
});

test("a picture with one level uses the plain difficulty", () => {
  expect(tuningOf({ difficulty: "easy", level: 0, levels: 1 })).toEqual(DIFFICULTY.easy);
});
