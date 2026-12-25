import { expect, test } from "vitest";
import { createState, type GameEvent, type GameState } from "../shared/state.ts";
import { cuesFor, NOTES } from "./cues.ts";

const at = (change: Partial<GameState>): GameState => ({
  ...createState(),
  phase: "playing",
  seconds: 100,
  timeLeft: 50,
  goal: 25,
  ...change,
});
const event = (kind: GameEvent["kind"]): GameEvent => ({ kind, x: 0, y: 0 });
const kinds = (state: GameState, previous: GameState | null) =>
  cuesFor(state, previous).map((cue) => cue.kind);

test.each(["catch", "trap", "snap", "cut", "out", "revive"] as const)("%s has a sound", (kind) => {
  expect(kinds(at({ timeLeft: 49, events: [event(kind)] }), at({}))).toEqual([kind]);
  expect(NOTES[kind].length).toBeGreaterThan(0);
});

test("a star that falls to the ground is silent, because it happens all the time", () => {
  expect(kinds(at({ timeLeft: 49, events: [event("miss")] }), at({}))).toEqual([]);
});

test("two threads that break at once make one sound", () => {
  const events = [event("cut"), event("cut"), event("catch")];
  expect(kinds(at({ timeLeft: 49, events }), at({}))).toEqual(["cut", "catch"]);
});

test("the same moment is heard once, also when the server sends it again", () => {
  const moment = at({ timeLeft: 9.9, events: [event("catch")] });
  expect(kinds(moment, moment)).toEqual([]);
  const end = at({ phase: "won", events: [event("catch")] });
  expect(kinds(end, at({ timeLeft: 50.1 }))).toEqual(["catch", "won"]);
  expect(kinds(end, end)).toEqual([]);
});

test("a level can be heard when it starts, ends, and shows the whole picture", () => {
  expect(kinds(at({ timeLeft: 100 }), at({ phase: "lobby" }))).toEqual(["start"]);
  expect(kinds(at({ phase: "lost", timeLeft: 0 }), at({ timeLeft: 0.1 }))).toEqual(["lost"]);
  expect(kinds(at({ phase: "finished" }), at({ phase: "won" }))).toEqual(["finished"]);
  expect(kinds(at({ phase: "lobby" }), at({ phase: "won" }))).toEqual([]);
});

test("each of the last ten seconds ticks once", () => {
  let previous = at({ timeLeft: 11.5 });
  let ticks = 0;
  for (let timeLeft = 11.5; timeLeft > 0.05; timeLeft -= 1 / 30) {
    const now = at({ timeLeft });
    ticks += kinds(now, previous).filter((kind) => kind === "tick").length;
    previous = now;
  }
  expect(ticks).toBe(10);
});

test("someone who arrives in the middle hears nothing old", () => {
  expect(kinds(at({ events: [event("catch")] }), null)).toEqual([]);
});

test("the notes climb while the picture fills up", () => {
  const pitch = (collected: number) =>
    cuesFor(at({ timeLeft: 49, collected, events: [event("catch")] }), at({}))[0]?.pitch ?? 0;
  expect(pitch(1)).toBeGreaterThanOrEqual(1);
  expect(pitch(12)).toBeGreaterThan(pitch(1));
  expect(pitch(25)).toBeGreaterThan(pitch(12));
});
