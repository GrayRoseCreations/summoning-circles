import { attackOptions } from '../rules/combat';
import { shuffle, type Random } from '../rules/deck';
import type { Action } from '../rules/match';
import type { Match, PlayerId, Turns } from '../rules/state';
import { chooseAbility, chooseReplacement, chooseTargets } from './combat';
import { chooseMove, chooseOpening, legalMoves, legalOpenings } from './placement';
import { pickOne, type Bot } from './roster';
import { ELEMENTALS, STARTING_VALUES, type MonsterValues } from './wishes';

/** Players the match is waiting for. */
export function actingPlayers(match: Match): PlayerId[] {
  switch (match.phase) {
    case 'opening':
    case 'placing': return ([0, 1] as const).filter((player) => !match.pending[player]);
    case 'choosing': return [match.choices[0]!.player];
    case 'combat':
    case 'ability': return [match.queue[0]!.player];
    case 'replacing': return [match.replacing!.player];
    case 'over': return [];
  }
}

/** The bot's next action. It only uses its own hand and what both players can see. */
export function decide(match: Match, player: PlayerId, bot: Bot, random: Random, values: MonsterValues = STARTING_VALUES): Action {
  switch (match.phase) {
    case 'opening': return { type: 'opening', player, placements: chooseOpening(match, player, bot, values, random) };
    case 'placing': return { type: 'placing', player, move: chooseMove(match, player, bot, values, random) };
    case 'choosing': return { type: 'choose-circle', circle: chooseCircle(match, bot, random) };
    case 'combat': return { type: 'attack', targets: chooseTargets(match, bot, values, random) };
    case 'ability': return { type: 'ability', ability: chooseAbility(match, bot, values, random) };
    case 'replacing': return { type: 'replace-tile', player, ...pickTile(chooseReplacement(match, bot, values, random)) };
    case 'over': throw new Error('The match is over');
  }
}

const pickTile = ({ hand, turns }: { hand: number; turns: Turns }) => ({ hand, turns });

/** Hard and Expert prefer the circle that shares tiles with the most Elementals. */
function chooseCircle(match: Match, bot: Bot, random: Random) {
  const { player, circles } = match.choices[0]!;
  if (bot.level < 3) return pickOne(circles, random);
  const { monsters } = match.players[player];
  const links = (tiles: readonly string[]) =>
    ELEMENTALS.filter((id) => monsters[id]?.circle?.tiles.some((tile) => tiles.includes(tile))).length;
  return shuffle(circles, random).sort((a, b) => links(b.tiles) - links(a.tiles))[0]!;
}

/** Ends a stuck bot's turn: places a random tile, attacks at random or skips the ability. */
export function forcedAction(match: Match, player: PlayerId, random: Random): Action {
  switch (match.phase) {
    case 'opening': return { type: 'opening', player, placements: pickOne(legalOpenings(match.players[player], random), random) };
    case 'placing': return { type: 'placing', player, move: pickOne(legalMoves(match, player), random) };
    case 'choosing': return { type: 'choose-circle', circle: pickOne(match.choices[0]!.circles, random) };
    case 'combat': {
      const { targets, hits } = attackOptions(match);
      return { type: 'attack', targets: shuffle(targets, random).slice(0, hits) };
    }
    case 'ability': return { type: 'ability', ability: { kind: 'skip' } };
    case 'replacing': return { type: 'replace-tile', player, hand: 0, turns: 0 };
    case 'over': throw new Error('The match is over');
  }
}
