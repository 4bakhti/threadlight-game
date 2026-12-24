import { Client, type Room } from "@colyseus/sdk";
import { SERVER_PORT } from "../shared/config.ts";
import { MESSAGE, PICTURE, ROOM, SNAPSHOT } from "../shared/messages.ts";
import type { Picture } from "../shared/picture.ts";
import type { GameState } from "../shared/state.ts";

/** In development the server runs on its own port. Otherwise it also serves this page. */
const address = import.meta.env.DEV
  ? `${location.protocol}//${location.hostname}:${SERVER_PORT}`
  : location.origin;
const client = new Client(address);

export interface Connection {
  room: Room;
  code: string;
  /** Id of this player in the game state. */
  me: string;
}

function explain(error: unknown): Error {
  const message = error instanceof Error ? error.message : "";
  if (/not found/i.test(message)) return new Error("There is no room with that code.");
  if (/locked|full/i.test(message))
    return new Error("That room is full, or its round has already started.");
  return new Error("The server cannot be reached. Try again in a moment.");
}

/** Creates a room, or joins one when a code is given. */
export async function connect(
  name: string,
  code: string | null,
  onSnapshot: (state: GameState) => void,
  onPicture: (picture: Picture) => void,
): Promise<Connection> {
  try {
    const room = code ? await client.joinById(code, { name }) : await client.create(ROOM, { name });
    room.onMessage(SNAPSHOT, onSnapshot);
    room.onMessage(PICTURE, onPicture);
    room.send(MESSAGE.hello);
    return { room, code: room.roomId, me: room.sessionId };
  } catch (error) {
    throw explain(error);
  }
}

export function inviteLink(code: string): string {
  const link = new URL(location.href);
  link.search = "";
  link.hash = "";
  link.searchParams.set("room", code);
  return link.toString();
}

/** The code from an invite link, or null. */
export function invitedTo(search: string): string | null {
  return cleanCode(new URLSearchParams(search).get("room") ?? "");
}

export function cleanCode(text: string): string | null {
  const code = text.trim().toUpperCase();
  return /^[A-Z]{4}$/.test(code) ? code : null;
}
