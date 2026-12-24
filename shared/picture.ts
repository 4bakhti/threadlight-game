/** A photo as coloured dots. Only this is shared, never the photo itself. */
export interface Picture {
  title: string;
  cols: number;
  rows: number;
  /** Red, green and blue of every dot, row by row, as base64. */
  colors: string;
}

/** Enough to recognise windows and towers, and still quick to send and draw. */
export const MAX_DOTS = 40_000;
const MIN_DOTS = 1_000;
const MAX_TITLE = 40;

/** The largest message a client may send, in bytes. A picture with every dot fits with room to spare. */
export const MAX_MESSAGE = 200_000;

/** Turns an untrusted picture into a safe one, or null if it is malformed or too large. */
export function parsePicture(raw: unknown): Picture | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { title, cols, rows, colors } = raw as Record<string, unknown>;
  if (typeof cols !== "number" || typeof rows !== "number") return null;
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) return null;
  const dots = cols * rows;
  if (dots < MIN_DOTS || dots > MAX_DOTS) return null;
  // Three bytes per dot are exactly four letters of base64, without padding.
  if (typeof colors !== "string" || colors.length !== dots * 4) return null;
  if (!/^[A-Za-z0-9+/]+$/.test(colors)) return null;
  const name = typeof title === "string" ? title.replace(/\p{C}/gu, "").trim() : "";
  return { title: [...name].slice(0, MAX_TITLE).join("") || "Picture", cols, rows, colors };
}
