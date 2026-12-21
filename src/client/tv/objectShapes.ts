import type { TvItem, TvObject } from '../../shared/game/tvView';
import type { Tile } from '../../shared/grid/tile';
import { project, type Projection } from '../../shared/iso/iso';
import type { BucketLook } from '../../shared/rooms/items';
import type { ObjectLook, ObjectSign } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { book } from './bookShapes';
import { boiler, valve } from './boilerShapes';
import { cookie } from './cookieShapes';
import { drawers } from './drawersShapes';
import { eatenBy } from './eaten';
import { box, circle, cut, line, round, sized, type At } from './isoBox';
import { decorShapes } from './objectDecor';
import { reindeer } from './reindeerShapes';
import type { Shape } from './roomShapes';
import { signPlate } from './signShapes';
import { bigToy } from './toyShapes';

/** A part of an object on one tile, so that it can be sorted together with the elves. */
export interface ObjectPiece {
  /** Of the object. */
  readonly id: string;
  /** The first tile of the object when the shapes were made. */
  readonly origin: Tile;
  readonly tile: Tile;
  readonly shapes: readonly Shape[];
}

type FlatLook = 'runeBoard' | 'shaft' | 'door' | 'cookie';
type StandingLook = Exclude<ObjectLook, FlatLook>;

// Shapes and colors of `scene()` in file 01, converted once from oklch. Sizes are in tiles, heights in pixels.
const GOLD = palette.gold.hex;
const TRUNK = { left: 0x5c3824, right: 0x45240f, top: 0x76513c, edge: 0x250700 };
const TREE_LOW = { left: 0x0f6a31, right: 0x00531b, top: 0x33854a, edge: 0x003200 };
const TREE_MIDDLE = { left: 0x137738, right: 0x005f21, top: 0x389252, edge: 0x003d00 };
const TREE_HIGH = { left: 0x258343, right: 0x006b2d, top: 0x459f5d, edge: 0x004908 };
const STAR = { left: 0xf0c551, right: 0xd6ab32, top: 0xffe271, edge: 0xaf8500 };
const CONVEYOR = { left: 0x414f5d, right: 0x2c3947, top: 0x596877 };
const BELT = { left: 0x202429, right: 0x0e1216, top: 0x373b40 };
const TABLE_LEG = { left: 0x774826, right: 0x5f330f, top: 0x936240, edge: 0x3d1300 };
const TABLE_TOP = { left: 0x9a633b, right: 0x814c24, top: 0xb77d56 };
const SHELF = { left: 0x82583b, right: 0x6a4225, top: 0x9e7255 };
const SHELF_BACK = { left: 0x66442c, right: 0x502f17, top: 0x815d44 };
/** Never brown like a parcel, or children would try to take them. */
const TOYS = [
  { left: 0xc74b47, right: 0xac3031, top: 0xe76761 },
  { left: 0xe4b750, right: 0xca9d33, top: 0xffd46f },
  { left: 0x009342, right: 0x007b2a, top: 0x37b05d },
  { left: 0x0080d1, right: 0x0067b7, top: 0x1e9cf0 },
];
const PRESENT = { left: 0xc74b47, right: 0xac3031, top: 0xe76761, edge: 0x83000d };
const RIBBON = { left: 0xe4b750, right: 0xca9d33, top: 0xffd46f, edge: 0xa37800 };
const SAFE = { left: 0x414853, right: 0x2c333d, top: 0x59616c, edge: 0x10171f };
const SAFE_DOOR = { outline: 0x222933, dialInside: 0x372c15, inside: 0x0c121a };
const CRATE = { left: 0xa47641, right: 0x8b5e29, top: 0xc0915c, edge: 0x673d00 };
const CRATE_PLANK = 0x6c411a;
const SHAFT = { hole: 0x1d252d, edge: 0x5b646f, slat: 0x4d5660 };
const RUNE_BOARD = { frame: 0x3c2111, board: 0x53311b };
const DOOR = { frame: 0x422518, door: 0x905a33, panel: 0x814c24, lamp: 0xe64343, lampEdge: 0x2f1c19 };
const OPEN_DOOR = { light: 0xf5cb70, lightOnFloor: 0.3, lamp: 0x56d57b };
// Not from the design.
const BED = { left: 0x774826, right: 0x5f330f, top: 0x936240 };
const MATTRESS = { left: 0xd8d0c0, right: 0xbfb6a5, top: 0xf6f1e7 };
const PILLOW = { left: 0xcfd6e2, right: 0xb4bccb, top: 0xe6ebf3 };
const QUILT = { left: 0xb23a38, right: 0x942a2c, top: 0xcf4f4b };
const NIGHTSHIRT = { left: 0x5b7fa8, right: 0x48698f, top: 0x7396bd };
const SANTA = { skin: palette.skin.hex, white: 0xffffff, cap: 0xc9302f, cheek: 0xe79a8a, eye: 0x141a29 };
const CLOCK = {
  foot: { left: 0x774826, right: 0x5f330f, top: 0x936240 },
  side: 0x83191c,
  ring: 0xc74b47,
  face: palette.cream.hex,
  hand: 0x1b2130,
  bellShadow: 0xaf8500,
};

