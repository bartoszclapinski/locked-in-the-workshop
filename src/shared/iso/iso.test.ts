import { describe, expect, it } from 'vitest';
import { neighbour } from '../grid/direction';
import { inDrawingOrder, project, tileCentre, type Projection } from './iso';

const projection: Projection = { origin: { x: 616, y: 236 }, tileWidth: 96 };

describe('project', () => {
  it('puts the corner (0, 0) at the origin', () => {
    expect(project(projection, 0, 0)).toEqual({ x: 616, y: 236 });
  });

  it('goes right and down along x, left and down along y', () => {
    expect(project(projection, 1, 0)).toEqual({ x: 664, y: 260 });
    expect(project(projection, 0, 1)).toEqual({ x: 568, y: 260 });
    expect(project(projection, 0.5, 0)).toEqual({ x: 640, y: 248 });
  });

  it('moves a point up by its height in pixels', () => {
    expect(project(projection, 1, 0, 150)).toEqual({ x: 664, y: 110 });
    expect(project(projection, 1, 0, -18)).toEqual({ x: 664, y: 278 });
  });
});

describe('tileCentre', () => {
  it.each([
    ['strongman', 4, 4, 616, 452],
    ['handyman', 6, 4, 712, 500],
    ['tiny', 5, 5, 616, 500],
    ['uvTorch', 1, 3, 520, 356],
    ['runeReader', 1, 1, 616, 308],
    ['keenEar', 6, 1, 856, 428],
  ])('is the pixel from the design for %s', (_elf, x, y, pixelX, pixelY) => {
    expect(tileCentre(projection, { x, y })).toEqual({ x: pixelX, y: pixelY });
  });

  it.each([
    ['ne', 48, -24],
    ['se', 48, 24],
    ['sw', -48, 24],
    ['nw', -48, -24],
  ] as const)('moves with a step %s by the pixels of the arrow', (dir, right, down) => {
    const tile = { x: 4, y: 4 };
    const from = tileCentre(projection, tile);
    const to = tileCentre(projection, neighbour(tile, dir));
    expect({ x: to.x - from.x, y: to.y - from.y }).toEqual({ x: right, y: down });
  });
});

describe('inDrawingOrder', () => {
  const at = (id: string, x: number, y: number) => ({ id, tile: { x, y } });
  const elves = [
    at('runeReader', 1, 1),
    at('uvTorch', 1, 3),
    at('keenEar', 6, 1),
    at('strongman', 4, 4),
    // The same `x + y`, so the smaller `x` comes first.
    at('tiny', 5, 5),
    at('handyman', 6, 4),
  ];

  function permutations<T>(items: readonly T[]): T[][] {
    if (items.length === 0) return [[]];
    return items.flatMap((first, i) =>
      permutations(items.filter((_, j) => j !== i)).map((rest) => [first, ...rest]),
    );
  }

  it('is the same for every order of the six elves', () => {
    const orders = permutations(elves);
    expect(orders).toHaveLength(720);
    for (const order of orders) expect(inDrawingOrder(order)).toEqual(elves);
  });

  it('does not change its input', () => {
    const input = Object.freeze([...elves].reverse());
    expect(inDrawingOrder(input)).toEqual(elves);
    expect(input[0]?.id).toBe('handyman');
  });
});
