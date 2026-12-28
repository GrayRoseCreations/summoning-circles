import type { KeyboardEvent } from 'react';
import {
  arcShapes, centerOf, circleCenter, FIELD_HEIGHT, FIELD_WIDTH, hexPath, SPACES, spaceKey,
  type Point, type Space, type Tile
} from '../board/geometry';
import { ELEMENT_INFO, elementColor, portalColor } from '../data/elements';
import { getMonster, type MonsterId } from '../data/monsters';
import type { Circle, FieldTiles } from '../rules/circles';
import { spriteUrl } from './MonsterSprite';

export interface SummonedMonster {
  id: MonsterId;
  lowestTile: Space;
  health: number;
  /** Turns it still has to skip. */
  stun?: number;
  /** Not confirmed yet, taking its turn, or picked as a target. */
  mark?: 'preview' | 'acting' | 'selected';
  /** When given, the monster can be tapped. */
  tap?: Tap;
}

export interface Tap { label: string; run: () => void }

export interface FieldProps {
  label: string;
  tiles: FieldTiles;
  monsters: readonly SummonedMonster[];
  /** Spaces to outline, such as tiles not confirmed yet. */
  highlighted?: readonly string[];
  /** Tiles protected from abilities. */
  locked?: readonly string[];
  /** Circles that can be tapped. */
  circleTaps?: readonly (Tap & { circle: Circle })[];
  /** When given, empty spaces can be tapped to place a tile. */
  onPlace?: (space: Space) => void;
  /** When given, these tiles can be tapped. */
  onTapTile?: (key: string) => void;
  tappable?: (key: string) => boolean;
}

export function Field({
  label, tiles, monsters, highlighted = [], locked = [], circleTaps = [], onPlace, onTapTile, tappable = () => true
}: FieldProps) {
  const isInteractive = onPlace || onTapTile || circleTaps.length > 0 || monsters.some((m) => m.tap);
  return (
    <svg className="field" viewBox={`-1 -1 ${FIELD_WIDTH + 2} ${FIELD_HEIGHT + 2}`} role={isInteractive ? 'group' : 'img'} aria-label={label}>
      {SPACES.map((space) => {
        const key = spaceKey(space);
        const tile = tiles[key];
        const center = centerOf(space);
        if (!tile) return <EmptySpace key={key} space={space} center={center} onPlace={onPlace} />;
        const tap = onTapTile && tappable(key) ? () => onTapTile(key) : undefined;
        return (
          <g key={key} {...(tap && button(`Row ${space.row + 1}, space ${space.col + 1}: ${describeTile(tile)}`, tap))}>
            <path d={hexPath(center)} className="hex placed" />
            <Arcs tile={tile} center={center} />
          </g>
        );
      })}
      {locked.map((key) => <Outline key={key} space={key} className="locked" />)}
      {highlighted.map((key) => <Outline key={key} space={key} className="highlight" />)}
      {monsters.map((summoned) => <Portal key={`${summoned.id} ${spaceKey(summoned.lowestTile)}`} summoned={summoned} />)}
      {circleTaps.map(({ circle, label: name, run }) => {
        const { x, y } = circleCenter(circle.lowest);
        return <circle key={name} cx={x} cy={y} r={24} {...button(name, run)} className="circle-tap" />;
      })}
    </svg>
  );
}

function Outline({ space, className }: { space: string; className: string }) {
  const [row, col] = space.split('-').map(Number) as [number, number];
  return <path d={hexPath(centerOf({ row, col }))} className={className} />;
}

/** Makes an SVG shape work as a button for touch, mouse and keyboard. */
function button(label: string, onPress: () => void) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    className: 'tap',
    onClick: onPress,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      onPress();
    }
  };
}

function EmptySpace({ space, center, onPlace }: { space: Space; center: Point; onPlace?: (space: Space) => void }) {
  if (!onPlace) return <path d={hexPath(center)} className="hex" />;
  const label = `Row ${space.row + 1}, space ${space.col + 1}: place tile`;
  return <path d={hexPath(center)} {...button(label, () => onPlace(space))} className="hex open" />;
}

function Portal({ summoned }: { summoned: SummonedMonster }) {
  const monster = getMonster(summoned.id);
  const { x, y } = circleCenter(summoned.lowestTile);
  const box = { x: x - 16, y: y - 17, width: 32, height: 32 };
  const { mark, tap, stun = 0 } = summoned;
  const label = `${monster.name}, ${summoned.health} Health${stun ? `, stunned for ${stun} more turns` : ''}`;
  return (
    <g {...(tap && button(tap.label, tap.run))} className={`portal-${mark ?? (tap ? 'target' : 'idle')}`}>
      <title>{label}</title>
      {(mark === 'acting' || tap) && <circle cx={x} cy={y} r={25} className="ring" />}
      <circle cx={x} cy={y} r={22} fill={portalColor(monster.main, monster.second)} stroke="#e8c77a" />
      <circle cx={x} cy={y} r={18.5} fill="#15122b" />
      <image {...box} href={spriteUrl(monster, 1)} className="pose-1" />
      <image {...box} href={spriteUrl(monster, 2)} className="pose-2" />
      <circle cx={x + 17} cy={y + 15} r={8} fill="#e8c77a" />
      <text x={x + 17} y={y + 18.5} textAnchor="middle" className="health">{summoned.health}</text>
      {stun > 0 && (
        <>
          <circle cx={x - 17} cy={y + 15} r={8} fill="#b06ad1" />
          <text x={x - 17} y={y + 18.5} textAnchor="middle" className="health">z{stun}</text>
        </>
      )}
    </g>
  );
}

function Arcs({ tile, center, letters = false }: { tile: Tile; center: Point; letters?: boolean }) {
  return arcShapes(center).map((shape, i) => {
    const element = tile[i as 0 | 1 | 2];
    return (
      <g key={i}>
        <path d={shape.path} fill={elementColor(element)} />
        {letters && (
          <text x={shape.label.x} y={shape.label.y} textAnchor="middle" className="letter" fill={element === 'air' ? '#15122b' : '#ffffff'}>
            {ELEMENT_INFO[element].letter}
          </text>
        )}
      </g>
    );
  });
}

export const describeTile = (tile: Tile) => tile.map((element) => ELEMENT_INFO[element].name).join(', ');

/** One tile drawn on its own, for the hand. */
export function TileIcon({ tile }: { tile: Tile }) {
  const center = { x: 26, y: 30 };
  return (
    <svg className="tile" viewBox="-1 -1 54 62" aria-hidden="true">
      <path d={hexPath(center)} className="hex placed" />
      <Arcs tile={tile} center={center} letters />
    </svg>
  );
}
