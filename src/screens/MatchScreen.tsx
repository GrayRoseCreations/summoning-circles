import { useEffect, useState, type ReactNode } from 'react';
import { spaceKey, type Tile } from '../board/geometry';
import { Field, type SummonedMonster } from '../components/Field';
import { Hand } from '../components/Hand';
import { StatusGrid } from '../components/StatusGrid';
import { getMonster } from '../data/monsters';
import { findCircles } from '../rules/circles';
import {
  act, activeMonsters, applyMove, healthLeft, isFieldFull, legalTargets, newMatch, OPENING_TILES, other, playerName, turnTile,
  type Action, type Match, type Placement, type PlacingMove, type PlayerId, type PlayerState, type Target, type Turns
} from '../rules/match';
import { clearMatch, loadMatch, saveMatch } from '../savedMatch';

/** Two players sharing one device. */
export function MatchScreen() {
  const [match, setMatch] = useState(() => loadMatch() ?? newMatch(Math.random));
  // Hands are secret, so each player confirms they hold the device before theirs is shown.
  const [holder, setHolder] = useState<PlayerId | null>(null);

  useEffect(() => saveMatch(match), [match]);

  const send = (action: Action) => {
    setMatch(act(match, action, Math.random));
    setHolder(null);
  };

  if (match.phase === 'opening' || match.phase === 'placing') {
    const player: PlayerId = match.pending[0] ? 1 : 0;
    if (holder !== player) return <PassDevice match={match} player={player} onReady={() => setHolder(player)} />;
    return match.phase === 'opening'
      ? <Opening key={player} match={match} player={player} send={send} />
      : <Placing key={`${match.round}-${player}`} match={match} player={player} send={send} />;
  }
  if (match.phase === 'choosing') return <ChooseCircle match={match} send={send} />;
  if (match.phase === 'combat') return <Combat match={match} send={send} />;
  return (
    <Board match={match} viewer={0}>
      <h1 className="title small">{playerName(match.winner!)} wins!</h1>
      <button type="button" className="primary" onClick={() => { clearMatch(); setMatch(newMatch(Math.random)); }}>Play again</button>
    </Board>
  );
}

function PassDevice({ match, player, onReady }: { match: Match; player: PlayerId; onReady: () => void }) {
  return (
    <main className="page">
      <a href="#lobby">Back to lobby</a>
      <div className="spacer" />
      <h1 className="title small">Pass the device to {playerName(player)}</h1>
      <p className="center muted">
        {match.phase === 'opening' ? 'Choose your opening circle in secret.' : `Round ${match.round} is over. Place a tile in secret.`}
      </p>
      <button type="button" className="primary" onClick={onReady}>I'm {playerName(player)}</button>
      <GameLog log={match.log} />
      <div className="spacer" />
    </main>
  );
}

interface TurnProps { match: Match; player: PlayerId; send: (action: Action) => void }

function useHand(tiles: readonly Tile[]) {
  const [selected, setSelected] = useState(0);
  const [turns, setTurns] = useState<readonly Turns[]>(() => tiles.map(() => 0));
  return {
    selected,
    setSelected,
    turns: turns[selected] ?? 0,
    tiles: tiles.map((tile, i) => turnTile(tile, turns[i] ?? 0)),
    rotate: () => setTurns(turns.map((t, i) => (i === selected ? nextTurns(t) : t)))
  };
}

const nextTurns = (turns: Turns) => ((turns + 1) % 3) as Turns;

