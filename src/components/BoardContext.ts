import { createContext, useContext } from 'react';
import type { PlayerId } from '../rules/state';

/** Things every match screen shows the same way, whoever is playing and wherever the match runs. */
export interface BoardSettings {
  /** Extra text for each player, such as a bot's personality. */
  descriptions: readonly [string, string];
  /** The player whose field is nearest, except while the other plans on the same device. */
  viewer: PlayerId;
  exit: { label: string; run: () => void };
  /** Online matches only. */
  secondsLeft?: number | null;
  notice?: string;
}

export const BoardContext = createContext<BoardSettings | null>(null);

export function useBoardSettings(): BoardSettings {
  const settings = useContext(BoardContext);
  if (!settings) throw new Error('A match needs board settings');
  return settings;
}
