import { ELEMENT_INFO } from '../data/elements';
import { MONSTERS, type MonsterId } from '../data/monsters';
import type { MonsterState } from '../rules/match';

type States = Partial<Record<MonsterId, Pick<MonsterState, 'status' | 'damage'>>>;

/** All 16 monsters: lit when active, purple with damage shown when desummoned, crossed out when eliminated. */
export function StatusGrid({ states }: { states: States }) {
  return (
    <ul className="status">
      {MONSTERS.map((monster) => {
        const state = states[monster.id];
        const code = ELEMENT_INFO[monster.main].letter + ELEMENT_INFO[monster.second].letter.toLowerCase();
        const damage = state?.damage ? `, ${state.damage} damage` : '';
        const label = `${monster.name}: ${state?.status ?? 'not summoned'}${damage}`;
        const mark = state?.status === 'eliminated' ? '✕' : state?.status === 'desummoned' ? state.damage : code;
        return (
          <li key={monster.id} className={state?.status} title={label}>
            <span aria-hidden="true">{mark}</span>
            <span className="hidden">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
