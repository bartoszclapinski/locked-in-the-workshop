import type { TvItem, TvObject } from '../../shared/game/tvView';
import type { Tile } from '../../shared/grid/tile';
import { inDrawingOrder, project, type Projection, type ScreenPoint } from '../../shared/iso/iso';
import type { ItemColor, ItemLook } from '../../shared/rooms/items';
import { ITEMS_ON_TILE, type ObjectLook } from '../../shared/rooms/objects';
import { palette } from '../common/palette';
import { BUCKET_HEIGHT, bucket } from './bucketShapes';
import { box, circle, line, type At, type Box, type BoxColors } from './isoBox';
import { lantern } from './lanternShapes';
import type { Shape } from './roomShapes';

// Carried items: the small boxes of file 02. Colors converted once from oklch.

const PARCEL = { left: 0xa57e4f, right: 0x8c6638, top: 0xc2996a, edge: 0x6e4a1a };
const TAPE = 0x7d5c35;
const PRESENTS: Record<ItemColor, BoxColors> = {
  red: { left: 0xc74b47, right: 0xac3031, top: 0xe76761, edge: 0x8a0314 },
  green: { left: 0x009342, right: 0x007b2a, top: 0x37b05d, edge: 0x005d06 },
  blue: { left: 0x0080d1, right: 0x0067b7, top: 0x1e9cf0, edge: 0x004996 },
  gold: { left: 0xa56f00, right: 0x8c5700, top: 0xc28b00, edge: 0x6e3a00 },
  purple: { left: 0x915dc5, right: 0x7945ab, top: 0xac78e3, edge: 0x5d258b },
};
const RIBBON = { left: 0xebbd57, right: 0xd0a43a, top: 0xffdb76 };

/** Height of a box as a part of its width. */
const BOX_HEIGHT = { parcel: 0.4, present: 0.5 };
const heightOf = (look: Exclude<ItemLook, 'lantern'>): number =>
  look === 'parcel' || look === 'present' ? BOX_HEIGHT[look] : BUCKET_HEIGHT;

/** Widths on the screen: on the floor half a tile, but never too small to be seen from the sofa. */
const ON_FLOOR = { tiles: 0.5, atLeast: 30 };
const CARRIED = 0.75;
const ON_OBJECT = 0.38;

/** How far the lowest corner of a carried item is above the feet of the elf, in pixels. */
export const CARRIED_ABOVE_FEET = 72;
/** From a carried item to the middle of the magnifier next to it: half of the magnifier and a gap. */
const BESIDE = 21;

/** How high the top of an object is, in pixels; into the others an item goes inside. */
const TOP_OF: Partial<Record<ObjectLook, number>> = { table: 46, conveyor: 29 };

/** An item that is drawn on its own, not with an elf. */
export interface ItemPlace {
  /** Sorted with the elves and the furniture by this one. */
  readonly tile: Tile;
  /** The number of the item in its place; 0 on the floor. */
  readonly nth: number;
  /** From 0 to 1 along the tile. */
  readonly x: number;
  readonly height: number;
  /** In widths of a tile; `null` = as on the floor. */
  readonly width: number | null;
}

/** `null` = it is in the hands of an elf or inside an object. */
export function placeOfItem({ at }: TvItem, objects: readonly TvObject[]): ItemPlace | null {
  if ('tile' in at) return { tile: at.tile, nth: 0, x: 0.5, height: 0, width: null };
  if ('elf' in at) return null;
  const object = objects.find(({ id }) => id === at.object);
  const height = object && TOP_OF[object.look];
  const tile = object?.tiles[Math.floor(at.nth / ITEMS_ON_TILE)];
  if (height === undefined || tile === undefined) return null;
  return { tile, nth: at.nth, x: ((at.nth % ITEMS_ON_TILE) + 0.5) / ITEMS_ON_TILE, height, width: ON_OBJECT };
}

/** As long as it is the same, the picture of the item is the same. */
export function itemKey({ look, color, at }: TvItem, roomId: string): string {
  return JSON.stringify([roomId, look, color, at]);
}

export function standingItemShapes(item: TvItem, place: ItemPlace, projection: Projection): Shape[] {
  const { tile, x, height, width } = place;
  const { tileWidth } = projection;
  const middle = project(projection, tile.x + x, tile.y + 0.5, height);
  return itemPicture(item, middle, width === null ? widthOnFloor(tileWidth) : width * tileWidth);
}

