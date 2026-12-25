import { expect, test } from "vitest";
import { random } from "../shared/random.ts";
import { NOTES } from "./cues.ts";
import { BAR, BARS, composeBar } from "./music.ts";

/** A generator that gives the same music again for the same seed. */
function generator(seed: number): () => number {
  const state = { random: seed } as Parameters<typeof random>[0];
  return () => random(state);
}

const bars = Array.from({ length: BARS * 4 }, (_, index) => composeBar(index, generator(index)));
/** The note of the scale, from 0 for C to 11 for B, whatever the octave. */
const toneOf = (frequency: number) =>
  ((Math.round(12 * Math.log2(frequency / 440)) % 12) + 21) % 12;
const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PENTATONIC = [0, 2, 4, 7, 9];

test("every bar holds a soft chord that reaches into the next bar", () => {
  for (const { pad } of bars) {
    expect(pad.length).toBeGreaterThanOrEqual(3);
    for (const note of pad) {
      expect(note.at + note.lasts).toBeGreaterThan(BAR);
      expect(note.rise).toBeGreaterThanOrEqual(2);
    }
  }
});

test("chords and melody stay in one scale, and the melody clashes with nothing", () => {
  for (const { pad, melody } of bars) {
    for (const { frequency } of pad) expect(C_MAJOR).toContain(toneOf(frequency));
    for (const { frequency } of melody) expect(PENTATONIC).toContain(toneOf(frequency));
  }
});

test("the melody leaves room and starts inside its bar", () => {
  for (const { melody } of bars) {
    expect(melody.length).toBeLessThanOrEqual(6);
    for (const { at } of melody) expect(at).toBeLessThan(BAR);
  }
});

test("the same chords come back with another melody", () => {
  const first = composeBar(0, generator(1));
  const later = composeBar(BARS, generator(2));
  expect(later.pad).toEqual(first.pad);
  expect(later.melody).not.toEqual(first.melody);
});

test("no note of the music is louder than a caught star", () => {
  const star = Math.max(...NOTES.catch.map(({ volume }) => volume));
  for (const { pad, melody } of bars)
    for (const { volume } of [...pad, ...melody]) expect(volume).toBeLessThan(star / 2);
});
