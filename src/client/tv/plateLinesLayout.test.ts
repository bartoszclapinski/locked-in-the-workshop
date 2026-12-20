import { describe, expect, it } from 'vitest';
import { project } from '../../shared/iso/iso';
import type { Language } from '../../shared/i18n/language';
import type { TvPlateGroup } from '../../shared/game/plates';
import { plateLines } from './plateLines';
import { PLATE_LINE, plateLineBoxes } from './plateLinesLayout';
import { roomProjection } from './roomShapes';
import { WIDTH } from './screen';
import { PILL } from './stripLayout';

/** In the fonts of the game at 24 px, measured in Chromium, rounded up; `plates.spec.ts` checks the lines with the real ones. */
const WIDTHS: Record<string, number> = {
  ...{ Płyty: 58, Plates: 70, '6 / 6': 49 },
  ...{ Trzymajcie: 120, 'Hold on': 86, '10 s': 40 },
  ...{ 'Wejdźcie razem': 172, 'Step on together': 190 },
};
function measure(text: string): number {
  const width = WIDTHS[text];
  if (width === undefined) throw new Error(`the width of "${text}" is not measured`);
  return width;
}

const plates = [{ tile: { x: 1, y: 2 }, state: 'occupied' }] as const;
const full = { occupied: 6, needed: 6 };
/** Two groups with the widest texts, so four lines. */
const groups: TvPlateGroup[] = [
  { plates, progress: { ...full, sameTime: false, secondsLeft: 10 } },
  { plates, progress: { ...full, sameTime: true, secondsLeft: null } },
];
const boxes = (language: Language) => plateLineBoxes(plateLines(groups, language), measure);

describe('plateLineBoxes', () => {
  it('is empty without lines', () => {
    expect(plateLineBoxes([], measure)).toEqual([]);
  });

  it('stands on the strip, with more space between two groups', () => {
    expect(boxes('pl').map(({ top }) => top)).toEqual([472, 510, 552, 590]);
    const [first] = boxes('pl');
    const alone = plateLineBoxes(plateLines(groups, 'pl').slice(0, 1), measure);
    expect(alone).toEqual([{ ...first, top: 590 }]);
  });

  it('has the label and the value next to each other, and all lines end in one place', () => {
    const [number, hold, , together] = boxes('pl');
    expect(number).toEqual({ x: 1081, top: 472, width: 159, labelX: 1093, value: { x: 1161, width: 73 } });
    expect(hold).toMatchObject({ width: 212, value: { width: 64 } });
    expect(together).toEqual({ x: 1044, top: 590, width: 196, labelX: 1056, value: null });
    for (const { x, width } of boxes('en')) expect(x + width).toBe(1240);
  });

  it.each(['pl', 'en'] as const)('covers neither the floor of a 16×12 room nor the strip: %s', (language) => {
    const room = { id: 'big', cols: 16, rows: 12, tileWidth: 72 };
    const projection = roomProjection(room);
    const front = project(projection, room.cols, room.rows);
    const right = project(projection, room.cols, 0);
    // The edge of the floor from its front corner to the right one, with its visible side.
    const floorEndsAt = (y: number): number =>
      front.x + ((front.y + 18 - y) * (right.x - front.x)) / (front.y - right.y);
    expect(floorEndsAt(614)).toBe(712);
    for (const { x, top, width } of boxes(language)) {
      expect(x).toBeGreaterThan(floorEndsAt(top) + 20);
      expect(x + width).toBeLessThanOrEqual(WIDTH - 40);
      expect(top + PLATE_LINE.height).toBeLessThanOrEqual(PILL.top - 8);
    }
  });
});