/** Measured from the feet of the elf. With a label there is a question mark on it, so that the others ask. */
export function carriedShapes(item: TvItem, tileWidth: number): Shape[] {
  const width = carriedWidth(tileWidth);
  const middle = { x: 0, y: -CARRIED_ABOVE_FEET - width / 4 };
  const shapes = itemPicture(item, middle, width);
  // Nobody has to ask about the label of a lantern.
  if (!item.hasLabel || item.look === 'lantern') return shapes;
  return [...shapes, ...questionMark({ x: 0, y: middle.y - (heightOf(item.look) * width) / 2 }, width)];
}

/**
 * How far to the side of the elf the magnifier is, so that it does not cover the item. To the left, because furniture
 * on the next tile to the right is drawn later than the elf and would cover it.
 */
export function magnifierShift(item: TvItem | null, tileWidth: number): number {
  return item === null ? 0 : -(carriedWidth(tileWidth) / 2 + BESIDE);
}

/** Everything that stands, from the farthest. On one tile items lie on the furniture, and elves stand over both. */
export function inStandingOrder<T extends { readonly tile: Tile }>(
  furniture: readonly T[],
  items: readonly (T & { readonly nth: number })[],
  elves: readonly T[],
): T[] {
  return inDrawingOrder<T>([...furniture, ...[...items].sort((a, b) => a.nth - b.nth), ...elves]);
}

function widthOnFloor(tileWidth: number): number {
  return Math.max(ON_FLOOR.atLeast, tileWidth * ON_FLOOR.tiles);
}

function carriedWidth(tileWidth: number): number {
  return widthOnFloor(tileWidth) * CARRIED;
}

/** `middle` is the middle of its bottom. */
function itemPicture({ look, color }: TvItem, middle: ScreenPoint, width: number): Shape[] {
  if (look === 'lantern') return lantern(middle, width);
  if (look !== 'parcel' && look !== 'present') return bucket(look, middle, width);
  // One tile of its own small floor.
  const floor = { origin: { x: middle.x, y: middle.y - width / 4 }, tileWidth: width };
  const at: At = (x, y, z) => project(floor, x, y, z);
  const height = heightOf(look) * width;
  const whole = { x: 0, y: 0, width: 1, depth: 1, height, from: 0 };
  return color === null
    ? [...box(at, whole, PARCEL), ...tape(at, height)]
    : [...box(at, whole, PRESENTS[color]), ...ribbon(at, whole)];
}

/** Over the top and down the left face. */
function tape(at: At, height: number): Shape[] {
  const [from, to] = [0.41, 0.59];
  return [
    { points: [at(from, 0, height), at(to, 0, height), at(to, 1, height), at(from, 1, height)], fill: TAPE },
    { points: [at(from, 1, height), at(to, 1, height), at(to, 1), at(from, 1)], fill: TAPE },
  ];
}

/** Two boxes a little bigger than the present. */
function ribbon(at: At, whole: Box): Shape[] {
  const [from, width, over] = [0.43, 0.14, 0.01];
  const height = whole.height + 1;
  const long = { from: 0, height };
  return [
    ...box(at, { ...long, x: from, width, y: -over, depth: 1 + 2 * over }, RIBBON),
    ...box(at, { ...long, y: from, depth: width, x: -over, width: 1 + 2 * over }, RIBBON),
  ];
}

/** From the top left end to the bottom, from the middle of the circle, in widths of the item. */
const MARK = [
  [-0.11, -0.1],
  [-0.07, -0.18],
  [0.02, -0.21],
  [0.1, -0.16],
  [0.1, -0.07],
  [0.01, 0.01],
  [0, 0.08],
] as const;

/** Lines and not a text, so no texture is made. */
function questionMark(middle: ScreenPoint, width: number): Shape[] {
  const ink = palette.night.hex;
  const points = MARK.map(([x, y]) => ({ x: middle.x + x * width, y: middle.y + y * width }));
  const lines = points.slice(1).flatMap((to, i) => {
    const from = points[i];
    return from ? [line(from, to, 0.08 * width, ink), circle(to, 0.04 * width, ink)] : [];
  });
  return [
    circle(middle, 0.3 * width, palette.cream.hex),
    ...lines,
    circle({ x: middle.x, y: middle.y + 0.19 * width }, 0.05 * width, ink),
  ];
}
