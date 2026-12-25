import { expect, test } from "vitest";
import { GOAL, MAX_PLAYERS, ROUND_SECONDS } from "./config.ts";
import { addPlayer, createState, removePlayer, startRound } from "./state.ts";

function crewOf(count: number) {
  const state = createState();
  for (let index = 0; index < count; index++) addPlayer(state, `p${index}`, `Player ${index}`);
  return state;
}

test("a crew has room for four players and refuses a fifth", () => {
  const state = crewOf(MAX_PLAYERS);
  expect(state.players.map((player) => player.seat)).toEqual([0, 1, 2, 3]);
  expect(addPlayer(state, "late", "Late")).toBeNull();
});

test("a new player takes the seat that became free", () => {
  const state = crewOf(3);
  removePlayer(state, "p1");
  expect(addPlayer(state, "new", "New")?.seat).toBe(1);
});

test.each([
  [2, 1],
  [3, 3],
  [4, 6],
])("a round with %i players has %i threads, one for every pair", (players, threads) => {
  const state = crewOf(players);
  startRound(state, 1);
  expect(state.phase).toBe("playing");
  expect(state.goal).toBe(GOAL[players]);
  expect(state.threads).toHaveLength(threads);
});

test("starting again clears the last round but keeps the crew", () => {
  const state = crewOf(2);
  startRound(state, 1);
  Object.assign(state, { phase: "lost", lostBecause: "dawn", collected: 7, timeLeft: 0 });
  startRound(state, 2);
  expect(state).toMatchObject({ phase: "playing", lostBecause: null, collected: 0 });
  expect(state.timeLeft).toBe(ROUND_SECONDS);
  expect(state.players.map((player) => player.id)).toEqual(["p0", "p1"]);
});

test("a player who leaves takes their threads along", () => {
  const state = crewOf(3);
  startRound(state, 1);
  removePlayer(state, "p0");
  expect(state.threads).toEqual([expect.objectContaining({ a: "p1", b: "p2" })]);
});
