import type { Vec } from "./state.ts";

/** The name of the room type on the server. */
export const ROOM = "crew";

/** Everything a client may send. Clients never send state. */
export const MESSAGE = { hello: "hello", input: "input", start: "start", again: "again" } as const;
/** What the server sends: the whole game state, after a change and in reply to `hello`. */
export const SNAPSHOT = "snapshot";

const MAX_NAME = 14;

/** Turns an untrusted input message into a direction, or null if it is malformed. */
export function parseInput(raw: unknown): Vec | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { x, y } = raw as Record<string, unknown>;
  if (typeof x !== "number" || typeof y !== "number") return null;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const length = Math.hypot(x, y);
  if (!Number.isFinite(length)) return null;
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
}

/** Turns an untrusted name into something short and printable. */
export function parseName(raw: unknown): string {
  if (typeof raw !== "string") return "Player";
  const name = raw.replace(/\p{C}/gu, "").replace(/\s+/g, " ").trim();
  return [...name].slice(0, MAX_NAME).join("").trim() || "Player";
}
