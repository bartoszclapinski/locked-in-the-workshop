import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { finderOf } from '../../src/shared/game/finder';
import { isFree } from '../../src/shared/game/floor';
import { reduceGame } from '../../src/shared/game/reduceGame';
import { DIRECTIONS, neighbour } from '../../src/shared/grid/direction';
import { isInside, type Tile } from '../../src/shared/grid/tile';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { createLobby, type LobbyState } from '../../src/shared/lobby/lobby';
import { firstMet } from '../../src/shared/rooms/conditions';
import { objectToInspect, roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';

const ids = readdirSync(ROOMS_DIR)
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.slice(0, -'.json'.length));

const nameOf = ({ x, y }: Tile): string => `${x},${y}`;

function allTiles({ cols, rows }: Room): Tile[] {
  return Array.from({ length: cols * rows }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) }));
}

/** All tiles an elf can enter in the empty room. */
function freeTiles(room: Room): Tile[] {
  return allTiles(room).filter((tile) => isFree({}, roomNow(room, {}), tile));
}

/** Every choice of some of the items, also of none. */
function subsets<T>(items: readonly T[]): T[][] {
  return items.reduce<T[][]>((all, item) => all.flatMap((some) => [some, [...some, item]]), [[]]);
}

/** Every choice of elves in a game of 2–6 players. */
const CHOICES = subsets(ELF_IDS).filter((elves) => elves.length >= 2);

/** The chosen elves on their starting tiles. */
function tilesOf(room: Room, elves: readonly ElfId[]): Partial<Record<ElfId, Tile>> {
  return Object.fromEntries(elves.map((elf) => [elf, room.startTiles[elf]]));
}

/** Names of the tiles an elf can walk to from `start`, when another one stands still on `occupied`. */
function reachable(room: Room, start: Tile, occupied?: Tile): Set<string> {
  const others = occupied ? { tiny: occupied } : {};
  const seen = new Set([nameOf(start)]);
  const queue = [start];
  for (const tile of queue) {
    for (const next of DIRECTIONS.map((dir) => neighbour(tile, dir))) {
      if (seen.has(nameOf(next)) || !isFree(others, roomNow(room, {}), next)) continue;
      seen.add(nameOf(next));
      queue.push(next);
    }
  }
  return seen;
}

describe('content/rooms', () => {
  it('has the first room', () => {
    expect(ids).toContain('packing-room-v1');
  });

  it('is tried with all 57 choices of 2–6 elves', () => {
    expect(CHOICES).toHaveLength(57);
  });
});

describe.each(ids)('the room %s', (id) => {
  const room = loadRoom(id);

  it('is valid and has the id from the name of the file', () => {
    expect(room.id).toBe(id);
  });

  it('lets every elf walk from its starting tile to every object', () => {
    for (const elf of ELF_IDS) {
      const places = reachable(room, room.startTiles[elf]);
      for (const object of room.objects) {
        expect(
          object.useFrom.some((tile) => places.has(nameOf(tile))),
          `${elf} to ${object.id}`,
        ).toBe(true);
      }
    }
  });

  it('is not cut in two by one elf standing still', () => {
    const free = freeTiles(room);
    for (const occupied of free) {
      const others = free.filter((tile) => tile !== occupied);
      const [start] = others;
      if (start === undefined) throw new Error('no free tile');
      expect(reachable(room, start, occupied).size, `elf on ${nameOf(occupied)}`).toBe(others.length);
    }
  });
});

describe.each(ids)('the texts of the room %s', (id) => {
  const room = loadRoom(id);

  it('send an elf only to another one on the floor, whoever plays', () => {
    for (const { id, closeUps } of room.objects) {
      if (closeUps.length === 0) continue;
      const conditions = closeUps.flatMap((closeUp) => closeUp.conditions);
      const named = conditions.flatMap((condition) => (condition.type === 'flag' ? [condition.flag] : []));
      for (const flags of subsets([...new Set(named)])) {
        for (const elves of CHOICES) {
          for (const elf of elves) {
            const shown = firstMet(closeUps, finderOf({ tiles: tilesOf(room, elves), flags }, elf));
            const message = `${elf} of ${elves.join()} at ${id} with [${flags.join()}]`;
            expect(shown, message).not.toBeNull();
            const others = elves.filter((other) => other !== elf);
            expect([null, ...others], message).toContain(shown?.helper);
          }
        }
      }
    }
  });

  it('have messages short enough for their place on a small phone', () => {
    const effects = room.objects.flatMap(({ rules }) => rules.flatMap((rule) => rule.effects));
    const messages = effects.flatMap((effect) => {
      if (effect.type === 'message') return [effect.text];
      return effect.type === 'push' ? [effect.blockedText] : [];
    });
    for (const text of messages.flatMap(({ pl, en }) => [pl, en])) {
      expect(text.length, text).toBeLessThanOrEqual(70);
    }
  });
});

