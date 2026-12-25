import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { gateProblem, type LookUp } from "./gate.ts";

// Claude Code runs this before every shell command (.claude/settings.json). Exit code 2 refuses
// the command and shows the reason to the agent.
const { tool_input: input, cwd } = JSON.parse(readFileSync(0, "utf8"));

function gh(...args: string[]): string {
  return execFileSync("gh", args, { cwd, encoding: "utf8", timeout: 20_000, stdio: "pipe" });
}

const lookUp: LookUp = (pullRequest) => {
  try {
    const target = pullRequest ? [pullRequest] : [];
    const { body }: { body: string } = JSON.parse(gh("pr", "view", ...target, "--json", "body"));
    const issue = Number(/^Closes #(\d+)/m.exec(body)?.[1]);
    if (!issue) return 'the pull request has no line "Closes #N".';
    const owner = ["--owner", "4bakhti", "--limit", "500", "--format", "json"];
    const { items }: { items: { status?: string; content: { number?: number; type?: string } }[] } =
      JSON.parse(gh("project", "item-list", "1", ...owner));
    const item = items.find(({ content }) => content.type === "Issue" && content.number === issue);
    return item
      ? { issue, status: item.status ?? "without status" }
      : `issue #${issue} is not on the board.`;
  } catch (error) {
    return `GitHub could not be asked (${error instanceof Error ? error.message.split("\n")[0] : error}).`;
  }
};

const problem = gateProblem(String(input?.command ?? ""), lookUp);
if (problem) {
  console.error(problem);
  process.exitCode = 2;
}
