import { expect, test } from "vitest";
import { addPlayer, createState, type GameState } from "../shared/state.ts";
import {
  awayNotice,
  caption,
  clock,
  continueLabel,
  endMessage,
  levelLabel,
  lobbyHint,
  playerLabel,
  startLabel,
} from "./texts.ts";

test("the lobby tells each player what to do next", () => {
  const state = createState();
  addPlayer(state, "a", "Ada");
  expect(lobbyHint(state, "a")).toMatch(/Invite a friend/);
  addPlayer(state, "g", "Grace");
  expect(lobbyHint(state, "a")).toMatch(/start/);
  expect(lobbyHint(state, "g")).toBe("Ada starts the round.");
});

test("the card after a level says how it ended and who chooses", () => {
  const state = { ...createState(), collected: 9, goal: 25 };
  addPlayer(state, "a", "Ada");
  addPlayer(state, "g", "Grace");
  const won = endMessage({ ...state, phase: "won", timeLeft: 1.2 }, "a");
  expect(won).toEqual({
    title: "Level 1 is complete!",
    text: "Your crew did it with 1 second left.",
  });
  expect(endMessage({ ...state, phase: "lost", lostBecause: "dark" }, "a").title).toMatch(/lights/);
  const dawn = endMessage({ ...state, phase: "lost", lostBecause: "dawn" }, "g");
  expect(dawn.title).toMatch(/Dawn/);
  expect(dawn.text).toBe("Level 1: You painted 9 of 25 patches. Ada chooses what is next.");
});

test("the finished picture names the crew and admits its holes", () => {
  const state: GameState = { ...createState(), phase: "finished", painted: ["111", "111"] };
  addPlayer(state, "a", "Ada");
  addPlayer(state, "g", "Grace");
  expect(endMessage(state, "a")).toEqual({
    title: "Your picture is complete!",
    text: "Painted by Ada and Grace.",
  });
  expect(endMessage({ ...state, painted: ["111", "101"] }, "a").title).toMatch(/holes/);
  expect(caption("Whale", state)).toContain("Whale, painted with starlight by Ada and Grace");
});

test("the map names every level", () => {
  expect([levelLabel(0, 2, 0), levelLabel(1, 2, 3), levelLabel(2, 2, 25)]).toEqual([
    "Level 1, complete",
    "Level 2, 3 patches missing",
    "Level 3, not played yet",
  ]);
});

test("the clock shows minutes and seconds, and 0:00 only when the time is over", () => {
  expect([120, 84, 60, 9.2, 0.1, 0].map(clock)).toEqual([
    "2:00",
    "1:24",
    "1:00",
    "0:10",
    "0:01",
    "0:00",
  ]);
});

test("the start button says when a picture goes on", () => {
  const state = createState();
  expect(startLabel(state, null)).toBe("Start");
  expect(startLabel({ ...state, patches: 25, levels: 10 }, 3)).toBe("Continue with level 4 of 10");
});

test("the first screen says which picture goes on", () => {
  expect(continueLabel("Whale", 10, 3)).toBe("Continue Whale, level 4 of 10");
});

test("the lobby says who is the host, who is a bot and who is me", () => {
  const state = createState();
  addPlayer(state, "a", "Ada");
  addPlayer(state, "g", "Grace");
  addPlayer(state, "b", "Nova", true);
  expect(state.players.map((player) => playerLabel(player, state.host, "a"))).toEqual([
    "Ada (you, host)",
    "Grace",
    "Nova (bot)",
  ]);
});

test("the crew hears who lost the connection, but not about themselves", () => {
  const state = createState();
  addPlayer(state, "a", "Ada");
  const grace = addPlayer(state, "g", "Grace");
  expect(awayNotice(state, "a")).toBe("");
  Object.assign(grace ?? {}, { away: true });
  expect(awayNotice(state, "a")).toMatch(/^Grace lost the connection. We keep/);
  expect(awayNotice({ ...state, phase: "playing" }, "a")).toMatch(/A bot flies/);
  expect(awayNotice(state, "g")).toBe("");
  expect(state.players.map((player) => playerLabel(player, "a", "a"))[1]).toBe("Grace (away)");
});
