import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rotateTile } from '../src/board/geometry';
import type { MonsterId } from '../src/data/monsters';
import { attackOptions, type Target } from '../src/rules/combat';
import { act, type Action } from '../src/rules/match';
import { healthLeft, isLocked, statsOf, type Match } from '../src/rules/state';
import type { TileAbility } from '../src/rules/tileAbilities';
import { battle, dice, plain } from './helpers';

const hit = (...ids: MonsterId[]): Action => ({ type: 'attack', targets: ids.map((id): Target => ({ kind: 'monster', id })) });
const ability = (a: TileAbility): Action => ({ type: 'ability', ability: a });
const status = (match: Match, player: 0 | 1, id: MonsterId) => match.players[player].monsters[id]?.status;
const targetIds = (match: Match) => attackOptions(match).targets.map((t) => (t.kind === 'player' ? 'player' : t.id));

// Elementals

for (const [id, stat] of [['fire-elemental', 'attack'], ['air-elemental', 'speed'], ['earth-elemental', 'defense'], ['water-elemental', 'maxHealth']] as const) {
  test(`${id} gives +1 ${stat} to connected allies only`, () => {
    const near = battle([['griffin', '1-0'], [id, '1-1']], [], []).players[0];
    const far = battle([['griffin', '1-0'], [id, '1-3']], [], []).players[0];
    assert.equal(statsOf(near, 'griffin')[stat], statsOf(far, 'griffin')[stat] + 1);
    assert.equal(statsOf(near, id)[stat], statsOf(far, id)[stat], 'it does not boost itself');
  });
}

test('bonuses from different Elementals stack', () => {
  const me = battle([['griffin', '1-1'], ['fire-elemental', '1-0'], ['earth-elemental', '1-2']], [], []).players[0];
  const { attack, defense } = statsOf(me, 'griffin');
  assert.deepEqual([attack, defense], [3, 4]);
});

test('Earth Elemental lets connected allies defend with a d4', () => {
  const match = battle([['phoenix', '1-0']], [['griffin', '1-0'], ['earth-elemental', '1-1']], [[0, 'phoenix'], [1, 'griffin']]);
  const next = act(match, hit('griffin'), dice([4, 4], [3, 4]));
  assert.equal(next.players[1].monsters.griffin!.damage, 4 + 4 - (4 + 3));
});

test('Air Elemental speed changes who acts first', () => {
  const start = battle([['griffin', '1-0'], ['air-elemental', '1-1']], [['salamander', '1-0']], []);
  const placing: Match = { ...start, phase: 'placing' };
  const move = { type: 'place', hand: 0, turns: 0, space: '4-0' } as const;
  const waiting = act(placing, { type: 'placing', player: 0, move }, dice());
  const next = act(waiting, { type: 'placing', player: 1, move }, dice());
  assert.deepEqual(next.queue.map((a) => a.monster), ['air-elemental', 'griffin', 'salamander']);
});

test('Water Elemental heals itself 2 and connected allies 1 at the end of the round, never above the maximum', () => {
  const match = battle(
    [['water-elemental', '1-1', { damage: 3 }], ['griffin', '1-0', { damage: 2 }], ['harpy', '1-3', { damage: 1 }], ['bog-titan', '1-2']],
    [], [[0, 'harpy']]
  );
  const next = act(act(match, { type: 'attack', targets: [{ kind: 'player' }] }, dice([1, 4], [4, 4])), ability({ kind: 'skip' }), dice());
  const { monsters } = next.players[0];
  assert.deepEqual(
    [monsters['water-elemental']!.damage, monsters.griffin!.damage, monsters.harpy!.damage, monsters['bog-titan']!.damage], [1, 1, 1, 0]
  );
});

test('losing the Water Elemental bonus leaves a monster with 1 Health', () => {
  const me = battle([['phoenix', '1-0', { damage: 2 }], ['water-elemental', '1-1']], [], []).players[0];
  assert.equal(healthLeft(me, 'phoenix'), 1);
  const alone = battle([['phoenix', '1-0', { damage: 2 }]], [], []).players[0];
  assert.equal(healthLeft(alone, 'phoenix'), 1);
});

// Attacks

