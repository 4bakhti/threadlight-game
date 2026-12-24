import { describe, expect, test } from "vitest";
import { parseInput, parseName, parseSetup } from "./messages.ts";

describe("parseInput", () => {
  test("keeps a direction that is not longer than 1", () => {
    expect(parseInput({ x: 0.5, y: -0.5 })).toEqual({ x: 0.5, y: -0.5 });
  });

  test("shortens a direction that is too long, so nobody can move faster", () => {
    expect(parseInput({ x: 30, y: 40 })).toEqual({ x: 0.6, y: 0.8 });
  });

  test("ignores fields that are not part of the input", () => {
    expect(parseInput({ x: 1, y: 0, collected: 99 })).toEqual({ x: 1, y: 0 });
  });

  test.each([
    null,
    undefined,
    "left",
    5,
    [],
    {},
    { x: 1 },
    { x: "1", y: 0 },
    { x: Number.NaN, y: 0 },
    { x: Number.POSITIVE_INFINITY, y: 0 },
    { x: 1.7e308, y: 1.7e308 },
  ])("rejects %j", (raw) => {
    expect(parseInput(raw)).toBeNull();
  });
});

describe("parseName", () => {
  test("trims, joins spaces and limits the length", () => {
    expect(parseName("  Ada \n  Lovelace the First ")).toBe("Ada Lovelace t");
  });

  test.each([undefined, 7, "", "   ", "\u0000\u0007"])("falls back to Player for %j", (raw) => {
    expect(parseName(raw)).toBe("Player");
  });
});

test("a setup keeps valid choices and ignores the rest", () => {
  expect(parseSetup({ difficulty: "hard", levels: 20, collected: 99 })).toEqual({
    difficulty: "hard",
    levels: 20,
  });
  expect(parseSetup({ difficulty: "toString", levels: 7 })).toEqual({});
  expect(parseSetup(null)).toEqual({});
});
