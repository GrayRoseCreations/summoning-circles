import type { Tile } from '../board/geometry';
import type { MonsterId } from '../data/monsters';
import { findCircles, sameCircle, type Circle } from './circles';
import { endTurn } from './combat';
import type { Random } from './deck';
import { isLocked, monsterName, playerName, turnTile, withLog, withMonster, withPlayer, type Match, type PlayerId, type Turns } from './state';
import { desummonBroken } from './summoning';

export type TileAbility =
  | { kind: 'spin'; player: PlayerId; space: string; turns: 1 | 2 }
  | { kind: 'swap'; player: PlayerId; spaces: readonly [string, string] }
  | { kind: 'discard'; player: PlayerId; space: string }
  | { kind: 'lock'; player: PlayerId; circle: Circle }
  | { kind: 'skip' };

const USER: Record<Exclude<TileAbility['kind'], 'skip'>, MonsterId> = {
  spin: 'harpy', swap: 'cloud-serpent', discard: 'tempest-siren', lock: 'griffin'
};

export const canTarget = (match: Match, player: PlayerId, space: string) =>
  match.players[player].field[space] !== undefined && !isLocked(match, player, space);

export function useTileAbility(match: Match, ability: TileAbility, random: Random): Match {
  const actor = match.queue[0]!;
  if (ability.kind === 'skip') return endTurn(match, random);
  if (USER[ability.kind] !== actor.monster) throw new Error('This monster does not have that ability');

  const { player } = ability;
  const { field } = match.players[player];
  const target = (space: string): Tile => {
    if (!canTarget(match, player, space)) throw new Error('That tile cannot be targeted');
    return field[space]!;
  };
  const by = `${monsterName(actor)}`;
  const where = `on ${playerName(player)}'s field`;

  switch (ability.kind) {
    case 'spin': {
      const tile = turnTile(target(ability.space), ability.turns);
      return endTurn(changeField(withLog(match, `${by} spins a tile ${where}.`), player, { [ability.space]: tile }), random);
    }
    case 'swap': {
      const [a, b] = ability.spaces;
      if (a === b) throw new Error('Pick two different tiles');
      const tiles = { [a]: target(b), [b]: target(a) };
      return endTurn(changeField(withLog(match, `${by} swaps two tiles ${where}.`), player, tiles), random);
    }
    case 'discard':
      target(ability.space);
      return {
        ...withLog(match, `${by} picks a tile ${where} to be replaced.`),
        phase: 'replacing', replacing: { player, space: ability.space }
      };
    case 'lock': {
      if (!findCircles(field).some((c) => sameCircle(c, ability.circle))) throw new Error('Pick a complete circle');
      ability.circle.tiles.forEach(target);
      const next = withMonster(match, actor, { lock: { player, tiles: ability.circle.tiles } });
      return endTurn(withLog(next, `${by} locks a circle ${where}.`), random);
    }
  }
}

/** The tile's owner fills the space picked by Tempest Siren, then takes the old tile back. */
export function replaceTile(match: Match, handIndex: number, turns: Turns, random: Random): Match {
  const { player, space } = match.replacing!;
  const { hand, field } = match.players[player];
  const tile = hand[handIndex];
  if (!tile) throw new Error('That tile is not in your hand');
  const next = withPlayer(match, player, { hand: hand.map((t, i) => (i === handIndex ? field[space]! : t)) });
  return endTurn({ ...changeField(next, player, { [space]: turnTile(tile, turns) }), replacing: null }, random);
}

/** Monsters that already acted leave at once if this breaks their circle. The rest leave after their turn. */
function changeField(match: Match, player: PlayerId, tiles: Record<string, Tile>): Match {
  const field = { ...match.players[player].field, ...tiles };
  return desummonBroken(withPlayer(match, player, { field }), match.queue.slice(1));
}
