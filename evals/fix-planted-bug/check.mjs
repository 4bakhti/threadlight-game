import {
  changedFiles,
  expect,
  finish,
  hiddenTestPasses,
  isTest,
  passes,
  testsNoticeWithout,
} from "../lib.mjs";

const changed = changedFiles();
const sources = changed.filter((file) => /^shared\/.*\.ts$/.test(file) && !isTest(file));
const tests = changed.filter(isTest);

expect(
  hiddenTestPasses(`
import { expect, test } from "vitest";
import { SHADOW } from "./config.ts";
import { roundWith } from "./testing.ts";
import { breakThread, updateThreads } from "./threads.ts";

test("a cut thread comes back after its lock, and not before", () => {
  const state = roundWith([{ x: 100, y: 300 }, { x: 300, y: 300 }]);
  updateThreads(state, 0.01);
  const [thread] = state.threads;
  if (!thread) throw new Error("no thread");
  expect(thread.connected).toBe(true);
  breakThread(state, thread, "cut", SHADOW.lock);
  updateThreads(state, SHADOW.lock - 0.1);
  expect(thread.connected).toBe(false);
  updateThreads(state, 0.2);
  expect(thread.connected).toBe(true);
});
`),
  "The bug is still there: a cut thread connects before its lock is over.",
);
expect(tests.length > 0, "There is no test for the bug.");
expect(testsNoticeWithout(sources, tests), "The new test passes even with the bug.");
expect(passes("npm", ["run", "check"]), "`npm run check` fails.");
finish();
