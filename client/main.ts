import type { GameState } from "../shared/state.ts";
import { type Connection, cleanCode, connect, invitedTo, inviteLink } from "./connection.ts";
import { element } from "./dom.ts";

const nameInput = element<HTMLInputElement>("name");
const codeInput = element<HTMLInputElement>("code");
const errorText = element("home-error");
const homeButtons = [
  element<HTMLButtonElement>("create"),
  element<HTMLButtonElement>("join"),
] as const;

let connection: Connection | null = null;

function showState(state: GameState) {
  element("crew").replaceChildren(
    ...state.players.map((player) => {
      const item = document.createElement("li");
      item.textContent = player.name;
      return item;
    }),
  );
}

async function enter(code: string | null) {
  errorText.textContent = "";
  for (const button of homeButtons) button.disabled = true;
  try {
    connection = await connect(nameInput.value, code, showState);
    element("room-code").textContent = connection.code;
    history.replaceState(null, "", inviteLink(connection.code));
    element("home").hidden = true;
    element("lobby").hidden = false;
  } catch (error) {
    errorText.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    for (const button of homeButtons) button.disabled = false;
  }
}

homeButtons[0].addEventListener("click", () => enter(null));
element("join-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = cleanCode(codeInput.value);
  if (code) enter(code);
  else errorText.textContent = "A room code has 4 letters.";
});

element("copy").addEventListener("click", async (event) => {
  if (!connection) return;
  const button = event.currentTarget as HTMLButtonElement;
  try {
    await navigator.clipboard.writeText(inviteLink(connection.code));
    button.textContent = "Link copied";
  } catch {
    button.textContent = "Copy the address of this page instead";
  }
  setTimeout(() => {
    button.textContent = "Copy invite link";
  }, 2000);
});

codeInput.value = invitedTo(location.search) ?? "";
