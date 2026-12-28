import { useState } from 'react';
import { MatchBoard, type SideTaps } from '../components/MatchBoard';
import { getMonster, type MonsterId } from '../data/monsters';
import { findCircles, type Circle } from '../rules/circles';
import { attackOptions, type Target } from '../rules/combat';
import type { Action } from '../rules/match';
import { healthLeft, other, playerName, statsOf, type Match, type PlayerId } from '../rules/state';
import { canTarget, type TileAbility } from '../rules/tileAbilities';

interface Props { match: Match; send: (action: Action) => void }

const circleLabel = (circle: Circle) => `Circle at row ${circle.lowest.row + 1}, space ${circle.lowest.col + 1}`;

export function ChooseCircle({ match, send }: Props) {
  const { player, monster, circles } = match.choices[0]!;
  const name = getMonster(monster).name;
  const options = circles.map((circle) => ({
    circle, label: circleLabel(circle), run: () => send({ type: 'choose-circle', circle })
  }));
  return (
    <MatchBoard match={match} taps={(side) => (side === player ? { circleTaps: options } : {})}>
      <p role="status"><strong>{playerName(player)}: place {name}</strong></p>
      <p>{circles.length} circles can summon it. Tap one of the outlined ones.</p>
      <div className="targets">
        {options.map((o) => <button key={o.label} type="button" onClick={o.run}>{o.label}</button>)}
      </div>
    </MatchBoard>
  );
}

export function Combat({ match, send }: Props) {
  const [picked, setPicked] = useState<readonly MonsterId[]>([]);
  const actor = match.queue[0]!;
  const enemyId = other(actor.player);
  const enemy = match.players[enemyId];
  const { ability, name } = getMonster(actor.monster);
  const { attack } = statsOf(match.players[actor.player], actor.monster);
  const { targets, hits } = attackOptions(match);
  const attackAll = hits === targets.length;
  const attackTargets = (chosen: readonly Target[]) => send({ type: 'attack', targets: chosen });

  const pick = (id: MonsterId) => {
    const next = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
    if (next.length < hits) setPicked(next);
    else attackTargets(next.map((p) => ({ kind: 'monster', id: p })));
  };
  const isTarget = (id: MonsterId) => targets.some((t) => t.kind === 'monster' && t.id === id);
  const taps = (player: PlayerId): SideTaps => ({
    monster: (id) => player === enemyId && isTarget(id)
      ? {
        label: `Attack ${getMonster(id).name}, ${healthLeft(enemy, id)} Health`,
        selected: picked.includes(id),
        run: () => (attackAll ? attackTargets(targets) : pick(id))
      }
      : undefined
  });

  return (
    <MatchBoard match={match} taps={taps}>
      <p role="status">
        <strong>{playerName(actor.player)}: {name}'s turn</strong> (Attack {attack}).{' '}
        {attackAll ? '' : hits === 1 ? 'Pick a target.' : `Pick ${hits} targets.`}
      </p>
      <p className="muted">{ability.name}: {ability.text}</p>
      {attackAll && targets.length > 1
        ? <button type="button" onClick={() => attackTargets(targets)}>Attack all {targets.length} monsters</button>
        : (
          <div className="targets">
            {targets.map((target) => target.kind === 'player'
              ? <button key="player" type="button" onClick={() => attackTargets([target])}>Attack {playerName(enemyId)}</button>
              : (
                <button key={target.id} type="button" aria-pressed={picked.includes(target.id)} onClick={() => pick(target.id)}>
                  {getMonster(target.id).name}, {healthLeft(enemy, target.id)} HP
                </button>
              ))}
          </div>
        )}
    </MatchBoard>
  );
}

type TileUser = 'harpy' | 'cloud-serpent' | 'tempest-siren' | 'griffin';
const HELP: Record<TileUser, string> = {
  harpy: 'Tap a tile on either field, then pick a direction.',
  'cloud-serpent': 'Tap two tiles on the same field.',
  'tempest-siren': 'Tap a tile on either field. Its owner has to replace it.',
  griffin: 'Tap a circle on either field to protect its 3 tiles from abilities.'
};

/** After attacking, a monster may change or lock tiles on either field. */
export function UseTileAbility({ match, send }: Props) {
  const [picked, setPicked] = useState<{ player: PlayerId; spaces: readonly string[] } | null>(null);
  const actor = match.queue[0]!;
  const monster = getMonster(actor.monster);
  const user = actor.monster as TileUser;
  const use = (ability: TileAbility) => send({ type: 'ability', ability });

  const pickTile = (player: PlayerId, space: string) => {
    const before = user === 'cloud-serpent' && picked?.player === player ? picked.spaces : [];
    const spaces = before.includes(space) ? before.filter((s) => s !== space) : [...before, space].slice(-2);
    setPicked({ player, spaces });
  };
  const taps = (player: PlayerId): SideTaps => {
    if (user === 'griffin') {
      const circles = findCircles(match.players[player].field).filter((c) => c.tiles.every((s) => canTarget(match, player, s)));
      return {
        circleTaps: circles.map((circle) => ({ circle, label: circleLabel(circle), run: () => use({ kind: 'lock', player, circle }) }))
      };
    }
    return {
      onTapTile: (space) => pickTile(player, space),
      tappable: (space) => canTarget(match, player, space),
      highlighted: picked?.player === player ? picked.spaces : []
    };
  };
  const [first, second] = picked?.spaces ?? [];

  return (
    <MatchBoard match={match} taps={taps}>
      <p role="status"><strong>{playerName(actor.player)}: {monster.name} can use {monster.ability.name}</strong></p>
      <p>{HELP[user]}</p>
      <div className="targets">
        {picked && first && user === 'harpy' && (
          <>
            <button type="button" onClick={() => use({ kind: 'spin', player: picked.player, space: first, turns: 1 })}>Spin right</button>
            <button type="button" onClick={() => use({ kind: 'spin', player: picked.player, space: first, turns: 2 })}>Spin left</button>
          </>
        )}
        {picked && first && second && user === 'cloud-serpent' && (
          <button type="button" className="primary" onClick={() => use({ kind: 'swap', player: picked.player, spaces: [first, second] })}>Swap tiles</button>
        )}
        {picked && first && user === 'tempest-siren' && (
          <button type="button" className="primary" onClick={() => use({ kind: 'discard', player: picked.player, space: first })}>Replace this tile</button>
        )}
        <button type="button" className="quiet" onClick={() => use({ kind: 'skip' })}>Skip</button>
      </div>
    </MatchBoard>
  );
}