/** The things on the floor and on the walls: an elf never stands behind them, so they belong to the empty room. */
export function flatShapes(objects: readonly TvObject[], projection: Projection): Shape[] {
  return objects.flatMap(({ look, sign, tiles, open }) =>
    isFlat(look) ? FLAT[look](atFirst(tiles, projection), open, sign) : [],
  );
}

/** Everything that can cover an elf, one piece for every tile. Of the `items` only the eaten ones are drawn here. */
export function standingPieces(
  objects: readonly TvObject[],
  projection: Projection,
  items: readonly TvItem[] = [],
): ObjectPiece[] {
  return objects.flatMap(({ id, look, sign, decor, tiles, open }) => {
    const [origin] = tiles;
    if (isFlat(look) || origin === undefined) return [];
    const at = atFirst(tiles, projection);
    const eaten = eatenBy({ id, look }, items);
    const shapes = (i: number): Shape[] => [
      ...STANDING[look](at, i, tiles.length, open, sign, eaten, origin),
      ...decorShapes(look, decor, at, i, tiles.length),
    ];
    return tiles.map((tile, i) => ({ id, origin, tile, shapes: shapes(i) }));
  });
}

/** The tile of a piece while the first tile of its object is at `first`, also in the middle of a slide. */
export function pieceTile({ origin, tile }: Pick<ObjectPiece, 'origin' | 'tile'>, first: Tile): Tile {
  return { x: first.x + tile.x - origin.x, y: first.y + tile.y - origin.y };
}

/** On the floor or on a wall, so that an elf never stands behind it. */
function isFlat(look: ObjectLook): look is FlatLook {
  return look in FLAT;
}

function atFirst(tiles: readonly Tile[], projection: Projection): At {
  const { x: left, y: back } = tiles[0] ?? { x: 0, y: 0 };
  return (x, y, z) => project(projection, left + x, back + y, z);
}

const FLAT: Record<FlatLook, (at: At, open: boolean, sign: ObjectSign | undefined) => Shape[]> = {
  runeBoard,
  shaft,
  door,
  cookie,
};

/** The piece number `i` of `count`; the tiles go along `x`. `origin` is the first tile, for what knows its wall. */
const STANDING: Record<
  StandingLook,
  (
    at: At,
    i: number,
    count: number,
    open: boolean,
    sign: ObjectSign | undefined,
    eaten: readonly BucketLook[],
    origin: Tile,
  ) => Shape[]
> = {
  tree,
  conveyor,
  table,
  shelf,
  present,
  safe,
  crate,
  bed,
  clock,
  reindeer,
  boiler,
  valve,
  drawers: (at, _i, _count, open, sign, _eaten, origin) => drawers(at, open, sign, origin),
  toy: (at, _i, _count, open, sign) => bigToy(at, open, sign),
  book: (at, _i, _count, _open, sign) => book(at, sign),
  bigClock: (at, _i, _count, _open, sign) => plainClock(at, 110, sign),
  smallClock: (at, _i, _count, _open, sign) => plainClock(at, 80, sign),
};

function plainClock(at: At, height: number, sign: ObjectSign | undefined): Shape[] {
  const plate = sign === undefined ? [] : signPlate(at(0.5, 0.5, height), sign, 'cream');
  return [...box(at, sized(0.3, 0.3, 0.4, 0.4, height, 0), TABLE_LEG), ...plate];
}

function tree(at: At): Shape[] {
  return [
    ...box(at, sized(0.4, 0.4, 0.2, 0.2, 14, 0), TRUNK),
    ...box(at, sized(0.1, 0.1, 0.8, 0.8, 34, 14), TREE_LOW),
    ...box(at, sized(0.2, 0.2, 0.6, 0.6, 30, 48), TREE_MIDDLE),
    ...box(at, sized(0.3, 0.3, 0.4, 0.4, 26, 78), TREE_HIGH),
    ...box(at, sized(0.44, 0.44, 0.12, 0.12, 10, 104), STAR),
  ];
}

