import { SPACES, spaceKey, type Tile } from '../board/geometry';
import { getMonster, MONSTERS, type MonsterId } from '../data/monsters';
import { allCorners, findCircles, readArcs, sameCircle, type Circle, type FieldTiles } from '../rules/circles';
import { shuffle, type Random } from '../rules/deck';
import { applyMove, type Placement, type PlacingMove } from '../rules/match';
import { isActive, isFieldFull, isLocked, turnTile, type Match, type PlayerId, type PlayerState, type Turns } from '../rules/state';
import { pickOne, type Bot } from './roster';
import { ELEMENTALS, wishList, type MonsterValues } from './wishes';

const ALL_TURNS: readonly Turns[] = [0, 1, 2];
const KEEP = 60;
const SUMMON = 100;
const HALF_CIRCLE = 0.08;
/** How many of the best moves an Expert follows one turn further. */
const LOOKAHEAD_MOVES = 16;

/** Scores fields for one player. Higher is better. */
export type FieldScore = (field: FieldTiles) => number;

export function fieldScorer(match: Match, player: PlayerId, bot: Bot, values: MonsterValues, random: Random): FieldScore {
  const me = match.players[player];
  const wishes = wishList(match, player, bot, values, random);
  const wishWeight = new Map(wishes.map((id, i) => [id, SUMMON - 4 * i]));

  return (field) => {
    const circles = findCircles(field);
    const standing = new Map<MonsterId, Circle>();
    for (const circle of circles) {
      const id = circle.monster;
      if (!isActive(me, id) && !wishWeight.has(id)) continue;
      const isCurrent = isActive(me, id) && sameCircle(circle, me.monsters[id]!.circle!);
      if (isCurrent || !standing.has(id)) standing.set(id, circle);
    }
    let score = 0;
    for (const id of standing.keys()) score += wishWeight.get(id) ?? KEEP + values[id];
    if (bot.level >= 3) score += connectionBonus(standing, bot);
    return score + halfCircles(field, standing, wishWeight, bot);
  };
}

/** Values circles that share a tile with an Elemental, above all Mud Golem next to Water or Earth. */
function connectionBonus(standing: ReadonlyMap<MonsterId, Circle>, bot: Bot): number {
  let bonus = 0;
  for (const elemental of ELEMENTALS) {
    const source = standing.get(elemental);
    if (!source) continue;
    for (const [id, circle] of standing) {
      if (id === elemental || !circle.tiles.some((tile) => source.tiles.includes(tile))) continue;
      bonus += bot.level === 4 ? 8 : 3;
      if (id === 'mud-golem' && (elemental === 'water-elemental' || elemental === 'earth-elemental')) bonus += 5;
    }
  }
  return bonus;
}

/**
 * Corners with 2 of 3 tiles placed, valued by the best monster the last tile could summon.
 * Easy and Medium only look for their own element. Hard and Expert also prefer matching pairs, which any tile completes.
 */
function halfCircles(
  field: FieldTiles, standing: ReadonlyMap<MonsterId, Circle>, wishWeight: ReadonlyMap<MonsterId, number>, bot: Bot
): number {
  let score = 0;
  for (const { tiles } of allCorners) {
    const arcs = tiles.map((space, arc) => field[space]?.[arc as 0 | 1 | 2]);
    const placed = arcs.filter((a) => a !== undefined);
    if (placed.length !== 2) continue;
    const [a, b] = placed as [Tile[0], Tile[0]];
    let best = 0;
    for (const { id, main, second } of MONSTERS) {
      const fits = a === b ? main === a : (main === a && second === b) || (main === b && second === a);
      if (bot.level <= 2 && bot.element !== 'all' && main !== bot.element) continue;
      if (fits && !standing.has(id)) best = Math.max(best, wishWeight.get(id) ?? 0);
    }
    score += best * HALF_CIRCLE * (bot.level >= 3 && a !== b ? 0.5 : 1);
  }
  return score;
}

