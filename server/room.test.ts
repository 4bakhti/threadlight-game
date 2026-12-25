import { matchMaker } from "@colyseus/core";
import { afterAll, beforeAll, expect, test } from "vitest";
import { MAX_PLAYERS } from "../shared/config.ts";
import { MESSAGE, ROOM } from "../shared/messages.ts";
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
  room.startRound();
  return { host, guest, room, seen: watch(host) };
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
  const { host, guest, room } = await playingPair();
  const left = new Promise((resolve) => host.onLeave(resolve));
  host.send("snapshot", { ...room.game, collected: 99 });
  await left;
  const after = await watch(guest).until((state) => state.players.length === 1);
  expect(after.collected).toBeLessThan(5);
});
