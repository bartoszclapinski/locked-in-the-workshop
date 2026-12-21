import { describe, expect, it } from 'vitest';
import { elfColors } from '../common/palette';
import { DECOR_COLORS, NOTE, PRESENT_COLORS } from './decorColors';
import type { At } from './isoBox';
import { decorShapes } from './objectDecor';

/** Where the shapes are, in tiles of the object and pixels above the floor. */
interface Corner {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Records every corner that the shapes ask for. */
function recorded(): { at: At; corners: Corner[] } {
  const corners: Corner[] = [];
  const at: At = (x, y, z = 0) => {
    corners.push({ x, y, z });
    return { x: 100 * (x - y), y: 50 * (x + y) - z };
  };
  return { at, corners };
}

function expectOn(
  corners: readonly Corner[],
  { from, to, above }: { from: number; to: number; above: number },
) {
  expect(corners.length).toBeGreaterThan(0);
  for (const { x, y, z } of corners) {
    expect(x).toBeGreaterThanOrEqual(from);
    expect(x).toBeLessThanOrEqual(to);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(1);
    expect(z).toBeGreaterThanOrEqual(above);
  }
}

describe('the decorations of an object', () => {
  it('are four presents on a conveyor of four tiles, each on the belt of its tile', () => {
    const tops = [0, 1, 2, 3].map((i) => {
      const { at, corners } = recorded();
      const shapes = decorShapes('conveyor', 'presents', at, i, 4);
      expectOn(corners, { from: i, to: i + 1, above: 29 });
      // Three faces of the box, the ribbon on them and the bow.
      expect(shapes).toHaveLength(12);
      return shapes[0]?.fill;
    });
    expect(tops).toEqual(PRESENT_COLORS.map(({ left }) => left));
  });

  it('begin again on a longer conveyor', () => {
    const { at } = recorded();
    expect(decorShapes('conveyor', 'presents', at, 5, 6)[0]?.fill).toBe(PRESENT_COLORS[1]?.left);
  });

  it('are a note on the first tile of a table and a candle on the last one', () => {
    const first = recorded();
    expect(decorShapes('table', 'noteAndCandle', first.at, 0, 2)).toEqual([
      { points: expect.any(Array) as unknown, fill: NOTE.paper, stroke: NOTE.edge },
    ]);
    expectOn(first.corners, { from: 0, to: 1, above: 46 });
    // Flat: faces of 1 px were smoothed differently after the window had changed.
    expect(new Set(first.corners.map(({ z }) => z))).toEqual(new Set([46]));
    const last = recorded();
    expect(decorShapes('table', 'noteAndCandle', last.at, 1, 2)).toHaveLength(4);
    expectOn(last.corners, { from: 1, to: 2, above: 46 });
  });

  it('are both the note and the candle on a table of one tile', () => {
    const { at, corners } = recorded();
    expect(decorShapes('table', 'noteAndCandle', at, 0, 1)).toHaveLength(5);
    expectOn(corners, { from: 0, to: 1, above: 46 });
  });

  it('are nothing without a decoration, except on a tree', () => {
    const { at } = recorded();
    for (const look of ['conveyor', 'table', 'shelf', 'crate', 'safe'] as const) {
      expect(decorShapes(look, undefined, at, 0, 2)).toEqual([]);
    }
  });

  it('are five baubles on every tree, on its tile', () => {
    const { at, corners } = recorded();
    expect(decorShapes('tree', undefined, at, 0, 1)).toHaveLength(5);
    expectOn(corners, { from: 0, to: 1, above: 14 });
  });

  it('never have the color of an elf, also not within the tolerance of the tests', () => {
    const channels = (color: number): number[] => [16, 8, 0].map((shift) => (color >> shift) & 0xff);
    for (const color of DECOR_COLORS) {
      for (const [elf, { hex }] of Object.entries(elfColors)) {
        const differences = channels(color).map((channel, i) => Math.abs(channel - (channels(hex)[i] ?? 0)));
        expect(Math.max(...differences), `${color.toString(16)} and ${elf}`).toBeGreaterThan(3);
      }
    }
  });
});
