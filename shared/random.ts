import type { GameState } from "./state.ts";

/** Next number from 0 up to 1. It uses the seed in the state (mulberry32), never Math.random(). */
export function random(state: GameState): number {
  state.random = (state.random + 0x6d2b79f5) >>> 0;
  let mixed = state.random;
  mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
}

export function between(state: GameState, low: number, high: number): number {
  return low + random(state) * (high - low);
}
