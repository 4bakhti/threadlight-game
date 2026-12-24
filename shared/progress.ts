import { GOAL, LEVELS } from "./config.ts";
import { DIFFICULTY, type Difficulty } from "./difficulty.ts";
import type { GameState } from "./state.ts";

/** What a crew needs to go on with an unfinished picture another day. */
export type Progress = Pick<GameState, "difficulty" | "levels" | "patches" | "painted" | "reached">;

export function progressOf(state: GameState): Progress {
  const { difficulty, levels, patches, painted, reached } = state;
  return { difficulty, levels, patches, painted, reached };
}

/** Turns untrusted progress into something the rules can continue, or null if it makes no sense. */
export function parseProgress(raw: unknown): Progress | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { difficulty, levels, patches, painted, reached } = raw as Record<string, unknown>;
  if (typeof difficulty !== "string" || !Object.hasOwn(DIFFICULTY, difficulty)) return null;
  if (typeof levels !== "number" || !LEVELS.includes(levels)) return null;
  if (typeof patches !== "number" || !Object.values(GOAL).includes(patches)) return null;
  if (typeof reached !== "number" || !Number.isInteger(reached)) return null;
  if (reached < 0 || reached > levels) return null;
  if (!Array.isArray(painted) || painted.length !== levels) return null;
  const isLevel = (marks: unknown) =>
    typeof marks === "string" && marks.length === patches && /^[01]+$/.test(marks);
  if (!painted.every(isLevel)) return null;
  return { difficulty: difficulty as Difficulty, levels, patches, painted: [...painted], reached };
}
