import { expect, test } from "vitest";
import { ROUND_SECONDS } from "../shared/config.ts";
import { addPlayer, createState, type GameState } from "../shared/state.ts";
import { Smoother } from "./smoothing.ts";

/** A snapshot `time` seconds into the round, with one light at `x`. */
function snapshot(time: number, x: number): GameState {
  const state = createState();
  addPlayer(state, "p0", "Ada");
  Object.assign(state.players[0] ?? {}, { x });
  return { ...state, timeLeft: ROUND_SECONDS - time };
}

const lightAt = (smoother: Smoother, now: number) => smoother.at(now)?.players[0]?.x;

test("there is nothing to draw before the first snapshot", () => {
  expect(new Smoother().at(5)).toBeNull();
});

test("a light moves evenly between two snapshots", () => {
  const smoother = new Smoother();
  for (let index = 0; index < 5; index++) smoother.push(snapshot(index, index * 100), 50 + index);
  expect(lightAt(smoother, 52.07)).toBeCloseTo(200);
  expect(lightAt(smoother, 52.57)).toBeCloseTo(250);
});

test("a light waits at its last known place when snapshots stop", () => {
  const smoother = new Smoother();
  smoother.push(snapshot(0, 0), 50);
  smoother.push(snapshot(1, 100), 51);
  expect(lightAt(smoother, 60)).toBe(100);
});

test("a new round does not blend with the last one", () => {
  const smoother = new Smoother();
  smoother.push(snapshot(100, 900), 50);
  smoother.push(snapshot(0, 100), 51);
  expect(lightAt(smoother, 51)).toBe(100);
});
