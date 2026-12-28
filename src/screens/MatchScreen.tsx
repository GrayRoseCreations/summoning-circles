import { useEffect, useState } from 'react';
import { GameLog, MatchBoard } from '../components/MatchBoard';
import { act, newMatch, type Action } from '../rules/match';
import { playerName, type Match, type PlayerId } from '../rules/state';
import { clearMatch, loadMatch, saveMatch } from '../savedMatch';
import { ChooseCircle, Combat, UseTileAbility } from './CombatScreens';
import { Opening, Placing, ReplaceTile } from './PlanningScreens';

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

  const planner = planningPlayer(match);
  if (planner !== null && holder !== planner) {
    return <PassDevice match={match} player={planner} onReady={() => setHolder(planner)} />;
  }
  // The log grows as monsters act, so using it as the key clears half-made picks.
  const step = match.log.length;
  const props = { match, send };
  switch (match.phase) {
    case 'opening': return <Opening key={planner} {...props} player={planner!} />;
    case 'placing': return <Placing key={planner} {...props} player={planner!} />;
    case 'replacing': return <ReplaceTile key={step} {...props} player={planner!} />;
    case 'choosing': return <ChooseCircle key={step} {...props} />;
    case 'combat': return <Combat key={step} {...props} />;
    case 'ability': return <UseTileAbility key={step} {...props} />;
    case 'over': return (
      <MatchBoard match={match}>
        <h1 className="title small">{playerName(match.winner!)} wins!</h1>
        <button type="button" className="primary" onClick={() => { clearMatch(); setMatch(newMatch(Math.random)); }}>Play again</button>
      </MatchBoard>
    );
  }
}

/** The player who needs to see their hand, if any. */
function planningPlayer(match: Match): PlayerId | null {
  if (match.phase === 'replacing') return match.replacing!.player;
  if (match.phase !== 'opening' && match.phase !== 'placing') return null;
  return match.pending[0] ? 1 : 0;
}

const PASS_TEXT = {
  opening: 'Choose your opening circle in secret.',
  placing: 'Combat is over for this round. Place a tile in secret.',
  replacing: 'Tempest Siren picked one of your tiles. Replace it from your hand.'
};

function PassDevice({ match, player, onReady }: { match: Match; player: PlayerId; onReady: () => void }) {
  return (
    <main className="page">
      <a href="#lobby">Back to lobby</a>
      <div className="spacer" />
      <h1 className="title small">Pass the device to {playerName(player)}</h1>
      <p className="center muted">{PASS_TEXT[match.phase as keyof typeof PASS_TEXT]}</p>
      <button type="button" className="primary" onClick={onReady}>I'm {playerName(player)}</button>
      <GameLog log={match.log} />
      <div className="spacer" />
    </main>
  );
}
