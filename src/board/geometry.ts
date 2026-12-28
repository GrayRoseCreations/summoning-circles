import type { Element } from '../data/elements';

/** A tile's 3 arcs, clockwise from the top corner: top, lower right, lower left. */
export type Tile = readonly [Element, Element, Element];

export interface Space { row: number; col: number }
export interface Point { x: number; y: number }

export const ROW_SIZES = [7, 6, 7, 6, 7] as const;
export const FIELD_WIDTH = 364;
export const FIELD_HEIGHT = 240;

const HALF_WIDTH = 26;
const SIDE = 30;

export const spaceKey = ({ row, col }: Space) => `${row}-${col}`;

export const SPACES: readonly Space[] = ROW_SIZES.flatMap((size, row) =>
  Array.from({ length: size }, (_, col) => ({ row, col }))
);

export function centerOf({ row, col }: Space): Point {
  return { x: HALF_WIDTH * (row % 2 ? 2 : 1) + 2 * HALF_WIDTH * col, y: SIDE + 1.5 * SIDE * row };
}

export function hexPath({ x, y }: Point): string {
  return `M${x} ${y - 30}L${x + 26} ${y - 15}V${y + 15}L${x} ${y + 30}L${x - 26} ${y + 15}V${y - 15}Z`;
}

/** Each arc is a third of a circle around one of three alternating corners. */
export function arcShapes({ x, y }: Point): readonly { path: string; label: Point }[] {
  return [
    { path: `M${x} ${y - 30}L${x + 13} ${y - 22.5}A15 15 0 0 1 ${x - 13} ${y - 22.5}Z`, label: { x, y: y - 18 } },
    { path: `M${x + 26} ${y + 15}L${x + 13} ${y + 22.5}A15 15 0 0 1 ${x + 26} ${y}Z`, label: { x: x + 18, y: y + 15 } },
    { path: `M${x - 26} ${y + 15}V${y}A15 15 0 0 1 ${x - 13} ${y + 22.5}Z`, label: { x: x - 18, y: y + 15 } }
  ];
}

/** A circle is centered on the top corner of its lowest tile. */
export function circleCenter(lowestTile: Space): Point {
  const { x, y } = centerOf(lowestTile);
  return { x, y: y - SIDE };
}

/** Turns a tile one third clockwise. */
export const rotateTile = ([top, right, left]: Tile): Tile => [left, top, right];
