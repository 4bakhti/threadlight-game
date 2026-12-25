import { ARENA, BOT, GLOW, LIGHT, SHADOW, THREAD } from "./config.ts";
import { tuningOf } from "./difficulty.ts";
import { type GameState, isBotSteered, type Player, type Star, type Vec } from "./state.ts";

/** Bots back away when a shadow is this close. */
const FEAR = SHADOW.radius + 90;
/** How far past a star a bot flies, so that the star meets the thread and not the bot. */
const BEYOND = 95;
/** Where a bot waits next to its partner when it has nothing to catch. */
const REST = 240;
/** Stars above this height are still too far away to plan for. */
const HIGHEST = 40;

const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
const lowestFirst = (one: Star, other: Star) => other.y - one.y;

/** The point `length` further along the line from `from` through `through`, turned by `angle`. */
function past(from: Vec, through: Vec, length: number, angle = 0): Vec {
  const direction = Math.atan2(through.y - from.y, through.x - from.x) + angle;
  return {
    x: through.x + Math.cos(direction) * length,
    y: through.y + Math.sin(direction) * length,
  };
}

/** Where a star will be when a light at `from` gets there. */
function meet(star: Star, from: Vec): Vec {
  const seconds = Math.min(distance(star, from) / (LIGHT.speed * BOT.pace), 1);
  return { x: star.x + star.vx * seconds, y: Math.min(star.y + star.vy * seconds, ARENA.ground) };
}

/** The longest thread a bot risks. It stays below the length at which threads snap. */
function safeLength(state: GameState): number {
  return Math.min(THREAD.connect, tuningOf(state).snap * 0.85);
}

function insideArena({ x, y }: Vec): Vec {
  const edge = LIGHT.radius + 10;
  return {
    x: Math.min(Math.max(x, edge), ARENA.width - edge),
    y: Math.min(Math.max(y, edge), ARENA.ground - edge),
  };
}

function near(partner: Vec, target: Vec, length: number): Vec {
  const away = distance(partner, target);
  if (away <= length) return target;
  return past(target, partner, -length);
}

/** Two bots close a triangle around a big star, together with the partner they share. */
function aroundBigStar(state: GameState, helper: number, helpers: number, partner: Vec) {
  const [star] = state.stars.filter(({ kind, y }) => kind === "big" && y > 60).sort(lowestFirst);
  if (!star || helpers < 2 || helper > 1) return null;
  if (distance(star, partner) > safeLength(state) - BEYOND) return null;
  return past(partner, star, 140, helper === 0 ? 0.9 : -0.9);
}

/** Where a bot wants to be to hold a useful thread. */
function goal(state: GameState, bot: Player): Vec {
  const lit = state.players.filter((player) => player.lit);
  const people = lit.filter((player) => !isBotSteered(player));
  const bots = lit.filter(isBotSteered);
  // Without a person the first bot leads, and the others follow it as they would follow a person.
  const leader = people.length === 0 ? bots[0] : undefined;
  const partners = leader ? [leader] : people;
  const helpers = bots.filter((player) => player !== leader);
  const small = state.stars.filter((star) => star.kind === "small" && star.y > HIGHEST);

  if (bot === leader) {
    const [star] = [...state.stars].filter(({ y }) => y > HIGHEST).sort(lowestFirst);
    if (!star) return { x: ARENA.width / 2, y: 420 };
    const at = meet(star, bot);
    return { x: at.x - 130, y: at.y + 40 };
  }

  const helper = helpers.indexOf(bot);
  const partner = partners[helper % partners.length] ?? bot;
  const length = safeLength(state);
  const trap = aroundBigStar(state, helper, helpers.length, partner);
  if (trap) return near(partner, trap, length);

  // Every bot takes another star, starting with the one that falls out of reach first.
  const reachable = small
    .filter((star) => distance(meet(star, bot), partner) < BOT.helpsWithin)
    .filter((star) => star.y < ARENA.ground - 30)
    .sort(lowestFirst);
  const star = reachable[helper] ?? reachable[0];
  if (star) return near(partner, past(partner, meet(star, bot), BEYOND), length);

  const side = helper % 2 === 0 ? 1 : -1;
  const fits = partner.x + side * REST > 0 && partner.x + side * REST < ARENA.width;
  return { x: partner.x + (fits ? side : -side) * REST, y: partner.y };
}

/** Leads around a light that is too close, on the side that is closer to the target. */
function aside(bot: Player, other: Player, target: Vec): Vec {
  // Two lights in exactly the same place part by their seats.
  if (distance(bot, other) < 1)
    return insideArena({ x: bot.x + (bot.seat - other.seat) * 100, y: bot.y });
  const options = [0, 1.2, -1.2].map((turn) => insideArena(past(other, bot, 100, turn)));
  options.sort((one, next) => distance(one, target) - distance(next, target));
  return options[0] ?? target;
}

/** A light that is out, if this bot is the closest one that can help. */
function toRescue(state: GameState, bot: Player): Player | undefined {
  return state.players.find((player) => {
    if (player.lit) return false;
    const [closest] = state.players
      .filter((other) => other.lit && isBotSteered(other))
      .sort((one, other) => distance(one, player) - distance(other, player));
    return closest === bot;
  });
}

/**
 * Decides where a bot wants to fly. It only looks at the state and returns the same kind of input
 * as a person's keyboard, so a bot cannot do anything that a person cannot.
 */
export function botInput(state: GameState, id: string): Vec {
  const bot = state.players.find((player) => player.id === id);
  if (!bot?.lit) return { x: 0, y: 0 };

  const threat = state.shadows.find((shadow) => distance(shadow, bot) < FEAR);
  const out = toRescue(state, bot);
  let target = goal(state, bot);
  if (out) target = past(bot, out, -GLOW.reviveDistance / 2);
  target = insideArena(target);
  if (threat) {
    // Along a wall a bot slides sideways instead of pressing against it.
    const refuge = insideArena(past(threat, bot, 200));
    const isStuck = distance(refuge, bot) < 60;
    target = isStuck ? insideArena(past(threat, bot, 200, Math.PI / 2)) : refuge;
  }

  // Lights that lie on top of each other have no thread, and a person would lose sight of theirs.
  const crowd = state.players.find(
    (other) => other !== bot && other.lit && distance(other, bot) < BOT.keepsAway,
  );
  if (crowd && !out && !threat) target = aside(bot, crowd, target);

  const x = target.x - bot.x;
  const y = target.y - bot.y;
  // Slows down close to the target, so that the bot does not tremble there.
  const divisor = Math.max(Math.hypot(x, y), 50) / BOT.pace;
  return { x: x / divisor, y: y / divisor };
}
