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

export const SHADOW = {
  radius: 40,
  speed: 135,
  firstAfter: 20,
  every: 20,
  life: 13,
  /** Brightness a light loses per second of contact. */
  dims: 0.7,
  /** Seconds before a cut thread can connect again. */
  lock: 1.5,
};

export const GLOW = {
  /** Brightness a lit light gains back per second when no shadow touches it. */
  recovers: 0.12,
  /** A teammate this close relights a light that is out. */
  reviveDistance: 90,
  reviveSeconds: 1.5,
  afterRevive: 0.6,
};
