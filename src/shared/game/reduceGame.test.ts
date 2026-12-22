import { describe, expect, it } from 'vitest';
import { DIRECTIONS, neighbour, type Direction } from '../grid/direction';
import { isInside, type Tile } from '../grid/tile';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { createLobby, joinLobby, leaveLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import { isBlocked, roomNow, type MovedTiles } from '../rooms/placedRoom';
import { parseRoom, type Room } from '../rooms/room';
import { gameAfterLobbyChange, type GameState, type Toast } from './gameState';
import { DOUBLE_TAP_MS } from './doubleTap';
import { reduceGame, type GameAction } from './reduceGame';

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
  return Object.freeze({
    roomId: room.id,
    startedAt: 0,
    completed: null,
    wrongCodes: {},
    mistakes: 0,
    plates: {},
    items: {},
    lastActionAt: {},
    seed: 0,
    earlierSeconds: [],
    tiles: Object.freeze(tiles),
    absentTiles: {},
    movedTiles: {},
    flags: Object.freeze([]),
    toasts: Object.freeze({}),
    inspecting: Object.freeze({}),
  });
}

function move(game: GameState, lobby: LobbyState, id: string, dir: Direction, inRoom = room): GameState {
  const result = reduceGame(game, lobby, id, { t: 'move', dir }, inRoom, 0);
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
      startedAt: 0,
      completed: null,
      wrongCodes: {},
      mistakes: 0,
      plates: {},
      items: {},
      lastActionAt: {},
      seed: 0,
      earlierSeconds: [],
      tiles: { strongman: expected, tiny: { x: 5, y: 5 } },
      absentTiles: {},
      movedTiles: {},
      flags: [],
      toasts: {},
      inspecting: {},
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
    const left = gameAfterLobbyChange(game, without, room, 0, 0);
    if (left === null) throw new Error('the game has ended');
    expect(left.tiles).toEqual({ strongman: { x: 4, y: 4 }, keenEar: { x: 0, y: 6 } });
    expect(move(left, without, 'p1', 'se').tiles.strongman).toEqual({ x: 5, y: 4 });
  });

  it('can enter the tile of an absent player, who cannot move', () => {
    const game = withTiles({ strongman: { x: 4, y: 4 }, tiny: { x: 5, y: 4 } });
    const without = markAbsent(pair, 'p2', 0);
    const left = gameAfterLobbyChange(game, without, room, 0, 0);
    if (left === null) throw new Error('the game has ended');
    expect(move(left, without, 'p1', 'se').tiles).toEqual({ strongman: { x: 5, y: 4 } });
    expect(reduceGame(left, without, 'p2', { t: 'move', dir: 'ne' }, room, 0)).toEqual({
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
        name: null,
        closeUps: [],
        openWhen: null,
        lastWhen: null,
        place: null,
      },
      {
        id: 'crate',
        look: 'crate',
        tiles: [{ x: 4, y: 5 }],
        blocks: true,
        useFrom: [],
        rules: [],
        name: null,
        closeUps: [],
        openWhen: null,
        lastWhen: null,
        place: null,
      },
      {
        id: 'rug',
        look: 'shaft',
        tiles: [{ x: 3, y: 3 }],
        blocks: false,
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

  const places: [string, MovedTiles][] = [
    ['where it was', {}],
    ['moved', { crate: { x: 3, y: 5 } }],
  ];

  it.each(places.flatMap(([name, moved]) => [1, 24, 2026].map((seed) => [seed, name, moved] as const)))(
    'keep all elves in the room, on different tiles and off the objects (seed %i, the crate is %s)',
    (seed, _name, movedTiles) => {
      const { objects } = roomNow(furnished, { movedTiles, flags: [], seed: 0 });
      const random = randomFrom(seed);
      const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
      let lobby = playing(...ELF_IDS);
      const ids = lobby.players.map(({ id }) => id);
      let game: GameState = { ...withTiles(room.startTiles), movedTiles };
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
          const next = gameAfterLobbyChange(game, lobby, furnished, 0, 0);
          if (next === null) throw new Error('the game has ended');
          game = next;
        }
        const tiles: Tile[] = Object.values(game.tiles);
        const places = new Set(tiles.map(({ x, y }) => `${x},${y}`));
        expect(game.movedTiles).toBe(movedTiles);
        const message = `seed ${seed}, move ${i}: ${JSON.stringify(game.tiles)}`;
        const connected = lobby.players.filter(({ absentSince }) => absentSince === null);
        expect(tiles.length, message).toBe(connected.length);
        expect(places.size, message).toBe(connected.length);
        expect(
          tiles.every((tile) => isInside(tile, furnished) && !isBlocked(objects, tile)),
          message,
        ).toBe(true);
      }
      expect(steps).toBeGreaterThan(1000);
      expect(returns).toBeGreaterThan(50);
    },
  );
});

