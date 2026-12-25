import { TICK_RATE } from "../shared/config.ts";
import { MESSAGE } from "../shared/messages.ts";
import { nextLevel } from "../shared/painting.ts";
import type { Picture } from "../shared/picture.ts";
import { progressOf } from "../shared/progress.ts";
import type { GameState, Vec } from "../shared/state.ts";
import { type Connection, cleanCode, connect, invitedTo, inviteLink } from "./connection.ts";
import { Controls } from "./controls.ts";
import { element } from "./dom.ts";
import { LevelEnd } from "./level-end.ts";
import { Lobby } from "./lobby.ts";
import { Renderer } from "./renderer.ts";
import { forget, load, type Save, save } from "./save.ts";
import { showScreens } from "./screens.ts";
import { caption, continueLabel } from "./texts.ts";

const nameInput = element<HTMLInputElement>("name");
const codeInput = element<HTMLInputElement>("code");
const errorText = element("home-error");
const homeButtons = [
  element<HTMLButtonElement>("create"),
  element<HTMLButtonElement>("join"),
  element<HTMLButtonElement>("continue"),
] as const;

let connection: Connection | null = null;

const renderer = new Renderer(element<HTMLCanvasElement>("sky"));
const controls = new Controls(element("game"));
const send = (type: string, message?: unknown) => connection?.room.send(type, message);
const lobby = new Lobby(send);
const levelEnd = new LevelEnd(send, async (state) => {
  const title = currentPicture?.title ?? "Picture";
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    await renderer.picture.toImage(caption(title, state), currentPicture?.credit),
  );
  link.download = `threadlight-${title}.png`;
  link.click();
  // The browser needs the address until the download has started.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
});
let currentPicture: Picture | null = null;
let latest: GameState | null = null;
let sent: Vec = { x: 0, y: 0 };

function receive(state: GameState) {
  const isNewPhase = state.phase !== latest?.phase;
  // A new round starts with every light at rest, so a key that is already down is sent again.
  if (isNewPhase) sent = { x: 0, y: 0 };
  latest = state;
  renderer.receive(state, performance.now() / 1000);
  if (!connection) return;
  showScreens(state);
  lobby.show(state, connection.me);
  levelEnd.show(state, connection.me);
  if (isNewPhase && state.host === connection.me) remember(state);
}

/** After every level the host's browser keeps the picture, so the crew can go on another day. */
function remember(state: GameState) {
  if (!currentPicture || !["won", "lost", "finished"].includes(state.phase)) return;
  if (nextLevel(state) === null) forget(localStorage);
  else save(localStorage, { picture: currentPicture, progress: progressOf(state) });
}

/** Offers to continue on the first screen, when this browser remembers a picture. */
function offerSave() {
  const saved = load(localStorage);
  const button = element("continue");
  button.hidden = !saved;
  if (!saved) return;
  const { picture, progress } = saved;
  button.textContent = continueLabel(picture.title, progress.levels, nextLevel(progress));
}

function receivePicture(picture: Picture) {
  renderer.picture.setPicture(picture);
  if (latest) renderer.picture.update(latest, performance.now() / 1000);
  currentPicture = picture;
  lobby.showPicture(picture);
}

/** Back to the first screen, for example after the connection was lost. */
function leaveToHome(message: string) {
  connection = null;
  latest = null;
  for (const id of ["lobby", "game", "end"]) element(id).hidden = true;
  element("home").hidden = false;
  errorText.textContent = message;
  offerSave();
}

async function enter(code: string | null, saved: Save | null = null) {
  errorText.textContent = "";
  for (const button of homeButtons) button.disabled = true;
  try {
    connection = await connect(nameInput.value, code, receive, receivePicture);
    element("room-code").textContent = connection.code;
    history.replaceState(null, "", inviteLink(connection.code));
    connection.room.onLeave(() => leaveToHome("The connection was lost. Join again."));
    element("home").hidden = true;
    if (latest) receive(latest);
    if (saved) send(MESSAGE.resume, saved);
    else if (!code) await lobby.useDefault();
  } catch (error) {
    errorText.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    for (const button of homeButtons) button.disabled = false;
  }
}

homeButtons[0].addEventListener("click", () => enter(null));
homeButtons[2].addEventListener("click", () => enter(null, load(localStorage)));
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

/** Tells the server where this player wants to go, when that changed. */
function sendInput() {
  const me = latest?.players.find((player) => player.id === connection?.me);
  if (!me || latest?.phase !== "playing") return;
  const wanted = controls.direction(me, (page) => renderer.toArena(page));
  if (Math.hypot(wanted.x - sent.x, wanted.y - sent.y) < 0.02 && (wanted.x || wanted.y)) return;
  if (wanted.x === sent.x && wanted.y === sent.y) return;
  sent = wanted;
  connection?.room.send(MESSAGE.input, wanted);
}
setInterval(sendInput, 1000 / TICK_RATE);

const preview = element<HTMLCanvasElement>("preview");
const lobbyPreview = element<HTMLCanvasElement>("lobby-preview");
let previewVersion = 0;
let previewLevel: number | undefined;

function drawFrame(milliseconds: number) {
  if (connection) renderer.draw(milliseconds / 1000, connection.me);
  if (previewVersion !== renderer.picture.version || previewLevel !== latest?.level) {
    previewVersion = renderer.picture.version;
    previewLevel = latest?.level;
    renderer.picture.drawPreview(preview, latest?.patches ? latest.level : null);
    renderer.picture.drawPreview(lobbyPreview, null);
  }
  requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);

codeInput.value = invitedTo(location.search) ?? "";
offerSave();
