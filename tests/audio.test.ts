import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chordOf, pitchOf, readLine } from '../src/audio/engine';
import { MATCH_SONG, MENU_SONG } from '../src/audio/songs';
import { forcedAction } from '../src/bots/decide';
import { act, newMatch } from '../src/rules/match';
import { cuesBetween } from '../src/screens/matchSounds';
import { battle, dice, seeded } from './helpers';

test('every line of the music can be played', () => {
  for (const song of [MENU_SONG, MATCH_SONG]) {
    assert.equal(song.lead.length, song.chords.length);
    song.chords.forEach(chordOf);
    for (const line of song.lead) for (const { word } of readLine(line)) pitchOf(word);
    for (const line of [...song.bass, ...song.chime]) for (const { word } of readLine(line)) assert.ok(/^\d$/.test(word));
    for (const line of song.drums) for (const { word } of readLine(line)) assert.ok(/^[ksh]+$/.test(word));
  }
});

test('attacks, summons and the end of a match are heard', () => {
  const start = battle([['griffin', '1-0']], [['harpy', '1-0']], [[0, 'griffin'], [1, 'harpy']]);
  const hit = act(start, { type: 'attack', targets: [{ kind: 'monster', id: 'harpy' }] }, dice([4, 4], [1, 2]));
  const cues = cuesBetween(start, hit, [0]);
  assert.ok(cues.includes('hit') || cues.includes('eliminated'), cues.join());

  const random = seeded(8);
  let match = newMatch(random);
  const heard = new Set<string>();
  for (let i = 0; i < 4000 && match.phase !== 'over'; i++) {
    const before = match;
    const player = match.phase === 'opening' || match.phase === 'placing' ? (match.pending[0] ? 1 : 0) : 0;
    match = act(match, forcedAction(match, player, random), random);
    cuesBetween(before, match, [0]).forEach((cue) => heard.add(cue));
  }
  for (const cue of ['round', 'tile', 'summon']) assert.ok(heard.has(cue), `${cue} was never heard`);
  assert.ok(match.phase !== 'over' || heard.has('victory') || heard.has('defeat'));
});
