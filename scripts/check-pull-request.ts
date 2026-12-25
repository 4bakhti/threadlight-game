import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pullRequestProblems } from "./conventions.ts";

// Runs in GitHub Actions. The names come from the event file and never touch a shell.
const path = process.env.GITHUB_EVENT_PATH;
if (!path) throw new Error("This check runs in GitHub Actions, which sets GITHUB_EVENT_PATH");
const { pull_request: request } = JSON.parse(readFileSync(path, "utf8"));

// The base branch as it is now. `base.sha` in the event stays where it was when the pull request
// was opened, so commits that came with the base later would look like part of this one.
const range = `origin/${request.base.ref}..${request.head.sha}`;
const commits = execFileSync("git", ["log", "--no-merges", "--format=%B%x00", range], {
  encoding: "utf8",
})
  .split("\0")
  .map((message) => message.trim())
  .filter(Boolean);

const problems = pullRequestProblems({
  branch: request.head.ref,
  title: request.title,
  body: request.body ?? "",
  commits,
});
if (problems.length > 0) {
  console.error(
    `This pull request breaks the naming rules in CLAUDE.md:\n- ${problems.join("\n- ")}`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `The names and links of this pull request and its ${commits.length} commits are fine.`,
  );
}