function conveyor(at: At, i: number, count: number): Shape[] {
  return [
    ...cut(at, sized(0, 0.08, count, 0.84, 26, 0), i, count, CONVEYOR),
    ...cut(at, sized(0.05, 0.15, count - 0.1, 0.7, 3, 26), i, count, BELT),
  ];
}

function table(at: At, i: number, count: number): Shape[] {
  const legs = [0.1, count - 0.2].filter((x) => Math.floor(x) === i);
  return [
    ...legs.flatMap((x) => [0.15, 0.75].flatMap((y) => box(at, sized(x, y, 0.1, 0.1, 40, 0), TABLE_LEG))),
    ...cut(at, sized(0.05, 0.1, count - 0.1, 0.8, 6, 40), i, count, TABLE_TOP),
  ];
}

/** Open at the front: a back, two sides and boards with toys. */
function shelf(at: At, i: number, count: number): Shape[] {
  const [from, width] = [0.05, count - 0.1];
  const side = (x: number): Shape[] => box(at, sized(x, 0.05, 0.08, 0.9, 92, 0), SHELF);
  const board = (z: number): Shape[] => cut(at, sized(from, 0.05, width, 0.9, 3, z), i, count, SHELF);
  return [
    ...cut(at, sized(from, 0.05, width, 0.1, 92, 0), i, count, SHELF_BACK),
    ...(i === 0 ? side(from) : []),
    ...[0, 24, 48, 72].flatMap((z, k) => [...board(z), ...toy(at, i, k, z + 3)]),
    ...(i === count - 1 ? side(from + width - 0.08) : []),
    ...board(92),
  ];
}

/**
 * On the board number `k` of the piece `i`. In its left part, because the next piece is drawn over what sticks out, and
 * near the front, so that the board above does not cover it.
 */
function toy(at: At, i: number, k: number, z: number): Shape[] {
  const colors = TOYS[(i + 3 * k) % TOYS.length];
  if (colors === undefined) return [];
  if ((i + k) % 2 === 0) {
    const height = k % 2 === 0 ? 12 : 10;
    return box(at, sized(i + 0.17, 0.55, 0.34, 0.34, height, z), colors);
  }
  const middle = at(i + 0.34, 0.8, z + 7);
  return [circle(middle, 7, colors.left), circle({ x: middle.x - 2, y: middle.y - 3 }, 3, colors.top)];
}

function present(at: At): Shape[] {
  return [
    ...box(at, sized(0.1, 0.1, 0.8, 0.8, 54, 0), PRESENT),
    ...box(at, sized(0.45, 0.09, 0.1, 0.82, 55, 0), RIBBON),
    ...box(at, sized(0.09, 0.45, 0.82, 0.1, 55, 0), RIBBON),
  ];
}

function safe(at: At, _i: number, _count: number, open: boolean): Shape[] {
  const front = (x: number, z: number) => at(x, 0.92, z);
  const doorEdges = [front(0.18, 72), front(0.82, 72), front(0.82, 12), front(0.18, 12)] as const;
  const [a, b, c, d] = doorEdges;
  const dial = front(0.5, 46);
  const inside: Shape[] = open ? [{ points: doorEdges, fill: SAFE_DOOR.inside }] : [];
  const onTheDoor = open
    ? [circle(front(0.5, 40), 5, GOLD)]
    : [
        circle(dial, 10.75, SAFE_DOOR.dialInside),
        circle(dial, 9.25, GOLD),
        circle(dial, 3.5, SAFE_DOOR.dialInside),
      ];
  return [
    ...box(at, sized(0.08, 0.08, 0.84, 0.84, 82, 0), SAFE),
    ...inside,
    ...(
      [
        [a, b],
        [b, c],
        [c, d],
        [d, a],
      ] as const
    ).map(([from, to]) => line(from, to, 2, SAFE_DOOR.outline)),
    ...onTheDoor,
  ];
}

function crate(at: At): Shape[] {
  const planks = [20, 40].flatMap((z) => [
    line(at(0.06, 0.94, z), at(0.94, 0.94, z), 1.5, CRATE_PLANK),
    line(at(0.94, 0.06, z), at(0.94, 0.94, z), 1.5, CRATE_PLANK),
  ]);
  return [...box(at, sized(0.06, 0.06, 0.88, 0.88, 60, 0), CRATE), ...planks];
}

