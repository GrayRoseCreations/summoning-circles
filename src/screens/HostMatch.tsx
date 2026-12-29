import { useEffect, useRef, useState } from 'react';
import { forcedAction } from '../bots/decide';
import { sendView, watchMoves, type Member } from '../net/rooms';
import { watchConnected } from '../net/store';
import { applyRemoteMove, viewFor } from '../net/view';
import { act, type Action } from '../rules/match';
import type { PlayerId } from '../rules/state';
import { describeSeat, newGame, type Game } from '../savedGame';
import { MatchView } from './MatchView';
import { useBots } from './useBots';
import { useTurnTimer } from './useTurnTimer';

interface Props {
  roomKey: string;
  firstGame: Game;
  /** The person in seat 2, or null when a bot has it. */
  guest: string | null;
  members: readonly Member[];
  onExit: () => void;
}

/** An online match on the host's device, which runs the rules for everyone. */
export function HostMatch({ roomKey, firstGame, guest, members, onExit }: Props) {
  const [game, setGame] = useState(firstGame);
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const { match, seats } = game;
  const isBot = (player: PlayerId) => seats[player].kind === 'bot';

  // Moves arrive outside of rendering, and two can arrive together, so they need the newest match.
  const latest = useRef(game);
  const update = (next: Game) => {
    latest.current = next;
    setGame(next);
  };
  const send = (action: Action) => {
    update({ ...latest.current, match: act(latest.current.match, action, Math.random) });
    setErrors({});
  };

  const endStuckTurn = useBots(game, send);
  const secondsLeft = useTurnTimer(match, (player) => !isBot(player), (player) =>
    send(forcedAction(latest.current.match, player, Math.random)));

  const lastMove = useRef<Record<string, string>>({});
  useEffect(() => watchMoves(roomKey, (moves) => {
    for (const { uid, id, action } of moves) {
      if (uid !== guest || lastMove.current[uid] === id) continue;
      lastMove.current[uid] = id;
      try {
        update({ ...latest.current, match: applyRemoteMove(latest.current.match, 1, action, Math.random) });
        setErrors({});
      } catch (error) {
        setErrors({ [uid]: error instanceof Error ? error.message : 'That move is not allowed' });
      }
    }
  }), [roomKey, guest]);

  // The server clears the views if this connection drops, so they are sent again after each reconnect.
  const [connections, setConnections] = useState(0);
  useEffect(() => watchConnected(() => setConnections((count) => count + 1)), []);

  // Everyone gets their own view, including people who join late.
  const version = useRef(0);
  const audience = members.map((member) => member.uid).join();
  useEffect(() => {
    version.current++;
    for (const uid of audience ? audience.split(',') : []) {
      const seat = uid === guest ? 1 : null;
      sendView(roomKey, uid, {
        version: version.current, match: viewFor(match, seat), seat,
        descriptions: [describeSeat(seats[0]), describeSeat(seats[1])], error: errors[uid] ?? ''
      }).catch(console.error);
    }
  }, [match, errors, audience, roomKey, guest, connections]);

  const isGuestAway = guest !== null && !members.some((member) => member.uid === guest);
  return (
    <MatchView
      match={match}
      board={{
        descriptions: [describeSeat(seats[0]), describeSeat(seats[1])],
        viewer: 0,
        exit: { label: 'Back to lobby', run: onExit },
        secondsLeft,
        notice: isGuestAway ? `${match.names[1]} is disconnected. Their turns play at random when time runs out.` : undefined
      }}
      controls={isBot(0) ? [] : [0]}
      isBot={isBot}
      send={send}
      onPlayAgain={() => {
        const next = newGame(seats, game.speed);
        update({ ...next, match: { ...next.match, names: match.names } });
      }}
      onEndStuckTurn={endStuckTurn}
    />
  );
}
