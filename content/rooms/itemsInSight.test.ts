import { describe, expect, it } from 'vitest';
import { loadAdventures } from '../../src/server/adventureFile';
import { ITEMS_ADVENTURE_DIR } from '../../src/server/testServer';
import { isFree } from '../../src/shared/game/floor';
import type { GameState } from '../../src/shared/game/gameState';
import { canLieOn, type ItemSpot } from '../../src/shared/game/items';
import { nameOf } from '../../src/shared/game/testFloor';
import { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv } from '../../src/shared/game/tvView';
import type { Tile } from '../../src/shared/grid/tile';
import type { ScreenPoint } from '../../src/shared/iso/iso';
import { LEVELS } from '../../src/shared/lobby/level';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { itemPictures } from '../../src/client/tv/coveredItems';
import { inStandingOrder } from '../../src/client/tv/itemShapes';
import { standingPieces } from '../../src/client/tv/objectShapes';
import { roomProjection, type Shape } from '../../src/client/tv/roomShapes';

// Can everybody see on the TV where an item lies, also behind furniture? A new room is checked without any change here.

/** Painting every item on every tile takes seconds, and more when the other tests run at the same time. */
const SLOW_TEST_MS = 30_000;

/** Every room with items, on every level. */
const ROOMS = [loadAdventures(), loadAdventures(ITEMS_ADVENTURE_DIR)].flatMap((adventures) =>
  LEVELS.flatMap((level) =>
    adventures[level].rooms
      .filter(({ items }) => items.length > 0)
      .map((room) => ({ name: `${room.id} on ${level}`, room })),
  ),
);

/** Even-odd rule. */
function contains({ points }: Shape, { x, y }: ScreenPoint): boolean {
  return points.reduce((inside, a, i) => {
    const b = points.at(i - 1) ?? a;
    const crosses = a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x;
    return crosses ? !inside : inside;
  }, false);
}

/** Paints the furniture and the items in the order of the TV: which part of this item stays on top? */
function seenPart({ room, objects, items }: ReturnType<typeof viewForTv>, index: number): number {
  const projection = roomProjection(room);
  const pictures = itemPictures(items, objects, projection);
  const wanted = pictures[index];
  if (!wanted) throw new Error('no picture');
  const furniture = standingPieces(objects, projection).map(({ tile, shapes }) => ({ tile, shapes }));
  const others = pictures.filter((picture) => picture !== null);
  const order = inStandingOrder<{ tile: Tile; shapes: readonly Shape[] }>(furniture, others, []);
  const later = order.slice(order.indexOf(wanted) + 1).flatMap(({ shapes }) => shapes);

  const points = wanted.shapes.flatMap((shape) => shape.points);
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  let [all, seen] = [0, 0];
  for (let x = Math.min(...xs) + 1; x < Math.max(...xs); x += 2) {
    for (let y = Math.min(...ys) + 1; y < Math.max(...ys); y += 2) {
      if (!wanted.shapes.some((shape) => contains(shape, { x, y }))) continue;
      all++;
      if (!later.some((shape) => contains(shape, { x, y }))) seen++;
    }
  }
  return seen / all;
}

/** Every place has its items, so furniture with items on it covers as much as it can. */
function allPlaced({ objects }: Room): Record<string, ItemSpot> {
  return Object.fromEntries(
    objects.flatMap(({ id: object, place }) =>
      [...(place?.items ?? [])].map((id, nth) => [id, { object, nth }] as const),
    ),
  );
}

describe.each(ROOMS)('an item in $name', ({ room }) => {
  const start = new Play(room, 2);
  const numbers = room.items.map((_, i) => i);
  /** One number for every look. */
  const looks = numbers.filter(
    (i) =>
      room.items.findIndex(
        ({ look, color }) => look === room.items[i]?.look && color === room.items[i].color,
      ) === i,
  );
  const tiles = Array.from({ length: room.cols * room.rows }, (_, i) => ({
    x: i % room.cols,
    y: Math.floor(i / room.cols),
  }));

  function viewWith(index: number, tile: Tile, others: GameState['items']) {
    const id = room.items[index]?.id ?? '';
    const game = { ...start.game, items: { ...others, [id]: { tile } } };
    return viewForTv(game, start.lobby, room, TEST_ROOM_INFO);
  }

  it.each(['where they were', 'in their places'])(
    'can be seen on every tile where it can lie, with the others %s',
    (where) => {
      const { items } = start.game;
      const others = where === 'where they were' ? items : { ...items, ...allPlaced(room) };
      let tried = 0;
      for (const index of looks) {
        const own = room.items[index]?.id;
        const rest = Object.fromEntries(Object.entries(others).filter(([id]) => id !== own));
        const game = { ...start.game, items: rest };
        for (const tile of tiles) {
          if (!isFree({}, roomNow(room, game), tile) || !canLieOn(game, room, tile)) continue;
          expect(seenPart(viewWith(index, tile, rest), index), nameOf(tile)).toBeGreaterThan(1 / 3);
          tried++;
        }
      }
      expect(tried).toBeGreaterThan(50);
    },
    SLOW_TEST_MS,
  );
});
