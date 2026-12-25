import { expect, test } from "vitest";
import type { Progress } from "../shared/progress.ts";
import { forget, isMuted, keepSeat, load, type Save, save, setMuted, takeSeat } from "./save.ts";

/** A browser storage that keeps its items in a map. */
function storage(): Storage {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
    key: (index) => [...items.keys()][index] ?? null,
    get length() {
      return items.size;
    },
  };
}

const progress: Progress = {
  difficulty: "easy",
  levels: 5,
  patches: 25,
  painted: Array(5).fill("0".repeat(25)),
  reached: 2,
};
const picture = { title: "Whale", cols: 100, rows: 50, colors: "AbC+".repeat(5000) };
const whale: Save = { picture, progress };

test("a saved picture comes back, until it is forgotten", () => {
  const browser = storage();
  expect(load(browser)).toBeNull();
  expect(save(browser, whale)).toBe(true);
  expect(load(browser)).toEqual(whale);
  forget(browser);
  expect(load(browser)).toBeNull();
});

test("a damaged save is ignored", () => {
  const browser = storage();
  for (const text of ["{", "7", "null", '{"picture":{}}', JSON.stringify({ picture })]) {
    browser.setItem("threadlight.picture", text);
    expect(load(browser)).toBeNull();
  }
});

test("the game goes on when the browser refuses to save", () => {
  const full = {
    ...storage(),
    setItem: () => {
      throw new Error("Full");
    },
  };
  expect(save(full, whale)).toBe(false);
});

test("a seat is remembered for one return to the same room", () => {
  const tab = storage();
  keepSeat(tab, "ABCD:secret");
  expect(takeSeat(tab, "ABCD")).toBe("ABCD:secret");
  expect(takeSeat(tab, "ABCD")).toBeNull();
  keepSeat(tab, "ABCD:secret");
  expect(takeSeat(tab, "WXYZ")).toBeNull();
  expect(takeSeat(tab, "ABCD")).toBeNull();
});

test("the browser remembers that the sound is off", () => {
  const browser = storage();
  expect(isMuted(browser)).toBe(false);
  setMuted(browser, true);
  expect(isMuted(browser)).toBe(true);
  setMuted(browser, false);
  expect(isMuted(browser)).toBe(false);
});

test("the music can be off while the other sounds are on", () => {
  const browser = storage();
  setMuted(browser, true, "music");
  expect(isMuted(browser, "music")).toBe(true);
  expect(isMuted(browser)).toBe(false);
});
