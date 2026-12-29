import { actingPlayers } from '../bots/decide';
import type { Tile } from '../board/geometry';
import { act, type Action } from '../rules/match';
import type { Random } from '../rules/deck';
import { other, type Match, type PlayerId, type PlayerState } from '../rules/state';

const HIDDEN: Tile = ['fire', 'fire', 'fire'];
const hide = (tiles: readonly Tile[]): Tile[] => tiles.map(() => HIDDEN);

/**
 * The match as one player may see it. Decks and the opponent's hand keep their size but not their tiles.
 * Someone who is only watching gets both hands hidden.
 */
export function viewFor(match: Match, viewer: PlayerId | null): Match {
  const mask = (player: PlayerId): PlayerState => {
    const state = match.players[player];
    return { ...state, deck: hide(state.deck), hand: player === viewer ? state.hand : hide(state.hand) };
  };
  // A secret move shows only that it was made.
  const pending = (player: PlayerId) => (match.pending[player] ? mask(player) : null);
  return { ...match, players: [mask(0), mask(1)], pending: [pending(0), pending(1)] };
}

/** Applies a move that arrived from another device. Throws unless it is that player's turn and the move is legal. */
export function applyRemoteMove(match: Match, player: PlayerId, action: Action, random: Random): Match {
  if (!actingPlayers(match).includes(player)) throw new Error('It is not your turn');
  if ('player' in action && action.player === other(player)) throw new Error('You can only move for yourself');
  return act(match, action, random);
}

/** Changes whenever a new decision starts, but not when only one of two secret moves has arrived. */
export const decisionKey = (match: Match) =>
  [match.round, match.phase, match.queue.length, match.choices.length, match.log.length].join('/');