describe('Action', () => {
  const says = (pl: string, en: string): object => ({ type: 'message', text: { pl, en } });
  const sets = (flag: string): object => ({ type: 'setFlag', flag });
  const when = (conditions: object[], ...effects: object[]): object => ({ conditions, effects });
  const thing = (id: string, x: number, y: number, rules?: object[]): object => ({
    id,
    look: 'crate',
    tiles: [{ x, y }],
    blocks: true,
    ...(rules ? { rules } : {}),
  });
  const text = { pl: 'Coś', en: 'Something' };
  const lookable = { name: text, closeUps: [{ conditions: [], title: text, lines: [{ text }] }] };
  /** Nothing here is known to the engine: it only reads the rules. */
  const workshop = parseRoom('workshop', {
    cols: room.cols,
    rows: room.rows,
    tileWidth: room.tileWidth,
    startTiles: room.startTiles,
    objects: [
      thing('lever', 2, 2, [when([], sets('gateOpen'), says('Klik!', 'Click!'))]),
      thing('gate', 0, 6, [
        when([{ type: 'flag', flag: 'gateOpen' }], says('Otwarte.', 'Open.')),
        when([], says('Zamknięte.', 'Locked.')),
      ]),
      thing('vase', 7, 6),
      { ...thing('picture', 2, 4), ...lookable },
      thing('bell', 0, 0, [when([], says('Raz.', 'One.'), sets('rung'), says('Dwa.', 'Two.'))]),
      thing('silent', 7, 0, [when([], sets('touched'))]),
      thing('forTiny', 4, 0, [when([{ type: 'skill', elf: 'tiny' }], says('Cześć.', 'Hello.'))]),
      thing('buzzer', 0, 3, [when([], says('Źle.', 'Wrong.'), { type: 'mistake' })]),
    ],
  });

  function act(game: GameState, id = 'p1', now = 0): GameState {
    const result = reduceGame(game, pair, id, { t: 'action' }, workshop, now);
    if (!result.ok) throw new Error(`action of ${id} refused`);
    return result.state;
  }
  const far = { x: 4, y: 4 };
  /** p1 stands on the tile, p2 far from everything. */
  const at = (tile: Tile, more: Partial<GameState> = {}): GameState =>
    Object.freeze({ ...withTiles({ strongman: tile, tiny: far }), ...more });

  it('counts one mistake for every rule with the effect mistake that runs', () => {
    const once = act(at({ x: 1, y: 3 }));
    expect(once.mistakes).toBe(1);
    expect(act(once, 'p1', DOUBLE_TAP_MS).mistakes).toBe(2);
  });

  it('gives the message of the rule with the effect mistake too', () => {
    expect(act(at({ x: 1, y: 3 })).toasts).toEqual({ p1: { number: 1, text: { pl: 'Źle.', en: 'Wrong.' } } });
  });

  it('counts no mistake for a rule without the effect', () => {
    expect(act(at({ x: 0, y: 5 })).mistakes).toBe(0);
    expect(act(at({ x: 1, y: 2 })).mistakes).toBe(0);
  });

  it('shows the message of the object next to the elf, only to this player', () => {
    const game = at({ x: 0, y: 5 });
    expect(act(game)).toEqual({
      ...game,
      toasts: { p1: { number: 1, text: { pl: 'Zamknięte.', en: 'Locked.' } } },
      lastActionAt: { p1: 0 },
    });
    expect(game.toasts).toEqual({});
  });

  it.each([
    ['away from everything', { x: 4, y: 3 }],
    ['next to an object without rules', { x: 7, y: 5 }],
    ['next to an object with no rule for this elf', { x: 4, y: 1 }],
  ])('%s says that there is nothing to do', (_case, tile) => {
    expect(act(at(tile)).toasts).toEqual({ p1: { number: 1, text: 'nothingHere' } });
  });

  it('with the skill of an absent elf works for everybody until the return', () => {
    const game = at({ x: 4, y: 1 });
    const without = markAbsent(pair, 'p2', 0);
    const left = gameAfterLobbyChange(game, without, workshop, 0, 0);
    if (left === null) throw new Error('the game has ended');
    const pressed = reduceGame(left, without, 'p1', { t: 'action' }, workshop, 0);
    if (!pressed.ok) throw new Error('action refused');
    expect(pressed.state.toasts.p1?.text).toEqual({ pl: 'Cześć.', en: 'Hello.' });

    const back = gameAfterLobbyChange(pressed.state, pair, workshop, 0, 0);
    if (back === null) throw new Error('the game has ended');
    expect(act(back, 'p1', DOUBLE_TAP_MS).toasts.p1?.text).toBe('nothingHere');
  });

  it('next to an object that only has a close-up sends to the Magnifier', () => {
    expect(act(at({ x: 2, y: 5 })).toasts).toEqual({ p1: { number: 1, text: 'tryMagnifier' } });
  });

  it('applies all effects in order, so the last message stays', () => {
    const after = act(at({ x: 0, y: 1 }));
    expect(after.flags).toEqual(['rung']);
    expect(after.toasts.p1).toEqual({ number: 2, text: { pl: 'Dwa.', en: 'Two.' } });
  });

  it('without a message leaves the last one, and a flag is set only once', () => {
    const toast: Toast = { number: 4, text: 'nothingHere' };
    const once = act(at({ x: 7, y: 1 }, { toasts: { p1: toast } }));
    expect(once.flags).toEqual(['touched']);
    expect(once.toasts.p1).toBe(toast);
    const again = act(once, 'p1', DOUBLE_TAP_MS);
    expect(again.flags).toBe(once.flags);
    expect(again.toasts).toBe(once.toasts);
  });

  it('gives the same message another number every time', () => {
    const once = act(at({ x: 0, y: 5 }));
    const twice = act(once, 'p1', DOUBLE_TAP_MS);
    expect(twice.toasts.p1).toEqual({ ...once.toasts.p1, number: 2 });
  });

  it('leaves the message of another player and all tiles as they are', () => {
    const toasts = Object.freeze({ p2: { number: 7, text: 'nothingHere' } as const });
    const game = at({ x: 0, y: 5 }, { toasts });
    const after = act(game);
    expect(after.toasts.p2).toBe(toasts.p2);
    expect(after.tiles).toBe(game.tiles);
    expect(after.absentTiles).toBe(game.absentTiles);
  });

  it('of one player can change what another one finds', () => {
    const game = withTiles({ strongman: { x: 2, y: 1 }, tiny: { x: 1, y: 6 } });
    expect(act(game, 'p2').toasts.p2?.text).toEqual({ pl: 'Zamknięte.', en: 'Locked.' });
    expect(act(act(game, 'p1'), 'p2').toasts.p2?.text).toEqual({ pl: 'Otwarte.', en: 'Open.' });
  });
});

