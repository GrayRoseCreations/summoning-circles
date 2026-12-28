import { useEffect, useState } from 'react';
import { actingPlayers, decide, forcedAction } from '../bots/decide';
import { act, type Action } from '../rules/match';
import type { PlayerId } from '../rules/state';
import type { Bot } from '../bots/roster';
import type { BotSpeed, Game } from '../savedGame';

const DELAY: Record<BotSpeed, number> = { slow: 2600, normal: 1400, fast: 450 };
const STUCK_AFTER = 20_000;

/** Plays bot turns. Returns a way to end the turn of a bot that is stuck, once it has been stuck for 20 seconds. */
export function useBots({ match, seats, speed }: Game, send: (action: Action) => void): (() => void) | null {
  const [stuckStep, setStuckStep] = useState<typeof match | null>(null);
  const player = actingPlayers(match).find((p) => seats[p].kind === 'bot');
  const isAllBots = seats.every((seat) => seat.kind === 'bot');

  useEffect(() => {
    if (player === undefined) return;
    // Bots plan while a human is planning too, so only turns the players watch are slowed down.
    const isWatched = isAllBots || (match.phase !== 'opening' && match.phase !== 'placing');
    const turn = setTimeout(() => {
      try {
        const action = decide(match, player, botAt(seats, player), Math.random);
        act(match, action, Math.random);
        send(action);
      } catch (error) {
        console.error('Bot turn failed', error);
      }
    }, isWatched ? DELAY[speed] : 0);
    const stuck = setTimeout(() => {
      if (isAllBots) send(forcedAction(match, player, Math.random));
      else setStuckStep(match);
    }, STUCK_AFTER);
    return () => {
      clearTimeout(turn);
      clearTimeout(stuck);
    };
    // A new match object means the last action went through.
  }, [match]);

  if (player === undefined || stuckStep !== match) return null;
  return () => send(forcedAction(match, player, Math.random));
}

function botAt(seats: Game['seats'], player: PlayerId): Bot {
  const seat = seats[player];
  if (seat.kind !== 'bot') throw new Error('No bot in this seat');
  return seat.bot;
}
