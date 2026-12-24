import { describe, expect, test } from "vitest";
import { TICK_SECONDS } from "./config.ts";
import { decideOutcome } from "./outcome.ts";
import { step } from "./step.ts";
import { playRound, playTogether, roundWith, run } from "./testing.ts";

const places = [
  { x: 500, y: 400 },
  { x: 800, y: 400 },
];

describe("the end of a round", () => {
  test("the crew wins when the constellation is complete", () => {
    const state = roundWith(places);
    state.collected = state.goal;
    decideOutcome(state, TICK_SECONDS);
    expect(state.phase).toBe("won");
  });

  test("one star short is not enough", () => {
    const state = roundWith(places);
    state.collected = state.goal - 1;
    decideOutcome(state, TICK_SECONDS);
    expect(state.phase).toBe("playing");
  });

  test("the crew loses at dawn", () => {
    const state = roundWith(places);
    state.timeLeft = TICK_SECONDS / 2;
    decideOutcome(state, TICK_SECONDS);
    expect(state).toMatchObject({ phase: "lost", lostBecause: "dawn", timeLeft: 0 });
  });

  test("the crew loses when every light is out, but not before", () => {
    const state = roundWith(places);
    const [first, second] = state.players;
    if (first) first.lit = false;
    decideOutcome(state, TICK_SECONDS);
    expect(state.phase).toBe("playing");
    if (second) second.lit = false;
    decideOutcome(state, TICK_SECONDS);
    expect(state).toMatchObject({ phase: "lost", lostBecause: "dark" });
  });

  test("completing the constellation on the last step is a win", () => {
    const state = roundWith(places);
    Object.assign(state, { timeLeft: TICK_SECONDS / 2, collected: state.goal });
    decideOutcome(state, TICK_SECONDS);
    expect(state).toMatchObject({ phase: "won", lostBecause: null });
  });

  test("nothing changes after the round has ended", () => {
    const state = roundWith(places);
    state.collected = state.goal;
    step(state, TICK_SECONDS);
    const ended = structuredClone(state);
    run(state, 2);
    expect(state).toEqual({ ...ended, events: [] });
  });
});

const seeds = Array.from({ length: 12 }, (_, index) => index + 1);

test("two players who work together can win", () => {
  const won = seeds.filter(
    (seed) => playRound(roundWith(places, seed), playTogether).phase === "won",
  );
  expect(won.length).toBeGreaterThan(seeds.length / 2);
});

test("two players who do nothing lose", () => {
  for (const seed of seeds) expect(playRound(roundWith(places, seed), () => {}).phase).toBe("lost");
});
