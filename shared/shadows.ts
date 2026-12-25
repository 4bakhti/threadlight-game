import { ARENA, GLOW, LIGHT, SHADOW } from "./config.ts";
import { tuningOf } from "./difficulty.ts";
import { distanceToSegment } from "./geometry.ts";
import { between, random } from "./random.ts";
import type { GameState, Player, Shadow, Vec } from "./state.ts";
import { breakThread, endsOf } from "./threads.ts";

function distance(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function sendShadow(state: GameState): void {
  const x = random(state) < 0.5 ? -SHADOW.radius : ARENA.width + SHADOW.radius;
  state.shadows.push({
    id: state.nextId++,
    x,
    y: between(state, 100, ARENA.ground - 160),
    life: SHADOW.life,
  });
}

/** Moves a shadow toward the nearest light that is still lit. */
function chase(state: GameState, shadow: Shadow, dt: number): void {
  const [target] = state.players
    .filter((player) => player.lit)
    .sort((one, other) => distance(shadow, one) - distance(shadow, other));
  if (!target) return;
  const away = distance(shadow, target);
  const share = away === 0 ? 0 : Math.min((SHADOW.speed * dt) / away, 1);
  shadow.x += (target.x - shadow.x) * share;
  shadow.y += (target.y - shadow.y) * share;
}

function dimOrRecover(state: GameState, player: Player, dt: number): void {
  const touched = state.shadows.some(
    (shadow) => distance(shadow, player) < SHADOW.radius + LIGHT.radius,
  );
  player.glow += (touched ? -SHADOW.dims : GLOW.recovers) * dt;
  player.glow = Math.min(Math.max(player.glow, 0), 1);
  if (player.glow > 0) return;
  player.lit = false;
  player.revive = 0;
  state.events.push({ kind: "out", x: player.x, y: player.y });
}

function reviveOrFade(state: GameState, player: Player, dt: number): void {
  const helped = state.players.some(
    (other) => other.lit && distance(other, player) <= GLOW.reviveDistance,
  );
  player.revive = Math.max(0, player.revive + (helped ? dt : -dt) / GLOW.reviveSeconds);
  if (player.revive < 1) return;
  Object.assign(player, { lit: true, glow: GLOW.afterRevive, revive: 0 });
  state.events.push({ kind: "revive", x: player.x, y: player.y });
}

/** Sends shadows, lets them chase lights and cut threads, and dims or relights the lights. */
export function updateShadows(state: GameState, dt: number): void {
  state.shadowIn -= dt;
  if (state.shadowIn <= 0) {
    sendShadow(state);
    state.shadowIn = tuningOf(state).shadowEvery;
  }

  for (const shadow of state.shadows) {
    shadow.life -= dt;
    chase(state, shadow, dt);
    for (const thread of state.threads) {
      if (!thread.connected) continue;
      if (distanceToSegment(shadow, ...endsOf(state, thread)) < SHADOW.radius)
        breakThread(state, thread, "cut", SHADOW.lock);
    }
  }
  state.shadows = state.shadows.filter((shadow) => shadow.life > 0);

  for (const player of state.players) {
    if (player.lit) dimOrRecover(state, player, dt);
    else reviveOrFade(state, player, dt);
  }
}
