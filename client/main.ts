import { TICK_RATE } from "../shared/config.ts";
import { MESSAGE } from "../shared/messages.ts";
import { nextLevel } from "../shared/painting.ts";
import type { Picture } from "../shared/picture.ts";
import { progressOf } from "../shared/progress.ts";
import type { GameState, Vec } from "../shared/state.ts";
import {
  type Connection,
  cleanCode,
  connect,
  type Entry,
  invitedTo,
  inviteLink,
} from "./connection.ts";
import { Controls } from "./controls.ts";
import { cuesFor } from "./cues.ts";
import { element } from "./dom.ts";
import { LevelEnd } from "./level-end.ts";
import { Lobby } from "./lobby.ts";
import { Renderer } from "./renderer.ts";
import { forget, isMuted, keepSeat, load, type Save, save, setMuted, takeSeat } from "./save.ts";
import { showScreens } from "./screens.ts";
import { Sound } from "./sound.ts";
import { awayNotice, caption, continueLabel } from "./texts.ts";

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
const sound = new Sound(isMuted(localStorage), isMuted(localStorage, "music"));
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

function showNotice(text: string) {
  const notice = element("notice");
  // Screen readers would read the same text again.
  if (notice.textContent !== text) notice.textContent = text;
}

function receive(state: GameState) {
  const isNewPhase = state.phase !== latest?.phase;
  // A new round starts with every light at rest, so a key that is already down is sent again.
  if (isNewPhase) sent = { x: 0, y: 0 };
  sound.play(cuesFor(state, latest));
  sound.setMusic(state.phase !== "lobby");
  latest = state;
  renderer.receive(state, performance.now() / 1000);
  if (!connection) return;
  showScreens(state);
  showNotice(awayNotice(state, connection.me));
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
  sound.setMusic(false);
  for (const id of ["lobby", "game", "end"]) element(id).hidden = true;
  element("home").hidden = false;
  errorText.textContent = message;
  showNotice("");
  offerSave();
}

const listener = {
  snapshot: receive,
  picture: receivePicture,
  drop: () => showNotice("The connection was lost. Getting you back…"),
  back: () => {
    // The light is at rest after a return, so a key that is still down is sent again.
    sent = { x: 0, y: 0 };
    showNotice("");
  },
};

async function enter(entry: Entry, saved: Save | null = null) {
  errorText.textContent = "";
  for (const button of homeButtons) button.disabled = true;
  try {
    connection = await connect(entry, listener);
    element("room-code").textContent = connection.code;
    history.replaceState(null, "", inviteLink(connection.code));
    connection.room.onLeave(() => leaveToHome("The connection was lost. Join again."));
    element("home").hidden = true;
    if (latest) receive(latest);
    if (saved) send(MESSAGE.resume, saved);
    else if ("code" in entry && !entry.code) await lobby.useDefault();
  } catch (error) {
    errorText.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    for (const button of homeButtons) button.disabled = false;
  }
}

const create = (saved: Save | null = null) => enter({ name: nameInput.value, code: null }, saved);

homeButtons[0].addEventListener("click", () => create());
homeButtons[2].addEventListener("click", () => create(load(localStorage)));
element("join-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = cleanCode(codeInput.value);
  if (code) enter({ name: nameInput.value, code });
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

const soundButton = element<HTMLButtonElement>("sound");
const musicButton = element<HTMLButtonElement>("music");

function showAudio() {
  soundButton.ariaPressed = String(!sound.muted);
  musicButton.ariaPressed = String(!sound.musicMuted);
  musicButton.disabled = sound.muted;
}
showAudio();

function toggleSound() {
  sound.mute(!sound.muted);
  setMuted(localStorage, sound.muted);
  showAudio();
}

function toggleMusic() {
  if (sound.muted) return;
  sound.muteMusic(!sound.musicMuted);
  setMuted(localStorage, sound.musicMuted, "music");
  showAudio();
}
soundButton.addEventListener("click", toggleSound);
musicButton.addEventListener("click", toggleMusic);
// Without this the light would fly to the buttons.
element("audio").addEventListener("pointerdown", (event) => event.stopPropagation());
addEventListener("keydown", (event) => {
  if (event.repeat || event.target instanceof HTMLInputElement) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === "KeyM") toggleSound();
  if (event.code === "KeyN") toggleMusic();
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

/**
 * Keeps the seat only while the page is hidden or reloads. A copy of this tab does not find it, so a
 * second player can still join from there.
 */
function rememberSeat() {
  if (connection) keepSeat(sessionStorage, connection.room.reconnectionToken);
}
addEventListener("pagehide", rememberSeat);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) rememberSeat();
  else takeSeat(sessionStorage, null);
});

const invitedCode = invitedTo(location.search);
codeInput.value = invitedCode ?? "";
const seat = takeSeat(sessionStorage, invitedCode);
if (seat) enter({ seat });
offerSave();
