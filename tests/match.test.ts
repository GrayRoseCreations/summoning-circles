import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPACES, spaceKey, type Tile } from '../src/board/geometry';
import { type Element } from '../src/data/elements';
import type { MonsterId } from '../src/data/monsters';
import { findCircles } from '../src/rules/circles';
import {
  act, activeMonsters, isFieldFull, legalTargets, newMatch,
  type Match, type MonsterState, type Placement, type PlacingMove, type PlayerId, type PlayerState, type Turns
} from '../src/rules/match';

/** Repeatable random numbers. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Dice that land on the given faces, in order. */
const dice = (...faces: [value: number, sides: number][]) => () => {
  const [value, sides] = faces.shift()!;
  return (value - 1) / sides;
};
const plain = (element: Element): Tile => [element, element, element];

/** Tries every way to place 3 tiles around one corner. */
function openingFor(player: PlayerState): Placement[] {
  const spaces = ['1-2', '0-2', '0-3'];
  const turns: Turns[] = [0, 1, 2];
  for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (let c = 0; c < 5; c++) {
    if (a === b || b === c || a === c) continue;
    for (const x of turns) for (const y of turns) for (const z of turns) {
      const placements = [a, b, c].map((hand, i) => ({ hand, turns: [x, y, z][i]!, space: spaces[i]! }));
      try {
        act({ ...newMatch(Math.random), players: [player, player] }, { type: 'opening', player: 0, placements }, Math.random);
        return placements;
      } catch {
        // Not a summoning circle. Try the next arrangement.
      }
    }
  }
  throw new Error('No opening found');
}

function randomMove(player: PlayerState, random: () => number): PlacingMove {
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
  const keys = SPACES.map(spaceKey);
  const turns = pick([0, 1, 2] as const);
  const hand = Math.floor(random() * player.hand.length);
  if (!isFieldFull(player.field)) return { type: 'place', hand, turns, space: pick(keys.filter((k) => !player.field[k])) };
  return random() < 0.5
    ? { type: 'replace', hand, turns, space: pick(keys) }
    : { type: 'spin', space: pick(keys), turns: pick([1, 2] as const) };
}

function checkMatch(match: Match) {
  for (const player of match.players) {
    assert.equal(player.deck.length + player.hand.length + Object.keys(player.field).length, 64);
    const circles = findCircles(player.field);
    const active = activeMonsters(player).map((id) => player.monsters[id]!.circle!);
    assert.ok(active.every((c) => circles.some((x) => JSON.stringify(x) === JSON.stringify(c))));
  }
}

test('200 random matches all finish with a winner and no lost tiles', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const random = seeded(seed);
    let match = newMatch(random);
    for (let step = 0; match.phase !== 'over'; step++) {
      assert.ok(step < 5000, `match ${seed} did not finish`);
      if (match.phase === 'combat') {
        const targets = legalTargets(match);
        match = act(match, { type: 'attack', target: targets[Math.floor(random() * targets.length)]! }, random);
      } else if (match.phase === 'choosing') {
        match = act(match, { type: 'choose-circle', circle: match.choices[0]!.circles[1]! }, random);
      } else {
        for (const player of [0, 1] as const) {
          match = match.phase === 'opening'
            ? act(match, { type: 'opening', player, placements: openingFor(match.players[player]) }, random)
            : act(match, { type: 'placing', player, move: randomMove(match.players[player], random) }, random);
        }
      }
      checkMatch(match);
    }
    assert.equal(match.players[match.winner === 0 ? 1 : 0].health, 0);
  }
});

const active = (damage = 0): MonsterState => ({
  status: 'active', damage, circle: { monster: 'griffin', lowest: { row: 1, col: 0 }, tiles: ['1-0', '0-0', '0-1'] }
});
function combat(mine: MonsterId[], theirs: MonsterId[], queue: [PlayerId, MonsterId][], health = 10): Match {
  const start = newMatch(Math.random);
  const monsters = (ids: MonsterId[]) => Object.fromEntries(ids.map((id) => [id, active()]));
  return {
    ...start, phase: 'combat', round: 1, queue: queue.map(([player, monster]) => ({ player, monster })),
    players: [{ ...start.players[0], monsters: monsters(mine) }, { ...start.players[1], health, monsters: monsters(theirs) }]
  };
}

test('monster damage is Attack + d4 minus Defense + d2', () => {
  const match = combat(['salamander'], ['mud-golem'], [[0, 'salamander']]);
  const next = act(match, { type: 'attack', target: { kind: 'monster', id: 'mud-golem' } }, dice([3, 4], [2, 2]));
  assert.equal(next.players[1].monsters['mud-golem']!.damage, 4 + 3 - (3 + 2));
  assert.equal(next.phase, 'placing');
});

test('a weak attack does no damage', () => {
  const match = combat(['mud-golem'], ['earth-elemental'], [[0, 'mud-golem']]);
  const next = act(match, { type: 'attack', target: { kind: 'monster', id: 'earth-elemental' } }, dice([1, 4], [2, 2]));
  assert.equal(next.players[1].monsters['earth-elemental']!.damage, 0);
});

test('players defend with 1 + d4, and only when they have no monsters', () => {
  const blocked = combat(['phoenix'], ['griffin'], [[0, 'phoenix']]);
  assert.throws(() => act(blocked, { type: 'attack', target: { kind: 'player' } }, Math.random));
  const open = combat(['phoenix'], [], [[0, 'phoenix']]);
  const next = act(open, { type: 'attack', target: { kind: 'player' } }, dice([4, 4], [3, 4]));
  assert.equal(next.players[1].health, 10 - (4 + 4 - (1 + 3)));
});

