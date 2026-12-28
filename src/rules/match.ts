import { rotateTile, SPACES, spaceKey, type Tile } from '../board/geometry';
import { getMonster, type MonsterId } from '../data/monsters';
import { findCircles, sameCircle, type Circle, type FieldTiles } from './circles';
import { buildDeck, shuffle, type Random } from './deck';

export const PLAYER_HEALTH = 10;
export const PLAYER_DEFENSE = 1;
export const OPENING_HAND = 5;
export const OPENING_TILES = 3;

export type PlayerId = 0 | 1;
export type Turns = 0 | 1 | 2;

export interface MonsterState {
  status: 'active' | 'desummoned' | 'eliminated';
  damage: number;
  /** Where it stands. Only set while active. */
  circle: Circle | null;
}

export interface PlayerState {
  health: number;
  deck: readonly Tile[];
  hand: readonly Tile[];
  field: FieldTiles;
  /** Every monster this player has summoned in the match. */
  monsters: Readonly<Partial<Record<MonsterId, MonsterState>>>;
}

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
  | { type: 'attack'; target: Target };

export type Target = { kind: 'monster'; id: MonsterId } | { kind: 'player' };
export interface Actor { player: PlayerId; monster: MonsterId }
/** A monster with several matching circles waits for its player to pick one. */
export interface CircleChoice { player: PlayerId; monster: MonsterId; circles: readonly Circle[] }

export interface Match {
  round: number;
  phase: 'opening' | 'placing' | 'choosing' | 'combat' | 'over';
  players: readonly [PlayerState, PlayerState];
  /** Fields after each player's secret move, kept until both have moved. */
  pending: readonly [PlayerState | null, PlayerState | null];
  choices: readonly CircleChoice[];
  /** Monsters still to act this round, next one first. */
  queue: readonly Actor[];
  winner: PlayerId | null;
  log: readonly string[];
}

export const other = (player: PlayerId): PlayerId => (player === 0 ? 1 : 0);
export const playerName = (player: PlayerId) => `Player ${player + 1}`;
export const isFieldFull = (field: FieldTiles) => Object.keys(field).length === SPACES.length;
export const activeMonsters = (player: PlayerState) =>
  (Object.keys(player.monsters) as MonsterId[]).filter((id) => player.monsters[id]!.status === 'active');
export const healthLeft = (player: PlayerState, id: MonsterId) =>
  getMonster(id).health - (player.monsters[id]?.damage ?? 0);

export function turnTile(tile: Tile, turns: Turns): Tile {
  let result = tile;
  for (let i = 0; i < turns; i++) result = rotateTile(result);
  return result;
}

