import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { finderOf } from '../../src/shared/game/finder';
import { isFree } from '../../src/shared/game/floor';
import type { GameState } from '../../src/shared/game/gameState';
import { viewForPhone } from '../../src/shared/game/phoneView';
import { reduceGame, type GameAction } from '../../src/shared/game/reduceGame';
import { DIRECTIONS, neighbour } from '../../src/shared/grid/direction';
import { isInside, type Tile } from '../../src/shared/grid/tile';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { LEVELS } from '../../src/shared/lobby/level';
import { createLobby, type LobbyState } from '../../src/shared/lobby/lobby';
import { firstMet } from '../../src/shared/rooms/conditions';
import { objectToInspect, roomNow, type PlacedRoom } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { codeIn } from '../../src/shared/rooms/testCodes';

const ids = readdirSync(ROOMS_DIR)
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.slice(0, -'.json'.length));
const ROOMS = ids.flatMap((id) => LEVELS.map((level) => [id, level] as const));

/** For the checks that depend on the drawn digits; the floor is the same with every seed. */
const SEEDS = [1, 2, 3];

const nameOf = ({ x, y }: Tile): string => `${x},${y}`;

function allTiles({ cols, rows }: PlacedRoom): Tile[] {
  return Array.from({ length: cols * rows }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) }));
}

