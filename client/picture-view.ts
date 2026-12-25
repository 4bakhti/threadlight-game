import type { Picture } from "../shared/picture.ts";
import type { GameState, Vec } from "../shared/state.ts";
import { decodeColors } from "./photo.ts";
import { brightness, cutPicture, type Patch, type Puzzle } from "./puzzle.ts";

/** Pixels per dot on the hidden canvases. */
const CELL = 6;
/** Seconds that a caught star flies before its patch appears, and that new dots sparkle. */
export const FLIGHT_SECONDS = 0.8;
const SPARKLE_SECONDS = 1.2;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Context = CanvasRenderingContext2D;

/** The largest box with the shape of `width` by `height` in the middle of `around`. */
export function fitInto(width: number, height: number, around: Box): Box {
  const scale = Math.min(around.width / width, around.height / height);
  return {
    x: around.x + (around.width - width * scale) / 2,
    y: around.y + (around.height - height * scale) / 2,
    width: width * scale,
    height: height * scale,
  };
}

function layer(cols: number, rows: number): Context {
  const canvas = document.createElement("canvas");
  canvas.width = cols * CELL;
  canvas.height = rows * CELL;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw on a canvas");
  return context;
}

/** Keeps the dots of a picture on hidden canvases, so that a frame only copies them. */
export class PictureView {
  private puzzle: Puzzle | null = null;
  private picture: Picture | null = null;
  private colors: Uint8Array = new Uint8Array();
  /** The finished picture, and the part that the crew has painted. */
  private whole: Context | null = null;
  private progress: Context | null = null;
  private shown: string[] = [];
  private landings: { level: number; patch: number; at: number }[] = [];
  private sparkles: { patch: Patch; start: number }[] = [];
  private glow = layer(1, 1);
  private glowVersion = -1;
  /** Changes whenever small copies of the picture have to be drawn again. */
  version = 0;

  setPicture(picture: Picture): void {
    this.picture = picture;
    this.puzzle = null;
    this.progress = null;
    this.shown = [];
    this.colors = decodeColors(picture.colors);
    this.whole = layer(picture.cols, picture.rows);
    this.paintDots(this.whole, [...Array(picture.cols * picture.rows).keys()]);
    this.version++;
  }

