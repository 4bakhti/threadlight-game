import { LIGHT } from "../shared/config.ts";
import type { Vec } from "../shared/state.ts";

/** Physical keys, so that WASD sits in the same place on every keyboard layout. */
const KEYS: Record<string, Vec> = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

/** Distance to the pointer at which the light flies at full speed. */
const FULL_SPEED_AT = 90;

/** The direction for the pressed keys, never longer than 1. */
export function directionOfKeys(pressed: Iterable<string>): Vec {
  let x = 0;
  let y = 0;
  for (const code of pressed) {
    x += KEYS[code]?.x ?? 0;
    y += KEYS[code]?.y ?? 0;
  }
  x = Math.sign(x);
  y = Math.sign(y);
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

/** The direction from a light to the pointer. It slows down close by, and rests on the light. */
export function directionTo(light: Vec, target: Vec): Vec {
  const x = target.x - light.x;
  const y = target.y - light.y;
  const distance = Math.hypot(x, y);
  if (distance < LIGHT.radius / 2) return { x: 0, y: 0 };
  const divisor = Math.max(distance, FULL_SPEED_AT);
  return { x: x / divisor, y: y / divisor };
}

/** Listens to the keyboard, and to a mouse or finger held down on the game. */
export class Controls {
  private readonly pressed = new Set<string>();
  private pointer: { id: number; x: number; y: number } | null = null;

  constructor(surface: HTMLElement) {
    addEventListener("keydown", (event) => {
      if (!KEYS[event.code] || event.target instanceof HTMLInputElement) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      this.pressed.add(event.code);
    });
    addEventListener("keyup", (event) => this.pressed.delete(event.code));

    surface.addEventListener("pointerdown", (event) => {
      if (this.pointer) return;
      surface.setPointerCapture(event.pointerId);
      this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    surface.addEventListener("pointermove", (event) => {
      if (this.pointer?.id !== event.pointerId) return;
      this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    const release = (event: PointerEvent) => {
      if (this.pointer?.id === event.pointerId) this.pointer = null;
    };
    surface.addEventListener("pointerup", release);
    surface.addEventListener("pointercancel", release);

    // The browser sends no keyup to a page that is not in front, so the light would fly on.
    addEventListener("blur", () => this.release());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.release();
    });
  }

  release(): void {
    this.pressed.clear();
    this.pointer = null;
  }

  /** Where the player wants to go. `toArena` turns a place on the page into one in the arena. */
  direction(light: Vec, toArena: (page: Vec) => Vec): Vec {
    if (this.pressed.size > 0 || !this.pointer) return directionOfKeys(this.pressed);
    return directionTo(light, toArena(this.pointer));
  }
}
