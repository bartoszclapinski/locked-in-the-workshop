import { MAX_TEXT_WIDTH } from './doneLayout';
import type { EndingView } from './endingView';
import { HEIGHT, WIDTH } from './screen';

/** A text in the middle of the screen. */
export interface EndingText {
  readonly part: 'heading' | 'title' | 'sentence' | 'times' | 'again';
  readonly text: string;
  readonly size: number;
  readonly bold: boolean;
  readonly centerY: number;
}

export interface EndingLayout {
  readonly texts: readonly EndingText[];
  /** The centres of the dots, one for every elf. */
  readonly dots: readonly { readonly x: number; readonly y: number }[];
}

/** The picture is above this line, the texts are below it. */
export const PICTURE_BOTTOM = 330;

const GAP = 10;
/** Under the last row. */
const MARGIN = 20;
const SMALL = 24;
const SENTENCE = 28;
const TITLE_SIZES = [60, 52, 44] as const;
/** Height of a line, as a part of its size. */
const LINE = 1.25;
const DOTS_HEIGHT = 30;
const DOT_STEP = 30;

/** One column: the heading, the title, the sentences, the times, the dots and who can play again, down to the bottom. */
export function endingLayout(
  { heading, title, sentences, result, total, again, elves }: EndingView,
  measure: (text: string, size: number, bold: boolean) => number,
): EndingLayout {
  const titleSize = TITLE_SIZES.find((size) => measure(title, size, true) <= MAX_TEXT_WIDTH) ?? 44;
  const line = (part: EndingText['part'], text: string, size: number, bold = false) => ({
    ...{ part, text, size, bold },
    height: Math.ceil(size * LINE),
  });
  const rows = [
    line('heading', heading, SMALL, true),
    line('title', title, titleSize, true),
    ...sentences.map((sentence) => line('sentence', sentence, SENTENCE)),
    line('times', total === '' ? result : `${result} · ${total}`, SMALL),
    { part: 'dots' as const, height: DOTS_HEIGHT },
    ...(again === '' ? [] : [line('again', again, SMALL)]),
  ];

  const texts: EndingText[] = [];
  let dotsY = 0;
  let top = HEIGHT - MARGIN - rows.reduce((sum, { height }) => sum + height + GAP, -GAP);
  for (const row of rows) {
    const centerY = top + row.height / 2;
    if (row.part === 'dots') dotsY = centerY;
    else texts.push({ part: row.part, text: row.text, size: row.size, bold: row.bold, centerY });
    top += row.height + GAP;
  }
  const firstX = WIDTH / 2 - ((elves.length - 1) * DOT_STEP) / 2;
  return { texts, dots: elves.map((_, i) => ({ x: firstX + i * DOT_STEP, y: dotsY })) };
}
