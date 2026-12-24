import { TICK_SECONDS } from "./config.ts";
import { addPlayer, createState, type GameState, startRound, type Vec } from "./state.ts";
import { step } from "./step.ts";

/** Test helper: a running round with one player at each place, named p0, p1 and so on. */
export function roundWith(places: Vec[], seed = 1): GameState {
  const state = createState();
  for (const index of places.keys()) addPlayer(state, `p${index}`, `Player ${index}`);
  startRound(state, seed);
  for (const [index, place] of places.entries()) Object.assign(state.players[index] ?? {}, place);
  return state;
}

/** Test helper: runs whole steps for about this many seconds of game time. */
export function run(state: GameState, seconds: number): void {
  for (let tick = 0; tick < Math.round(seconds / TICK_SECONDS); tick++) step(state, TICK_SECONDS);
}

/**
 * Test helper: steers a pair like careful players: rescue a light that is out, back away from a shadow, and
 * otherwise hold the thread under the lowest star.
 */
export function playTogether(state: GameState) {
  const [star] = state.stars.filter((one) => one.y < 560).sort((a, b) => b.y - a.y);
  for (const [index, player] of state.players.entries()) {
    const out = state.players.find((other) => !other.lit);
    const threat = state.shadows.find(
      (shadow) => Math.hypot(shadow.x - player.x, shadow.y - player.y) < 130,
    );
    let aim = star ? { x: star.x + (index ? 130 : -130), y: Math.min(star.y + 60, 600) } : player;
    if (out) aim = out;
    if (threat) aim = { x: 2 * player.x - threat.x, y: 2 * player.y - threat.y };
    const dx = aim.x - player.x;
    const dy = aim.y - player.y;
    const scale = Math.max(Math.hypot(dx, dy), 40);
    player.input = { x: dx / scale, y: dy / scale };
  }
}

/** Test helper: plays a running round to its end. `steer` sets the inputs before every step. */
export function playRound(state: GameState, steer: (state: GameState) => void): GameState {
  const steps = Math.ceil(state.seconds / TICK_SECONDS) + 1;
  for (let tick = 0; tick < steps && state.phase === "playing"; tick++) {
    steer(state);
    step(state, TICK_SECONDS);
  }
  return state;
}
