import { useState } from 'react';
import { clearMatch, loadMatch } from '../savedMatch';

const SEAT_2 = { empty: 'Waiting for player', local: 'Player 2 (this device)', bot: 'Bot (hidden)' };

export function LobbyScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [isPublic, setPublic] = useState(false);
  const [spectating, setSpectating] = useState(false);
  const [seat2, setSeat2] = useState<keyof typeof SEAT_2>('empty');
  const [ready, setReady] = useState(false);
  const [unfinished] = useState(loadMatch);
  const hasBot = seat2 === 'bot';
  const seatsFilled = seat2 !== 'empty';
  // Bots and online players are added in later phases.
  const canStart = ready && seat2 === 'local' && !spectating;
  const fillSeat2 = (seat: keyof typeof SEAT_2) => { setSeat2(seat); setReady(false); };

  return (
    <main className="page">
      <header className="row">
        <a className="button quiet" href="#main">Leave</a>
        <h1 className="title small">Lobby</h1>
        <button type="button" className="quiet" onClick={onOpenSettings}>Settings</button>
      </header>
      <div className="panel row">
        <div><p className="muted">Lobby key</p><p>Made when online play opens</p></div>
        <button type="button" disabled>Copy</button>
      </div>
      <button type="button" aria-pressed={isPublic} onClick={() => setPublic(!isPublic)}>
        {isPublic ? 'Public: listed on the main page' : 'Private: key required'}
      </button>
      <div className="panel row">
        <div><p className="muted">Seat 1</p><p><strong>{spectating ? 'Bot (you are watching)' : 'You'}</strong></p></div>
        <button type="button" className="quiet" onClick={() => { setSpectating(!spectating); setReady(false); }}>
          {spectating ? 'Take seat' : 'Spectate'}
        </button>
      </div>
      <div className="panel stack">
        <div><p className="muted">Seat 2</p><p><strong>{SEAT_2[seat2]}</strong></p></div>
        {seatsFilled
          ? <button type="button" className="quiet" onClick={() => fillSeat2('empty')}>Empty this seat</button>
          : (
            <div className="halves">
              <button type="button" className="quiet" onClick={() => fillSeat2('local')}>Share device</button>
              <button type="button" className="quiet" onClick={() => fillSeat2('bot')}>Add bot</button>
            </div>
          )}
      </div>
      {(hasBot || spectating) && (
        <>
          <label className="panel row">
            Bot turn speed (this match)
            <select defaultValue="normal">
              <option value="slow">Slow</option>
              <option value="normal">Normal</option>
              <option value="fast">Fast</option>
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
      {canStart
        ? <a className="button primary" href="#game" onClick={clearMatch}>Start match</a>
        : <button type="button" className="primary" disabled>Start match</button>}
      {(hasBot || spectating) && <p className="muted center">Bots can't play yet. Choose Share device for seat 2.</p>}
      {unfinished && unfinished.phase !== 'over' && <a className="center" href="#game">Continue your match</a>}
      <a className="center" href="#practice">Try the practice board</a>
    </main>
  );
}
