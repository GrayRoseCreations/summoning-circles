import { BOTS, LEVEL_NAMES, pickOne, type Bot, type Level } from './bots/roster';
import { ELEMENT_INFO } from './data/elements';
import { newMatch } from './rules/match';
import type { Match } from './rules/state';

export type Seat = { kind: 'human' } | { kind: 'bot'; bot: Bot; name: string };
export type BotSpeed = 'slow' | 'normal' | 'fast';

export interface Game {
  match: Match;
  seats: readonly [Seat, Seat];
  speed: BotSpeed;
}

export const HUMAN: Seat = { kind: 'human' };

/** Picks a bot no other seat is using. */
export function randomBot(level: Level | 'any', taken?: Seat): Seat {
  const isTaken = (bot: Bot) => taken?.kind === 'bot' && taken.bot.element === bot.element && taken.bot.level === bot.level;
  const bot = pickOne(BOTS.filter((b) => !isTaken(b) && (level === 'any' || b.level === level)), Math.random);
  return { kind: 'bot', bot, name: pickOne(bot.names, Math.random) };
}

export function newGame(seats: Game['seats'], speed: BotSpeed): Game {
  const name = (seat: Seat, i: number) => (seat.kind === 'bot' ? seat.name : `Player ${i + 1}`);
  return { match: newMatch(Math.random, [name(seats[0], 0), name(seats[1], 1)]), seats, speed };
}

/** Shown next to the player's name, such as "Fire bot, Hard". */
export function describeSeat(seat: Seat): string {
  if (seat.kind === 'human') return '';
  const { element, level } = seat.bot;
  return `${element === 'all' ? 'All Elements' : ELEMENT_INFO[element].name} bot, ${LEVEL_NAMES[level]}`;
}

// Kept for this browser tab only, so a refresh doesn't lose the match.
// Change the number whenever the shape of a game changes.
const KEY = 'summoning-circles-game-3';

export function loadGame(): Game | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Game | null;
  } catch {
    return null;
  }
}

export function saveGame(game: Game): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(game));
  } catch {
    // The match still works, but a refresh will lose it.
  }
}
