export const ELEMENTS = ['fire', 'water', 'earth', 'air'] as const;
export type Element = (typeof ELEMENTS)[number];

type Rgb = readonly [number, number, number];

export const ELEMENT_INFO: Record<Element, { name: string; letter: string; rgb: Rgb }> = {
  fire: { name: 'Fire', letter: 'F', rgb: [229, 57, 53] },
  water: { name: 'Water', letter: 'W', rgb: [30, 111, 224] },
  earth: { name: 'Earth', letter: 'E', rgb: [46, 158, 79] },
  air: { name: 'Air', letter: 'A', rgb: [255, 255, 255] }
};

const toCss = (rgb: Rgb) => `rgb(${rgb.join(', ')})`;

export const elementColor = (element: Element) => toCss(ELEMENT_INFO[element].rgb);

/** Portal color: 2 parts main element, 1 part second element. */
export function portalColor(main: Element, second: Element): string {
  const a = ELEMENT_INFO[main].rgb;
  const b = ELEMENT_INFO[second].rgb;
  const mix = (i: 0 | 1 | 2) => Math.round((2 * a[i] + b[i]) / 3);
  return toCss([mix(0), mix(1), mix(2)]);
}
