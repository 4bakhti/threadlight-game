import { type Client, matchMaker, Room } from "@colyseus/core";
import { MAX_PLAYERS } from "../shared/config.ts";
import { MESSAGE, parseName, SNAPSHOT } from "../shared/messages.ts";
import { addPlayer, createState, removePlayer } from "../shared/state.ts";
import { newRoomCode } from "./codes.ts";

async function freeRoomCode(): Promise<string> {
  for (;;) {
    const code = newRoomCode();
    if ((await matchMaker.query({ roomId: code })).length === 0) return code;
  }
}

/** One crew. The room owns the game state, and clients only receive copies of it. */
export class CrewRoom extends Room {
  override maxClients = MAX_PLAYERS;
  readonly game = createState();

  override async onCreate() {
    this.roomId = await freeRoomCode();
    await this.setPrivate(true);
    // A client says hello once it is listening, so it cannot miss its first snapshot.
    this.onMessage(MESSAGE.hello, (client) => client.send(SNAPSHOT, this.game));
  }

  override onJoin(client: Client, options?: { name?: unknown }) {
    addPlayer(this.game, client.sessionId, parseName(options?.name));
    this.sendSnapshot(client);
  }

  override onLeave(client: Client) {
    removePlayer(this.game, client.sessionId);
    this.sendSnapshot();
  }

  private sendSnapshot(except?: Client) {
    this.broadcast(SNAPSHOT, this.game, { except });
  }
}
