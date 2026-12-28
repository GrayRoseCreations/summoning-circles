import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centerOf, rotateTile, SPACES, type Tile } from '../src/board/geometry';

test('a field has 33 spaces', () => assert.equal(SPACES.length, 33));

test('3 tiles share one corner where a circle forms', () => {
  const lowest = centerOf({ row: 1, col: 2 });
  const left = centerOf({ row: 0, col: 2 });
  const right = centerOf({ row: 0, col: 3 });
  const corner = { x: lowest.x, y: lowest.y - 30 };
  assert.deepEqual({ x: left.x + 26, y: left.y + 15 }, corner);
  assert.deepEqual({ x: right.x - 26, y: right.y + 15 }, corner);
});

test('three rotations return a tile to its start', () => {
  const tile: Tile = ['fire', 'water', 'earth'];
  assert.deepEqual(rotateTile(tile), ['earth', 'fire', 'water']);
  assert.deepEqual(rotateTile(rotateTile(rotateTile(tile))), tile);
});
