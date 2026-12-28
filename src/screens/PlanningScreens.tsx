import { useState, type ReactNode } from 'react';
import { spaceKey, type Tile } from '../board/geometry';
import { Field, type SummonedMonster } from '../components/Field';
import { Hand } from '../components/Hand';
import { GameLog, lockedTiles, Side, summonedMonsters, type SeatInfo } from '../components/MatchBoard';
import { StatusGrid } from '../components/StatusGrid';
import { getMonster } from '../data/monsters';
import { findCircles } from '../rules/circles';
import { applyMove, OPENING_TILES, type Action, type Placement, type PlacingMove } from '../rules/match';
import {
  canSummon, healthLeft, isFieldFull, other, turnTile, type Match, type PlayerId, type PlayerState, type Turns
} from '../rules/state';

interface TurnProps { match: Match; info: SeatInfo; player: PlayerId; send: (action: Action) => void }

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

export function Opening({ match, player, send }: TurnProps) {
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
      title={`${match.names[player]}: opening circle`} message={message} me={{ ...me, field }} highlighted={placements.map((p) => p.space)}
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

export function Placing({ match, info, player, send }: TurnProps) {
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
      title={`${match.names[player]}: place a tile`} message={message} me={{ ...me, field: after.field }}
      highlighted={space ? [space] : []}
      onPlace={isFull ? undefined : setSpace} locked={lockedTiles(match, player)}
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
        <summary>See {match.names[other(player)]}'s field</summary>
        <Side match={match} player={other(player)} info={info[other(player)]} />
      </details>
      <GameLog log={match.log} />
    </OwnField>
  );
}

/** Tempest Siren picked one of this player's tiles. They choose what goes in its place. */
export function ReplaceTile({ match, player, send }: TurnProps) {
  const me = match.players[player];
  const hand = useHand(me.hand);
  const { space } = match.replacing!;
  return (
    <OwnField
      title={`${match.names[player]}: replace a tile`} message="Tempest Siren picked the outlined tile. Choose a tile to replace it. The old one goes back to your hand."
      me={{ ...me, field: { ...me.field, [space]: hand.tiles[hand.selected]! } }} highlighted={[space]}
    >
      <Hand tiles={hand.tiles} selected={hand.selected} onSelect={hand.setSelected} />
      <div className="halves">
        <button type="button" onClick={hand.rotate}>Rotate 1/3</button>
        <button type="button" className="primary"
          onClick={() => send({ type: 'replace-tile', player, hand: hand.selected, turns: hand.turns })}>Confirm</button>
      </div>
    </OwnField>
  );
}

interface OwnFieldProps {
  title: string;
  message: string;
  me: PlayerState;
  highlighted: readonly string[];
  /** Tiles that cannot be swapped or spun. */
  locked?: readonly string[];
  onPlace?: (space: string) => void;
  onTapTile?: (space: string) => void;
  children: ReactNode;
}

/** A player's own field while they plan a move, previewing the monsters it would summon. */
function OwnField({ title, message, me, highlighted, locked = [], onPlace, onTapTile, children }: OwnFieldProps) {
  const circles = findCircles(me.field);
  const staying = summonedMonsters(me).filter((m) => circles.some((c) => c.monster === m.id && spaceKey(c.lowest) === spaceKey(m.lowestTile)));
  const arriving = circles
    .filter((c, i) => circles.findIndex((x) => x.monster === c.monster) === i)
    .filter((c) => !staying.some((m) => m.id === c.monster) && (me.monsters[c.monster]?.status === 'active' || canSummon(me, c.monster)))
    .map((c): SummonedMonster => ({ id: c.monster, lowestTile: c.lowest, health: healthLeft(me, c.monster), mark: 'preview' }));
  return (
    <main className="game">
      <header className="row"><strong>{title}</strong><span>{me.health} HP, deck {me.deck.length}</span></header>
      <p className="panel" role="status">{message}</p>
      <StatusGrid states={me.monsters} />
      <Field
        label="Your field" tiles={me.field} monsters={[...staying, ...arriving]} highlighted={highlighted}
        onPlace={onPlace && ((space) => onPlace(spaceKey(space)))} onTapTile={onTapTile}
        locked={locked} tappable={(space) => !locked.includes(space)}
      />
      {children}
    </main>
  );
}
