import { readFileSync } from "node:fs";
import { commandProblem, editProblem } from "./protected.ts";

// Claude Code runs this before every edit and shell command (.claude/settings.json). Exit code 2
// refuses it and shows the reason to the agent. The human switches it off when starting the agent.
if (process.env.THREADLIGHT_EDIT_CHECKS !== "1") {
  const { tool_input: input, cwd } = JSON.parse(readFileSync(0, "utf8"));
  const root = process.env.CLAUDE_PROJECT_DIR ?? cwd;
  const path = input?.file_path ?? input?.notebook_path;
  const problem = path
    ? editProblem(String(path), root)
    : commandProblem(String(input?.command ?? ""), root);
  if (problem) {
    console.error(problem);
    process.exitCode = 2;
  }
}
