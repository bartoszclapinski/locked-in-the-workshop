import type { ScreenPoint } from '../../shared/iso/iso';
import type { CookieSign, ObjectSign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { GINGERBREAD } from './bucketShapes';
import { circle, line, type At } from './isoBox';
import type { Shape } from './roomShapes';

// Big gingerbread cookies, flat on the floor. Not from the design. The dough is almost as brown as the floor, so the dark
// edge is what makes them seen from the sofa.

export const EDGE = 0x5a2f14;
const SWEETS = [0xe64343, 0x4fc06a, palette.gold.hex] as const;

/** All sizes in pixels. How far the lower copy of the edge is under the upper one: it makes the cookie look thick. */
const THICKNESS = 4;
/** From the edge of the cookie, along the floor. */
const DOUGH_INSET = 3;
const ICING = { inset: 7, width: 3.4 } as const;
const SWEET_RADIUS = 3;

/** On the floor, from the middle of the cookie; `y` is drawn half as long. */
type FloorPoint = readonly [x: number, y: number];

interface CookieShape {
  /** The outline, made smaller by `inset` on every side. Never the same point twice in a row. */
  readonly outline: (inset: number) => FloorPoint[];
  /** Where the three sweets lie. */
  readonly sweets: readonly [FloorPoint, FloorPoint, FloorPoint];
}

const COOKIES: Record<CookieSign, CookieShape> = {
  star: {
    outline: (inset) =>
      Array.from({ length: 10 }, (_, k) => {
        const radius = (34 - 1.4 * inset) * (k % 2 === 0 ? 1 : 0.58);
        const angle = (k / 10) * 2 * Math.PI - Math.PI / 2;
        // A little lower, because it has no tip at the bottom.
        return [Math.cos(angle) * radius, Math.sin(angle) * radius + 3];
      }),
    sweets: [
      [-8, 6],
      [0, -6],
      [8, 6],
    ],
  },
  heart: {
    outline: (inset) =>
      Array.from({ length: 24 }, (_, k) => {
        const angle = (k / 24) * 2 * Math.PI;
        const scale = 2 - inset / 14;
        const y =
          13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
        return [16 * Math.sin(angle) ** 3 * scale, -(y + 2.5) * scale];
      }),
    sweets: [
      [-10, -7],
      [0, 8],
      [10, -7],
    ],
  },
  moon: {
    outline: moonOutline,
    sweets: [
      [-7, -15],
      [-15, 0],
      [-7, 15],
    ],
  },
};
/** Without a sign; the game never shows it. */
const ROUND: CookieShape = {
  outline: (inset) => arc(0, 31 - inset, 0, 2 * Math.PI, 24).slice(0, -1),
  sweets: COOKIES.star.sweets,
};

/** Open = with icing. A plain one is the same without the last shapes. */
export function cookie(at: At, open: boolean, sign: ObjectSign | undefined): Shape[] {
  const { outline, sweets } = isCookieSign(sign) ? COOKIES[sign] : ROUND;
  const middle = at(0.5, 0.5);
  const on = ([x, y]: FloorPoint, down = 0): ScreenPoint => ({
    x: middle.x + x,
    y: middle.y - THICKNESS / 2 + y / 2 + down,
  });
  const edge = (down: number): Shape => ({ points: outline(0).map((point) => on(point, down)), fill: EDGE });
  const dough = { points: outline(DOUGH_INSET).map((point) => on(point)), fill: GINGERBREAD.dough };
  const plain = [edge(THICKNESS), edge(0), dough];
  if (!open) return plain;
  const icing = outline(ICING.inset).map((point) => on(point));
  return [
    ...plain,
    ...icing.map((from, i) =>
      line(from, icing[(i + 1) % icing.length] ?? from, ICING.width, GINGERBREAD.icing),
    ),
    ...sweets.map((sweet, i) => circle(on(sweet), SWEET_RADIUS, SWEETS[i] ?? EDGE)),
  ];
}

function isCookieSign(sign: ObjectSign | undefined): sign is CookieSign {
  return sign !== undefined && sign in COOKIES;
}

/** A circle without the part that another one, moved to the right, takes away. */
function moonOutline(inset: number): FloorPoint[] {
  const [radius, bite, apart] = [32 - inset, 22 + inset, 17];
  /** Where the circles meet: the two tips. */
  const tip = (radius ** 2 - bite ** 2 + apart ** 2) / (2 * apart);
  const outside = Math.acos(tip / radius);
  const inside = Math.acos((tip - apart) / bite);
  return [
    ...arc(0, radius, outside, 2 * Math.PI - outside, 16),
    // Without its ends: they are the tips again.
    ...arc(apart, bite, 2 * Math.PI - inside, inside, 12).slice(1, -1),
  ].map(([x, y]) => [x + 4, y]);
}

/** `count` steps along a circle with its middle at `x`, with both ends. */
function arc(x: number, radius: number, from: number, to: number, count: number): FloorPoint[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / count;
    return [x + Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}
