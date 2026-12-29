import type { Sounds } from '../audio/sounds';
import type { MonsterId } from '../data/monsters';
import type { Match, PlayerId } from '../rules/state';

type Cue = Exclude<keyof Sounds, 'tap' | 'clock'>;
const ORDER: readonly Cue[] = ['shift', 'lock', 'tile', 'hit', 'blocked', 'playerHit', 'stun', 'eliminated', 'desummon', 'heal', 'round', 'summon'];

/** The sounds for everything that changed between two moments of a match, in the order they should play. */
export function cuesBetween(before: Match, after: Match, controls: readonly PlayerId[]): Cue[] {
  const cues = new Set<Cue>();
  // A new match has started.
  if (after.round < before.round) return ['round'];
  if (after.phase === 'over' && before.phase !== 'over') {
    return ['playerHit', controls.length === 1 && controls[0] !== after.winner ? 'defeat' : 'victory'];
  }
  if (after.round > before.round) cues.add('round');
  after.players.forEach((player, i) => {
    const old = before.players[i]!;
    if (player.health < old.health) cues.add('playerHit');
    if (player.field !== old.field && JSON.stringify(player.field) !== JSON.stringify(old.field)) cues.add(before.phase === 'ability' ? 'shift' : 'tile');
    for (const [id, now] of Object.entries(player.monsters) as [MonsterId, NonNullable<(typeof player.monsters)[MonsterId]>][]) {
      const was = old.monsters[id];
      if (now.status === 'active' && was?.status !== 'active') cues.add('summon');
      if (was?.status !== 'active') continue;
      if (now.status === 'eliminated') cues.add('eliminated');
      else if (now.status === 'desummoned') cues.add('desummon');
      else if (now.damage > was.damage) cues.add('hit');
      else if (now.damage < was.damage) cues.add('heal');
      if (now.stun > was.stun) cues.add('stun');
      if (now.lock && JSON.stringify(now.lock) !== JSON.stringify(was.lock)) cues.add('lock');
    }
  });
  const attacked = before.phase === 'combat' && after.log.length > before.log.length;
  if (attacked && !['hit', 'playerHit', 'eliminated'].some((cue) => cues.has(cue as Cue))) cues.add('blocked');
  return ORDER.filter((cue) => cues.has(cue));
}
