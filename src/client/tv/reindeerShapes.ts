import type { ScreenPoint } from '../../shared/iso/iso';
import type { ReindeerSign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { circle, cut, line, round, sized, type At } from './isoBox';
import type { Shape } from './roomShapes';

// The stable of file 03, bigger and seen from the front. Colors converted once from oklch.

const WOOD = { left: 0x744a2b, right: 0x5b3316, top: 0x8e6343 };
const FUR = { left: 0x7a5033, right: 0x623a1f, top: 0x946948 };
const BLANKET = { left: 0x2f6f54, right: 0x1f5840, top: 0x438a6b };
const TROUGH = { left: 0x593a24, right: 0x43270f, top: 0x2c190a };
const FEED = { left: 0xcfae55, right: 0xb5953f, top: 0xe8c86d };
const FACE = {
  ...{ fur: 0x8f6444, muzzle: 0xc09a78, ear: 0x714a2e, antler: 0xcda77f },
  ...{ white: 0xffffff, ink: 0x1b2130, nose: 0x2b1c14 },
};
/** Of Rudolph: dull until he is fed. */
const RED_NOSE = { dull: 0x8c3a35, shining: 0xf0363a, light: 0xff7a5c, spark: 0xffd9cf };
const SIGN = { rim: 0x3c2111, plate: 0x1c2440, chain: 0x8b6b4c, red: 0xe64343 };

/** Higher than the posts of the next stall, which is drawn later. */
const SIGN_HEIGHT = 104;
const SIGN_RADIUS = 22;

/** Two tiles long: the head and the sign are whole in the second piece. A `fed` one has a full trough. */
export function reindeer(at: At, i: number, count: number, fed: boolean, sign?: ReindeerSign): Shape[] {
  const part = (x: number, y: number, width: number, depth: number, height: number, from: number) =>
    sized(x, y, width, depth, height, from);
  const isLast = i === count - 1;
  const posts = (y: number, height: number): Shape[] =>
    [0.02, count - 0.1].flatMap((x) =>
      Math.floor(x) === i ? cut(at, part(x, y, 0.08, 0.08, height, 0), i, i + 1, WOOD) : [],
    );
  const legs = [0.42, 1.06].flatMap((x) =>
    [0.26, 0.52].flatMap((y) =>
      Math.floor(x) === i ? cut(at, part(x, y, 0.1, 0.1, 14, 0), i, i + 1, FUR) : [],
    ),
  );
  return [
    ...posts(0.04, 60),
    ...cut(at, part(0.02, 0.06, count - 0.04, 0.05, 8, 30), i, count, WOOD),
    ...legs,
    ...cut(at, part(0.36, 0.24, 0.86, 0.4, 20, 14), i, 2, FUR),
    ...(i === 0 ? cut(at, part(0.5, 0.22, 0.5, 0.44, 13, 22), i, 1, BLANKET) : []),
    ...cut(at, part(0.3, 0.74, count - 0.6, 0.2, 11, 0), i, count, TROUGH),
    ...(fed ? cut(at, part(0.35, 0.77, count - 0.7, 0.14, 5, 11), i, count, FEED) : []),
    ...(isLast ? [...head(at, fed, sign === 'nose'), ...posts(0.9, 24)] : posts(0.9, 24)),
    ...(isLast && sign !== undefined ? hangingSign(at, sign) : []),
  ];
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

function hangingSign(at: At, sign: ReindeerSign): Shape[] {
  const centre = at(1, 0, SIGN_HEIGHT);
  const onWall = (side: -1 | 1): Shape =>
    line(
      { x: centre.x + side * 12, y: centre.y - 14 },
      { x: centre.x + side * 5, y: centre.y - SIGN_RADIUS - 8 },
      2,
      SIGN.chain,
    );
  const disc = (radius: number, fill: number): Shape =>
    round((dx, dy) => ({ x: centre.x + dx * radius, y: centre.y + dy * radius }), fill, 28);
  return [
    ...[onWall(-1), onWall(1)],
    disc(SIGN_RADIUS, SIGN.rim),
    disc(SIGN_RADIUS - 2.5, SIGN.plate),
    ...SIGNS[sign](centre),
  ];
}

const SIGNS: Record<ReindeerSign, (centre: ScreenPoint) => Shape[]> = {
  star: ({ x, y }) => {
    const points = Array.from({ length: 10 }, (_, k) => {
      const radius = k % 2 === 0 ? 16 : 6.8;
      const angle = (k / 10) * 2 * Math.PI - Math.PI / 2;
      return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
    });
    return [{ points, fill: palette.gold.hex }];
  },
  // A crescent: along the outer edge, and back along the inner one.
  moon: ({ x, y }) => {
    const arc = (dx: number, radius: number, from: number, to: number): ScreenPoint[] =>
      Array.from({ length: 13 }, (_, k) => {
        const angle = from + ((to - from) * k) / 12;
        return { x: x + dx + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
      });
    const [outer, inner] = [arc(1, 15, 0.9, 2 * Math.PI - 0.9), arc(7.2, 12.2, 2 * Math.PI - 1.3, 1.3)];
    return [{ points: [...outer, ...inner], fill: palette.cream.hex }];
  },
  bell: ({ x, y }) => {
    const half = [
      [3, -12],
      [7, -8],
      [8.5, 2],
      [13, 8],
    ] as const;
    const points = [
      ...half.map(([dx, dy]) => ({ x: x + dx, y: y + dy })),
      ...[...half].reverse().map(([dx, dy]) => ({ x: x - dx, y: y + dy })),
    ];
    return [
      circle({ x, y: y - 12.5 }, 3, palette.gold.hex),
      { points, fill: palette.gold.hex },
      circle({ x, y: y + 11 }, 3.8, palette.gold.hex),
    ];
  },
  nose: ({ x, y }) => [circle({ x, y }, 12, SIGN.red), circle({ x: x - 4, y: y - 4.5 }, 3, RED_NOSE.spark)],
};