test('Salamander hits 2 different targets, or 1 if there is only 1', () => {
  const match = battle([['salamander', '1-0']], [['bog-titan', '1-0'], ['griffin', '1-3']], [[0, 'salamander'], [1, 'griffin']]);
  assert.equal(attackOptions(match).hits, 2);
  assert.throws(() => act(match, hit('griffin'), dice()));
  assert.throws(() => act(match, hit('griffin', 'griffin'), dice()));
  const next = act(match, hit('griffin', 'bog-titan'), dice([1, 4], [1, 2], [2, 4], [1, 2]));
  assert.deepEqual([next.players[1].monsters.griffin!.damage, next.players[1].monsters['bog-titan']!.damage], [1, 3]);
});

test('Salamander with 1 monster to attack repeats until it rolls a 1 or the monster is gone', () => {
  const match = battle([['salamander', '1-0']], [['bog-titan', '1-0']], [[0, 'salamander'], [1, 'bog-titan']]);
  let next = act(match, hit('bog-titan'), dice([1, 4], [2, 2], [2, 2]));
  assert.equal(next.queue[0]!.monster, 'salamander');
  next = act(next, hit('bog-titan'), dice([1, 4], [2, 2], [1, 2]));
  assert.equal(next.queue[0]!.monster, 'bog-titan');
  const fatal = battle([['salamander', '1-0']], [['griffin', '1-0', { damage: 2 }]], [[0, 'salamander']]);
  assert.equal(act(fatal, hit('griffin'), dice([4, 4], [1, 2])).phase, 'placing');
  const open = battle([['salamander', '1-0']], [], [[0, 'salamander']]);
  assert.equal(act(open, { type: 'attack', targets: [{ kind: 'player' }] }, dice([1, 4], [1, 4])).phase, 'placing');
});

test('Mud Golem must be targeted first, except by Magma Titan and Steam Hydra', () => {
  const targets = (id: MonsterId) =>
    targetIds(battle([[id, '1-0']], [['mud-golem', '1-0'], ['griffin', '1-3']], [[0, id]]));
  for (const id of ['phoenix', 'salamander', 'harpy'] as const) assert.deepEqual(targets(id), ['mud-golem']);
  for (const id of ['magma-titan', 'steam-hydra'] as const) assert.deepEqual(targets(id), ['mud-golem', 'griffin']);
});

test("Magma Titan's target still uses its Defense", () => {
  const match = battle([['magma-titan', '1-0']], [['mud-golem', '1-0'], ['griffin', '1-3']], [[0, 'magma-titan'], [1, 'griffin']]);
  assert.equal(act(match, hit('griffin'), dice([1, 4], [1, 2])).players[1].monsters.griffin!.damage, 1);
});

test('Steam Hydra rolls separately against everyone and takes no reflected damage', () => {
  const match = battle([['steam-hydra', '1-0']], [['obsidian-behemoth', '1-0'], ['bog-titan', '1-3']], [[0, 'steam-hydra'], [1, 'bog-titan']]);
  assert.throws(() => act(match, hit('bog-titan'), dice()));
  const next = act(match, hit('obsidian-behemoth', 'bog-titan'), dice([3, 4], [1, 2], [4, 4], [1, 2]));
  assert.deepEqual([next.players[1].monsters['obsidian-behemoth']!.damage, next.players[1].monsters['bog-titan']!.damage], [1, 3]);
  assert.equal(next.players[0].monsters['steam-hydra']!.damage, 0);
});

test('Obsidian Behemoth reflects the damage it takes, even when that eliminates it', () => {
  const match = battle([['phoenix', '1-0']], [['obsidian-behemoth', '1-0']], [[0, 'phoenix'], [1, 'obsidian-behemoth']]);
  const next = act(match, hit('obsidian-behemoth'), dice([1, 4], [1, 2]));
  assert.deepEqual([next.players[1].monsters['obsidian-behemoth']!.damage, next.players[0].monsters.phoenix!.damage], [1, 1]);

  const fatal = battle([['fire-elemental', '1-0']], [['obsidian-behemoth', '1-0'], ['griffin', '1-3']], [[0, 'fire-elemental'], [1, 'griffin']]);
  const after = act(fatal, hit('obsidian-behemoth'), dice([4, 4], [1, 2]));
  assert.deepEqual([status(after, 1, 'obsidian-behemoth'), status(after, 0, 'fire-elemental')], ['eliminated', 'eliminated']);
  assert.equal(after.queue[0]!.monster, 'griffin');
});