describe('a push', () => {
  const text = (pl: string, en: string) => ({ pl, en });
  const [moved, blocked, helper] = [
    text('Przesunięty!', 'Moved!'),
    text('Nie ma miejsca.', 'No room.'),
    text('Nie słyszysz jak.', 'You cannot hear how.'),
  ];
  const says = (message: object): object => ({ type: 'message', text: message });
  const looks = { name: helper, closeUps: [{ conditions: [], title: helper, lines: [{ text: helper }] }] };
  const start = { x: 3, y: 3 };
  /** A present that only the Keen Ear pushes: the engine names neither the crate nor the Strongman. */
  const playground = parseRoom('playground', {
    cols: room.cols,
    rows: room.rows,
    tileWidth: room.tileWidth,
    startTiles: room.startTiles,
    objects: [
      {
        ...{ id: 'hole', look: 'shaft', tiles: [start], blocks: false, ...looks },
        useFrom: [start, ...DIRECTIONS.map((dir) => neighbour(start, dir))],
      },
      { id: 'rug', look: 'runeBoard', tiles: [{ x: 3, y: 4 }], blocks: false },
      { id: 'wall', look: 'table', tiles: [{ x: 5, y: 1 }], blocks: true, ...looks },
      {
        ...{ id: 'gift', look: 'present', tiles: [start], blocks: true, ...looks },
        rules: [
          {
            conditions: [{ type: 'skill', elf: 'keenEar' }],
            effects: [
              { type: 'push', blockedText: blocked },
              { type: 'setFlag', flag: 'pushed' },
              says(moved),
            ],
          },
          { conditions: [], effects: [says(helper)] },
        ],
      },
      {
        ...{ id: 'heavy', look: 'crate', tiles: [{ x: 0, y: 6 }], blocks: true },
        rules: [
          {
            conditions: [],
            effects: [
              { type: 'setFlag', flag: 'tried' },
              { type: 'push', blockedText: blocked },
              says(moved),
            ],
          },
        ],
      },
    ],
  });
  /** p1 is the Keen Ear, p2 is Tiny, who stands far away unless the test says more. */
  const listeners = playing('keenEar', 'tiny');
  const far = { x: 7, y: 6 };
  const at = (keenEar: Tile, more: Partial<GameState> = {}): GameState =>
    Object.freeze({ ...withTiles({ keenEar, tiny: far }), ...more });
  function take(game: GameState, action: GameAction, id = 'p1', lobby = listeners, now = 0): GameState {
    const result = reduceGame(game, lobby, id, action, playground, now);
    if (!result.ok) throw new Error(`${action.t} of ${id} refused`);
    return result.state;
  }
  const push = (game: GameState, id = 'p1', lobby = listeners, now = 0): GameState =>
    take(game, { t: 'action' }, id, lobby, now);
  const OPPOSITE = { ne: 'sw', se: 'nw', sw: 'ne', nw: 'se' } as const;

  it.each(DIRECTIONS)('%s moves the object one tile away, and the elf stays', (dir) => {
    const game = at(neighbour(start, OPPOSITE[dir]));
    expect(push(game)).toEqual({
      ...game,
      movedTiles: { gift: neighbour(start, dir) },
      flags: ['pushed'],
      toasts: { p1: { number: 1, text: moved } },
      lastActionAt: { p1: 0 },
    });
    // The second tap of a double tap neither pushes on nor hides the message.
    const once = push(game);
    expect(push(once, 'p1', listeners, DOUBLE_TAP_MS - 1)).toBe(once);
    expect(game.movedTiles).toEqual({});
  });

  it.each<[string, Tile, Direction, Partial<GameState>?]>([
    ['the edge at the upper right', { x: 2, y: 0 }, 'ne'],
    ['the edge at the lower right', { x: 7, y: 3 }, 'se'],
    ['the edge at the lower left', { x: 2, y: 6 }, 'sw'],
    ['the edge at the upper left', { x: 0, y: 3 }, 'nw'],
    ['a blocking object', { x: 4, y: 1 }, 'se'],
    ['an elf', { x: 6, y: 6 }, 'se'],
  ])('against %s only says that there is no room', (_case, gift, dir) => {
    const game = at(neighbour(gift, OPPOSITE[dir]), { movedTiles: { gift } });
    const after = push(game);
    expect(after).toEqual({
      ...game,
      toasts: { p1: { number: 1, text: blocked } },
      lastActionAt: { p1: 0 },
    });
    expect(push(after, 'p1', listeners, DOUBLE_TAP_MS - 1)).toBe(after);
    expect(after.movedTiles).toBe(game.movedTiles);
  });

  it('is not blocked by an absent elf or an object that does not block', () => {
    const below = { x: 3, y: 4 };
    const without = markAbsent(listeners, 'p2', 0);
    const game: GameState = { ...withTiles({ keenEar: { x: 3, y: 2 } }), absentTiles: { tiny: below } };
    expect(push(game, 'p1', without).movedTiles).toEqual({ gift: below });
  });

  it('that is blocked keeps what the rule did before it, and nothing after it', () => {
    const after = push(at({ x: 0, y: 5 }));
    expect(after.flags).toEqual(['tried']);
    expect(after.toasts.p1?.text).toEqual(blocked);
    expect(after.movedTiles).toEqual({});
  });

  it('needs the elf with the skill while that elf is on the floor', () => {
    const tiny = { x: 2, y: 3 };
    const game = { ...withTiles({ keenEar: far, tiny }) };
    const refused = push(game, 'p2');
    expect(refused).toEqual({
      ...game,
      toasts: { p2: { number: 1, text: helper } },
      lastActionAt: { p2: 0 },
    });

    const others = playing('strongman', 'tiny');
    const alone = withTiles({ strongman: far, tiny });
    expect(push(alone, 'p2', others).movedTiles).toEqual({ gift: { x: 4, y: 3 } });
  });

  it('is one tile for one press: a second one finds the object out of reach', () => {
    const once = push(at({ x: 2, y: 3 }));
    const twice = push(once, 'p1', listeners, DOUBLE_TAP_MS);
    expect(twice.movedTiles).toBe(once.movedTiles);
    expect(twice.toasts.p1).toEqual({ number: 2, text: 'tryMagnifier' });
  });

  it('of two players at the same moment is handled one after the other', () => {
    const others = playing('strongman', 'tiny');
    const game = withTiles({ strongman: { x: 2, y: 3 }, tiny: { x: 3, y: 2 } });
    const strongmanFirst = push(push(game, 'p1', others), 'p2', others);
    expect(strongmanFirst.movedTiles).toEqual({ gift: { x: 4, y: 3 } });
    const tinyFirst = push(push(game, 'p2', others), 'p1', others);
    expect(tinyFirst.movedTiles).toEqual({ gift: { x: 3, y: 4 } });
  });

  describe('and the open close-ups', () => {
    it('of the pushed object close, also for the one who pushed', () => {
      const game = {
        ...withTiles({ keenEar: { x: 2, y: 3 }, tiny: { x: 3, y: 2 } }),
        inspecting: { p1: 'gift', p2: 'gift' },
      };
      expect(push(game).inspecting).toEqual({});
    });

    it('of the object that gets covered close', () => {
      const game = {
        ...withTiles({ keenEar: { x: 5, y: 3 }, tiny: { x: 2, y: 3 } }),
        movedTiles: { gift: { x: 4, y: 3 } },
        inspecting: { p2: 'hole' },
      };
      const after = push(game);
      expect(after.movedTiles).toEqual({ gift: start });
      expect(after.inspecting).toEqual({});
    });

    it('of an object that can still be used stay', () => {
      const game = {
        ...withTiles({ keenEar: { x: 4, y: 2 }, tiny: { x: 2, y: 3 } }),
        movedTiles: { gift: { x: 4, y: 3 } },
        inspecting: Object.freeze({ p2: 'hole' }),
      };
      const after = push(game);
      expect(after.movedTiles).toEqual({ gift: { x: 4, y: 4 } });
      expect(after.inspecting).toBe(game.inspecting);
    });

    it('elsewhere stay, when another one closes', () => {
      const game = {
        ...withTiles({ keenEar: { x: 2, y: 3 }, tiny: { x: 5, y: 2 } }),
        inspecting: { p1: 'gift', p2: 'wall' },
      };
      expect(push(game).inspecting).toEqual({ p2: 'wall' });
    });

    it('all stay after a blocked push', () => {
      const game = {
        ...withTiles({ keenEar: { x: 2, y: 3 }, tiny: { x: 4, y: 3 } }),
        inspecting: Object.freeze({ p1: 'gift', p2: 'gift' }),
      };
      const after = push(game);
      expect(after.toasts.p1?.text).toEqual(blocked);
      expect(after.inspecting).toBe(game.inspecting);
    });
  });

  it('can be followed by a step onto the old tile and another push', () => {
    const walked = take(push(at({ x: 2, y: 3 })), { t: 'move', dir: 'se' });
    expect(walked.tiles.keenEar).toEqual(start);
    expect(push(walked).movedTiles).toEqual({ gift: { x: 5, y: 3 } });
  });

  it('can put the object back onto the one it covered', () => {
    const away = at({ x: 5, y: 3 }, { movedTiles: { gift: { x: 4, y: 3 } } });
    const back = push(away);
    expect(back.movedTiles).toEqual({ gift: start });
    const isHoleCovered = ({ movedTiles }: GameState) =>
      roomNow(playground, { movedTiles, flags: [], seed: 0 }).objects.find(({ id }) => id === 'hole')
        ?.isCovered;
    expect([isHoleCovered(away), isHoleCovered(back)]).toEqual([false, true]);
  });
});

