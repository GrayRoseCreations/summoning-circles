import { ELEMENT_INFO, portalColor } from '../data/elements';
import type { Monster } from '../data/monsters';
import { MonsterSprite } from './MonsterSprite';

export type Stats = Record<'attack' | 'defense' | 'health' | 'speed', number>;

interface Props {
  monster: Monster;
  /** The monster's stats in this match, when they can differ from its normal ones. */
  current?: Stats;
  /** Where it stands in this match, such as "Active". */
  note?: string;
}

const STATS = [['attack', 'Attack'], ['defense', 'Defense'], ['health', 'Health'], ['speed', 'Speed']] as const;

export function MonsterCard({ monster, current = monster, note }: Props) {
  return (
    <div className="monster-card">
      <div className="portal" style={{ borderColor: portalColor(monster.main, monster.second) }}>
        <MonsterSprite monster={monster} size={64} />
      </div>
      <div>
        <h3>{monster.name}</h3>
        <p className="muted">2 {ELEMENT_INFO[monster.main].name} + 1 {ELEMENT_INFO[monster.second].name}</p>
        {note && <p>{note}</p>}
        <p>
          {STATS.map(([key, name]) => {
            const isChanged = current[key] !== monster[key];
            return `${name} ${current[key]}${isChanged ? ` (normally ${monster[key]})` : ''}`;
          }).join(', ')}
        </p>
        <p><strong>{monster.ability.name}:</strong> {monster.ability.text}</p>
      </div>
    </div>
  );
}
