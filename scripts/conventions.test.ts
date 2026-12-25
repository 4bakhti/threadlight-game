import { describe, expect, test } from "vitest";
import { commitProblems, issueOfBranch, pullRequestProblems } from "./conventions.ts";

const good = {
  branch: "feat/17-threads",
  title: "feat: connect players with threads",
  body: "Closes #17\n\n## What changed\n",
  commits: ["feat: connect players with threads\n\nRefs #17\n\nCo-Authored-By: Claude <a@b.c>"],
};

test("a pull request that follows the rules has no problems", () => {
  expect(pullRequestProblems(good)).toEqual([]);
});

test.each([
  ["feat/17-threads", 17],
  ["ci/9-naming-rules-2", 9],
  ["threads", null],
  ["feat/threads", null],
  ["feat/017-threads", null],
  ["feature/17-threads", null],
  ["feat/17-Threads", null],
  ["feat/17-", null],
])("the branch %s belongs to issue %s", (branch, issue) => {
  expect(issueOfBranch(branch)).toBe(issue);
});

describe("commits", () => {
  test.each([
    "fix(server): keep the room open\n\nRefs #17",
    "feat!: change the message format\n\nWhy it changed.\n\nRefs #17",
  ])("%j is accepted", (message) => {
    expect(commitProblems(message, 17)).toEqual([]);
  });

  test.each([
    ["Add threads\n\nRefs #17", /no Conventional Commit/],
    ["feat add threads\n\nRefs #17", /no Conventional Commit/],
    ["feat: add threads", /needs "Refs #17"/],
    ["feat: add threads (Refs #17)", /needs "Refs #17"/],
    ["feat: add threads\n\nRefs #18", /branch is for #17/],
  ])("%j is refused", (message, reason) => {
    expect(commitProblems(message, 17).join()).toMatch(reason);
  });
});

test.each([
  ["no link", { body: "## What changed" }, /exactly one line/],
  ["a link in a comment", { body: "<!-- Closes #17 -->" }, /exactly one line/],
  ["a link in a comment that never ends", { body: "<!--\nCloses #17\n" }, /exactly one line/],
  ["two links", { body: "Closes #17\nCloses #18" }, /exactly one line/],
  ["a link to another issue", { body: "Closes #18" }, /closes #18/],
  ["a wrong branch", { branch: "patch-1" }, /must look like/],
  ["a wrong title", { title: "Threads" }, /title "Threads"/],
])("%s is refused", (_, change, reason) => {
  expect(pullRequestProblems({ ...good, ...change }).join("\n")).toMatch(reason);
});
