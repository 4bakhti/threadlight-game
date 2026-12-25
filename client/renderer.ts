import { ARENA, LIGHT, SHADOW, STAR } from "../shared/config.ts";
import type { GameState, Player, Shadow, Star, Vec } from "../shared/state.ts";
import { Effects } from "./effects.ts";
import { type Box, PictureView } from "./picture-view.ts";
import { Smoother } from "./smoothing.ts";

export const LIGHT_COLOURS = ["#ff9a62", "#b79bff", "#7fe3ff", "#9cf5b5"];
/** The part of the sky where the piece of the current level appears. */
const SKY: Box = { x: 160, y: 100, width: 960, height: 510 };
/** After a level the whole picture takes the upper part of the sky. */
const GALLERY: Box = { x: 120, y: 24, width: 1040, height: 400 };
const FINALE: Box = { x: 50, y: 20, width: 1180, height: 480 };
const FULL_TURN = Math.PI * 2;

type Rgb = [number, number, number];

function mixed(night: Rgb, dawn: Rgb, share: number): string {
  return `rgb(${night.map((value, index) => Math.round(value + ((dawn[index] ?? 0) - value) * share)).join(" ")})`;
}

/** Draws the round on a canvas. It only reads the state. */
export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private readonly smoother = new Smoother();
  private readonly effects = new Effects();
  readonly picture = new PictureView();
  private level = -1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot draw on a canvas");
    this.context = context;
  }

  /** Takes in a snapshot. `now` is in seconds. */
  receive(state: GameState, now: number): void {
    this.smoother.push(state, now);
    this.picture.update(state, now);
    if (state.phase === "lobby") return;
    if (state.level !== this.level) {
      this.level = state.level;
      this.effects.clear();
    }
    for (const event of state.events) {
      this.effects.add(event, now);
      for (const patch of event.patches ?? []) {
        const place = this.picture.placeOf(state.level, patch, SKY);
        const color = `rgb(${this.picture.colorOf(state.level, patch).join(" ")})`;
        if (place) this.effects.fly(event, place, color, now);
      }
    }
  }

  draw(now: number, me: string): void {
    const state = this.smoother.at(now);
    if (!state || state.phase === "lobby") return;
    const { context } = this;
    this.fit();
    const dawn = 1 - state.timeLeft / state.seconds;
    context.textAlign = "center";
    context.textBaseline = "middle";

    this.sky(now, dawn);
    if (state.phase === "finished") {
      this.picture.drawFinished(context, FINALE, now);
      return;
    }
    if (state.phase !== "playing") {
      this.picture.drawWhole(context, GALLERY, now);
      return;
    }
    this.picture.drawPiece(context, state.level, SKY, now);
    for (const thread of state.threads) {
      const a = state.players.find((player) => player.id === thread.a);
      const b = state.players.find((player) => player.id === thread.b);
      if (thread.connected && a && b) this.thread(a, b, thread.strain, now);
    }
    for (const star of state.stars) this.star(star, state.level, now);
    for (const shadow of state.shadows) this.shadow(shadow, now);
    // The player's own light comes last, so that no other light hides it.
    for (const player of state.players) if (player.id !== me) this.light(player, false);
    for (const player of state.players) if (player.id === me) this.light(player, true);
    this.effects.draw(context, now);
  }

  /** Turns a place on the page into a place in the arena. */
  toArena(page: Vec): Vec {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const scale = Math.min(width / ARENA.width, height / ARENA.height) || 1;
    return {
      x: (page.x - left - width / 2) / scale + ARENA.width / 2,
      y: (page.y - top - height / 2) / scale + ARENA.height / 2,
    };
  }

  /** Scales the arena to the window and centres it. */
  private fit(): void {
    const { canvas, context } = this;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.min(width / ARENA.width, height / ARENA.height);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = "#0a0b26";
    context.fillRect(0, 0, width, height);
    context.setTransform(
      scale,
      0,
      0,
      scale,
      (width - ARENA.width * scale) / 2,
      (height - ARENA.height * scale) / 2,
    );
  }

  private sky(now: number, dawn: number): void {
    const { context } = this;
    const gradient = context.createLinearGradient(0, 0, 0, ARENA.height);
    gradient.addColorStop(0, mixed([10, 11, 38], [46, 42, 102], dawn));
    gradient.addColorStop(1, mixed([29, 27, 75], [229, 138, 120], dawn * 0.85));
    context.fillStyle = gradient;
    // Wider than the arena, so that no bars show on screens with another shape.
    context.fillRect(-ARENA.width, -ARENA.height, ARENA.width * 3, ARENA.height * 3);

    for (let index = 0; index < 110; index++) {
      const shine = (0.25 + 0.2 * Math.sin(now * 1.5 + index)) * (1 - 0.6 * dawn);
      context.fillStyle = `rgb(255 255 255 / ${shine})`;
      context.beginPath();
      context.arc(
        (index * 271) % ARENA.width,
        (index * 173) % 640,
        0.8 + (index % 3) * 0.6,
        0,
        FULL_TURN,
      );
      context.fill();
    }

    context.fillStyle = mixed([12, 12, 36], [58, 35, 72], dawn);
    context.beginPath();
    context.moveTo(-ARENA.width, ARENA.height * 2);
    for (let x = -ARENA.width; x <= ARENA.width * 2; x += 20) {
      context.lineTo(x, ARENA.ground + 24 + Math.sin(x * 0.006) * 18 + Math.sin(x * 0.017) * 7);
    }
    context.lineTo(ARENA.width * 2, ARENA.height * 2);
    context.fill();
  }

  private glow(at: Vec, radius: number, colour: string, strength: number): void {
    const { context } = this;
    const gradient = context.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
    gradient.addColorStop(0, `rgb(${colour} / ${strength})`);
    gradient.addColorStop(1, `rgb(${colour} / 0)`);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(at.x, at.y, radius, 0, FULL_TURN);
    context.fill();
  }

  private thread(a: Vec, b: Vec, strain: number, now: number): void {
    const { context } = this;
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const across = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
    const danger = Math.max(0, (strain - 0.75) / 0.25);
    const wave = danger > 0 ? 6 * danger : 3;
    const pace = danger > 0 ? 30 : 9;
    context.beginPath();
    for (let index = 0; index <= 32; index++) {
      const share = index / 32;
      const sway = Math.sin(share * Math.PI) * Math.sin(share * 14 + now * pace) * wave;
      context.lineTo(
        a.x + (b.x - a.x) * share + across.x * sway,
        a.y + (b.y - a.y) * share + across.y * sway,
      );
    }
    const colour = `255 ${Math.round(243 - 136 * danger)} ${Math.round(196 - 89 * danger)}`;
    context.lineCap = "round";
    for (const [width, strength] of [
      [16, 0.1],
      [8, 0.22],
      [3.5 - 1.5 * danger, 0.95],
    ] as const) {
      context.lineWidth = width;
      context.strokeStyle = `rgb(${colour} / ${strength})`;
      context.stroke();
    }
  }

  private star(star: Star, level: number, now: number): void {
    const { context } = this;
    const color = this.picture.colorOf(level, star.patch);
    const rgb = color.map(Math.round).join(" ");
    const { radius } = STAR[star.kind];
    const speed = Math.hypot(star.vx, star.vy) || 1;
    const tail = {
      x: star.x - (star.vx / speed) * radius * 5,
      y: star.y - (star.vy / speed) * radius * 5,
    };
    const gradient = context.createLinearGradient(star.x, star.y, tail.x, tail.y);
    gradient.addColorStop(0, `rgb(${rgb} / 60%)`);
    gradient.addColorStop(1, `rgb(${rgb} / 0)`);
    context.strokeStyle = gradient;
    context.lineCap = "round";
    context.lineWidth = radius;
    context.beginPath();
    context.moveTo(star.x, star.y);
    context.lineTo(tail.x, tail.y);
    context.stroke();

    this.glow(star, radius * 2.4, rgb, 0.75);
    // Half white, so that a star stands out from the picture behind it.
    context.fillStyle = `rgb(${color.map((value) => Math.round((value + 255) / 2)).join(" ")})`;
    context.beginPath();
    for (let point = 0; point < 10; point++) {
      const angle = (point / 10) * FULL_TURN + now * 1.5 + star.id;
      const reach = point % 2 === 0 ? radius : radius * 0.48;
      context.lineTo(star.x + Math.cos(angle) * reach, star.y + Math.sin(angle) * reach);
    }
    context.fill();
    context.strokeStyle = "rgb(20 18 50 / 55%)";
    context.lineWidth = 2;
    context.closePath();
    context.stroke();
  }

  private shadow(shadow: Shadow, now: number): void {
    const { context } = this;
    context.globalAlpha = Math.min(1, shadow.life);
    this.glow(shadow, SHADOW.radius * 2.2, "3 2 14", 0.9);
    context.beginPath();
    for (let index = 0; index < 48; index++) {
      const angle = (index / 48) * FULL_TURN;
      const reach =
        SHADOW.radius + 5 * Math.sin(angle * 5 + now * 6) + 4 * Math.sin(angle * 3 - now * 4);
      context.lineTo(shadow.x + Math.cos(angle) * reach, shadow.y + Math.sin(angle) * reach);
    }
    context.closePath();
    context.fillStyle = "#07051a";
    context.fill();
    context.strokeStyle = "#8f73ff";
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = "#ff5c7a";
    for (const eye of [-13, 13]) {
      context.beginPath();
      context.ellipse(shadow.x + eye, shadow.y - 4, 6, 9, 0, 0, FULL_TURN);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  private light(player: Player, mine: boolean): void {
    const { context } = this;
    const colour = LIGHT_COLOURS[player.seat] ?? "#ffffff";
    if (player.lit) {
      context.globalAlpha = 0.25 + 0.75 * player.glow;
      const rgb = [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16)).join(" ");
      this.glow(player, 70, rgb, 0.8);
      context.globalAlpha = 1;
    }
    context.beginPath();
    context.arc(player.x, player.y, LIGHT.radius, 0, FULL_TURN);
    context.fillStyle = player.lit ? "#ffffff" : "#2a2b45";
    context.fill();
    context.lineWidth = 5;
    context.strokeStyle = player.lit ? colour : "#666a8a";
    context.stroke();

    context.fillStyle = player.lit ? "#1b1a3a" : "#8a8fb0";
    for (const eye of [-5, 5]) {
      context.beginPath();
      context.arc(player.x + eye, player.y - 2, 2.6, 0, FULL_TURN);
      context.fill();
    }

    // The ring shows how much brightness is left, or how far a rescue is.
    const share = player.lit ? player.glow : player.revive;
    if (share < 1 && (player.lit || share > 0)) {
      context.beginPath();
      context.arc(player.x, player.y, LIGHT.radius + 9, -FULL_TURN / 4, (share - 0.25) * FULL_TURN);
      context.lineWidth = 4;
      context.strokeStyle = player.lit ? "#ffb0a8" : "#5fe0a8";
      context.stroke();
    }

    const note = mine ? " (you)" : player.isBot ? " (bot)" : player.away ? " (away)" : "";
    const label = `${player.name}${note}`;
    context.font = "600 15px system-ui, sans-serif";
    const width = context.measureText(label).width + 18;
    context.fillStyle = "rgb(11 18 32 / 80%)";
    context.beginPath();
    context.roundRect(player.x - width / 2, player.y + 30, width, 24, 11);
    context.fill();
    context.fillStyle = colour;
    context.fillText(label, player.x, player.y + 42.5);
  }
}
