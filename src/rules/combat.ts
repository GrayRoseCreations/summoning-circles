import type { MonsterId } from '../data/monsters';
import { getMonster } from '../data/monsters';
import type { Random } from './deck';
import {
  activeMonsters, healthLeft, isActive, monsterName, other, statsOf, withLog, withMonster, withPlayer,
  type Actor, type Match
} from './state';
import { desummonBroken, summonMonsters } from './summoning';

export const PLAYER_DEFENSE = 1;
const STUN_TURNS = 2;
/** Monsters that change or lock tiles after attacking. */
const TILE_ABILITIES: readonly MonsterId[] = ['tempest-siren', 'griffin', 'cloud-serpent', 'harpy'];

export type Target = { kind: 'monster'; id: MonsterId } | { kind: 'player' };

const roll = (sides: 2 | 4, random: Random) => 1 + Math.floor(random() * sides);

/** Summons everything that can be summoned, then moves on, unless a player has to pick a circle first. */
export function summonThen(match: Match, afterChoices: Match['afterChoices'], random: Random): Match {
  return continueAfterChoices({ ...summonMonsters(match), afterChoices }, random);
}

export function continueAfterChoices(match: Match, random: Random): Match {
  if (match.choices.length > 0) return { ...match, phase: 'choosing' };
  return match.afterChoices === 'combat' ? startRound(match, random) : { ...match, phase: 'placing' };
}

function startRound(match: Match, random: Random): Match {
  const round = match.round + 1;
  const actors = ([0, 1] as const).flatMap((player) =>
    activeMonsters(match.players[player]).map((monster): Actor => ({ player, monster }))
  );
  const speed = (a: Actor) => statsOf(match.players[a.player], a.monster).speed;
  const queue = [6, 5, 4, 3, 2, 1].flatMap((value) => breakTies(actors.filter((a) => speed(a) === value), random));
  return startTurn(withLog({ ...match, round, queue }, `Round ${round} begins.`), random);
}

/** Highest d4 goes first. Equal rolls are rolled again. */
function breakTies(tied: readonly Actor[], random: Random): Actor[] {
  if (tied.length < 2) return [...tied];
  const rolls = tied.map((actor) => ({ actor, value: roll(4, random) }));
  return [4, 3, 2, 1].flatMap((value) =>
    breakTies(rolls.filter((r) => r.value === value).map((r) => r.actor), random)
  );
}

function startTurn(match: Match, random: Random): Match {
  const actor = match.queue[0];
  if (!actor) return endRound(match, random);
  let next = match;
  if (actor.monster === 'griffin') next = withMonster(next, actor, { lock: null });
  const { stun } = next.players[actor.player].monsters[actor.monster]!;
  if (stun === 0) return { ...next, phase: 'combat' };
  next = withLog(withMonster(next, actor, { stun: stun - 1 }), `${monsterName(match, actor)} is stunned and skips its turn.`);
  return endTurn(next, random);
}

export function endTurn(match: Match, random: Random): Match {
  const queue = match.queue.slice(1);
  return startTurn(desummonBroken({ ...match, queue }, queue), random);
}

function endRound(match: Match, random: Random): Match {
  let next = match;
  for (const player of [0, 1] as const) {
    const state = match.players[player];
    for (const monster of activeMonsters(state)) {
      const { heal, maxHealth } = statsOf(state, monster);
      const health = healthLeft(state, monster);
      const healed = Math.min(heal, maxHealth - health);
      if (healed <= 0) continue;
      next = withMonster(next, { player, monster }, { damage: maxHealth - health - healed });
      next = withLog(next, `${monsterName(match, { player, monster })} heals ${healed}.`);
    }
  }
  return summonThen(next, 'placing', random);
}

/** Who the acting monster may attack, and how many of them it hits. */
export function attackOptions(match: Match): { targets: Target[]; hits: number } {
  const actor = match.queue[0];
  if (match.phase !== 'combat' || !actor) return { targets: [], hits: 0 };
  const enemy = match.players[other(actor.player)];
  const monsters = activeMonsters(enemy);
  if (monsters.length === 0) return { targets: [{ kind: 'player' }], hits: 1 };

  const hitsAll = actor.monster === 'steam-hydra';
  const mustHitGolem = isActive(enemy, 'mud-golem') && !hitsAll && actor.monster !== 'magma-titan';
  const ids: MonsterId[] = mustHitGolem ? ['mud-golem'] : monsters;
  const hits = hitsAll ? ids.length : actor.monster === 'salamander' ? Math.min(2, ids.length) : 1;
  return { targets: ids.map((id) => ({ kind: 'monster', id })), hits };
}

