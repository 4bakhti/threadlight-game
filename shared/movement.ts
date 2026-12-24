import { ARENA, LIGHT } from "./config.ts";
import type { GameState } from "./state.ts";

/** Moves every light toward the speed its player asks for. A light that is out drifts to a stop. */
export function moveLights(state: GameState, dt: number): void {
  const blend = 1 - Math.exp(-LIGHT.response * dt);
  for (const player of state.players) {
    const speed = player.lit ? LIGHT.speed : 0;
    player.vx += (player.input.x * speed - player.vx) * blend;
    player.vy += (player.input.y * speed - player.vy) * blend;

    const x = player.x + player.vx * dt;
    const y = player.y + player.vy * dt;
    player.x = Math.min(Math.max(x, LIGHT.radius), ARENA.width - LIGHT.radius);
    player.y = Math.min(Math.max(y, LIGHT.radius), ARENA.ground - LIGHT.radius);
    if (player.x !== x) player.vx = 0;
    if (player.y !== y) player.vy = 0;
  }
}
