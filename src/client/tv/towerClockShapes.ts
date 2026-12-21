import type { ScreenPoint } from '../../shared/iso/iso';
import type { ObjectSign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { box, circle, line, sized, type At, type BoxColors } from './isoBox';
import type { Shape } from './roomShapes';
import { inkSign } from './signShapes';

// The big and the small clocks of the Clock Tower, not from the design. They are flat to the screen like the book, so that
// the picture of the time can be read from the sofa. All sizes are in pixels from the middle of the tile, with the height
// above the floor. Nothing on them moves by itself.

const WOOD: BoxColors = { left: 0x4a2c1a, right: 0x371e10, top: 0x5f3b25 };
const FACE = 0xfff1dc;
const GREY = 0x8a94a0;
const WINDOW = 0x1c2440;
/** The pictures of the time, the hands of a stopped clock and the dash of one that is not set. */
const INK = 0x1b2130;
const GOLD = palette.gold.hex;

/**
 * `middle` is the height of the middle of the face. Do not make it lower: the magnifier bubbles of the elves in front end
 * only 2 to 3 px under the pictures.
 */
const BIG = { middle: 121, wood: 35.5, rim: 33, face: 29, sign: 1.35 } as const;
const SMALL = { middle: 95, wood: 22.5, rim: 20.5, face: 18.5, sign: 0.92 } as const;
const FACE_CORNERS = 32;
/** The pointer goes from near the picture to the rim; `half` is half of its width. */
const POINTER = { from: 23.5, to: 34, half: 6 } as const;
/** Where the pointer of the big clock is at each time, from the middle of the face, with `dy` going up. */
const POINTS_TO: Partial<Record<ObjectSign, { dx: number; dy: number }>> = {
  bell: { dx: 0, dy: 1 },
  sun: { dx: 1, dy: 0 },
  star: { dx: 0, dy: -1 },
  moon: { dx: -1, dy: 0 },
};

type On = (dx: number, height: number) => ScreenPoint;

/** Without a sign it has stopped. */
export function bigClock(at: At, sign: ObjectSign | undefined): Shape[] {
  const on = onScreen(at);
  return [
    ...box(at, sized(0.24, 0.24, 0.52, 0.52, 6, 0), WOOD),
    part(on, -13, 13, 4, 100, WOOD.left),
    part(on, 8, 13, 4, 100, WOOD.right),
    // The window with the pendulum, which hangs still.
    part(on, -8, 5, 18, 82, WINDOW),
    line(on(-1.5, 82), on(-1.5, 34), 2, GOLD),
    circle(on(-1.5, 32), 5, GOLD),
    ...face(on, BIG, GOLD),
    ...(sign === undefined ? hangingHands(on) : [...pointer(on, sign), ...picture(on, BIG, sign)]),
  ];
}

/** Without a sign nobody has set it. */
export function smallClock(at: At, sign: ObjectSign | undefined): Shape[] {
  const on = onScreen(at);
  return [
    ...box(at, sized(0.36, 0.36, 0.28, 0.28, 5, 0), WOOD),
    part(on, -2.5, 2.5, 3, 78, WOOD.left),
    part(on, 1, 2.5, 3, 78, WOOD.right),
    ...face(on, SMALL, GREY),
    ...(sign === undefined
      ? [part(on, -8, 8, SMALL.middle - 2.25, SMALL.middle + 2.25, INK)]
      : picture(on, SMALL, sign)),
  ];
}

function onScreen(at: At): On {
  const middle = at(0.5, 0.5, 0);
  return (dx, height) => ({ x: middle.x + dx, y: middle.y - height });
}

function part(on: On, left: number, right: number, bottom: number, top: number, fill: number): Shape {
  return { points: [on(left, top), on(right, top), on(right, bottom), on(left, bottom)], fill };
}

function face(on: On, { middle, wood, rim, face }: typeof BIG | typeof SMALL, rimColor: number): Shape[] {
  const disc = (radius: number, fill: number): Shape => circle(on(0, middle), radius, fill, FACE_CORNERS);
  return [disc(wood, WOOD.right), disc(rim, rimColor), disc(face, FACE)];
}

function picture(on: On, { middle, sign: scale }: typeof BIG | typeof SMALL, sign: ObjectSign): Shape[] {
  return inkSign(on(0, middle), sign, scale, INK);
}

function hangingHands(on: On): Shape[] {
  const hub = on(0, BIG.middle);
  return [
    line(hub, on(-5, BIG.middle - 16), 5, INK),
    line(hub, on(4, BIG.middle - 24), 3.4, INK),
    circle(hub, 4, INK),
  ];
}

/** A golden triangle with a dark edge, its tip at the rim. */
function pointer(on: On, sign: ObjectSign): Shape[] {
  const to = POINTS_TO[sign];
  if (to === undefined) return [];
  /** `out` from the middle of the face, `aside` across. */
  const spot = (out: number, aside: number): ScreenPoint =>
    on(to.dx * out + to.dy * aside, BIG.middle + to.dy * out - to.dx * aside);
  const { from, to: tip, half } = POINTER;
  return [
    { points: [spot(tip, 0), spot(from, half), spot(from, -half)], fill: WOOD.right },
    { points: [spot(tip - 2.5, 0), spot(from + 1.2, half - 2), spot(from + 1.2, 2 - half)], fill: GOLD },
  ];
}
