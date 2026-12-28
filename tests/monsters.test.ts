import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { ELEMENTS, portalColor } from '../src/data/elements';
import { MONSTERS, monsterFor } from '../src/data/monsters';

test('every pair of elements summons exactly one monster', () => {
  assert.equal(MONSTERS.length, 16);
  const found = ELEMENTS.flatMap((main) => ELEMENTS.map((second) => monsterFor(main, second)?.id));
  assert.ok(!found.includes(undefined as never));
  assert.equal(new Set(found).size, 16);
});

test('every monster totals 10 points and has its own stat spread', () => {
  for (const m of MONSTERS) assert.equal(m.attack + m.defense + m.health + m.speed, 10, m.name);
  assert.equal(new Set(MONSTERS.map((m) => [m.attack, m.defense, m.health, m.speed].join())).size, 16);
});

test('every monster has its own ability', () => {
  assert.equal(new Set(MONSTERS.map((m) => m.ability.id)).size, 16);
});

test('starting ranks run from 1 to 16', () => {
  const ranks = MONSTERS.map((m) => m.startingRank).sort((a, b) => a - b);
  assert.deepEqual(ranks, Array.from({ length: 16 }, (_, i) => i + 1));
});

test('both poses exist for every monster', () => {
  for (const m of MONSTERS) {
    for (const pose of [1, 2]) assert.ok(existsSync(`public/monsters/${m.id}-${pose}.png`), `${m.id}-${pose}`);
  }
});

test('Water Water Fire is 2 parts blue and 1 part red', () => {
  assert.equal(portalColor('water', 'fire'), 'rgb(96, 93, 167)');
});
