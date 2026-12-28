import { rotateTile, SPACES, type Tile } from '../board/geometry';
import { getMonster, type MonsterId } from '../data/monsters';
import type { Circle, FieldTiles } from './circles';

export type PlayerId = 0 | 1;
export type Turns = 0 | 1 | 2;

export interface MonsterState {
  status: 'active' | 'desummoned' | 'eliminated';
  damage: number;
  /** Where it stands. Only set while active. */
  circle: Circle | null;
  /** Turns it still has to skip. */
  stun: number;
  /** Times it came back after being eliminated. Each one costs 1 max Health. */
  rebirths: number;
  /** Tiles this Griffin protects from abilities. */
  lock: { player: PlayerId; tiles: readonly string[] } | null;
}

export interface PlayerState {
  health: number;
  deck: readonly Tile[];
  hand: readonly Tile[];
  field: FieldTiles;
  /** Every monster this player has summoned in the match. */
  monsters: Readonly<Partial<Record<MonsterId, MonsterState>>>;
}

export interface Actor { player: PlayerId; monster: MonsterId }
/** A monster with several matching circles waits for its player to pick one. */
export interface CircleChoice { player: PlayerId; monster: MonsterId; circles: readonly Circle[] }

export interface Match {
  round: number;
  /**
   * combat: the first monster in the queue picks its target.
   * ability: that monster has attacked and may now use its tile ability.
   * replacing: a player swaps the tile picked by Tempest Siren.
   */
  phase: 'opening' | 'placing' | 'choosing' | 'combat' | 'ability' | 'replacing' | 'over';
  names: readonly [string, string];
  players: readonly [PlayerState, PlayerState];
  /** Fields after each player's secret move, kept until both have moved. */
  pending: readonly [PlayerState | null, PlayerState | null];
  choices: readonly CircleChoice[];
  /** What follows once all circles are chosen. */
  afterChoices: 'combat' | 'placing';
  /** Monsters still to act this round. The first one is acting now. */
  queue: readonly Actor[];
  replacing: { player: PlayerId; space: string } | null;
  winner: PlayerId | null;
  log: readonly string[];
}

export const other = (player: PlayerId): PlayerId => (player === 0 ? 1 : 0);
export const monsterName = (match: Match, { player, monster }: Actor) =>
  `${match.names[player]}'s ${getMonster(monster).name}`;
export const isFieldFull = (field: FieldTiles) => Object.keys(field).length === SPACES.length;

export const activeMonsters = (player: PlayerState) =>
  (Object.keys(player.monsters) as MonsterId[]).filter((id) => isActive(player, id));
export const isActive = (player: PlayerState, id: MonsterId) => player.monsters[id]?.status === 'active';

/** Two monsters are connected when their circles share a tile. */
function isConnected(player: PlayerState, a: MonsterId, b: MonsterId): boolean {
  if (a === b || !isActive(player, a) || !isActive(player, b)) return false;
  const tiles = player.monsters[b]!.circle!.tiles;
  return player.monsters[a]!.circle!.tiles.some((tile) => tiles.includes(tile));
}

/** A monster's stats with the bonuses it has right now. */
export function statsOf(player: PlayerState, id: MonsterId) {
  const base = getMonster(id);
  const boost = (elemental: MonsterId) => (isConnected(player, id, elemental) ? 1 : 0);
  return {
    attack: base.attack + boost('fire-elemental'),
    defense: base.defense + boost('earth-elemental'),
    defenseDie: boost('earth-elemental') ? (4 as const) : (2 as const),
    speed: base.speed + boost('air-elemental'),
    maxHealth: base.health - (player.monsters[id]?.rebirths ?? 0) + boost('water-elemental'),
    heal: id === 'water-elemental' ? 2 : boost('water-elemental')
  };
}

/** Losing a Water Elemental's bonus leaves a monster with at least 1 Health. */
export const healthLeft = (player: PlayerState, id: MonsterId) =>
  Math.max(1, statsOf(player, id).maxHealth - (player.monsters[id]?.damage ?? 0));

/** Phoenix comes back after being eliminated while it has max Health left to lose. */
export const canReturn = (player: PlayerState, id: MonsterId) =>
  id === 'phoenix' && getMonster(id).health - (player.monsters[id]?.rebirths ?? 0) > 1;

/** Whether a matching circle would bring this monster onto the field. */
export function canSummon(player: PlayerState, id: MonsterId): boolean {
  const state = player.monsters[id];
  if (state?.status !== 'eliminated') return state?.status !== 'active';
  return canReturn(player, id);
}

/** Locked tiles are safe from abilities, and cannot be swapped or spun on a full field. */
export const isLocked = (match: Match, player: PlayerId, space: string) =>
  match.players.some((p) => {
    const lock = p.monsters.griffin?.lock;
    return lock?.player === player && lock.tiles.includes(space);
  });

export function turnTile(tile: Tile, turns: Turns): Tile {
  let result = tile;
  for (let i = 0; i < turns; i++) result = rotateTile(result);
  return result;
}

export function withPlayer(match: Match, player: PlayerId, change: Partial<PlayerState>): Match {
  const next = { ...match.players[player], ...change };
  return { ...match, players: player === 0 ? [next, match.players[1]] : [match.players[0], next] };
}

export function withMonster(match: Match, { player, monster }: Actor, change: Partial<MonsterState>): Match {
  const { monsters } = match.players[player];
  return withPlayer(match, player, { monsters: { ...monsters, [monster]: { ...monsters[monster]!, ...change } } });
}

export const withLog = (match: Match, ...lines: string[]): Match => ({ ...match, log: [...match.log, ...lines] });
