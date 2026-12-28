import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOTS, type Bot, type Level } from '../src/bots/roster';
import { actingPlayers, decide } from '../src/bots/decide';
import { STARTING_VALUES, wishList } from '../src/bots/wishes';
import type { MonsterId } from '../src/data/monsters';
import { act, newMatch } from '../src/rules/match';
import type { Match, PlayerId } from '../src/rules/state';
import { battle, seeded, type Placed } from './helpers';

function play(bots: readonly [Bot, Bot], seed: number): Match {
  const random = seeded(seed);
  let match = newMatch(random);
  for (let step = 0; match.phase !== 'over'; step++) {
    assert.ok(step < 5000, `${bots.map((b) => `${b.element} ${b.level}`).join(' against ')} did not finish`);
    const player = actingPlayers(match)[0]!;
    match = act(match, decide(match, player, bots[player], random), random);
  }
  return match;
}
const bot = (element: Bot['element'], level: Level) => BOTS.find((b) => b.element === element && b.level === level)!;
const wishes = (match: Match, b: Bot) => wishList(match, 0, b, STARTING_VALUES, seeded(1));

test('there are 20 bots with 40 different names', () => {
  assert.equal(BOTS.length, 20);
  assert.equal(new Set(BOTS.flatMap((b) => b.names)).size, 40);
});

test('every bot finishes matches against every other bot', () => {
  BOTS.forEach((a, i) => BOTS.slice(i + 1).forEach((b, j) => play([a, b], 100 * i + j)));
});

test('each level wins more often than the level below it', () => {
  for (const level of [2, 3, 4] as const) {
    let wins = 0;
    let games = 0;
    for (const strong of BOTS.filter((b) => b.level === level)) for (const weak of BOTS.filter((b) => b.level === level - 1)) {
      for (let i = 0; i < 6; i++) {
        const seat: PlayerId = i % 2 ? 1 : 0;
        const match = play(seat ? [weak, strong] : [strong, weak], 1000 * level + 97 * games);
        if (match.winner === seat) wins++;
        games++;
      }
    }
    assert.ok(wins / games > 0.5, `level ${level} won ${wins} of ${games}`);
  }
});

test('Easy picks its own element first, and Hard follows monster values', () => {
  const match = newMatch(seeded(1));
  assert.deepEqual(wishes(match, bot('water', 1)).slice(0, 4).sort(), ['bog-titan', 'steam-hydra', 'tempest-siren', 'water-elemental']);
  assert.deepEqual(wishes(match, bot('fire', 3)).slice(0, 4), ['fire-elemental', 'phoenix', 'mud-golem', 'earth-elemental']);
  const changed = { ...STARTING_VALUES, 'magma-titan': 17 };
  assert.equal(wishList(match, 0, bot('fire', 3), changed, seeded(1))[0], 'magma-titan');
});

test('counter-picks come after the top 2, in the tie-break order', () => {
  const field = (...ids: MonsterId[]) => ids.map((id, i): Placed => [id, ['1-0', '1-3', '3-0', '3-3'][i]!]);
  const picks = (theirs: MonsterId[], mine: MonsterId[] = []) => wishes(battle(field(...mine), field(...theirs), []), bot('water', 3)).slice(2);
  assert.equal(picks(['mud-golem', 'harpy'])[0], 'magma-titan');
  assert.equal(picks(['griffin', 'bog-titan', 'mud-golem', 'phoenix'])[0], 'steam-hydra');
  assert.deepEqual(picks(['mud-golem', 'harpy', 'griffin'], ['salamander', 'phoenix']).slice(0, 4), ['magma-titan', 'mud-golem', 'griffin', 'steam-hydra']);
});

test('bots never wish for eliminated or active monsters', () => {
  const match = battle([['bog-titan', '1-0'], ['tempest-siren', '1-3', { status: 'eliminated', circle: null }]], [], []);
  for (const b of BOTS) {
    const list = wishes(match, b);
    assert.ok(!list.includes('bog-titan') && !list.includes('tempest-siren'));
  }
});

test('Hard and Expert keep a weak attacker away from Obsidian Behemoth', () => {
  const match = battle([['fiery-sylph', '1-0', { damage: 1 }]], [['obsidian-behemoth', '1-0'], ['bog-titan', '1-3']], [[0, 'fiery-sylph']]);
  for (const level of [3, 4] as const) {
    assert.deepEqual(decide(match, 0, bot('air', level), seeded(1)), { type: 'attack', targets: [{ kind: 'monster', id: 'bog-titan' }] });
  }
});

test('Magma Titan reaches past Mud Golem to a disruptor', () => {
  const match = battle([['magma-titan', '1-0']], [['mud-golem', '1-0'], ['harpy', '1-3']], [[0, 'magma-titan']]);
  assert.deepEqual(decide(match, 0, bot('fire', 3), seeded(1)), { type: 'attack', targets: [{ kind: 'monster', id: 'harpy' }] });
});
