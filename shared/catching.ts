import { LIGHT, STAR } from "./config.ts";
import { distanceBetweenSegments } from "./geometry.ts";
import type { GameState, Star, Vec } from "./state.ts";
import { endsOf } from "./threads.ts";

/** The part of a thread that is visible between two lights, or null when the lights touch. */
function openThread(a: Vec, b: Vec): [Vec, Vec] | null {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length <= LIGHT.radius * 2) return null;
  const x = ((b.x - a.x) / length) * LIGHT.radius;
  const y = ((b.y - a.y) / length) * LIGHT.radius;
  return [
    { x: a.x + x, y: a.y + y },
    { x: b.x - x, y: b.y - y },
  ];
}

function touchesThread(state: GameState, star: Star): boolean {
  const before = { x: star.px, y: star.py };
  return state.threads.some((thread) => {
    if (!thread.connected) return false;
    const open = openThread(...endsOf(state, thread));
    return open !== null && distanceBetweenSegments(before, star, ...open) <= STAR.small.radius;
  });
}

/** Collects small stars that touch a connected thread. Touching a light alone does nothing. */
export function catchStars(state: GameState): void {
  state.stars = state.stars.filter((star) => {
    if (star.kind !== "small" || !touchesThread(state, star)) return true;
    state.collected += STAR.small.worth;
    state.events.push({ kind: "catch", x: star.x, y: star.y });
    return false;
  });
}
