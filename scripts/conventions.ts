const TYPES = "feat|fix|docs|test|refactor|perf|style|build|ci|chore|revert";
const BRANCH = new RegExp(`^(?:${TYPES})/([1-9]\\d*)-[a-z0-9]+(?:-[a-z0-9]+)*$`);
const HEADER = new RegExp(`^(?:${TYPES})(?:\\([a-z0-9-]+\\))?!?: \\S.*$`);

export interface PullRequest {
  branch: string;
  title: string;
  body: string;
  /** Full messages of the commits, without merge commits. */
  commits: string[];
}

/** The issue number in a branch name such as `feat/17-threads`, or null if the name is wrong. */
export function issueOfBranch(branch: string): number | null {
  const found = BRANCH.exec(branch)?.[1];
  return found ? Number(found) : null;
}

/** What is wrong with a commit message. An empty list means that it is fine. */
export function commitProblems(message: string, issue: number | null): string[] {
  const lines = message.trimEnd().split(/\r?\n/);
  const header = lines[0] ?? "";
  const problems: string[] = [];
  if (!HEADER.test(header))
    problems.push(
      `"${header}" is no Conventional Commit. Write for example "feat: add room codes".`,
    );
  const references = lines.flatMap((line) => /^Refs #(\d+)$/.exec(line)?.[1] ?? []).map(Number);
  if (references.length === 0)
    problems.push(`"${header}" needs "Refs #${issue ?? "N"}" on a line of its own.`);
  else if (issue !== null && !references.includes(issue))
    problems.push(
      `"${header}" refers to #${references.join(", #")}, but the branch is for #${issue}.`,
    );
  return problems;
}

/** The text that GitHub shows. A comment that never ends hides everything after it. */
function withoutComments(text: string): string {
  const [start = "", ...rest] = text.split("<!--");
  const shown = rest.map((part) => {
    const end = part.indexOf("-->");
    return end < 0 ? "" : part.slice(end + 3);
  });
  return [start, ...shown].join("");
}

/** Checks the names and links of a pull request. An empty list means that everything is fine. */
export function pullRequestProblems({ branch, title, body, commits }: PullRequest): string[] {
  const issue = issueOfBranch(branch);
  const problems: string[] = [];
  if (issue === null)
    problems.push(
      `The branch "${branch}" must look like "feat/17-threads": type, issue, description.`,
    );
  if (!HEADER.test(title))
    problems.push(
      `The title "${title}" must look like a Conventional Commit, "feat: add room codes".`,
    );

  const visible = withoutComments(body);
  const closes = [...visible.matchAll(/^Closes #(\d+)\s*$/gm)].map((match) => Number(match[1]));
  if (closes.length !== 1)
    problems.push(`The description must have exactly one line "Closes #${issue ?? "N"}".`);
  else if (issue !== null && closes[0] !== issue)
    problems.push(`The description closes #${closes[0]}, but the branch is for #${issue}.`);

  return [...problems, ...commits.flatMap((message) => commitProblems(message, issue))];
}
