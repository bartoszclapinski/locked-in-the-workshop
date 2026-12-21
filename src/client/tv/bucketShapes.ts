import { project, type ScreenPoint } from '../../shared/iso/iso';
import type { BucketLook } from '../../shared/rooms/items';
import { box, circle, line, round } from './isoBox';
import type { Shape } from './roomShapes';

// Not from the design, only the colors of the feed. All sizes are in widths of the bucket.

const TIN = { side: 0x8d97a3, shadow: 0x6f7985, rim: 0xc3cbd4, inside: 0x3d454f };
const HAY = { dark: 0xb8902f, light: 0xeccb62 };
const APPLE = { skin: 0xd23a35, light: 0xf08a7c, leaf: 0x3f9a4c };
const CARROT = { root: 0xef7f1f, tops: 0x4fae55 };
const ACORN = { nut: 0xdb9440, cap: 0x5a3517, light: 0xf6cf94 };
const SUGAR = { left: 0xdfe5ee, right: 0xbcc6d4, top: 0xffffff, edge: 0x8f9bab };
const MOSS = { dark: 0x2f6b2c, light: 0x6aa544 };
export const GINGERBREAD = { dough: 0x9c5a2c, icing: 0xfff1dc };

/** Of the rim above the floor. */
export const BUCKET_HEIGHT = 0.42;
const RIM = { x: 0.5, y: 0.2 };
const BOTTOM = { x: 0.37, y: 0.15 };

/** Places around the middle of the rim, in widths; `y` grows down as on the screen. */
type Place = (x: number, y: number) => ScreenPoint;

/** As wide as a parcel and with its lowest point at the same height. `middle` is the middle of its bottom. */
export function bucket(look: BucketLook, middle: ScreenPoint, width: number): Shape[] {
  // The lowest corner of a parcel is a quarter of the width below its middle.
  const bottom = middle.y + width * (0.25 - BOTTOM.y);
  const top: Place = (x, y) => ({ x: middle.x + x * width, y: bottom - BUCKET_HEIGHT * width + y * width });
  const below: Place = (x, y) => ({ x: middle.x + x * width, y: bottom + y * width });
  const oval = (at: Place, { x, y }: typeof RIM, fill: number): Shape =>
    round((cos, sin) => at(cos * x, sin * y), fill, 20);
  const side = (from: number, to: number, fill: number): Shape => ({
    points: [top(from * RIM.x, 0), top(to * RIM.x, 0), below(to * BOTTOM.x, 0), below(from * BOTTOM.x, 0)],
    fill,
  });
  return [
    oval(below, BOTTOM, TIN.shadow),
    side(-1, 1, TIN.side),
    side(0.35, 1, TIN.shadow),
    oval(top, RIM, TIN.rim),
    oval(top, { x: RIM.x - 0.05, y: RIM.y - 0.04 }, TIN.inside),
    ...feedHeap(look, top(0, 0), width),
  ];
}

/** What sticks out of a bucket of this width; `rim` is the middle of its rim. Also in the trough of a reindeer. */
export function feedHeap(look: BucketLook, rim: ScreenPoint, width: number): Shape[] {
  return FEED[look]((x, y) => ({ x: rim.x + x * width, y: rim.y + y * width }), width);
}

