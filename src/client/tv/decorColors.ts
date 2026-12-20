// Colors of the HUD and the decorations from file 01 of the design, converted once from oklch.

/** The dot in the pill of the safe: oklch(0.62 0.2 25) locked, oklch(0.78 0.17 150) open. */
export const SAFE_DOT = { locked: 0xe64343, open: 0x56d57b } as const;
/** Behind the text of the safe: the night of the palette, a little transparent. */
export const SAFE_PILL_ALPHA = 0.85;

/** The colors of a present with a gold ribbon: the three faces and the outline. */
export interface DecorBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly edge: number;
}

/** On the conveyor, in this order; the red one is the present of the room. */
export const PRESENT_COLORS: readonly DecorBox[] = [
  { left: 0xc74b47, right: 0xac3031, top: 0xe76761, edge: 0x83000d },
  { left: 0x009342, right: 0x007b2a, top: 0x37b05d, edge: 0x005700 },
  { left: 0x0080d1, right: 0x0067b7, top: 0x1e9cf0, edge: 0x004390 },
  { left: 0x915dc5, right: 0x7945ab, top: 0xac78e3, edge: 0x571f84 },
];
export const RIBBON_COLORS: DecorBox = { left: 0xe4b750, right: 0xca9d33, top: 0xffd46f, edge: 0xa37800 };
/** A flat sheet of paper with its outline. */
export const NOTE = { paper: 0xfffff0, edge: 0xb0ab9d } as const;
export const CANDLE_COLORS: DecorBox = { left: 0xe7ddc8, right: 0xcdc3af, top: 0xfffbe5, edge: 0xa79d8a };
export const FLAME = 0xffc039;
/** The design has the colors of two elves here, which mean players, so these are a little darker. */
export const BAUBLES = { red: 0xe8605b, blue: 0x2b99e7, gold: 0xebbd57 } as const;

/** The bulbs of the garland, one after another. */
export const BULBS = [0xff9b92, 0xffab55, 0xe3c23b, 0x75df8f, 0x66cdff, 0xdbaaff] as const;
export const WIRE = 0x1a3520;
export const WINDOW = {
  frame: 0xdccfbc,
  glass: 0x162e50,
  snow: 0xf0f6fc,
  sillTop: 0xefe3cf,
  sillFront: 0xb5a996,
} as const;

/** Every color above, for the test that none of them is the color of an elf. */
export const DECOR_COLORS: readonly number[] = [
  ...Object.values(SAFE_DOT),
  ...Object.values(NOTE),
  ...[...PRESENT_COLORS, RIBBON_COLORS, CANDLE_COLORS].flatMap((colors) => Object.values(colors)),
  FLAME,
  ...Object.values(BAUBLES),
  ...BULBS,
  WIRE,
  ...Object.values(WINDOW),
];
