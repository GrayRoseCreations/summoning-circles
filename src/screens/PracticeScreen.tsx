import { useState } from 'react';
import { ROW_SIZES, rotateTile, spaceKey, SPACES, type Space, type Tile } from '../board/geometry';
import { Field } from '../components/Field';
import { Hand } from '../components/Hand';
import { StatusGrid } from '../components/StatusGrid';
import { getMonster } from '../data/monsters';
import { chooseCircles, findCircles, type Circle, type FieldTiles } from '../rules/circles';
import { buildDeck, shuffle } from '../rules/deck';

const HAND_SIZE = 5;

interface Practice {
  deck: readonly Tile[];
  hand: readonly Tile[];
  field: FieldTiles;
  circles: readonly Circle[];
  selected: number;
  log: string;
}

function newPractice(): Practice {
  const deck = shuffle(buildDeck(), Math.random);
  return {
    deck: deck.slice(HAND_SIZE),
    hand: deck.slice(0, HAND_SIZE),
    field: {},
    circles: [],
    selected: 0,
    log: 'Pick a tile, rotate it, then tap a space.'
  };
}

function placeSelected(state: Practice, space: Space): Practice {
  const tile = state.hand[state.selected];
  if (!tile || state.field[spaceKey(space)]) return state;

  const field = { ...state.field, [spaceKey(space)]: tile };
  const circles = chooseCircles(findCircles(field), state.circles);
  const isFull = Object.keys(field).length === SPACES.length;
  const drawn = isFull ? [] : state.deck.slice(0, 1);
  const arrived = circles.filter((c) => !state.circles.some((old) => old.monster === c.monster));
  const names = arrived.map((c) => getMonster(c.monster).name).join(', ');
  const log = names ? `Summoned: ${names}!` : isFull ? 'Your field is full.' : 'Tile placed.';
  return {
    deck: state.deck.slice(drawn.length),
    // The new tile takes the played tile's place, so the hand doesn't shift.
    hand: state.hand.flatMap((t, i) => (i === state.selected ? drawn : [t])),
    field,
    circles,
    selected: isFull ? 0 : state.selected,
    log
  };
}

/** A place to try tiles and circles without an opponent. */
export function PracticeScreen() {
  const [state, setState] = useState(newPractice);
  const { deck, hand, field, circles, selected, log } = state;
  const isFull = Object.keys(field).length === SPACES.length;
  const rotate = () =>
    setState((s) => ({ ...s, hand: s.hand.map((tile, i) => (i === s.selected ? rotateTile(tile) : tile)) }));
  const monsters = circles.map((c) => ({ id: c.monster, lowestTile: c.lowest, health: getMonster(c.monster).health }));

  return (
    <main className="game">
      <header className="row">
        <a href="#lobby">Back to lobby</a>
        <strong>Practice board</strong>
        <span>Deck {deck.length}</span>
      </header>
      <div className="panel log" role="status">{log}</div>
      <StatusGrid states={Object.fromEntries(circles.map((c) => [c.monster, { status: 'active', damage: 0 }]))} />
      <Field
        label={`Your field, ${ROW_SIZES.length} rows`}
        tiles={field}
        monsters={monsters}
        onPlace={isFull ? undefined : (space) => setState((s) => placeSelected(s, space))}
      />
      <Hand tiles={hand} selected={selected} onSelect={(i) => setState((s) => ({ ...s, selected: i }))} />
      <div className="halves">
        <button type="button" onClick={rotate}>Rotate 1/3</button>
        <button type="button" onClick={() => setState(newPractice())}>Start over</button>
      </div>
      <p className="muted center">F Fire, W Water, E Earth, A Air. Three touching tiles with 2 or 3 matching arcs summon a monster.</p>
    </main>
  );
}
