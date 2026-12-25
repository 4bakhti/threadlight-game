import { MAX_DOTS, type Picture } from "../shared/picture.ts";

/** Samples per dot in each direction. Averaging them keeps thin lines visible. */
const SAMPLES = 4;
const SHARPNESS = 0.9;
/** Very long or tall photos are cropped to these shapes, or their dots would be too small. */
const MIN_SHAPE = 0.6;
const MAX_SHAPE = 2.6;

export interface Grid {
  cols: number;
  rows: number;
  /** The part of the photo that is used, in pixels. */
  crop: { x: number; y: number; width: number; height: number };
}

/** The largest grid with the shape of the photo and at most MAX_DOTS dots. */
export function gridFor(photoWidth: number, photoHeight: number): Grid {
  const shape = Math.min(Math.max(photoWidth / photoHeight, MIN_SHAPE), MAX_SHAPE);
  const width = Math.min(photoWidth, photoHeight * shape);
  const height = width / shape;
  const cols = Math.floor(Math.sqrt(MAX_DOTS * shape));
  const rows = Math.min(Math.round(cols / shape), Math.floor(MAX_DOTS / cols));
  const crop = { x: (photoWidth - width) / 2, y: (photoHeight - height) / 2, width, height };
  return { cols, rows, crop };
}

/** Averages the samples of every dot. `pixels` is RGBA, SAMPLES times as wide and as high. */
export function averageDots(pixels: Uint8ClampedArray, cols: number, rows: number): Float32Array {
  const dots = new Float32Array(cols * rows * 3);
  const width = cols * SAMPLES;
  for (let y = 0; y < rows * SAMPLES; y++) {
    for (let x = 0; x < width; x++) {
      const dot = (Math.floor(y / SAMPLES) * cols + Math.floor(x / SAMPLES)) * 3;
      const pixel = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++)
        dots[dot + channel] =
          (dots[dot + channel] ?? 0) + (pixels[pixel + channel] ?? 0) / SAMPLES ** 2;
    }
  }
  return dots;
}

/** Makes every dot differ more from its neighbours, so that edges survive the coarse grid. */
export function sharpen(dots: Float32Array, cols: number, rows: number): Uint8ClampedArray {
  const sharp = new Uint8ClampedArray(dots.length);
  const at = (x: number, y: number, channel: number) => {
    const col = Math.min(Math.max(x, 0), cols - 1);
    const row = Math.min(Math.max(y, 0), rows - 1);
    return dots[(row * cols + col) * 3 + channel] ?? 0;
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (let channel = 0; channel < 3; channel++) {
        let around = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) around += at(x + dx, y + dy, channel) / 9;
        const own = at(x, y, channel);
        sharp[(y * cols + x) * 3 + channel] = own + SHARPNESS * (own - around);
      }
    }
  }
  return sharp;
}

export function encodeColors(colors: Uint8ClampedArray): string {
  let text = "";
  for (const value of colors) text += String.fromCharCode(value);
  return btoa(text);
}

export function decodeColors(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
}

/** Turns a loaded photo into dots. This runs in the browser, so the photo stays there. */
export function dotsFromPhoto(photo: HTMLImageElement, title: string): Picture {
  const { cols, rows, crop } = gridFor(photo.naturalWidth, photo.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = cols * SAMPLES;
  canvas.height = rows * SAMPLES;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser cannot read pictures");
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#0a0b26";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const { x, y, width, height } = crop;
  context.drawImage(photo, x, y, width, height, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const colors = encodeColors(sharpen(averageDots(data, cols, rows), cols, rows));
  return { title, cols, rows, colors };
}

/** Loads a photo that the player chose, or a built-in picture. */
export async function loadPhoto(address: string): Promise<HTMLImageElement> {
  const photo = new Image();
  photo.src = address;
  try {
    await photo.decode();
  } catch {
    throw new Error("This file is not a picture that the browser can open.");
  }
  if (!photo.naturalWidth || !photo.naturalHeight) throw new Error("This picture has no size.");
  return photo;
}