export function newMatch(random: Random): Match {
  const newPlayer = (): PlayerState => {
    const deck = shuffle(buildDeck(), random);
    return {
      health: PLAYER_HEALTH, deck: deck.slice(OPENING_HAND), hand: deck.slice(0, OPENING_HAND), field: {}, monsters: {}
    };
  };
  return {
    round: 0, phase: 'opening', players: [newPlayer(), newPlayer()], pending: [null, null],
    choices: [], queue: [], winner: null, log: []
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
      return submit(match, action.player, applyMove(match.players[action.player], action.move), random);
    case 'choose-circle':
      requirePhase(match, 'choosing');
      return chooseCircle(match, action.circle, random);
    case 'attack':
      requirePhase(match, 'combat');
      return attack(match, action.target, random);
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
  return resolveCircles({ ...match, players: [drawTile(first), drawTile(second)], pending: [null, null] }, random);
}

function drawTile(player: PlayerState): PlayerState {
  if (isFieldFull(player.field)) return player;
  return { ...player, deck: player.deck.slice(1), hand: [...player.hand, ...player.deck.slice(0, 1)] };
}

// Summoning

/** Desummons monsters whose circle broke, then summons or moves monsters into matching circles. */
function resolveCircles(match: Match, random: Random): Match {
  const log = [...match.log];
  const choices: CircleChoice[] = [];
  const players = match.players.map((player, index) => {
    const owner = index as PlayerId;
    const circles = findCircles(player.field);
    const monsters: Partial<Record<MonsterId, MonsterState>> = { ...player.monsters };

    for (const id of activeMonsters(player)) {
      const state = monsters[id]!;
      if (circles.some((c) => c.monster === id && sameCircle(c, state.circle!))) continue;
      monsters[id] = { ...state, status: 'desummoned', circle: null };
      log.push(`${playerName(owner)}'s ${getMonster(id).name} is desummoned.`);
    }
    for (const id of new Set(circles.map((c) => c.monster))) {
      const status = monsters[id]?.status;
      if (status === 'active' || status === 'eliminated') continue;
      const options = circles.filter((c) => c.monster === id);
      if (options.length > 1) {
        choices.push({ player: owner, monster: id, circles: options });
      } else {
        monsters[id] = { status: 'active', damage: monsters[id]?.damage ?? 0, circle: options[0]! };
        log.push(`${playerName(owner)} summons ${getMonster(id).name}.`);
      }
    }
    return { ...player, monsters };
  }) as [PlayerState, PlayerState];

  const next: Match = { ...match, players, choices, log };
  return choices.length > 0 ? { ...next, phase: 'choosing' } : startCombat(next, random);
}

function chooseCircle(match: Match, circle: Circle, random: Random): Match {
  const [choice, ...choices] = match.choices;
  if (!choice?.circles.some((c) => sameCircle(c, circle))) throw new Error('Pick one of the matching circles');
  const { player, monster } = choice;
  const owner = match.players[player];
  const state: MonsterState = { status: 'active', damage: owner.monsters[monster]?.damage ?? 0, circle };
  const next: Match = {
    ...withPlayer(match, player, { ...owner, monsters: { ...owner.monsters, [monster]: state } }),
    choices,
    log: [...match.log, `${playerName(player)} summons ${getMonster(monster).name}.`]
  };
  return choices.length > 0 ? next : startCombat(next, random);
}

// Combat

const roll = (sides: 2 | 4, random: Random) => 1 + Math.floor(random() * sides);

function startCombat(match: Match, random: Random): Match {
  const round = match.round + 1;
  const actors = ([0, 1] as const).flatMap((player) =>
    activeMonsters(match.players[player]).map((monster): Actor => ({ player, monster }))
  );
  const queue = [5, 4, 3, 2, 1].flatMap((speed) =>
    breakTies(actors.filter((a) => getMonster(a.monster).speed === speed), random)
  );
  return nextTurn({ ...match, round, queue, phase: 'combat', log: [...match.log, `Round ${round} begins.`] });
}

/** Highest d4 goes first. Equal rolls are rolled again. */
function breakTies(tied: readonly Actor[], random: Random): Actor[] {
  if (tied.length < 2) return [...tied];
  const rolls = tied.map((actor) => ({ actor, value: roll(4, random) }));
  return [4, 3, 2, 1].flatMap((value) =>
    breakTies(rolls.filter((r) => r.value === value).map((r) => r.actor), random)
  );
}

/** The opponent can only be attacked directly when they have no active monsters. */
export function legalTargets(match: Match): Target[] {
  const actor = match.queue[0];
  if (match.phase !== 'combat' || !actor) return [];
  const monsters = activeMonsters(match.players[other(actor.player)]);
  return monsters.length > 0 ? monsters.map((id) => ({ kind: 'monster', id })) : [{ kind: 'player' }];
}

function attack(match: Match, target: Target, random: Random): Match {
  const isLegal = legalTargets(match).some(
    (t) => t.kind === target.kind && (t.kind === 'player' || (target.kind === 'monster' && t.id === target.id))
  );
  if (!isLegal) throw new Error('That target cannot be attacked');

  const [actor, ...queue] = match.queue as [Actor, ...Actor[]];
  const attacker = getMonster(actor.monster);
  const victim = other(actor.player);
  const defender = match.players[victim];
  const attackRoll = roll(4, random);
  const defenseRoll = roll(target.kind === 'player' ? 4 : 2, random);
  const defense = target.kind === 'player' ? PLAYER_DEFENSE : getMonster(target.id).defense;
  const damage = Math.max(0, attacker.attack + attackRoll - (defense + defenseRoll));
  const targetName = target.kind === 'player' ? playerName(victim) : `${playerName(victim)}'s ${getMonster(target.id).name}`;
  const log = [
    ...match.log,
    `${playerName(actor.player)}'s ${attacker.name} attacks ${targetName}: ` +
      `${attacker.attack} + ${attackRoll} against ${defense} + ${defenseRoll}, ${damage} damage.`
  ];

  if (target.kind === 'player') {
    const health = Math.max(0, defender.health - damage);
    const next = withPlayer({ ...match, queue }, victim, { ...defender, health });
    if (health > 0) return nextTurn({ ...next, log });
    return { ...next, queue: [], phase: 'over', winner: actor.player, log: [...log, `${playerName(actor.player)} wins!`] };
  }

  const before = defender.monsters[target.id]!;
  const total = Math.min(getMonster(target.id).health, before.damage + damage);
  const isEliminated = total === getMonster(target.id).health;
  const after: MonsterState = isEliminated
    ? { status: 'eliminated', damage: total, circle: null }
    : { ...before, damage: total };
  if (isEliminated) log.push(`${targetName} is eliminated.`);
  return nextTurn({
    ...withPlayer(match, victim, { ...defender, monsters: { ...defender.monsters, [target.id]: after } }),
    queue: queue.filter((a) => !(isEliminated && a.player === victim && a.monster === target.id)),
    log
  });
}

/** Ends the round once every monster has acted. */
function nextTurn(match: Match): Match {
  return match.queue.length > 0 ? match : { ...match, phase: 'placing' };
}

function withPlayer(match: Match, player: PlayerId, state: PlayerState): Match {
  const [first, second] = match.players;
  return { ...match, players: player === 0 ? [state, second] : [first, state] };
}