test('a stunned monster skips 2 turns, then acts again', () => {
  const match = battle([['bog-titan', '1-0']], [['griffin', '1-0']], [[0, 'bog-titan'], [1, 'griffin']]);
  let next = act(match, hit('griffin'), dice([1, 4], [2, 2]));
  assert.equal(next.players[1].monsters.griffin!.stun, 1, 'the turn it had left this round is skipped');
  assert.equal(next.phase, 'placing');
  next = act({ ...match, players: next.players }, hit('griffin'), dice([1, 4], [2, 2]));
  assert.equal(next.players[1].monsters.griffin!.stun, 1, 'a new stun starts over at 2');

  const lastSkip = battle([['phoenix', '1-0']], [['griffin', '1-0', { stun: 1 }]], [[0, 'phoenix'], [1, 'griffin']]);
  next = act(lastSkip, hit('griffin'), dice([1, 4], [2, 2]));
  assert.deepEqual([next.phase, next.players[1].monsters.griffin!.stun], ['placing', 0]);
  const rested = battle([['phoenix', '1-0']], [['griffin', '1-0']], [[0, 'phoenix'], [1, 'griffin']]);
  assert.equal(act(rested, hit('griffin'), dice([1, 4], [2, 2])).queue[0]!.monster, 'griffin');
});

test('Fiery Sylph keeps attacking until it rolls a 1', () => {
  const match = battle([['fiery-sylph', '1-0']], [['bog-titan', '1-0']], [[0, 'fiery-sylph'], [1, 'bog-titan']]);
  let next = act(match, hit('bog-titan'), dice([1, 4], [2, 2], [2, 2]));
  assert.equal(next.queue[0]!.monster, 'fiery-sylph');
  next = act(next, hit('bog-titan'), dice([1, 4], [2, 2], [1, 2]));
  assert.equal(next.queue[0]!.monster, 'bog-titan');
});

test('Phoenix returns once at the end of the round, with 1 max Health, then is gone', () => {
  const match = battle([['fire-elemental', '1-0']], [['phoenix', '1-0']], [[0, 'fire-elemental'], [1, 'phoenix']]);
  const once = act(match, hit('phoenix'), dice([4, 4], [1, 2]));
  assert.deepEqual([status(once, 1, 'phoenix'), healthLeft(once.players[1], 'phoenix')], ['active', 1]);
  const twice = act({ ...match, players: once.players }, hit('phoenix'), dice([4, 4], [1, 2]));
  assert.equal(status(twice, 1, 'phoenix'), 'eliminated');
});

test('Phoenix does not return without its circle', () => {
  const match = battle([['fire-elemental', '1-0']], [['phoenix', '1-0']], [[0, 'fire-elemental']]);
  const field = { ...match.players[1].field, '1-0': plain('water') };
  const broken: Match = { ...match, players: [match.players[0], { ...match.players[1], field }] };
  assert.equal(status(act(broken, hit('phoenix'), dice([4, 4], [1, 2])), 1, 'phoenix'), 'eliminated');
});

// Tile abilities

/** The monster attacks, then may use its ability. The opponent has Earth Elemental and Bog Titan. */
function afterAttack(id: MonsterId, waiting: MonsterId[] = []): Match {
  const match = battle(
    [[id, '1-0']], [['earth-elemental', '1-0'], ['bog-titan', '1-3']],
    [[0, id], ...waiting.map((w): [1, MonsterId] => [1, w])]
  );
  const next = act(match, hit('earth-elemental'), dice([1, 4], [2, 2]));
  assert.equal(next.phase, 'ability');
  return next;
}

test('Harpy spins a tile, and a monster that already acted leaves at once', () => {
  const match = afterAttack('harpy', []);
  const before = match.players[1].field['1-3']!;
  const next = act(match, ability({ kind: 'spin', player: 1, space: '1-3', turns: 1 }), dice());
  assert.deepEqual(next.players[1].field['1-3'], rotateTile(before));
  assert.equal(status(next, 1, 'bog-titan'), 'desummoned');
});

