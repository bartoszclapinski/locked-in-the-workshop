import type { TvItem, TvObject } from '../../shared/game/tvView';
import type { Tile } from '../../shared/grid/tile';
import type { Projection, ScreenPoint } from '../../shared/iso/iso';
import { palette } from '../common/palette';
import { line } from './isoBox';
import { inStandingOrder, placeOfItem, standingItemShapes } from './itemShapes';
import { standingPieces } from './objectShapes';
import type { Shape } from './roomShapes';

// Furniture can cover an item on the floor. Nobody would find it then, so such an item is drawn over the furniture:
// it can be seen through and has a light outline.

/** With less of it in sight an item counts as covered. */
const ENOUGH_IN_SIGHT = 0.4;
const COVERED = { alpha: 0.55, outline: palette.cream.hex, outlineWidth: 2.5 };
/** How far apart the points are that are looked at, in pixels. */
const STEP = 3;

/** An item on the floor or on furniture, sorted by `tile` and `nth` as in `inStandingOrder`. */
export interface ItemPicture {
  readonly tile: Tile;
  readonly nth: number;
  readonly shapes: readonly Shape[];
  readonly isCovered: boolean;
}

/** One for every item; `null` = it is in the hands of an elf or inside an object. */
export function itemPictures(
  items: readonly TvItem[],
  objects: readonly TvObject[],
  projection: Projection,
): (ItemPicture | null)[] {
  const pictures = items.map((item): ItemPicture | null => {
    const place = placeOfItem(item, objects);
    if (place === null) return null;
    const { tile, nth } = place;
    return { tile, nth, shapes: standingItemShapes(item, place, projection), isCovered: false };
  });
  const isOnFloor = (i: number): boolean => 'tile' in (items[i]?.at ?? {});
  const onFurniture = pictures.filter((picture, i) => picture !== null && !isOnFloor(i));
  const furniture = standingPieces(objects, projection).map(({ tile, shapes }): ItemPicture => ({
    tile,
    nth: 0,
    shapes,
    isCovered: false,
  }));
  return pictures.map((picture, i) =>
    picture !== null && isOnFloor(i)
      ? inSight(
          picture,
          furniture,
          onFurniture.filter((one) => one !== null),
        )
      : picture,
  );
}

/** The same picture, or the one over the last thing that covers it. */
function inSight(
  picture: ItemPicture,
  furniture: readonly ItemPicture[],
  onFurniture: readonly ItemPicture[],
): ItemPicture {
  const order = inStandingOrder(furniture, [picture, ...onFurniture], []);
  const points = pointsOf(picture.shapes);
  const covering = order
    .slice(order.indexOf(picture) + 1)
    .map(({ tile, shapes }) => ({ tile, covered: new Set(points.filter((point) => isOn(shapes, point))) }))
    .filter(({ covered }) => covered.size > 0);
  const last = covering.at(-1);
  const inSightNow = points.filter((point) => !covering.some(({ covered }) => covered.has(point)));
  if (last === undefined || inSightNow.length >= ENOUGH_IN_SIGHT * points.length) return picture;
  // After everything on that tile, but an elf in front still stands before it.
  return { tile: last.tile, nth: Infinity, shapes: coveredShapes(picture.shapes), isCovered: true };
}

function coveredShapes(shapes: readonly Shape[]): Shape[] {
  const corners = hull(shapes.flatMap(({ points }) => points));
  const outline = corners.map((from, i) =>
    line(from, corners[(i + 1) % corners.length] ?? from, COVERED.outlineWidth, COVERED.outline),
  );
  return [...shapes.map((shape) => ({ ...shape, alpha: COVERED.alpha })), ...outline];
}

/** Evenly spread over the shapes. */
function pointsOf(shapes: readonly Shape[]): ScreenPoint[] {
  const { left, right, top, bottom } = boundsOf(shapes.flatMap(({ points }) => points));
  const points: ScreenPoint[] = [];
  for (let x = left + STEP / 2; x < right; x += STEP) {
    for (let y = top + STEP / 2; y < bottom; y += STEP) {
      if (isOn(shapes, { x, y })) points.push({ x, y });
    }
  }
  return points;
}

function isOn(shapes: readonly Shape[], point: ScreenPoint): boolean {
  return shapes.some(({ points }) => isInside(points, point));
}

/** Counts the sides to the right of the point: an odd number = inside. */
function isInside(corners: readonly ScreenPoint[], { x, y }: ScreenPoint): boolean {
  let inside = false;
  let a = corners.at(-1);
  for (const b of corners) {
    if (a && a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    a = b;
  }
  return inside;
}

function boundsOf(points: readonly ScreenPoint[]) {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/** The corners of the smallest shape without dents around the points: first one side from left to right, then the other. */
function hull(points: readonly ScreenPoint[]): ScreenPoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  return [...side(sorted), ...side(sorted.reverse())];
}

/** Without its last point, which is the first one of the other side. */
function side(points: readonly ScreenPoint[]): ScreenPoint[] {
  const corners: ScreenPoint[] = [];
  for (const point of points) {
    for (;;) {
      const [a, b] = corners.slice(-2);
      if (!a || !b || (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 1e-6) break;
      corners.pop();
    }
    corners.push(point);
  }
  return corners.slice(0, -1);
}
