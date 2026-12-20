import type { DoneView } from './doneView';
import { HEIGHT, WIDTH } from './screen';

/** A text in the middle of the screen. */
export interface DoneText {
  readonly part: 'heading' | 'title' | 'result' | 'total' | 'saved' | 'again';
  readonly text: string;
  readonly size: number;
  readonly bold: boolean;
  readonly centerY: number;
}

export interface DoneLayout {
  readonly card: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly texts: readonly DoneText[];
  /** The centres of the dots, one for every elf. */
  readonly dots: readonly { readonly x: number; readonly y: number }[];
}

// From the design; its texts of 14, 18 and 20 px are too small for the sofa.
export const CARD = { paddingX: 64, paddingY: 44, gap: 14, corner: 32 };
export const DOT_RADIUS = 11;
const DOT_STEP = 30;
/** Room above and below the dots, besides the gaps. */
const DOTS_HEIGHT = 34;
/** A card with it takes 1136 px, which leaves 72 px on both sides. */
export const MAX_TEXT_WIDTH = 1008;
const TITLE_SIZES = [60, 52, 44] as const;
const TEXT_SIZE = 24;
/** Height of a line, as a part of its size. */
const LINE = 1.25;

/** One column in the middle of the screen: the heading, the title, the result, the total, the dots, that the game is saved and who can go on. */
export function doneLayout(
  { heading, title, result, total, saved, again, elves }: DoneView,
  measure: (text: string, size: number, bold: boolean) => number,
): DoneLayout {
  const titleSize = TITLE_SIZES.find((size) => measure(title, size, true) <= MAX_TEXT_WIDTH) ?? 44;
  const line = (part: DoneText['part'], text: string, size: number, bold: boolean) => ({
    ...{ part, text, size, bold },
    height: Math.ceil(size * LINE),
  });
  const above = [
    line('heading', heading, TEXT_SIZE, true),
    line('title', title, titleSize, true),
    line('result', result, TEXT_SIZE, false),
    ...(total === '' ? [] : [line('total', total, TEXT_SIZE, false)]),
  ];
  const below = [
    ...(saved === '' ? [] : [line('saved', saved, TEXT_SIZE, false)]),
    ...(again === '' ? [] : [line('again', again, TEXT_SIZE, false)]),
  ];
  const rows = [...above, { part: 'dots' as const, height: DOTS_HEIGHT }, ...below];

  const inside = rows.reduce((sum, { height }) => sum + height + CARD.gap, -CARD.gap);
  const widths = [...above, ...below].map(({ text, size, bold }) => measure(text, size, bold));
  const width = Math.ceil(Math.max(...widths)) + 2 * CARD.paddingX;
  const height = inside + 2 * CARD.paddingY;
  const card = { x: (WIDTH - width) / 2, y: (HEIGHT - height) / 2, width, height };

  const texts: DoneText[] = [];
  let dotsY = 0;
  let top = card.y + CARD.paddingY;
  for (const row of rows) {
    const centerY = top + row.height / 2;
    if (row.part === 'dots') dotsY = centerY;
    else texts.push({ part: row.part, text: row.text, size: row.size, bold: row.bold, centerY });
    top += row.height + CARD.gap;
  }
  const firstX = WIDTH / 2 - ((elves.length - 1) * DOT_STEP) / 2;
  return { card, texts, dots: elves.map((_, i) => ({ x: firstX + i * DOT_STEP, y: dotsY })) };
}
