import { random } from "./random.ts";
import type { GameState } from "./state.ts";

type Painted = Pick<GameState, "painted" | "reached">;

const HOLE = "0";
const PAINTED = "1";

/** Patches of a level that no star has painted yet. */
export function holesIn(state: Pick<GameState, "painted">, level: number): number[] {
  return [...(state.painted[level] ?? "")].flatMap((mark, patch) => (mark === HOLE ? [patch] : []));
}

export function startPainting(state: GameState, patches: number): void {
  state.patches = patches;
  state.reached = 0;
  state.painted = Array.from({ length: state.levels }, () => HOLE.repeat(patches));
}

/** Forgets the picture's progress, for example because the host chose another picture. */
export function clearPainting(state: GameState): void {
  Object.assign(state, { patches: 0, reached: 0, level: 0, painted: [] });
}

/** A crew can play the next new level, and every earlier level that still has holes. */
export function canPlay(state: Painted, level: unknown): level is number {
  if (!Number.isInteger(level)) return false;
  const index = level as number;
  return index >= 0 && index <= state.reached && holesIn(state, index).length > 0;
}

/** The level a crew should play next: a new one, or else the first with holes. */
export function nextLevel(state: Painted): number | null {
  if (canPlay(state, state.reached)) return state.reached;
  const level = state.painted.findIndex((_, index) => holesIn(state, index).length > 0);
  return level === -1 ? null : level;
}

/** Chooses the patch a new star carries. Falling stars carry different patches if possible. */
export function pickPatch(state: GameState): number {
  const holes = holesIn(state, state.level);
  const falling = new Set(state.stars.map((star) => star.patch));
  const free = holes.filter((patch) => !falling.has(patch));
  const choice = free.length > 0 ? free : holes;
  return choice[Math.floor(random(state) * choice.length)] ?? 0;
}

/** Paints a patch, and the holes closest to it when a star is worth more. Returns what it painted. */
export function paint(state: GameState, patch: number, worth: number): number[] {
  const painted = holesIn(state, state.level)
    .sort((one, other) => Math.abs(one - patch) - Math.abs(other - patch))
    .slice(0, worth);
  const marks = [...(state.painted[state.level] ?? "")];
  for (const index of painted) marks[index] = PAINTED;
  state.painted[state.level] = marks.join("");
  state.collected += painted.length;
  return painted;
}

/** Shows the whole picture, once every level was played. Holes are allowed. */
export function finishPicture(state: GameState): void {
  const paused = state.phase === "won" || state.phase === "lost";
  if (paused && state.reached >= state.levels) state.phase = "finished";
}
