import { ARENA, STAR } from "./config.ts";
import { between } from "./random.ts";
import type { GameState, Star } from "./state.ts";

function dropStar(state: GameState, kind: Star["kind"]): void {
  const { radius, minSpeed, maxSpeed } = STAR[kind];
  const x = between(state, STAR.margin, ARENA.width - STAR.margin);
  const y = -radius;
  state.stars.push({
    id: state.nextId++,
    kind,
    x,
    y,
    px: x,
    py: y,
    vx: between(state, -STAR.drift, STAR.drift),
    vy: between(state, minSpeed, maxSpeed),
  });
}

/** Seconds until the next star, varied so that the rhythm is hard to predict. */
function pause(state: GameState, kind: Star["kind"]): number {
  return STAR[kind].every * between(state, 0.6, 1.4);
}

/** Drops new stars, moves the falling ones, and removes those that reach the ground. */
export function updateStars(state: GameState, dt: number): void {
  state.smallStarIn -= dt;
  if (state.smallStarIn <= 0) {
    dropStar(state, "small");
    state.smallStarIn = pause(state, "small");
  }

  for (const star of state.stars) {
    star.px = star.x;
    star.py = star.y;
    star.x += star.vx * dt;
    star.y += star.vy * dt;
    if (star.x < STAR.small.radius || star.x > ARENA.width - STAR.small.radius) star.vx *= -1;
  }

  state.stars = state.stars.filter((star) => {
    if (star.y < ARENA.ground) return true;
    state.missed += 1;
    state.events.push({ kind: "miss", x: star.x, y: ARENA.ground });
    return false;
  });
}
