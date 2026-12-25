import { randomInt } from "node:crypto";

/** No vowels, so codes do not spell words, and no letters that look like another one. */
const LETTERS = "BCDFGHJKMNPQRSTVWXZ";

export function newRoomCode(): string {
  return Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
}
