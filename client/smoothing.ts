import type { GameState, Vec } from "../shared/state.ts";

/**
 * How far behind the newest snapshot the game is drawn, in seconds. It hides uneven arrival: the
 * free server sends 30 snapshots per second, but with gaps of up to 0.1 seconds.
 */
export const DELAY = 0.12;
const KEEP = 12;

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/** Moves every item of `to` back toward where the matching item of `from` was. */
function blend<T extends Vec & { id: string | number }>(from: T[], to: T[], share: number): T[] {
  return to.map((item) => {
    const before = from.find((candidate) => candidate.id === item.id);
    if (!before) return item;
    return { ...item, x: mix(before.x, item.x, share), y: mix(before.y, item.y, share) };
  });
}

/** Turns snapshots that arrive 30 times per second, unevenly, into smooth movement. */
export class Smoother {
  private snapshots: { time: number; state: GameState }[] = [];
  /** Difference between the clock of this browser and the time in the round. */
  private offset = 0;

  push(state: GameState, now: number): void {
    const time = -state.timeLeft;
    const last = this.snapshots.at(-1);
    if (!last || time < last.time) {
      this.snapshots = [];
      this.offset = now - time;
    } else {
      this.offset = mix(this.offset, now - time, 0.1);
    }
    this.snapshots.push({ time, state });
    if (this.snapshots.length > KEEP) this.snapshots.shift();
  }

  /** The round as it should look at this moment, or null before the first snapshot. */
  at(now: number): GameState | null {
    const newest = this.snapshots.at(-1);
    if (!newest) return null;
    const time = now - this.offset - DELAY;
    const next = this.snapshots.findIndex((snapshot) => snapshot.time > time);
    const after = this.snapshots[next];
    const before = this.snapshots[next - 1];
    if (next === 0 && after) return after.state;
    if (!after || !before) return newest.state;
    const share = (time - before.time) / (after.time - before.time);
    return {
      ...after.state,
      players: blend(before.state.players, after.state.players, share),
      stars: blend(before.state.stars, after.state.stars, share),
      shadows: blend(before.state.shadows, after.state.shadows, share),
    };
  }
}
