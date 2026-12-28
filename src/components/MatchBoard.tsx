import type { ReactNode } from 'react';
import type { MonsterId } from '../data/monsters';
import { activeMonsters, healthLeft, other, type Match, type PlayerId, type PlayerState } from '../rules/state';
import { Field, type FieldProps, type SummonedMonster, type Tap } from './Field';
import { StatusGrid } from './StatusGrid';

/** What can be tapped on one player's field right now. */
export type SideTaps = Pick<FieldProps, 'onTapTile' | 'tappable' | 'highlighted' | 'circleTaps'> & {
  monster?: (id: MonsterId) => (Tap & { selected?: boolean }) | undefined;
};

/** Extra text for each player, such as a bot's personality. */
export type SeatInfo = readonly [string, string];

interface BoardProps { match: Match; info: SeatInfo; taps?: (player: PlayerId) => SideTaps; children: ReactNode }

/** Both fields, with the current step and the game log between them. */
export function MatchBoard({ match, info, taps, children }: BoardProps) {
  return (
    <main className="game match">
      <header className="row wide"><a href="#lobby">Back to lobby</a><strong>Round {match.round}</strong></header>
      <Side match={match} player={1} info={info[1]} className="opponent" taps={taps?.(1)} />
      <section className="panel log wide">
        {children}
        <GameLog log={match.log} />
      </section>
      <Side match={match} player={0} info={info[0]} className="mine" taps={taps?.(0)} />
    </main>
  );
}

interface SideProps { match: Match; player: PlayerId; info?: string; className?: string; taps?: SideTaps }

export function Side({ match, player, info, className = '', taps = {} }: SideProps) {
  const state = match.players[player];
  const actor = match.queue[0];
  const { monster: monsterTap, ...fieldTaps } = taps;
  const monsters = summonedMonsters(state).map((m): SummonedMonster => {
    const tap = monsterTap?.(m.id);
    const isActing = actor?.player === player && actor.monster === m.id;
    return { ...m, mark: isActing ? 'acting' : tap?.selected ? 'selected' : undefined, tap };
  });
  return (
    <section className={`side ${className}`} aria-label={match.names[player]}>
      <div className="row">
        <span><strong>{match.names[player]}: {state.health} HP</strong>{info && <span className="muted"> {info}</span>}</span>
        <span>Deck {state.deck.length}, hand {state.hand.length}</span>
      </div>
      <StatusGrid states={state.monsters} />
      <Field label={`${match.names[player]}'s field`} tiles={state.field} monsters={monsters} locked={lockedTiles(match, player)} {...fieldTaps} />
    </section>
  );
}

export const summonedMonsters = (player: PlayerState): SummonedMonster[] =>
  activeMonsters(player).map((id) => {
    const { circle, stun } = player.monsters[id]!;
    return { id, lowestTile: circle!.lowest, health: healthLeft(player, id), stun };
  });

export const lockedTiles = (match: Match, player: PlayerId): readonly string[] =>
  ([player, other(player)] as const).flatMap((owner) => {
    const lock = match.players[owner].monsters.griffin?.lock;
    return lock?.player === player ? lock.tiles : [];
  });

export function GameLog({ log }: { log: readonly string[] }) {
  if (log.length === 0) return null;
  return (
    <>
      {log.slice(-3).map((line, i) => <p key={i}>{line}</p>)}
      <details>
        <summary>Game log</summary>
        <ol reversed>{[...log].reverse().map((line, i) => <li key={log.length - i}>{line}</li>)}</ol>
      </details>
    </>
  );
}
