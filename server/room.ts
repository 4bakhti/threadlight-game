import { randomInt, randomUUID } from "node:crypto";
import { type Client, CloseCode, matchMaker, Room } from "@colyseus/core";
import { botInput } from "../shared/bot.ts";
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  RETURN_WITHIN,
  TICK_RATE,
  TICK_SECONDS,
} from "../shared/config.ts";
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
  isBotSteered,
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

/** How a connection closes when it was lost, or when the player reloads the page. */
const LOST: number[] = [
  CloseCode.GOING_AWAY,
  CloseCode.NO_STATUS_RECEIVED,
  CloseCode.ABNORMAL_CLOSURE,
  CloseCode.MAY_TRY_RECONNECT,
];

const BOT_NAMES = ["Nova", "Luna", "Vega", "Orion"];

/** One crew. The room owns the game state, and clients only receive copies of it. */
export class CrewRoom extends Room {
  override maxClients = MAX_PLAYERS;
  readonly game = createState();
  /** Seconds that a seat is kept after a lost connection. */
  returnWithin = RETURN_WITHIN;
  private picture: Picture | null = null;

  override async onCreate() {
    this.roomId = await freeRoomCode();
    await this.setPrivate(true);
    // A client says hello once it is listening, so it cannot miss its first snapshot.
    this.onMessage(MESSAGE.hello, (client) => {
      if (this.picture) client.send(PICTURE, this.picture);
      client.send(SNAPSHOT, this.game);
    });
    this.onMessage(MESSAGE.input, (client, message) => this.steer(client.sessionId, message));
    this.onHostMessage(MESSAGE.picture, (message) => this.choosePicture(message));
    this.onHostMessage(MESSAGE.resume, (message) => this.resume(message));
    this.onHostMessage(MESSAGE.setup, (message) => this.setUp(message));
    this.onHostMessage(MESSAGE.start, () => this.start());
    this.onHostMessage(MESSAGE.play, (message) => this.play(message));
    this.onHostMessage(MESSAGE.finish, () => finishPicture(this.game));
    this.onHostMessage(MESSAGE.again, () => this.newPicture());
    this.onHostMessage(MESSAGE.addBot, () => this.addBot());
    this.onHostMessage(MESSAGE.removeBot, (message) => this.removeBot(message));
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
    // Bots send the same kind of input as people, through the same checks.
    for (const player of this.game.players)
      if (isBotSteered(player)) this.steer(player.id, botInput(this.game, player.id));
    step(this.game, TICK_SECONDS);
    // Friends can join between two levels.
    if (this.game.phase !== "playing") this.unlock();
    this.sendSnapshot();
  }

  /** Fills the next empty seat, until a level starts. */
  private addBot() {
    if (this.game.phase === "playing") return;
    const taken = this.game.players.map((player) => player.name);
    const name = BOT_NAMES.find((candidate) => !taken.includes(candidate)) ?? "Bot";
    addPlayer(this.game, `bot-${randomUUID()}`, name, true);
  }

  private removeBot(message: unknown) {
    if (this.game.phase === "playing") return;
    const id = (message as { id?: unknown } | null)?.id;
    const bot = this.game.players.find((player) => player.isBot && player.id === id);
    if (bot) removePlayer(this.game, bot.id);
  }

  /** The only thing a player can change during a round is where their own light wants to go. */
  private steer(id: string, message: unknown) {
    const input = parseInput(message);
    const player = this.game.players.find((candidate) => candidate.id === id);
    if (input && player) player.input = input;
  }

  override onJoin(client: Client, options?: { name?: unknown }) {
    // People go before bots: in a full crew the last bot makes room.
    const { players } = this.game;
    const lastBot = players.findLast((player) => player.isBot);
    if (players.length >= MAX_PLAYERS && lastBot) removePlayer(this.game, lastBot.id);
    addPlayer(this.game, client.sessionId, parseName(options?.name));
    this.sendSnapshot(client);
  }

  /** Keeps the seat after a lost connection. Without a return, `onLeave` runs when the time is over. */
  override onDrop(client: Client, code?: number) {
    // Whoever is thrown out, for example for a forged message, does not get a seat kept.
    if (code === undefined || !LOST.includes(code)) return;
    this.setAway(client, true);
    // The room is told about both outcomes through `onReconnect` and `onLeave`.
    this.allowReconnection(client, this.returnWithin).catch(() => {});
  }

  override onReconnect(client: Client) {
    this.setAway(client, false);
  }

  private setAway(client: Client, away: boolean) {
    const player = this.game.players.find((candidate) => candidate.id === client.sessionId);
    if (player) Object.assign(player, { away, input: { x: 0, y: 0 } });
    this.sendSnapshot();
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
