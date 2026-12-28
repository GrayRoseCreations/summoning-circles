import { useEffect, useState } from 'react';
import { actingPlayers } from '../bots/decide';
import { LatestEvents, MatchBoard } from '../components/MatchBoard';
import { getMonster } from '../data/monsters';
import { act, type Action } from '../rules/match';
import type { Match, PlayerId } from '../rules/state';
import { describeSeat, HUMAN, loadGame, newGame, saveGame } from '../savedGame';
import { ChooseCircle, Combat, UseTileAbility } from './CombatScreens';
import { Opening, Placing, ReplaceTile } from './PlanningScreens';
import { useBots } from './useBots';

/** A match on one device, between any mix of players and bots. */
export function MatchScreen() {
  const [game, setGame] = useState(() => loadGame() ?? newGame([HUMAN, HUMAN], 'normal'));
  // Hands are secret, so two players sharing a device each confirm they hold it before theirs is shown.
  const [holder, setHolder] = useState<PlayerId | null>(null);
  const { match, seats } = game;

  useEffect(() => saveGame(game), [game]);

  const send = (action: Action) => {
    setGame({ ...game, match: act(match, action, Math.random) });
    setHolder(null);
  };
  const endStuckTurn = useBots(game, send);
  const isBot = (player: PlayerId) => seats[player].kind === 'bot';
  const info = [describeSeat(seats[0]), describeSeat(seats[1])] as const;

  if (match.phase === 'over') {
    return (
      <MatchBoard match={match} info={info}>
        <h1 className="title small">{match.names[match.winner!]} wins!</h1>
        <button type="button" className="primary" onClick={() => setGame(newGame(seats, game.speed))}>Play again</button>
      </MatchBoard>
    );
  }

  const waitingFor = actingPlayers(match);
  const human = waitingFor.find((player) => !isBot(player));
  if (human === undefined) {
    return (
      <MatchBoard match={match} info={info}>
        <p role="status"><strong>{botStatus(match, waitingFor[0]!)}</strong></p>
        {endStuckTurn && <button type="button" onClick={endStuckTurn}>End this bot's turn</button>}
      </MatchBoard>
    );
  }

  const isPlanning = match.phase === 'opening' || match.phase === 'placing' || match.phase === 'replacing';
  if (isPlanning && holder !== human && !seats.some((seat) => seat.kind === 'bot')) {
    return <PassDevice match={match} player={human} onReady={() => setHolder(human)} />;
  }
  // The log grows as monsters act, so using it as the key clears half-made picks.
  const step = match.log.length;
  const props = { match, send, info };
  switch (match.phase) {
    case 'opening': return <Opening key={human} {...props} player={human} />;
    case 'placing': return <Placing key={human} {...props} player={human} />;
    case 'replacing': return <ReplaceTile key={step} {...props} player={human} />;
    case 'choosing': return <ChooseCircle key={step} {...props} />;
    case 'combat': return <Combat key={step} {...props} />;
    case 'ability': return <UseTileAbility key={step} {...props} />;
  }
}

function botStatus(match: Match, player: PlayerId): string {
  const name = match.names[player];
  const acting = match.queue[0] && getMonster(match.queue[0].monster);
  switch (match.phase) {
    case 'combat': return `${name}: ${acting!.name} is attacking.`;
    case 'ability': return `${name}: ${acting!.name} is using ${acting!.ability.name}.`;
    case 'choosing': return `${name} is picking a circle.`;
    case 'replacing': return `${name} is replacing a tile.`;
    default: return `${match.names[0]} and ${match.names[1]} are placing tiles.`;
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
