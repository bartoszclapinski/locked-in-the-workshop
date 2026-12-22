import { describe, expect, it } from 'vitest';
import type { ElfId } from '../lobby/elves';
import { createLobby, joinLobby, leaveLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import { gameAfterLobbyChange, withoutPrivate, type GameState } from './gameState';
import { gameWith, itemRoom } from './testItemRoom';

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
  drawnCodes: [],
  plates: [],
  items: [],
};

/** Ready players p1, p2, … after Start. */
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

function started(lobby: LobbyState): GameState {
  const game = gameAfterLobbyChange(null, lobby, room, 0, 0);
  if (game === null) throw new Error('the game has not started');
  return game;
}

describe('gameAfterLobbyChange', () => {
  it('opens a room with no mistakes', () => {
    expect(started(playing('strongman', 'tiny')).mistakes).toBe(0);
  });

  it('keeps the count of mistakes when a player leaves, returns or loses the seat', () => {
    const lobby = playing('strongman', 'tiny', 'keenEar');
    const game = { ...started(lobby), mistakes: 3 };
    const away = gameAfterLobbyChange(game, markAbsent(lobby, 'p2', 0), room, 0, 0);
    expect(away?.mistakes).toBe(3);
    const back = gameAfterLobbyChange(away, lobby, room, 0, 0);
    expect(back?.mistakes).toBe(3);
    expect(gameAfterLobbyChange(back, leaveLobby(lobby, 'p3'), room, 0, 0)?.mistakes).toBe(3);
  });

  it('has no game before start', () => {
    const lobby = { ...playing('strongman', 'tiny'), started: false };
    expect(gameAfterLobbyChange(null, lobby, room, 0, 0)).toBeNull();
  });

  it('puts only the chosen elves on their starting tiles', () => {
    expect(started(playing('tiny', 'keenEar'))).toEqual({
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { tiny: { x: 5, y: 5 }, keenEar: { x: 6, y: 1 } },
      absentTiles: {},
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    });
  });

  it('remembers the time of Start, whatever changes later', () => {
    const lobby = playing('strongman', 'tiny');
    const game = gameAfterLobbyChange(null, lobby, room, 5000, 0);
    expect(game).toMatchObject({ startedAt: 5000, completed: null });
    expect(gameAfterLobbyChange(game, lobby, room, 6000, 0)).toBe(game);
    const without = gameAfterLobbyChange(game, markAbsent(lobby, 'p1', 7000), room, 7000, 0);
    expect(without).not.toBe(game);
    expect(without?.startedAt).toBe(5000);
    expect(gameAfterLobbyChange(without, lobby, room, 9000, 0)?.startedAt).toBe(5000);
  });

  it('gets its seed when the room opens, and keeps it whoever leaves and returns', () => {
    const lobby = playing('strongman', 'tiny');
    const game = gameAfterLobbyChange(null, lobby, room, 0, 2026);
    expect(game?.seed).toBe(2026);
    const without = gameAfterLobbyChange(game, markAbsent(lobby, 'p1', 0), room, 0, 7);
    expect(without).not.toBe(game);
    expect(without?.seed).toBe(2026);
    expect(gameAfterLobbyChange(without, lobby, room, 0, 7)?.seed).toBe(2026);
    expect(gameAfterLobbyChange(game, lobby, room, 0, 7)).toBe(game);
  });

  it('keeps the end of the game', () => {
    const lobby = playing('strongman', 'tiny');
    const completed = { durationMs: 161_999, title: { pl: 'Koniec!', en: 'The end!' }, walkingSince: null };
    const without = markAbsent(lobby, 'p1', 0);
    const after = gameAfterLobbyChange({ ...started(lobby), completed }, without, room, 0, 0);
    expect(after?.completed).toBe(completed);
  });

  it('lets everybody walk on when a player is lost or returns, and ends with the lobby', () => {
    const lobby = playing('strongman', 'tiny');
    const completed = { durationMs: 5000, title: { pl: 'Koniec!', en: 'The end!' }, walkingSince: 7000 };
    const walking: GameState = { ...started(lobby), completed };
    const without = markAbsent(lobby, 'p1', 8000);
    const lost = gameAfterLobbyChange(walking, without, room, 8000, 0);
    expect(lost).toMatchObject({ completed, absentTiles: { strongman: { x: 4, y: 4 } } });
    const back = joinLobby(without, { room: 'MROZ', name: '', seat: 'p1' });
    if (!back.ok) throw new Error('the seat is gone');
    expect(gameAfterLobbyChange(lost, back.state, room, 9000, 0)).toMatchObject({
      completed,
      absentTiles: {},
    });
    expect(gameAfterLobbyChange(lost, { ...lobby, players: [], started: false }, room, 9000, 0)).toBeNull();
  });

  it('does not depend on the joining order', () => {
    const elves: ElfId[] = ['strongman', 'handyman', 'tiny', 'uvTorch', 'runeReader', 'keenEar'];
    const game = started(playing(...elves));
    expect(game.tiles).toEqual(room.startTiles);
    expect(started(playing(...elves.reverse()))).toEqual(game);
  });

  it('removes the elf of a player who leaves, and the others stay where they are', () => {
    const lobby = playing('strongman', 'tiny', 'keenEar');
    const moved: GameState = {
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { strongman: { x: 2, y: 2 }, tiny: { x: 0, y: 6 }, keenEar: { x: 6, y: 1 } },
      absentTiles: {},
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    };
    expect(gameAfterLobbyChange(moved, leaveLobby(lobby, 'p1'), room, 0, 0)).toEqual({
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { tiny: { x: 0, y: 6 }, keenEar: { x: 6, y: 1 } },
      absentTiles: {},
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    });
  });

  it('ends with the last player, and the next game begins on the starting tiles', () => {
    const lobby = playing('tiny');
    const moved: GameState = {
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { tiny: { x: 0, y: 0 } },
      absentTiles: {},
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    };
    const ended = gameAfterLobbyChange(moved, leaveLobby(lobby, 'p1'), room, 0, 0);
    expect(ended).toBeNull();
    expect(gameAfterLobbyChange(ended, playing('keenEar', 'tiny'), room, 0, 0)?.tiles).toEqual({
      keenEar: { x: 6, y: 1 },
      tiny: { x: 5, y: 5 },
    });
  });

  it('gives back the same object when nothing changed', () => {
    const lobby = playing('strongman', 'tiny');
    const game = started(lobby);
    expect(gameAfterLobbyChange(game, lobby, room, 0, 0)).toBe(game);
  });

  it('does not change its input', () => {
    const lobby = playing('strongman', 'tiny');
    const game = started(lobby);
    Object.freeze(game);
    Object.freeze(game.tiles);
    gameAfterLobbyChange(game, leaveLobby(lobby, 'p1'), room, 0, 0);
    expect(Object.keys(game.tiles)).toHaveLength(2);
  });
});

