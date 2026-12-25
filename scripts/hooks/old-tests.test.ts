import { expect, test } from "vitest";
import { afterEdit, lostLines, reminder } from "./old-tests.ts";

const before = `import { expect, test } from "vitest";

test("a star just out of reach is not caught", () => {
  const state = threadAnd(starAt(550, 385));
  expect(state.collected).toBe(0);
});
`;

test("a changed expectation or starting point is noticed", () => {
  expect(lostLines(before, before.replace("385", "370"))).toEqual([
    "const state = threadAnd(starAt(550, 385));",
  ]);
  expect(lostLines(before, before.replace("toBe(0)", "toBe(1)"))).toHaveLength(1);
  expect(lostLines(before, "")).toHaveLength(3);
});

test("new tests, moved lines, imports and comments are fine", () => {
  const added = `import { STAR } from "./config.ts";\n${before}\n// One more\ntest("new", () => {});\n`;
  expect(lostLines(before, added)).toEqual([]);
  const [first = "", ...rest] = before.split("\n\n");
  expect(lostLines(before, [...rest, first].join("\n\n"))).toEqual([]);
});

test("a line that was there twice may not lose one copy", () => {
  expect(lostLines("step();\nstep();", "step();")).toEqual(["step();"]);
});

test("an edit is applied like Claude Code does it", () => {
  expect(afterEdit("a b a", { old_string: "a", new_string: "$&" })).toBe("$& b a");
  expect(afterEdit("a b a", { old_string: "a", new_string: "c", replace_all: true })).toBe("c b c");
  expect(afterEdit("a", { content: "new" })).toBe("new");
});

test("the reminder names the file, the line and the way out", () => {
  const text = reminder("shared/catching.test.ts", ["expect(1).toBe(1);"]);
  expect(text).toMatch(/shared\/catching\.test\.ts[\s\S]*toBe\(1\)[\s\S]*make the same edit again/);
});
