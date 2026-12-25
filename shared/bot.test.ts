import { expect, test } from "vitest";
import { botInput } from "./bot.ts";
import { BOT, TICK_SECONDS } from "./config.ts";
import { addPlayer, createState, findPlayer, type GameState, startRound } from "./state.ts";
import { step } from "./step.ts";
import { playRound, playTogether } from "./testing.ts";

const seeds = Array.from({ length: 10 }, (_, index) => index + 1);

/** A running round on medium with one person, p0, and some bots. */
function crew(bots: number, seed = 1): GameState {
  const state = createState();
  addPlayer(state, "p0", "Ada");
  for (let index = 0; index < bots; index++) addPlayer(state, `bot${index}`, "Nova", true);
  startRound(state, seed);
  return state;
}

function steerBots(state: GameState) {
  for (const player of state.players) if (player.isBot) player.input = botInput(state, player.id);
}

/** The person plays well, and the bots decide for themselves. */
function personLeads(state: GameState) {
  playTogether(state);
  steerBots(state);
}

function countSnaps(state: GameState, steer: (state: GameState) => void): number {
  let snaps = 0;
  playRound(state, () => {
    snaps += state.events.filter((event) => event.kind === "snap").length;
    steer(state);
  });
  return snaps;
}

test.each([1, 2, 3])("a person and %i bots win most seeded rounds", (bots) => {
  const won = seeds.filter((seed) => playRound(crew(bots, seed), personLeads).phase === "won");
  expect(won.length).toBeGreaterThanOrEqual(8);
});

test("a bot does not win for a person who does nothing", () => {
  for (const seed of seeds) expect(playRound(crew(1, seed), steerBots).phase).toBe("lost");
});

test("a bot holds a useful thread and does not snap it", () => {
  const caught = seeds.map((seed) => {
    const state = crew(1, seed);
    expect(countSnaps(state, steerBots)).toBe(0);
    return state.collected;
  });
  const average = caught.reduce((sum, stars) => sum + stars, 0) / caught.length;
  expect(average).toBeGreaterThan(8);
});

test("a bot flies past a star, so that the star meets the thread", () => {
  const state = crew(1);
  Object.assign(findPlayer(state, "p0"), { x: 500, y: 400 });
  Object.assign(findPlayer(state, "bot0"), { x: 560, y: 400 });
  const place = { x: 600, y: 330, px: 600, py: 330, vx: 0, vy: 120 };
  state.stars = [{ id: 1, kind: "small", patch: 0, ...place }];
  for (let tick = 0; tick < 60 && state.collected === 0; tick++) {
    steerBots(state);
    step(state, TICK_SECONDS);
  }
  expect(state.collected).toBe(1);
  expect(findPlayer(state, "bot0").x).toBeGreaterThan(600);
});

test("a bot backs away from a shadow, also in a corner", () => {
  const state = crew(1);
  const bot = findPlayer(state, "bot0");
  Object.assign(bot, { x: 600, y: 300 });
  state.shadows = [{ id: 1, x: 540, y: 300, life: 9 }];
  expect(botInput(state, bot.id).x).toBeGreaterThan(0.5);
  Object.assign(bot, { x: 30, y: 30 });
  state.shadows = [{ id: 1, x: 100, y: 100, life: 9 }];
  const { x, y } = botInput(state, bot.id);
  expect(Math.hypot(x, y)).toBeGreaterThan(0.5);
});

test("a bot flies to a light that is out", () => {
  const state = crew(1);
  Object.assign(findPlayer(state, "p0"), { x: 200, y: 400, lit: false });
  Object.assign(findPlayer(state, "bot0"), { x: 800, y: 400 });
  expect(botInput(state, "bot0").x).toBeLessThan(-0.5);
});

test("a bot only looks: it changes nothing and is slower than a person", () => {
  const state = crew(3);
  for (let tick = 0; tick < 300; tick++) {
    const before = structuredClone(state);
    for (const { id } of state.players) {
      const { x, y } = botInput(state, id);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(BOT.pace + 0.001);
    }
    expect(state).toEqual(before);
    steerBots(state);
    step(state, TICK_SECONDS);
  }
});

test("a bot that is out asks for nothing", () => {
  const state = crew(1);
  findPlayer(state, "bot0").lit = false;
  expect(botInput(state, "bot0")).toEqual({ x: 0, y: 0 });
});

test("bots do not pile up on each other", () => {
  let ticks = 0;
  let piled = 0;
  for (const seed of seeds.slice(0, 5)) {
    playRound(crew(3, seed), (state) => {
      personLeads(state);
      const bots = state.players.filter((player) => player.isBot);
      const isClose = bots.some((one, index) =>
        bots.slice(index + 1).some((other) => Math.hypot(one.x - other.x, one.y - other.y) < 45),
      );
      ticks++;
      if (isClose) piled++;
    });
  }
  expect(piled / ticks).toBeLessThan(0.1);
});

test("a bot in exactly the same place as a person moves away", () => {
  const state = crew(1);
  for (const player of state.players) Object.assign(player, { x: 600, y: 400 });
  const { x, y } = botInput(state, "bot0");
  expect(Math.hypot(x, y)).toBeGreaterThan(0.5);
});

test("a bot steers the light of a player who is away as it would steer its own", () => {
  const withBot = crew(1);
  const withAway = createState();
  addPlayer(withAway, "p0", "Ada");
  addPlayer(withAway, "p1", "Grace");
  startRound(withAway, 1);
  findPlayer(withAway, "p1").away = true;
  const awayLeads = (state: GameState) => {
    playTogether(state);
    findPlayer(state, "p1").input = botInput(state, "p1");
  };
  playRound(withBot, personLeads);
  playRound(withAway, awayLeads);
  expect(withAway.collected).toBeGreaterThan(8);
  expect(withAway.collected).toBe(withBot.collected);
});
