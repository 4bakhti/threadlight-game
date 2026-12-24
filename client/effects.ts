import type { EventKind, GameEvent, Vec } from "../shared/state.ts";

const COLOURS: Record<EventKind, string> = {
  catch: "255 224 138",
  trap: "255 224 138",
  miss: "120 130 170",
  snap: "255 107 107",
  cut: "199 184 255",
  out: "255 107 107",
  revive: "95 224 168",
};

const WORDS: Partial<Record<EventKind, string>> = {
  trap: "+4",
  snap: "Snap!",
  cut: "Cut!",
  out: "Light out!",
  revive: "Back again!",
};

const BURST_SECONDS = 0.6;
const WORD_SECONDS = 1;
const FLIGHT_SECONDS = 0.8;

/** Short effects that follow from events. They only decorate, and never change the game. */
export class Effects {
  private bursts: { event: GameEvent; start: number }[] = [];
  private flights: { from: Vec; to: Vec; start: number }[] = [];

  add(event: GameEvent, now: number): void {
    this.bursts.push({ event, start: now });
  }

  /** Lets a caught star fly to its place in the constellation. */
  fly(from: Vec, to: Vec, now: number): void {
    this.flights.push({ from, to, start: now });
  }

  /** How many caught stars are still on their way. */
  get flying(): number {
    return this.flights.length;
  }

  clear(): void {
    this.bursts = [];
    this.flights = [];
  }

  draw(context: CanvasRenderingContext2D, now: number): void {
    this.bursts = this.bursts.filter(({ start }) => now - start < WORD_SECONDS);
    this.flights = this.flights.filter(({ start }) => now - start < FLIGHT_SECONDS);

    for (const { event, start } of this.bursts) {
      const age = now - start;
      const colour = COLOURS[event.kind];
      const share = age / BURST_SECONDS;
      if (share < 1) {
        context.fillStyle = `rgb(${colour} / ${1 - share})`;
        for (let spark = 0; spark < 14; spark++) {
          const angle = (spark / 14) * Math.PI * 2;
          const reach = 60 * Math.sqrt(share);
          context.beginPath();
          context.arc(
            event.x + Math.cos(angle) * reach,
            event.y + Math.sin(angle) * reach,
            4 * (1 - share),
            0,
            Math.PI * 2,
          );
          context.fill();
        }
      }
      const word = WORDS[event.kind];
      if (!word) continue;
      context.fillStyle = `rgb(${colour} / ${1 - age / WORD_SECONDS})`;
      context.font = "800 28px system-ui, sans-serif";
      context.fillText(word, event.x, event.y - 34 - age * 24);
    }

    for (const { from, to, start } of this.flights) {
      const age = Math.max(0, now - start) / FLIGHT_SECONDS;
      const share = age * age * (3 - 2 * age);
      context.fillStyle = "#fff3c4";
      context.beginPath();
      context.arc(
        from.x + (to.x - from.x) * share,
        from.y + (to.y - from.y) * share,
        6,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  }
}
