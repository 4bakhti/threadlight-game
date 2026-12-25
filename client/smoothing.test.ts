import { expect, test } from "vitest";
import { addPlayer, createState, type GameState } from "../shared/state.ts";
import { DELAY, Smoother } from "./smoothing.ts";

/** A snapshot `time` seconds into the round, with one light at `x`. */
function snapshot(time: number, x: number): GameState {
  const state = createState();
  addPlayer(state, "p0", "Ada");
  Object.assign(state.players[0] ?? {}, { x });
  return { ...state, timeLeft: 100 - time };
}

const lightAt = (smoother: Smoother, now: number) => smoother.at(now)?.players[0]?.x;

test("there is nothing to draw before the first snapshot", () => {
  expect(new Smoother().at(5)).toBeNull();
});

test("a light moves evenly between two snapshots", () => {
  const smoother = new Smoother();
  for (let index = 0; index < 5; index++) smoother.push(snapshot(index, index * 100), 50 + index);
  expect(lightAt(smoother, 52 + DELAY)).toBeCloseTo(200);
  expect(lightAt(smoother, 52.5 + DELAY)).toBeCloseTo(250);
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

test("a gap of 0.1 seconds between snapshots does not stop the movement", () => {
  const smoother = new Smoother();
  const step = 1 / 30;
  for (let index = 0; index <= 60; index++)
    smoother.push(snapshot(index * step, index), index * step);
  // The next snapshots are late. The light still moves until just before they arrive.
  const places = [0.02, 0.06, 0.1].map((late) => lightAt(smoother, 60 * step + late) ?? 0);
  expect(places[1]).toBeGreaterThan(places[0] ?? 0);
  expect(places[2]).toBeGreaterThan(places[1] ?? 0);
});
