import { describe, expect, test } from "vitest";
import { gateProblem, type LookUp } from "./gate.ts";

const inStatus =
  (status: string): LookUp =>
  () => ({ issue: 17, status });
const never: LookUp = () => {
  throw new Error("GitHub should not be asked for this command");
};

describe("merging", () => {
  test.each(["QA", "In progress", "Done", "without status"])("is refused in %s", (status) => {
    const problem = gateProblem("gh pr merge 45 --merge", inStatus(status));
    expect(problem).toMatch(/issue #17 is .*not Accepted.*The human has to/);
  });

  test("is allowed when the issue is Accepted", () => {
    expect(gateProblem("gh pr merge 45 --merge", inStatus("Accepted"))).toBeNull();
  });

  test("is refused when nobody knows the status", () => {
    expect(gateProblem("gh pr merge", () => "GitHub is down.")).toMatch(/unknown: GitHub is down/);
  });

  test("asks for the pull request that is named", () => {
    const asked: (string | null)[] = [];
    const lookUp: LookUp = (pullRequest) => {
      asked.push(pullRequest);
      return { issue: 17, status: "Accepted" };
    };
    gateProblem("gh pr merge --merge 45 && gh pr merge", lookUp);
    expect(asked).toEqual(["45", null]);
  });

  test.each([
    "gh pr merge 45 --auto --merge",
    "gh pr merge 45 --admin",
    "gh api -X PUT repos/4bakhti/threadlight-game/pulls/45/merge",
    "gh api graphql -f query='mutation { mergePullRequest(input: {}) { clientMutationId } }'",
  ])("cannot take a way around: %s", (command) => {
    expect(gateProblem(command, inStatus("Accepted"))).not.toBeNull();
  });

  test.each([
    "npm run check && gh pr merge 45",
    "cd /tmp; GH_TOKEN=x gh pr merge 45",
    'echo "$(gh pr merge 45)"',
    "/opt/homebrew/bin/gh pr merge 45",
    "gh pr \\\n  merge 45",
  ])("is found inside a longer command: %j", (command) => {
    expect(gateProblem(command, inStatus("QA"))).toMatch(/not Accepted/);
  });
});

test.each([
  "gh project item-edit --id x --single-select-option-id y",
  "gh api graphql -f query='mutation { updateProjectV2ItemFieldValue }'",
])("the board is only changed through the script: %s", (command) => {
  expect(gateProblem(command, never)).toMatch(/move-issue\.ts/);
});

test.each([
  "gh pr view 45",
  "gh pr checks 45 --watch",
  "gh pr list --state merged",
  "git merge main",
  "npm run check",
  "node scripts/move-issue.ts 17 QA",
  "grep -rn 'gh pr merge' docs",
  "",
])("other work goes on: %s", (command) => {
  expect(gateProblem(command, never)).toBeNull();
});
