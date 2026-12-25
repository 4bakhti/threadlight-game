import { afterAll, beforeAll, expect, test } from "vitest";
import { MAX_PLAYERS } from "../shared/config.ts";
import { ROOM } from "../shared/messages.ts";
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
