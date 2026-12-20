import { describe, expect, it } from 'vitest';
import { ELF_IDS, type ElfId } from '../lobby/elves';
import { createLobby, hostOf, joinLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import { drawCodes } from '../rooms/drawnCodes';
import { parseRoom, type Room } from '../rooms/room';
import { onOneFloor } from '../rooms/testAdventure';
import { gameAfterLobbyChange, isWalking, type GameState } from './gameState';
import { WALK_MS, openAfterWalk, startWalk } from './nextRoom';
import { reduceGame, type GameAction } from './reduceGame';
import { gameWith, itemRoom } from './testItemRoom';

const text = { pl: 'Tekst', en: 'Text' };

/**
 * A row of elves at `y`, the Strongman first; next to him is a lamp with a close-up, a keypad and the way out, and next
 * to Tiny, who is the last one, a crate. Every room has the same ids and flags.
 */
function room(id: string, cols: number, y: number): Room {
  const row: ElfId[] = ['strongman', 'handyman', 'uvTorch', 'runeReader', 'keenEar', 'tiny'];
  return parseRoom(id, {
    ...{ cols, rows: 6, tileWidth: 72 },
    startTiles: Object.fromEntries(row.map((elf, i) => [elf, { x: i + 1, y }])),
    objects: [
      {
        ...{ id: 'safe', look: 'safe', tiles: [{ x: 0, y }], blocks: true, openWhen: 'open' },
        rules: [
          {
            conditions: [{ type: 'flag', flag: 'open' }],
            effects: [{ type: 'completeRoom', title: { pl: `Koniec ${id}`, en: `The end of ${id}` } }],
          },
          { conditions: [], effects: [{ type: 'showCloseUp' }] },
        ],
        name: text,
        closeUps: [
          {
            ...{ conditions: [], title: text, lines: [{ text }] },
            keypad: { code: '12', flag: 'open', message: text },
          },
        ],
      },
      {
        ...{ id: 'crate', look: 'crate', tiles: [{ x: 6, y: y + 1 }], blocks: true },
        rules: [
          {
            conditions: [],
            effects: [
              { type: 'push', blockedText: text },
              { type: 'message', text },
            ],
          },
        ],
      },
    ],
  });
}

const [first, second, third] = [room('first', 8, 1), room('second', 9, 3), room('third', 10, 2)];
const adventure = onOneFloor(first, second, third);
const refused = { ok: false, code: 'notAllowed' };

/** Players p1, p2, … after Start. */
function playing(...elves: ElfId[]): LobbyState {
  const players = elves.map((elf, i) => ({
    ...{ id: `p${i + 1}`, name: `Elf ${i + 1}`, elf, ready: true, absentSince: null },
  }));
  return { ...createLobby('MRÓZ'), players, started: true };
}
const pair = playing('strongman', 'tiny');

function started(lobby: LobbyState, now = 0): GameState {
  const game = gameAfterLobbyChange(null, lobby, first, now, 0);
  if (game === null) throw new Error('the game has not started');
  return game;
}

function act(
  game: GameState,
  lobby: LobbyState,
  id: string,
  action: GameAction,
  inRoom: Room,
  now = 0,
): GameState {
  const result = reduceGame(game, lobby, id, action, inRoom, now);
  if (!result.ok) throw new Error(`${action.t} refused`);
  return result.state;
}

/** p1 opens the safe and completes the room at `now`. */
function finished(game: GameState, lobby: LobbyState, inRoom: Room, now: number): GameState {
  const actions: GameAction[] = [{ t: 'action' }, { t: 'keypad', digits: '12' }, { t: 'action' }];
  const end = actions.reduce((state, action) => act(state, lobby, 'p1', action, inRoom, now), game);
  if (end.completed === null) throw new Error('the room is not completed');
  return end;
}

/** The next room, without waiting for the walk. */
function opened(game: GameState, lobby: LobbyState, now: number, id = 'p1'): GameState {
  const walk = startWalk(game, lobby, id, adventure, now);
  const next = walk.ok ? openAfterWalk(walk.state, lobby, adventure, now, 0) : null;
  if (next === null) throw new Error('refused');
  return next;
}

const over = finished(started(pair), pair, first, 5000);

describe('going on to the next room', () => {
  it('leaves nothing of an ending of the story', () => {
    if (over.completed === null) throw new Error('the room is not completed');
    const withEnding = { ...over, completed: { ...over.completed, ending: [text] } };
    expect(opened(withEnding, pair, 9000)).toEqual(opened(over, pair, 9000));
  });

  it('leaves nothing of the finished room, although the ids of objects and flags are the same', () => {
    let game = started(pair);
    game = act(game, pair, 'p2', { t: 'action' }, first);
    for (const id of ['p1', 'p2']) game = act(game, pair, id, { t: 'inspect' }, first);
    game = act(game, pair, 'p1', { t: 'keypad', digits: '99' }, first);
    expect(game).toMatchObject({
      movedTiles: { crate: { x: 6, y: 3 } },
      inspecting: { p1: 'safe' },
      wrongCodes: { p1: 1 },
    });
    expect(Object.keys(game.toasts)).toContain('p2');
    const end = finished(game, pair, first, 5000);
    expect(end.flags).toEqual(['open']);

    expect(opened(end, pair, 9000)).toEqual({
      ...{ roomId: 'second', startedAt: 9000, completed: null, earlierSeconds: [5] },
      tiles: { strongman: { x: 1, y: 3 }, tiny: { x: 6, y: 3 } },
      ...{
        absentTiles: {},
        movedTiles: {},
        flags: [],
        plates: {},
        items: {},
        handsUsedAt: {},
        toasts: {},
        inspecting: {},
      },
      ...{ wrongCodes: {}, seed: 0 },
    });
  });

  it('leaves nothing of the plates, neither in progress nor done', () => {
    const inUse = { bell: { steps: [4000, null], secondsLeft: null } };
    const next = opened({ ...over, flags: ['open', 'lightOn'], plates: inUse }, pair, 9000);
    expect(next).toMatchObject({ flags: [], plates: {} });
    expect(next.plates).toEqual({});
  });

  it('leaves nothing of the items: those of the next room lie on their tiles', () => {
    const items = { parcelA: { elf: 'tiny' }, key: { object: 'door', nth: 0 } } as const;
    const game = { ...over, ...gameWith(pair, { items }), completed: over.completed };
    const rooms = onOneFloor(itemRoom, { ...itemRoom, id: 'other', items: itemRoom.items.slice(0, 2) });
    const walk = startWalk({ ...game, handsUsedAt: { p2: 4000 } }, pair, 'p1', rooms, 5000);
    const next = walk.ok ? openAfterWalk(walk.state, pair, rooms, 5000, 0) : null;
    expect(next).toMatchObject({ roomId: 'other', handsUsedAt: {} });
    expect(next?.items).toEqual({ key: { tile: { x: 3, y: 4 } }, parcelA: { tile: { x: 2, y: 4 } } });
  });

  it('keeps the seed of the game', () => {
    expect(opened({ ...over, seed: 2026 }, pair, 9000).seed).toBe(2026);
  });

  it('puts all six elves on their starting tiles', () => {
    const six = playing(...ELF_IDS);
    const next = opened(finished(started(six), six, first, 5000), six, 9000);
    expect(next.tiles).toEqual(second.startTiles);
  });

  it('opens every room in its order, and nothing after the last one', () => {
    const inSecond = opened(over, pair, 6000);
    const inThird = opened(finished(inSecond, pair, second, 8000), pair, 9000);
    expect(inThird).toMatchObject({ roomId: 'third', earlierSeconds: [5, 2] });
    expect(startWalk(finished(inThird, pair, third, 9500), pair, 'p1', adventure, 9999)).toEqual(refused);
  });

  it.each<[string, GameState | null, string | undefined]>([
    ['another player', over, 'p2'],
    ['an unknown player', over, 'p9'],
    ['a phone that has not joined', over, undefined],
    ['the host during a room', started(pair), 'p1'],
    ['the host without a game', null, 'p1'],
  ])('is refused for %s', (_case, game, id) => {
    expect(startWalk(game, pair, id, adventure, 9000)).toEqual(refused);
  });

  it('is refused the second time, because the room is already open', () => {
    expect(startWalk(opened(over, pair, 9000), pair, 'p1', adventure, 9001)).toEqual(refused);
  });

  it('belongs to the next player when the host is gone, and to nobody when all are', () => {
    const without = markAbsent(pair, 'p1', 0);
    expect(startWalk(over, without, 'p1', adventure, 9000)).toEqual(refused);
    expect(startWalk(over, without, 'p2', adventure, 9000).ok).toBe(true);
    expect(startWalk(over, markAbsent(without, 'p2', 0), undefined, adventure, 9000)).toEqual(refused);
  });
});

describe('two rooms that draw their codes in the same way', () => {
  const drawing = (id: string): Room => {
    const inFile = room(id, 8, 1);
    const [safe, crate] = inFile.objects;
    if (!safe || !crate) throw new Error('no safe or crate');
    const closeUps = safe.closeUps.map((closeUp) => ({
      ...closeUp,
      keypad: { drawnCode: 'safe', flag: 'open', message: text },
    }));
    // Only the length matters here, so no close-up shows the digits.
    const drawnCodes = [{ name: 'safe', length: 4, without: [] }];
    return { ...inFile, objects: [{ ...safe, closeUps }, crate], drawnCodes };
  };
  const [cellar, attic] = [drawing('cellar'), drawing('attic')];
  const seed = 2026;
  const codeOf = ({ id, drawnCodes }: Room): string => drawCodes(id, drawnCodes, seed).get('safe') ?? '';

  it('have their own codes: after the walk only the one of the second room opens', () => {
    expect(codeOf(attic)).not.toBe(codeOf(cellar));
    const open = (game: GameState, inRoom: Room, digits: string): GameState =>
      act(act(game, pair, 'p1', { t: 'action' }, inRoom), pair, 'p1', { t: 'keypad', digits }, inRoom);
    const game = gameAfterLobbyChange(null, pair, cellar, 0, seed);
    if (game === null) throw new Error('the game has not started');
    const atTheEnd = act(open(game, cellar, codeOf(cellar)), pair, 'p1', { t: 'action' }, cellar);
    const walk = startWalk(atTheEnd, pair, 'p1', onOneFloor(cellar, attic), 0);
    if (!walk.ok) throw new Error('refused');
    const inAttic = openAfterWalk(walk.state, pair, onOneFloor(cellar, attic), 0, 0);
    if (inAttic === null) throw new Error('the game has ended');
    expect(open(inAttic, attic, codeOf(cellar))).toMatchObject({ flags: [], wrongCodes: { p1: 1 } });
    expect(open(inAttic, attic, codeOf(attic)).flags).toEqual(['open']);
  });
});

describe('a player who is away when the next room opens', () => {
  const without = markAbsent(pair, 'p2', 6000);
  const away = gameAfterLobbyChange(over, without, first, 6000, 0);
  if (away === null) throw new Error('the game has ended');
  const next = opened(away, without, 9000);
  const back = joinLobby(without, { room: 'MROZ', name: '', seat: 'p2' });
  if (!back.ok) throw new Error('the seat is gone');

  it('has no elf on the floor, and returns with it to its starting tile there', () => {
    expect(next.tiles).toEqual({ strongman: second.startTiles.strongman });
    expect(next.absentTiles).toEqual({ tiny: second.startTiles.tiny });
    const game = gameAfterLobbyChange(next, back.state, second, 10_000, 0);
    expect(game?.tiles.tiny).toEqual(second.startTiles.tiny);
    expect(game?.earlierSeconds).toEqual([5]);
    expect(hostOf(back.state)?.id).toBe('p1');
  });

  it('returns next to that tile when somebody stands on it', () => {
    const taken: GameState = { ...next, tiles: { strongman: second.startTiles.tiny } };
    const { tiny } = gameAfterLobbyChange(taken, back.state, second, 10_000, 0)?.tiles ?? {};
    expect(tiny).toEqual({ x: 6, y: 2 });
  });
});

describe('the times of the finished rooms', () => {
  it('are rounded down one by one, and a break between rooms is in none of them', () => {
    const end = finished(started(pair, 1000), pair, first, 1000 + 161_999);
    const opening = 1000 + 161_999 + 5 * 60_000;
    const inSecond = opened(end, pair, opening);
    expect(inSecond).toMatchObject({ startedAt: opening, earlierSeconds: [161] });
    const secondEnd = finished(inSecond, pair, second, opening + 200_999);
    expect(secondEnd).toMatchObject({ completed: { durationMs: 200_999 }, earlierSeconds: [161] });
    expect(opened(secondEnd, pair, 999_999).earlierSeconds).toEqual([161, 200]);
  });

  it('have a room of 0 seconds, too', () => {
    expect(opened(finished(started(pair), pair, first, 999), pair, 2000).earlierSeconds).toEqual([0]);
  });
});

describe('the walk to the next room', () => {
  const since = 9000;
  function walking(game: GameState, lobby = pair, now = since): GameState {
    const result = startWalk(game, lobby, 'p1', adventure, now);
    if (!result.ok) throw new Error('refused');
    return result.state;
  }
  const walk = walking(over);

  it('starts in the finished room and changes nothing in it', () => {
    expect(walk).toEqual({ ...over, completed: { ...over.completed, walkingSince: since } });
    expect([null, started(pair), over, walk].map((game) => game !== null && isWalking(game))).toEqual([
      ...[false, false, false, true],
    ]);
  });

  it.each<[string, GameState | null, string | undefined]>([
    ['another player', over, 'p2'],
    ['an unknown player', over, 'p9'],
    ['a phone that has not joined', over, undefined],
    ['the host during a room', started(pair), 'p1'],
    ['the host without a game', null, 'p1'],
    ['the host during the walk', walk, 'p1'],
  ])('is not started by %s', (_case, game, id) => {
    expect(startWalk(game, pair, id, adventure, 9100)).toEqual(refused);
  });

  it('is not started after the last room', () => {
    expect(startWalk(over, pair, 'p1', onOneFloor(first), since)).toEqual(refused);
  });

  it('lasts 6 seconds, and then the next room opens', () => {
    expect(WALK_MS).toBe(6000);
    const at = (now: number) => openAfterWalk(walk, pair, adventure, now, WALK_MS);
    expect(at(since)).toBe(walk);
    expect(at(since + 5999)).toBe(walk);
    const next = at(since + 6000);
    expect(next).toMatchObject({ roomId: 'second', startedAt: since + 6000, completed: null });
    expect(next?.tiles).toEqual({ strongman: { x: 1, y: 3 }, tiny: { x: 6, y: 3 } });
    expect(openAfterWalk(next, pair, adventure, since + 12_000, WALK_MS)).toBe(next);
  });

  it('opens nothing without a game, during a room and while the result is shown', () => {
    expect(openAfterWalk(null, pair, adventure, 99_999, WALK_MS)).toBeNull();
    for (const game of [started(pair), over]) {
      expect(openAfterWalk(game, pair, adventure, 99_999, WALK_MS)).toBe(game);
    }
  });

  it('is in no time, and neither is the break before it', () => {
    const set = 5000 + 5 * 60_000;
    const opening = set + WALK_MS + 200;
    const inSecond = openAfterWalk(walking(over, pair, set), pair, adventure, opening, WALK_MS);
    if (inSecond === null) throw new Error('no game');
    expect(inSecond).toMatchObject({ startedAt: opening, earlierSeconds: [5] });
    expect(finished(inSecond, pair, second, opening + 2000)).toMatchObject({
      ...{ completed: { durationMs: 2000 }, earlierSeconds: [5] },
    });
  });

  it('brings a napping elf along: it returns to its starting tile in the new room or next to it', () => {
    const without = markAbsent(pair, 'p2', 9500);
    const away = gameAfterLobbyChange(walk, without, first, 9500, 0);
    const next = openAfterWalk(away, without, adventure, since + WALK_MS, WALK_MS);
    if (next === null) throw new Error('no game');
    expect(next.tiles).toEqual({ strongman: second.startTiles.strongman });
    expect(next.absentTiles).toEqual({ tiny: second.startTiles.tiny });
    const back = joinLobby(without, { room: 'MROZ', name: '', seat: 'p2' });
    if (!back.ok) throw new Error('the seat is gone');
    const tinyIn = (game: GameState) => gameAfterLobbyChange(game, back.state, second, 20_000, 0)?.tiles.tiny;
    expect(tinyIn(next)).toEqual(second.startTiles.tiny);
    expect(tinyIn({ ...next, tiles: { strongman: second.startTiles.tiny } })).toEqual({ x: 6, y: 2 });
  });

  it('ends also when nobody is connected: the room is open and waits', () => {
    const nobody = markAbsent(markAbsent(pair, 'p1', 9500), 'p2', 9500);
    const away = gameAfterLobbyChange(walk, nobody, first, 9500, 0);
    expect(openAfterWalk(away, nobody, adventure, since + WALK_MS, WALK_MS)).toMatchObject({
      ...{ roomId: 'second', tiles: {}, completed: null },
      absentTiles: { strongman: second.startTiles.strongman, tiny: second.startTiles.tiny },
    });
  });
});
