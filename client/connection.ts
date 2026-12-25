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

/** Creates a room, joins one with its code, or returns to a seat that is kept. */
export type Entry = { name: string; code: string | null } | { seat: string };

export interface Listener {
  snapshot: (state: GameState) => void;
  picture: (picture: Picture) => void;
  /** The connection was lost, and the browser tries to get it back. */
  drop: () => void;
  /** The player has the same light again. */
  back: () => void;
}

function open(entry: Entry): Promise<Room> {
  if ("seat" in entry) return client.reconnect(entry.seat);
  const { name, code } = entry;
  return code ? client.joinById(code, { name }) : client.create(ROOM, { name });
}

export async function connect(entry: Entry, listener: Listener): Promise<Connection> {
  try {
    const room = await open(entry);
    // Tries again from the first second on, and often enough for the time that a seat is kept.
    Object.assign(room.reconnection, { minUptime: 0, maxDelay: 2000 });
    // A key that was pressed without a connection means nothing when it is back.
    room.reconnection.maxEnqueuedMessages = 0;
    room.onMessage(SNAPSHOT, listener.snapshot);
    room.onMessage(PICTURE, listener.picture);
    room.onDrop(listener.drop);
    room.onReconnect(() => {
      listener.back();
      // The picture may be another one by now.
      room.send(MESSAGE.hello);
    });
    room.send(MESSAGE.hello);
    return { room, code: room.roomId, me: room.sessionId };
  } catch (error) {
    if ("seat" in entry) throw new Error("Your place in the crew is gone. Join again.");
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
