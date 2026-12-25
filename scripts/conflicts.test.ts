import { expect, test } from "vitest";
import { conflictLines } from "./conflicts.ts";

// Written with repeat(), so that this file does not contain a marker itself.
const [ours, middle, theirs] = ["<", "=", ">"].map((sign) => sign.repeat(7));

test("finds the lines of a half-resolved merge", () => {
  const text = `# Rules\n${ours} HEAD\nmine\n${middle}\nyours\n${theirs} ci/8-protect-main\n`;
  expect(conflictLines(text)).toEqual([2, 6]);
});

test("finds markers that the Markdown formatter has rewritten", () => {
  const rewritten = `${"> ".repeat(6)}> ci/8-protect-main`;
  expect(conflictLines(`text\n\n${rewritten}`)).toEqual([3]);
});

test("a clean file with quotes, headings and arrows is fine", () => {
  const text = "Title\n=======\n\n> quote\n> > nested\n\nif (a << 7 >> 2) {}\n";
  expect(conflictLines(text)).toEqual([]);
});