describe('the Magnifier', () => {
  const text = { pl: 'Coś', en: 'Something' };
  const lookable = { name: text, closeUps: [{ conditions: [], title: text, lines: [{ text }] }] };
  const gallery = parseRoom('gallery', {
    cols: room.cols,
    rows: room.rows,
    tileWidth: room.tileWidth,
    startTiles: room.startTiles,
    objects: [
      { id: 'table', look: 'table', tiles: [{ x: 2, y: 2 }], blocks: true, ...lookable },
      { id: 'vase', look: 'crate', tiles: [{ x: 7, y: 6 }], blocks: true },
    ],
  });
  const take = (game: GameState, id: string, action: GameAction): GameState => {
    const result = reduceGame(game, pair, id, action, gallery, 0);
    if (!result.ok) throw new Error(`${action.t} of ${id} refused`);
    return result.state;
  };
  const inspect = (game: GameState, id = 'p1'): GameState => take(game, id, { t: 'inspect' });
  const close = (game: GameState, id = 'p1'): GameState => take(game, id, { t: 'closePanel' });
  /** Both at the table: p1 above it, p2 on its left. */
  const atTheTable = withTiles({ strongman: { x: 2, y: 1 }, tiny: { x: 1, y: 2 } });

  it('opens the object next to the elf and changes nothing else', () => {
    expect(inspect(atTheTable)).toEqual({ ...atTheTable, inspecting: { p1: 'table' } });
    expect(atTheTable.inspecting).toEqual({});
  });

  it('pressed again before the answer leaves it open', () => {
    const open = inspect(atTheTable);
    expect(inspect(open)).toBe(open);
  });

  it.each([
    ['nothing', { x: 5, y: 5 }],
    ['an object without close-ups', { x: 7, y: 5 }],
  ])('next to %s only says to move closer', (_case, strongman) => {
    const game = withTiles({ strongman, tiny: { x: 0, y: 0 } });
    expect(inspect(game)).toEqual({ ...game, toasts: { p1: { number: 1, text: 'moveCloser' } } });
  });

  it('works for two elves at one object, and each closes only the own close-up', () => {
    const both = inspect(inspect(atTheTable), 'p2');
    expect(both.inspecting).toEqual({ p1: 'table', p2: 'table' });
    expect(close(both).inspecting).toEqual({ p2: 'table' });
    expect(close(close(both), 'p2')).toEqual(atTheTable);
  });

  it('closing nothing changes nothing', () => {
    const open = inspect(atTheTable, 'p2');
    expect(close(open)).toBe(open);
  });

  it('a step closes only the own close-up, also when the elf stays next to the object', () => {
    const both = inspect(inspect(atTheTable), 'p2');
    const walked = take(both, 'p1', { t: 'move', dir: 'se' });
    expect(walked.tiles.strongman).toEqual({ x: 3, y: 1 });
    expect(walked.inspecting).toEqual({ p2: 'table' });
  });

  it('a blocked way leaves it open', () => {
    const open = inspect(atTheTable);
    expect(take(open, 'p1', { t: 'move', dir: 'sw' })).toBe(open);
  });

  it('Action leaves it open', () => {
    expect(take(inspect(atTheTable), 'p1', { t: 'action' })).toMatchObject({
      inspecting: { p1: 'table' },
      toasts: { p1: { text: 'tryMagnifier' } },
    });
  });
});

