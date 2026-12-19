import type { Tile } from '../grid/tile';
import { hasTile, tilesNextTo, type RoomObject } from './objects';
import type { Room } from './room';

/** Current tiles of the objects that were moved, by the id of the object. */
export type MovedTiles = Readonly<Record<string, Tile>>;

/** An object where it stands now. */
export interface PlacedObject extends RoomObject {
  /** Other blocking objects stand on all its tiles: it can be neither used nor looked at. */
  readonly isCovered: boolean;
}

/** A room with its objects where they stand now; `Room` has their starting tiles. */
export interface PlacedRoom extends Omit<Room, 'objects'> {
  readonly objects: readonly PlacedObject[];
}

/** The room at this moment. The only place that reads the starting tiles of objects during a game. */
export function roomNow(room: Room, moved: MovedTiles): PlacedRoom {
  const objects = room.objects.map((object): RoomObject => {
    const tile = moved[object.id];
    // Only an object on one tile and without its own `useFrom` can be moved.
    return tile === undefined ? object : { ...object, tiles: [tile], useFrom: tilesNextTo([tile], room) };
  });
  const isCovered = (object: RoomObject): boolean =>
    object.tiles.every((tile) =>
      objects.some((other) => other !== object && other.blocks && hasTile(other.tiles, tile)),
    );
  return { ...room, objects: objects.map((object) => ({ ...object, isCovered: isCovered(object) })) };
}

export function isBlocked(objects: readonly PlacedObject[], tile: Tile): boolean {
  return objects.some(({ blocks, tiles }) => blocks && hasTile(tiles, tile));
}

/** Whether an elf on the tile can use the object or look at it. */
export function canUse({ isCovered, useFrom }: PlacedObject, tile: Tile): boolean {
  return !isCovered && hasTile(useFrom, tile);
}

/** The first object with rules that can be used from the tile. */
export function objectInReach(objects: readonly PlacedObject[], tile: Tile): PlacedObject | null {
  return objects.find((object) => object.rules.length > 0 && canUse(object, tile)) ?? null;
}

/** The first object with close-ups that can be used from the tile. */
export function objectToInspect(objects: readonly PlacedObject[], tile: Tile): PlacedObject | null {
  return objects.find((object) => object.closeUps.length > 0 && canUse(object, tile)) ?? null;
}
