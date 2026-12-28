import { useState, type ReactNode } from 'react';
import type { MonsterId } from '../data/monsters';
import { activeMonsters, healthLeft, other, type Match, type PlayerId, type PlayerState } from '../rules/state';
import { Dialog } from './Dialog';
import { Field, type FieldProps, type SummonedMonster, type Tap } from './Field';
import { MonsterKey } from './MonsterKey';

/** What one player's side shows and allows right now. */
export type SideView = Partial<Omit<FieldProps, 'label' | 'locked'>> & {
  monsterTap?: (id: MonsterId) => (Tap & { selected?: boolean }) | undefined;
};

/** Extra text for each player, such as a bot's personality. */
export type SeatInfo = readonly [string, string];

interface BoardProps {
  match: Match;
  info: SeatInfo;
  /** The player whose field is nearest. */
  viewer?: PlayerId;
  view?: (player: PlayerId) => SideView;
  /** The current step, shown in the panel with the latest events. */
  children: ReactNode;
}

/** Both fields and the current step, sized to fit one screen without scrolling. */
export function MatchBoard({ match, info, viewer = 0, view, children }: BoardProps) {
  const [showLog, setShowLog] = useState(false);
  const side = (player: PlayerId, className: string) =>
    <Side match={match} player={player} info={info[player]} className={className} view={view?.(player)} />;
  return (
    <main className="match">
      <header className="row">
        <a href="#lobby">Back to lobby</a>
        <strong>{match.round === 0 ? 'Opening' : `Round ${match.round}`}</strong>
        <button type="button" className="link" onClick={() => setShowLog(true)}>Game log</button>
      </header>
      {side(other(viewer), 'opponent')}
      {side(viewer, 'mine')}
      <section className="panel step">
        <div className="actions">{children}</div>
        <LatestEvents log={match.log} />
      </section>
      {showLog && (
        <Dialog title="Game log" onClose={() => setShowLog(false)}>
          {match.log.length === 0 && <p>Nothing has happened yet.</p>}
          <ol reversed>{[...match.log].reverse().map((line, i) => <li key={match.log.length - i}>{line}</li>)}</ol>
        </Dialog>
      )}
    </main>
  );
}

interface SideProps { match: Match; player: PlayerId; info: string; className: string; view?: SideView }

function Side({ match, player, info, className, view = {} }: SideProps) {
  const state = match.players[player];
  const actor = match.queue[0];
  const { monsterTap, ...fieldView } = view;
  const monsters = summonedMonsters(state).map((m): SummonedMonster => {
    const tap = monsterTap?.(m.id);
    const isActing = actor?.player === player && actor.monster === m.id;
    return { ...m, mark: isActing ? 'acting' : tap?.selected ? 'selected' : undefined, tap };
  });
  return (
    <section className={`side ${className}`} aria-label={match.names[player]}>
      <div className="row">
        <span className="who"><strong>{match.names[player]}: {state.health} HP</strong>{info && <span className="muted"> {info}</span>}</span>
        <span>Deck {state.deck.length}, hand {state.hand.length}</span>
      </div>
      <MonsterKey states={state.monsters} player={state} />
      <Field label={`${match.names[player]}'s field`} tiles={state.field} monsters={monsters} locked={lockedTiles(match, player)} {...fieldView} />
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

export function LatestEvents({ log }: { log: readonly string[] }) {
  if (log.length === 0) return null;
  return <div className="events">{log.slice(-3).map((line, i) => <p key={i}>{line}</p>)}</div>;
}
