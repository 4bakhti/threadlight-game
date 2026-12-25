import { createServer } from "node:net";
import { Client, type Room } from "@colyseus/sdk";
import { MESSAGE, SNAPSHOT } from "../shared/messages.ts";
import type { GameState } from "../shared/state.ts";
import { createGameServer } from "./app.ts";

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

/** Test helper: a real server on a free port. */
export async function startTestServer() {
  const port = await freePort();
  const server = createGameServer();
  await server.listen(port);
  return {
    url: `http://localhost:${port}`,
    client: () => new Client(`http://localhost:${port}`),
    stop: () => server.gracefullyShutdown(false),
  };
}

/** Test helper: remembers the newest snapshot a client received, and waits for one that matches. */
export function watch(room: Room) {
  let latest: GameState | undefined;
  const waiting = new Set<() => void>();
  room.onMessage(SNAPSHOT, (state: GameState) => {
    latest = state;
    for (const check of waiting) check();
  });
  room.send(MESSAGE.hello);
  return {
    until(matches: (state: GameState) => boolean, timeout = 3000): Promise<GameState> {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          waiting.delete(check);
          reject(new Error(`No matching snapshot. The last one was ${JSON.stringify(latest)}`));
        }, timeout);
        const check = () => {
          if (!latest || !matches(latest)) return;
          clearTimeout(timer);
          waiting.delete(check);
          resolve(latest);
        };
        waiting.add(check);
        check();
      });
    },
  };
}