export function chooseMove(match: Match, player: PlayerId, bot: Bot, values: MonsterValues, random: Random): PlacingMove {
  const me = match.players[player];
  const score = fieldScorer(match, player, bot, values, random);
  const moves = shuffle(legalMoves(match, player), random)
    .map((move) => ({ move, score: score(applyMove(me, move).field) }))
    .sort((a, b) => b.score - a.score);
  if (bot.level < 4) return moves[0]!.move;

  // Expert: also count the best follow-up with the tiles that stay in hand.
  const planned = moves.slice(0, LOOKAHEAD_MOVES).map(({ move, score: now }) => {
    const after = applyMove(me, move);
    const next = legalPlacements(after).map((m) => score(applyMove(after, m).field));
    return { move, score: now + 0.8 * Math.max(now, ...next) };
  });
  return planned.sort((a, b) => b.score - a.score)[0]!.move;
}

const legalPlacements = (me: PlayerState): PlacingMove[] =>
  isFieldFull(me.field) ? [] : openSpaces(me.field).flatMap((space) =>
    me.hand.flatMap((_, hand) => ALL_TURNS.map((turns): PlacingMove => ({ type: 'place', hand, turns, space })))
  );

const openSpaces = (field: FieldTiles) => SPACES.map(spaceKey).filter((key) => !field[key]);

export function legalMoves(match: Match, player: PlayerId): PlacingMove[] {
  const me = match.players[player];
  if (!isFieldFull(me.field)) return legalPlacements(me);
  return Object.keys(me.field).filter((space) => !isLocked(match, player, space)).flatMap((space) => [
    ...([1, 2] as const).map((turns): PlacingMove => ({ type: 'spin', space, turns })),
    ...me.hand.flatMap((_, hand) => ALL_TURNS.map((turns): PlacingMove => ({ type: 'replace', hand, turns, space })))
  ]);
}

/** Opening circles that summon a monster, around one corner near the middle of the field. */
export function legalOpenings(me: PlayerState, random: Random): readonly Placement[][] {
  const { tiles } = pickOne(allCorners.filter((c) => c.lowest.row >= 2 && c.lowest.col >= 1 && c.lowest.col <= 4), random);
  const hands = me.hand.map((_, i) => i);
  const openings: Placement[][] = [];
  for (const a of hands) for (const b of hands) for (const c of hands) {
    if (a === b || b === c || a === c) continue;
    for (const x of ALL_TURNS) for (const y of ALL_TURNS) for (const z of ALL_TURNS) {
      const arcs = [turnTile(me.hand[a]!, x)[0], turnTile(me.hand[b]!, y)[1], turnTile(me.hand[c]!, z)[2]] as const;
      if (!readArcs(arcs)) continue;
      openings.push([
        { hand: a, turns: x, space: tiles[0] }, { hand: b, turns: y, space: tiles[1] }, { hand: c, turns: z, space: tiles[2] }
      ]);
    }
  }
  return openings;
}

export function chooseOpening(match: Match, player: PlayerId, bot: Bot, values: MonsterValues, random: Random): readonly Placement[] {
  const me = match.players[player];
  const wishes = wishList(match, player, bot, values, random);
  const rated = shuffle(legalOpenings(me, random), random).map((placements) => {
    const tiles = placements.map((p) => turnTile(me.hand[p.hand]!, p.turns));
    const field = Object.fromEntries(placements.map((p, i) => [p.space, tiles[i]!]));
    const summons = findCircles(field)[0]!.monster;
    // Expert tie-break: keep its own element on the outside, ready for the next circles.
    const outside = bot.level < 4 ? 0 : tiles.reduce(
      (sum, tile, corner) => sum + tile.filter((e, arc) => arc !== corner && e === (bot.element === 'all' ? getMonster(summons).main : bot.element)).length, 0
    );
    return { placements, score: -10 * wishes.indexOf(summons) + outside };
  });
  return rated.sort((a, b) => b.score - a.score)[0]!.placements;
}
