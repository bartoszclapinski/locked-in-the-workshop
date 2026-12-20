import { DIRECTIONS, neighbour } from '../grid/direction';
import type { Tile } from '../grid/tile';
import { ELF_IDS } from '../lobby/elves';
import { placesInReach, roomNow, type PlacedRoom } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { isFree } from './floor';

// The floor of a room for tests: where an elf can walk.

export const nameOf = ({ x, y }: Tile): string => `${x},${y}`;

export function allTiles({ cols, rows }: PlacedRoom): Tile[] {
  return Array.from({ length: cols * rows }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) }));
}

/** All tiles an elf can enter in the empty room. */
export function freeTiles(room: PlacedRoom): Tile[] {
  return allTiles(room).filter((tile) => isFree({}, room, tile));
}

/** Names of the tiles an elf can walk to from `start`, when another one stands still on `occupied`. */
export function reachable(room: PlacedRoom, start: Tile, occupied?: Tile): Set<string> {
  const others = occupied ? { tiny: occupied } : {};
  const seen = new Set([nameOf(start)]);
  const queue = [start];
  for (const tile of queue) {
    for (const next of DIRECTIONS.map((dir) => neighbour(tile, dir))) {
      if (seen.has(nameOf(next)) || !isFree(others, room, next)) continue;
      seen.add(nameOf(next));
      queue.push(next);
    }
  }
  return seen;
}

/** Names of the tiles on which one elf standing still cuts the open floor in two. */
export function tilesCutOff(room: PlacedRoom): string[] {
  const free = freeTiles(room);
  return free
    .filter((occupied) => {
      const others = free.filter((tile) => tile !== occupied);
      const [start] = others;
      if (start === undefined) throw new Error('no free tile');
      return reachable(room, start, occupied).size !== others.length;
    })
    .map(nameOf);
}

/** Every plate, also one that is dark now, to which some elf cannot walk from its starting tile. */
export function platesOutOfReach(room: Room): string[] {
  const now = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
  return ELF_IDS.flatMap((elf) => {
    const places = reachable(now, room.startTiles[elf]);
    return room.plates.flatMap(({ id, tiles }) =>
      tiles.filter((tile) => !places.has(nameOf(tile))).map((tile) => `${elf} to ${id} ${nameOf(tile)}`),
    );
  });
}

/** Every item that lies where some elf cannot walk to from its starting tile. */
export function itemsOutOfReach(room: Room): string[] {
  const now = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
  return ELF_IDS.flatMap((elf) => {
    const places = reachable(now, room.startTiles[elf]);
    return room.items
      .filter(({ tile }) => !places.has(nameOf(tile)))
      .map(({ id, tile }) => `${elf} to ${id} ${nameOf(tile)}`);
  });
}

/** Every place for items that some elf cannot use from any tile it can walk to. */
export function placesOutOfReach(room: Room): string[] {
  const now = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
  return ELF_IDS.flatMap((elf) => {
    const walkable = reachable(now, room.startTiles[elf]);
    const inReach = allTiles(now)
      .filter((tile) => walkable.has(nameOf(tile)))
      .flatMap((tile) => placesInReach(now.objects, tile).map(({ id }) => id));
    return room.objects
      .filter(({ id, place }) => place !== null && !inReach.includes(id))
      .map(({ id }) => `${elf} to ${id}`);
  });
}
