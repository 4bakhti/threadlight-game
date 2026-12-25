import type { EventKind, GameState } from "../shared/state.ts";

export type CueKind = Exclude<EventKind, "miss"> | "start" | "tick" | "won" | "lost" | "finished";

/** One sound to play now. `pitch` multiplies the frequency of its notes. */
export interface Cue {
  kind: CueKind;
  pitch: number;
}

/** One tone of a sound. Times are in seconds, and `to` lets it glide to another frequency. */
export interface Note {
  frequency: number;
  to?: number;
  at: number;
  lasts: number;
  volume: number;
  wave: OscillatorType;
}

const bell = (frequency: number, at: number, lasts = 0.35, volume = 0.5): Note => ({
  frequency,
  at,
  lasts,
  volume,
  wave: "sine",
});

/** Good news is high and clear, bad news is low and falls. */
export const NOTES: Record<CueKind, Note[]> = {
  catch: [bell(523, 0), bell(1046, 0, 0.25, 0.15)],
  trap: [bell(523, 0), bell(659, 0.07), bell(784, 0.14), bell(1046, 0.21, 0.5)],
  snap: [{ frequency: 330, to: 110, at: 0, lasts: 0.25, volume: 0.35, wave: "triangle" }],
  cut: [{ frequency: 880, to: 220, at: 0, lasts: 0.18, volume: 0.3, wave: "sawtooth" }],
  out: [
    { frequency: 294, to: 233, at: 0, lasts: 0.3, volume: 0.5, wave: "triangle" },
    { frequency: 220, to: 110, at: 0.25, lasts: 0.6, volume: 0.5, wave: "triangle" },
  ],
  revive: [bell(392, 0), bell(587, 0.1), bell(784, 0.2, 0.5)],
  start: [bell(392, 0), bell(523, 0.15), bell(784, 0.3, 0.6)],
  tick: [{ frequency: 740, at: 0, lasts: 0.06, volume: 0.25, wave: "triangle" }],
  won: [523, 659, 784, 1046, 1318].map((frequency, index) => bell(frequency, index * 0.12, 0.7)),
  lost: [440, 349, 294, 220].map((frequency, index) => bell(frequency, index * 0.2, 0.7)),
  finished: [392, 523, 659, 784, 1046, 1568].map((frequency, index) =>
    bell(frequency, index * 0.16, 1.2),
  ),
};

/** Two octaves without a note that clashes with another, because stars are often caught together. */
const CLIMB = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3];
const LAST_SECONDS = 10;

/** Which sounds belong to a new snapshot. `previous` is the one before, or null after joining. */
export function cuesFor(state: GameState, previous: GameState | null): Cue[] {
  if (!previous) return [];
  const isNewPhase = state.phase !== previous.phase;
  // The server also sends the same moment again, for example when a player loses the connection.
  if (!isNewPhase && state.timeLeft === previous.timeLeft) return [];

  const kinds = new Set<CueKind>();
  for (const { kind } of state.events) if (kind !== "miss") kinds.add(kind);
  if (state.phase === "playing") {
    const seconds = Math.ceil(state.timeLeft);
    if (isNewPhase) kinds.add("start");
    else if (seconds > 0 && seconds <= LAST_SECONDS && seconds < Math.ceil(previous.timeLeft))
      kinds.add("tick");
  } else if (isNewPhase && state.phase !== "lobby") {
    kinds.add(state.phase);
  }

  const share = state.goal > 0 ? Math.min(state.collected / state.goal, 1) : 0;
  const climb = CLIMB[Math.round(share * (CLIMB.length - 1))] ?? 1;
  return [...kinds].map((kind) => ({ kind, pitch: kind === "catch" ? climb : 1 }));
}
