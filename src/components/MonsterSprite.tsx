import type { Monster } from '../data/monsters';

export const spriteUrl = (monster: Monster, pose: 1 | 2) => `./monsters/${monster.id}-${pose}.png`;

/** Pixel art that flips between two poses. */
export function MonsterSprite({ monster, size }: { monster: Monster; size: number }) {
  return (
    <span className="sprite" style={{ width: size, height: size }} aria-hidden="true">
      <img src={spriteUrl(monster, 1)} alt="" className="pose-1" />
      <img src={spriteUrl(monster, 2)} alt="" className="pose-2" />
    </span>
  );
}
