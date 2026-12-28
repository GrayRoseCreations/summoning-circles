import { getMonster } from '../data/monsters';
import { findCircles, sameCircle, type Circle } from './circles';
import {
  activeMonsters, canSummon, monsterName, withLog, withMonster, withPlayer,
  type Actor, type CircleChoice, type Match, type MonsterState
} from './state';

const PLAYERS = [0, 1] as const;
const NEW_MONSTER: MonsterState = { status: 'active', damage: 0, circle: null, stun: 0, rebirths: 0, lock: null };

/** Sends monsters off the field when their circle is broken, except those still waiting to act. */
export function desummonBroken(match: Match, waiting: readonly Actor[] = []): Match {
  let next = match;
  for (const player of PLAYERS) {
    const state = match.players[player];
    const circles = findCircles(state.field);
    for (const monster of activeMonsters(state)) {
      const { circle } = state.monsters[monster]!;
      const isIntact = circles.some((c) => c.monster === monster && sameCircle(c, circle!));
      if (isIntact || waiting.some((a) => a.player === player && a.monster === monster)) continue;
      next = withMonster(next, { player, monster }, { status: 'desummoned', circle: null, lock: null });
      next = withLog(next, `${monsterName(match, { player, monster })} is desummoned.`);
    }
  }
  return next;
}

/** Fills matching circles with monsters. Monsters with several circles are left for the player to choose. */
export function summonMonsters(match: Match): Match {
  const choices: CircleChoice[] = [];
  let next = match;
  for (const player of PLAYERS) {
    const state = match.players[player];
    const circles = findCircles(state.field);
    for (const monster of new Set(circles.map((c) => c.monster))) {
      if (!canSummon(state, monster)) continue;
      const options = circles.filter((c) => c.monster === monster);
      if (options.length > 1) choices.push({ player, monster, circles: options });
      else next = summon(next, { player, monster }, options[0]!);
    }
  }
  return { ...next, choices };
}

export function summon(match: Match, actor: Actor, circle: Circle): Match {
  const { monsters } = match.players[actor.player];
  const before = monsters[actor.monster] ?? NEW_MONSTER;
  const isRebirth = before.status === 'eliminated';
  const state: MonsterState = isRebirth
    ? { ...NEW_MONSTER, circle, rebirths: before.rebirths + 1 }
    : { ...before, status: 'active', circle };
  const name = getMonster(actor.monster).name;
  return withLog(
    withPlayer(match, actor.player, { monsters: { ...monsters, [actor.monster]: state } }),
    isRebirth ? `${monsterName(match, actor)} is reborn.` : `${match.names[actor.player]} summons ${name}.`
  );
}
