import type { ScreenPoint } from '../../shared/iso/iso';
import type { ObjectSign, ToySign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { circle, line, round, type At } from './isoBox';
import type { Shape } from './roomShapes';

// Big toys on a round stand. Not from the design. They are drawn flat on the screen, like the alarm clock, so that they can
// be told apart from the sofa by their outlines and not only by their colors.

const GOLD = palette.gold.hex;
const CREAM = palette.cream.hex;
const DARK = 0x1b2130;
const STAND = { side: 0x5f330f, top: 0x936240, rim: 0xb77d56 };
const LIGHT = { fill: 0xffe08a, alpha: 0.85 };
const DRUM = { side: 0xc74b47, shadow: 0xac3031, hoop: 0xca9d33 };
const DUCK = { body: 0xffd046, wing: 0xe4a92c, beak: 0xf08a24, key: 0xb9c2cf };
const TRAIN = { body: 0x1f8a48, light: 0x37b05d, dark: 0x0f6a31, window: 0xffe9a8, wheel: 0x2c333d };
const BEAR = { fur: 0x9a633b, shadow: 0x7a4a28, snout: 0xe0b98c, bow: 0xc74b47 };

/** The stand, in tiles and pixels. */
const FOOT = { radius: 0.36, height: 7 } as const;

/** A point in pixels to the right of the middle of the tile and above the floor. */
type On = (dx: number, up: number) => ScreenPoint;

/** Without a sign there is only the stand. An open toy is playing: the toy itself stays the same. */
export function bigToy(at: At, open: boolean, sign: ObjectSign | undefined): Shape[] {
  const middle = at(0.5, 0.5);
  const on: On = (dx, up) => ({ x: middle.x + dx, y: middle.y - up });
  return [
    ...(open ? [{ ...disc(at, 0.5, 0, LIGHT.fill), alpha: LIGHT.alpha }] : []),
    ...stand(at, on),
    ...(isToySign(sign) ? TOYS[sign](on) : []),
    ...(open ? [...note(on, -21), ...note(on, 19)] : []),
  ];
}

export function isToySign(sign: ObjectSign | undefined): sign is ToySign {
  return sign !== undefined && sign in TOYS;
}

/** Flat on the floor, or at a height above it. */
function disc(at: At, radius: number, up: number, fill: number): Shape {
  return round((dx, dy) => at(0.5 + dx * radius, 0.5 + dy * radius, up), fill, 28);
}

function stand(at: At, on: On): Shape[] {
  const half = FOOT.radius * (at(1, 0).x - at(0, 1).x) * Math.SQRT1_2;
  return [
    disc(at, FOOT.radius, 0, STAND.side),
    { points: [on(-half, 0), on(half, 0), on(half, FOOT.height), on(-half, FOOT.height)], fill: STAND.side },
    disc(at, FOOT.radius, FOOT.height, STAND.rim),
    disc(at, FOOT.radius - 0.05, FOOT.height, STAND.top),
  ];
}

function oval(centre: ScreenPoint, width: number, height: number, fill: number, tilt = 0): Shape {
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  return round(
    (dx, dy) => ({
      x: centre.x + dx * width * cos - dy * height * sin,
      y: centre.y + dx * width * sin + dy * height * cos,
    }),
    fill,
    22,
  );
}

/** An eighth note; `dx` is the middle of its head. */
function note(on: On, dx: number): Shape[] {
  const stem = dx + 5;
  return [
    oval(on(dx, 73), 6, 4.5, GOLD, -0.35),
    line(on(stem, 74), on(stem, 95), 2.6, GOLD),
    { points: [on(stem, 95), on(stem + 5.5, 87), on(stem + 4.5, 80), on(stem, 86)], fill: GOLD },
  ];
}

const TOYS: Record<ToySign, (on: On) => Shape[]> = { drum, duck, train, bear };

function drum(on: On): Shape[] {
  const [half, bottom, top] = [27, 17, 50];
  // Along the front of the round side, lower in the middle.
  const front = (part: number, up: number): ScreenPoint => on(part * half, up - 9 * Math.sqrt(1 - part ** 2));
  const zigzag = [-0.95, -0.6, -0.2, 0.2, 0.6, 0.95].map((part, i) => front(part, i % 2 === 0 ? 45 : 23));
  return [
    oval(on(0, bottom), half + 1, 10, DRUM.hoop),
    oval(on(0, bottom + 3), half, 9, DRUM.side),
    { points: [on(-half, bottom + 3), on(half, bottom + 3), on(half, top), on(-half, top)], fill: DRUM.side },
    {
      points: [
        front(0.55, bottom + 3),
        front(0.8, bottom + 3),
        on(half, bottom + 3),
        on(half, top),
        front(0.55, top),
      ],
      fill: DRUM.shadow,
    },
    ...zigzag.slice(1).map((to, i) => line(zigzag[i] ?? to, to, 3, GOLD)),
    oval(on(0, top), half + 1, 10, DRUM.hoop),
    oval(on(0, top + 2), half - 1, 8.5, CREAM),
    // Two sticks across the skin.
    line(on(-15, top + 1), on(8, top + 11), 3, STAND.top),
    circle(on(-15, top + 1), 3.2, STAND.side),
    line(on(15, top + 1), on(-8, top + 11), 3, STAND.top),
    circle(on(15, top + 1), 3.2, STAND.side),
  ];
}

/** It looks to the right, with the key in its back. */
function duck(on: On): Shape[] {
  return [
    line(on(-13, 34), on(-21, 46), 3, DUCK.key),
    circle(on(-25, 46), 4.5, DUCK.key),
    circle(on(-19, 51), 4.5, DUCK.key),
    { points: [on(-27, 34), on(-12, 30), on(-12, 16)], fill: DUCK.body },
    oval(on(-1, 23), 22, 15, DUCK.body),
    oval(on(-5, 24), 11, 7, DUCK.wing, 0.15),
    { points: [on(17, 56), on(29, 51), on(27, 46), on(16, 46)], fill: DUCK.beak },
    circle(on(8, 51), 14, DUCK.body, 22),
    circle(on(12, 55), 2.6, DARK),
  ];
}

/** It goes to the right. */
function train(on: On): Shape[] {
  const part = (left: number, right: number, bottom: number, top: number, fill: number): Shape => ({
    points: [on(left, bottom), on(right, bottom), on(right, top), on(left, top)],
    fill,
  });
  const wheel = (dx: number, radius: number): Shape[] => [
    circle(on(dx, 6 + radius), radius, TRAIN.wheel, 22),
    circle(on(dx, 6 + radius), radius - 3.5, DUCK.key, 18),
    circle(on(dx, 6 + radius), 2.4, TRAIN.wheel),
  ];
  return [
    part(-27, 25, 15, 23, TRAIN.dark),
    part(-4, 22, 22, 42, TRAIN.body),
    part(-4, 22, 36, 42, TRAIN.light),
    circle(on(22, 32), 7.5, GOLD),
    part(-26, -3, 22, 60, TRAIN.body),
    part(-21, -8, 38, 53, TRAIN.window),
    part(-29, 0, 59, 65, DRUM.side),
    part(8, 15, 42, 55, TRAIN.dark),
    { points: [on(8, 54), on(15, 54), on(19, 66), on(4, 66)], fill: TRAIN.dark },
    { points: [on(23, 9), on(30, 9), on(24, 20)], fill: GOLD },
    ...wheel(-16, 11),
    ...wheel(8, 8.5),
    ...wheel(21, 5),
  ];
}

/** It sits with its feet to the front. */
function bear(on: On): Shape[] {
  const both = (dx: number, shapes: (side: number) => Shape[]): Shape[] => [...shapes(-dx), ...shapes(dx)];
  return [
    ...both(18, (x) => [oval(on(x, 27), 6, 11, BEAR.shadow, x > 0 ? -0.5 : 0.5)]),
    oval(on(0, 24), 17, 16, BEAR.fur),
    oval(on(0, 23), 10, 11, BEAR.snout),
    ...both(15, (x) => [circle(on(x, 13), 8.5, BEAR.shadow, 18), circle(on(x, 13), 4.5, BEAR.snout)]),
    ...both(13, (x) => [circle(on(x, 64), 7, BEAR.fur, 18), circle(on(x, 64), 3.5, BEAR.snout)]),
    oval(on(0, 52), 17, 15, BEAR.fur),
    oval(on(0, 47), 8, 6, BEAR.snout),
    oval(on(0, 50), 3.4, 2.4, DARK),
    ...both(6.5, (x) => [circle(on(x, 56), 2.3, DARK)]),
    ...both(11, (x) => [{ points: [on(0, 36), on(x, 42), on(x, 30)], fill: BEAR.bow }]),
    circle(on(0, 36), 3.2, DRUM.shadow),
  ];
}
