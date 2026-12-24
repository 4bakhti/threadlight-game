import { MIN_PLAYERS } from "../shared/config.ts";
import type { GameState } from "../shared/state.ts";
import { element } from "./dom.ts";
import { clock, endMessage, lobbyHint } from "./texts.ts";

const start = element<HTMLButtonElement>("start");

/** Shows the screen that belongs to the phase, and fills in its text. */
export function showScreens(state: GameState, me: string): void {
  const ended = state.phase === "won" || state.phase === "lost";
  element("lobby").hidden = state.phase !== "lobby";
  element("game").hidden = state.phase === "lobby";
  element("end").hidden = !ended;

  if (state.phase === "lobby") {
    element("crew").replaceChildren(
      ...state.players.map((player) => {
        const item = document.createElement("li");
        const notes = [player.id === me && "you", player.id === state.host && "host"];
        const note = notes.filter(Boolean).join(", ");
        item.textContent = note ? `${player.name} (${note})` : player.name;
        return item;
      }),
    );
    start.hidden = state.host !== me;
    start.disabled = state.players.length < MIN_PLAYERS;
    element("lobby-hint").textContent = lobbyHint(state, me);
    return;
  }

  element("level").textContent = `${state.level + 1} of ${state.levels}`;
  element("stars").textContent = `${state.collected} of ${state.goal}`;
  const timer = element("timer");
  timer.textContent = clock(state.timeLeft);
  timer.classList.toggle("urgent", state.timeLeft <= 10);
  element<HTMLProgressElement>("dawn").value = 1 - state.timeLeft / state.seconds;
  if (ended) {
    const { title, text } = endMessage(state);
    element("end-title").textContent = title;
    element("end-text").textContent = text;
  }
}
