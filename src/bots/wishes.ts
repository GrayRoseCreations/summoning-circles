import { MONSTERS, type MonsterId } from '../data/monsters';
import { shuffle, type Random } from '../rules/deck';
import { activeMonsters, canSummon, healthLeft, other, statsOf, type Match, type PlayerId, type PlayerState } from '../rules/state';
import type { Bot } from './roster';

/** How strong each monster is, from 1 (weakest) to 16. */
export type MonsterValues = Readonly<Record<MonsterId, number>>;
export const STARTING_VALUES = Object.fromEntries(MONSTERS.map((m) => [m.id, m.startingRank])) as MonsterValues;

export const DISRUPTORS: readonly MonsterId[] = ['harpy', 'cloud-serpent', 'tempest-siren'];
export const ELEMENTALS: readonly MonsterId[] = ['fire-elemental', 'water-elemental', 'earth-elemental', 'air-elemental'];
const GLASS_CANNONS: readonly MonsterId[] = ['fire-elemental', 'fiery-sylph', 'salamander'];

/** Active monsters, strongest first. */
export const strongestFirst = (player: PlayerState, values: MonsterValues) =>
  activeMonsters(player).sort((a, b) => values[b] - values[a]);

/** The monsters a bot would like to summon next, best first. Leaves out any that cannot be summoned. */
export function wishList(match: Match, player: PlayerId, bot: Bot, values: MonsterValues, random: Random): MonsterId[] {
  const me = match.players[player];
  const ranked = MONSTERS.filter((m) => canSummon(me, m.id)).sort((a, b) => values[b.id] - values[a.id]);
  const all = ranked.map((m) => m.id);
  const own = bot.element === 'all' ? all : ranked.filter((m) => m.main === bot.element).map((m) => m.id);
  const mixed = (ids: readonly MonsterId[]) => shuffle(ids, random);

  let order: MonsterId[];
  if (bot.level === 1) {
    order = [...mixed(own), ...mixed(all)];
  } else {
    const counters = counterPicks(match, player, bot, values);
    if (bot.level === 2) {
      order = [...mixed(own.slice(0, 2)), ...counters, ...mixed(own), ...mixed(all.slice(0, 2)), ...mixed(all)];
    } else {
      const auras = bot.level === 4 && hasCluster(me) ? all.filter((id) => ELEMENTALS.includes(id)) : [];
      order = [...own.slice(0, 2), ...counters, ...auras, ...all];
    }
  }
  return [...new Set(order)].filter((id) => all.includes(id));
}

/** Monsters that answer what is on the field right now, in the design document's tie-break order. */
function counterPicks(match: Match, player: PlayerId, bot: Bot, values: MonsterValues): MonsterId[] {
  const me = match.players[player];
  const enemy = match.players[other(player)];
  const mine = activeMonsters(me);
  const theirs = activeMonsters(enemy);
  const isFacing = (ids: readonly MonsterId[]) => theirs.some((id) => ids.includes(id));

  const picks: MonsterId[] = [];
  if (theirs.length >= 4) picks.push('steam-hydra');
  if (theirs.includes('mud-golem')) picks.push('magma-titan');
  if (mine.some((id) => (GLASS_CANNONS.includes(id) || id === 'phoenix') && healthLeft(me, id) <= 2)) picks.push('mud-golem');
  if (isFacing(DISRUPTORS) && mine.some((id) => healthLeft(me, id) > 1)) picks.push('griffin');
  if (theirs.length === 3) picks.push('steam-hydra');
  if (isFacing(GLASS_CANNONS)) picks.push('obsidian-behemoth');
  const carry = strongestFirst(enemy, values)[0];
  if (bot.level >= 3 && carry && !canEliminate(me, enemy, carry)) picks.push('bog-titan');
  return picks;
}

/** Whether all of a player's monsters together could eliminate the target with their best rolls. */
function canEliminate(me: PlayerState, enemy: PlayerState, target: MonsterId): boolean {
  const { defense } = statsOf(enemy, target);
  const best = activeMonsters(me).reduce((sum, id) => sum + Math.max(0, statsOf(me, id).attack + 4 - (defense + 1)), 0);
  return best >= healthLeft(enemy, target);
}

/** Two or more monsters whose circles share a tile. */
function hasCluster(player: PlayerState): boolean {
  const tiles = activeMonsters(player).flatMap((id) => player.monsters[id]!.circle!.tiles);
  return new Set(tiles).size < tiles.length;
}
