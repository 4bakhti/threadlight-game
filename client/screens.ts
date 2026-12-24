import type { GameState } from "../shared/state.ts";
import { element } from "./dom.ts";
import { clock, endMessage } from "./texts.ts";

/** Shows the screen that belongs to the phase, and fills in its text. */
export function showScreens(state: GameState): void {
  const ended = state.phase === "won" || state.phase === "lost";
  element("lobby").hidden = state.phase !== "lobby";
  element("game").hidden = state.phase === "lobby";
  element("end").hidden = !ended;

  if (state.phase === "lobby") return;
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
