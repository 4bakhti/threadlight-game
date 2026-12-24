import { catchStars } from "./catching.ts";
import { moveLights } from "./movement.ts";
import { decideOutcome } from "./outcome.ts";
import { updateShadows } from "./shadows.ts";
import { updateStars } from "./stars.ts";
import type { GameState } from "./state.ts";
import { updateThreads } from "./threads.ts";

/** Advances the round by `dt` seconds. This is the only function that changes a running round. */
export function step(state: GameState, dt: number): void {
  state.events = [];
  if (state.phase !== "playing") return;
  moveLights(state, dt);
  updateThreads(state, dt);
  updateShadows(state, dt);
  updateStars(state, dt);
  catchStars(state);
  decideOutcome(state, dt);
}
