import type { Song } from './engine';

/** A slow, mysterious waltz. */
export const MENU_SONG: Song = {
  bar: 1.95,
  chords: [
    'Dm', 'C', 'Bb', 'A', 'Dm', 'C', 'Bb', 'A',
    'F', 'C', 'Gm', 'A', 'Bb', 'C', 'Dm', 'Dm'
  ],
  lead: [
    'D5 - - E5 F5 -',
    'E5 - C5 - G4 -',
    'D5 - - C5 Bb4 -',
    'A4 - - - C#5 -',
    'D5 - - E5 F5 -',
    'G5 - E5 - C5 -',
    'F5 - D5 - Bb4 -',
    'A4 - - - - .',
    'A5 - F5 - C5 -',
    'G5 - E5 - C5 -',
    'Bb5 - A5 - G5 -',
    'E5 - C#5 - A4 -',
    'D5 - F5 - Bb5 -',
    'C6 - G5 - E5 -',
    'D5 - - - A4 -',
    'D5 - - - - .'
  ],
  bass: ['1 - - 5 - .'],
  chime: ['0 1 2 3 4 5 4 3 2 1 2 1'],
  drums: ['k . . . h . . . h . . .']
};

/** A bold battle march. */
export const MATCH_SONG: Song = {
  bar: 1.74,
  chords: [
    'Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'A',
    'F', 'C', 'Gm', 'Dm', 'Bb', 'C', 'A', 'A'
  ],
  lead: [
    'D5 D5 . D5 F5 - E5 D5',
    'A5 - - F5 D5 - F5 -',
    'D5 - F5 - Bb5 - A5 F5',
    'G5 - E5 - C5 - E5 -',
    'D5 D5 . D5 F5 - E5 D5',
    'A5 - - D6 A5 - F5 -',
    'G5 - Bb5 - A5 - G5 -',
    'E5 - C#5 - A4 - - -',
    'A5 - C6 - A5 - F5 -',
    'G5 - E5 - C5 - G5 -',
    'Bb5 - A5 G5 D5 - G5 -',
    'F5 - A5 - D5 - - -',
    'Bb4 - D5 - F5 - D5 -',
    'C5 - E5 - G5 - E5 -',
    'C#5 - E5 - A5 - G5 -',
    'E5 - C#5 - A4 - . .'
  ],
  bass: ['1 . 1 8 1 . 5 8'],
  chime: ['0 1 2 3 2 1 0 1 2 3 4 3 2 1 2 1'],
  drums: ['k . . h s . h . k . k h s . h .']
};
