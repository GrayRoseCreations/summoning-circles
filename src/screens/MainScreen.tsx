import { useState } from 'react';
import { PublicLobbies } from '../components/PublicLobbies';
import { RulesDialog } from '../components/RulesDialog';
import { SuggestionDialog } from '../components/SuggestionDialog';

export function MainScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [open, setOpen] = useState<'rules' | 'suggestion' | null>(null);
  const close = () => setOpen(null);
  return (
    <main className="page">
      <div><a className="button quiet" href="https://grayrosecreations.github.io/game-hub/">Game Hub</a></div>
      <p className="muted center">GrayRose Creations Games</p>
      <h1 className="title">Summoning Circles</h1>
      <a className="button primary" href="#lobby">Create Lobby</a>
      <div className="thirds">
        <button type="button" onClick={() => setOpen('rules')}>Rules</button>
        <button type="button" onClick={onOpenSettings}>Settings</button>
        <button type="button" onClick={() => setOpen('suggestion')}>Suggestion</button>
      </div>
      <PublicLobbies />
      {open === 'rules' && <RulesDialog onClose={close} />}
      {open === 'suggestion' && <SuggestionDialog onClose={close} />}
    </main>
  );
}
