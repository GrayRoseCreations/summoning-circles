import type { Element } from '../data/elements';
import type { Random } from '../rules/deck';

export type Level = 1 | 2 | 3 | 4;
export const LEVEL_NAMES: Record<Level, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard', 4: 'Expert' };

export interface Bot {
  element: Element | 'all';
  level: Level;
  /** One is picked at random when the bot joins a match. */
  names: readonly [string, string];
}

const NAMES: Record<Bot['element'], readonly (readonly [string, string])[]> = {
  fire: [['Blaze', 'Ember'], ['Tyler', 'Amber'], ['Greg', 'Ashley'], ['Rex', 'Scarlett']],
  water: [['Dylan', 'Misty'], ['Chase', 'Serena'], ['Kai', 'Marina'], ['Noah', 'Brooke']],
  earth: [['Stone', 'Gaia'], ['Cliff', 'Petra'], ['Hank', 'Ruth'], ['Brock', 'Donna']],
  air: [['Kyle', 'Zoe'], ['Ethan', 'Chloe'], ['Zane', 'Skylar'], ['Ace', 'Bree']],
  all: [['Sam', 'Alex'], ['Jordan', 'Taylor'], ['Morgan', 'Casey'], ['Victor', 'Victoria']]
};

/** 5 personalities with 4 levels each. */
export const BOTS: readonly Bot[] = (Object.keys(NAMES) as Bot['element'][]).flatMap((element) =>
  NAMES[element].map((names, i): Bot => ({ element, level: (i + 1) as Level, names }))
);

export const pickOne = <T,>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)]!;