function Opening({ match, player, send }: TurnProps) {
  const me = match.players[player];
  const hand = useHand(me.hand);
  const [placements, setPlacements] = useState<readonly Placement[]>([]);
  const used = placements.map((p) => p.hand);
  const field = Object.fromEntries(placements.map((p) => [p.space, turnTile(me.hand[p.hand]!, p.turns)]));
  const allPlaced = placements.length === OPENING_TILES;
  const summons = findCircles(field);

  const place = (space: string) => {
    if (used.includes(hand.selected)) return;
    setPlacements([...placements, { hand: hand.selected, turns: hand.turns, space }]);
    const next = me.hand.findIndex((_, i) => i !== hand.selected && !used.includes(i));
    if (next >= 0) hand.setSelected(next);
  };
  const takeBack = (space: string) => {
    const placement = placements.find((p) => p.space === space)!;
    setPlacements(placements.filter((p) => p !== placement));
    hand.setSelected(placement.hand);
  };
  const message = !allPlaced
    ? `Place ${OPENING_TILES - placements.length} more touching ${placements.length === 2 ? 'tile' : 'tiles'} to make a circle. Tap a placed tile to take it back.`
    : summons[0]
      ? `This summons ${getMonster(summons[0].monster).name}.`
      : 'No monster yet. The 3 tiles must touch, with at least 2 matching arcs in the circle.';

  return (
    <OwnField
      title={`${playerName(player)}: opening circle`} message={message} me={{ ...me, field }} highlighted={placements.map((p) => p.space)}
      onPlace={allPlaced ? undefined : place} onTapTile={takeBack}
    >
      <Hand tiles={hand.tiles} selected={hand.selected} onSelect={hand.setSelected} used={used} />
      <div className="halves">
        <button type="button" onClick={hand.rotate}>Rotate 1/3</button>
        <button type="button" className="primary" disabled={!allPlaced || summons.length === 0}
          onClick={() => send({ type: 'opening', player, placements })}>Confirm</button>
      </div>
    </OwnField>
  );
}

function Placing({ match, player, send }: TurnProps) {
  const me = match.players[player];
  const hand = useHand(me.hand);
  const [space, setSpace] = useState<string | null>(null);
  const [spin, setSpin] = useState<1 | 2 | null>(null);
  const isFull = isFieldFull(me.field);

  const move: PlacingMove | null =
    space === null ? null
      : spin ? { type: 'spin', space, turns: spin }
        : { type: isFull ? 'replace' : 'place', hand: hand.selected, turns: hand.turns, space };
  const after = move ? applyMove(me, move) : me;
  const message = isFull
    ? 'Your field is full. Tap one of your tiles, then swap it with a hand tile or spin it.'
    : move ? 'Tap another space to move the tile, or confirm.' : 'Pick a tile, rotate it, then tap a space.';

  return (
    <OwnField
      title={`${playerName(player)}: place a tile`} message={message} me={{ ...me, field: after.field }}
      highlighted={space ? [space] : []}
      onPlace={isFull ? undefined : setSpace}
      onTapTile={isFull ? (key) => { setSpace(key); setSpin(null); } : undefined}
    >
      <Hand tiles={hand.tiles} selected={hand.selected} onSelect={(i) => { hand.setSelected(i); setSpin(null); }} />
      <div className="halves">
        <button type="button" onClick={() => { hand.rotate(); setSpin(null); }}>Rotate hand tile</button>
        {isFull && (
          <button type="button" disabled={!space} onClick={() => setSpin(spin === 1 ? 2 : 1)}>Spin field tile</button>
        )}
        <button type="button" className="primary" disabled={!move} onClick={() => send({ type: 'placing', player, move: move! })}>Confirm</button>
      </div>
      <details className="panel">
        <summary>See {playerName(other(player))}'s field</summary>
        <Side match={match} player={other(player)} />
      </details>
      <GameLog log={match.log} />
    </OwnField>
  );
}

interface OwnFieldProps {
  title: string;
  message: string;
  me: PlayerState;
  highlighted: readonly string[];
  onPlace?: (space: string) => void;
  onTapTile?: (space: string) => void;
  children: ReactNode;
}

/** A player's own field while they plan a move, previewing the monsters it would summon. */
function OwnField({ title, message, me, highlighted, onPlace, onTapTile, children }: OwnFieldProps) {
  const circles = findCircles(me.field);
  const staying = summoned(me).filter((m) => circles.some((c) => c.monster === m.id && spaceKey(c.lowest) === spaceKey(m.lowestTile)));
  const arriving = circles
    .filter((c, i) => circles.findIndex((x) => x.monster === c.monster) === i)
    .filter((c) => !staying.some((m) => m.id === c.monster) && me.monsters[c.monster]?.status !== 'eliminated')
    .map((c): SummonedMonster => ({ id: c.monster, lowestTile: c.lowest, health: healthLeft(me, c.monster), mark: 'preview' }));
  return (
    <main className="game">
      <header className="row"><strong>{title}</strong><span>{me.health} HP, deck {me.deck.length}</span></header>
      <p className="panel" role="status">{message}</p>
      <StatusGrid states={me.monsters} />
      <Field
        label="Your field" tiles={me.field} monsters={[...staying, ...arriving]} highlighted={highlighted}
        onPlace={onPlace && ((space) => onPlace(spaceKey(space)))} onTapTile={onTapTile}
      />
      {children}
    </main>
  );
}