/** Santa lies with his head at the first tile; `awake` he sits. */
function bed(at: At, i: number, count: number, awake: boolean): Shape[] {
  const width = count - 0.1;
  const headboard = box(at, sized(0.02, 0.04, 0.1, 0.92, 50, 0), BED);
  const pillow = box(at, sized(0.16, 0.2, 0.36, 0.6, 7, 22), PILLOW);
  // Where the quilt ends, folded.
  const fold = box(at, sized(0.7, 0.07, 0.14, 0.86, 12, 14), MATTRESS);
  const head = [...headboard, ...base(), ...pillow, ...(awake ? santaAwake(at) : santaAsleep(at))];
  return [
    ...(i === 0 ? [...head, ...fold] : base()),
    ...cut(at, sized(0.84, 0.06, width - 0.84, 0.88, 14, 14), i, count, QUILT),
    ...(i === count - 1 ? box(at, sized(count - 0.14, 0.04, 0.1, 0.92, 34, 0), BED) : []),
  ];

  function base(): Shape[] {
    return [
      ...cut(at, sized(0.05, 0.08, width, 0.84, 14, 0), i, count, BED),
      ...cut(at, sized(0.1, 0.1, width - 0.1, 0.8, 8, 14), i, count, MATTRESS),
    ];
  }
}

function santaAsleep(at: At): Shape[] {
  const { x, y } = at(0.44, 0.5, 32);
  const eye = (dx: number, dy: number): Shape =>
    line({ x: x + dx - 2.5, y: y + dy }, { x: x + dx + 2.5, y: y + dy + 1 }, 1.8, SANTA.eye);
  return [
    {
      points: [
        { x: x - 10, y },
        { x: x + 4, y: y - 10 },
        { x: x - 17, y: y - 12 },
      ],
      fill: SANTA.cap,
    },
    circle({ x: x - 17, y: y - 11 }, 3.5, SANTA.white),
    circle({ x: x + 8, y: y + 5 }, 9, SANTA.white),
    circle({ x, y }, 9, SANTA.skin),
    line({ x: x - 9, y: y + 1 }, { x: x + 4, y: y - 9 }, 4, SANTA.white),
    eye(-1, -0.5),
    eye(6, -3.5),
    line({ x: x + 1, y: y + 6 }, { x: x + 10, y: y + 1 }, 4, SANTA.white),
  ];
}

function santaAwake(at: At): Shape[] {
  const { x, y } = at(0.5, 0.5, 48);
  const eye = (dx: number): Shape[] => [
    circle({ x: x + dx, y: y - 1 }, 2.8, SANTA.white),
    circle({ x: x + dx, y: y - 1 }, 1.7, SANTA.eye),
  ];
  return [
    ...box(at, sized(0.36, 0.26, 0.28, 0.48, 20, 22), NIGHTSHIRT),
    {
      points: [
        { x: x - 10, y: y - 5 },
        { x: x + 10, y: y - 5 },
        { x: x + 13, y: y - 17 },
      ],
      fill: SANTA.cap,
    },
    circle({ x: x + 13, y: y - 16 }, 3.5, SANTA.white),
    circle({ x, y: y + 7 }, 10, SANTA.white),
    circle({ x, y }, 10, SANTA.skin),
    line({ x: x - 10.5, y: y - 6 }, { x: x + 10.5, y: y - 6 }, 5, SANTA.white),
    ...eye(-4),
    ...eye(4),
    circle({ x: x - 6.5, y: y + 4 }, 1.8, SANTA.cheek),
    circle({ x: x + 6.5, y: y + 4 }, 1.8, SANTA.cheek),
    line({ x: x - 6, y: y + 6.5 }, { x: x + 6, y: y + 6.5 }, 4.5, SANTA.white),
  ];
}

/** Round on the screen, so that the face can be read from the sofa. */
function clock(at: At): Shape[] {
  const { x, y } = at(0.5, 0.5, 33);
  const bell = (side: -1 | 1): Shape[] => [
    circle({ x: x + side * 15, y: y - 23 }, 9, CLOCK.bellShadow),
    circle({ x: x + side * 15 - 1, y: y - 24 }, 7.5, GOLD),
  ];
  const mark = (dx: number, dy: number): Shape => circle({ x: x + dx, y: y + dy }, 2, CLOCK.hand);
  return [
    ...box(at, sized(0.24, 0.24, 0.52, 0.52, 8, 0), CLOCK.foot),
    line({ x, y: y - 24 }, { x, y: y - 36 }, 4, CLOCK.foot.right),
    ...bell(-1),
    ...bell(1),
    round((dx, dy) => ({ x: x + 2 + dx * 26, y: y + 1 + dy * 26 }), CLOCK.side, 28),
    round((dx, dy) => ({ x: x + dx * 25, y: y + dy * 25 }), CLOCK.ring, 28),
    round((dx, dy) => ({ x: x + dx * 20, y: y + dy * 20 }), CLOCK.face, 28),
    ...[mark(0, -16), mark(16, 0), mark(0, 16), mark(-16, 0)],
    line({ x, y }, { x: x - 8, y: y - 7 }, 3.5, CLOCK.hand),
    line({ x, y }, { x: x + 6, y: y - 13 }, 2.5, CLOCK.hand),
    circle({ x, y }, 3, CLOCK.ring),
  ];
}

