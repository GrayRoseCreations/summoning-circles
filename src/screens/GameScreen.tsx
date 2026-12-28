import { useState } from 'react';
import { rotateTile, type Tile } from '../board/geometry';
import { describeTile, Field, TileIcon, type SummonedMonster } from '../components/Field';
import { ELEMENT_INFO } from '../data/elements';
import { MONSTERS, type MonsterId } from '../data/monsters';

// Sample match shown until the rules are added in Phases 2 and 3.
const MY_TILES = new Map<string, Tile>([
  ['0-2', ['fire', 'water', 'earth']], ['0-3', ['air', 'earth', 'fire']], ['1-2', ['fire', 'air', 'water']]
]);
const OPPONENT_TILES = new Map<string, Tile>([
  ['2-2', ['fire', 'earth', 'air']], ['2-3', ['air', 'water', 'earth']], ['3-2', ['earth', 'fire', 'water']]
]);
const MY_MONSTERS: SummonedMonster[] = [{ id: 'salamander', lowestTile: { row: 1, col: 2 }, health: 3 }];
const OPPONENT_MONSTERS: SummonedMonster[] = [{ id: 'earth-elemental', lowestTile: { row: 3, col: 2 }, health: 3 }];
const SAMPLE_HAND: Tile[] = [['fire', 'fire', 'water'], ['earth', 'air', 'earth'], ['water', 'fire', 'air']];

export function GameScreen() {
  const [hand, setHand] = useState(SAMPLE_HAND);
  const [selected, setSelected] = useState(0);
  const rotate = () => setHand(hand.map((tile, i) => (i === selected ? rotateTile(tile) : tile)));

  return (
    <main className="game">
      <section className="side" aria-label="Opponent">
        <div className="row"><strong>Opponent: 8 HP, 1 Def</strong><span>Deck 57, hand 2</span></div>
        <StatusGrid active={['earth-elemental']} damaged={{}} />
        <Field label="Opponent's field with Earth Elemental summoned" tiles={OPPONENT_TILES} monsters={OPPONENT_MONSTERS} />
      </section>
      <div className="panel row log">
        <span>Preview of the game board. Play starts in a later build.</span>
        <strong>0:60</strong>
      </div>
      <section className="side mine" aria-label="You">
        <Field label="Your field with Salamander summoned" tiles={MY_TILES} monsters={MY_MONSTERS} />
        <StatusGrid active={['salamander']} damaged={{ harpy: 1 }} />
        <div className="row"><strong>You: 10 HP, 1 Def</strong><span>Deck 56, discard 0</span></div>
        <div className="hand">
          {hand.map((tile, i) => (
            <button key={i} type="button" className="hand-tile" aria-pressed={i === selected}
              aria-label={`Tile ${i + 1}: ${describeTile(tile)}`} onClick={() => setSelected(i)}>
              <TileIcon tile={tile} />
            </button>
          ))}
        </div>
        <div className="halves">
          <button type="button" onClick={rotate}>Rotate 1/3</button>
          <button type="button" className="primary" disabled>End Turn</button>
        </div>
        <a className="center" href="#lobby">Back to lobby</a>
      </section>
    </main>
  );
}

interface StatusGridProps { active: readonly MonsterId[]; damaged: Partial<Record<MonsterId, number>> }

/** All 16 monsters: lit when active, a second color with damage shown when desummoned. */
function StatusGrid({ active, damaged }: StatusGridProps) {
  return (
    <ul className="status">
      {MONSTERS.map((monster) => {
        const damage = damaged[monster.id];
        const state = active.includes(monster.id) ? 'active' : damage !== undefined ? 'desummoned' : 'not summoned';
        const code = ELEMENT_INFO[monster.main].letter + ELEMENT_INFO[monster.second].letter.toLowerCase();
        const label = `${monster.name}: ${state}${damage === undefined ? '' : `, ${damage} damage`}`;
        return (
          <li key={monster.id} className={state.replace(' ', '-')} title={label}>
            <span aria-hidden="true">{damage ?? code}</span>
            <span className="hidden">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
