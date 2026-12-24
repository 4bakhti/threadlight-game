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