function ChooseCircle({ match, send }: { match: Match; send: (action: Action) => void }) {
  const { player, monster, circles } = match.choices[0]!;
  const owner = match.players[player];
  const name = getMonster(monster).name;
  const options = circles.map((circle, i) => ({
    circle,
    label: `Circle ${i + 1}: row ${circle.lowest.row + 1}, space ${circle.lowest.col + 1}`,
    run: () => send({ type: 'choose-circle', circle })
  }));
  return (
    <main className="game">
      <strong>{playerName(player)}: place {name}</strong>
      <p className="panel" role="status">{circles.length} circles can summon {name}. Tap one of the outlined ones.</p>
      <Field
        label={`${playerName(player)}'s field`} tiles={owner.field}
        monsters={[
          ...summoned(owner),
          ...options.map((o) => ({ id: monster, lowestTile: o.circle.lowest, health: healthLeft(owner, monster), tap: o }))
        ]}
      />
      {options.map((o) => <button key={o.label} type="button" onClick={o.run}>{o.label}</button>)}
    </main>
  );
}

function Combat({ match, send }: { match: Match; send: (action: Action) => void }) {
  const actor = match.queue[0]!;
  const targets = legalTargets(match);
  const enemy = match.players[other(actor.player)];
  const attacker = getMonster(actor.monster);
  const attack = (target: Target) => send({ type: 'attack', target });
  return (
    <Board match={match} viewer={0} onAttack={attack}>
      <p role="status"><strong>{playerName(actor.player)}: {attacker.name}'s turn</strong> (Attack {attacker.attack}). Pick a target.</p>
      <div className="targets">
        {targets.map((target) => target.kind === 'player'
          ? <button key="player" type="button" onClick={() => attack(target)}>Attack {playerName(other(actor.player))}</button>
          : (
            <button key={target.id} type="button" onClick={() => attack(target)}>
              {getMonster(target.id).name}, {healthLeft(enemy, target.id)} HP
            </button>
          ))}
      </div>
    </Board>
  );
}

interface BoardProps { match: Match; viewer: PlayerId; onAttack?: (target: Target) => void; children: ReactNode }

/** Both fields, with the current step and the game log between them. */
function Board({ match, viewer, onAttack, children }: BoardProps) {
  return (
    <main className="game match">
      <header className="row wide"><a href="#lobby">Back to lobby</a><strong>Round {match.round}</strong></header>
      <Side match={match} player={other(viewer)} className="opponent" onAttack={onAttack} />
      <section className="panel log wide">
        {children}
        <GameLog log={match.log} />
      </section>
      <Side match={match} player={viewer} className="mine" onAttack={onAttack} />
    </main>
  );
}

interface SideProps { match: Match; player: PlayerId; className?: string; onAttack?: (target: Target) => void }

function Side({ match, player, className = '', onAttack }: SideProps) {
  const state = match.players[player];
  const actor = match.queue[0];
  const isTarget = onAttack && actor && actor.player !== player;
  const monsters = summoned(state).map((m): SummonedMonster => ({
    ...m,
    mark: actor?.player === player && actor.monster === m.id ? 'acting' : undefined,
    tap: isTarget
      ? { label: `Attack ${getMonster(m.id).name}, ${m.health} Health`, run: () => onAttack({ kind: 'monster', id: m.id }) }
      : undefined
  }));
  return (
    <section className={`side ${className}`} aria-label={playerName(player)}>
      <div className="row">
        <strong>{playerName(player)}: {state.health} HP</strong>
        <span>Deck {state.deck.length}, hand {state.hand.length}</span>
      </div>
      <StatusGrid states={state.monsters} />
      <Field label={`${playerName(player)}'s field`} tiles={state.field} monsters={monsters} />
    </section>
  );
}

const summoned = (player: PlayerState): SummonedMonster[] =>
  activeMonsters(player).map((id) => ({ id, lowestTile: player.monsters[id]!.circle!.lowest, health: healthLeft(player, id) }));

function GameLog({ log }: { log: readonly string[] }) {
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
