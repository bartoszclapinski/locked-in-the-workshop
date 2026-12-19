import { describe, expect, it } from 'vitest';
import { PLATE_STATES, type PlateState, type TvPlateGroup } from '../../shared/game/plates';
import type { Tile } from '../../shared/grid/tile';
import { project, type ScreenPoint } from '../../shared/iso/iso';
import { plateShapes } from './plateShapes';
import { roomProjection } from './roomShapes';

const projectionFor = (tileWidth: number) => roomProjection({ id: 'yard', cols: 8, rows: 7, tileWidth });
const groupOf = (...plates: [Tile, PlateState][]): TvPlateGroup => ({
  plates: plates.map(([tile, state]) => ({ tile, state })),
  progress: null,
});
const tile = { x: 3, y: 2 };
const shapesOf = (state: PlateState, tileWidth = 72) =>
  plateShapes([groupOf([tile, state])], projectionFor(tileWidth));
/** Only the light can be seen through. */
const squaresOf = (state: PlateState, tileWidth?: number) =>
  shapesOf(state, tileWidth).filter(({ alpha }) => alpha === undefined);
const lightOf = (state: PlateState) => shapesOf(state).filter(({ alpha }) => alpha !== undefined);

/** Where a point of the screen is on the floor, in tiles; the opposite of `project`. */
function onFloor({ x, y }: ScreenPoint, tileWidth: number): Tile {
  const { origin } = projectionFor(tileWidth);
  const [a, b] = [(2 * (x - origin.x)) / tileWidth, (4 * (y - origin.y)) / tileWidth];
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

describe('plateShapes', () => {
  it('is empty without plates', () => {
    expect(plateShapes([], projectionFor(72))).toEqual([]);
  });

  it('looks different in every state', () => {
    const looks = PLATE_STATES.map((state) => JSON.stringify(shapesOf(state)));
    expect(new Set(looks).size).toBe(PLATE_STATES.length);
  });

  it('is yellow with a light while it is needed, brighter with an elf on it', () => {
    const [shining, occupied] = [lightOf('shining')[0], lightOf('occupied')[0]];
    expect(occupied?.alpha).toBeGreaterThan(shining?.alpha ?? 1);
    expect(squaresOf('occupied')[1]?.fill).not.toBe(squaresOf('shining')[1]?.fill);
  });

  it('is as gray as a dark one after it has gone out, but with a weaker light', () => {
    expect(squaresOf('out')).toEqual(squaresOf('dark'));
    expect(lightOf('out')[0]?.alpha).toBeLessThan(lightOf('shining')[0]?.alpha ?? 0);
    expect(lightOf('dark')).toEqual([]);
  });

  it('has only another square inside when it is done', () => {
    const [done, dark] = [squaresOf('done'), squaresOf('dark')];
    expect(lightOf('done')).toEqual([]);
    expect(done.slice(0, 2)).toEqual(dark.slice(0, 2));
    expect(done[2]?.fill).not.toBe(dark[2]?.fill);
  });

  it.each([44, 72, 96])('has squares that stay inside their tile of %i px', (tileWidth) => {
    for (const state of PLATE_STATES) {
      const points = squaresOf(state, tileWidth).flatMap((shape) => shape.points);
      expect(points).toHaveLength(16);
      for (const point of points) {
        const { x, y } = onFloor(point, tileWidth);
        expect(Math.min(x - tile.x, y - tile.y)).toBeGreaterThan(0.1);
        expect(Math.max(x - tile.x, y - tile.y)).toBeLessThan(0.9);
      }
    }
  });

  it('has a light around the middle of the tile, wider than the tile', () => {
    const xs = lightOf('shining').flatMap(({ points }) => points.map(({ x }) => x));
    const centre = project(projectionFor(72), tile.x + 0.5, tile.y + 0.5);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(centre.x, 5);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(104, 0);
  });

  it('has every light under all the squares, also of the next plate and group', () => {
    const shapes = plateShapes(
      [groupOf([tile, 'shining'], [{ x: 4, y: 2 }, 'occupied']), groupOf([{ x: 5, y: 2 }, 'out'])],
      projectionFor(72),
    );
    const lights = shapes.map(({ alpha }) => alpha !== undefined);
    expect(lights.lastIndexOf(true)).toBe(2);
    expect(shapes).toHaveLength(3 + 3 * 4);
  });
});
