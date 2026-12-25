import { posix, relative, resolve, sep } from "node:path";

/** Files that judge the work of an agent. A folder ends with a slash and covers everything in it. */
export const PROTECTED = [
  ".github/workflows/",
  ".github/rulesets/",
  ".claude/settings.json",
  "scripts/",
  "evals/",
  "biome.json",
  "tsconfig.json",
  "vitest.config.ts",
];

/** Commands that can change, move or delete the files they name. */
const WRITES = /^(?:rm|mv|cp|tee|truncate|ln|install|patch|dd|chmod|touch)$/;

export function isProtected(path: string, root: string): boolean {
  const inside = relative(root, resolve(root, path)).split(sep).join(posix.sep);
  return PROTECTED.some((entry) =>
    entry.endsWith("/") ? `${inside}/`.startsWith(entry) : inside === entry,
  );
}

const refusal = (path: string) =>
  `${path} is protected, because it checks the work of agents. Do not change it to get your work through: fix the cause instead. If the file itself is wrong, tell the human what should change and why. They can edit it, or start Claude Code with THREADLIGHT_EDIT_CHECKS=1.`;

/** Why an edit of a file is refused, or null. */
export function editProblem(path: string, root: string): string | null {
  return isProtected(path, root) ? refusal(path) : null;
}

/** Why a shell command is refused, or null. It finds the usual ways to write, not every trick. */
export function commandProblem(line: string, root: string): string | null {
  for (const command of line.split(/&&|\|\||[;|&\n]/)) {
    const words = command.replace(/["']/g, "").trim().split(/\s+/);
    const redirected = [...command.replace(/["']/g, "").matchAll(/>>?\s*([^\s>&]+)/g)].map(
      (match) => match[1] ?? "",
    );
    const inPlace =
      /^(?:sed|perl)$/.test(words[0] ?? "") && words.some((word) => /^-\w*i/.test(word));
    const restores = /^git (?:checkout|restore|rm|mv|apply)\b/.test(words.join(" "));
    const named = WRITES.test(words[0] ?? "") || inPlace || restores ? words.slice(1) : [];
    const hit = [...redirected, ...named].find((word) => word && isProtected(word, root));
    if (hit) return refusal(hit);
  }
  return null;
}
