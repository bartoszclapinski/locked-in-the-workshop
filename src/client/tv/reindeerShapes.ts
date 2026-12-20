import type { ScreenPoint } from '../../shared/iso/iso';
import type { BucketLook } from '../../shared/rooms/items';
import type { ObjectSign } from '../../shared/rooms/objects';
import { feedHeap } from './bucketShapes';
import { circle, cut, line, round, sized, type At } from './isoBox';
import type { Shape } from './roomShapes';
import { SIGN_RADIUS, signPlate } from './signShapes';

// The stable of file 03, bigger and seen from the front. Colors converted once from oklch.

const WOOD = { left: 0x744a2b, right: 0x5b3316, top: 0x8e6343 };
const FUR = { left: 0x7a5033, right: 0x623a1f, top: 0x946948 };
const BLANKET = { left: 0x2f6f54, right: 0x1f5840, top: 0x438a6b };
const TROUGH = { left: 0x593a24, right: 0x43270f, top: 0x2c190a };
const FACE = {
  ...{ fur: 0x8f6444, muzzle: 0xc09a78, ear: 0x714a2e, antler: 0xcda77f },
  ...{ white: 0xffffff, ink: 0x1b2130, nose: 0x2b1c14 },
};
/** Of Rudolph: dull until he is fed. */
const RED_NOSE = { dull: 0x8c3a35, shining: 0xf0363a, light: 0xff7a5c, spark: 0xffd9cf };
const CHAIN = 0x8b6b4c;

/**
 * The sign hangs at the back edge between the two tiles, higher than the posts of the next stall, which is drawn later.
 * Its chains go up to `chainTop` above its middle. The garland on the wall keeps away from it.
 */
export const REINDEER_SIGN = { along: 1, height: 104, chainTop: SIGN_RADIUS + 8 } as const;

/** Of a heap of feed in the trough, in tiles: as wide as a carried bucket. */
const HEAP_WIDTH = 0.375;

/**
 * Two tiles long: the head and the sign are whole in the second piece. The trough has what it has `eaten`, also while it
 * is not yet `fed`.
 */
export function reindeer(
  at: At,
  i: number,
  count: number,
  fed: boolean,
  sign: ObjectSign | undefined,
  eaten: readonly BucketLook[],
): Shape[] {
  const isLast = i === count - 1;
  const posts = (y: number, height: number): Shape[] =>
    [0.02, count - 0.1].flatMap((x) =>
      Math.floor(x) === i ? cut(at, sized(x, y, 0.08, 0.08, height, 0), i, i + 1, WOOD) : [],
    );
  const legs = [0.42, 1.06].flatMap((x) =>
    [0.26, 0.52].flatMap((y) =>
      Math.floor(x) === i ? cut(at, sized(x, y, 0.1, 0.1, 14, 0), i, i + 1, FUR) : [],
    ),
  );
  return [
    ...posts(0.04, 60),
    ...cut(at, sized(0.02, 0.06, count - 0.04, 0.05, 8, 30), i, count, WOOD),
    ...legs,
    ...cut(at, sized(0.36, 0.24, 0.86, 0.4, 20, 14), i, 2, FUR),
    ...(i === 0 ? cut(at, sized(0.5, 0.22, 0.5, 0.44, 13, 22), i, 1, BLANKET) : []),
    ...cut(at, sized(0.3, 0.74, count - 0.6, 0.2, 11, 0), i, count, TROUGH),
    ...feedInTrough(at, i, count, eaten),
    ...(isLast ? [...head(at, fed, sign === 'nose'), ...posts(0.9, 24)] : posts(0.9, 24)),
    ...(isLast && sign !== undefined ? hangingSign(at, sign) : []),
  ];
}

/** One heap for every piece: one kind fills the whole trough, and two kinds have a half each, the first one on the left. */
function feedInTrough(at: At, i: number, count: number, eaten: readonly BucketLook[]): Shape[] {
  const look = eaten[Math.floor((i * eaten.length) / count)];
  if (look === undefined) return [];
  const middle = (Math.max(0.35, i) + Math.min(count - 0.35, i + 1)) / 2;
  const tileWidth = at(1, 0).x - at(0, 1).x;
  return feedHeap(look, at(middle, 0.84, 13), HEAP_WIDTH * tileWidth);
}

/** Round on the screen, so that the face can be read from the sofa. */
function head(at: At, fed: boolean, isRudolph: boolean): Shape[] {
  const { x, y } = at(1.16, 0.44, 45);
  const on = (dx: number, dy: number): ScreenPoint => ({ x: x + dx, y: y + dy });
  const oval = (dx: number, dy: number, width: number, height: number, fill: number): Shape =>
    round((cos, sin) => on(dx + cos * width, dy + sin * height), fill, 20);
  const antler = (side: -1 | 1): Shape[] => [
    line(on(side * 4, -9), on(side * 9, -20), 2.8, FACE.antler),
    line(on(side * 9, -20), on(side * 8, -28), 2.4, FACE.antler),
    line(on(side * 7, -16), on(side * 14, -21), 2.2, FACE.antler),
    line(on(side * 14, -21), on(side * 14.5, -26), 2, FACE.antler),
  ];
  const ear = (side: -1 | 1): Shape => ({
    points: [on(side * 6, -8), on(side * 15, -10), on(side * 8, -2)],
    fill: FACE.ear,
  });
  const eye = (side: -1 | 1): Shape[] =>
    fed
      ? [
          line(on(side * 4.5 - 2.8, -1), on(side * 4.5, -4), 1.8, FACE.ink),
          line(on(side * 4.5, -4), on(side * 4.5 + 2.8, -1), 1.8, FACE.ink),
        ]
      : [circle(on(side * 4.5, -3), 3.1, FACE.white), circle(on(side * 4.5, -2.2), 1.9, FACE.ink)];
  const mouth = fed
    ? [line(on(-4, 12), on(0, 14.5), 1.6, FACE.ink), line(on(0, 14.5), on(4, 12), 1.6, FACE.ink)]
    : [line(on(-2.5, 13.5), on(2.5, 13.5), 1.6, FACE.ink)];
  return [
    ...antler(-1),
    ...antler(1),
    ...[ear(-1), ear(1)],
    oval(0, -1, 10, 11, FACE.fur),
    oval(0, 9, 8, 7.5, FACE.muzzle),
    ...eye(-1),
    ...eye(1),
    ...mouth,
    ...nose(on(0, 6), fed, isRudolph),
  ];
}

function nose(centre: ScreenPoint, fed: boolean, isRudolph: boolean): Shape[] {
  if (!isRudolph) return [circle(centre, 3, FACE.nose)];
  if (!fed) return [circle(centre, 4, RED_NOSE.dull)];
  return [
    { ...circle(centre, 20, RED_NOSE.light), alpha: 0.22 },
    { ...circle(centre, 12, RED_NOSE.light), alpha: 0.3 },
    circle(centre, 5.5, RED_NOSE.shining),
    circle({ x: centre.x - 1.8, y: centre.y - 1.8 }, 1.6, RED_NOSE.spark),
  ];
}

function hangingSign(at: At, sign: ObjectSign): Shape[] {
  const centre = at(REINDEER_SIGN.along, 0, REINDEER_SIGN.height);
  const onWall = (side: -1 | 1): Shape =>
    line(
      { x: centre.x + side * 12, y: centre.y - 14 },
      { x: centre.x + side * 5, y: centre.y - REINDEER_SIGN.chainTop },
      2,
      CHAIN,
    );
  return [onWall(-1), onWall(1), ...signPlate(centre, sign)];
}