describe('a keypad', () => {
  const text = (pl: string, en: string) => ({ pl, en });
  const [name, open, message] = [text('Prezent', 'Present'), text('Otwarty', 'Open'), text('Pyk!', 'Pop!')];
  const keypad = { code: '071', flag: 'unwrapped', message };
  const lines = [{ text: name }];
  const { id, ...file } = room;
  /** A code of three digits on a present: the engine names neither the safe nor the door. */
  const party = parseRoom(id, {
    ...file,
    drawnCodes: {},
    objects: [
      {
        ...{ id: 'gift', look: 'present', tiles: [{ x: 2, y: 2 }], blocks: true, name },
        rules: [{ conditions: [], effects: [{ type: 'showCloseUp' }] }],
        closeUps: [
          { conditions: [{ type: 'flag', flag: 'unwrapped' }], title: open, lines },
          { conditions: [], title: name, lines, keypad },
        ],
      },
      {
        ...{ id: 'note', look: 'table', tiles: [{ x: 5, y: 1 }], blocks: true, name },
        closeUps: [{ conditions: [], title: name, lines }],
      },
    ],
  });
  const take = (game: GameState, id: string, action: GameAction, now = 0): GameState => {
    const result = reduceGame(game, pair, id, action, party, now);
    if (!result.ok) throw new Error(`${action.t} of ${id} refused`);
    return result.state;
  };
  const type = (game: GameState, digits: string, id = 'p1') => take(game, id, { t: 'keypad', digits });
  /** Both at the present: p1 above it, p2 on its left. */
  const atTheGift = withTiles({ strongman: { x: 2, y: 1 }, tiny: { x: 1, y: 2 } });
  const typing = take(atTheGift, 'p1', { t: 'action' });
  const bothTyping = take(typing, 'p2', { t: 'inspect' });

  it('is opened by Action like by the Magnifier, and a second press leaves it open', () => {
    const open = { ...atTheGift, inspecting: { p1: 'gift' } };
    expect(typing).toEqual({ ...open, lastActionAt: { p1: 0 } });
    expect(take(atTheGift, 'p1', { t: 'inspect' })).toEqual(open);
    expect(take(typing, 'p1', { t: 'action' }, DOUBLE_TAP_MS - 1)).toBe(typing);
    const again = take(typing, 'p1', { t: 'action' }, DOUBLE_TAP_MS);
    expect(again).toEqual({ ...open, lastActionAt: { p1: DOUBLE_TAP_MS } });
    expect(take(typing, 'p1', { t: 'inspect' })).toBe(typing);
  });

  it('counts the wrong codes, also the same one again and one of another length', () => {
    const once = type(typing, '170');
    expect(once).toEqual({ ...typing, wrongCodes: { p1: 1 }, mistakes: 1 });
    const twice = type(once, '170');
    expect(twice).toEqual({ ...typing, wrongCodes: { p1: 2 }, mistakes: 2 });
    expect(type(twice, '71')).toEqual({ ...typing, wrongCodes: { p1: 3 }, mistakes: 3 });
    expect(type(twice, '0710').flags).toEqual([]);
  });

  it('counts every wrong code at any keypad as one mistake', () => {
    expect(typing.mistakes).toBe(0);
    const first = type(bothTyping, '170');
    const second = type(first, '999', 'p2');
    const third = type(second, '170');
    expect([first, second, third].map(({ mistakes }) => mistakes)).toEqual([1, 2, 3]);
  });

  it('does not count a right code as a mistake', () => {
    expect(type(bothTyping, '071').mistakes).toBe(0);
    expect(type(type(bothTyping, '170'), '071', 'p2').mistakes).toBe(1);
  });

  it('counts nothing in a completed room', () => {
    const over = { ...typing, completed: { durationMs: 1000, title: name, walkingSince: null } };
    expect(type(over, '170')).toBe(over);
  });

  it('keeps the count of mistakes after closing the close-up', () => {
    const closed = take(type(typing, '170'), 'p1', { t: 'closePanel' });
    expect(take(closed, 'p1', { t: 'inspect' }, DOUBLE_TAP_MS).mistakes).toBe(1);
  });

  it('counts from the start again after closing and opening', () => {
    const closed = take(type(typing, '170'), 'p1', { t: 'closePanel' });
    expect(take(closed, 'p1', { t: 'inspect' }, DOUBLE_TAP_MS)).toEqual({ ...typing, mistakes: 1 });
    const lastActionAt = { p1: DOUBLE_TAP_MS };
    expect(take(closed, 'p1', { t: 'action' }, DOUBLE_TAP_MS)).toEqual({
      ...typing,
      lastActionAt,
      mistakes: 1,
    });
  });

  it('counts for every player separately', () => {
    const wrong = type(type(bothTyping, '170'), '999', 'p2');
    expect(wrong.wrongCodes).toEqual({ p1: 1, p2: 1 });
    const again = take(take(wrong, 'p1', { t: 'closePanel' }), 'p1', { t: 'action' }, DOUBLE_TAP_MS);
    expect(again.wrongCodes).toEqual({ p2: 1 });
  });

  it('with the right code sets the flag, tells the player and stays open', () => {
    expect(type(bothTyping, '071')).toEqual({
      ...bothTyping,
      flags: ['unwrapped'],
      toasts: { p1: { number: 1, text: message } },
    });
  });

  it('after the right code of another player takes no more codes', () => {
    const opened = type(bothTyping, '071');
    expect(type(opened, '071', 'p2')).toBe(opened);
    expect(type(opened, '999', 'p2')).toBe(opened);
  });

  it('is needed to type a code', () => {
    expect(type(atTheGift, '071')).toBe(atTheGift);
    expect(type(typing, '071', 'p2')).toBe(typing);
    const reading = { ...atTheGift, inspecting: { p1: 'note' } };
    expect(type(reading, '071')).toBe(reading);
  });
});

