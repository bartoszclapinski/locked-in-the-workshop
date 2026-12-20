import type { ScreenPoint } from '../../shared/iso/iso';
import type { ObjectSign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { box, circle, cut, line, round, sized, type At } from './isoBox';
import type { Shape } from './roomShapes';
import { signPlate } from './signShapes';

// The boiler room. The copper and the fire are those of file 03, the rest is not from the design.

const COPPER = { left: 0xb0683c, right: 0x8d4d28, top: 0xd08c5c };
const BAND = { left: 0x6b3a20, right: 0x522913, top: 0x7d4a2c };
const IRON = { left: 0x4a525d, right: 0x353c46, top: 0x656e7a };
const FIRE_DOOR = { frame: 0x2b313a, cold: 0x6f7781, ash: 0x59616b };
const FIRE = { outside: 0xf0641e, inside: 0xffd34d };
const LEVER = { stick: 0xcfd6de, knob: 0xe04540 };
const STEAM = { fill: 0xffffff, alpha: 0.85 };
const WHEEL = { closed: 0x9aa5b1, open: palette.gold.hex, hub: 0x2b313a };

/** Two tiles long, with the fire in the first piece and the lever in the last one. `hot` = it makes steam. */
export function boiler(at: At, i: number, count: number, hot: boolean): Shape[] {
  const [isFirst, isLast] = [i === 0, i === count - 1];
  const along = (from: number, depth: number, height: number, z: number) =>
    sized(from, 0.5 - depth / 2, count - 2 * from, depth, height, z);
  const legs = [0.14, count - 0.26].filter((x) => Math.floor(x) === i);
  const lever = count - 0.32;
  return [
    ...legs.flatMap((x) => box(at, sized(x, 0.76, 0.12, 0.12, 10, 0), IRON)),
    ...cut(at, along(0.06, 0.8, 68, 8), i, count, COPPER),
    ...[14, 64].flatMap((z) => cut(at, along(0.04, 0.84, 5, z), i, count, BAND)),
    ...cut(at, along(0.16, 0.56, 12, 76), i, count, COPPER),
    ...(isFirst ? box(at, sized(0.3, 0.3, 0.22, 0.22, 24, 88), IRON) : []),
    ...(isFirst ? fireDoor(at, hot) : []),
    ...(isLast ? leverShapes(at(lever, 0.92, 40), hot) : []),
    ...(isFirst && hot ? cloud(at(0.41, 0.41, 124), 1) : []),
    ...(isLast && hot ? cloud(at(count - 0.5, 0.5, 102), 0.85) : []),
  ];
}

/** On the front face. */
function fireDoor(at: At, hot: boolean): Shape[] {
  const on = (x: number, z: number): ScreenPoint => at(0.46 + x, 0.92, 38 + z);
  const oval = (width: number, height: number, fill: number): Shape =>
    round((dx, dy) => on(dx * width, dy * height), fill, 20);
  const flame = (x: number, height: number, width: number, fill: number): Shape => ({
    points: [on(x - width, -11), on(x, height - 11), on(x + width, -11)],
    fill,
  });
  const inside = hot
    ? [
        oval(0.25, 14, FIRE.outside),
        ...[flame(-0.12, 15, 0.08, FIRE.inside), flame(0.12, 15, 0.08, FIRE.inside)],
        flame(0, 22, 0.1, FIRE.inside),
      ]
    : [
        oval(0.25, 14, FIRE_DOOR.cold),
        ...[-0.12, 0, 0.12].map((x) => line(on(x, -10), on(x, 10), 2, FIRE_DOOR.ash)),
      ];
  return [oval(0.31, 18, FIRE_DOOR.frame), ...inside];
}

/** Up, and pulled down when the boiler is hot. */
function leverShapes(hinge: ScreenPoint, down: boolean): Shape[] {
  const end = { x: hinge.x + (down ? 9 : 5), y: hinge.y + (down ? 18 : -26) };
  return [
    line(hinge, end, 4.5, LEVER.stick),
    circle(hinge, 5.5, FIRE_DOOR.frame),
    circle(end, 5.5, LEVER.knob),
  ];
}

function cloud({ x, y }: ScreenPoint, size: number): Shape[] {
  return (
    [
      [-7, 1, 5.5],
      [7, 1, 5.5],
      [0, -4, 7.5],
    ] as const
  ).map(([dx, dy, radius]) => ({
    ...circle({ x: x + dx * size, y: y + dy * size }, radius * size, STEAM.fill),
    alpha: STEAM.alpha,
  }));
}

/** How high the middle of the sign is: above the caps of elves that stand in front of the valve. */
export const VALVE_SIGN_HEIGHT = 76;
const WHEEL_HEIGHT = 27;

/** A short pipe with a wheel, and behind it a post with the sign. The wheel of an `open` one is turned and golden. */
export function valve(at: At, _i: number, _count: number, open: boolean, sign?: ObjectSign): Shape[] {
  const middle = at(0.5, 0.5, 0);
  const pipe = (z: number, halfWidth: number, height: number): Shape[] => {
    const part = (from: number, to: number, fill: number): Shape => ({
      points: [
        { x: middle.x + from, y: middle.y - z },
        { x: middle.x + to, y: middle.y - z },
        { x: middle.x + to, y: middle.y - z - height },
        { x: middle.x + from, y: middle.y - z - height },
      ],
      fill,
    });
    const end = (y: number, fill: number): Shape =>
      round((dx, dy) => ({ x: middle.x + dx * halfWidth, y: y + (dy * halfWidth) / 2 }), fill, 20);
    return [
      end(middle.y - z, COPPER.right),
      part(-halfWidth, halfWidth, COPPER.left),
      part(halfWidth * 0.3, halfWidth, COPPER.right),
      end(middle.y - z - height, COPPER.top),
    ];
  };
  const top = at(0.5, 0.5, VALVE_SIGN_HEIGHT);
  return [
    ...(sign === undefined ? [] : [line(at(0.4, 0.4, 0), { x: top.x, y: top.y + 10 }, 5, IRON.left)]),
    ...pipe(0, 17, 6),
    ...pipe(6, 10, 32),
    ...wheel({ x: middle.x, y: middle.y - WHEEL_HEIGHT }, open),
    ...(sign === undefined ? [] : signPlate(top, sign)),
  ];
}

/** With knobs at the ends of its spokes, so that everybody sees how it is turned. */
function wheel(centre: ScreenPoint, open: boolean): Shape[] {
  const fill = open ? WHEEL.open : WHEEL.closed;
  const at = (angle: number, radius: number): ScreenPoint => ({
    x: centre.x + Math.cos(angle) * radius,
    y: centre.y + Math.sin(angle) * radius,
  });
  const corners = Array.from({ length: 24 }, (_, k) => at((k / 24) * 2 * Math.PI, 14.5));
  const spokes = [0, 1, 2, 3].map((k) => (k / 2) * Math.PI + (open ? Math.PI / 4 : 0));
  return [
    circle(centre, 16.5, WHEEL.hub),
    ...corners.map((from, k) => line(from, corners[(k + 1) % corners.length] ?? from, 4, fill)),
    ...spokes.flatMap((angle) => [
      line(centre, at(angle, 20), 4.5, fill),
      circle(at(angle, 20.5), 4.5, fill),
    ]),
    circle(centre, 4.5, WHEEL.hub),
  ];
}
