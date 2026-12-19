import { describe, expect, it } from 'vitest';
import { isFree } from '../shared/game/floor';
import { gameAfterLobbyChange, type GameState } from '../shared/game/gameState';
import { settlePlates } from '../shared/game/plates';
import { reduceGame, type GameAction } from '../shared/game/reduceGame';
import { freeTiles, nameOf, platesOutOfReach, reachable, tilesCutOff } from '../shared/game/testFloor';
import { DIRECTIONS, neighbour, type Direction } from '../shared/grid/direction';
import type { Tile } from '../shared/grid/tile';
import { ELF_IDS } from '../shared/lobby/elves';
import { LEVELS } from '../shared/lobby/level';
import { createLobby, type LobbyState } from '../shared/lobby/lobby';
import { objectToInspect, roomNow } from '../shared/rooms/placedRoom';
import { neededPlates, type PlateGroup, type PlateWay } from '../shared/rooms/plates';
import { parseRoom, type Room } from '../shared/rooms/room';
import { loadAdventures } from './adventureFile';
import { PLATES_ADVENTURE_DIR } from './testServer';

// The rooms of the test adventure with plates, played by the real rules.

const adventures = loadAdventures(PLATES_ADVENTURE_DIR);
const [hold, together] = [0, 1].map((i) => (level: keyof typeof adventures): Room => {
  const room = adventures[level].rooms[i];
  if (!room) throw new Error('no such room');
  return room;
}) as [(level: keyof typeof adventures) => Room, (level: keyof typeof adventures) => Room];
const ROOMS = LEVELS.flatMap((level) =>
  [hold(level), together(level)].map((room) => ({ id: room.id, level, room })),
);

const groupOf = (room: Room): PlateGroup => {
  const [group] = room.plates;
  if (!group || room.plates.length > 1) throw new Error('not one group');
  return group;
};

