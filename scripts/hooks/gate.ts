/** Status of the issue that a pull request closes, or a reason why it is unknown. */
export type LookUp = (pullRequest: string | null) => { issue: number; status: string } | string;

/** The single commands in a line of shell. Good enough to find `gh`, not a full parser. */
function commandsIn(line: string): string[][] {
  return line
    .replace(/\\\r?\n/g, " ")
    .split(/&&|\|\||[;|&\n()`]|\$\(/)
    .map((command) => command.replace(/["']/g, "").trim().split(/\s+/))
    .map((words) => {
      // Skips what may stand in front: variables and words such as `env` or `command`.
      const start = words.findIndex(
        (word) => !/^\w+=|^(?:env|command|exec|sudo|time|then|do)$/.test(word),
      );
      return start < 0 ? [] : words.slice(start);
    })
    .filter((words) => words.length > 0);
}

const isGh = (word: string | undefined) => word === "gh" || Boolean(word?.endsWith("/gh"));

/**
 * Decides whether an agent may run a command. Returns the reason for a refusal, or null. It keeps
 * the rule of CLAUDE.md: only the human accepts, and nothing is merged before that.
 */
export function gateProblem(line: string, lookUp: LookUp): string | null {
  for (const [program, ...args] of commandsIn(line)) {
    if (!isGh(program)) continue;
    const text = args.join(" ");

    if (/^project item-edit\b/.test(text) || /updateProjectV2ItemFieldValue/i.test(text))
      return "Do not change the board directly. Use `node scripts/move-issue.ts <issue> <status>`, which knows In progress and QA. Only the human sets Accepted and Done, on the board.";

    if (/^api\b/.test(text) && /mergePullRequest|enablePullRequestAutoMerge|\/merge\b/i.test(text))
      return "Do not merge through the API. Use `gh pr merge <number> --merge`, which is checked against the board.";

    if (!/^pr merge\b/.test(text)) continue;
    if (/--(?:auto|admin)\b/.test(text))
      return "Do not merge with --auto or --admin. They get around the checks or the human.";
    const target = args.slice(2).find((word) => !word.startsWith("-")) ?? null;
    const found = lookUp(target);
    if (typeof found === "string")
      return `This merge is refused, because the status of its issue is unknown: ${found}`;
    if (found.status !== "Accepted")
      return `This merge is refused: issue #${found.issue} is ${found.status}, not Accepted. The human has to check the work and move the issue to Accepted on the board. Tell them what to check, and stop.`;
  }
  return null;
}
