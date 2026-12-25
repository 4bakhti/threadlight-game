import { matchMaker } from "@colyseus/core";
import type { Room as Client } from "@colyseus/sdk";
import { afterAll, beforeAll, expect, test } from "vitest";
import { MAX_PLAYERS } from "../shared/config.ts";
import { MESSAGE, PICTURE, ROOM } from "../shared/messages.ts";
import type { Picture } from "../shared/picture.ts";
import type { GameState } from "../shared/state.ts";
import type { CrewRoom } from "./room.ts";
import { startTestServer, watch } from "./testing.ts";

let server: Awaited<ReturnType<typeof startTestServer>>;
beforeAll(async () => {
  server = await startTestServer();
});
afterAll(() => server.stop());

const names = (state: { players: { name: string }[] }) => state.players.map(({ name }) => name);

test("a second player joins the same room with the code", async () => {
  const host = await server.client().create(ROOM, { name: "Ada" });
  expect(host.roomId).toMatch(/^[A-Z]{4}$/);
  const guest = await server.client().joinById(host.roomId, { name: "Grace" });
  const [seenByHost, seenByGuest] = await Promise.all([
    watch(host).until((state) => state.players.length === 2),
    watch(guest).until((state) => state.players.length === 2),
  ]);
  expect(names(seenByHost)).toEqual(["Ada", "Grace"]);
  expect(names(seenByGuest)).toEqual(["Ada", "Grace"]);
});

test("a wrong code is refused", async () => {
  await expect(server.client().joinById("AAAA", {})).rejects.toThrow();
});

test("a full room refuses one more player", async () => {
  const host = await server.client().create(ROOM, {});
  for (let count = 1; count < MAX_PLAYERS; count++) {
    await server.client().joinById(host.roomId, {});
  }
  await expect(server.client().joinById(host.roomId, {})).rejects.toThrow();
});

test("a player who leaves is removed from the crew", async () => {
  const host = await server.client().create(ROOM, { name: "Ada" });
  const guest = await server.client().joinById(host.roomId, { name: "Grace" });
  const seen = watch(host);
  await seen.until((state) => state.players.length === 2);
  await guest.leave();
  expect(names(await seen.until((state) => state.players.length === 1))).toEqual(["Ada"]);
});

/** Two connected clients in a room whose round has started. */
async function playingPair() {
  const host = await server.client().create(ROOM, {});
  const guest = await server.client().joinById(host.roomId, {});
  const room = matchMaker.getLocalRoomById(host.roomId) as CrewRoom;
  host.send(MESSAGE.start);
  const seen = watch(host);
  await seen.until((state) => state.phase === "playing");
  return { host, guest, room, seen };
}

test("the server runs the round and moves a light by its input", async () => {
  const { host, guest, seen } = await playingPair();
  const before = await seen.until((state) => state.phase === "playing");
  host.send(MESSAGE.input, { x: 0, y: -1 });
  const after = await seen.until((state) => state.timeLeft < before.timeLeft - 0.3);
  const height = (state: typeof before, id: string) =>
    state.players.find((player) => player.id === id)?.y ?? Number.NaN;
  expect(height(after, host.sessionId)).toBeLessThan(height(before, host.sessionId) - 20);
  expect(height(after, guest.sessionId)).toBe(height(before, guest.sessionId));
});

test("a client cannot change the state directly", async () => {
  const { host, room, seen } = await playingPair();
  const start = room.game.timeLeft;
  host.send(MESSAGE.input, { x: 5000, y: 0, collected: 99, timeLeft: 9999 });
  host.send(MESSAGE.input, { collected: 99 });
  const after = await seen.until((state) => state.timeLeft < start - 0.3);
  expect(after.collected).toBeLessThan(5);
  const me = after.players.find((player) => player.id === host.sessionId);
  expect(Math.hypot(me?.input.x ?? 0, me?.input.y ?? 0)).toBeLessThanOrEqual(1);
});

