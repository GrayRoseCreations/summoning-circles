import { useEffect, useState } from 'react';
import { act, type Action } from '../rules/match';
import type { PlayerId } from '../rules/state';
import { describeSeat, HUMAN, loadGame, newGame, saveGame } from '../savedGame';
import { MatchView } from './MatchView';
import { useBots } from './useBots';

/** A match on one device, between any mix of players and bots. */
export function MatchScreen() {
  const [game, setGame] = useState(() => loadGame() ?? newGame([HUMAN, HUMAN], 'normal'));
  const { match, seats } = game;

  useEffect(() => saveGame(game), [game]);

  const send = (action: Action) => setGame({ ...game, match: act(match, action, Math.random) });
  const endStuckTurn = useBots(game, send);
  const isBot = (player: PlayerId) => seats[player].kind === 'bot';

  return (
    <MatchView
      match={match}
      board={{
        descriptions: [describeSeat(seats[0]), describeSeat(seats[1])],
        viewer: 0,
        exit: { label: 'Back to lobby', run: () => { window.location.hash = 'lobby'; } }
      }}
      controls={([0, 1] as const).filter((player) => !isBot(player))}
      isBot={isBot}
      send={send}
      onPlayAgain={() => setGame(newGame(seats, game.speed))}
      onEndStuckTurn={endStuckTurn}
    />
  );
}