describe('an absent player', () => {
  const lobby = playing('strongman', 'tiny', 'keenEar');
  const walked: GameState = {
    roomId: 'test-room',
    startedAt: 0,
    completed: null,
    wrongCodes: {},
    mistakes: 0,
    plates: {},
    items: {},
    lastActionAt: {},
    seed: 0,
    earlierSeconds: [],
    tiles: { strongman: { x: 2, y: 2 }, tiny: { x: 0, y: 6 }, keenEar: { x: 6, y: 1 } },
    absentTiles: {},
    movedTiles: {},
    flags: [],
    toasts: {},
    inspecting: {},
  };
  const absent = (state: LobbyState, ...ids: string[]): LobbyState =>
    ids.reduce((current, id) => markAbsent(current, id, 0), state);
  const back = (state: LobbyState, ...ids: string[]): LobbyState =>
    ids.reduce((current, seat) => {
      const result = joinLobby(current, { room: 'MROZ', name: '', seat });
      if (!result.ok) throw new Error(`return refused: ${result.code}`);
      return result.state;
    }, state);
  /** The game after this change; it must go on. */
  function after(game: GameState | null, state: LobbyState): GameState {
    const next = gameAfterLobbyChange(game, state, room, 0, 0);
    if (next === null) throw new Error('the game has ended');
    return next;
  }

  it('has no elf on the floor, but its tile is remembered', () => {
    expect(after(walked, absent(lobby, 'p1'))).toEqual({
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { tiny: { x: 0, y: 6 }, keenEar: { x: 6, y: 1 } },
      absentTiles: { strongman: { x: 2, y: 2 } },
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    });
  });

  it('returns to the same tile', () => {
    expect(after(after(walked, absent(lobby, 'p1')), lobby)).toEqual(walked);
  });

  it('returns next to an elf that took the tile, and nobody else moves', () => {
    const without = after(walked, absent(lobby, 'p1'));
    const taken = { ...without, tiles: { ...without.tiles, tiny: { x: 2, y: 2 } } };
    expect(after(taken, lobby)).toEqual({
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { strongman: { x: 2, y: 1 }, tiny: { x: 2, y: 2 }, keenEar: { x: 6, y: 1 } },
      absentTiles: {},
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    });
  });

  it('returns past an object that stands next to the taken tile', () => {
    // The tile above, the first choice of the test before, is under the crate.
    const furnished: Room = {
      ...room,
      objects: [
        {
          id: 'crate',
          look: 'crate',
          tiles: [{ x: 2, y: 1 }],
          blocks: true,
          useFrom: [],
          rules: [],
          name: null,
          closeUps: [],
          openWhen: null,
          lastWhen: null,
          place: null,
        },
      ],
    };
    const without = after(walked, absent(lobby, 'p1'));
    const taken = { ...without, tiles: { ...without.tiles, tiny: { x: 2, y: 2 } } };
    expect(gameAfterLobbyChange(taken, lobby, furnished, 0, 0)?.tiles.strongman).toEqual({ x: 1, y: 2 });
  });

  it('returns next to an object that now stands on the tile', () => {
    const furnished: Room = {
      ...room,
      objects: [
        {
          id: 'crate',
          look: 'crate',
          tiles: [{ x: 3, y: 2 }],
          blocks: true,
          useFrom: [],
          rules: [],
          name: null,
          closeUps: [],
          openWhen: null,
          lastWhen: null,
          place: null,
        },
      ],
    };
    const without = { ...after(walked, absent(lobby, 'p1')), movedTiles: { crate: { x: 2, y: 2 } } };
    expect(gameAfterLobbyChange(without, lobby, furnished, 0, 0)?.tiles.strongman).toEqual({ x: 2, y: 1 });
  });

  it('can return in the same change in which another one leaves', () => {
    const first = absent(lobby, 'p1');
    const swapped = after(after(walked, first), back(absent(first, 'p2'), 'p1'));
    expect(swapped).toEqual({
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { strongman: { x: 2, y: 2 }, keenEar: { x: 6, y: 1 } },
      absentTiles: { tiny: { x: 0, y: 6 } },
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    });
    const ended = after(after(walked, first), back(leaveLobby(first, 'p2'), 'p1'));
    expect(ended.tiles).toEqual({ strongman: { x: 2, y: 2 }, keenEar: { x: 6, y: 1 } });
    expect(ended.absentTiles).toEqual({});
  });

  it('returns to a different tile than another one returning with them', () => {
    const game: GameState = {
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { keenEar: { x: 2, y: 2 } },
      absentTiles: { strongman: { x: 2, y: 2 }, tiny: { x: 2, y: 2 } },
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    };
    expect(after(game, lobby).tiles).toEqual({
      keenEar: { x: 2, y: 2 },
      strongman: { x: 2, y: 1 },
      tiny: { x: 1, y: 2 },
    });
  });

  it('at Start gets the starting tile after the return', () => {
    const atStart = started(absent(lobby, 'p2'));
    expect(atStart.tiles).toEqual({ strongman: { x: 4, y: 4 }, keenEar: { x: 6, y: 1 } });
    expect(atStart.absentTiles).toEqual({ tiny: { x: 5, y: 5 } });
    expect(after(atStart, lobby).tiles.tiny).toEqual({ x: 5, y: 5 });
  });

  it('can be the only one to return after everybody was gone', () => {
    const nobody = absent(lobby, 'p1', 'p2', 'p3');
    const empty = after(walked, nobody);
    expect(empty).toEqual({
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: {},
      absentTiles: walked.tiles,
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    });
    expect(after(empty, back(nobody, 'p2'))).toEqual({
      roomId: 'test-room',
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { tiny: { x: 0, y: 6 } },
      absentTiles: { strongman: { x: 2, y: 2 }, keenEar: { x: 6, y: 1 } },
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
    });
  });

  it('changes no object when nothing else changed, and never the input', () => {
    const without = absent(lobby, 'p1');
    const game = after(walked, without);
    Object.freeze(game);
    Object.freeze(game.tiles);
    Object.freeze(game.absentTiles);
    expect(after(game, without)).toBe(game);
    after(game, lobby);
    expect(game.absentTiles).toEqual({ strongman: { x: 2, y: 2 } });
  });
});

