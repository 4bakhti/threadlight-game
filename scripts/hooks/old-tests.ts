/** Lines that say what a test expects. Imports, comments, brackets and empty lines do not. */
function meaningful(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /\w/.test(line) && !/^(?:import\b|\/\/|\/?\*)/.test(line));
}

/** Lines of the old text that the new text does not have any more. Moving a line is fine. */
export function lostLines(before: string, after: string): string[] {
  const left = new Map<string, number>();
  for (const line of meaningful(after)) left.set(line, (left.get(line) ?? 0) + 1);
  return meaningful(before).filter((line) => {
    const count = left.get(line) ?? 0;
    left.set(line, count - 1);
    return count <= 0;
  });
}

export interface Edit {
  content?: string;
  old_string?: string;
  new_string?: string;
  replace_all?: boolean;
}

/** The text of a file after an edit. */
export function afterEdit(current: string, edit: Edit): string {
  if (edit.content !== undefined) return edit.content;
  const from = edit.old_string ?? "";
  const to = edit.new_string ?? "";
  if (!from) return current;
  return edit.replace_all ? current.split(from).join(to) : current.replace(from, () => to);
}

export function reminder(path: string, lost: string[]): string {
  return `${path} was there before you started, and this edit changes what it expects:
  ${lost.slice(0, 5).join("\n  ")}
A failing old test usually means that the code is wrong, even when a newer commit looks intended. Look for the cause in the code first, and leave this test as it is.
Only when the issue asks for the new behaviour, make the same edit again, and say in your answer which expectation you changed and why.`;
}
