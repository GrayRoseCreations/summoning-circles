import { useEffect, useRef, useState } from 'react';
import { play } from '../audio/sounds';
import { actingPlayers } from '../bots/decide';
import { decisionKey } from '../net/view';
import type { Match, PlayerId } from '../rules/state';

export const TURN_SECONDS = 60;

/** Seconds left for the people deciding now, or null when only bots are. Calls `onExpire` for each of them at zero. */
export function useTurnTimer(match: Match, isPerson: (player: PlayerId) => boolean, onExpire?: (player: PlayerId) => void): number | null {
  const key = decisionKey(match);
  const people = actingPlayers(match).filter(isPerson);
  const [secondsLeft, setSecondsLeft] = useState(TURN_SECONDS);
  const expire = useRef(() => {});
  expire.current = () => people.forEach((player) => onExpire?.(player));

  useEffect(() => {
    const deadline = Date.now() + TURN_SECONDS * 1000;
    setSecondsLeft(TURN_SECONDS);
    let last = TURN_SECONDS;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left !== last && left > 0 && left <= 5) play('clock');
      last = left;
      if (left > 0) return;
      clearInterval(timer);
      expire.current();
    }, 500);
    return () => clearInterval(timer);
  }, [key]);

  return people.length > 0 ? secondsLeft : null;
}