describe('messages and flags after a change of the lobby', () => {
  const lobby = playing('strongman', 'tiny');
  const ola = { number: 3, text: 'nothingHere' } as const;
  const kuba = { number: 1, text: { pl: 'Zamknięte.', en: 'Locked.' } };
  const game: GameState = { ...started(lobby), flags: ['lampOn'], toasts: { p1: ola, p2: kuba } };

  it.each([
    ['becomes absent', markAbsent(lobby, 'p1', 0)],
    ['leaves', leaveLobby(lobby, 'p1')],
  ])('lose only the message of the player who %s', (_case, changed) => {
    const after = gameAfterLobbyChange(game, changed, room, 0, 0);
    expect(after?.toasts).toEqual({ p2: kuba });
    expect(after?.toasts.p2).toBe(kuba);
    expect(after?.flags).toEqual(['lampOn']);
  });

  it('lose a message also when no tile changes', () => {
    const withoutTile = { ...game, tiles: {}, absentTiles: game.tiles };
    const nobody = markAbsent(markAbsent(lobby, 'p1', 0), 'p2', 0);
    expect(gameAfterLobbyChange(withoutTile, nobody, room, 0, 0)?.toasts).toEqual({});
  });

  it('start empty in a new game', () => {
    const ended = gameAfterLobbyChange(game, { ...lobby, players: [], started: false }, room, 0, 0);
    expect(gameAfterLobbyChange(ended, lobby, room, 0, 0)).toMatchObject({ flags: [], toasts: {} });
  });

  it('withoutPrivate takes away the message and the close-up of one player and nothing else', () => {
    const inspecting = { p1: 'table', p2: 'crate' };
    expect(withoutPrivate({ ...game, inspecting }, lobby, 'p1', room)).toEqual({
      ...game,
      toasts: { p2: kuba },
      inspecting: { p2: 'crate' },
    });
    expect(game.toasts.p1).toBe(ola);
  });

  it('withoutPrivate takes away a close-up without a message', () => {
    const onlyLooking = { ...game, toasts: {}, inspecting: { p1: 'table' } };
    expect(withoutPrivate(onlyLooking, lobby, 'p1', room)).toEqual({ ...game, toasts: {}, inspecting: {} });
  });

  it('withoutPrivate gives back the same object when there is none', () => {
    expect(withoutPrivate(game, lobby, 'p9', room)).toBe(game);
    expect(withoutPrivate(null, lobby, 'p1', room)).toBeNull();
  });
});

