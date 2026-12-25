import { MESSAGE } from "../shared/messages.ts";
import type { GameState } from "../shared/state.ts";
import { type Connection, cleanCode, connect, invitedTo, inviteLink } from "./connection.ts";
import { element } from "./dom.ts";
import { Renderer } from "./renderer.ts";
import { showScreens } from "./screens.ts";

const nameInput = element<HTMLInputElement>("name");
const codeInput = element<HTMLInputElement>("code");
const errorText = element("home-error");
const homeButtons = [
  element<HTMLButtonElement>("create"),
  element<HTMLButtonElement>("join"),
] as const;

let connection: Connection | null = null;

const renderer = new Renderer(element<HTMLCanvasElement>("sky"));
let latest: GameState | null = null;

function receive(state: GameState) {
  latest = state;
  renderer.receive(state, performance.now() / 1000);
  if (connection) showScreens(state, connection.me);
}

/** Back to the first screen, for example after the connection was lost. */
function leaveToHome(message: string) {
  connection = null;
  latest = null;
  for (const id of ["lobby", "game", "end"]) element(id).hidden = true;
  element("home").hidden = false;
  errorText.textContent = message;
}

async function enter(code: string | null) {
  errorText.textContent = "";
  for (const button of homeButtons) button.disabled = true;
  try {
    connection = await connect(nameInput.value, code, receive);
    element("room-code").textContent = connection.code;
    history.replaceState(null, "", inviteLink(connection.code));
    connection.room.onLeave(() => leaveToHome("The connection was lost. Join again."));
    element("home").hidden = true;
    if (latest) receive(latest);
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

element("start").addEventListener("click", () => connection?.room.send(MESSAGE.start));
element("again").addEventListener("click", () => connection?.room.send(MESSAGE.again));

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

function drawFrame(milliseconds: number) {
  if (connection) renderer.draw(milliseconds / 1000, connection.me);
  requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);

codeInput.value = invitedTo(location.search) ?? "";