const FEED: Record<BucketLook, (at: Place, width: number) => Shape[]> = {
  hayBucket: (at, width) => {
    const tuft = [
      ...[at(-0.42, 0.03), at(-0.46, -0.22), at(-0.3, -0.14), at(-0.26, -0.4), at(-0.1, -0.24)],
      ...[at(0.02, -0.5), at(0.12, -0.24), at(0.3, -0.42), at(0.3, -0.14), at(0.47, -0.2)],
      ...[at(0.42, 0.03), at(0.2, 0.13), at(-0.2, 0.13)],
    ];
    const stalks = [
      [-0.2, 0.06, -0.3, -0.2],
      [-0.04, 0.08, 0, -0.32],
      [0.14, 0.07, 0.26, -0.24],
    ] as const;
    return [
      { points: tuft, fill: HAY.light },
      ...stalks.map(([x, y, toX, toY]) => line(at(x, y), at(toX, toY), 0.045 * width, HAY.dark)),
    ];
  },
  appleBucket: (at, width) =>
    (
      [
        [0, -0.22],
        [-0.2, -0.02],
        [0.2, -0.02],
      ] as const
    ).flatMap(([x, y]) => [
      circle(at(x, y), 0.2 * width, APPLE.skin),
      circle(at(x - 0.07, y - 0.07), 0.055 * width, APPLE.light),
      line(at(x + 0.01, y - 0.17), at(x + 0.1, y - 0.25), 0.07 * width, APPLE.leaf),
    ]),
  carrotBucket: (at, width) =>
    (
      [
        [-0.2, -0.3],
        [0.02, -0.1],
        [0.24, 0.16],
      ] as const
    ).flatMap(([x, lean]) => {
      const end = { x: x + lean * 0.35, y: -0.4 };
      return [
        line(at(end.x, end.y), at(end.x - 0.07, end.y - 0.17), 0.05 * width, CARROT.tops),
        line(at(end.x, end.y), at(end.x + 0.07, end.y - 0.17), 0.05 * width, CARROT.tops),
        {
          points: [
            ...[at(x - 0.06, 0.1), at(end.x - 0.1, end.y), at(end.x, end.y - 0.05)],
            ...[at(end.x + 0.1, end.y), at(x + 0.06, 0.1)],
          ],
          fill: CARROT.root,
        },
      ];
    }),
  // Two big ones: three could not be told from the sofa.
  acornBucket: (at) =>
    (
      [
        [0.2, -0.08],
        [-0.2, -0.14],
      ] as const
    ).flatMap(([x, y]) => [
      {
        points: [
          ...[at(x - 0.2, y - 0.08), at(x + 0.2, y - 0.08), at(x + 0.17, y + 0.1)],
          ...[at(x, y + 0.27), at(x - 0.17, y + 0.1)],
        ],
        fill: ACORN.nut,
      },
      round((cos, sin) => at(x - 0.08 + cos * 0.035, y + 0.06 + sin * 0.07), ACORN.light),
      round((cos, sin) => at(x + cos * 0.24, y - 0.1 + sin * 0.12), ACORN.cap),
      {
        points: [at(x - 0.03, y - 0.18), at(x, y - 0.34), at(x + 0.06, y - 0.33), at(x + 0.04, y - 0.18)],
        fill: ACORN.cap,
      },
    ]),
  sugarBucket: (at, width) =>
    (
      [
        [0, -0.12],
        [-0.22, 0],
        [0.22, 0],
        [0, 0.1],
        [0, -0.2],
      ] as const
    ).flatMap(([x, y]) => {
      const floor = { origin: at(x, y - 0.1), tileWidth: 0.36 * width };
      const whole = { x: 0, y: 0, width: 1, depth: 1, height: 0.2 * width, from: 0 };
      return box((a, b, z) => project(floor, a, b, z), whole, SUGAR);
    }),
  mossBucket: (at, width) => [
    round((cos, sin) => at(cos * 0.45, -0.04 + sin * 0.18), MOSS.dark),
    ...(
      [
        [-0.22, -0.08, 0.2],
        [0.22, -0.08, 0.2],
        [0, -0.16, 0.24],
      ] as const
    ).map(([x, y, radius]) => circle(at(x, y), radius * width, MOSS.dark)),
    ...(
      [
        [-0.25, -0.13, 0.11],
        [0.2, -0.13, 0.12],
        [-0.02, -0.24, 0.13],
        [0.02, -0.01, 0.09],
      ] as const
    ).map(([x, y, radius]) => circle(at(x, y), radius * width, MOSS.light)),
  ],
  gingerbreadBucket: (at, width) => {
    const star = (size: number): ScreenPoint[] =>
      Array.from({ length: 10 }, (_, k) => {
        const radius = k % 2 === 0 ? size : size * 0.56;
        const angle = (k / 10) * 2 * Math.PI - Math.PI / 2;
        return at(Math.cos(angle) * radius, -0.2 + Math.sin(angle) * radius);
      });
    return [
      { points: star(0.46), fill: GINGERBREAD.dough },
      { points: star(0.35), fill: GINGERBREAD.icing },
      { points: star(0.26), fill: GINGERBREAD.dough },
      circle(at(0, -0.2), 0.05 * width, GINGERBREAD.icing),
    ];
  },
};
