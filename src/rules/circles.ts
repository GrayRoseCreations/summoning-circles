import { SPACES, spaceKey, type Space, type Tile } from '../board/geometry';
import type { Element } from '../data/elements';
import { monsterFor, type MonsterId } from '../data/monsters';

/** Placed tiles by space key. A plain object, so a match can be saved and sent online. */
export type FieldTiles = Readonly<Record<string, Tile>>;

export interface Circle {
  monster: MonsterId;
  /** The circle sits on this tile's top corner, so the key identifies the circle. */
  lowest: Space;
  tiles: readonly [string, string, string];
}

/** The two tiles above a space, which meet at its top corner. */
function tilesAbove({ row, col }: Space): [Space, Space] {
  const left = row % 2 ? col : col - 1;
  return [{ row: row - 1, col: left }, { row: row - 1, col: left + 1 }];
}

/** The two or three matching arcs, then the remaining one. Null when all three differ. */
export function readArcs(arcs: readonly [Element, Element, Element]): { main: Element; second: Element } | null {
  const [a, b, c] = arcs;
  if (a === b) return { main: a, second: c };
  if (a === c) return { main: a, second: b };
  if (b === c) return { main: b, second: a };
  return null;
}

/** Every place where 3 spaces meet. The nth tile's nth arc is part of the circle. */
export const allCorners: readonly Omit<Circle, 'monster'>[] = SPACES.flatMap((lowest) => {
  const [left, right] = tilesAbove(lowest);
  const all = SPACES.map(spaceKey);
  const tiles = [spaceKey(lowest), spaceKey(left), spaceKey(right)] as const;
  return tiles.every((key) => all.includes(key)) ? [{ lowest, tiles }] : [];
});

/** Every complete circle on a field that summons a monster. */
export function findCircles(field: FieldTiles): Circle[] {
  return allCorners.flatMap(({ lowest, tiles }) => {
    const [low, left, right] = [field[tiles[0]], field[tiles[1]], field[tiles[2]]];
    if (!low || !left || !right) return [];
    // Top arc of the low tile, lower right arc of the left tile, lower left arc of the right tile.
    const match = readArcs([low[0], left[1], right[2]]);
    return match ? [{ monster: monsterFor(match.main, match.second).id, lowest, tiles }] : [];
  });
}

export const sameCircle = (a: Circle, b: Circle) => spaceKey(a.lowest) === spaceKey(b.lowest);

/** One circle per monster. A monster stays in its current circle while that circle still summons it. */
export function chooseCircles(circles: readonly Circle[], current: readonly Circle[]): Circle[] {
  const chosen = new Map<MonsterId, Circle>();
  for (const circle of circles) {
    const before = current.find((c) => c.monster === circle.monster);
    const isCurrent = before && sameCircle(before, circle);
    if (isCurrent || !chosen.has(circle.monster)) chosen.set(circle.monster, circle);
  }
  return [...chosen.values()];
}
