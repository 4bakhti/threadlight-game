import { randomInt } from "node:crypto";
import { type Client, matchMaker, Room } from "@colyseus/core";
import { MAX_PLAYERS, MIN_PLAYERS, TICK_RATE, TICK_SECONDS } from "../shared/config.ts";
import {
  MESSAGE,
  PICTURE,
  parseInput,
  parseName,
  parseSetup,
  SNAPSHOT,
} from "../shared/messages.ts";
import { canPlay, clearPainting, finishPicture, nextLevel } from "../shared/painting.ts";
import { type Picture, parsePicture } from "../shared/picture.ts";
import { parseProgress } from "../shared/progress.ts";
import {
  addPlayer,
  createState,
  removePlayer,
  returnToLobby,
  startRound,
} from "../shared/state.ts";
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
  private picture: Picture | null = null;

  override async onCreate() {
    this.roomId = await freeRoomCode();
    await this.setPrivate(true);
    // A client says hello once it is listening, so it cannot miss its first snapshot.
    this.onMessage(MESSAGE.hello, (client) => {
      if (this.picture) client.send(PICTURE, this.picture);
      client.send(SNAPSHOT, this.game);
    });
    this.onMessage(MESSAGE.input, (client, message) => this.steer(client, message));
    this.onHostMessage(MESSAGE.picture, (message) => this.choosePicture(message));
    this.onHostMessage(MESSAGE.resume, (message) => this.resume(message));
    this.onHostMessage(MESSAGE.setup, (message) => this.setUp(message));
    this.onHostMessage(MESSAGE.start, () => this.start());
    this.onHostMessage(MESSAGE.play, (message) => this.play(message));
    this.onHostMessage(MESSAGE.finish, () => finishPicture(this.game));
    this.onHostMessage(MESSAGE.again, () => this.newPicture());
    this.setFixedTimestep(() => this.tick(), TICK_RATE);
  }

  /** Listens to a choice that only the host may make, and shows everyone the result. */
  private onHostMessage(type: string, act: (message: unknown) => void) {
    this.onMessage(type, (client, message: unknown) => {
      if (client.sessionId !== this.game.host) return;
      act(message);
      this.sendSnapshot();
    });
  }

  private get paused(): boolean {
    return ["won", "lost", "finished"].includes(this.game.phase);
  }

  private choosePicture(message: unknown) {
    const picture = parsePicture(message);
    if (!picture || this.game.phase !== "lobby") return;
    this.picture = picture;
    clearPainting(this.game);
    this.broadcast(PICTURE, picture);
  }

  /** Goes on with a picture that the host saved in an earlier session. */
  private resume(message: unknown) {
    const saved = message as { picture?: unknown; progress?: unknown } | null;
    const progress = parseProgress(saved?.progress);
    if (!progress || !parsePicture(saved?.picture)) return;
    if (this.game.phase !== "lobby") return;
    this.choosePicture(saved?.picture);
    Object.assign(this.game, progress);
  }

  private setUp(message: unknown) {
    if (this.game.phase !== "lobby") return;
    const { difficulty, levels } = parseSetup(message);
    if (difficulty) this.game.difficulty = difficulty;
    if (!levels || levels === this.game.levels) return;
    this.game.levels = levels;
    clearPainting(this.game);
  }

  /** Starts a new picture, or goes on with the one the crew left. */
  private start() {
    if (this.game.phase !== "lobby") return;
    if (nextLevel(this.game) === null) clearPainting(this.game);
    this.startLevel();
  }

  /** After a level: tries it again, moves on, or goes back to a level with holes. */
  private play(message: unknown) {
    const level = (message as { level?: unknown } | null)?.level;
    if (this.paused && canPlay(this.game, level)) this.startLevel(level);
  }

  private startLevel(level?: number) {
    if (this.game.players.length < MIN_PLAYERS) return;
    startRound(this.game, randomInt(2 ** 32), level);
    this.lock();
  }

  /** Back to the lobby. A picture with levels left can be continued from there. */
  private newPicture() {
    if (!this.paused) return;
    if (this.game.phase === "finished") clearPainting(this.game);
    this.openLobby();
  }

  private openLobby() {
    returnToLobby(this.game);
    this.unlock();
    this.sendSnapshot();
  }

  private tick() {
    if (this.game.phase !== "playing") return;
    step(this.game, TICK_SECONDS);
    // Friends can join between two levels.
    if (this.game.phase !== "playing") this.unlock();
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
    const { phase, players } = this.game;
    // One light has no thread, so a round cannot go on alone.
    if (phase === "playing" && players.length < MIN_PLAYERS) this.openLobby();
    else this.sendSnapshot();
  }

  private sendSnapshot(except?: Client) {
    this.broadcast(SNAPSHOT, this.game, { except });
  }
}