/** Players with the ids of their elves. */
function playing(count: number): LobbyState {
  const players = ELF_IDS.slice(0, count).map((elf) => ({
    ...{ id: elf, name: elf, elf, ready: true, absentSince: null },
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

/** A game in which the players can only do what the phones can. */
class Play {
  now = 0;
  readonly lobby: LobbyState;
  game: GameState;

  constructor(
    readonly room: Room,
    count: number,
  ) {
    this.lobby = playing(count);
    const game = gameAfterLobbyChange(null, this.lobby, room, 0);
    if (game === null) throw new Error('the game has not started');
    this.game = game;
  }

  act(elf: string, action: GameAction): void {
    const result = reduceGame(this.game, this.lobby, elf, action, this.room, this.now);
    if (!result.ok) throw new Error(`${action.t} of ${elf} refused`);
    this.game = result.state;
  }

  wait(ms: number): void {
    this.now += ms;
    this.game = settlePlates(this.game, this.lobby, this.room, this.now);
  }

  /** Takes the shortest way past the others, but leaves out the last `without` steps and gives them back. */
  walk(i: number, to: Tile, without = 0): Direction[] {
    const elf = ELF_IDS[i];
    const from = elf && this.game.tiles[elf];
    if (!elf || !from) throw new Error('no such elf');
    const ways = new Map<string, Direction[]>([[nameOf(from), []]]);
    const queue = [from];
    for (const tile of queue) {
      for (const dir of DIRECTIONS) {
        const next = neighbour(tile, dir);
        if (ways.has(nameOf(next)) || !isFree(this.game.tiles, roomNow(this.room, this.game), next)) continue;
        ways.set(nameOf(next), [...(ways.get(nameOf(tile)) ?? []), dir]);
        queue.push(next);
      }
    }
    const way = ways.get(nameOf(to));
    if (!way) throw new Error(`no way for ${elf} to ${nameOf(to)}`);
    const steps = way.slice(0, way.length - without);
    for (const dir of steps) this.act(elf, { t: 'move', dir });
    return way.slice(steps.length);
  }
}

describe.each(ROOMS)('the test room $id on $level', ({ room }) => {
  it.each([2, 3, 4, 5, 6])('is completed by %i players', (count) => {
    const { tiles, way, flag, message } = groupOf(room);
    const shining = tiles.slice(0, neededPlates(groupOf(room), count));
    const play = new Play(room, count);
    if ('holdSeconds' in way) {
      shining.forEach((tile, i) => play.walk(i, tile));
      play.wait(way.holdSeconds * 1000 - 1);
      expect(play.game.flags).toEqual([]);
      play.wait(1);
    } else {
      // Everybody waits one step away, and then all step on.
      const last = shining.map((tile, i) => play.walk(i, tile, 1));
      expect(play.game.plates).toEqual({});
      last.forEach((steps, i) => {
        for (const dir of steps) play.act(ELF_IDS[i] ?? '', { t: 'move', dir });
        play.wait(100);
      });
    }
    expect(play.game.flags).toEqual([flag]);
    const toasts = Object.entries(play.game.toasts);
    expect(toasts.map(([id]) => id)).toEqual(ELF_IDS.slice(0, shining.length));
    for (const [, toast] of toasts) expect(toast.text).toEqual(message);

    const door = room.objects.find(({ id }) => id === 'door');
    if (!door?.tiles[0]) throw new Error('no door');
    play.walk(0, door.tiles[0]);
    play.act(ELF_IDS[0], { t: 'action' });
    expect(play.game.completed).not.toBeNull();
  });

  it('has a floor on which every elf can get to every plate, and nobody cuts it in two', () => {
    expect(platesOutOfReach(room)).toEqual([]);
    expect(tilesCutOff(roomNow(room, { movedTiles: {}, flags: [], seed: 0 }))).toEqual([]);
  });

  it('has messages short enough for a small phone', () => {
    const effects = room.objects.flatMap(({ rules }) => rules.flatMap((rule) => rule.effects));
    const texts = [
      groupOf(room).message,
      ...effects.flatMap((effect) => (effect.type === 'message' ? [effect.text] : [])),
    ];
    for (const text of texts.flatMap(({ pl, en }) => [pl, en])) {
      expect(text.length, text).toBeLessThanOrEqual(70);
    }
  });
});

describe('the levels', () => {
  it.each<[keyof typeof adventures, number[], PlateWay, number[]]>([
    ['easy', [2, 2, 2, 2, 2], { holdSeconds: 2 }, [2, 2, 2, 2, 2]],
    ['normal', [2, 2, 3, 3, 3], { holdSeconds: 3 }, [2, 2, 3, 3, 3]],
    ['hard', [2, 2, 3, 3, 3], { sameTime: true }, [2, 3, 4, 5, 6]],
  ])('differ in the number of plates and the way: %s', (level, inFirst, way, inSecond) => {
    const numbers = (room: Room) => [2, 3, 4, 5, 6].map((elves) => neededPlates(groupOf(room), elves));
    expect(numbers(hold(level))).toEqual(inFirst);
    expect(groupOf(hold(level)).way).toEqual(way);
    expect(numbers(together(level))).toEqual(inSecond);
    expect(groupOf(together(level)).way).toEqual({ sameTime: true });
    for (const roomOn of [hold, together]) {
      expect(groupOf(roomOn(level)).tiles).toEqual(groupOf(roomOn('normal')).tiles);
    }
  });
});

describe('the first two plates', () => {
  it('have nothing to look at next to them, so the phone tells two players about the plate', () => {
    for (const room of [hold('normal'), together('normal')]) {
      const { objects } = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
      const nextTo = groupOf(room).tiles.map((tile) => objectToInspect(objects, tile)?.id);
      expect(nextTo.slice(0, 2)).toEqual([undefined, undefined]);
    }
  });

  it('are different from the third one of the second room, which is next to the table', () => {
    const room = together('normal');
    const { objects } = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
    const third = groupOf(room).tiles[2];
    expect(third && objectToInspect(objects, third)?.id).toBe('table');
  });
});

describe('the crate of the second room', () => {
  const room = together('normal');
  const plates = groupOf(room).tiles.map(nameOf);

  it('never gets onto a plate or in the way, whatever is pushed', () => {
    const start = room.objects.find(({ id }) => id === 'crate')?.tiles[0];
    if (!start) throw new Error('no crate');
    const { lobby, game } = new Play(room, 2);
    const found = new Map([[nameOf(start), start]]);
    let blockedByPlate = 0;
    for (const crate of found.values()) {
      for (const dir of DIRECTIONS) {
        const to = neighbour(crate, dir);
        const from = { x: 2 * crate.x - to.x, y: 2 * crate.y - to.y };
        const before: GameState = { ...game, tiles: { strongman: from }, movedTiles: { crate } };
        if (!isFree({}, roomNow(room, before), from)) continue;
        const result = reduceGame(before, lobby, 'strongman', { t: 'action' }, room, 0);
        const at = result.ok ? result.state.movedTiles.crate : undefined;
        if (!at) throw new Error('no crate');
        if (plates.includes(nameOf(to))) {
          expect(at).toEqual(crate);
          blockedByPlate++;
        }
        found.set(nameOf(at), at);
      }
    }
    expect(found.size).toBe(72);
    expect(blockedByPlate).toBeGreaterThan(10);

    for (const crate of found.values()) {
      const now = roomNow(room, { movedTiles: { crate }, flags: [], seed: 0 });
      const free = freeTiles(now);
      const [first] = free;
      if (!first) throw new Error('no free tile');
      const places = reachable(now, first);
      expect(places.size, `the crate on ${nameOf(crate)}`).toBe(free.length);
      expect(plates.filter((plate) => !places.has(plate))).toEqual([]);
    }
  });
});

describe('the check of plates', () => {
  it('finds one behind furniture', () => {
    const walls = [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ];
    const room = parseRoom('walled', {
      ...{ cols: 6, rows: 4, tileWidth: 96 },
      startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 3 }])),
      objects: walls.map((tile, i) => ({ id: `wall${i}`, look: 'present', tiles: [tile], blocks: true })),
      plates: [
        {
          ...{ id: 'power', way: { holdSeconds: 3 }, flag: 'on', message: { pl: 'Jest!', en: 'It is!' } },
          tiles: [
            { x: 3, y: 1 },
            { x: 0, y: 0 },
          ],
          needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 },
        },
      ],
    });
    expect(platesOutOfReach(room)).toEqual(ELF_IDS.map((elf) => `${elf} to power 0,0`));
  });
});
