import { expect, test } from "vitest";
import { MAX_DOTS } from "../shared/picture.ts";
import { averageDots, decodeColors, encodeColors, gridFor, sharpen } from "./photo.ts";

test.each([
  ["a wide photo", 2000, 857],
  ["a portrait", 3000, 4000],
  ["a small icon", 32, 32],
  ["a panorama", 9000, 500],
  ["a tall screenshot", 400, 5000],
])("%s fits into the allowed number of dots", (_, width, height) => {
  const { cols, rows, crop } = gridFor(width, height);
  expect(cols * rows).toBeLessThanOrEqual(MAX_DOTS);
  expect(cols * rows).toBeGreaterThan(MAX_DOTS * 0.9);
  expect(cols / rows).toBeCloseTo(crop.width / crop.height, 1);
  expect(crop.x).toBeGreaterThanOrEqual(0);
  expect(crop.y).toBeGreaterThanOrEqual(0);
  expect(crop.y + crop.height).toBeLessThanOrEqual(height + 0.001);
});

test("a dot has the average colour of its part of the photo", () => {
  const pixels = new Uint8ClampedArray(8 * 4 * 4);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 8; x++)
      pixels.set(
        x < 2 ? [200, 0, 0, 255] : x < 4 ? [0, 0, 0, 255] : [0, 0, 80, 255],
        (y * 8 + x) * 4,
      );
  expect([...averageDots(pixels, 2, 1)]).toEqual([100, 0, 0, 0, 0, 80]);
});

test("sharpening raises contrast at an edge and leaves flat areas alone", () => {
  const row = [50, 50, 50, 50, 150, 150, 150, 150].flatMap((value) => [value, value, value]);
  const sharp = sharpen(Float32Array.from(row), 8, 1);
  expect(sharp[0]).toBe(50);
  expect(sharp[3 * 3]).toBeLessThan(50);
  expect(sharp[4 * 3]).toBeGreaterThan(150);
});

test("colours survive being sent as text", () => {
  const colors = Uint8ClampedArray.from({ length: 256 }, (_, index) => index);
  expect([...decodeColors(encodeColors(colors))]).toEqual([...colors]);
});
