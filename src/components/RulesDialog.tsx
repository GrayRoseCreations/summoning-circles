import { useState } from 'react';
import { MONSTERS } from '../data/monsters';
import { Dialog } from './Dialog';
import { MonsterCard } from './MonsterCard';

export function RulesDialog({ onClose }: { onClose: () => void }) {
  const [showMonsters, setShowMonsters] = useState(false);
  return (
    <Dialog title={showMonsters ? 'Monster List' : 'Rules'} onClose={onClose}>
      <button type="button" onClick={() => setShowMonsters(!showMonsters)}>
        {showMonsters ? 'Back to rules' : 'Monster List'}
      </button>
      {showMonsters ? <MonsterList /> : <RulesSummary />}
    </Dialog>
  );
}

function RulesSummary() {
  return (
    <ul className="rules">
      <li><strong>Goal:</strong> bring your opponent from 10 Health to 0.</li>
      <li><strong>Start:</strong> draw 5 tiles and place 3 to form a hidden circle. Both players reveal together.</li>
      <li><strong>Circles:</strong> where 3 tiles meet, their arcs form a circle. If at least 2 of the 3 arcs match, it summons a monster. The matching pair is its main element.</li>
      <li><strong>Combat:</strong> the fastest monster goes first. Ties roll a d4. Damage is Attack + d4, minus Defense + d2.</li>
      <li><strong>Attacking a player:</strong> only when they have no monsters. Players have 1 Defense and roll a d4 to defend.</li>
      <li><strong>After combat:</strong> each player places a tile, then draws one.</li>
      <li><strong>Broken circles:</strong> if a circle breaks, its monster leaves the field. It keeps its damage if it comes back.</li>
      <li><strong>Limits:</strong> you can have one of each monster at a time. A monster that runs out of Health is gone for the match, except Phoenix.</li>
    </ul>
  );
}

function MonsterList() {
  return (
    <ul className="monsters">
      {MONSTERS.map((monster) => <li key={monster.id}><MonsterCard monster={monster} /></li>)}
    </ul>
  );
}
