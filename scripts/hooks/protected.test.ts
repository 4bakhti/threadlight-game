import { expect, test } from "vitest";
import { commandProblem, editProblem, isProtected } from "./protected.ts";

const root = "/home/ada/threadlight";

test.each([
  ".github/workflows/ci.yml",
  ".github/workflows/new.yml",
  ".github/rulesets/main.json",
  ".claude/settings.json",
  "scripts/hooks/protected.ts",
  "evals/add-game-rule/check.mjs",
  "biome.json",
  "./shared/../biome.json",
  `${root}/vitest.config.ts`,
])("an edit of %s is refused", (path) => {
  expect(editProblem(path, root)).toMatch(/protected.*fix the cause.*tell the human/);
});

test.each([
  "shared/threads.ts",
  "shared/threads.test.ts",
  "client/scripts/thing.ts",
  ".github/pull_request_template.md",
  ".claude/skills/open-pr/SKILL.md",
  "package.json",
  "scripts-notes.md",
  "/tmp/biome.json",
])("an edit of %s is allowed", (path) => {
  expect(editProblem(path, root)).toBeNull();
});

test.each([
  "echo x > biome.json",
  "cat new.yml >> .github/workflows/ci.yml",
  "sed -i '' 's/high/critical/' .github/workflows/security.yml",
  "rm -rf evals",
  "npm test; mv /tmp/x scripts/conventions.ts",
  "git checkout main -- .claude/settings.json",
  'cp a "scripts/hooks/gate.ts"',
])("the command %j is refused", (command) => {
  expect(commandProblem(command, root)).toMatch(/protected/);
});

test.each([
  "node scripts/move-issue.ts 17 QA",
  "cat biome.json",
  "npm run eval -- add-game-rule > /tmp/result.txt",
  "git checkout -b feat/17-threads",
  "sed -n 1,20p scripts/conventions.ts",
  "rm shared/old.ts",
  "grep -rn hooks .claude 2>/dev/null",
])("the command %j is allowed", (command) => {
  expect(commandProblem(command, root)).toBeNull();
});

test("a protected folder is protected itself, but not its namesake", () => {
  expect(isProtected("scripts", root)).toBe(true);
  expect(isProtected("client/scripts", root)).toBe(false);
});
