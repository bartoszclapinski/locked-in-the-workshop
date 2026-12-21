import type { Tile } from '../grid/tile';
import { withDigits, type CloseUp } from './closeUps';
import { drawCodes } from './drawnCodes';
import { hasTile, tilesNextTo, type ItemPlace, type RoomObject } from './objects';
import type { Room } from './room';

/** Current tiles of the objects that were moved, by the id of the object. */
export type MovedTiles = Readonly<Record<string, Tile>>;

/** What is different from the room file; a `GameState` has it all. */
export interface RoomChanges {
  readonly movedTiles: MovedTiles;
  readonly flags: readonly string[];
  /** The drawn codes come from it. */
  readonly seed: number;
}

/** An object where it stands now. */
export interface PlacedObject extends Omit<RoomObject, 'closeUps'> {
  /** With the drawn digits. */
  readonly closeUps: readonly CloseUp[];
  /** Other blocking objects stand on all its tiles: it can be neither used nor looked at. */
  readonly isCovered: boolean;
  readonly isOpen: boolean;
  /** Action and the Magnifier take it only when no other object is in reach. */
  readonly isLast: boolean;
}

/** A room with its objects where they stand now, in the order of the file; `Room` has their starting tiles. */
export interface PlacedRoom extends Omit<Room, 'objects' | 'drawnCodes'> {
  readonly objects: readonly PlacedObject[];
}

/** The room at this moment. The only place that reads the starting tiles of objects during a game. */
export function roomNow({ drawnCodes, ...room }: Room, { movedTiles, flags, seed }: RoomChanges): PlacedRoom {
  const codes = drawCodes(room.id, drawnCodes, seed);
  const objects = room.objects.map((object): RoomObject => {
    const tile = movedTiles[object.id];
    // Only an object on one tile and without its own `useFrom` can be moved.
    return tile === undefined ? object : { ...object, tiles: [tile], useFrom: tilesNextTo([tile], room) };
  });
  const isCovered = (object: RoomObject): boolean =>
    object.tiles.every((tile) =>
      objects.some((other) => other !== object && other.blocks && hasTile(other.tiles, tile)),
    );
  const isSet = (flag: string | null): boolean => flag !== null && flags.includes(flag);
  return {
    ...room,
    objects: objects.map((object) => ({
      ...object,
      ...signNow(object, isSet),
      closeUps: object.closeUps.map((closeUp) => withDigits(closeUp, codes)),
      isCovered: isCovered(object),
      isOpen: isSet(object.openWhen),
      isLast: isSet(object.lastWhen),
    })),
  };
}

/** Nothing for an object whose sign never changes, and for one without any of its flags. */
function signNow({ signWhen }: RoomObject, isSet: (flag: string) => boolean): Pick<RoomObject, 'sign'> {
  const now = signWhen?.find(({ flag }) => isSet(flag));
  return now === undefined ? {} : { sign: now.sign };
}

export function isBlocked(objects: readonly PlacedObject[], tile: Tile): boolean {
  return objects.some(({ blocks, tiles }) => blocks && hasTile(tiles, tile));
}

/** Whether an elf on the tile can use the object or look at it. */
export function canUse({ isCovered, useFrom }: PlacedObject, tile: Tile): boolean {
  return !isCovered && hasTile(useFrom, tile);
}

/** In the order in which they are used: that of the file, with those that are last after the others. */
function inReach(objects: readonly PlacedObject[], tile: Tile): PlacedObject[] {
  const usable = objects.filter((object) => canUse(object, tile));
  return [...usable.filter(({ isLast }) => !isLast), ...usable.filter(({ isLast }) => isLast)];
}

/** The first object with rules that can be used from the tile. */
export function objectInReach(objects: readonly PlacedObject[], tile: Tile): PlacedObject | null {
  return inReach(objects, tile).find(({ rules }) => rules.length > 0) ?? null;
}

/** The first object with close-ups that can be used from the tile. */
export function objectToInspect(objects: readonly PlacedObject[], tile: Tile): PlacedObject | null {
  return inReach(objects, tile).find(({ closeUps }) => closeUps.length > 0) ?? null;
}

export type PlacedPlace = PlacedObject & { readonly place: ItemPlace };

/** All places for items that can be used from the tile. */
export function placesInReach(objects: readonly PlacedObject[], tile: Tile): PlacedPlace[] {
  return inReach(objects, tile).filter((object): object is PlacedPlace => object.place !== null);
}
