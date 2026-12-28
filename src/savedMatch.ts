import type { Match } from './rules/state';

// Kept for this browser tab only, so a refresh doesn't lose the match.
// Change the number whenever the shape of a match changes.
const KEY = 'summoning-circles-match-2';

export function loadMatch(): Match | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Match | null;
  } catch {
    return null;
  }
}

export function saveMatch(match: Match): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(match));
  } catch {
    // The match still works, but a refresh will lose it.
  }
}

export function clearMatch(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was saved.
  }
}
