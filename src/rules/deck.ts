import type { Tile } from '../board/geometry';
import { ELEMENTS } from '../data/elements';

export type Random = () => number;

/** One tile for every arrangement of 4 elements over 3 arcs: 64 in all. */
export function buildDeck(): Tile[] {
  return ELEMENTS.flatMap((top) =>
    ELEMENTS.flatMap((right) => ELEMENTS.map((left): Tile => [top, right, left]))
  );
}

/** Returns a shuffled copy. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
