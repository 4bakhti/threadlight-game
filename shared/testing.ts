import { TICK_SECONDS } from "./config.ts";
import { addPlayer, createState, type GameState, startRound, type Vec } from "./state.ts";
import { step } from "./step.ts";

/** Test helper: a running round with one player at each place, named p0, p1 and so on. */
export function roundWith(places: Vec[], seed = 1): GameState {
  const state = createState();
  for (const index of places.keys()) addPlayer(state, `p${index}`, `Player ${index}`);
  startRound(state, seed);
  for (const [index, place] of places.entries()) Object.assign(state.players[index] ?? {}, place);
  return state;
}

/** Test helper: runs whole steps for about this many seconds of game time. */
export function run(state: GameState, seconds: number): void {
  for (let tick = 0; tick < Math.round(seconds / TICK_SECONDS); tick++) step(state, TICK_SECONDS);
}
