import { Dialog } from './Dialog';

/** Sending is connected in Phase 7, after player login. */
export function SuggestionDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Send a suggestion" onClose={onClose}>
      <label className="stack">
        About
        <select defaultValue="summoning-circles">
          <option value="summoning-circles">Summoning Circles</option>
          <option value="killer-escape">Killer Escape</option>
          <option value="general">General suggestion</option>
        </select>
      </label>
      <label className="stack">
        Your suggestion
        <textarea rows={5} maxLength={2000} />
      </label>
      <p className="muted">Sending is not available yet.</p>
      <button type="button" className="primary" disabled>Send</button>
    </Dialog>
  );
}