test("a client that sends a forged state is disconnected and changes nothing", async () => {
  const { host, room } = await playingPair();
  const left = new Promise((resolve) => host.onLeave(resolve));
  host.send("snapshot", { ...room.game, collected: 99 });
  await left;
  await expect.poll(() => room.game.players.length).toBe(1);
  expect(room.game.collected).toBeLessThan(5);
});

test("only the host can start, and not alone", async () => {
  const host = await server.client().create(ROOM, {});
  const room = matchMaker.getLocalRoomById(host.roomId) as CrewRoom;
  const seen = watch(host);
  host.send(MESSAGE.start);
  const guest = await server.client().joinById(host.roomId, {});
  guest.send(MESSAGE.start);
  await seen.until((state) => state.players.length === 2);
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(room.game.phase).toBe("lobby");
  host.send(MESSAGE.start);
  await seen.until((state) => state.phase === "playing");
});

test("a crew can win, go back to the lobby and play again", async () => {
  const { host, room, seen } = await playingPair();
  await expect(server.client().joinById(host.roomId, {})).rejects.toThrow();
  room.game.collected = room.game.goal;
  await seen.until((state) => state.phase === "won");
  host.send(MESSAGE.again);
  const lobby = await seen.until((state) => state.phase === "lobby");
  expect(lobby).toMatchObject({ collected: 0, host: host.sessionId });
  await server.client().joinById(host.roomId, {});
  host.send(MESSAGE.start);
  const next = await seen.until((state) => state.phase === "playing");
  expect(next.players).toHaveLength(3);
});

test("play again does nothing while a round is running", async () => {
  const { host, room, seen } = await playingPair();
  host.send(MESSAGE.again);
  await seen.until((state) => state.timeLeft < state.seconds - 0.3);
  expect(room.game.phase).toBe("playing");
});

test("the crew returns to the lobby when only one player is left", async () => {
  const { guest, seen } = await playingPair();
  await guest.leave();
  const lobby = await seen.until((state) => state.phase === "lobby");
  expect(lobby.players).toHaveLength(1);
});

const picture: Picture = { title: "Test", cols: 200, rows: 200, colors: "AbC+".repeat(40_000) };

test("everyone gets the host's picture, also a friend who joins later", async () => {
  const host = await server.client().create(ROOM, {});
  const early = await server.client().joinById(host.roomId, {});
  const received = new Promise<Picture>((resolve) => early.onMessage(PICTURE, resolve));
  watch(host);
  watch(early);
  host.send(MESSAGE.picture, picture);
  expect(await received).toEqual(picture);
  const late = await server.client().joinById(host.roomId, {});
  const receivedLate = new Promise<Picture>((resolve) => late.onMessage(PICTURE, resolve));
  watch(late);
  expect(await receivedLate).toEqual(picture);
});

test("only the host chooses, and only valid choices count", async () => {
  const host = await server.client().create(ROOM, {});
  const guest = await server.client().joinById(host.roomId, {});
  const seen = watch(host);
  guest.send(MESSAGE.setup, { difficulty: "easy", levels: 20 });
  guest.send(MESSAGE.picture, picture);
  await seen.until((state) => state.players.length === 2);
  host.send(MESSAGE.picture, { ...picture, cols: 9999 });
  host.send(MESSAGE.setup, { levels: 7 });
  host.send(MESSAGE.setup, { difficulty: "hard", levels: 10 });
  const state = await seen.until((next) => next.difficulty !== "medium");
  expect(state).toMatchObject({ difficulty: "hard", levels: 10 });
  const room = matchMaker.getLocalRoomById(host.roomId) as unknown as { picture: Picture | null };
  expect(room.picture).toBeNull();
});

