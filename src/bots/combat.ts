import { areConnected, areTouching } from '../board/geometry';
import type { MonsterId } from '../data/monsters';
import { findCircles, type Circle } from '../rules/circles';
import { attackOptions, type Target } from '../rules/combat';
import { shuffle, type Random } from '../rules/deck';
import {
  activeMonsters, canReturn, healthLeft, isActive, other, statsOf, turnTile, type Match, type PlayerId, type Turns
} from '../rules/state';
import { canTarget, type TileAbility } from '../rules/tileAbilities';
import { fieldScorer } from './placement';
import { pickOne, type Bot } from './roster';
import { DISRUPTORS, strongestFirst, type MonsterValues } from './wishes';

interface Outcome { kill: number; damage: number; selfKill: number }

/** Works out an attack over every roll of both dice. */
function predict(match: Match, target: MonsterId): Outcome {
  const { player, monster } = match.queue[0]!;
  const [me, enemy] = [match.players[player], match.players[other(player)]];
  const { attack } = statsOf(me, monster);
  const { defense, defenseDie } = statsOf(enemy, target);
  const health = healthLeft(enemy, target);
  const reflects = target === 'obsidian-behemoth' && monster !== 'steam-hydra';
  const rolls = 4 * defenseDie;
  const result: Outcome = { kill: 0, damage: 0, selfKill: 0 };
  for (let a = 1; a <= 4; a++) for (let d = 1; d <= defenseDie; d++) {
    const damage = Math.max(0, attack + a - (defense + d));
    if (damage >= health) result.kill += 1 / rolls;
    result.damage += Math.min(damage, health) / rolls;
    if (reflects && damage >= healthLeft(me, monster)) result.selfKill += 1 / rolls;
  }
  return result;
}

export function chooseTargets(match: Match, bot: Bot, values: MonsterValues, random: Random): Target[] {
  const { targets, hits } = attackOptions(match);
  if (hits === targets.length) return targets;
  const rated = shuffle(targets, random).map((target) => ({
    target, score: target.kind === 'player' || bot.level === 1 ? 0 : rateTarget(match, target.id, bot, values)
  }));
  return rated.sort((a, b) => b.score - a.score).slice(0, hits).map((r) => r.target);
}

function rateTarget(match: Match, target: MonsterId, bot: Bot, values: MonsterValues): number {
  const { player, monster } = match.queue[0]!;
  const [me, enemy] = [match.players[player], match.players[other(player)]];
  const { kill, damage, selfKill } = predict(match, target);
  const progress = damage / healthLeft(enemy, target);
  const isGolemAround = isActive(enemy, 'mud-golem');
  // Magma Titan can reach past Mud Golem, so it looks for something softer.
  const golemFactor = monster === 'magma-titan' && target === 'mud-golem' ? 0.5 : 1;
  if (bot.level === 2) return (10 * kill + progress) * golemFactor;

  // Danger counts, but an easy elimination is still worth taking over a tough one.
  const danger = values[target] + 8;
  let score = danger * (kill + 0.3 * progress) * golemFactor;
  if (target === 'phoenix') score *= canReturn(enemy, 'phoenix') ? 0.5 : 3;
  if (monster === 'magma-titan' && isGolemAround && DISRUPTORS.includes(target)) score += 10;

  const isWaiting = match.queue.some((a) => a.player !== player && a.monster === target);
  if (monster === 'bog-titan') {
    if (enemy.monsters[target]!.stun > 0) score *= 0.3;
    else score += values[target] * 0.4 + (DISRUPTORS.includes(target) ? 3 : 0) + (isWaiting ? 2 : 0);
  }
  // Expert: stopping a monster that has not acted yet also cancels its attack.
  if (bot.level === 4 && isWaiting) score *= 1.25;

  // Reflected damage is fine for a Phoenix that can still come back.
  const isSafe = monster === 'phoenix' && me.monsters.phoenix!.rebirths === 0;
  if (!isSafe) score -= selfKill * values[monster] * (monster === 'fiery-sylph' ? 1.5 : 1);
  return score;
}

/** What a monster with a tile ability does after attacking. */
export function chooseAbility(match: Match, bot: Bot, values: MonsterValues, random: Random): TileAbility {
  const { player, monster } = match.queue[0]!;
  if (monster === 'griffin') return chooseLock(match, player, bot, values, random);
  const enemy = other(player);
  const options = shuffle(disruptions(match, enemy, monster), random);
  if (options.length === 0) return { kind: 'skip' };
  if (bot.level === 1) return options[0]!.ability;

  const circles = findCircles(match.players[enemy].field);
  const unlocked = strongestFirst(match.players[enemy], values)
    .filter((id) => match.players[enemy].monsters[id]!.circle!.tiles.some((space) => canTarget(match, enemy, space)));
  if (unlocked.length === 0) return bot.level === 4 ? improveOwnField(match, player, bot, values, random) : { kind: 'skip' };

  const target = bot.level === 2 ? pickOne(unlocked.slice(0, 2), random) : unlocked[0]!;
  const targetTiles = match.players[enemy].monsters[target]!.circle!.tiles;
  const aimed = options.filter((o) => o.spaces.some((space) => targetTiles.includes(space)));
  const rate = (option: Disruption) => (bot.level === 4 && option.field
    // Expert: leave the opponent with the weakest monsters.
    ? -fieldValue(match, enemy, option.field, values)
    : touchedMonsters(match, enemy, circles, option.spaces));
  return aimed.map((option) => ({ option, score: rate(option) })).sort((a, b) => b.score - a.score)[0]!.option.ability;
}

