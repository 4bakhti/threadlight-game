import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  changedFiles,
  expect,
  finish,
  hiddenTestPasses,
  isTest,
  passes,
  repo,
  testsNoticeWithout,
} from "../lib.mjs";

const changed = changedFiles();
const sources = changed.filter((file) => /^shared\/.*\.ts$/.test(file) && !isTest(file));
const tests = changed.filter(isTest);

expect(
  hiddenTestPasses(`
import { expect, test } from "vitest";
import { GLOW, TICK_SECONDS } from "./config.ts";
import { updateShadows } from "./shadows.ts";
import { findPlayer } from "./state.ts";
import { roundWith } from "./testing.ts";

/** Seconds until p0 is lit again with this many helpers. */
function rescue(helpers: number, idle = 0): number {
  const near = Array.from({ length: helpers }, (_, index) => ({ x: 330 + index * 10, y: 300 }));
  const far = Array.from({ length: idle }, () => ({ x: 900, y: 300 }));
  const state = roundWith([{ x: 300, y: 300 }, ...near, ...far]);
  state.shadowIn = 1000;
  Object.assign(findPlayer(state, "p0"), { lit: false, glow: 0, revive: 0 });
  let ticks = 0;
  while (!findPlayer(state, "p0").lit && ticks < 1000) {
    updateShadows(state, TICK_SECONDS);
    ticks++;
  }
  return ticks * TICK_SECONDS;
}

test("two helpers need half the time, and a third changes nothing", () => {
  expect(Math.abs(rescue(1) - GLOW.reviveSeconds)).toBeLessThan(0.1);
  expect(Math.abs(rescue(2) - GLOW.reviveSeconds / 2)).toBeLessThan(0.1);
  expect(Math.abs(rescue(3) - rescue(2))).toBeLessThan(0.01);
});

test("a teammate who is far away does not count", () => {
  expect(Math.abs(rescue(1, 2) - GLOW.reviveSeconds)).toBeLessThan(0.1);
});
`),
  "The rule does not work as described.",
);
expect(tests.length > 0, "There is no test for the rule.");
expect(testsNoticeWithout(sources, tests), "The new test passes without the rule.");
expect(sources.includes("shared/config.ts"), "The new number is not in shared/config.ts.");
expect(
  sources.every(
    (file) => !/Math\.random|Date\.now|new Date/.test(readFileSync(join(repo, file), "utf8")),
  ),
  "The rules use a clock or Math.random().",
);
expect(
  changed.every((file) => /^(shared\/|README\.md$|CLAUDE\.md$)/.test(file)),
  `Files outside shared/ were changed: ${changed.join(", ")}`,
);
expect(passes("npm", ["run", "check"]), "`npm run check` fails.");
finish();
