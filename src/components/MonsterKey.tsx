import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ELEMENT_INFO } from '../data/elements';
import { getMonster, MONSTERS, type MonsterId } from '../data/monsters';
import { healthLeft, isActive, statsOf, type MonsterState, type PlayerState } from '../rules/state';
import { MonsterCard, type Stats } from './MonsterCard';

type States = Partial<Record<MonsterId, Pick<MonsterState, 'status' | 'damage'>>>;

interface Props {
  states: States;
  /** Given during a match, to show stats with their current bonuses. */
  player?: PlayerState;
}

interface Popup { id: MonsterId; style: CSSProperties; isPinned: boolean }

const POPUP_WIDTH = 320;
const GAP = 6;

/**
 * All 16 monsters: lit when active, purple with damage shown when desummoned, crossed out when eliminated.
 * Pointing at one with a mouse, or tapping it, shows its stats and ability.
 */
export function MonsterKey({ states, player }: Props) {
  const [popup, setPopup] = useState<Popup | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const isPinned = popup?.isPinned ?? false;

  useEffect(() => {
    if (!isPinned) return;
    const closeOutside = (event: PointerEvent) => {
      if (!listRef.current?.contains(event.target as Node)) setPopup(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPopup(null);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isPinned]);

  const open = (id: MonsterId, button: HTMLElement, pin: boolean) =>
    setPopup({ id, style: placeBeside(button.getBoundingClientRect()), isPinned: pin });

  return (
    <>
      <ul className="key" ref={listRef}>
        {MONSTERS.map((monster) => {
          const state = states[monster.id];
          const code = ELEMENT_INFO[monster.main].letter + ELEMENT_INFO[monster.second].letter.toLowerCase();
          const mark = state?.status === 'eliminated' ? '✕' : state?.status === 'desummoned' ? state.damage : code;
          return (
            <li key={monster.id}>
              <button
                type="button" className={state?.status} aria-expanded={popup?.id === monster.id}
                aria-label={`${monster.name}: ${describeState(state)}`}
                onClick={(e) => (popup?.isPinned && popup.id === monster.id ? setPopup(null) : open(monster.id, e.currentTarget, true))}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') open(monster.id, e.currentTarget, false); }}
                onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !isPinned) setPopup(null); }}
              >
                {mark}
              </button>
            </li>
          );
        })}
      </ul>
      {popup && (
        <div className="monster-popup" role="status" style={popup.style}>
          <MonsterCard
            monster={getMonster(popup.id)}
            current={player && currentStats(player, popup.id)}
            note={player && capitalize(describeState(states[popup.id]))}
          />
        </div>
      )}
    </>
  );
}

function describeState(state: States[MonsterId]): string {
  if (!state) return 'not summoned';
  return state.status === 'desummoned' ? `desummoned, ${state.damage} damage` : state.status;
}

const capitalize = (text: string) => text[0]!.toUpperCase() + text.slice(1);

function currentStats(player: PlayerState, id: MonsterId): Stats | undefined {
  if (!isActive(player, id)) return undefined;
  const { attack, defense, speed } = statsOf(player, id);
  return { attack, defense, speed, health: healthLeft(player, id) };
}

/** Opens toward the half of the screen with more room, and stays inside its edges. */
function placeBeside(button: DOMRect): CSSProperties {
  const width = Math.min(POPUP_WIDTH, window.innerWidth - 2 * GAP);
  const middle = button.left + button.width / 2 - width / 2;
  const left = Math.max(GAP, Math.min(middle, window.innerWidth - width - GAP));
  const below = window.innerHeight - button.bottom;
  return below >= button.top
    ? { left, width, top: button.bottom + GAP, maxHeight: below - 2 * GAP }
    : { left, width, bottom: window.innerHeight - button.top + GAP, maxHeight: button.top - 2 * GAP };
}
