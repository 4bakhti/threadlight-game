import { MIN_PLAYERS } from "../shared/config.ts";
import { MESSAGE } from "../shared/messages.ts";
import { canPlay, holesIn } from "../shared/painting.ts";
import type { GameState } from "../shared/state.ts";
import { element } from "./dom.ts";
import { endMessage, levelLabel } from "./texts.ts";

type Send = (type: string, message?: unknown) => void;

/** The card after a level: what happened, all levels, and what the host can do next. */
export class LevelEnd {
  private drawn = "";
  private state: GameState | null = null;

  constructor(
    private readonly send: Send,
    download: (state: GameState) => Promise<void>,
  ) {
    const play = (level: number | undefined) => this.send(MESSAGE.play, { level });
    element("next").addEventListener("click", () => play(this.state?.reached));
    element("retry").addEventListener("click", () => play(this.state?.level));
    element("finish").addEventListener("click", () => this.send(MESSAGE.finish));
    element("download").addEventListener("click", async () => {
      if (!this.state) return;
      try {
        await download(this.state);
      } catch (error) {
        element("end-text").textContent = error instanceof Error ? error.message : String(error);
      }
    });
    element("again").addEventListener("click", () => this.send(MESSAGE.again));
  }

  show(state: GameState, me: string): void {
    this.state = state;
    if (!["won", "lost", "finished"].includes(state.phase)) {
      this.drawn = "";
      return;
    }
    const { phase, level, reached, levels, painted, host, players } = state;
    // Redrawing the buttons for every update would take the focus away from them.
    const now = JSON.stringify([phase, level, reached, painted, host, players.length, me]);
    if (now === this.drawn) return;
    this.drawn = now;

    const isHost = host === me;
    const canStart = isHost && players.length >= MIN_PLAYERS;
    const { title, text } = endMessage(state, me);
    element("end-title").textContent = title;
    element("end-text").textContent = text;

    const wantsNext = reached < levels && phase !== "finished";
    const holes = holesIn(state, level).length;
    this.button("next", isHost && wantsNext, canStart).textContent =
      holes > 0 ? "Move on with holes" : `Play level ${reached + 1}`;
    this.button("retry", isHost && holes > 0 && phase !== "finished", canStart);
    this.button("finish", isHost && reached >= levels && phase !== "finished", true);
    this.button("download", phase === "finished", true);
    this.button("again", isHost, true).textContent =
      phase === "finished" ? "New picture" : "Back to the lobby";

    element("map").replaceChildren(
      ...painted.map((_, index) => {
        const missing = holesIn(state, index).length;
        const button = document.createElement("button");
        button.type = "button";
        button.disabled = !canStart || !canPlay(state, index);
        button.className = index >= reached ? "new" : missing > 0 ? "holes" : "full";
        button.ariaLabel = levelLabel(index, reached, missing);
        button.title = button.ariaLabel;
        button.append(String(index + 1));
        const note = document.createElement("small");
        note.textContent = index >= reached ? "–" : missing > 0 ? `${missing} left` : "✓";
        button.append(note);
        button.addEventListener("click", () => this.send(MESSAGE.play, { level: index }));
        const item = document.createElement("li");
        item.append(button);
        return item;
      }),
    );
  }

  private button(id: string, visible: boolean, enabled: boolean): HTMLButtonElement {
    const button = element<HTMLButtonElement>(id);
    button.hidden = !visible;
    button.disabled = !enabled;
    return button;
  }
}
