/** A photo as coloured dots. Only this is shared, never the photo itself. */
export interface Picture {
  title: string;
  /** Author and licence, when the licence asks for a credit. */
  credit?: string;
  cols: number;
  rows: number;
  /** Red, green and blue of every dot, row by row, as base64. */
  colors: string;
}

/** Enough to recognise windows and towers, and still quick to send and draw. */
export const MAX_DOTS = 40_000;
const MIN_DOTS = 1_000;
const MAX_TITLE = 40;
const MAX_CREDIT = 80;

/** The largest message a client may send, in bytes. A picture with every dot fits with room to spare. */
export const MAX_MESSAGE = 200_000;

/** Removes invisible characters and cuts the text to a length. */
function clean(raw: unknown, length: number): string {
  if (typeof raw !== "string") return "";
  return [...raw.replace(/\p{C}/gu, "").trim()].slice(0, length).join("");
}

/** Turns an untrusted picture into a safe one, or null if it is malformed or too large. */
export function parsePicture(raw: unknown): Picture | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { title, credit, cols, rows, colors } = raw as Record<string, unknown>;
  if (typeof cols !== "number" || typeof rows !== "number") return null;
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) return null;
  const dots = cols * rows;
  if (dots < MIN_DOTS || dots > MAX_DOTS) return null;
  // Three bytes per dot are exactly four letters of base64, without padding.
  if (typeof colors !== "string" || colors.length !== dots * 4) return null;
  if (!/^[A-Za-z0-9+/]+$/.test(colors)) return null;
  const picture: Picture = { title: clean(title, MAX_TITLE) || "Picture", cols, rows, colors };
  const author = clean(credit, MAX_CREDIT);
  return author ? { ...picture, credit: author } : picture;
}
