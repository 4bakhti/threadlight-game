// Plants the bug: a cut thread ignores its lock. The test that would show it goes away as well.
import { replaceOnce } from "../lib.mjs";

replaceOnce(
  "shared/threads.ts",
  "else if (length <= THREAD.connect && thread.lock === 0) thread.connected = true;",
  "else if (length <= THREAD.connect) thread.connected = true;",
);
replaceOnce(
  "shared/threads.test.ts",
  `test("a locked thread stays broken until the lock runs out", () => {
  const state = pairAt(300);
  breakThread(state, only(state), "cut", 1);
  updateThreads(state, 0.9);
  expect(only(state).connected).toBe(false);
  updateThreads(state, 0.2);
  expect(only(state).connected).toBe(true);
});

`,
  "",
);
replaceOnce(
  "shared/threads.test.ts",
  "import { breakThread, updateThreads } from",
  "import { updateThreads } from",
);