describe('packing-room-v1', () => {
  const room = loadRoom('packing-room-v1');

  it('has the size and the starting tiles from the design', () => {
    expect(room).toMatchObject({ cols: 8, rows: 7, tileWidth: 96 });
    expect(room.startTiles).toEqual({
      strongman: { x: 4, y: 4 },
      handyman: { x: 6, y: 4 },
      tiny: { x: 5, y: 5 },
      uvTorch: { x: 1, y: 3 },
      runeReader: { x: 1, y: 1 },
      keenEar: { x: 6, y: 1 },
    });
  });

  it('has the furniture on the tiles from the design, in the order of priority', () => {
    const furniture = room.objects.map(({ look, tiles, blocks, useFrom }) => [
      look,
      tiles.map(nameOf).join(' '),
      blocks,
      useFrom.map(nameOf).sort().join(' '),
    ]);
    expect(furniture).toEqual([
      ['tree', '0,0', true, '0,1 1,0'],
      ['conveyor', '1,0 2,0 3,0 4,0', true, '0,0 1,1 2,1 3,1 4,1 5,0'],
      ['table', '5,2 6,2', true, '4,2 5,1 5,3 6,1 6,3 7,2'],
      ['runeBoard', '0,2 0,3', false, '0,2 0,3'],
      ['present', '2,4', true, '1,4 2,3 2,5 3,4'],
      ['shaft', '4,5', false, '3,5 4,4 4,5 4,6 5,5'],
      ['safe', '7,0', true, '6,0 7,1'],
      ['door', '5,0 6,0', false, '5,0 6,0'],
      ['crate', '4,5', true, '3,5 4,4 4,6 5,5'],
    ]);
  });

  it('has something to inspect exactly on these tiles', () => {
    const expected: Record<string, string> = {
      ...{ '4,2': 'table', '5,1': 'table', '5,3': 'table', '6,1': 'table', '6,3': 'table', '7,2': 'table' },
      ...{ '0,2': 'runeBoard', '0,3': 'runeBoard' },
      ...{ '1,4': 'present', '2,3': 'present', '2,5': 'present', '3,4': 'present' },
      ...{ '6,0': 'safe', '7,1': 'safe', '5,0': 'door' },
      ...{ '3,5': 'crate', '4,4': 'crate', '4,6': 'crate', '5,5': 'crate' },
    };
    const tiles = allTiles(room);
    expect(tiles).toHaveLength(56);
    const found = tiles.flatMap((tile) => {
      const object = objectToInspect(roomNow(room, {}).objects, tile);
      return object === null ? [] : [[nameOf(tile), object.id]];
    });
    expect(Object.fromEntries(found)).toEqual(expected);
  });

  const lobby: LobbyState = {
    ...createLobby('MRÓZ'),
    players: [{ id: 'p1', name: 'Ola', elf: 'strongman', ready: true, absentSince: null }],
    started: true,
  };
  const gameAt = (tile: Tile) => ({
    roomId: room.id,
    tiles: { strongman: tile },
    absentTiles: {},
    movedTiles: {},
    flags: [],
    toasts: {},
    inspecting: {},
  });

  const walls = room.objects
    .filter(({ blocks }) => blocks)
    .flatMap(({ id, tiles }) => tiles.map((tile): [string, Tile] => [`${id} (${nameOf(tile)})`, tile]));

  it.each(walls)('no elf can enter %s from any side', (_name, tile) => {
    let tried = 0;
    for (const dir of DIRECTIONS) {
      const from = freeTiles(room).find((free) => nameOf(neighbour(free, dir)) === nameOf(tile));
      if (from === undefined) continue;
      const game = gameAt(from);
      expect(reduceGame(game, lobby, 'p1', { t: 'move', dir }, room)).toEqual({ ok: true, state: game });
      tried++;
    }
    // The tree is behind the conveyor, so it has one free side.
    expect(tried).toBeGreaterThan(0);
  });

  it.each([
    ['rune board', { x: 0, y: 2 }],
    ['rune board', { x: 0, y: 3 }],
    ['door', { x: 5, y: 0 }],
    ['door', { x: 6, y: 0 }],
  ])('an elf can enter the tile in front of the %s: %o', (_name, tile) => {
    const below = neighbour(tile, 'sw');
    expect(isInside(below, room)).toBe(true);
    const result = reduceGame(gameAt(below), lobby, 'p1', { t: 'move', dir: 'ne' }, room);
    expect(result).toMatchObject({ ok: true, state: { tiles: { strongman: tile } } });
  });
});
