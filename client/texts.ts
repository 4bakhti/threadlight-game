import { MIN_PLAYERS } from "../shared/config.ts";
import type { GameState, Player } from "../shared/state.ts";

export function lobbyHint(state: GameState, me: string): string {
  if (state.players.length < MIN_PLAYERS)
    return "Invite a friend or add a bot. It takes two to hold a thread.";
  if (state.host === me) return "Everyone here? Then start.";
  const host = state.players.find((player) => player.id === state.host);
  return `${host?.name ?? "The host"} starts the round.`;
}

/** A player in the lobby, with what they are. */
export function playerLabel(player: Player, host: string | null, me: string): string {
  const notes = [
    player.id === me && "you",
    player.id === host && "host",
    player.isBot && "bot",
    player.away && "away",
  ];
  const note = notes.filter(Boolean).join(", ");
  return note ? `${player.name} (${note})` : player.name;
}

/** Tells the crew about lost connections. It is empty when everyone is here. */
export function awayNotice(state: GameState, me: string): string {
  const away = state.players.filter((player) => player.away && player.id !== me);
  if (away.length === 0) return "";
  const names = new Intl.ListFormat("en").format(away.map((player) => player.name));
  return state.phase === "playing"
    ? `${names} lost the connection. A bot flies for them until they are back.`
    : `${names} lost the connection. We keep their place for a moment.`;
}

/** What the start button does. `next` is the level the crew would play. */
export function startLabel(state: GameState, next: number | null): string {
  const isRunning = state.patches > 0 && next !== null;
  return isRunning ? `Continue with level ${next + 1} of ${state.levels}` : "Start";
}

/** The button on the first screen for a picture that this browser remembers. */
export function continueLabel(title: string, levels: number, next: number | null): string {
  return next === null ? `Continue ${title}` : `Continue ${title}, level ${next + 1} of ${levels}`;
}

/** Seconds as a clock, such as 1:24. It shows 0:01 until the time is really over. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Describes a level of the map for screen readers and as a tooltip. */
export function levelLabel(index: number, reached: number, holes: number): string {
  const name = `Level ${index + 1}`;
  if (index >= reached) return `${name}, not played yet`;
  return holes > 0 ? `${name}, ${holes} patches missing` : `${name}, complete`;
}

function hostChooses(state: GameState, me: string): string {
  if (state.host === me)
    return state.players.length < MIN_PLAYERS
      ? " Invite a friend to go on, or add a bot in the lobby."
      : "";
  const host = state.players.find((player) => player.id === state.host);
  return ` ${host?.name ?? "The host"} chooses what is next.`;
}

function crewOf(state: GameState): string {
  return new Intl.ListFormat("en").format(state.players.map((player) => player.name));
}

/** The line below a downloaded picture. */
export function caption(title: string, state: GameState): string {
  return `${title}, painted with starlight by ${crewOf(state)} · Threadlight`;
}

export function endMessage(state: GameState, me: string): { title: string; text: string } {
  const level = `Level ${state.level + 1}`;
  const next = hostChooses(state, me);
  if (state.phase === "finished") {
    const isWhole = !state.painted.join("").includes("0");
    return {
      title: isWhole ? "Your picture is complete!" : "Your picture, with a few holes",
      text: `Painted by ${crewOf(state)}.${isWhole ? "" : " You can still go back and fill the holes."}`,
    };
  }
  if (state.phase === "won") {
    const left = Math.round(state.timeLeft);
    const seconds = `${left} ${left === 1 ? "second" : "seconds"}`;
    return {
      title: `${level} is complete!`,
      text: `Your crew did it with ${seconds} left.${next}`,
    };
  }
  const caught = `You painted ${state.collected} of ${state.goal} patches.`;
  return state.lostBecause === "dark"
    ? { title: "All lights are out", text: `${level}: ${caught}${next}` }
    : { title: "Dawn has come", text: `${level}: ${caught}${next}` };
}