  private paintDots(context: Context, dots: number[]): void {
    const { colors, picture } = this;
    if (!picture) return;
    for (const dot of dots) {
      const light = brightness(colors, dot);
      // Black would look like a hole in the night sky, so dark dots get a hint of blue.
      const night = Math.max(0, 1 - light / 0.16);
      const [red = 0, green = 0, blue = 0] = colors.subarray(dot * 3, dot * 3 + 3);
      context.fillStyle = `rgb(${red * 1.12 + 14 * night} ${green * 1.12 + 16 * night} ${blue * 1.12 + 42 * night})`;
      context.beginPath();
      context.arc(
        ((dot % picture.cols) + 0.5) * CELL,
        (Math.floor(dot / picture.cols) + 0.5) * CELL,
        CELL * (0.4 + 0.12 * Math.min(1, light * 1.8)),
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  }

  /** Brings the painted part up to date. Patches of stars caught just now wait for their star. */
  update(state: GameState, now: number): void {
    if (!this.picture || state.patches === 0) {
      if (this.progress) {
        this.progress = null;
        this.puzzle = null;
        this.version++;
      }
      return;
    }
    const { levels, patches, painted } = state;
    const cut = this.puzzle?.pieces;
    const isNew = cut?.length !== levels || cut[0]?.patches.length !== patches;
    const wasReset = this.shown.some((marks, level) =>
      [...marks].some((mark, patch) => mark === "1" && painted[level]?.[patch] !== "1"),
    );
    if (isNew) this.puzzle = cutPicture(this.picture, levels, patches);
    if (isNew || wasReset || !this.progress) {
      this.progress = layer(this.picture.cols, this.picture.rows);
      this.paintDots(this.progress, this.puzzle?.background ?? []);
      this.shown = painted.map((marks) => "0".repeat(marks.length));
      this.landings = [];
      this.version++;
    }

    for (const event of state.events)
      for (const patch of event.patches ?? [])
        this.landings.push({ level: state.level, patch, at: now + FLIGHT_SECONDS });
    const flying = new Set(this.landings.map(({ level, patch }) => `${level}/${patch}`));
    for (const [level, marks] of painted.entries()) {
      if (marks === this.shown[level]) continue;
      for (const [patch, mark] of [...marks].entries())
        if (mark === "1" && !flying.has(`${level}/${patch}`)) this.show(level, patch);
    }
  }

  private patch(level: number, patch: number): Patch | undefined {
    return this.puzzle?.pieces[level]?.patches[patch];
  }

  private show(level: number, patch: number): Patch | undefined {
    const marks = [...(this.shown[level] ?? "")];
    const found = this.patch(level, patch);
    if (!found || !this.progress || marks[patch] === "1") return undefined;
    marks[patch] = "1";
    this.shown[level] = marks.join("");
    this.paintDots(this.progress, found.dots);
    this.version++;
    return found;
  }

  /** Lets patches appear whose star has arrived. */
  private land(now: number): void {
    const landed = this.landings.filter(({ at }) => at <= now);
    if (landed.length === 0) return;
    this.landings = this.landings.filter(({ at }) => at > now);
    for (const { level, patch } of landed) {
      const found = this.show(level, patch);
      if (found) this.sparkles.push({ patch: found, start: now });
    }
  }

  /** The colour of a falling star: the colour of its patch, made bright enough to see. */
  colorOf(level: number, patch: number): [number, number, number] {
    const color = this.patch(level, patch)?.color ?? [255, 224, 138];
    const [red, green, blue] = color;
    const boost = 235 / Math.max(red, green, blue, 40);
    return [red * boost, green * boost, blue * boost];
  }

  /** The part of the picture that belongs to a level, in pixels of the hidden canvases. */
  private pieceBox(level: number): Box | null {
    const piece = this.puzzle?.pieces[level];
    if (!piece) return null;
    return {
      x: piece.left * CELL,
      y: piece.top * CELL,
      width: (piece.right - piece.left + 1) * CELL,
      height: (piece.bottom - piece.top + 1) * CELL,
    };
  }

  /** Where a patch is when the piece of its level is drawn inside `around`. */
  placeOf(level: number, patch: number, around: Box): Vec | null {
    const from = this.pieceBox(level);
    const centre = this.patch(level, patch)?.centre;
    if (!from || !centre) return null;
    const to = fitInto(from.width, from.height, around);
    return {
      x: to.x + ((centre.x * CELL - from.x) / from.width) * to.width,
      y: to.y + ((centre.y * CELL - from.y) / from.height) * to.height,
    };
  }

  /** Draws the piece of one level behind the game. Missing parts are only hinted at. */
  drawPiece(context: Context, level: number, around: Box, now: number): void {
    this.land(now);
    const from = this.pieceBox(level);
    if (!from) return;
    const to = fitInto(from.width, from.height, around);
    this.copy(context, from, to, 0.1, 0.62);
    this.drawSparkles(context, from, to, now);
  }

  /** Draws the whole picture as far as it is painted. */
  drawWhole(context: Context, around: Box, now: number, hint = 0.12): Box | null {
    this.land(now);
    if (!this.whole) return null;
    const { width, height } = this.whole.canvas;
    const from = { x: 0, y: 0, width, height };
    const to = fitInto(width, height, around);
    this.copy(context, from, to, hint, 1);
    this.drawSparkles(context, from, to, now);
    return to;
  }

  private copy(context: Context, from: Box, to: Box, hint: number, strength: number): void {
    const before = context.globalAlpha;
    for (const [source, alpha] of [
      [this.whole, hint],
      [this.progress, strength],
    ] as const) {
      if (!source || alpha === 0) continue;
      context.globalAlpha = before * alpha;
      context.drawImage(
        source.canvas,
        ...([from.x, from.y, from.width, from.height] as const),
        ...([to.x, to.y, to.width, to.height] as const),
      );
    }
    context.globalAlpha = before;
  }

  private drawSparkles(context: Context, from: Box, to: Box, now: number): void {
    this.sparkles = this.sparkles.filter(({ start }) => now - start < SPARKLE_SECONDS);
    const cols = this.picture?.cols ?? 1;
    const scale = to.width / from.width;
    for (const { patch, start } of this.sparkles) {
      const share = (now - start) / SPARKLE_SECONDS;
      for (const [index, dot] of patch.dots.entries()) {
        const shine = (1 - share) * Math.max(0, Math.sin(now * 9 + index * 2.4));
        if (shine < 0.05) continue;
        context.fillStyle = `rgb(255 255 255 / ${shine})`;
        context.beginPath();
        context.arc(
          to.x + (((dot % cols) + 0.5) * CELL - from.x) * scale,
          to.y + ((Math.floor(dot / cols) + 0.5) * CELL - from.y) * scale,
          CELL * scale * 0.5,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
  }

  /** Draws a small copy: the goal is dim, the painted part bright, and the piece has a frame. */
  drawPreview(canvas: HTMLCanvasElement, level: number | null): void {
    const { whole, progress } = this;
    const context = canvas.getContext("2d");
    if (!whole || !context) return;
    canvas.width = 960;
    canvas.height = Math.round((960 * whole.canvas.height) / whole.canvas.width);
    const all = { x: 0, y: 0, width: canvas.width, height: canvas.height };
    context.imageSmoothingQuality = "high";
    context.fillStyle = "#0a0b20";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const from = { x: 0, y: 0, width: whole.canvas.width, height: whole.canvas.height };
    this.copy(context, from, all, progress ? 0.4 : 1, 1);
    const box = level === null ? null : this.pieceBox(level);
    if (!box) return;
    const scale = canvas.width / whole.canvas.width;
    context.strokeStyle = "#ffffff";
    context.lineWidth = 8;
    context.strokeRect(box.x * scale, box.y * scale, box.width * scale, box.height * scale);
  }

  /** The finished picture with a soft light around it that slowly breathes. */
  drawFinished(context: Context, around: Box, now: number): void {
    const box = this.drawWhole(context, around, now, 0);
    if (!box || !this.progress) return;
    if (this.glowVersion !== this.version) {
      this.glowVersion = this.version;
      // A tiny copy becomes blurry when it is drawn large, which costs far less than a filter.
      const { canvas } = this.glow;
      canvas.width = 80;
      canvas.height = Math.round((80 * box.height) / box.width);
      this.glow.imageSmoothingQuality = "high";
      this.glow.drawImage(this.progress.canvas, 0, 0, canvas.width, canvas.height);
    }
    context.save();
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 0.28 + 0.12 * Math.sin(now * 1.4);
    context.drawImage(this.glow.canvas, box.x, box.y, box.width, box.height);
    context.restore();
  }

  /** The painted picture as an image file, with a line of text and the credit below it. */
  async toImage(caption: string, credit = ""): Promise<Blob> {
    if (!this.progress) throw new Error("There is no picture yet");
    const { canvas: source } = this.progress;
    const margin = 40;
    const context = layer(1, 1);
    const { canvas } = context;
    canvas.width = source.width + margin * 2;
    canvas.height = source.height + margin * 2 + (credit ? 84 : 50);
    context.fillStyle = "#0a0b20";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, margin, margin);
    context.fillStyle = "#a9b8ce";
    context.font = "600 26px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(caption, canvas.width / 2, source.height + margin * 2 + 10, source.width);
    context.font = "400 20px system-ui, sans-serif";
    context.fillText(credit, canvas.width / 2, source.height + margin * 2 + 46, source.width);
    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("The image could not be made"))),
        "image/png",
      ),
    );
  }
}
