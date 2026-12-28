import type { Element } from './elements';

export type AbilityId =
  | 'boost-attack' | 'boost-health' | 'boost-defense' | 'boost-speed'
  | 'multi-target' | 'ignore-defender' | 'rebirth' | 'sweeping-hit'
  | 'stun' | 'discard-replace' | 'reflect' | 'defend'
  | 'lock' | 'attack-again' | 'swap' | 'spin';

interface MonsterData {
  id: string;
  name: string;
  /** Element on two of the circle's arcs. */
  main: Element;
  /** Element on the third arc. */
  second: Element;
  attack: number;
  defense: number;
  health: number;
  speed: number;
  ability: { id: AbilityId; name: string; text: string };
  /** Bot ranking from 1 (weakest) to 16 (strongest), used until live values load. Shown on the sheet as .01 to .16. */
  startingRank: number;
}

/** All 16 monsters, in the order of the design document's summoning table. */
export const MONSTERS = [
  {
    id: 'fire-elemental', name: 'Fire Elemental', main: 'fire', second: 'fire',
    attack: 5, defense: 1, health: 2, speed: 2, startingRank: 14,
    ability: { id: 'boost-attack', name: 'Boost Attack', text: 'Connected allies get +1 Attack.' }
  },
  {
    id: 'salamander', name: 'Salamander', main: 'fire', second: 'water',
    attack: 4, defense: 1, health: 3, speed: 2, startingRank: 7,
    ability: { id: 'multi-target', name: 'Multi-target', text: 'Attacks 2 targets of your choice. With only 1 monster to attack, it rolls a d2 after each hit and keeps attacking until it rolls a 1.' }
  },
  {
    id: 'magma-titan', name: 'Magma Titan', main: 'fire', second: 'earth',
    attack: 4, defense: 2, health: 3, speed: 1, startingRank: 2,
    ability: { id: 'ignore-defender', name: 'Ignore Defender', text: "Can target any monster, even while Mud Golem is defending. The target's Defense still applies." }
  },
  {
    id: 'phoenix', name: 'Phoenix', main: 'fire', second: 'air',
    attack: 4, defense: 1, health: 2, speed: 3, startingRank: 13,
    ability: { id: 'rebirth', name: 'Rebirth', text: 'Returns at the end of the round if its circle is intact, with 1 less max Health each time. Gone for good at 0.' }
  },
  {
    id: 'steam-hydra', name: 'Steam Hydra', main: 'water', second: 'fire',
    attack: 2, defense: 1, health: 5, speed: 2, startingRank: 1,
    ability: { id: 'sweeping-hit', name: 'Sweeping Hit', text: 'Attacks every opposing monster, even past Mud Golem. Takes no reflected damage.' }
  },
  {
    id: 'water-elemental', name: 'Water Elemental', main: 'water', second: 'water',
    attack: 1, defense: 1, health: 6, speed: 2, startingRank: 5,
    ability: { id: 'boost-health', name: 'Boost Health', text: 'Connected allies get +1 max Health and heal 1 each round. Heals itself 2 each round.' }
  },
  {
    id: 'bog-titan', name: 'Bog Titan', main: 'water', second: 'earth',
    attack: 2, defense: 2, health: 5, speed: 1, startingRank: 10,
    ability: { id: 'stun', name: 'Stun', text: 'The monster it attacks skips its next 2 turns.' }
  },
  {
    id: 'tempest-siren', name: 'Tempest Siren', main: 'water', second: 'air',
    attack: 2, defense: 2, health: 3, speed: 3, startingRank: 6,
    ability: { id: 'discard-replace', name: 'Discard and Replace', text: "Pick a played tile on either field. Its owner replaces it with a tile from hand, then takes the old tile back." }
  },
  {
    id: 'obsidian-behemoth', name: 'Obsidian Behemoth', main: 'earth', second: 'fire',
    attack: 3, defense: 3, health: 2, speed: 2, startingRank: 4,
    ability: { id: 'reflect', name: 'Reflect Damage', text: 'Attackers take the same damage they deal to it. It still takes the damage too.' }
  },
  {
    id: 'mud-golem', name: 'Mud Golem', main: 'earth', second: 'water',
    attack: 1, defense: 3, health: 4, speed: 2, startingRank: 16,
    ability: { id: 'defend', name: 'Defend', text: 'Must be targeted before your other monsters. Magma Titan and Steam Hydra get past it.' }
  },
  {
    id: 'earth-elemental', name: 'Earth Elemental', main: 'earth', second: 'earth',
    attack: 2, defense: 4, health: 3, speed: 1, startingRank: 15,
    ability: { id: 'boost-defense', name: 'Boost Defense', text: 'Connected allies get +1 Defense and roll a d4 to defend instead of a d2.' }
  },
  {
    id: 'griffin', name: 'Griffin', main: 'earth', second: 'air',
    attack: 2, defense: 3, health: 3, speed: 2, startingRank: 8,
    ability: { id: 'lock', name: 'Lock', text: 'Locks any 3 connected tiles on either field. They cannot be spun, swapped or replaced until its next turn, or until it leaves the field.' }
  },
  {
    id: 'fiery-sylph', name: 'Fiery Sylph', main: 'air', second: 'fire',
    attack: 3, defense: 1, health: 2, speed: 4, startingRank: 12,
    ability: { id: 'attack-again', name: 'Attack Again', text: 'After each attack, roll a d2. Keeps attacking until it rolls a 1.' }
  },
  {
    id: 'cloud-serpent', name: 'Cloud Serpent', main: 'air', second: 'water',
    attack: 1, defense: 1, health: 4, speed: 4, startingRank: 9,
    ability: { id: 'swap', name: 'Swap', text: "Swaps two tiles on one player's field. They keep their orientation." }
  },
  {
    id: 'harpy', name: 'Harpy', main: 'air', second: 'earth',
    attack: 2, defense: 1, health: 3, speed: 4, startingRank: 3,
    ability: { id: 'spin', name: 'Spin', text: 'Spins a played tile 1/3 turn in the direction you choose.' }
  },
  {
    id: 'air-elemental', name: 'Air Elemental', main: 'air', second: 'air',
    attack: 2, defense: 1, health: 2, speed: 5, startingRank: 11,
    ability: { id: 'boost-speed', name: 'Boost Speed', text: 'Connected allies get +1 Speed.' }
  }
] as const satisfies readonly MonsterData[];

export type MonsterId = (typeof MONSTERS)[number]['id'];
export type Monster = MonsterData & { id: MonsterId };

const byId = new Map<MonsterId, Monster>(MONSTERS.map((m) => [m.id, m]));

export function getMonster(id: MonsterId): Monster {
  return byId.get(id)!;
}

/** The monster summoned by two arcs of `main` and one of `second`. */
export function monsterFor(main: Element, second: Element): Monster {
  return MONSTERS.find((m) => m.main === main && m.second === second)!;
}
