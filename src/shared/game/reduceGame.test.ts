import { describe, expect, it } from 'vitest';
import { DIRECTIONS, type Direction } from '../grid/direction';
import { isInside, type Tile } from '../grid/tile';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { createLobby, joinLobby, leaveLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import { isBlocked } from '../rooms/objects';
import type { Room } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { reduceGame } from './reduceGame';

const room: Room = {
  id: 'test-room',
  cols: 8,
  rows: 7,
  tileWidth: 96,
  startTiles: {
    strongman: { x: 4, y: 4 },
    handyman: { x: 6, y: 4 },
    tiny: { x: 5, y: 5 },
    uvTorch: { x: 1, y: 3 },
    runeReader: { x: 1, y: 1 },
    keenEar: { x: 6, y: 1 },
  },
  objects: [],
};

/** Players p1, p2, … after Start. */
function playing(...elves: ElfId[]): LobbyState {
  const players = elves.map((elf, i) => ({
    id: `p${i + 1}`,
    name: `Elf ${i + 1}`,
    elf,
    ready: true,
    absentSince: null,
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

function withTiles(tiles: GameState['tiles']): GameState {
  return Object.freeze({ roomId: room.id, tiles: Object.freeze(tiles), absentTiles: {} });
}

function move(game: GameState, lobby: LobbyState, id: string, dir: Direction, inRoom = room): GameState {
  const result = reduceGame(game, lobby, id, { t: 'move', dir }, inRoom);
  if (!result.ok) throw new Error(`${dir} of ${id} refused: ${result.code}`);
  return result.state;
}

/** p1 is the Strongman, p2 is Tiny. */
const pair = playing('strongman', 'tiny');

describe('a move', () => {
  it.each([
    ['ne', { x: 4, y: 3 }],
    ['se', { x: 5, y: 4 }],
    ['sw', { x: 4, y: 5 }],
    ['nw', { x: 3, y: 4 }],
  ] as const)('%s takes the elf of the player one tile further and leaves the others', (dir, expected) => {
    const game = withTiles({ strongman: { x: 4, y: 4 }, tiny: { x: 5, y: 5 } });
    expect(move(game, pair, 'p1', dir)).toEqual({
      roomId: 'test-room',
      tiles: { strongman: expected, tiny: { x: 5, y: 5 } },
      absentTiles: {},
    });
    expect(game.tiles.strongman).toEqual({ x: 4, y: 4 });
  });

  it.each([
    ['ne', { x: 3, y: 0 }],
    ['se', { x: 7, y: 3 }],
    ['sw', { x: 3, y: 6 }],
    ['nw', { x: 0, y: 3 }],
  ] as const)('%s out of the room changes nothing', (dir, edge) => {
    const game = withTiles({ strongman: edge, tiny: { x: 5, y: 5 } });
    expect(move(game, pair, 'p1', dir)).toBe(game);
  });

  it('into another elf changes nothing, from both sides', () => {
    const game = withTiles({ strongman: { x: 4, y: 4 }, tiny: { x: 5, y: 4 } });
    expect(move(game, pair, 'p1', 'se')).toBe(game);
    expect(move(game, pair, 'p2', 'nw')).toBe(game);
  });

  it('to the only free tile between two elves belongs to the first', () => {
    const game = withTiles({ strongman: { x: 2, y: 4 }, tiny: { x: 4, y: 4 } });
    const strongmanFirst = move(move(game, pair, 'p1', 'se'), pair, 'p2', 'nw');
    expect(strongmanFirst.tiles).toEqual({ strongman: { x: 3, y: 4 }, tiny: { x: 4, y: 4 } });
    const tinyFirst = move(move(game, pair, 'p2', 'nw'), pair, 'p1', 'se');
    expect(tinyFirst.tiles).toEqual({ strongman: { x: 2, y: 4 }, tiny: { x: 3, y: 4 } });
  });

  it('can enter a tile that another elf has just left', () => {
    const game = withTiles({ strongman: { x: 4, y: 4 }, tiny: { x: 5, y: 4 } });
    const after = move(move(game, pair, 'p2', 'se'), pair, 'p1', 'se');
    expect(after.tiles).toEqual({ strongman: { x: 5, y: 4 }, tiny: { x: 6, y: 4 } });
  });

  it('can enter the tile of a player who left, and the others have not moved', () => {
    const lobby = playing('strongman', 'tiny', 'keenEar');
    const game = withTiles({ strongman: { x: 4, y: 4 }, tiny: { x: 5, y: 4 }, keenEar: { x: 0, y: 6 } });
    const without = leaveLobby(lobby, 'p2');
    const left = gameAfterLobbyChange(game, without, room);
    if (left === null) throw new Error('the game has ended');
    expect(left.tiles).toEqual({ strongman: { x: 4, y: 4 }, keenEar: { x: 0, y: 6 } });
    expect(move(left, without, 'p1', 'se').tiles.strongman).toEqual({ x: 5, y: 4 });
  });

  it('can enter the tile of an absent player, who cannot move', () => {
    const game = withTiles({ strongman: { x: 4, y: 4 }, tiny: { x: 5, y: 4 } });
    const without = markAbsent(pair, 'p2', 0);
    const left = gameAfterLobbyChange(game, without, room);
    if (left === null) throw new Error('the game has ended');
    expect(move(left, without, 'p1', 'se').tiles).toEqual({ strongman: { x: 5, y: 4 } });
    expect(reduceGame(left, without, 'p2', { t: 'move', dir: 'ne' }, room)).toEqual({
      ok: false,
      code: 'notAllowed',
    });
  });
});

describe('2000 random moves of 6 players, who also disappear and return', () => {
  /** mulberry32: numbers from 0 to 1, always the same for one seed. */
  function randomFrom(seed: number): () => number {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const furnished: Room = {
    ...room,
    objects: [
      {
        id: 'table',
        look: 'table',
        tiles: [
          { x: 5, y: 2 },
          { x: 6, y: 2 },
        ],
        blocks: true,
        useFrom: [],
        rules: [],
      },
      { id: 'crate', look: 'crate', tiles: [{ x: 4, y: 5 }], blocks: true, useFrom: [], rules: [] },
      { id: 'rug', look: 'shaft', tiles: [{ x: 3, y: 3 }], blocks: false, useFrom: [], rules: [] },
    ],
  };

  it.each([1, 24, 2026])(
    'keep all elves in the room, on different tiles and off the objects (seed %i)',
    (seed) => {
      const random = randomFrom(seed);
      const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
      let lobby = playing(...ELF_IDS);
      const ids = lobby.players.map(({ id }) => id);
      let game = withTiles(room.startTiles);
      let steps = 0;
      let returns = 0;
      const isAbsent = (id: string): boolean =>
        lobby.players.some((player) => player.id === id && player.absentSince !== null);
      for (let i = 0; i < 2000; i++) {
        const id = pick(ids);
        let changed = lobby;
        if (isAbsent(id)) {
          const result = joinLobby(lobby, { room: lobby.room, name: '', seat: id });
          if (!result.ok) throw new Error(`return refused: ${result.code}`);
          changed = result.state;
          returns++;
        } else if (random() < 0.1) {
          changed = markAbsent(lobby, id, i);
        } else {
          const next = move(game, lobby, id, pick(DIRECTIONS), furnished);
          if (next !== game) steps++;
          game = next;
        }
        if (changed !== lobby) {
          lobby = changed;
          const next = gameAfterLobbyChange(game, lobby, furnished);
          if (next === null) throw new Error('the game has ended');
          game = next;
        }
        const tiles: Tile[] = Object.values(game.tiles);
        const places = new Set(tiles.map(({ x, y }) => `${x},${y}`));
        const message = `seed ${seed}, move ${i}: ${JSON.stringify(game.tiles)}`;
        const connected = lobby.players.filter(({ absentSince }) => absentSince === null);
        expect(tiles.length, message).toBe(connected.length);
        expect(places.size, message).toBe(connected.length);
        expect(
          tiles.every((tile) => isInside(tile, furnished) && !isBlocked(furnished.objects, tile)),
          message,
        ).toBe(true);
      }
      expect(steps).toBeGreaterThan(1000);
      expect(returns).toBeGreaterThan(50);
    },
  );
});

describe('notAllowed', () => {
  const game = withTiles({ strongman: { x: 4, y: 4 } });
  const refused = { ok: false, code: 'notAllowed' };
  const action = { t: 'move', dir: 'ne' } as const;

  it('is the answer before Start', () => {
    expect(reduceGame(null, { ...pair, started: false }, 'p1', action, room)).toEqual(refused);
  });

  it.each([['p9'], [undefined]])('is the answer for the player %s', (id) => {
    expect(reduceGame(game, pair, id, action, room)).toEqual(refused);
  });

  it('is the answer for an elf without a tile', () => {
    expect(reduceGame(game, pair, 'p2', action, room)).toEqual(refused);
  });
});
