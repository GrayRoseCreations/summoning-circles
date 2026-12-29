import { useState } from 'react';
import type { Level } from '../bots/roster';
import { clearMatch, cleanName, showKey } from '../net/rooms';
import { HUMAN, loadGame, newGame, randomBot, saveGame, type BotSpeed, type Game } from '../savedGame';
import { HostMatch } from './HostMatch';
import { useHostRoom } from './useHostRoom';

type Seat2 = 'open' | 'local' | 'bot';

interface OnlineGame { game: Game; guest: string | null }

export function LobbyScreen({ name, onOpenSettings }: { name: string; onOpenSettings: () => void }) {
  const [isPublic, setPublic] = useState(false);
  const [spectating, setSpectating] = useState(false);
  const [seat2, setSeat2] = useState<Seat2>('open');
  const [ready, setReady] = useState(false);
  const [speed, setSpeed] = useState<BotSpeed>('normal');
  const [level, setLevel] = useState<Level | 'any'>('any');
  const [unfinished] = useState(loadGame);
  const [online, setOnline] = useState<OnlineGame | null>(null);
  const [copied, setCopied] = useState(false);

  const hostName = cleanName(name);
  const [seat2Name, setSeat2Name] = useState('');
  const room = useHostRoom({
    hostName: spectating ? 'Bot (hidden)' : hostName,
    status: online ? 'playing' : 'open',
    seat2: seat2 === 'bot' ? 'Bot (hidden)' : seat2 === 'local' ? 'Player 2' : seat2Name
  }, isPublic);

  // The first person to join takes an open seat. Anyone after that watches.
  const guest = seat2 === 'open' ? room.members[0] : undefined;
  const guestName = guest?.name ?? '';
  if (guestName !== seat2Name) setSeat2Name(guestName);
  const watchers = room.members.length - (guest ? 1 : 0);

  const seatsFilled = seat2 !== 'open' || guest !== undefined;
  const isWaitingForGuest = guest !== undefined && !guest.isReady;
  const canStart = seatsFilled && (ready || spectating) && !isWaitingForGuest;

  const fillSeat2 = (seat: Seat2) => { setSeat2(seat); setReady(false); };
  const toggleSpectating = () => {
    // Watching means both seats are bots.
    fillSeat2(spectating ? 'open' : 'bot');
    setSpectating(!spectating);
  };

  const start = () => {
    const first = spectating ? randomBot(level) : HUMAN;
    const game = newGame([first, seat2 === 'bot' ? randomBot(level, first) : HUMAN], speed);
    // Two people sharing a device pass it around, which only works without an online audience.
    if (room.members.length === 0 || seat2 === 'local') {
      saveGame(game);
      window.location.hash = 'game';
      return;
    }
    const [bot1, bot2] = game.match.names;
    const names = [spectating ? bot1 : hostName, guest ? distinct(guest.name, hostName) : bot2] as const;
    setOnline({ game: { ...game, match: { ...game.match, names } }, guest: guest?.uid ?? null });
  };

  if (online && room.key) {
    const key = room.key;
    return (
      <HostMatch
        roomKey={key} firstGame={online.game} guest={online.guest} members={room.members}
        onExit={() => {
          clearMatch(key).catch(console.error);
          setOnline(null);
          setReady(false);
        }}
      />
    );
  }

  const copyLink = async () => {
    const link = new URL(`#room-${room.key}`, window.location.href).href;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      window.prompt('Copy this link:', link);
    }
  };

  return (
    <main className="page">
      <header className="row">
        <a className="button quiet" href="#main">Leave</a>
        <h1 className="title small">Lobby</h1>
        <button type="button" className="quiet" onClick={onOpenSettings}>Settings</button>
      </header>
      {room.key ? (
        <>
          <div className="panel row">
            <div><p className="muted">Lobby key</p><p><strong className="room-key">{showKey(room.key)}</strong></p></div>
            <button type="button" onClick={copyLink}>{copied ? 'Copied' : 'Copy invite link'}</button>
          </div>
          <div className="halves">
            <button type="button" aria-pressed={isPublic} onClick={() => setPublic(!isPublic)}>{isPublic ? 'Public' : 'Private'}</button>
            <button type="button" className="quiet" onClick={() => { room.close(); setCopied(false); }}>Close online lobby</button>
          </div>
          <p className="muted">{isPublic ? 'Listed on the main page.' : 'Only people with the key or link can join.'}</p>
        </>
      ) : (
        <button type="button" disabled={room.isOpening} onClick={room.open}>
          {room.isOpening ? 'Opening' : 'Invite someone online'}
        </button>
      )}
      {room.problem && <p className="warning" role="alert">{room.problem}</p>}
      <div className="panel row">
        <div><p className="muted">Seat 1</p><p><strong>{spectating ? 'Bot (you are watching)' : 'You'}</strong></p></div>
        <button type="button" className="quiet" onClick={toggleSpectating}>{spectating ? 'Take seat' : 'Spectate'}</button>
      </div>
      <div className="panel stack">
        <div>
          <p className="muted">Seat 2</p>
          <p><strong>
            {seat2 === 'bot' ? 'Bot (hidden)' : seat2 === 'local' ? 'Player 2 (this device)'
              : guest ? `${guest.name}, ${guest.isReady ? 'ready' : 'not ready yet'}` : 'Waiting for player'}
          </strong></p>
        </div>
        {!spectating && !guest && (seat2 !== 'open'
          ? <button type="button" className="quiet" onClick={() => fillSeat2('open')}>Empty this seat</button>
          : (
            <div className="halves">
              <button type="button" className="quiet" onClick={() => fillSeat2('local')}>Share device</button>
              <button type="button" className="quiet" onClick={() => fillSeat2('bot')}>Add bot</button>
            </div>
          ))}
        {watchers > 0 && <p className="muted">{watchers} watching</p>}
      </div>
      {seat2 === 'bot' && (
        <>
          <label className="panel row">
            Bot turn speed (this match)
            <select value={speed} onChange={(e) => setSpeed(e.target.value as BotSpeed)}>
              <option value="slow">Slow</option>
              <option value="normal">Normal</option>
              <option value="fast">Fast</option>
            </select>
          </label>
          <label className="panel row">
            Bot difficulty
            <select value={level} onChange={(e) => setLevel(e.target.value === 'any' ? 'any' : Number(e.target.value) as Level)}>
              <option value="any">Surprise me</option>
              <option value="1">Easy</option>
              <option value="2">Medium</option>
              <option value="3">Hard</option>
              <option value="4">Expert</option>
            </select>
          </label>
          <p className="muted">A bot's name and personality stay hidden until the game starts.</p>
        </>
      )}
      <div className="spacer" />
      {!spectating && (
        <button type="button" aria-pressed={ready} disabled={!seatsFilled} onClick={() => setReady(!ready)}>
          {ready ? 'Ready. Tap to undo' : 'Ready'}
        </button>
      )}
      <button type="button" className="primary" disabled={!canStart} onClick={start}>Start match</button>
      {isWaitingForGuest && <p className="muted center" role="status">Waiting for {guest.name} to tap Ready.</p>}
      {unfinished && unfinished.match.phase !== 'over' && <a className="center" href="#game">Continue your match</a>}
      <a className="center" href="#practice">Try the practice board</a>
    </main>
  );
}

const distinct = (guest: string, host: string) => (guest === host ? `${guest} 2` : guest);
