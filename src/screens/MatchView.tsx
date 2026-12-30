import { useState } from 'react';
import { useMatchMusic } from '../audio/useMatchMusic';
import { actingPlayers } from '../bots/decide';
import { BoardContext, type BoardSettings } from '../components/BoardContext';
import { LatestEvents, MatchBoard } from '../components/MatchBoard';
import { getMonster } from '../data/monsters';
import type { Action } from '../rules/match';
import type { Match, PlayerId } from '../rules/state';
import { useStats } from '../stats';
import { ChooseCircle, Combat, UseTileAbility } from './CombatScreens';
import { Opening, Placing, ReplaceTile } from './PlanningScreens';
import { useMatchSounds } from './useMatchSounds';

interface Props {
  match: Match;
  board: BoardSettings;
  /** Players who decide on this device. */
  controls: readonly PlayerId[];
  /** The seats played on this device, even while a move is on its way. */
  seats?: readonly PlayerId[];
  isBot: (player: PlayerId) => boolean;
  send: (action: Action) => void;
  onPlayAgain?: () => void;
  onEndStuckTurn?: (() => void) | null;
}

/** Shows whatever the match needs next, for local and online matches alike. */
export function MatchView({ board, seats, ...props }: Props) {
  useMatchMusic();
  useStats({
    match: props.match, seats: seats ?? props.controls, isHost: props.onPlayAgain !== undefined,
    names: [board.descriptions[0] || props.match.names[0], board.descriptions[1] || props.match.names[1]]
  });
  useMatchSounds(props.match, props.controls);
  return <BoardContext.Provider value={board}><CurrentStep {...props} /></BoardContext.Provider>;
}

function CurrentStep({ match, controls, isBot, send, onPlayAgain, onEndStuckTurn }: Omit<Props, 'board' | 'seats'>) {
  // Hands are secret, so two players sharing a device each confirm they hold it before theirs is shown.
  const [holder, setHolder] = useState<PlayerId | null>(null);

  if (match.phase === 'over') {
    return (
      <MatchBoard match={match}>
        <h1 className="title small">{match.names[match.winner!]} wins!</h1>
        {onPlayAgain
          ? <button type="button" className="primary" onClick={onPlayAgain}>Play again</button>
          : <p>The host can start another match.</p>}
      </MatchBoard>
    );
  }

  const waitingFor = actingPlayers(match);
  const player = waitingFor.find((p) => controls.includes(p));
  if (player === undefined) {
    return (
      <MatchBoard match={match}>
        <p role="status"><strong>{describeWait(match, waitingFor, isBot)}</strong></p>
        {onEndStuckTurn && <button type="button" onClick={onEndStuckTurn}>End this bot's turn</button>}
      </MatchBoard>
    );
  }

  const isPlanning = match.phase === 'opening' || match.phase === 'placing' || match.phase === 'replacing';
  if (isPlanning && controls.length === 2 && holder !== player) {
    return <PassDevice match={match} player={player} onReady={() => setHolder(player)} />;
  }
  const props = {
    match,
    send: (action: Action) => {
      setHolder(null);
      send(action);
    }
  };
  // The log grows as monsters act, so using it as the key clears half-made picks.
  const step = match.log.length;
  switch (match.phase) {
    case 'opening': return <Opening key={player} {...props} player={player} />;
    case 'placing': return <Placing key={`${match.round} ${player}`} {...props} player={player} />;
    case 'replacing': return <ReplaceTile key={step} {...props} player={player} />;
    case 'choosing': return <ChooseCircle key={step} {...props} />;
    case 'combat': return <Combat key={step} {...props} />;
    case 'ability': return <UseTileAbility key={step} {...props} />;
  }
}

function describeWait(match: Match, waitingFor: readonly PlayerId[], isBot: (player: PlayerId) => boolean): string {
  const people = waitingFor.filter((player) => !isBot(player));
  const names = (people.length > 0 ? people : waitingFor).map((player) => match.names[player]).join(' and ');
  const acting = match.queue[0] && getMonster(match.queue[0].monster);
  const isAre = names.includes(' and ') ? 'are' : 'is';
  switch (match.phase) {
    case 'combat': return people.length > 0 ? `${names} is choosing a target for ${acting!.name}.` : `${names}: ${acting!.name} is attacking.`;
    case 'ability': return `${names}: ${acting!.name} is using ${acting!.ability.name}.`;
    case 'choosing': return `${names} is picking a circle.`;
    case 'replacing': return `${names} is replacing a tile.`;
    default: return `${names} ${isAre} placing tiles.`;
  }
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
      <h1 className="title small">Pass the device to {match.names[player]}</h1>
      <p className="center muted">{PASS_TEXT[match.phase as keyof typeof PASS_TEXT]}</p>
      <button type="button" className="primary" onClick={onReady}>I'm {match.names[player]}</button>
      <LatestEvents log={match.log} />
      <div className="spacer" />
    </main>
  );
}