describe('completing the room', () => {
  const title = { pl: 'Otwarte!', en: 'It is open!' };
  const name = { pl: 'Dzwon', en: 'Bell' };
  const says = { type: 'message', text: name };
  const bell = {
    ...{ id: 'bell', look: 'present', tiles: [{ x: 2, y: 2 }], blocks: true, name },
    rules: [
      {
        conditions: [],
        effects: [{ type: 'setFlag', flag: 'rung' }, says, { type: 'completeRoom', title }, says],
      },
    ],
    closeUps: [{ conditions: [], title: name, lines: [{ text: name }] }],
  };
  const { id, ...file } = room;
  const belfry = parseRoom(id, { ...file, drawnCodes: {}, objects: [bell] });
  const take = (game: GameState, id: string, action: GameAction, now: number) =>
    reduceGame(game, pair, id, action, belfry, now);
  const playingNow: GameState = {
    ...withTiles({ strongman: { x: 2, y: 1 }, tiny: { x: 1, y: 2 } }),
    startedAt: 1000,
    toasts: { p2: { number: 3, text: 'nothingHere' } },
    inspecting: { p1: 'bell', p2: 'bell' },
  };
  const result = take(playingNow, 'p1', { t: 'action' }, 162_999);
  if (!result.ok) throw new Error('action refused');
  const over = result.state;

  it('stops the time and closes the messages and the close-ups of everybody', () => {
    expect(over).toEqual({
      ...playingNow,
      flags: ['rung'],
      toasts: {},
      inspecting: {},
      lastActionAt: { p1: 162_999 },
      completed: { durationMs: 161_999, title, walkingSince: null },
    });
  });

  it('remembers the ending of the story, when the rule has one', () => {
    const ending = [name, title];
    const rules = [{ conditions: [], effects: [{ type: 'completeRoom', title, ending }] }];
    const last = parseRoom(id, { ...file, drawnCodes: {}, objects: [{ ...bell, rules }] });
    const end = reduceGame(playingNow, pair, 'p1', { t: 'action' }, last, 2000);
    expect(end.ok && end.state?.completed).toEqual({ durationMs: 1000, title, walkingSince: null, ending });
  });

  it.each<GameAction>([
    { t: 'move', dir: 'ne' },
    { t: 'action' },
    { t: 'inspect' },
    { t: 'closePanel' },
    { t: 'keypad', digits: '071' },
  ])('is the end, also on the way to the next room: $t changes nothing and is no error', (action) => {
    const walking = { ...over, completed: { durationMs: 161_999, title, walkingSince: 190_000 } };
    for (const game of [over, walking]) {
      for (const player of ['p1', 'p2']) {
        const late = take(game, player, action, 200_000);
        expect(late).toEqual({ ok: true, state: game });
        expect(late.ok && late.state).toBe(game);
      }
      expect(take(game, 'p9', action, 200_000)).toEqual({ ok: false, code: 'notAllowed' });
    }
  });

  it('answers also a player without a tile with no error', () => {
    const asleep = { ...over, tiles: {} };
    expect(take(asleep, 'p1', { t: 'action' }, 200_000)).toEqual({ ok: true, state: asleep });
  });
});

describe.each([
  { t: 'move', dir: 'ne' },
  { t: 'action' },
  { t: 'inspect' },
  { t: 'closePanel' },
  { t: 'keypad', digits: '071' },
] as const)('notAllowed for $t', (action) => {
  const game = withTiles({ strongman: { x: 4, y: 4 } });
  const refused = { ok: false, code: 'notAllowed' };

  it('is the answer before Start', () => {
    expect(reduceGame(null, { ...pair, started: false }, 'p1', action, room, 0)).toEqual(refused);
  });

  it.each([['p9'], [undefined]])('is the answer for the player %s', (id) => {
    expect(reduceGame(game, pair, id, action, room, 0)).toEqual(refused);
  });

  it('is the answer for an elf without a tile', () => {
    expect(reduceGame(game, pair, 'p2', action, room, 0)).toEqual(refused);
  });
});
