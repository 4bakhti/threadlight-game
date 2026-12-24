import type { GameState } from "./state.ts";

export type Difficulty = "easy" | "medium" | "hard";

/** Everything that makes one level harder than another. */
export interface Tuning {
  /** Length of a level in seconds. */
  seconds: number;
  /** Multiplies the speed of falling stars. */
  starSpeed: number;
  /** Seconds before the first shadow, and between shadows. */
  firstShadow: number;
  shadowEvery: number;
  /** A connected thread snaps beyond this length. */
  snap: number;
}

export const DIFFICULTY: Record<Difficulty, Tuning> = {
  easy: { seconds: 120, starSpeed: 0.8, firstShadow: 40, shadowEvery: 35, snap: 640 },
  medium: { seconds: 105, starSpeed: 1, firstShadow: 20, shadowEvery: 20, snap: 560 },
  // Shadows stay for 13 seconds, so late levels on hard sometimes have two.
  hard: { seconds: 95, starSpeed: 1.2, firstShadow: 15, shadowEvery: 15, snap: 490 },
};

/** The last level has stars this much faster and shadows this much closer together. */
const RAMP = 0.25;

/** The tuning of a level. Later levels are slightly harder than the first. */
export function tuningOf(state: Pick<GameState, "difficulty" | "level" | "levels">): Tuning {
  const base = DIFFICULTY[state.difficulty];
  const progress = state.levels > 1 ? state.level / (state.levels - 1) : 0;
  return {
    ...base,
    starSpeed: base.starSpeed * (1 + RAMP * progress),
    shadowEvery: base.shadowEvery / (1 + RAMP * progress),
  };
}
