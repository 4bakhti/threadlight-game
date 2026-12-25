import { ARENA, GOAL, MAX_PLAYERS, STAR } from "./config.ts";
import { type Difficulty, tuningOf } from "./difficulty.ts";

export type Phase = "lobby" | "playing" | "won" | "lost";

export interface Vec {
  x: number;
  y: number;
}

/** One light. `input` is the direction the player asks for, with a length of at most 1. */
export interface Player extends Vec {
  id: string;
  name: string;
  /** 0 to 3. Decides the colour and the starting place. */
  seat: number;
  vx: number;
  vy: number;
  input: Vec;
  /** 1 is full brightness. At 0 the light goes out. */
  glow: number;
  lit: boolean;
  /** 0 to 1: how far a teammate is with relighting this light. */
  revive: number;
}

/** The connection between two players. There is one for every pair, connected or not. */
export interface Thread {
  a: string;
  b: string;
  connected: boolean;
  /** Distance as a share of the length at which the thread snaps. */
  strain: number;
  /** Seconds until the thread may connect again after a shadow cut it. */
  lock: number;
}

export interface Star extends Vec {
  id: number;
  kind: "small" | "big";
  vx: number;
  vy: number;
  /** Where the star was one step ago, so that fast stars cannot jump over a thread. */
  px: number;
  py: number;
}

export interface Shadow extends Vec {
  id: number;
  life: number;
}

export type EventKind = "catch" | "trap" | "miss" | "snap" | "cut" | "out" | "revive";

/** Something that happened in the last step. The client uses it for effects and sound. */
export interface GameEvent extends Vec {
  kind: EventKind;
}

export interface GameState {
  phase: Phase;
  lostBecause: "dawn" | "dark" | null;
  /** The player who may start a round. */
  host: string | null;
  difficulty: Difficulty;
  /** The level that is played, counted from 0, and how many there are. */
  level: number;
  levels: number;
  timeLeft: number;
  /** Length of the level, so that a client can show the share that has passed. */
  seconds: number;
  collected: number;
  goal: number;
  missed: number;
  players: Player[];
  threads: Thread[];
  stars: Star[];
  shadows: Shadow[];
  events: GameEvent[];
  /** State of the random generator. The same seed always gives the same round. */
  random: number;
  nextId: number;
  smallStarIn: number;
  bigStarIn: number;
  shadowIn: number;
}

export function createState(): GameState {
  return {
    phase: "lobby",
    lostBecause: null,
    host: null,
    difficulty: "medium",
    level: 0,
    levels: 1,
    timeLeft: 0,
    seconds: 0,
    collected: 0,
    goal: 0,
    missed: 0,
    players: [],
    threads: [],
    stars: [],
    shadows: [],
    events: [],
    random: 0,
    nextId: 1,
    smallStarIn: 0,
    bigStarIn: 0,
    shadowIn: 0,
  };
}

function startingPlace(seat: number): Vec {
  return { x: ARENA.width / 2 + (seat - (MAX_PLAYERS - 1) / 2) * 160, y: 480 };
}

function newPlayer(id: string, name: string, seat: number): Player {
  return {
    id,
    name,
    seat,
    ...startingPlace(seat),
    vx: 0,
    vy: 0,
    input: { x: 0, y: 0 },
    glow: 1,
    lit: true,
    revive: 0,
  };
}

/** Adds a player in the first free seat. Returns null when the crew is full. */
export function addPlayer(state: GameState, id: string, name: string): Player | null {
  const taken = new Set(state.players.map((player) => player.seat));
  const seat = [...Array(MAX_PLAYERS).keys()].find((candidate) => !taken.has(candidate));
  if (seat === undefined) return null;
  const player = newPlayer(id, name, seat);
  state.players.push(player);
  state.players.sort((one, other) => one.seat - other.seat);
  state.host ??= id;
  return player;
}

export function removePlayer(state: GameState, id: string): void {
  state.players = state.players.filter((player) => player.id !== id);
  state.threads = state.threads.filter((thread) => thread.a !== id && thread.b !== id);
  if (state.host === id) state.host = state.players[0]?.id ?? null;
}

/** Clears the last round but keeps the crew, their seats and the host. */
export function returnToLobby(state: GameState): void {
  const { players: crew, host, difficulty } = state;
  Object.assign(state, createState(), { host, difficulty });
  for (const { id, name, seat } of crew) state.players.push(newPlayer(id, name, seat));
}

/** Starts a new round with the same crew. */
export function startRound(state: GameState, seed: number): void {
  returnToLobby(state);
  const { seconds, firstShadow } = tuningOf(state);
  Object.assign(state, {
    phase: "playing",
    timeLeft: seconds,
    seconds,
    goal: GOAL[state.players.length] ?? GOAL[MAX_PLAYERS],
    random: seed >>> 0,
    bigStarIn: STAR.big.every,
    shadowIn: firstShadow,
  });
  state.threads = state.players.flatMap((one, index) =>
    state.players
      .slice(index + 1)
      .map((other) => ({ a: one.id, b: other.id, connected: false, strain: 0, lock: 0 })),
  );
}

export function findPlayer(state: GameState, id: string): Player {
  const player = state.players.find((candidate) => candidate.id === id);
  if (!player) throw new Error(`There is no player with id ${id}`);
  return player;
}
