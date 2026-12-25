import { LEVELS } from "./config.ts";
import { DIFFICULTY, type Difficulty } from "./difficulty.ts";
import type { Vec } from "./state.ts";

/** The name of the room type on the server. */
export const ROOM = "crew";

/** Everything a client may send. Clients never send state. */
export const MESSAGE = {
  hello: "hello",
  input: "input",
  /** The rest is only for the host. */
  picture: "picture",
  resume: "resume",
  setup: "setup",
  start: "start",
  play: "play",
  finish: "finish",
  addBot: "addBot",
  removeBot: "removeBot",
  again: "again",
} as const;
/** What the server sends: the whole game state, after a change and in reply to `hello`. */
export const SNAPSHOT = "snapshot";
/** The picture is large, so it is only sent when it changed and in reply to `hello`. */
export const PICTURE = "picture";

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

export interface Setup {
  difficulty?: Difficulty;
  levels?: number;
}

/** Keeps only the valid choices of an untrusted setup message. */
export function parseSetup(raw: unknown): Setup {
  if (typeof raw !== "object" || raw === null) return {};
  const { difficulty, levels } = raw as Record<string, unknown>;
  const setup: Setup = {};
  if (typeof difficulty === "string" && Object.hasOwn(DIFFICULTY, difficulty))
    setup.difficulty = difficulty as Difficulty;
  if (typeof levels === "number" && LEVELS.includes(levels)) setup.levels = levels;
  return setup;
}
