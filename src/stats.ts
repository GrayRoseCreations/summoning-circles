import { useEffect, useRef } from 'react';
import { getMonster } from './data/monsters';
import { activeMonsters, other, type Match, type PlayerId } from './rules/state';
import { add, tracker, type Row, type Use } from './track';

type Seats<T> = [T, T];
interface Run {
  id: string;
  /** Where the match was when it was last counted. */
  mark: string;
  progress: number;
  isDone: boolean;
  seconds: number;
  uses: Seats<Record<string, Use>>;
}
const KEY = 'summoning-circles-count';
const markOf = (match: Match) => `${match.log.length} ${match.log[match.log.length - 1] ?? ''}`;

function saved(match: Match): Run | null {
  try {
    const run = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Run | null;
    return run?.mark === markOf(match) ? run : null;
  } catch {
    return null;
  }
}
function keep(run: Run) {
  try { sessionStorage.setItem(KEY, JSON.stringify(run)); } catch { /* Only matters after a refresh. */ }
}

interface Table {
  match: Match;
  /** Names with a bot's difficulty in brackets, or plain for a person. */
  names: readonly [string, string];
  /** The seats played on this device. */
  seats: readonly PlayerId[];
  /** True where the rules run: a match on this device, or an online host. */
  isHost: boolean;
}

/** Counts a match for the owner's sheet: how it ended, and how each monster did. */
export function useStats(table: Table) {
  const latest = useRef(table);
  latest.current = table;
  const run = useRef<Run | null>(null);
  const { match } = table;

  useEffect(() => {
    const track = tracker();
    const { seats, isHost } = latest.current;
    // Someone who is only watching is not playing.
    if (!track || (!isHost && seats.length === 0)) return;
    let now = run.current;
    if (!now || (now.isDone && match.winner === null) || progressOf(match) < now.progress) {
      if (now && !now.isDone) track.end('Quit');
      now = saved(match);
      if (!now) {
        if (match.winner !== null) return;
        now = { id: `SC${track.code()}`, mark: '', progress: 0, isDone: false, seconds: 0, uses: [{}, {}] };
      }
      run.current = now;
      if (!now.isDone) begin(now, latest);
    }
    if (now.isDone) return;
    if (now.mark !== markOf(match)) count(now, match);
    now.mark = markOf(match);
    now.progress = progressOf(match);
    if (match.winner !== null) {
      now.isDone = true;
      track.end(resultFor(latest.current));
    }
    keep(now);
  }, [match]);

  useEffect(() => () => {
    const now = run.current;
    if (!now || now.isDone) return;
    tracker()?.end('Quit');
    keep(now);
  }, []);
}

function resultFor({ match, seats }: Table): string {
  if (match.winner === null) return 'Quit';
  return seats.length === 1 ? (match.winner === seats[0] ? 'Won' : 'Lost') : 'Finished';
}

function begin(run: Run, latest: { readonly current: Table }) {
  const started = Date.now() - run.seconds * 1000;
  const isBot = (player: PlayerId) => / bot\)?$|bot, /.test(latest.current.names[player]);
  const mode = () => {
    const { seats } = latest.current;
    if (window.location.hash !== '#game') return 'Online';
    return seats.length === 2 ? 'Shared device' : seats.length === 1 ? 'Against a bot' : 'Bots only';
  };
  const both = [0, 1] as const;
  const bots = () => both.filter(isBot);
  tracker()!.begin({
    id: run.id,
    before: run.seconds,
    sum: () => {
      run.seconds = Math.round((Date.now() - started) / 1000);
      return { Mode: mode(), Difficulty: levelOf(bots().map((b) => latest.current.names[b]).join()), Reached: reachedOf(latest.current.match), People: 2 - bots().length, Bots: bots().length };
    },
    rows: (result, { minutes, player }) => {
      const { match, seats, isHost, names } = latest.current;
      const me = seats[0] ?? 0;
      const counted = both.filter((p) => seats.includes(p) || (isHost && isBot(p)));
      return [
        ['Log Card Games', run.id, {
          Player: player, Game: 'Summoning Circles', Mode: mode(), Result: result, Opponent: isBot(other(me)) ? levelOf(names[other(me)]) + ' bot' : 'Person',
          Rounds: roundsOf(match), Minutes: minutes, 'Own Score': scoreOf(match, me), 'Other Score': scoreOf(match, other(me)), Reached: reachedOf(match)
        }],
        ...counted.flatMap((p) => Object.entries(run.uses[p]).map(([name, use], i): Row => {
          const [kind = '', title = ''] = name.split(':');
          return ['Log Card Use', `${run.id}-${p}-${i}`, {
            Match: run.id, Game: 'Summoning Circles', Who: isBot(p) ? levelOf(names[p]) + ' bot' : 'Person',
            Result: match.winner === null ? 'Not finished' : match.winner === p ? 'Won' : 'Lost', Kind: kind, Name: title, ...use
          }];
        }))
      ];
    }
  });
}

const levelOf = (name: string) => /(Easy|Medium|Normal|Hard|Expert)/.exec(name)?.[1] ?? '';
const progressOf = (match: Match) => match.log.length;
const roundsOf = (match: Match) => match.round;
const reachedOf = (match: Match) => `Round ${match.round}`;
/** Health left. */
const scoreOf = (match: Match, player: PlayerId) => match.players[player].health;

/** Adds the log lines since last time. */
function count(run: Run, match: Match) {
  let attacker: { player: PlayerId; name: string } | null = null;
  /** The monster a line starts with, such as "Ann's Griffin is eliminated." */
  const read = (line: string, rest: RegExp) => {
    for (const player of [0, 1] as const) {
      const start = `${match.names[player]}'s `;
      const found = line.startsWith(start) ? rest.exec(line.slice(start.length)) : null;
      if (found) return { player, name: `Monster:${found[1]}`, amount: Number(found[2] ?? 0) };
    }
    return null;
  };
  // An attack and what follows from it always arrive together.
  for (const line of match.log.slice(run.progress)) {
    for (const player of [0, 1] as const) {
      const start = `${match.names[player]} summons `;
      if (line.startsWith(start)) add(run.uses[player], `Monster:${line.slice(start.length, -1)}`, 'Times');
    }
    const attack = read(line, /^(.+?) attacks .+, (\d+) damage\.$/);
    if (attack) {
      attacker = attack;
      add(run.uses[attack.player], attack.name, 'Attacks');
      add(run.uses[attack.player], attack.name, 'Damage', attack.amount);
    }
    const reflected = read(line, /^(.+) takes (\d+) reflected damage\.$/);
    if (reflected) {
      attacker = { player: other(reflected.player), name: `Monster:${getMonster('obsidian-behemoth').name}` };
      add(run.uses[attacker.player], attacker.name, 'Damage', reflected.amount);
    }
    const fallen = read(line, /^(.+) is eliminated\.$/);
    if (fallen) {
      add(run.uses[fallen.player], fallen.name, 'Deaths');
      if (attacker) add(run.uses[attacker.player], attacker.name, 'Kills');
    }
    const healed = read(line, /^(.+) heals (\d+)\.$/);
    if (healed) add(run.uses[healed.player], healed.name, 'Healing', healed.amount);
  }
  if (match.winner !== null) {
    for (const player of [0, 1] as const) {
      for (const id of activeMonsters(match.players[player])) add(run.uses[player], `Monster:${getMonster(id).name}`, 'Left Standing');
    }
  }
}
