import { useState, type ReactNode } from 'react';
import { spaceKey, type Tile } from '../board/geometry';
import type { SummonedMonster } from '../components/Field';
import { Hand } from '../components/Hand';
import { lockedTiles, MatchBoard, summonedMonsters, type SeatInfo } from '../components/MatchBoard';
import { getMonster } from '../data/monsters';
import { findCircles, type FieldTiles } from '../rules/circles';
import { applyMove, OPENING_TILES, type Action, type Placement, type PlacingMove } from '../rules/match';
import {
  canSummon, healthLeft, isFieldFull, turnTile, type Match, type PlayerId, type PlayerState, type Turns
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

export function Opening({ match, info, player, send }: TurnProps) {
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
    ? `place ${OPENING_TILES - placements.length} touching ${placements.length === 2 ? 'tile' : 'tiles'} to make a circle. Tap a placed tile to take it back.`
    : summons[0]
      ? `this summons ${getMonster(summons[0].monster).name}.`
      : 'no monster yet. The 3 tiles must touch, with at least 2 matching arcs in the circle.';

  return (
    <PlanningBoard
      match={match} info={info} player={player} message={message} field={field} highlighted={placements.map((p) => p.space)}
      onPlace={allPlaced ? undefined : place} onTapTile={takeBack}
    >
      <Hand tiles={hand.tiles} selected={hand.selected} onSelect={hand.setSelected} used={used} />
      <div className="planner-buttons">
        <button type="button" onClick={hand.rotate}>Rotate 1/3</button>
        <button type="button" className="primary" disabled={!allPlaced || summons.length === 0}
          onClick={() => send({ type: 'opening', player, placements })}>Confirm</button>
      </div>
    </PlanningBoard>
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
    ? 'your field is full. Tap one of your tiles, then swap it with a hand tile or spin it.'
    : move ? 'tap another space to move the tile, or confirm.' : 'pick a tile, rotate it, then tap a space.';

  return (
    <PlanningBoard
      match={match} info={info} player={player} message={message} field={after.field}
      highlighted={space ? [space] : []}
      onPlace={isFull ? undefined : setSpace}
      onTapTile={isFull ? (key) => { setSpace(key); setSpin(null); } : undefined}
    >
      <Hand tiles={hand.tiles} selected={hand.selected} onSelect={(i) => { hand.setSelected(i); setSpin(null); }} />
      <div className="planner-buttons">
        <button type="button" onClick={() => { hand.rotate(); setSpin(null); }}>Rotate 1/3</button>
        {isFull && (
          <button type="button" disabled={!space} onClick={() => setSpin(spin === 1 ? 2 : 1)}>Spin field tile</button>
        )}
        <button type="button" className="primary" disabled={!move} onClick={() => send({ type: 'placing', player, move: move! })}>Confirm</button>
      </div>
    </PlanningBoard>
  );
}

/** Tempest Siren picked one of this player's tiles. They choose what goes in its place. */
export function ReplaceTile({ match, info, player, send }: TurnProps) {
  const me = match.players[player];
  const hand = useHand(me.hand);
  const { space } = match.replacing!;
  return (
    <PlanningBoard
      match={match} info={info} player={player} message="Tempest Siren picked the outlined tile. Choose what replaces it. The old tile goes back to your hand."
      field={{ ...me.field, [space]: hand.tiles[hand.selected]! }} highlighted={[space]}
    >
      <Hand tiles={hand.tiles} selected={hand.selected} onSelect={hand.setSelected} />
      <div className="planner-buttons">
        <button type="button" onClick={hand.rotate}>Rotate 1/3</button>
        <button type="button" className="primary"
          onClick={() => send({ type: 'replace-tile', player, hand: hand.selected, turns: hand.turns })}>Confirm</button>
      </div>
    </PlanningBoard>
  );
}

interface PlanningBoardProps extends Omit<TurnProps, 'send'> {
  message: string;
  /** The planning player's field with their unconfirmed move on it. */
  field: FieldTiles;
  highlighted: readonly string[];
  onPlace?: (space: string) => void;
  onTapTile?: (space: string) => void;
  children: ReactNode;
}

/** The match board while a player plans a move, previewing the monsters it would summon. */
function PlanningBoard({ match, info, player, message, field, highlighted, onPlace, onTapTile, children }: PlanningBoardProps) {
  const me = { ...match.players[player], field };
  const locked = lockedTiles(match, player);
  return (
    <MatchBoard
      match={match} info={info} viewer={player}
      view={(side) => side !== player ? {} : {
        tiles: field, monsters: previewMonsters(me), highlighted, onTapTile,
        tappable: (space) => !locked.includes(space),
        onPlace: onPlace && ((space) => onPlace(spaceKey(space)))
      }}
    >
      <p role="status"><strong>{match.names[player]}:</strong> {message}</p>
      <div className="planner">{children}</div>
    </MatchBoard>
  );
}

function previewMonsters(me: PlayerState): SummonedMonster[] {
  const circles = findCircles(me.field);
  const staying = summonedMonsters(me).filter((m) => circles.some((c) => c.monster === m.id && spaceKey(c.lowest) === spaceKey(m.lowestTile)));
  const arriving = circles
    .filter((c, i) => circles.findIndex((x) => x.monster === c.monster) === i)
    .filter((c) => !staying.some((m) => m.id === c.monster) && (me.monsters[c.monster]?.status === 'active' || canSummon(me, c.monster)))
    .map((c): SummonedMonster => ({ id: c.monster, lowestTile: c.lowest, health: healthLeft(me, c.monster), mark: 'preview' }));
  return [...staying, ...arriving];
}
