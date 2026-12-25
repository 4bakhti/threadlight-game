import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { afterEdit, lostLines, reminder } from "./old-tests.ts";
import { commandProblem, editProblem } from "./protected.ts";

// Claude Code runs this before every edit and shell command (.claude/settings.json). Exit code 2
// refuses it and shows the reason to the agent. The human switches it off when starting the agent.

const { tool_input: input = {}, cwd, session_id: session } = JSON.parse(readFileSync(0, "utf8"));
const root: string = process.env.CLAUDE_PROJECT_DIR ?? cwd;
const path: string | undefined = input.file_path ?? input.notebook_path;

/** Reminds once per session and file when an edit rewrites a test that is already committed. */
function oldTestProblem(file: string): string | null {
  const name = relative(root, resolve(root, file));
  const absolute = join(root, name);
  if (!name.endsWith(".test.ts") || name.startsWith("..") || !existsSync(absolute)) return null;
  let committed: string;
  try {
    committed = execFileSync("git", ["show", `HEAD:${name}`], {
      cwd: root,
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch {
    return null; // The test is new, so the agent may change it freely.
  }
  const lost = lostLines(committed, afterEdit(readFileSync(absolute, "utf8"), input));
  if (lost.length === 0) return null;

  const id = String(session ?? "none").replace(/\W/g, "");
  const memory = join(tmpdir(), `threadlight-reminded-${id}.json`);
  const reminded: string[] = existsSync(memory) ? JSON.parse(readFileSync(memory, "utf8")) : [];
  if (reminded.includes(name)) return null;
  writeFileSync(memory, JSON.stringify([...reminded, name]));
  return reminder(name, lost);
}

if (process.env.THREADLIGHT_EDIT_CHECKS !== "1") {
  const problem = path
    ? (editProblem(path, root) ?? oldTestProblem(path))
    : commandProblem(String(input.command ?? ""), root);
  if (problem) {
    console.error(problem);
    process.exitCode = 2;
  }
}