export function attack(match: Match, targets: readonly Target[], random: Random): Match {
  const { targets: legal, hits } = attackOptions(match);
  const key = (t: Target) => (t.kind === 'player' ? 'player' : t.id);
  const picked = new Set(targets.map(key));
  if (targets.length !== hits || picked.size !== hits || targets.some((t) => !legal.some((l) => key(l) === key(t)))) {
    throw new Error('Those targets cannot be attacked');
  }

  const actor = match.queue[0]!;
  let next = match;
  let reflected = 0;
  for (const target of targets) {
    if (target.kind === 'player') {
      next = hitPlayer(next, actor, random);
      if (next.phase === 'over') return next;
    } else {
      const victim: Actor = { player: other(actor.player), monster: target.id };
      const hit = hitMonster(next, actor, victim, random);
      next = hit.match;
      if (target.id === 'obsidian-behemoth' && actor.monster !== 'steam-hydra') reflected = hit.damage;
    }
  }
  if (reflected > 0) {
    next = withLog(next, `${monsterName(match, actor)} takes ${reflected} reflected damage.`);
    next = dealDamage(next, actor, reflected);
  }
  return afterAttack(next, actor, targets, random);
}

function hitPlayer(match: Match, actor: Actor, random: Random): Match {
  const victim = other(actor.player);
  const hit = rollDamage(match, actor, PLAYER_DEFENSE, 4, match.names[victim], random);
  const health = Math.max(0, match.players[victim].health - hit.damage);
  const next = withPlayer(hit.match, victim, { health });
  if (health > 0) return next;
  return withLog({ ...next, queue: [], phase: 'over', winner: actor.player }, `${match.names[actor.player]} wins!`);
}

function hitMonster(match: Match, actor: Actor, victim: Actor, random: Random) {
  const { defense, defenseDie } = statsOf(match.players[victim.player], victim.monster);
  const hit = rollDamage(match, actor, defense, defenseDie, monsterName(match, victim), random);
  let next = dealDamage(hit.match, victim, hit.damage);
  if (actor.monster === 'bog-titan' && isActive(next.players[victim.player], victim.monster)) {
    next = withLog(withMonster(next, victim, { stun: STUN_TURNS }), `${monsterName(match, victim)} is stunned for ${STUN_TURNS} turns.`);
  }
  return { match: next, damage: hit.damage };
}

function rollDamage(match: Match, actor: Actor, defense: number, die: 2 | 4, targetName: string, random: Random) {
  const { attack: strength } = statsOf(match.players[actor.player], actor.monster);
  const attackRoll = roll(4, random);
  const defenseRoll = roll(die, random);
  const damage = Math.max(0, strength + attackRoll - (defense + defenseRoll));
  const line = `${monsterName(match, actor)} attacks ${targetName}: ` +
    `${strength} + ${attackRoll} against ${defense} + ${defenseRoll}, ${damage} damage.`;
  return { match: withLog(match, line), damage };
}

function dealDamage(match: Match, victim: Actor, damage: number): Match {
  const player = match.players[victim.player];
  const { maxHealth } = statsOf(player, victim.monster);
  const health = healthLeft(player, victim.monster) - damage;
  if (health > 0) return withMonster(match, victim, { damage: maxHealth - health });
  const next = withMonster(match, victim, { status: 'eliminated', damage: maxHealth, circle: null, stun: 0, lock: null });
  // The acting monster stays first in the queue until its turn ends.
  const [acting, ...waiting] = match.queue;
  const queue = [acting!, ...waiting.filter((a) => a.player !== victim.player || a.monster !== victim.monster)];
  return withLog({ ...next, queue }, `${monsterName(match, victim)} is eliminated.`);
}

function afterAttack(match: Match, actor: Actor, targets: readonly Target[], random: Random): Match {
  if (!isActive(match.players[actor.player], actor.monster)) return endTurn(match, random);
  // Salamander with only one monster to hit keeps attacking it, like Fiery Sylph.
  const [only] = targets;
  const repeatsOnOne = actor.monster === 'salamander' && targets.length === 1 &&
    only!.kind === 'monster' && isActive(match.players[other(actor.player)], only!.id);
  if (actor.monster === 'fiery-sylph' || repeatsOnOne) {
    const value = roll(2, random);
    const again = value === 2;
    const next = withLog(match, `${getMonster(actor.monster).name} rolls a ${value} and ${again ? 'attacks again' : 'stops'}.`);
    return again ? next : endTurn(next, random);
  }
  if (TILE_ABILITIES.includes(actor.monster)) return { ...match, phase: 'ability' };
  return endTurn(match, random);
}
