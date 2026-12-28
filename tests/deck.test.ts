import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rotateTile, type Tile } from '../src/board/geometry';
import { buildDeck, shuffle } from '../src/rules/deck';

const kinds = (tile: Tile) => new Set(tile).size;
const design = (tile: Tile) => [tile, rotateTile(tile), rotateTile(rotateTile(tile))].map((t) => t.join()).sort()[0];

test('the deck has 4 single, 36 two-and-one and 24 three-element tiles', () => {
  const deck = buildDeck();
  assert.deepEqual([1, 2, 3].map((n) => deck.filter((t) => kinds(t) === n).length), [4, 36, 24]);
});

test('mixed tiles are 20 designs with 3 copies each', () => {
  const counts = new Map<string, number>();
  for (const tile of buildDeck().filter((t) => kinds(t) > 1)) {
    const key = design(tile)!;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  assert.equal(counts.size, 20);
  assert.ok([...counts.values()].every((n) => n === 3));
});

test('shuffling keeps every tile and leaves the original alone', () => {
  const deck = buildDeck();
  const mixed = shuffle(deck, Math.random);
  assert.deepEqual(deck, buildDeck());
  assert.deepEqual(mixed.map(String).sort(), deck.map(String).sort());
});
