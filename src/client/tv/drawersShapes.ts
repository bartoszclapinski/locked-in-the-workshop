import type { Tile } from '../../shared/grid/tile';
import { project, type Projection, type ScreenPoint } from '../../shared/iso/iso';
import type { ObjectSign } from '../../shared/rooms/objects';
import { box, circle, sized, type At, type BoxColors } from './isoBox';
import type { Shape } from './roomShapes';
import { plateRadius, signPlate } from './signShapes';

// A cabinet of drawers for letters. The wood is that of the shelves with drawers in file 03 (lines 439–446), the rest is
// not from the design. One tile, at a wall, with its front to the room.

const WOOD: BoxColors = { left: 0x7d5b40, right: 0x6b4a2f, top: 0x8f6c50 };
const DRAWER = { front: 0x8f6c50, line: 0x513721, knob: 0x3a2414, inside: 0x2e1d10 };
const LETTER: BoxColors = { left: 0xffffff, right: 0xe4e0d8, top: 0xffffff };
const STAMP = 0xc74b47;

/** The wall it stands at: the one with the door (`y` 0, front toward `+y`) or the one with the runes (`x` 0, toward `+x`). */
export type Wall = 'right' | 'left';

/** By its first tile, so that the drawing and the wall decorations agree. */
export function wallOf({ x, y }: Tile): Wall {
  return x === 0 && y > 0 ? 'left' : 'right';
}

/** In tiles from the wall and in pixels above the floor. */
const CABINET = { from: 0.08, back: 0.04, front: 0.62, height: 76 } as const;
/** The centre of the plate, above the front edge of the top. */
const PLATE = { along: 0.5, height: 84 } as const;
/** The middle row; open, its drawer is pulled out toward the room, still inside the tile. */
const ROWS = [
  { from: 8, to: 26, columns: 2 },
  { from: 30, to: 48, columns: 1 },
  { from: 52, to: 70, columns: 2 },
] as const;
const PULLED_OUT = 0.3;

/** Where the plate of a cabinet whose first tile is `tile` is on the screen, and how big it is. */
export function drawersPlate(projection: Projection, tile: Tile): { centre: ScreenPoint; radius: number } {
  const on = alongWall((x, y, z) => project(projection, tile.x + x, tile.y + y, z), wallOf(tile));
  return { centre: on(PLATE.along, CABINET.front, PLATE.height), radius: plateRadius('cream') };
}

/** `x` along the wall, `y` away from it toward the room. */
function alongWall(at: At, wall: Wall): At {
  return wall === 'right' ? at : (x, y, z) => at(y, x, z);
}

/** The faces toward the lower left and the lower right change places at the other wall. */
function lit(colors: BoxColors, wall: Wall): BoxColors {
  return wall === 'right' ? colors : { ...colors, left: colors.right, right: colors.left };
}

export function drawers(at: At, open: boolean, sign: ObjectSign | undefined, origin: Tile): Shape[] {
  const wall = wallOf(origin);
  const on = alongWall(at, wall);
  const width = 1 - 2 * CABINET.from;
  const cabinet = sized(CABINET.from, CABINET.back, width, CABINET.front - CABINET.back, CABINET.height, 0);
  return [
    ...box(on, cabinet, lit(WOOD, wall)),
    ...ROWS.flatMap((row, k) => (open && k === 1 ? pulledOut(on, wall) : drawerFronts(on, row))),
    ...(sign === undefined ? [] : signPlate(on(PLATE.along, CABINET.front, PLATE.height), sign, 'cream')),
  ];
}

function drawerFronts(on: At, { from, to, columns }: (typeof ROWS)[number]): Shape[] {
  const [left, right] = [CABINET.from + 0.06, 1 - CABINET.from - 0.06];
  const step = (right - left) / columns;
  return Array.from({ length: columns }, (_, k) => {
    const [a, b] = [left + k * step + 0.02, left + (k + 1) * step - 0.02];
    const face = [on(a, CABINET.front, to), on(b, CABINET.front, to), on(b, CABINET.front, from)];
    return [
      { points: [...face, on(a, CABINET.front, from)], fill: DRAWER.front, stroke: DRAWER.line },
      circle(on((a + b) / 2, CABINET.front, (from + to) / 2), 2.5, DRAWER.knob),
    ];
  }).flat();
}

/** The drawer of the middle row, out of the cabinet, with a white letter standing up in it. */
function pulledOut(on: At, wall: Wall): Shape[] {
  const { from, to } = ROWS[1];
  const [left, right] = [CABINET.from + 0.08, 1 - CABINET.from - 0.08];
  const hole = [on(left, CABINET.front, to), on(right, CABINET.front, to), on(right, CABINET.front, from)];
  const drawer = sized(left, CABINET.front, right - left, PULLED_OUT, to - from, from);
  // The faces of `box` are the front, the side and the top; the top is the dark inside of the drawer.
  const colors = lit({ left: DRAWER.front, right: WOOD.right, top: DRAWER.inside }, wall);
  const [front, ...sideAndInside] = box(on, drawer, colors);
  const letter = sized(0.36, CABINET.front + 0.1, 0.28, 0.04, 22, from + 4);
  return [
    { points: [...hole, on(left, CABINET.front, from)], fill: DRAWER.inside },
    ...sideAndInside,
    ...box(on, letter, lit(LETTER, wall)),
    circle(on(0.57, CABINET.front + 0.14, from + 20), 2, STAMP),
    ...(front === undefined ? [] : [{ ...front, stroke: DRAWER.line }]),
  ];
}
