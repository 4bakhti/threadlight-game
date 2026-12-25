import { type Picture, parsePicture } from "../shared/picture.ts";
import { type Progress, parseProgress } from "../shared/progress.ts";

const KEY = "threadlight.picture";

export interface Save {
  picture: Picture;
  progress: Progress;
}

/** Remembers the picture in this browser. Returns false when the browser refuses. */
export function save(storage: Storage, { picture, progress }: Save): boolean {
  try {
    storage.setItem(KEY, JSON.stringify({ picture, progress }));
    return true;
  } catch {
    // The storage is full or switched off. The game goes on without saving.
    return false;
  }
}

/** The saved picture, or null when there is none or it is damaged. */
export function load(storage: Storage): Save | null {
  try {
    const raw = JSON.parse(storage.getItem(KEY) ?? "null");
    const picture = parsePicture(raw?.picture);
    const progress = parseProgress(raw?.progress);
    return picture && progress ? { picture, progress } : null;
  } catch {
    return null;
  }
}

export function forget(storage: Storage): void {
  try {
    storage.removeItem(KEY);
  } catch {
    // Without storage there is nothing to forget.
  }
}

const SEAT = "threadlight.seat";

/** Remembers the seat in this tab while its page is hidden or reloads. `token` starts with the room code. */
export function keepSeat(storage: Storage, token: string): void {
  try {
    storage.setItem(SEAT, token);
  } catch {
    // Without storage a reload ends on the first screen.
  }
}

/** The seat that this tab had in the room of the address, only once. */
export function takeSeat(storage: Storage, code: string | null): string | null {
  try {
    const token = storage.getItem(SEAT);
    storage.removeItem(SEAT);
    return code && token?.startsWith(`${code}:`) ? token : null;
  } catch {
    return null;
  }
}

/** What a player can switch off, and where the browser remembers it. */
const MUTED = { all: "threadlight.muted", music: "threadlight.music-off" };

export function isMuted(storage: Storage, what: keyof typeof MUTED = "all"): boolean {
  try {
    return storage.getItem(MUTED[what]) === "yes";
  } catch {
    return false;
  }
}

export function setMuted(storage: Storage, muted: boolean, what: keyof typeof MUTED = "all"): void {
  try {
    if (muted) storage.setItem(MUTED[what], "yes");
    else storage.removeItem(MUTED[what]);
  } catch {
    // Without storage the choice only lasts until the page is closed.
  }
}
