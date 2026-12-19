import type { ElfId } from '../../shared/lobby/elves';

// Design colors from docs/design/README.md, converted once from oklch (Phaser and older iOS Safari lack oklch).
export const palette = {
  /** oklch(0.2 0.03 265) */
  night: { css: '#0f1624', hex: 0x0f1624 },
  /** oklch(0.96 0.015 85) */
  cream: { css: '#f6f1e7', hex: 0xf6f1e7 },
  /** oklch(0.82 0.13 85) */
  gold: { css: '#ebbd57', hex: 0xebbd57 },
  /** Filled place in the lobby, oklch(0.22 0.03 265) */
  tile: { css: '#141a29', hex: 0x141a29 },
  /** Dashed border of an empty place, oklch(0.36 0.03 265) */
  tileBorder: { css: '#353d4d', hex: 0x353d4d },
  /** Text of an empty place, oklch(0.65 0.02 85) */
  muted: { css: '#958e82', hex: 0x958e82 },
  /** Secondary text, oklch(0.82 0.02 85) */
  soft: { css: '#cac3b6', hex: 0xcac3b6 },
  /** Warm centre of the lobby background, oklch(0.3 0.06 45) */
  glow: { css: '#462312', hex: 0x462312 },
  /** Dark edge of the lobby background, oklch(0.17 0.035 265) */
  edge: { css: '#080f1f', hex: 0x080f1f },
  /** Elf face, oklch(0.86 0.05 60) */
  skin: { css: '#eacab1', hex: 0xeacab1 },
  /** Elf that has not been chosen yet; not from the design, which shows only colored elves. */
  elfGray: { css: '#8b909b', hex: 0x8b909b },
} as const;

/** `oklch(0.72 0.16 h)` with the hue from the GDD table. */
export const elfColors: Record<ElfId, { css: string; hex: number }> = {
  strongman: { css: '#f97770', hex: 0xf97770 },
  handyman: { css: '#eb881f', hex: 0xeb881f },
  tiny: { css: '#c4a200', hex: 0xc4a200 },
  uvTorch: { css: '#4ac06c', hex: 0x4ac06c },
  runeReader: { css: '#36acff', hex: 0x36acff },
  keenEar: { css: '#bc88f4', hex: 0xbc88f4 },
};