test('an eliminated monster loses its turn', () => {
  const match = combat(['fire-elemental'], ['harpy'], [[0, 'fire-elemental'], [1, 'harpy']]);
  const next = act(match, { type: 'attack', target: { kind: 'monster', id: 'harpy' } }, dice([4, 4], [1, 2]));
  assert.equal(next.players[1].monsters.harpy!.status, 'eliminated');
  assert.equal(next.phase, 'placing');
});

test('the match ends when a player reaches 0 Health', () => {
  const match = combat(['fire-elemental'], [], [[0, 'fire-elemental']], 2);
  const next = act(match, { type: 'attack', target: { kind: 'player' } }, dice([4, 4], [1, 4]));
  assert.deepEqual([next.phase, next.winner, next.players[1].health], ['over', 0, 0]);
});

/** Player 1 has a full field of air with one Harpy circle. Player 2's field is empty of circles. */
function fullField(damage: number, status: MonsterState['status'] = 'active', harpySpace = '4-1'): Match {
  const start = newMatch(Math.random);
  const field = Object.fromEntries(SPACES.map((s): [string, Tile] => [spaceKey(s), plain('air')]));
  field[harpySpace] = ['earth', 'fire', 'fire'];
  const harpy = findCircles(field).find((c) => c.monster === 'harpy')!;
  const air = findCircles(field).find((c) => c.monster === 'air-elemental')!;
  return {
    ...start, phase: 'placing',
    players: [
      {
        ...start.players[0], field, hand: [plain('water')], deck: [],
        monsters: {
          harpy: { status, damage, circle: status === 'active' ? harpy : null },
          'air-elemental': { ...active(), circle: air }
        }
      },
      start.players[1]
    ]
  };
}
const otherMove = { type: 'placing', player: 1, move: { type: 'place', hand: 0, turns: 0, space: '0-0' } } as const;

test('on a full field, a spin can desummon a monster, which keeps its damage and draws no tile', () => {
  let match = fullField(1);
  match = act(match, { type: 'placing', player: 0, move: { type: 'spin', space: '4-1', turns: 1 } }, Math.random);
  match = act(match, otherMove, Math.random);
  const me = match.players[0];
  assert.deepEqual([me.monsters.harpy!.status, me.monsters.harpy!.damage], ['desummoned', 1]);
  assert.equal(me.hand.length, 1);

  match = { ...match, phase: 'placing', queue: [] };
  match = act(match, { type: 'placing', player: 0, move: { type: 'spin', space: '4-1', turns: 2 } }, Math.random);
  match = act(match, { ...otherMove, move: { ...otherMove.move, space: '0-1' } }, Math.random);
  assert.deepEqual([match.players[0].monsters.harpy!.status, match.players[0].monsters.harpy!.damage], ['active', 1]);
});

test('a monster moves to another matching circle when its own breaks', () => {
  let match = fullField(1, 'active', '1-0');
  match = act(match, { type: 'placing', player: 0, move: { type: 'spin', space: '1-0', turns: 1 } }, Math.random);
  match = act(match, otherMove, Math.random);
  const { status, damage, circle } = match.players[0].monsters.harpy!;
  assert.deepEqual([status, damage, spaceKey(circle!.lowest)], ['active', 1, '2-1']);
});

test('an eliminated monster is never summoned again', () => {
  let match = fullField(3, 'eliminated');
  match = act(match, { type: 'placing', player: 0, move: { type: 'spin', space: '4-6', turns: 1 } }, Math.random);
  match = act(match, otherMove, Math.random);
  assert.equal(match.players[0].monsters.harpy!.status, 'eliminated');
});

test('replacing a tile puts the old one in hand, and tiles cannot be replaced before the field is full', () => {
  let match = fullField(0);
  match = act(match, { type: 'placing', player: 0, move: { type: 'replace', hand: 0, turns: 0, space: '4-6' } }, Math.random);
  match = act(match, otherMove, Math.random);
  assert.deepEqual(match.players[0].hand, [plain('air')]);
  assert.deepEqual(match.players[0].field['4-6'], plain('water'));
  assert.throws(() => act(fullField(0), { type: 'placing', player: 1, move: { type: 'spin', space: '0-0', turns: 1 } }, Math.random));
});

test('faster monsters act first', () => {
  const random = seeded(7);
  let match = newMatch(random);
  const hand = [plain('air'), plain('air'), plain('air'), plain('earth'), plain('earth')];
  const slow = [plain('earth'), plain('earth'), plain('earth'), plain('air'), plain('air')];
  match = { ...match, players: [{ ...match.players[0], hand: slow }, { ...match.players[1], hand }] };
  const placements = ['1-2', '0-2', '0-3'].map((space, i) => ({ hand: i, turns: 0 as Turns, space }));
  match = act(match, { type: 'opening', player: 0, placements }, random);
  assert.equal(Object.keys(match.players[0].field).length, 0, 'the first opening stays hidden');
  match = act(match, { type: 'opening', player: 1, placements }, random);
  assert.deepEqual(match.queue.map((a) => a.monster), ['air-elemental', 'earth-elemental']);
  assert.equal(match.players[0].hand.length, 3);
});
