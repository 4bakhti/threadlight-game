import { THREAD } from "./config.ts";
import { tuningOf } from "./difficulty.ts";
import { findPlayer, type GameState, type Player, type Thread } from "./state.ts";

export function endsOf(state: GameState, thread: Thread): [Player, Player] {
  return [findPlayer(state, thread.a), findPlayer(state, thread.b)];
}

/** Breaks a thread and reports where. `lock` keeps it from connecting again for a while. */
export function breakThread(
  state: GameState,
  thread: Thread,
  kind: "snap" | "cut",
  lock: number,
): void {
  const [a, b] = endsOf(state, thread);
  thread.connected = false;
  thread.lock = lock;
  state.events.push({ kind, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
}

/** Connects lights that are close, and snaps threads that are stretched too far. */
export function updateThreads(state: GameState, dt: number): void {
  const { snap } = tuningOf(state);
  for (const thread of state.threads) {
    const [a, b] = endsOf(state, thread);
    const length = Math.hypot(a.x - b.x, a.y - b.y);
    thread.lock = Math.max(0, thread.lock - dt);
    thread.strain = length / snap;

    if (!a.lit || !b.lit) thread.connected = false;
    else if (thread.connected && length > snap) breakThread(state, thread, "snap", 0);
    else if (length <= THREAD.connect && thread.lock === 0) thread.connected = true;
  }
}