describe('moved objects after a change of the lobby', () => {
  const lobby = playing('strongman', 'tiny');
  const movedTiles = { crate: { x: 2, y: 2 } };
  const game: GameState = { ...started(lobby), movedTiles };

  it.each([
    ['becomes absent', markAbsent(lobby, 'p1', 0)],
    ['leaves', leaveLobby(lobby, 'p1')],
  ])('stay when a player %s', (_case, changed) => {
    const after = gameAfterLobbyChange(game, changed, room, 0, 0);
    expect(after).not.toBe(game);
    expect(after?.movedTiles).toBe(movedTiles);
  });

  it('stay in the same object when nothing changes', () => {
    expect(gameAfterLobbyChange(game, lobby, room, 0, 0)).toBe(game);
  });

  it('are back in a new game', () => {
    const ended = gameAfterLobbyChange(game, { ...lobby, players: [], started: false }, room, 0, 0);
    expect(ended).toBeNull();
    expect(gameAfterLobbyChange(ended, lobby, room, 0, 0)?.movedTiles).toEqual({});
  });
});

describe('plates after a change of the lobby', () => {
  const lobby = playing('strongman', 'tiny', 'keenEar');
  const plates = [
    { x: 4, y: 4 },
    { x: 5, y: 5 },
  ];
  const withPlates: Room = {
    ...room,
    plates: [
      {
        ...{ id: 'power', tiles: plates, needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 } },
        ...{ way: { holdSeconds: 3 }, flag: 'lightOn', message: { pl: 'Jest!', en: 'It is!' } },
      },
    ],
  };
  const game: GameState = { ...started(lobby), plates: { power: { steps: [0, 100], secondsLeft: 3 } } };

  it('are the same object when nothing changes, however much time has passed', () => {
    expect(gameAfterLobbyChange(game, lobby, withPlates, 2000, 0)).toBe(game);
  });

  it('are looked at with the new tiles and the new time', () => {
    const after = gameAfterLobbyChange(game, markAbsent(lobby, 'p3', 0), withPlates, 1200, 0);
    expect(after?.plates).toEqual({ power: { steps: [0, 100], secondsLeft: 2 } });
    const without = gameAfterLobbyChange(game, markAbsent(lobby, 'p2', 0), withPlates, 1200, 0);
    expect(without?.plates).toEqual({ power: { steps: [0, null], secondsLeft: null } });
  });
});

