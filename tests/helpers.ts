import { spaceKey, type Space, type Tile } from '../src/board/geometry';
import type { Element } from '../src/data/elements';
import { getMonster, type MonsterId } from '../src/data/monsters';
import type { Circle } from '../src/rules/circles';
import { newMatch } from '../src/rules/match';
import type { Match, MonsterState, PlayerId, PlayerState } from '../src/rules/state';

/** Repeatable random numbers. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dice that land on the given faces, in order. Throws if more dice are rolled. */
export const dice = (...faces: [value: number, sides: number][]) => () => {
  const face = faces.shift();
  if (!face) throw new Error('Unexpected dice roll');
  return (face[0] - 1) / face[1];
};

export const plain = (element: Element): Tile => [element, element, element];

export const active = (damage = 0): MonsterState => ({
  status: 'active', damage, stun: 0, rebirths: 0, lock: null,
  circle: { monster: 'griffin', lowest: { row: 1, col: 0 }, tiles: ['1-0', '0-0', '0-1'] }
});

/** Places on odd rows, named by the circle's lowest tile. '1-0' and '1-1' share a tile. '1-0' and '1-3' do not. */
export type Placed = [monster: MonsterId, lowest: string, state?: Partial<MonsterState>];

function circleAt(monster: MonsterId, lowest: string): Circle {
  const [row, col] = lowest.split('-').map(Number) as [number, number];
  const above = (c: number): Space => ({ row: row - 1, col: c });
  return { monster, lowest: { row, col }, tiles: [lowest, spaceKey(above(col)), spaceKey(above(col + 1))] };
}

function withMonsters(player: PlayerState, placed: Placed[]): PlayerState {
  const field: Record<string, [Element, Element, Element]> = {};
  for (const [monster, lowest] of placed) {
    const { main, second } = getMonster(monster);
    circleAt(monster, lowest).tiles.forEach((space, arc) => {
      field[space] ??= ['fire', 'fire', 'fire'];
      field[space][arc] = arc === 2 ? second : main;
    });
  }
  const monsters = Object.fromEntries(
    placed.map(([monster, lowest, state]) => [monster, { ...active(), circle: circleAt(monster, lowest), ...state }])
  );
  return { ...player, field, monsters };
}

/** A match in combat, with real circles on both fields. */
export function battle(mine: Placed[], theirs: Placed[], queue: [PlayerId, MonsterId][]): Match {
  const start = newMatch(seeded(1));
  return {
    ...start, phase: 'combat', round: 1, queue: queue.map(([player, monster]) => ({ player, monster })),
    players: [withMonsters(start.players[0], mine), withMonsters(start.players[1], theirs)]
  };
}
