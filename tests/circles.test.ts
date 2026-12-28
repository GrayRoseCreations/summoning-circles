import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centerOf, circleCenter, rotateTile, SPACES, spaceKey, type Tile } from '../src/board/geometry';
import { ELEMENTS, type Element } from '../src/data/elements';
import { getMonster } from '../src/data/monsters';
import { chooseCircles, findCircles } from '../src/rules/circles';

const plain = (element: Element): Tile => [element, element, element];

test('a field has 22 places where a circle can form', () => {
  const field = new Map(SPACES.map((space) => [spaceKey(space), plain('fire')]));
  assert.equal(findCircles(field).length, 22);
});

test('the 3 tiles of every circle touch its center', () => {
  const field = new Map(SPACES.map((space) => [spaceKey(space), plain('fire')]));
  for (const circle of findCircles(field)) {
    const center = circleCenter(circle.lowest);
    const touching = SPACES.filter((space) => {
      const { x, y } = centerOf(space);
      return Math.hypot(x - center.x, y - center.y) < 31;
    });
    assert.deepEqual(touching.map(spaceKey).sort(), [...circle.tiles].sort());
  }
});

test('all 64 arc combinations summon the right monster, in every circle place', () => {
  const places = findCircles(new Map(SPACES.map((space) => [spaceKey(space), plain('fire')])));
  for (const { tiles } of places) {
    for (const a of ELEMENTS) for (const b of ELEMENTS) for (const c of ELEMENTS) {
      // The other arcs are set to a different element, so reading the wrong arc fails the test.
      const other = (e: Element) => ELEMENTS.find((x) => x !== e)!;
      const field = new Map<string, Tile>([
        [tiles[0], [a, other(a), other(a)]], [tiles[1], [other(b), b, other(b)]], [tiles[2], [other(c), other(c), c]]
      ]);
      const [circle] = findCircles(field);
      const arcs = [a, b, c];
      if (new Set(arcs).size === 3) {
        assert.equal(circle, undefined);
        continue;
      }
      const monster = getMonster(circle!.monster);
      assert.deepEqual([monster.main, monster.main, monster.second].sort(), arcs.sort());
    }
  }
});

test('two tiles never make a circle, and rotating a tile can break one', () => {
  const field = new Map<string, Tile>([['0-2', plain('fire')], ['0-3', plain('fire')]]);
  assert.equal(findCircles(field).length, 0);
  const low: Tile = ['fire', 'water', 'earth'];
  assert.equal(findCircles(new Map(field).set('1-2', low))[0]?.monster, 'fire-elemental');
  assert.equal(findCircles(new Map(field).set('1-2', rotateTile(low)))[0]?.monster, 'magma-titan');
});

test('each monster appears once and stays in its circle', () => {
  const field = new Map(SPACES.map((space) => [spaceKey(space), plain('air')]));
  const circles = findCircles(field);
  assert.equal(chooseCircles(circles, []).length, 1);
  const current = circles[9]!;
  assert.deepEqual(chooseCircles(circles, [current]), [current]);
});
