import type { PlateLine } from './plateLines';
import { PILL } from './stripLayout';

/** A pill with a line of text. */
export interface PlateLineBox {
  readonly x: number;
  readonly top: number;
  readonly width: number;
  readonly labelX: number;
  /** The pill inside, with the value in its middle; `null` = only a label. */
  readonly value: { readonly x: number; readonly width: number } | null;
}

/** Inside, from left to right: `start`, the label, `gap`, the pill of the value, `valueEnd`. */
export const PLATE_LINE = {
  ...{ height: 34, start: 12, gap: 10, valuePadding: 12, valueEnd: 6, valueHeight: 28 },
  /** The smallest one readable from the sofa. */
  textSize: 24,
};

/** In a room of 16×12 tiles of 72 px the floor ends well before the lines, also of two groups. */
const RIGHT = 1240;
const BOTTOM = PILL.top - 8;
const SPACE = 4;
const SPACE_BETWEEN_GROUPS = 8;

/** One under another in the bottom right corner, above the strip with the players. */
export function plateLineBoxes(
  lines: readonly PlateLine[],
  measure: (text: string, size: number, bold: boolean) => number,
): PlateLineBox[] {
  const boxes: PlateLineBox[] = [];
  let bottom = BOTTOM;
  for (const { label, value, isNumber } of [...lines].reverse()) {
    const { height, start, gap, valuePadding, valueEnd, textSize } = PLATE_LINE;
    const labelWidth = Math.ceil(measure(label, textSize, false));
    const valueWidth = value === '' ? 0 : Math.ceil(measure(value, textSize, true)) + 2 * valuePadding;
    const width = start + labelWidth + (value === '' ? start : gap + valueWidth + valueEnd);
    const x = RIGHT - width;
    boxes.unshift({
      ...{ x, top: bottom - height, width, labelX: x + start },
      value: value === '' ? null : { x: RIGHT - valueEnd - valueWidth, width: valueWidth },
    });
    bottom -= height + (isNumber ? SPACE_BETWEEN_GROUPS : SPACE);
  }
  return boxes;
}
