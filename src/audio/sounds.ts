import { canPlay, note, rush, tune } from './engine';

const SOUNDS = {
  tap: () => note(660, 520, 0, 0.05, 0.12),
  /** A stone tile set down. */
  tile: () => { rush(1600, 400, 0, 0.06, 0.5); note(220, 110, 0, 0.09, 0.3, 'triangle'); },
  round: () => { note(147, 147, 0, 0.5, 0.3, 'triangle'); tune([294, 440], 0.12, 0.25, 0.18); },
  summon: () => { note(110, 440, 0, 0.45, 0.2, 'sawtooth'); tune([587, 880, 1175], 0.08, 0.3, 0.16, 'sine', 0.3); rush(400, 3000, 0, 0.45, 0.25); },
  desummon: () => { note(660, 165, 0, 0.4, 0.2, 'sine'); rush(2500, 400, 0, 0.35, 0.2); },
  hit: () => { rush(1100, 150, 0, 0.18, 0.7); note(300, 90, 0.01, 0.2, 0.28); },
  blocked: () => { note(1200, 1100, 0, 0.12, 0.14); note(1750, 1700, 0, 0.15, 0.09); },
  playerHit: () => { rush(700, 90, 0, 0.4, 0.9); note(220, 55, 0, 0.4, 0.35, 'sawtooth'); },
  eliminated: () => { rush(1500, 90, 0, 0.5, 0.7); tune([330, 262, 208, 165], 0.1, 0.16, 0.24, 'square', 0.05); },
  heal: () => tune([784, 988, 1175], 0.07, 0.2, 0.16, 'sine'),
  stun: () => [0, 0.09, 0.18].forEach((at) => note(1300, 700, at, 0.08, 0.14)),
  shift: () => { rush(500, 1500, 0, 0.22, 0.4); note(330, 494, 0.05, 0.18, 0.2, 'triangle'); },
  lock: () => { note(500, 500, 0, 0.05, 0.25); note(330, 330, 0.09, 0.16, 0.3); rush(2500, 1000, 0.09, 0.06, 0.4); },
  victory: () => { tune([587, 740, 880, 1175], 0.12, 0.16, 0.25); tune([880, 1175, 1480], 0.12, 0.3, 0.22, 'square', 0.56); tune([294, 370, 440], 0.24, 0.3, 0.25, 'triangle'); },
  defeat: () => { tune([440, 415, 392], 0.24, 0.22, 0.2, 'sawtooth'); note(349, 262, 0.72, 0.7, 0.2, 'sawtooth'); },
  clock: () => note(1000, 1000, 0, 0.04, 0.16)
};
export type Sounds = typeof SOUNDS;

export function play<K extends keyof Sounds>(name: K, ...args: Parameters<Sounds[K]>): void {
  if (canPlay()) (SOUNDS[name] as (...values: unknown[]) => void)(...args);
}
