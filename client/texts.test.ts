import { expect, test } from "vitest";
import { addPlayer, createState } from "../shared/state.ts";
import { endMessage, lobbyHint } from "./texts.ts";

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
