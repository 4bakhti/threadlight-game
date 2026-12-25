import { describe, expect, test } from "vitest";
import { ROUND_SECONDS, TICK_SECONDS } from "./config.ts";
import { decideOutcome } from "./outcome.ts";
import type { GameState } from "./state.ts";
import { step } from "./step.ts";
import { roundWith, run } from "./testing.ts";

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

/**
 * Steers a pair like careful players: rescue a light that is out, back away from a shadow, and
 * otherwise hold the thread under the lowest star.
 */
function playTogether(state: GameState) {
  const [star] = state.stars.filter((one) => one.y < 560).sort((a, b) => b.y - a.y);
  for (const [index, player] of state.players.entries()) {
    const out = state.players.find((other) => !other.lit);
    const threat = state.shadows.find(
      (shadow) => Math.hypot(shadow.x - player.x, shadow.y - player.y) < 130,
    );
    let aim = star ? { x: star.x + (index ? 130 : -130), y: Math.min(star.y + 60, 600) } : player;
    if (out) aim = out;
    if (threat) aim = { x: 2 * player.x - threat.x, y: 2 * player.y - threat.y };
    const dx = aim.x - player.x;
    const dy = aim.y - player.y;
    const scale = Math.max(Math.hypot(dx, dy), 40);
    player.input = { x: dx / scale, y: dy / scale };
  }
}

function playRound(seed: number, steer: (state: GameState) => void) {
  const state = roundWith(places, seed);
  for (let time = 0; time <= ROUND_SECONDS + 1 && state.phase === "playing"; time += TICK_SECONDS) {
    steer(state);
    step(state, TICK_SECONDS);
  }
  return state;
}

const seeds = Array.from({ length: 12 }, (_, index) => index + 1);

test("two players who work together can win", () => {
  const won = seeds.filter((seed) => playRound(seed, playTogether).phase === "won");
  expect(won.length).toBeGreaterThan(seeds.length / 2);
});

test("two players who do nothing lose", () => {
  for (const seed of seeds) expect(playRound(seed, () => {}).phase).toBe("lost");
});
