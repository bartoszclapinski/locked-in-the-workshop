import type { Tile } from '../grid/tile';
import type { Room } from '../rooms/room';
import type { GameState } from './gameState';

// The only place that says what is lit in a dark room. The rules, the phone and the TV ask here.

export interface Light {
  readonly tile: Tile;
  /** In tiles, also with a fraction. */
  readonly radius: number;
}

/** In a straight line, and furniture does not stop the light. */
export function isWithin({ tile, radius }: Light, { x, y }: Tile): boolean {
  return (x - tile.x) ** 2 + (y - tile.y) ** 2 <= radius ** 2;
}

/** Whether elves need the lantern now. */
export function isDark({ flags }: GameState, { darkUntil }: Room): boolean {
  return darkUntil !== undefined && !flags.includes(darkUntil);
}

/** Where the lantern shines: on its tile or on the one of the elf that carries it; `null` = the room has none. */
export function lightOf({ items, tiles }: GameState, room: Room): Light | null {
  const lantern = room.items.find(({ look }) => look === 'lantern');
  const spot = lantern && items[lantern.id];
  if (lantern?.radius === undefined || spot === undefined || 'object' in spot) return null;
  const tile = 'elf' in spot ? tiles[spot.elf] : spot.tile;
  return tile === undefined ? null : { tile, radius: lantern.radius };
}

/** Whether an elf on the tile can do more than walk. Always in a room that is not dark now. */
export function isInLight(game: GameState, room: Room, tile: Tile): boolean {
  if (!isDark(game, room)) return true;
  const light = lightOf(game, room);
  return light !== null && isWithin(light, tile);
}
