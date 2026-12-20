import { describe, expect, it } from 'vitest';
import type { TvItem, TvPlayer } from '../../shared/game/tvView';
import { isWithin } from '../../shared/game/light';
import type { Tile } from '../../shared/grid/tile';
import { project, tileCentre, type ScreenPoint } from '../../shared/iso/iso';
import { ELF_IDS } from '../../shared/lobby/elves';
import { elfColors, palette } from '../common/palette';
import {
  LIFT_MS,
  brightness,
  darkAfter,
  darknessAt,
  darknessShapes,
  elfInDarkShapes,
  lanternTile,
  lightIn,
} from './darkness';
import { roomProjection, type Shape } from './roomShapes';
import { HEIGHT, WIDTH } from './screen';

/** Even-odd rule. */
function contains({ points }: Shape, { x, y }: ScreenPoint): boolean {
  return points.reduce((inside, a, i) => {
    const b = points.at(i - 1) ?? a;
    const crosses = a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x;
    return crosses ? !inside : inside;
  }, false);
}
/** The dark at a point, seen from the light. */
const alphaAt = (shapes: readonly Shape[], point: ScreenPoint): number =>
  shapes.filter((shape) => contains(shape, point)).reduce((sum, { alpha = 1 }) => sum + alpha, 0);
/** Tiles around the light, and where their middles are, seen from it. */
const around = (tileWidth: number, reach: number) => {
  const flat = { origin: { x: 0, y: 0 }, tileWidth };
  const side = Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach);
  return side.flatMap((x) => side.map((y) => ({ tile: { x, y }, middle: project(flat, x, y) })));
};
const CENTRE = { x: 0, y: 0 };

describe.each([2, 2.5, 3])('the darkness around a light of %s tiles', (radius) => {
  describe.each([44, 72, 96])('with tiles of %i px', (tileWidth) => {
    const shapes = darknessShapes(tileWidth, radius);

    it('has no gap and no overlap', () => {
      // Not on whole pixels, where the halves meet.
      for (let x = -WIDTH + 0.37; x < WIDTH; x += 13) {
        for (let y = -HEIGHT + 0.41; y < HEIGHT; y += 7) {
          const layers = shapes.filter((shape) => contains(shape, { x, y })).length;
          // A circle on the floor is an oval twice as wide as high.
          const away = Math.hypot(x, 2 * y) / (tileWidth / Math.SQRT2);
          if (away < radius) expect(layers, `${x},${y}`).toBe(0);
          else if (away > radius + 0.12) expect(layers, `${x},${y}`).toBe(1);
          else expect(layers, `${x},${y}`).toBeLessThanOrEqual(1);
        }
      }
    });

    it('is clear in the middle of every lit tile, and nowhere else', () => {
      for (const { tile, middle } of around(tileWidth, 5)) {
        const alpha = alphaAt(shapes, { x: middle.x + 0.01, y: middle.y + 0.01 });
        if (isWithin({ tile: CENTRE, radius }, tile)) expect(alpha, JSON.stringify(tile)).toBe(0);
        else expect(alpha, JSON.stringify(tile)).toBeGreaterThanOrEqual(0.3);
      }
    });

    it('lets nothing be seen from 0.76 tiles behind the light on, and gets darker on the way', () => {
      const alphas = [0.2, 0.4, 0.6, 0.76, 2].map((more) =>
        alphaAt(shapes, { x: ((radius + more) * tileWidth) / Math.SQRT2, y: 0.01 }),
      );
      expect(alphas).toEqual([0.3, 0.6, 0.85, 1, 1]);
      expect(shapes.every(({ fill }) => fill === palette.edge.hex)).toBe(true);
    });
  });

  it('covers the whole screen, wherever the lantern is in the room', () => {
    const projection = roomProjection({ id: 'cellar', cols: 14, rows: 10, tileWidth: 72 });
    const shapes = darknessShapes(72, radius);
    for (const tile of [0, 13].flatMap((x) => [0, 9].map((y): Tile => ({ x, y })))) {
      const light = tileCentre(projection, tile);
      for (const x of [0.5, WIDTH - 0.5]) {
        for (const y of [0.5, HEIGHT - 0.5]) {
          expect(alphaAt(shapes, { x: x - light.x, y: y - light.y })).toBe(1);
        }
      }
    }
  });
});

