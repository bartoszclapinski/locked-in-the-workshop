import type { ScreenPoint } from '../../shared/iso/iso';
import type { ObjectSign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { box, circle, sized, type At, type BoxColors } from './isoBox';
import type { Shape } from './roomShapes';
import { inkSign } from './signShapes';

// A big book on a stand, not from the design. It is flat to the screen like the plates of the valves, so that its rune can
// be read from the sofa. All sizes are in pixels from the middle of the tile, with the height above the floor.

const WOOD: BoxColors = { left: 0x4a2c1a, right: 0x371e10, top: 0x5f3b25 };
const COVER = { front: 0x7a1f26, spine: 0x5a141b };
const PAGES = { paper: 0xfff1dc, fold: 0xd9bf98 };
const INK = 0x1b2130;
/** The book stands on the ledge. */
const LEDGE = { from: 70, to: 76, half: 28 } as const;
/**
 * The middle of the rune: above the cap of an elf in front of the book and above the magnifier bubble of one diagonally
 * in front of it.
 */
const RUNE_HEIGHT = 102;
const RUNE_SCALE = 1.22;

type Part = (left: number, right: number, bottom: number, top: number, fill: number) => Shape;

/** Without a sign it is closed. */
export function book(at: At, sign: ObjectSign | undefined): Shape[] {
  const middle = at(0.5, 0.5, 0);
  const on = (dx: number, height: number): ScreenPoint => ({ x: middle.x + dx, y: middle.y - height });
  const part: Part = (left, right, bottom, top, fill) => ({
    points: [on(left, top), on(right, top), on(right, bottom), on(left, bottom)],
    fill,
  });
  return [
    ...stand(at, part),
    ...(sign === undefined
      ? closedBook(on, part)
      : [...openBook(on, part), ...inkSign(on(0, RUNE_HEIGHT), sign, RUNE_SCALE, INK)]),
  ];
}

function stand(at: At, part: Part): Shape[] {
  return [
    ...box(at, sized(0.26, 0.26, 0.48, 0.48, 6, 0), WOOD),
    part(-4, 4, 4, LEDGE.from, WOOD.left),
    part(1, 4, 4, LEDGE.from, WOOD.right),
    part(-LEDGE.half, LEDGE.half, LEDGE.from, LEDGE.to, WOOD.top),
    part(-LEDGE.half, LEDGE.half, LEDGE.from, LEDGE.from + 2, WOOD.right),
  ];
}

/** Narrow, with its spine on the left, the edge of the pages on the right and a clasp over it. */
function closedBook(on: (dx: number, height: number) => ScreenPoint, part: Part): Shape[] {
  return [
    part(-19.5, 19.5, LEDGE.to, 125, COVER.spine),
    part(15, 18.5, LEDGE.to + 2, 123, PAGES.paper),
    part(-13, 16, LEDGE.to, 125, COVER.front),
    part(6, 19.5, 97, 104, palette.gold.hex),
    circle(on(7, 100.5), 5.5, palette.gold.hex),
  ];
}

/** Wide, with two pages that go down a little toward the fold. */
function openBook(on: (dx: number, height: number) => ScreenPoint, part: Part): Shape[] {
  const page = (side: -1 | 1): Shape => ({
    points: [on(0, 123), on(side * 30.5, 125), on(side * 30.5, 80), on(0, 78)],
    fill: PAGES.paper,
  });
  return [part(-33, 33, LEDGE.to, 127, COVER.front), page(-1), page(1), part(-1, 1, 78, 123, PAGES.fold)];
}
