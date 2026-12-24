import { randomInt } from "node:crypto";
import { type Client, matchMaker, Room } from "@colyseus/core";
import { MAX_PLAYERS, TICK_RATE, TICK_SECONDS } from "../shared/config.ts";
import { MESSAGE, parseInput, parseName, SNAPSHOT } from "../shared/messages.ts";
import { addPlayer, createState, removePlayer, startRound } from "../shared/state.ts";
import { step } from "../shared/step.ts";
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
    this.onMessage(MESSAGE.input, (client, message) => this.steer(client, message));
    this.setFixedTimestep(() => this.tick(), TICK_RATE);
  }

  startRound() {
    startRound(this.game, randomInt(2 ** 32));
    this.sendSnapshot();
  }

  private tick() {
    if (this.game.phase !== "playing") return;
    step(this.game, TICK_SECONDS);
    this.sendSnapshot();
  }

  /** The only thing a client can change during a round is where its own light wants to go. */
  private steer(client: Client, message: unknown) {
    const input = parseInput(message);
    const player = this.game.players.find((candidate) => candidate.id === client.sessionId);
    if (input && player) player.input = input;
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