function shaft(at: At): Shape[] {
  const square = (from: number, to: number, fill: number): Shape => ({
    points: [at(from, from), at(to, from), at(to, to), at(from, to)],
    fill,
  });
  return [
    square(0.1, 0.9, SHAFT.edge),
    square(0.14, 0.86, SHAFT.hole),
    ...[0.32, 0.5, 0.68].map((y) => line(at(0.2, y), at(0.8, y), 2, SHAFT.slat)),
  ];
}

/** Of the rune board, along the left wall from its first tile, and in pixels above the floor. */
export const RUNE_BOARD_FRAME = { from: -0.35, to: 1.35, bottom: 46, top: 122 } as const;
/** Above the door, along the right wall from its first tile. */
export const DOOR_LAMP = { along: 1, height: 130, radius: 6.75 } as const;

/** On the left wall, half a tile to the side of the first tile from which it is used. */
function runeBoard(at: At): Shape[] {
  const on = (y: number, z: number) => at(0, y, z);
  const part = (from: number, to: number, bottom: number, top: number, fill: number): Shape => ({
    points: [on(from, bottom), on(to, bottom), on(to, top), on(from, top)],
    fill,
  });
  const rune = (...corners: [number, number][]): Shape => ({
    points: corners.map(([y, z]) => on(y, z)),
    fill: GOLD,
  });
  const oval = (width: number, height: number, fill: number): Shape =>
    round((dx, dy) => on(0.5 + dx * width, 98 + dy * height), fill);
  return [
    part(
      RUNE_BOARD_FRAME.from,
      RUNE_BOARD_FRAME.to,
      RUNE_BOARD_FRAME.bottom,
      RUNE_BOARD_FRAME.top,
      RUNE_BOARD.frame,
    ),
    part(-0.28, 1.28, 52, 116, RUNE_BOARD.board),
    rune([0, 108], [0.12, 98], [0, 88], [-0.12, 98]),
    oval(0.13, 10.5, GOLD),
    oval(0.07, 7.5, RUNE_BOARD.board),
    rune([1, 108], [1.12, 89], [0.88, 89]),
    rune([-0.12, 78], [0.12, 78], [0, 59]),
    rune([0.5, 76], [0.58, 68], [0.5, 60], [0.42, 68]),
    circle(on(0.93, 68), 3.5, GOLD),
    circle(on(1.07, 68), 3.5, GOLD),
  ];
}

/** On the right wall; its light falls on the floor when it is open. */
function door(at: At, open: boolean): Shape[] {
  const on = (x: number, z: number) => at(x, 0, z);
  const part = (from: number, to: number, bottom: number, top: number, fill: number): Shape => ({
    points: [on(from, bottom), on(to, bottom), on(to, top), on(from, top)],
    fill,
  });
  const lamp = (fill: number): Shape[] => [
    circle(on(DOOR_LAMP.along, DOOR_LAMP.height), DOOR_LAMP.radius, DOOR.lampEdge),
    circle(on(DOOR_LAMP.along, DOOR_LAMP.height), DOOR_LAMP.radius - 1.5, fill),
  ];
  const frame = part(0.05, 1.95, 0, 120, DOOR.frame);
  if (open) {
    const floor = [at(0.1, 0), at(1.9, 0), at(1.9, 1.3), at(0.1, 1.3)];
    return [
      frame,
      part(0.18, 1.82, 0, 110, OPEN_DOOR.light),
      { points: floor, fill: OPEN_DOOR.light, alpha: OPEN_DOOR.lightOnFloor },
      ...lamp(OPEN_DOOR.lamp),
    ];
  }
  return [
    frame,
    part(0.18, 1.82, 0, 110, DOOR.door),
    part(0.3, 0.92, 62, 100, DOOR.panel),
    part(1.08, 1.7, 62, 100, DOOR.panel),
    part(0.3, 0.92, 12, 52, DOOR.panel),
    part(1.08, 1.7, 12, 52, DOOR.panel),
    circle(on(1.62, 56), 4.5, GOLD),
    ...lamp(DOOR.lamp),
  ];
}
