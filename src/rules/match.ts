import { SPACES, spaceKey, type Tile } from '../board/geometry';
import { findCircles, sameCircle, type Circle } from './circles';
import { attack, continueAfterChoices, summonThen, type Target } from './combat';
import { buildDeck, shuffle, type Random } from './deck';
import { isFieldFull, isLocked, turnTile, type Match, type PlayerId, type PlayerState, type Turns } from './state';
import { desummonBroken, summon } from './summoning';
import { replaceTile, useTileAbility, type TileAbility } from './tileAbilities';

export const PLAYER_HEALTH = 10;
export const OPENING_HAND = 5;
export const OPENING_TILES = 3;

/** A hand tile, turned clockwise by thirds, going to a space. */
export interface Placement { hand: number; turns: Turns; space: string }

export type PlacingMove =
  | ({ type: 'place' } & Placement)
  /** Full field only: the old tile returns to hand. */
  | ({ type: 'replace' } & Placement)
  /** Full field only: turn one of your own tiles. */
  | { type: 'spin'; space: string; turns: 1 | 2 };

export type Action =
  | { type: 'opening'; player: PlayerId; placements: readonly Placement[] }
  | { type: 'placing'; player: PlayerId; move: PlacingMove }
  | { type: 'choose-circle'; circle: Circle }
  | { type: 'attack'; targets: readonly Target[] }
  | { type: 'ability'; ability: TileAbility }
  /** Fills the space picked by Tempest Siren. */
  | { type: 'replace-tile'; player: PlayerId; hand: number; turns: Turns };

export function newMatch(random: Random, names: Match['names'] = ['Player 1', 'Player 2']): Match {
  const newPlayer = (): PlayerState => {
    const deck = shuffle(buildDeck(), random);
    return {
      health: PLAYER_HEALTH, deck: deck.slice(OPENING_HAND), hand: deck.slice(0, OPENING_HAND), field: {}, monsters: {}
    };
  };
  return {
    round: 0, phase: 'opening', names, players: [newPlayer(), newPlayer()], pending: [null, null],
    choices: [], afterChoices: 'combat', queue: [], replacing: null, winner: null, log: []
  };
}

/** Applies one action and returns the new match. Throws if the action breaks the rules. */
export function act(match: Match, action: Action, random: Random): Match {
  switch (action.type) {
    case 'opening': {
      requirePhase(match, 'opening');
      const { placements } = action;
      if (placements.length !== OPENING_TILES) throw new Error('Place 3 tiles');
      const moved = placeTiles(match.players[action.player], placements);
      if (findCircles(moved.field).length === 0) throw new Error('The 3 tiles must summon a monster');
      return submit(match, action.player, moved, random);
    }
    case 'placing':
      requirePhase(match, 'placing');
      if (action.move.type !== 'place' && isLocked(match, action.player, action.move.space)) throw new Error('That tile is locked');
      return submit(match, action.player, applyMove(match.players[action.player], action.move), random);
    case 'choose-circle':
      requirePhase(match, 'choosing');
      return chooseCircle(match, action.circle, random);
    case 'attack':
      requirePhase(match, 'combat');
      return attack(match, action.targets, random);
    case 'ability':
      requirePhase(match, 'ability');
      return useTileAbility(match, action.ability, random);
    case 'replace-tile':
      requirePhase(match, 'replacing');
      if (action.player !== match.replacing!.player) throw new Error('The other player replaces this tile');
      return replaceTile(match, action.hand, action.turns, random);
  }
}

function requirePhase(match: Match, phase: Match['phase']) {
  if (match.phase !== phase) throw new Error(`Not in the ${phase} phase`);
}

// Placing tiles

function placeTiles(player: PlayerState, placements: readonly Placement[]): PlayerState {
  const field: Record<string, Tile> = { ...player.field };
  const used = new Set<number>();
  for (const { hand, turns, space } of placements) {
    const tile = player.hand[hand];
    if (!tile || used.has(hand)) throw new Error('That tile is not in your hand');
    if (field[space] || !SPACES.some((s) => spaceKey(s) === space)) throw new Error('That space is not open');
    field[space] = turnTile(tile, turns);
    used.add(hand);
  }
  return { ...player, field, hand: player.hand.filter((_, i) => !used.has(i)) };
}

/** The player's field and hand after a placing move. Also used to preview it. */
export function applyMove(player: PlayerState, move: PlacingMove): PlayerState {
  if (move.type === 'place') return placeTiles(player, [move]);
  const old = player.field[move.space];
  if (!isFieldFull(player.field) || !old) throw new Error('Only allowed when your field is full');
  if (move.type === 'spin') {
    return { ...player, field: { ...player.field, [move.space]: turnTile(old, move.turns) } };
  }
  const tile = player.hand[move.hand];
  if (!tile) throw new Error('That tile is not in your hand');
  return {
    ...player,
    field: { ...player.field, [move.space]: turnTile(tile, move.turns) },
    hand: player.hand.map((t, i) => (i === move.hand ? old : t))
  };
}

function submit(match: Match, player: PlayerId, moved: PlayerState, random: Random): Match {
  if (match.pending[player]) throw new Error('You have already moved');
  const pending: [PlayerState | null, PlayerState | null] = [...match.pending];
  pending[player] = moved;
  const [first, second] = pending;
  if (!first || !second) return { ...match, pending };
  // Both have moved: reveal together, then each draws a tile.
  const revealed: Match = { ...match, players: [drawTile(first), drawTile(second)], pending: [null, null] };
  return summonThen(desummonBroken(revealed), 'combat', random);
}

function drawTile(player: PlayerState): PlayerState {
  if (isFieldFull(player.field)) return player;
  return { ...player, deck: player.deck.slice(1), hand: [...player.hand, ...player.deck.slice(0, 1)] };
}

function chooseCircle(match: Match, circle: Circle, random: Random): Match {
  const [choice, ...choices] = match.choices;
  const picked = choice?.circles.find((c) => sameCircle(c, circle));
  if (!choice || !picked) throw new Error('Pick one of the matching circles');
  return continueAfterChoices({ ...summon(match, choice, picked), choices }, random);
}
