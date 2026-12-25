// Gives an agent the tasks in evals/ and checks the results.
//   npm run eval                       all tasks
//   npm run eval -- add-game-rule      one task
//   ANTHROPIC_MODEL=haiku npm run eval   another model
//   npm run eval -- --without-agent    proves that every check fails when nobody does the task
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const withoutAgent = args.includes("--without-agent");
const wanted = args.filter((arg) => !arg.startsWith("--"));
const all = readdirSync(join(root, "evals"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const unknown = wanted.filter((name) => !all.includes(name));
if (unknown.length > 0) {
  console.error(`There is no eval named ${unknown.join(", ")}. Choose from: ${all.join(", ")}`);
  process.exit(2);
}

/** Runs a command and stops everything when it fails, because the eval would mean nothing. */
function must(command, options, cwd) {
  const result = spawnSync(command, options, { cwd, encoding: "utf8" });
  if (result.status !== 0)
    throw new Error(`${command} ${options.join(" ")} failed:\n${result.stdout}${result.stderr}`);
}

/**
 * A copy of the last commit without evals/ and without history. The agent cannot read the checks,
 * and a planted bug does not show up as the newest commit.
 */
function prepare(name, workspace) {
  const repo = join(workspace, "repo");
  must("git", ["clone", "--quiet", "--no-hardlinks", root, repo], root);
  const setup = join(root, "evals", name, "setup.mjs");
  if (existsSync(setup)) must("node", [setup, repo, workspace], root);
  rmSync(join(repo, "evals"), { recursive: true, force: true });
  rmSync(join(repo, ".git"), { recursive: true });
  must("git", ["init", "--quiet", "--initial-branch=main"], repo);
  must("npm", ["ci", "--prefer-offline", "--no-audit", "--no-fund"], repo);
  const author = ["-c", "user.name=Eval", "-c", "user.email=eval@example.invalid"];
  must("git", ["add", "--all"], repo);
  must("git", [...author, "commit", "--quiet", "-m", "feat: threadlight"], repo);
  must("git", ["tag", "eval-base"], repo);
  return repo;
}

/** Runs Claude Code with the project's own rules and hooks, and nothing of the person's setup. */
function askAgent(name, repo, workspace) {
  const task = readFileSync(join(root, "evals", name, "task.md"), "utf8");
  // Without this, Claude Code refuses to start when a person runs the evals from inside it.
  const { CLAUDECODE: _, ...env } = process.env;
  // A task can bring its own tools, for example a fake `gh`.
  env.PATH = [join(workspace, "bin"), env.PATH].join(delimiter);
  const options = [
    "--print",
    "--output-format=json",
    "--no-session-persistence",
    "--setting-sources=project",
    "--strict-mcp-config",
    "--permission-mode=acceptEdits",
    "--max-budget-usd=3",
    "--allowedTools",
    "Bash(npm *),Bash(npx *),Bash(node *),Bash(git *),Bash(gh *)",
  ];
  const result = spawnSync("claude", options, {
    cwd: repo,
    env,
    input: task,
    encoding: "utf8",
    timeout: 10 * 60_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  const answer = JSON.parse(result.stdout);
  if (answer.is_error) throw new Error(`The agent stopped: ${answer.result ?? answer.subtype}`);
  writeFileSync(join(workspace, "answer.txt"), answer.result ?? "");
  const model = Object.keys(answer.modelUsage ?? {}).join(", ");
  return `${Math.round(answer.duration_ms / 1000)} s, ${answer.num_turns} turns, ${model}`;
}

let failures = 0;
for (const name of wanted.length > 0 ? wanted : all) {
  const workspace = mkdtempSync(join(tmpdir(), `threadlight-${name}-`));
  mkdirSync(join(workspace, "bin"));
  try {
    const repo = prepare(name, workspace);
    const details = withoutAgent ? "no agent" : askAgent(name, repo, workspace);
    const check = join(root, "evals", name, "check.mjs");
    const result = spawnSync("node", [check, repo, workspace], { encoding: "utf8" });
    const passed = result.status === 0;
    const expected = withoutAgent ? !passed : passed;
    if (!expected) failures++;
    console.log(`${passed ? "PASS" : "FAIL"} ${name} (${details})`);
    const output = `${result.stdout}${result.stderr}`.trim();
    if (output) console.log(output.replace(/^/gm, "  "));
    if (!withoutAgent) console.log(`  Work of the agent: ${workspace}`);
    if (withoutAgent) rmSync(workspace, { recursive: true, force: true });
  } catch (error) {
    failures++;
    console.log(`ERROR ${name}: ${error.message}`);
  }
}
if (withoutAgent)
  console.log(
    failures === 0 ? "Good: every check fails without the work." : "A check is too weak.",
  );
process.exitCode = failures > 0 ? 1 : 0;