test("the host moves on with holes, and later goes back to fill them", async () => {
  const { host, guest, room, seen } = await playingPair();
  room.game.timeLeft = 0.01;
  await seen.until((state) => state.phase === "lost");
  guest.send(MESSAGE.play, { level: 1 });
  host.send(MESSAGE.play, { level: 3 });
  host.send(MESSAGE.play, { level: 1 });
  const second = await seen.until((state) => state.phase === "playing");
  expect(second.level).toBe(1);
  room.game.timeLeft = 0.01;
  await seen.until((state) => state.phase === "lost");
  const friend = await server.client().joinById(host.roomId, {});
  watch(friend);
  host.send(MESSAGE.play, { level: 0 });
  const back = await seen.until((state) => state.phase === "playing");
  expect(back).toMatchObject({ level: 0, reached: 2 });
  expect(back.players).toHaveLength(3);
});

test("a crew that loses a player goes on with the same picture", async () => {
  const { host, guest, room, seen } = await playingPair();
  room.game.timeLeft = 0.01;
  await seen.until((state) => state.phase === "lost");
  host.send(MESSAGE.play, { level: 1 });
  await seen.until((state) => state.phase === "playing");
  await guest.leave();
  const lobby = await seen.until((state) => state.phase === "lobby");
  expect(lobby.reached).toBe(1);
  await server.client().joinById(host.roomId, {});
  host.send(MESSAGE.start);
  const next = await seen.until((state) => state.phase === "playing");
  expect(next.level).toBe(1);
});

test("a host goes on with a saved picture, and damaged progress is refused", async () => {
  const host = await server.client().create(ROOM, {});
  const guest = await server.client().joinById(host.roomId, {});
  const seen = watch(host);
  watch(guest);
  const progress = {
    difficulty: "hard",
    levels: 10,
    patches: 25,
    painted: ["1".repeat(25), `${"1".repeat(24)}0`, ...Array(8).fill("0".repeat(25))],
    reached: 2,
  };
  host.send(MESSAGE.resume, { picture, progress: { ...progress, reached: 99 } });
  host.send(MESSAGE.resume, { picture, progress });
  const lobby = await seen.until((state) => state.patches > 0);
  expect(lobby).toMatchObject(progress);
  host.send(MESSAGE.start);
  const state = await seen.until((next) => next.phase === "playing");
  expect(state).toMatchObject({ level: 2, reached: 2 });
});

test("one person plays with a bot that moves through the same inputs", async () => {
  const host = await server.client().create(ROOM, { name: "Ada" });
  const seen = watch(host);
  host.send(MESSAGE.addBot);
  const lobby = await seen.until((state) => state.players.length === 2);
  const [, bot] = lobby.players;
  expect(bot).toMatchObject({ isBot: true, name: "Nova" });
  expect(lobby.host).toBe(host.sessionId);
  host.send(MESSAGE.start);
  const start = await seen.until((state) => state.phase === "playing");
  const later = await seen.until((state) => state.timeLeft < start.timeLeft - 1);
  const place = (state: typeof start) => state.players.find((player) => player.isBot);
  expect(place(later)?.input).not.toEqual({ x: 0, y: 0 });
  expect(place(later)?.x).not.toBe(place(start)?.x);
});

test("only the host adds and removes bots, and only bots can be removed", async () => {
  const host = await server.client().create(ROOM, {});
  const guest = await server.client().joinById(host.roomId, {});
  const seen = watch(host);
  guest.send(MESSAGE.addBot);
  host.send(MESSAGE.addBot);
  const full = await seen.until((state) => state.players.length >= 3);
  expect(full.players).toHaveLength(3);
  const bot = full.players.find((player) => player.isBot);
  guest.send(MESSAGE.removeBot, { id: bot?.id });
  host.send(MESSAGE.removeBot, { id: guest.sessionId });
  host.send(MESSAGE.removeBot, null);
  host.send(MESSAGE.removeBot, { id: bot?.id });
  const after = await seen.until((state) => state.players.length < 3);
  expect(after.players.map((player) => player.id)).toEqual([host.sessionId, guest.sessionId]);
});

