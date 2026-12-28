import { useState } from 'react';

export function LobbyScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [isPublic, setPublic] = useState(false);
  const [spectating, setSpectating] = useState(false);
  const [hasBot, setHasBot] = useState(false);
  const [ready, setReady] = useState(false);
  const seatsFilled = hasBot;
  const canStart = seatsFilled && (spectating || ready);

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
      <div className="panel row">
        <div><p className="muted">Seat 2</p><p><strong>{hasBot ? 'Bot (hidden)' : 'Waiting for player'}</strong></p></div>
        <button type="button" className="quiet" onClick={() => { setHasBot(!hasBot); setReady(false); }}>
          {hasBot ? 'Remove bot' : 'Add bot'}
        </button>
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
        ? <a className="button primary" href="#game">Start match</a>
        : <button type="button" className="primary" disabled>Start match</button>}
      {!seatsFilled && <p className="muted center">Fill both seats to start.</p>}
    </main>
  );
}
