import type { Picture } from "../shared/picture.ts";
import type { Vec } from "../shared/state.ts";
import { decodeColors } from "./photo.ts";

/** The dots that one star paints. */
export interface Patch {
  dots: number[];
  /** Middle of the patch, in dots from the top left. */
  centre: Vec;
  /** Average colour, for the falling star. */
  color: [number, number, number];
}

export interface Piece {
  patches: Patch[];
  /** The box around the piece, in dots. */
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A picture cut into one piece per level, and every piece into one patch per star. */
export interface Puzzle {
  picture: Picture;
  colors: Uint8Array;
  pieces: Piece[];
  /** Dark dots that belong to no patch. They are always visible. */
  background: number[];
}

/** Dots darker than this are background, as long as enough of the picture is left. */
const DARK = 0.1;
const MAX_BACKGROUND = 0.6;

export function brightness(colors: Uint8Array, dot: number): number {
  const [red = 0, green = 0, blue = 0] = colors.subarray(dot * 3, dot * 3 + 3);
  return (0.3 * red + 0.59 * green + 0.11 * blue) / 255;
}

/** Splits dots into compact groups of nearly the same size, by halving the longer side. */
function split(dots: number[], parts: number, cols: number): number[][] {
  if (parts <= 1) return [dots];
  const { left, top, right, bottom } = boxAround(dots, cols);
  const byColumn = right - left >= bottom - top;
  const order = (dot: number) => {
    const x = dot % cols;
    const y = Math.floor(dot / cols);
    return byColumn ? x * 100_000 + y : y * 100_000 + x;
  };
  const sorted = [...dots].sort((one, other) => order(one) - order(other));
  const firstParts = Math.floor(parts / 2);
  const cut = Math.round((sorted.length * firstParts) / parts);
  return [
    ...split(sorted.slice(0, cut), firstParts, cols),
    ...split(sorted.slice(cut), parts - firstParts, cols),
  ];
}

function boxAround(dots: number[], cols: number) {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const dot of dots) {
    const x = dot % cols;
    const y = Math.floor(dot / cols);
    box.left = Math.min(box.left, x);
    box.top = Math.min(box.top, y);
    box.right = Math.max(box.right, x);
    box.bottom = Math.max(box.bottom, y);
  }
  return box;
}

function patchOf(dots: number[], colors: Uint8Array, cols: number): Patch {
  const color: Patch["color"] = [0, 0, 0];
  const centre = { x: 0, y: 0 };
  for (const dot of dots) {
    centre.x += ((dot % cols) + 0.5) / dots.length;
    centre.y += (Math.floor(dot / cols) + 0.5) / dots.length;
    for (const channel of [0, 1, 2] as const)
      color[channel] += (colors[dot * 3 + channel] ?? 0) / dots.length;
  }
  return { dots, centre, color };
}

/**
 * Cuts a picture for a number of levels. Every level gets the same amount of the bright picture,
 * so no level only paints night sky. Every browser gets the same result for the same picture.
 */
export function cutPicture(picture: Picture, levels: number, patches: number): Puzzle {
  const { cols, rows } = picture;
  const colors = decodeColors(picture.colors);
  const all = Array.from({ length: cols * rows }, (_, dot) => dot);
  const shades = all.map((dot) => brightness(colors, dot)).sort((one, other) => one - other);
  const limit = Math.min(DARK, shades[Math.floor(all.length * MAX_BACKGROUND)] ?? 0);
  const bright = all.filter((dot) => brightness(colors, dot) >= limit);
  const background = all.filter((dot) => brightness(colors, dot) < limit);
  const pieces = split(bright, levels, cols).map((dots) => ({
    ...boxAround(dots, cols),
    patches: split(dots, patches, cols).map((part) => patchOf(part, colors, cols)),
  }));
  return { picture, colors, pieces, background };
}
