import { useEffect, useRef } from 'react';
import { play } from '../audio/sounds';
import type { Match, PlayerId } from '../rules/state';
import { cuesBetween } from './matchSounds';

const GAP = 230;

/** Plays the sounds for each change in the match, one after another. */
export function useMatchSounds(match: Match, controls: readonly PlayerId[]): void {
  const last = useRef(match);
  const freeAt = useRef(0);
  useEffect(() => {
    const cues = cuesBetween(last.current, match, controls);
    last.current = match;
    for (const cue of cues) {
      const at = Math.max(Date.now(), freeAt.current);
      freeAt.current = at + GAP;
      setTimeout(() => play(cue), at - Date.now());
    }
  }, [match]);
}
