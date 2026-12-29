import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actingPlayers, forcedAction } from '../src/bots/decide';
import { cleanKey, cleanName, showKey } from '../src/net/rooms';
import { applyRemoteMove, decisionKey, viewFor } from '../src/net/view';
import { act, newMatch } from '../src/rules/match';
import { battle, dice, seeded } from './helpers';

const isHidden = (tiles: readonly (readonly string[])[]) => tiles.every((tile) => tile.join() === 'fire,fire,fire');

test('a player sees their own hand, but no deck and no opposing hand', () => {
  const match = newMatch(seeded(3));
  const view = viewFor(match, 1);
  assert.deepEqual(view.players[1].hand, match.players[1].hand);
  assert.ok(isHidden(view.players[0].hand) && isHidden(view.players[0].deck) && isHidden(view.players[1].deck));
  assert.deepEqual([view.players[0].hand.length, view.players[1].deck.length], [5, 59]);
  assert.ok(isHidden(viewFor(match, null).players[1].hand), 'watchers see no hands');
});

test("an opponent's secret move shows only that it was made", () => {
  const random = seeded(3);
  const match = newMatch(random);
  const moved = act(match, forcedAction(match, 0, random), random);
  const view = viewFor(moved, 1);
  assert.deepEqual(actingPlayers(view), [1]);
  assert.deepEqual(view.pending[0]!.field, {});
  assert.ok(isHidden(view.pending[0]!.hand));
  assert.equal(decisionKey(moved), decisionKey(match), 'the turn timer keeps running for the other player');
});

test('a remote player can only move for themselves, on their turn', () => {
  const random = seeded(3);
  const match = newMatch(random);
  const hostMove = forcedAction(match, 0, random);
  assert.throws(() => applyRemoteMove(match, 1, hostMove, random));
  assert.ok(applyRemoteMove(match, 1, forcedAction(match, 1, random), random).pending[1]);

  const combat = battle([['griffin', '1-0']], [['harpy', '1-0']], [[0, 'griffin'], [1, 'harpy']]);
  const attack = { type: 'attack', targets: [{ kind: 'monster', id: 'harpy' }] } as const;
  assert.throws(() => applyRemoteMove(combat, 1, attack, dice()));
  assert.equal(applyRemoteMove(combat, 0, attack, dice([1, 4], [2, 2])).phase, 'ability');
});

test('lobby keys can be typed in any style', () => {
  assert.equal(cleanKey(' abc-234 '), 'ABC234');
  assert.equal(cleanKey('abc'), '');
  assert.equal(showKey('ABC234'), 'ABC-234');
  assert.equal(cleanName('   '), 'Player');
});
