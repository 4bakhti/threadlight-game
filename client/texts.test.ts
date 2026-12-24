import { expect, test } from "vitest";
import { addPlayer, createState } from "../shared/state.ts";
import { clock, endMessage, lobbyHint, startLabel } from "./texts.ts";

test("the lobby tells each player what to do next", () => {
  const state = createState();
  addPlayer(state, "a", "Ada");
  expect(lobbyHint(state, "a")).toMatch(/Invite a friend/);
  addPlayer(state, "g", "Grace");
  expect(lobbyHint(state, "a")).toMatch(/start/);
  expect(lobbyHint(state, "g")).toBe("Ada starts the round.");
});

test("the end screen says how the round ended", () => {
  const state = { ...createState(), collected: 9, goal: 25 };
  expect(endMessage({ ...state, phase: "won", timeLeft: 1.2 }).text).toContain("1 second left");
  expect(endMessage({ ...state, phase: "lost", lostBecause: "dark" }).title).toMatch(/lights/);
  const dawn = endMessage({ ...state, phase: "lost", lostBecause: "dawn" });
  expect(dawn.title).toMatch(/Dawn/);
  expect(dawn.text).toContain("9 of 25");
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