test("a friend takes the seat of a bot when the crew is full", async () => {
  const host = await server.client().create(ROOM, {});
  const seen = watch(host);
  for (let count = 0; count < MAX_PLAYERS + 1; count++) host.send(MESSAGE.addBot);
  const full = await seen.until((state) => state.players.length === MAX_PLAYERS);
  expect(new Set(full.players.map((player) => player.name)).size).toBe(MAX_PLAYERS);
  const friend = await server.client().joinById(host.roomId, { name: "Grace" });
  const joined = await seen.until((state) =>
    state.players.some((player) => player.id === friend.sessionId),
  );
  expect(joined.players).toHaveLength(MAX_PLAYERS);
  expect(joined.players.filter((player) => player.isBot)).toHaveLength(MAX_PLAYERS - 2);
});

const playerIn = (state: GameState, id: string) => state.players.find((player) => player.id === id);

/** Cuts the connection without saying goodbye, like a phone that loses its network. */
function drop(client: Client, comesBackByItself: boolean) {
  client.reconnection.enabled = comesBackByItself;
  client.reconnection.minUptime = 0;
  client.leave(false);
}

test("a dropped player gets the same light back, and the round goes on without them", async () => {
  const { guest, room, seen } = await playingPair();
  const id = guest.sessionId;
  const light = playerIn(room.game, id);
  drop(guest, false);
  const away = await seen.until((state) => playerIn(state, id)?.away === true);
  expect(away).toMatchObject({ phase: "playing" });
  const later = await seen.until((state) => state.timeLeft < away.timeLeft - 1);
  expect(later.phase).toBe("playing");
  // A bot steers the light, so that the others still have a thread.
  expect(playerIn(later, id)?.input).not.toEqual({ x: 0, y: 0 });

  const back = await server.client().reconnect(guest.reconnectionToken);
  expect(back.sessionId).toBe(id);
  const seenByGuest = watch(back);
  await seenByGuest.until((state) => playerIn(state, id)?.away === false);
  expect(playerIn(room.game, id)).toBe(light);
  expect(room.game.phase).toBe("playing");
  back.send(MESSAGE.input, { x: 0, y: -1 });
  await seenByGuest.until((state) => playerIn(state, id)?.input.y === -1);
});

test("a client that lost its connection comes back by itself", async () => {
  const { guest, seen } = await playingPair();
  const id = guest.sessionId;
  const returned = new Promise<void>((resolve) => guest.onReconnect(resolve));
  drop(guest, true);
  await seen.until((state) => playerIn(state, id)?.away === true);
  await returned;
  const state = await seen.until((next) => playerIn(next, id)?.away === false);
  expect(state).toMatchObject({ phase: "playing" });
  expect(playerIn(state, id)?.input).toEqual({ x: 0, y: 0 });
});

test("the host stays the host after a lost connection", async () => {
  const { host, guest, room } = await playingPair();
  const seen = watch(guest);
  drop(host, false);
  await seen.until((state) => playerIn(state, host.sessionId)?.away === true);
  await server.client().reconnect(host.reconnectionToken);
  await seen.until((state) => playerIn(state, host.sessionId)?.away === false);
  expect(room.game.host).toBe(host.sessionId);
});

test("a player who stays away too long loses the seat", async () => {
  const { guest, room, seen } = await playingPair();
  expect(room.returnWithin).toBe(30);
  room.returnWithin = 0.3;
  drop(guest, false);
  await seen.until((state) => playerIn(state, guest.sessionId)?.away === true);
  const lobby = await seen.until((state) => state.phase === "lobby");
  expect(lobby.players).toHaveLength(1);
  await expect(server.client().reconnect(guest.reconnectionToken)).rejects.toThrow();
});

test("nobody can take the seat of a player who is away", async () => {
  const host = await server.client().create(ROOM, {});
  const seen = watch(host);
  const guests = [];
  for (let count = 1; count < MAX_PLAYERS; count++)
    guests.push(await server.client().joinById(host.roomId, {}));
  const [first] = guests;
  if (!first) throw new Error("There is no guest");
  drop(first, false);
  await seen.until((state) => playerIn(state, first.sessionId)?.away === true);
  await expect(server.client().joinById(host.roomId, {})).rejects.toThrow();
  const back = await server.client().reconnect(first.reconnectionToken);
  expect(back.sessionId).toBe(first.sessionId);
});
