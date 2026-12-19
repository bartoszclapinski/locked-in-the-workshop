import { describe, expect, it } from 'vitest';
import data from '../../../content/rooms/packing-room-v1.json';
import type { TvRoom } from '../../shared/game/tvView';
import { parseRoom } from '../../shared/rooms/room';
import { roomProjection, roomShapes } from './roomShapes';

const packingRoom = parseRoom('packing-room-v1', data);

function bounds(room: TvRoom): { left: number; right: number; top: number; bottom: number } {
  const points = roomShapes(room).flatMap((shape) => shape.points);
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe('roomProjection', () => {
  it('has the corner of the packing room where the design has it', () => {
    expect(roomProjection(packingRoom)).toEqual({ origin: { x: 616, y: 236 }, tileWidth: 96 });
  });
});

describe('roomShapes', () => {
  it('takes the same part of the screen as in the design', () => {
    const { left, right, top, bottom } = bounds(packingRoom);
    expect(left).toBeCloseTo(272.3, 1);
    expect(right).toBeCloseTo(1007.7, 1);
    expect(top).toBeCloseTo(78.3, 1);
    expect(bottom).toBe(614);
  });

  it('centres a room of another size and ends it at the same height', () => {
    const { left, right, bottom } = bounds({ id: 'other', cols: 4, rows: 9, tileWidth: 72 });
    expect((left + right) / 2).toBeCloseTo(640, 5);
    expect(bottom).toBe(614);
  });

  it('has 56 floor tiles in two shades, different for neighbours', () => {
    const { cols, rows } = packingRoom;
    const floor = roomShapes(packingRoom).filter(({ stroke }) => stroke !== undefined);
    expect(floor).toHaveLength(56);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const fill = floor[y * cols + x]?.fill;
        if (x > 0) expect(fill).not.toBe(floor[y * cols + x - 1]?.fill);
        if (y > 0) expect(fill).not.toBe(floor[(y - 1) * cols + x]?.fill);
      }
    }
    expect(new Set(floor.map(({ fill }) => fill)).size).toBe(2);
  });

  it('draws the walls before the floor and the front edge after it', () => {
    const shapes = roomShapes(packingRoom);
    const firstTile = shapes.findIndex(({ stroke }) => stroke !== undefined);
    expect(shapes.findLastIndex(({ stroke }) => stroke !== undefined)).toBe(firstTile + 55);
    expect(shapes).toHaveLength(firstTile + 56 + 2);
    const highest = Math.min(...shapes.slice(0, firstTile).flatMap(({ points }) => points.map(({ y }) => y)));
    expect(highest).toBeCloseTo(78.3, 1);
  });
});
