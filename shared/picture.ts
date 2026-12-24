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
