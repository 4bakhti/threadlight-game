import { LIGHT, STAR } from "./config.ts";
import { distanceBetweenSegments, insideTriangle } from "./geometry.ts";
import { paint } from "./painting.ts";
import type { GameState, Player, Star, Vec } from "./state.ts";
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

/** Every group of three lights whose three threads are all connected. */
export function closedTriangles(state: GameState): [Player, Player, Player][] {
  const linked = (one: Player, other: Player) =>
    state.threads.some(
      ({ a, b, connected }) =>
        connected && ((a === one.id && b === other.id) || (a === other.id && b === one.id)),
    );
  const triangles: [Player, Player, Player][] = [];
  for (const [i, a] of state.players.entries())
    for (const [j, b] of state.players.entries())
      for (const [k, c] of state.players.entries())
        if (i < j && j < k && linked(a, b) && linked(b, c) && linked(a, c))
          triangles.push([a, b, c]);
  return triangles;
}

/**
 * Collects small stars that touch a connected thread, and big stars that are inside a closed
 * triangle. Touching a light alone does nothing.
 */
export function catchStars(state: GameState): void {
  const triangles = closedTriangles(state);
  state.stars = state.stars.filter((star) => {
    const caught =
      star.kind === "small"
        ? touchesThread(state, star)
        : triangles.some((corners) => insideTriangle(star, ...corners));
    if (!caught) return true;
    const patches = paint(state, star.patch, STAR[star.kind].worth);
    const kind = star.kind === "small" ? "catch" : "trap";
    state.events.push({ kind, x: star.x, y: star.y, patches });
    return false;
  });
}
