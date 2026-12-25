import type { GameState } from "./state.ts";

/** Ends the round for the whole crew. Winning on the very last step still counts as a win. */
export function decideOutcome(state: GameState, dt: number): void {
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.collected >= state.goal) {
    state.phase = "won";
  } else if (state.players.every((player) => !player.lit)) {
    state.phase = "lost";
    state.lostBecause = "dark";
  } else if (state.timeLeft === 0) {
    state.phase = "lost";
    state.lostBecause = "dawn";
  }
  if (state.phase !== "playing") state.reached = Math.max(state.reached, state.level + 1);
}