test('a monster that has not acted yet attacks before it leaves', () => {
  let match = afterAttack('harpy', ['bog-titan']);
  match = act(match, ability({ kind: 'spin', player: 1, space: '1-3', turns: 1 }), dice());
  assert.equal(status(match, 1, 'bog-titan'), 'active');
  assert.equal(match.queue[0]!.monster, 'bog-titan');
  match = act(match, hit('harpy'), dice([1, 4], [2, 2]));
  assert.equal(status(match, 1, 'bog-titan'), 'desummoned');
});

test('Cloud Serpent swaps two tiles on one field and keeps their orientation', () => {
  const match = afterAttack('cloud-serpent');
  const { field } = match.players[1];
  const next = act(match, ability({ kind: 'swap', player: 1, spaces: ['0-0', '1-3'] }), dice());
  assert.deepEqual([next.players[1].field['0-0'], next.players[1].field['1-3']], [field['1-3'], field['0-0']]);
  assert.throws(() => act(match, ability({ kind: 'swap', player: 1, spaces: ['0-0', '0-0'] }), dice()));
});

test("Tempest Siren's target is replaced by its owner, who takes the old tile back", () => {
  const match = afterAttack('tempest-siren');
  const { field, hand } = match.players[1];
  const waiting = act(match, ability({ kind: 'discard', player: 1, space: '1-3' }), dice());
  assert.deepEqual([waiting.phase, waiting.replacing], ['replacing', { player: 1, space: '1-3' }]);
  assert.throws(() => act(waiting, { type: 'replace-tile', player: 0, hand: 0, turns: 0 }, dice()));
  const next = act(waiting, { type: 'replace-tile', player: 1, hand: 2, turns: 1 }, dice());
  assert.deepEqual(next.players[1].field['1-3'], rotateTile(hand[2]!));
  assert.deepEqual(next.players[1].hand[2], field['1-3']);
});

test("Griffin's lock blocks tile abilities until its next turn", () => {
  const match = afterAttack('griffin', []);
  // Any 3 connected tiles, even in a row, on either field.
  const row = battle([['griffin', '1-0'], ['phoenix', '1-1']], [['bog-titan', '1-0']], [[0, 'griffin']]);
  const ready = act(row, hit('bog-titan'), dice([1, 4], [2, 2]));
  const spaces = ['0-0', '0-1', '0-2'];
  const locked = act(ready, ability({ kind: 'lock', player: 0, spaces }), dice());
  assert.ok(spaces.every((space) => isLocked(locked, 0, space)));
  assert.ok(!isLocked(locked, 1, '0-0'), "the other player's tiles are not locked");
  assert.throws(() => act(ready, ability({ kind: 'lock', player: 0, spaces: ['0-0', '0-2', '1-1'] }), dice()));
  assert.ok(isLocked(act(match, ability({ kind: 'lock', player: 1, spaces: ['1-0', '0-0', '0-1'] }), dice()), 1, '1-0'));

  const harpy = battle([['griffin', '1-0', { lock: { player: 0, tiles: spaces } }]], [['harpy', '1-0']], [[1, 'harpy'], [0, 'griffin']]);
  const blocked = act(harpy, hit('griffin'), dice([1, 4], [2, 2]));
  assert.throws(() => act(blocked, ability({ kind: 'spin', player: 0, space: '0-0', turns: 1 }), dice()));
  const next = act(blocked, ability({ kind: 'skip' }), dice());
  assert.equal(next.players[0].monsters.griffin!.lock, null, 'the lock ends when Griffin starts its turn');
});

test("Griffin's lock ends when it is eliminated", () => {
  const lock = { player: 0 as const, tiles: ['1-0', '0-0', '0-1'] as const };
  const match = battle([['griffin', '1-0', { lock, damage: 2 }]], [['phoenix', '1-0']], [[1, 'phoenix']]);
  const next = act(match, hit('griffin'), dice([4, 4], [1, 2]));
  assert.ok(!isLocked(next, 0, '1-0'));
});

test('a monster can only use its own ability', () => {
  assert.throws(() => act(afterAttack('harpy'), ability({ kind: 'discard', player: 1, space: '1-3' }), dice()));
});
