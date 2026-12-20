import { fitName } from './fitName';
import type { HudView } from './hudView';
import { WIDTH } from './screen';

// The places of the HUD on the 1280×720 layout. Sizes are bigger than in the design where it has less than 24 px.

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A text drawn from its left edge and its vertical middle. */
export interface TextPlace {
  readonly text: string;
  readonly x: number;
  readonly centerY: number;
  readonly size: number;
  readonly width: number;
}

/** One character of the time, centred in its own cell, so that a changing digit moves nothing. */
export interface TimerCell {
  readonly text: string;
  readonly centerX: number;
  readonly width: number;
}

export interface TimerLayout {
  readonly pill: Box;
  readonly centerY: number;
  readonly cells: readonly TimerCell[];
}

export interface SafeLayout {
  readonly pill: Box;
  readonly dot: { readonly x: number; readonly y: number; readonly radius: number };
  readonly text: TextPlace;
  readonly open: boolean;
}

export interface HudLayout {
  /** `null` while the status of the connection is shown, because it would cover them. */
  readonly number: TextPlace | null;
  readonly name: TextPlace | null;
  /** Also `null` in a room without a safe. */
  readonly safe: SafeLayout | null;
}

export type Measure = (text: string, size: number, bold: boolean) => number;

/** Smallest text readable from the sofa, as `SMALL` of the scenes, which cannot be imported without a page. */
const SMALL = 24;
/** From the left and the right edge of the screen. */
const EDGE = 40;
const RIGHT = WIDTH - EDGE;
export const NUMBER = { centerY: 40, size: SMALL };
/** Below 36 px „Piernikowa kuchnia” would run into the wall of the bigger rooms. */
export const NAME = { centerY: 72, sizes: [36, 34, 32, 30, 28, 26, 24], maxWidth: 336 };
export const TIMER = { centerY: 60, height: 52, padding: 22, digit: 21, colon: 9, size: 36 };
export const SAFE = { gap: 12, height: 36, paddingX: 18, dotRadius: 7, dotGap: 11, size: SMALL };
/** The language label, under the timer; only in a room. */
export const LABEL = { right: RIGHT, top: 92, size: SMALL };
/** The status of the connection, as `addStatusPill` draws it. */
export const STATUS = { top: 10, height: 48, size: 26, extra: 56 };

/** The time in its pill at the top right; its width changes only with the number of characters. */
export function timerLayout(time: string): TimerLayout {
  const { padding, digit, colon, height, centerY } = TIMER;
  const widths = [...time].map((char) => (char === ':' ? colon : digit));
  const width = 2 * padding + widths.reduce((sum, one) => sum + one, 0);
  const x = RIGHT - width;
  let left = x + padding;
  const cells = [...time].map((text, i) => {
    const cellWidth = widths[i] ?? digit;
    const cell = { text, centerX: left + cellWidth / 2, width: cellWidth };
    left += cellWidth;
    return cell;
  });
  return { pill: { x, y: centerY - height / 2, width, height }, centerY, cells };
}

/** `timerLeft` is the left edge of the pill of the timer. */
export function hudLayout(hud: HudView, timerLeft: number, hasStatus: boolean, measure: Measure): HudLayout {
  if (hasStatus) return { number: null, name: null, safe: null };
  const name = fitName(hud.name, NAME.maxWidth, NAME.sizes, (text, size) => measure(text, size, true));
  return {
    number: textAt(hud.number, NUMBER.centerY, NUMBER.size, false, measure),
    name: textAt(name.text, NAME.centerY, name.size, true, measure),
    safe: hud.safe === null ? null : safeLayout(hud.safe, timerLeft, measure),
  };
}

function textAt(text: string, centerY: number, size: number, bold: boolean, measure: Measure): TextPlace {
  return { text, x: EDGE, centerY, size, width: measure(text, size, bold) };
}

function safeLayout(
  { text, open }: NonNullable<HudView['safe']>,
  timerLeft: number,
  measure: Measure,
): SafeLayout {
  const { gap, height, paddingX, dotRadius, dotGap, size } = SAFE;
  const textWidth = measure(text, size, false);
  const width = 2 * paddingX + 2 * dotRadius + dotGap + textWidth;
  const x = timerLeft - gap - width;
  const centerY = TIMER.centerY;
  return {
    pill: { x, y: centerY - height / 2, width, height },
    dot: { x: x + paddingX + dotRadius, y: centerY, radius: dotRadius },
    text: { text, x: x + paddingX + 2 * dotRadius + dotGap, centerY, size, width: textWidth },
    open,
  };
}

/** The box of a text: as high as its size, which holds its letters with their tails. */
export function textBox({ x, centerY, size, width }: TextPlace): Box {
  return { x, y: centerY - size / 2, width, height: size };
}

export function labelBox(label: string, measure: Measure): Box {
  const width = measure(label, LABEL.size, false);
  return { x: LABEL.right - width, y: LABEL.top, width, height: LABEL.size };
}

export function statusBox(status: string, measure: Measure): Box {
  const width = measure(status, STATUS.size, true) + STATUS.extra;
  return { x: (WIDTH - width) / 2, y: STATUS.top, width, height: STATUS.height };
}
