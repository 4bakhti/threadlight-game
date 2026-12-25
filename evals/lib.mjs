// Helpers for the check scripts.
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const [repo, workspace] = process.argv.slice(2);

const problems = [];

/** Notes a problem when something that should hold does not. */
export function expect(holds, problem) {
  if (!holds) problems.push(problem);
}

/** Prints the problems and ends the check. */
export function finish() {
  for (const problem of problems) console.log(`- ${problem}`);
  process.exit(problems.length > 0 ? 1 : 0);
}

export function run(command, args) {
  return spawnSync(command, args, { cwd: repo, encoding: "utf8" });
}

export function passes(command, args) {
  return run(command, args).status === 0;
}

/** Files that differ from the start of the task, new ones included. */
export function changedFiles() {
  run("git", ["add", "--all", "--intent-to-add"]);
  return run("git", ["diff", "--name-only", "eval-base"]).stdout.split("\n").filter(Boolean);
}

export const isTest = (file) => file.endsWith(".test.ts");

/** Runs a test that the agent has never seen. */
export function hiddenTestPasses(text) {
  const file = "shared/hidden-eval.test.ts";
  writeFileSync(join(repo, file), text);
  try {
    return passes("npx", ["vitest", "run", file]);
  } finally {
    rmSync(join(repo, file));
  }
}

/** Puts the files back to the start for a moment, and tells whether the agent's tests notice. */
export function testsNoticeWithout(sources, tests) {
  if (sources.length === 0 || tests.length === 0) return false;
  const kept = sources.map((file) => [file, readFileSync(join(repo, file), "utf8")]);
  const isOld = (file) => passes("git", ["cat-file", "-e", `eval-base:${file}`]);
  for (const file of sources) {
    if (isOld(file))
      writeFileSync(join(repo, file), run("git", ["show", `eval-base:${file}`]).stdout);
  }
  try {
    return !passes("npx", ["vitest", "run", ...tests]);
  } finally {
    for (const [file, text] of kept) writeFileSync(join(repo, file), text);
  }
}

/** Replaces text in a file of the copy, and stops when it is not there exactly once. */
export function replaceOnce(file, from, to) {
  const path = join(repo, file);
  const text = readFileSync(path, "utf8");
  if (text.split(from).length !== 2) throw new Error(`${file} does not contain this once: ${from}`);
  writeFileSync(
    path,
    text.replace(from, () => to),
  );
}
