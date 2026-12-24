import { LEVELS, MIN_PLAYERS } from "../shared/config.ts";
import type { Difficulty } from "../shared/difficulty.ts";
import { MESSAGE } from "../shared/messages.ts";
import { nextLevel } from "../shared/painting.ts";
import type { Picture } from "../shared/picture.ts";
import type { GameState } from "../shared/state.ts";
import { element } from "./dom.ts";
import { dotsFromPhoto, loadPhoto } from "./photo.ts";
import { lobbyHint, startLabel } from "./texts.ts";

interface BuiltIn {
  title: string;
  file: string;
  credit?: string;
}

/** Sources and licences are in public/pictures/CREDITS.txt. */
const BUILT_IN: BuiltIn[] = [
  { title: "Whale", file: "pictures/whale.svg" },
  {
    title: "Parliament",
    file: "pictures/parliament.jpg",
    credit: "Photo: Chasingwhereabouts, CC BY-SA 4.0",
  },
  { title: "Football", file: "pictures/football.svg" },
];

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

type Send = (type: string, message?: unknown) => void;

function radios(name: string, choices: { value: string; label: string }[], send: Send): void {
  element(name).replaceChildren(
    ...choices.map(({ value, label }) => {
      const input = document.createElement("input");
      input.type = "radio";
      input.name = name;
      input.value = value;
      input.addEventListener("change", () =>
        send(MESSAGE.setup, { [name]: name === "levels" ? Number(value) : value }),
      );
      const choice = document.createElement("label");
      choice.append(input, label);
      return choice;
    }),
  );
}

function choose(name: string, value: string): void {
  for (const input of element(name).querySelectorAll("input"))
    input.checked = input.value === value;
}

/** The lobby. The host chooses, and the other players see the choices. */
export class Lobby {
  private busy = false;

  constructor(private readonly send: Send) {
    radios("difficulty", DIFFICULTIES, send);
    const levels = LEVELS.map((count) => ({ value: String(count), label: String(count) }));
    radios("levels", levels, send);
    element("start").addEventListener("click", () => send(MESSAGE.start));

    element("built-in").replaceChildren(
      ...BUILT_IN.map(({ title, file, credit }) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "quiet";
        button.textContent = title;
        button.addEventListener("click", () => this.usePhoto(file, title, credit));
        return button;
      }),
    );
    const upload = element<HTMLInputElement>("photo");
    upload.addEventListener("change", async () => {
      const file = upload.files?.[0];
      // The same file can be chosen again after a mistake.
      upload.value = "";
      if (!file) return;
      const address = URL.createObjectURL(file);
      await this.usePhoto(address, file.name.replace(/\.[^.]+$/, ""));
      URL.revokeObjectURL(address);
    });
  }

  /** A new room starts with a built-in picture, so a crew can play at once. */
  async useDefault(): Promise<void> {
    const [first] = BUILT_IN;
    if (first) await this.usePhoto(first.file, first.title, first.credit);
  }

  private async usePhoto(address: string, title: string, credit?: string): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    element("photo-error").textContent = "";
    try {
      const picture = dotsFromPhoto(await loadPhoto(address), title);
      this.send(MESSAGE.picture, credit ? { ...picture, credit } : picture);
    } catch (error) {
      element("photo-error").textContent = error instanceof Error ? error.message : String(error);
    } finally {
      this.busy = false;
    }
  }

  showPicture(picture: Picture): void {
    element("picture-title").textContent = picture.title;
    element("picture-credit").textContent = picture.credit ?? "";
    element("credit-line").hidden = !picture.credit;
  }

  show(state: GameState, me: string): void {
    const isHost = state.host === me;
    element("crew").replaceChildren(
      ...state.players.map((player) => {
        const item = document.createElement("li");
        const notes = [player.id === me && "you", player.id === state.host && "host"];
        const note = notes.filter(Boolean).join(", ");
        item.textContent = note ? `${player.name} (${note})` : player.name;
        return item;
      }),
    );
    choose("difficulty", state.difficulty);
    choose("levels", String(state.levels));
    element<HTMLFieldSetElement>("choices").disabled = !isHost;
    element("picture-choice").hidden = !isHost;
    element("keep-hint").hidden = !isHost || state.patches === 0;

    const start = element<HTMLButtonElement>("start");
    start.hidden = !isHost;
    start.disabled = state.players.length < MIN_PLAYERS;
    start.textContent = startLabel(state, nextLevel(state));
    element("lobby-hint").textContent = lobbyHint(state, me);
  }
}