/** All tiles an elf can enter in the empty room. */
function freeTiles(room: PlacedRoom): Tile[] {
  return allTiles(room).filter((tile) => isFree({}, room, tile));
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
function reachable(room: PlacedRoom, start: Tile, occupied?: Tile): Set<string> {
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

describe('content/rooms', () => {
  it('has the first room', () => {
    expect(ids).toContain('packing-room-v1');
  });

  it('is tried with all 57 choices of 2–6 elves', () => {
    expect(CHOICES).toHaveLength(57);
  });
});

describe.each(ROOMS)('the room %s on %s', (id, level) => {
  const room = loadRoom(id, ROOMS_DIR, level);

  it('is valid and has the id from the name of the file', () => {
    expect(room.id).toBe(id);
  });

  it('lets every elf walk from its starting tile to every object', () => {
    for (const elf of ELF_IDS) {
      const places = reachable(roomNow(room, { movedTiles: {}, flags: [], seed: 0 }), room.startTiles[elf]);
      for (const object of room.objects) {
        expect(
          object.useFrom.some((tile) => places.has(nameOf(tile))),
          `${elf} to ${object.id}`,
        ).toBe(true);
      }
    }
  });

  it('is not cut in two by one elf standing still', () => {
    const now = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
    const free = freeTiles(now);
    for (const occupied of free) {
      const others = free.filter((tile) => tile !== occupied);
      const [start] = others;
      if (start === undefined) throw new Error('no free tile');
      expect(reachable(now, start, occupied).size, `elf on ${nameOf(occupied)}`).toBe(others.length);
    }
  });
});

describe.each(ROOMS)('the texts of the room %s on %s', (id, level) => {
  const room = loadRoom(id, ROOMS_DIR, level);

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

  it.each(SEEDS)('have digits that make the code of every keypad, seed %i', (seed) => {
    const { objects } = roomNow(room, { movedTiles: {}, flags: [], seed });
    const digits = objects
      .flatMap(({ closeUps }) => closeUps.flatMap(({ digit }) => digit ?? []))
      .sort((a, b) => a.place - b.place);
    const code = digits.map(({ value }) => value).join('');
    const keypads = objects.map(({ closeUps }) => closeUps.flatMap(({ keypad }) => keypad ?? []));
    expect(keypads.flat().length).toBeGreaterThan(0);
    for (const ofObject of keypads) {
      for (const keypad of ofObject) {
        expect(keypad.code).toBe(code);
        // The same one for every elf.
        expect(keypad).toEqual(ofObject[0]);
      }
    }
  });

  it('have messages short enough for their place on a small phone', () => {
    const effects = room.objects.flatMap(({ rules }) => rules.flatMap((rule) => rule.effects));
    const messages = effects.flatMap((effect) => {
      if (effect.type === 'message') return [effect.text];
      return effect.type === 'push' ? [effect.blockedText] : [];
    });
    const keypads = room.objects.flatMap(({ closeUps }) => closeUps.flatMap(({ keypad }) => keypad ?? []));
    messages.push(...keypads.map(({ message }) => message));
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
    const now = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
    const tiles = allTiles(now);
    expect(tiles).toHaveLength(56);
    const found = tiles.flatMap((tile) => {
      const object = objectToInspect(now.objects, tile);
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
    startedAt: 0,
    completed: null,
    wrongCodes: {},
    plates: {},
    seed: 0,
    earlierSeconds: [],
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
      const from = freeTiles(roomNow(room, { movedTiles: {}, flags: [], seed: 0 })).find(
        (free) => nameOf(neighbour(free, dir)) === nameOf(tile),
      );
      if (from === undefined) continue;
      const game = gameAt(from);
      expect(reduceGame(game, lobby, 'p1', { t: 'move', dir }, room, 0)).toEqual({ ok: true, state: game });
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
    const result = reduceGame(gameAt(below), lobby, 'p1', { t: 'move', dir: 'ne' }, room, 0);
    expect(result).toMatchObject({ ok: true, state: { tiles: { strongman: tile } } });
  });
});

const GAMES = LEVELS.flatMap((level) => SEEDS.map((seed) => ({ level, seed })));

describe.each(GAMES)('in packing-room-v1 on $level with the seed $seed there is no dead end', (game) => {
  const { level, seed } = game;
  const room = loadRoom('packing-room-v1', ROOMS_DIR, level);
  const code = codeIn(room, seed);
  const CRATE_AT_START = { x: 4, y: 5 };
  const ABOVE_THE_CRATE = { x: 4, y: 4 };
  /** Far from everything the test uses. */
  const ASIDE: Tile[] = [4, 5, 6].flatMap((y) => [6, 7].map((x) => ({ x, y })));

  /** A started game; every player has the id of their elf. */
  function playing(tiles: GameState['tiles'], movedTiles: GameState['movedTiles']) {
    const elves = Object.keys(tiles) as ElfId[];
    const players = elves.map((elf) => ({ id: elf, name: elf, elf, ready: true, absentSince: null }));
    const lobby: LobbyState = { ...createLobby('MRÓZ'), players, started: true };
    const game: GameState = {
      ...{
        roomId: room.id,
        startedAt: 0,
        completed: null,
        wrongCodes: {},
        plates: {},
        seed,
        earlierSeconds: [],
        tiles,
        absentTiles: {},
        movedTiles,
      },
      ...{ flags: [], toasts: {}, inspecting: {} },
    };
    return { lobby, game };
  }

  /** This elf takes an action on the tile while the others stand aside. */
  function takeAt(tile: Tile, elf: ElfId, elves: readonly ElfId[], crate: Tile, action: GameAction) {
    const others = elves.filter((other) => other !== elf);
    const aside = Object.fromEntries(others.map((other, i) => [other, ASIDE[i]])) as GameState['tiles'];
    const { lobby, game } = playing({ ...aside, [elf]: tile }, { crate });
    const result = reduceGame(game, lobby, elf, action, room, 0);
    if (!result.ok) throw new Error(`${action.t} of ${elf} refused`);
    return { state: result.state, view: viewForPhone(result.state, lobby, elf, room) };
  }

  /** Every tile the crate can be pushed to, and how many pushes start there. */
  function allPushes(): Map<string, { tile: Tile; pushes: number }> {
    const found = new Map([[nameOf(CRATE_AT_START), { tile: CRATE_AT_START, pushes: 0 }]]);
    for (const entry of found.values()) {
      for (const from of freeTiles(
        roomNow(room, { movedTiles: { crate: entry.tile }, flags: [], seed: 0 }),
      )) {
        const { state } = takeAt(from, 'strongman', ['strongman'], entry.tile, { t: 'action' });
        const to = state.movedTiles.crate;
        if (to === undefined || nameOf(to) === nameOf(entry.tile)) continue;
        entry.pushes++;
        if (!found.has(nameOf(to))) found.set(nameOf(to), { tile: to, pushes: 0 });
      }
    }
    return found;
  }

  it('after any pushes of the crate', () => {
    const places = [...allPushes().values()];
    // Otherwise the test could pass because nothing has been pushed.
    expect(places).toHaveLength(45);
    expect(places.reduce((sum, { pushes }) => sum + pushes, 0)).toBe(108);
    const stuck = places.filter(({ pushes }) => pushes === 0).map(({ tile }) => nameOf(tile));
    expect(stuck.sort()).toEqual(['0,1', '0,6', '7,1', '7,6']);

    for (const { tile } of places) {
      const now = roomNow(room, { movedTiles: { crate: tile }, flags: [], seed: 0 });
      const free = freeTiles(now);
      const [start] = free;
      if (start === undefined) throw new Error('no free tile');
      const places = reachable(now, start);
      expect(places.size, `the crate on ${nameOf(tile)}`).toBe(free.length);
      for (const { id, rules, closeUps, isCovered, useFrom } of now.objects) {
        if (isCovered || rules.length + closeUps.length === 0) continue;
        const isUsable = useFrom.some((from) => places.has(nameOf(from)));
        expect(isUsable, `${id}, the crate on ${nameOf(tile)}`).toBe(true);
      }
    }
  });

  it('at the safe and at the door, wherever the crate is and whoever plays', () => {
    const useFromOf = (now: PlacedRoom, id: string): Tile[] =>
      now.objects.find((object) => object.id === id)?.useFrom.filter((tile) => isFree({}, now, tile)) ?? [];
    const take = (game: GameState, lobby: LobbyState, elf: ElfId, action: GameAction): GameState => {
      const result = reduceGame(game, lobby, elf, action, room, 0);
      if (!result.ok) throw new Error(`${action.t} of ${elf} refused`);
      return result.state;
    };
    let tried = 0;
    for (const { tile: crate } of allPushes().values()) {
      const now = roomNow(room, { movedTiles: { crate }, flags: [], seed: 0 });
      const [atTheSafe] = useFromOf(now, 'safe');
      if (atTheSafe === undefined) throw new Error(`no way to the safe, the crate on ${nameOf(crate)}`);
      const places = reachable(now, atTheSafe);
      const atTheDoor = useFromOf(now, 'door').find((tile) => places.has(nameOf(tile)));
      if (atTheDoor === undefined) throw new Error(`no way to the door, the crate on ${nameOf(crate)}`);
      // All free tiles are connected, so any elf can come to the safe from where it stands.
      expect(places.size).toBe(freeTiles(now).length);
      for (const elves of CHOICES) {
        for (const elf of elves) {
          const others = elves.filter((other) => other !== elf);
          const aside = Object.fromEntries(others.map((other, i) => [other, ASIDE[i]])) as GameState['tiles'];
          const { lobby, game } = playing({ ...aside, [elf]: atTheSafe }, { crate });
          const typing = take(game, lobby, elf, { t: 'action' });
          const opened = take(typing, lobby, elf, { t: 'keypad', digits: code });
          const walked = { ...opened, tiles: { ...opened.tiles, [elf]: atTheDoor } };
          if (take(walked, lobby, elf, { t: 'action' }).completed === null) {
            throw new Error(`${elf} of ${elves.join()} cannot leave, the crate on ${nameOf(crate)}`);
          }
          tried++;
        }
      }
    }
    expect(tried).toBe(45 * CHOICES.flat().length);
  });

  it.each(CHOICES.map((elves) => [elves.join(', '), elves] as const))('for %s', (_names, elves) => {
    const movers = elves.filter((elf) => {
      const { state } = takeAt(ABOVE_THE_CRATE, elf, elves, CRATE_AT_START, { t: 'action' });
      return nameOf(state.movedTiles.crate ?? CRATE_AT_START) === '4,6';
    });
    expect(movers).not.toEqual([]);

    const crate = { x: 4, y: 6 };
    const now = roomNow(room, { movedTiles: { crate }, flags: [], seed: 0 });
    const digits = now.objects.flatMap(({ useFrom }) => {
      const tile = useFrom.find((from) => isFree({}, now, from));
      if (tile === undefined) return [];
      const seen = elves.flatMap((elf) => {
        const digit = takeAt(tile, elf, elves, crate, { t: 'inspect' }).view.closeUp?.digit;
        return digit ? [`${digit.place}: ${digit.value}`] : [];
      });
      return [...new Set(seen)];
    });
    expect([...new Set(digits)].sort()).toEqual([...code].map((digit, i) => `${i + 1}: ${digit}`));
  });
});
