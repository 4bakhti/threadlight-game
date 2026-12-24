import { expect, test } from "vitest";
import type { Picture } from "../shared/picture.ts";
import { encodeColors } from "./photo.ts";
import { cutPicture, type Puzzle } from "./puzzle.ts";

/** A picture whose dots are bright where `isBright` says so, and black elsewhere. */
function pictureOf(cols: number, rows: number, isBright: (x: number, y: number) => boolean) {
  const colors = new Uint8ClampedArray(cols * rows * 3);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++)
      if (isBright(x, y)) colors.set([200, 150, 50], (y * cols + x) * 3);
  return { title: "Test", cols, rows, colors: encodeColors(colors) } satisfies Picture;
}

const sizes = (puzzle: Puzzle) =>
  puzzle.pieces.map(({ patches }) => patches.reduce((sum, { dots }) => sum + dots.length, 0));

test.each([5, 10, 20])("%i levels use every dot exactly once", (levels) => {
  const puzzle = cutPicture(
    pictureOf(200, 100, () => true),
    levels,
    25,
  );
  expect(puzzle.pieces).toHaveLength(levels);
  const dots = puzzle.pieces.flatMap(({ patches }) => patches.flatMap((patch) => patch.dots));
  expect(dots).toHaveLength(20_000);
  expect(new Set(dots).size).toBe(20_000);
  for (const { patches } of puzzle.pieces) expect(patches).toHaveLength(25);
});

test("a dark sky is background, and every level gets the same amount of building", () => {
  const puzzle = cutPicture(
    pictureOf(200, 100, (x, y) => y >= 50 && x < 160),
    10,
    25,
  );
  expect(puzzle.background).toHaveLength(12_000);
  expect(Math.max(...sizes(puzzle)) - Math.min(...sizes(puzzle))).toBeLessThanOrEqual(1);
});

test("a picture that is nearly all black can still be played", () => {
  const puzzle = cutPicture(
    pictureOf(200, 100, (x, y) => x < 10 && y < 10),
    20,
    45,
  );
  for (const { patches } of puzzle.pieces)
    for (const { dots } of patches) expect(dots.length).toBeGreaterThan(0);
});

test("a patch is compact and knows its colour and its middle", () => {
  const puzzle = cutPicture(
    pictureOf(100, 100, () => true),
    5,
    20,
  );
  const patch = puzzle.pieces[0]?.patches[0];
  expect(patch?.color.map(Math.round)).toEqual([200, 150, 50]);
  const columns = patch?.dots.map((dot) => dot % 100) ?? [];
  expect(Math.max(...columns) - Math.min(...columns)).toBeLessThan(20);
  expect(patch?.centre.x).toBeGreaterThan(0);
});