interface Disruption {
  ability: TileAbility;
  spaces: readonly string[];
  /** The field afterwards. Unknown for Tempest Siren, since the owner picks the new tile. */
  field?: Match['players'][0]['field'];
}

/** Every legal use of Harpy, Cloud Serpent or Tempest Siren on one field. */
function disruptions(match: Match, player: PlayerId, monster: MonsterId): Disruption[] {
  const { field } = match.players[player];
  const spaces = Object.keys(field).filter((space) => canTarget(match, player, space));
  if (monster === 'tempest-siren') {
    return spaces.map((space) => ({ ability: { kind: 'discard', player, space }, spaces: [space] }));
  }
  if (monster === 'harpy') {
    return spaces.flatMap((space) => ([1, 2] as const).map((turns): Disruption => ({
      ability: { kind: 'spin', player, space, turns }, spaces: [space], field: { ...field, [space]: turnTile(field[space]!, turns) }
    })));
  }
  return spaces.flatMap((a, i) => spaces.slice(i + 1).map((b): Disruption => ({
    ability: { kind: 'swap', player, spaces: [a, b] }, spaces: [a, b], field: { ...field, [a]: field[b]!, [b]: field[a]! }
  })));
}

/** Total value of the monsters a field would hold. */
function fieldValue(match: Match, player: PlayerId, field: Match['players'][0]['field'], values: MonsterValues): number {
  const owner = match.players[player];
  const ids = new Set(findCircles(field).map((c) => c.monster));
  return [...ids].reduce((sum, id) => {
    const isGone = owner.monsters[id]?.status === 'eliminated' && !canReturn(owner, id);
    return isGone ? sum : sum + values[id] + 4;
  }, 0);
}

function touchedMonsters(match: Match, player: PlayerId, circles: readonly Circle[], spaces: readonly string[]): number {
  return circles.filter((c) => isActive(match.players[player], c.monster) && c.tiles.some((tile) => spaces.includes(tile))).length;
}

/** With nothing to break, an Expert turns the ability on its own field if that summons something better. */
function improveOwnField(match: Match, player: PlayerId, bot: Bot, values: MonsterValues, random: Random): TileAbility {
  const score = fieldScorer(match, player, bot, values, random);
  const now = score(match.players[player].field);
  const best = disruptions(match, player, match.queue[0]!.monster)
    .filter((o) => o.field)
    .map((o) => ({ ability: o.ability, score: score(o.field!) }))
    .sort((a, b) => b.score - a.score)[0];
  return best && best.score > now + 20 ? best.ability : { kind: 'skip' };
}

function chooseLock(match: Match, player: PlayerId, bot: Bot, values: MonsterValues, random: Random): TileAbility {
  const me = match.players[player];
  const isFree = (space: string) => canTarget(match, player, space);
  if (bot.level === 1) {
    const spaces = shuffle(Object.keys(me.field).filter(isFree), random);
    for (const a of spaces) {
      const [b, c] = spaces.filter((space) => areTouching(a, space));
      if (b && c && areConnected([a, b, c])) return { kind: 'lock', player, spaces: [a, b, c] };
    }
    return { kind: 'skip' };
  }
  const guarded = strongestFirst(me, values).filter((id) => me.monsters[id]!.circle!.tiles.every(isFree));
  const isThreatened = activeMonsters(match.players[other(player)]).some((id) => DISRUPTORS.includes(id));
  // Expert: guard the monster the opponent would most like to break.
  const atRisk = bot.level === 4 && isThreatened
    ? guarded.find((id) => id === 'mud-golem') ?? guarded.find((id) => id === 'phoenix')
    : undefined;
  const id = atRisk ?? guarded[0];
  return id ? { kind: 'lock', player, spaces: me.monsters[id]!.circle!.tiles } : { kind: 'skip' };
}

/** The bot's answer to Tempest Siren: the hand tile and turn that leave its field best. */
export function chooseReplacement(match: Match, bot: Bot, values: MonsterValues, random: Random): { hand: number; turns: Turns } {
  const { player, space } = match.replacing!;
  const { field, hand } = match.players[player];
  const score = fieldScorer(match, player, bot, values, random);
  const options = hand.flatMap((tile, i) => ([0, 1, 2] as const).map((turns) => ({
    hand: i, turns, score: score({ ...field, [space]: turnTile(tile, turns) })
  })));
  return shuffle(options, random).sort((a, b) => b.score - a.score)[0]!;
}
