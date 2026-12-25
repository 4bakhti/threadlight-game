/** Tuning values shared by the server and the client. Distances are in arena units, times in seconds. */
export const GAME_NAME = "Threadlight";
export const SERVER_PORT = 2567;
export const TICK_RATE = 30;
export const TICK_SECONDS = 1 / TICK_RATE;

export const ARENA = { width: 1280, height: 720, ground: 660 };
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const ROUND_SECONDS = 120;

/** Stars the crew needs, by number of players. */
export const GOAL: Record<number, number> = { 2: 20, 3: 30, 4: 40 };

export const LIGHT = {
  radius: 17,
  speed: 340,
  /** How quickly a light reaches the speed the player asks for. Higher is snappier. */
  response: 9,
};

export const THREAD = {
  /** Lights that come this close connect. */
  connect: 420,
  /** A connected thread snaps beyond this length. */
  snap: 560,
};

export const STAR = {
  small: { radius: 14, minSpeed: 90, maxSpeed: 170, every: 1.5, worth: 1 },
  big: { radius: 30, minSpeed: 55, maxSpeed: 70, every: 11, worth: 4 },
  drift: 40,
  /** Stars appear at least this far from the sides. */
  margin: 120,
};
