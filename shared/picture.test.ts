import { expect, test } from "vitest";
import { MAX_DOTS, MAX_MESSAGE, parsePicture } from "./picture.ts";

const picture = (cols: number, rows: number) => ({
  title: "Parliament",
  cols,
  rows,
  colors: "AbC+".repeat(cols * rows),
});

test("a good picture is accepted, and the largest one fits into a message", () => {
  const largest = picture(200, MAX_DOTS / 200);
  expect(parsePicture(largest)).toEqual(largest);
  expect(JSON.stringify(largest).length).toBeLessThan(MAX_MESSAGE);
});

test.each([
  ["nothing", null],
  ["a text", "picture"],
  ["too many dots", picture(201, MAX_DOTS / 200)],
  ["too few dots", picture(5, 5)],
  ["half a dot", { ...picture(100, 100), cols: 99.5 }],
  ["negative sizes", { ...picture(100, 100), cols: -100, rows: -100 }],
  ["missing colours", { ...picture(100, 100), colors: "AAAA" }],
  ["colours that are no colours", { ...picture(100, 100), colors: "<b>!".repeat(10_000) }],
])("%s is refused", (_, raw) => {
  expect(parsePicture(raw)).toBeNull();
});

test("a title is cut and cleaned, and extra fields are dropped", () => {
  const parsed = parsePicture({ ...picture(100, 100), title: `\u0000${"a".repeat(99)}`, extra: 1 });
  expect(parsed?.title).toBe("a".repeat(40));
  expect(parsed).not.toHaveProperty("extra");
});

test("a credit stays with the picture, and an empty one is left out", () => {
  const credit = "Photo: Ada, CC BY-SA 4.0";
  expect(parsePicture({ ...picture(100, 100), credit })?.credit).toBe(credit);
  expect(parsePicture({ ...picture(100, 100), credit: "a".repeat(99) })?.credit).toHaveLength(80);
  for (const empty of ["", 7, null])
    expect(parsePicture({ ...picture(100, 100), credit: empty })).not.toHaveProperty("credit");
});
