import { MIN_PLAYERS } from "../shared/config.ts";
import type { GameState } from "../shared/state.ts";

export function lobbyHint(state: GameState, me: string): string {
  if (state.players.length < MIN_PLAYERS) return "Invite a friend. It takes two to hold a thread.";
  if (state.host === me) return "Everyone here? Then start.";
  const host = state.players.find((player) => player.id === state.host);
  return `${host?.name ?? "The host"} starts the round.`;
}

/** What the start button does. `next` is the level the crew would play. */
export function startLabel(state: GameState, next: number | null): string {
  const isRunning = state.patches > 0 && next !== null;
  return isRunning ? `Continue with level ${next + 1} of ${state.levels}` : "Start";
}

/** Seconds as a clock, such as 1:24. It shows 0:01 until the time is really over. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function endMessage(state: GameState): { title: string; text: string } {
  if (state.phase === "won") {
    const left = Math.round(state.timeLeft);
    return {
      title: "Constellation complete!",
      text: `Your crew did it with ${left} ${left === 1 ? "second" : "seconds"} left.`,
    };
  }
  const caught = `You caught ${state.collected} of ${state.goal} stars together.`;
  return state.lostBecause === "dark"
    ? { title: "All lights are out", text: `${caught} Stay away from the shadows next time.` }
    : { title: "Dawn has come", text: `${caught} Try to stay closer to each other.` };
}