describe('an open close-up after a change of the lobby', () => {
  const lobby = playing('strongman', 'tiny');
  const game: GameState = { ...started(lobby), inspecting: { p1: 'table', p2: 'crate' } };

  it.each([
    ['becomes absent', markAbsent(lobby, 'p1', 0)],
    ['leaves', leaveLobby(lobby, 'p1')],
  ])('closes only for the player who %s', (_case, changed) => {
    expect(gameAfterLobbyChange(game, changed, room, 0, 0)?.inspecting).toEqual({ p2: 'crate' });
  });

  it('closes also when no tile changes', () => {
    const withoutTile = { ...game, tiles: {}, absentTiles: game.tiles };
    const nobody = markAbsent(markAbsent(lobby, 'p1', 0), 'p2', 0);
    expect(gameAfterLobbyChange(withoutTile, nobody, room, 0, 0)?.inspecting).toEqual({});
  });

  it('stays in the same object when nothing changes', () => {
    expect(gameAfterLobbyChange(game, lobby, room, 0, 0)).toBe(game);
  });
});

describe('items after a change of the lobby', () => {
  const lobby = playing('strongman', 'tiny');
  const items = { key: { elf: 'strongman' }, parcelA: { elf: 'tiny' } } as const;
  const game: GameState = { ...gameWith(lobby, { items }), lastActionAt: { p1: 100, p2: 200 } };

  it('are the same object when nothing changes, also in the hands', () => {
    expect(gameAfterLobbyChange(game, lobby, itemRoom, 5000, 0)).toBe(game);
  });

  it('withoutPrivate puts the item of one player under the elf and forgets the time', () => {
    expect(withoutPrivate(game, lobby, 'p1', itemRoom)).toEqual({
      ...game,
      items: { ...game.items, key: { tile: game.tiles.strongman } },
      lastActionAt: { p2: 200 },
    });
  });

  it('withoutPrivate forgets the time also with empty hands, and then changes nothing more', () => {
    const empty = { ...gameWith(lobby), lastActionAt: { p1: 100 } };
    const after = withoutPrivate(empty, lobby, 'p1', itemRoom);
    expect(after).toEqual({ ...empty, lastActionAt: {} });
    expect(withoutPrivate(after, lobby, 'p1', itemRoom)).toBe(after);
  });
});
