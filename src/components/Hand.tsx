import type { Tile } from '../board/geometry';
import { describeTile, TileIcon } from './Field';

interface Props {
  tiles: readonly Tile[];
  selected: number;
  onSelect: (index: number) => void;
  /** Hand positions already placed this turn. */
  used?: readonly number[];
}

export function Hand({ tiles, selected, onSelect, used = [] }: Props) {
  return (
    <div className="hand">
      {tiles.map((tile, i) => (
        <button key={i} type="button" className="hand-tile" aria-pressed={i === selected} disabled={used.includes(i)}
          aria-label={`Tile ${i + 1}: ${describeTile(tile)}`} onClick={() => onSelect(i)}>
          <TileIcon tile={tile} />
        </button>
      ))}
    </div>
  );
}