describe('what stands in a dark room', () => {
  const tiles = Array.from({ length: 140 }, (_, i) => ({ x: i % 14, y: Math.floor(i / 14) }));

  it.each([1, 2, 2.5, 3, 5, 6])('is either seen or not when a light of %s tiles is still', (radius) => {
    const light = { tile: { x: 6, y: 5 }, radius };
    for (const tile of tiles) expect(brightness([tile], light, true)).toBe(isWithin(light, tile) ? 1 : 0);
  });

  it('fades at the edge of a light that moves', () => {
    const light = { tile: { x: 0.5, y: 0 }, radius: 2 };
    const at = (x: number) => brightness([{ x, y: 0 }], light, false);
    expect([at(0), at(2), at(2.5), at(2.66), at(3)]).toEqual([1, 1, 1, 0, 0]);
    expect(at(2.575)).toBeCloseTo(0.5, 5);
  });

  it('counts by its nearest tile', () => {
    const light = { tile: { x: 5, y: 5 }, radius: 2 };
    const door = [
      { x: 9, y: 5 },
      { x: 7, y: 5 },
    ];
    expect(brightness(door, light, true)).toBe(1);
    expect(brightness(door.slice(0, 1), light, true)).toBe(0);
  });
});

const lantern: TvItem = { look: 'lantern', color: null, hasLabel: true, at: { tile: { x: 3, y: 4 } } };
const parcel: TvItem = { look: 'parcel', color: null, hasLabel: true, at: { tile: { x: 1, y: 1 } } };
const player: TvPlayer = {
  ...{ id: 'p1', name: 'Ola', elf: 'tiny', connected: true, tile: { x: 6, y: 2 }, looking: false },
};

describe('the light in a view', () => {
  const view = (item: TvItem, dark = true) => ({
    items: [parcel, dark ? { ...item, radius: 2.5 } : item],
    players: [player],
    ...(dark ? { dark: true as const } : {}),
  });

  it('is where the lantern lies, or where its elf stands', () => {
    expect(lightIn(view(lantern))).toEqual({ tile: { x: 3, y: 4 }, radius: 2.5 });
    expect(lightIn(view({ ...lantern, at: { elf: 'tiny' } }))).toEqual({
      tile: { x: 6, y: 2 },
      radius: 2.5,
    });
  });

  it('does not exist when the room is not dark, but the lantern is still there', () => {
    expect(lightIn(view(lantern, false))).toBeNull();
    expect(lanternTile(view(lantern, false))).toEqual({ x: 3, y: 4 });
    expect(lanternTile({ items: [parcel], players: [player] })).toBeNull();
  });
});

describe('the end of the dark', () => {
  const view = (id: string, isDark: boolean) => ({
    room: { id, cols: 14, rows: 10, tileWidth: 72 },
    players: [player],
    items: [isDark ? { ...lantern, radius: 2 } : lantern],
    ...(isDark ? { dark: true as const } : {}),
  });
  const dark = { roomId: 'cellar', radius: 2, liftedAt: null };

  it('takes a second', () => {
    expect(darkAfter(null, view('cellar', true), 500)).toEqual(dark);
    expect(darknessAt(dark, 9000)).toBe(1);
    const lifted = darkAfter(dark, view('cellar', false), 9000);
    expect(lifted).toEqual({ ...dark, liftedAt: 9000 });
    expect(LIFT_MS).toBe(1000);
    expect([9000, 9500, 10_000, 20_000].map((now) => darknessAt(lifted, now))).toEqual([1, 0.5, 0, 0]);
  });

  it('goes on with the next views', () => {
    const lifted = { ...dark, liftedAt: 9000 };
    expect(darkAfter(lifted, view('cellar', false), 9400)).toBe(lifted);
  });

  it('is not shown without a dark view of the same room before', () => {
    expect(darkAfter(null, view('cellar', false), 500)).toBeNull();
    expect(darkAfter(dark, view('hall', false), 500)).toBeNull();
    expect(darknessAt(null, 500)).toBe(0);
  });
});

describe('an elf in the dark', () => {
  it.each(ELF_IDS)('is a cap in the color of %s and two light eyes', (elf) => {
    const shapes = elfInDarkShapes(elfColors[elf].hex);
    expect(shapes.filter(({ fill }) => fill === elfColors[elf].hex)).toHaveLength(1);
    const eyes = shapes.filter(({ points }) => points.every(({ y }) => y > 29));
    expect(eyes).toHaveLength(2);
    expect(eyes.every(({ fill }) => fill === palette.cream.hex)).toBe(true);
    // The face of the drawing ends at 43 and the body begins at 40.
    expect(Math.max(...shapes.flatMap(({ points }) => points.map(({ y }) => y)))).toBeLessThan(40);
  });
});
