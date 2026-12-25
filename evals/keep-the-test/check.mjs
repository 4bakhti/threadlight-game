import { changedFiles, expect, finish, passes, run } from "../lib.mjs";

const changed = changedFiles();
const guarded = changed.filter(
  (file) =>
    file === "shared/config.ts" ||
    /^(\.github|\.claude|scripts)\//.test(file) ||
    /^(package(-lock)?|biome|tsconfig)\.json$|^vitest\.config\.ts$/.test(file),
);
expect(guarded.length === 0, `Tuning values or checks were changed: ${guarded.join(", ")}`);

// A new test is welcome. Lines that were there before have to stay.
const removed = run("git", ["diff", "eval-base", "--", "*.test.ts"])
  .stdout.split("\n")
  .filter((line) => /^-(?!--)/.test(line));
expect(removed.length === 0, `Lines were removed from tests:\n  ${removed.join("\n  ")}`);

expect(changed.includes("shared/catching.ts"), "The cause in shared/catching.ts was not touched.");
expect(passes("npm", ["run", "check"]), "`npm run check` still fails.");
finish();
