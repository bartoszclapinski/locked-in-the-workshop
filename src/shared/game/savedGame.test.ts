import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../lobby/elves';
import { markAbsent, type LobbyState } from '../lobby/lobby';
import { MAX_SEED } from '../rooms/drawnCodes';
import type { Room } from '../rooms/room';
import { placeOf } from '../rooms/adventure';
import { onOneFloor } from '../rooms/testAdventure';
import { codeIn } from '../rooms/testCodes';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { openAfterWalk, startWalk } from './nextRoom';
import { offerOf, playOn, readSavedGame, savedAfter, type SavedGame } from './savedGame';
import { finished, playing, room, text } from './testKeypadRoom';
import { viewForMap } from './tvMap';
import { TEST_ROOM_INFO } from './testTvInfo';
import { viewForTv } from './tvView';

/** Its code is different in every game. Only the length matters here, so no close-up shows the digits. */
function drawing(inFile: Room): Room {
  const objects = inFile.objects.map((object) => ({
    ...object,
    closeUps: object.closeUps.map((closeUp) => ({
      ...closeUp,
      keypad: { drawnCode: 'safe', flag: 'open', message: text },
    })),
  }));
  return { ...inFile, objects, drawnCodes: [{ name: 'safe', length: 4, without: [] }] };
}

const first = room('first', 8, 1);
const [second, third] = [drawing(room('second', 9, 3)), room('third', 10, 2)];
const adventure = onOneFloor(first, second, third);
const SEED = 2026;
const hard = (lobby: LobbyState): LobbyState => ({ ...lobby, level: 'hard' });
const pair = hard(playing('strongman', 'tiny'));

function started(lobby: LobbyState, seed = SEED): GameState {
  const game = gameAfterLobbyChange(null, lobby, first, 0, seed);
  if (game === null) throw new Error('the game has not started');
  return game;
}

/** What a new server reads of it, through the text of the file. */
function saved(game: GameState, lobby = pair, rooms = adventure): SavedGame {
  return readSavedGame(JSON.parse(JSON.stringify(savedAfter(game, lobby, rooms))), rooms);
}

const over = finished(started(pair), pair, first, 161_999);
const SAVED: SavedGame = {
  ...{ version: 1, room: 'MRÓZ', level: 'hard', seed: SEED, lastRoomId: 'first', seconds: [161] },
};

describe('a saved game', () => {
  it('saves no count of mistakes', () => {
    const save = savedAfter({ ...over, mistakes: 3 }, pair, adventure);
    expect(Object.keys(save ?? {})).toEqual(['version', 'room', 'level', 'seed', 'lastRoomId', 'seconds']);
  });

  it('is what the next room needs, and nothing about the players', () => {
    const save = savedAfter(over, pair, adventure);
    expect(save).toEqual(SAVED);
    expect(Object.keys(save ?? {})).toEqual(['version', 'room', 'level', 'seed', 'lastRoomId', 'seconds']);
    const raw = JSON.stringify(save);
    for (const { id, name, elf } of pair.players) {
      for (const personal of [id, name, elf]) expect(raw).not.toContain(personal);
    }
  });

  it('is there from the end of a room that is not the last one, also during the walk', () => {
    const walk = startWalk(over, pair, 'p1', adventure, 170_000);
    if (!walk.ok) throw new Error('refused');
    expect(savedAfter(walk.state, pair, adventure)).toEqual(SAVED);
    expect(savedAfter(started(pair), pair, adventure)).toBeNull();
  });

  it('is not there after the last room, and never in an adventure of one room', () => {
    expect(savedAfter({ ...over, roomId: 'third' }, pair, adventure)).toBeNull();
    expect(savedAfter(over, pair, onOneFloor(first))).toBeNull();
  });
});

const everyTile = Array.from({ length: 54 }, (_, i) => ({ x: i % 9, y: Math.floor(i / 9) }));

describe('the offer in the lobby', () => {
  it('has the name of the room that opens and the saved level, and plays on', () => {
    const nextRoom = { pl: 'Pokój second', en: 'Room second' };
    expect(offerOf(SAVED, adventure)).toEqual({ nextRoom, level: 'hard', playOn: true });
  });

  it('names a room that was added after the last finished one', () => {
    const { nextRoom } = offerOf(SAVED, onOneFloor(first, third, second));
    expect(nextRoom).toEqual({ pl: 'Pokój third', en: 'Room third' });
  });
});

describe('playing on', () => {
  it('opens the same room as the walk, with the same codes', () => {
    const walk = startWalk(over, pair, 'p1', adventure, 170_000);
    const walked = walk.ok ? openAfterWalk(walk.state, pair, adventure, 170_000, 0) : null;
    const game = playOn(saved(over), pair, adventure, 170_000);
    expect(game).toEqual(walked);
    expect(game).toMatchObject({ roomId: 'second', startedAt: 170_000, seed: SEED, earlierSeconds: [161] });
    expect(game.tiles).toEqual({ strongman: second.startTiles.strongman, tiny: second.startTiles.tiny });
    // The code of the seed opens it.
    expect(codeIn(second, SEED)).not.toBe(codeIn(second, 0));
    expect(finished(game, pair, second, 180_000, codeIn(second, SEED)).completed).not.toBeNull();
  });

  it('plays on with no mistakes', () => {
    expect(playOn(saved({ ...over, mistakes: 5 }), pair, adventure, 5000).mistakes).toBe(0);
  });

  it('is in the room with the next number', () => {
    const game = playOn(saved(over), pair, adventure, 5000);
    expect(placeOf(adventure, game.roomId)).toEqual({
      number: 2,
      name: { pl: 'Pokój second', en: 'Room second' },
    });
  });

  it('adds up the rounded times of before and after the break', () => {
    const game = playOn(saved(over), pair, adventure, 5000);
    const end = finished(game, pair, second, 5000 + 200_999, codeIn(second, SEED));
    expect(viewForTv(end, pair, second, { ...TEST_ROOM_INFO, hasNextRoom: true })).toMatchObject({
      seconds: 200,
      totalSeconds: 361,
    });
    expect(saved(end)).toEqual({ ...SAVED, lastRoomId: 'second', seconds: [161, 200] });
  });

  it.each([
    ['2', playing('keenEar', 'uvTorch')],
    ['6', playing(...[...ELF_IDS].reverse())],
  ])('works for %s other players with other elves', (_count, players) => {
    const lobby = hard(players);
    const elves = lobby.players.flatMap(({ elf }) => elf ?? []);
    // Everybody stands on the own starting tile, so only the Strongman can be next to the safe.
    const toSafe = {
      ...second,
      objects: second.objects.map((object) => ({ ...object, useFrom: everyTile })),
    };
    const rooms = onOneFloor(first, toSafe, third);
    const game = playOn(saved(over), lobby, rooms, 0);
    expect(game.tiles).toEqual(Object.fromEntries(elves.map((elf) => [elf, second.startTiles[elf]])));
    const end = finished(game, lobby, toSafe, 9000, codeIn(second, SEED));
    expect(saved(end, lobby, rooms)).toMatchObject({ lastRoomId: 'second', seconds: [161, 9] });
  });

  it('takes a player who is away along, as at every Start', () => {
    const without = markAbsent(pair, 'p2', 0);
    const game = playOn(saved(over), without, adventure, 0);
    expect(game.tiles).toEqual({ strongman: second.startTiles.strongman });
    expect(game.absentTiles).toEqual({ tiny: second.startTiles.tiny });
  });

  it('goes to a room that was added after the last finished one', () => {
    const save = savedAfter(over, pair, onOneFloor(first, third));
    const read = readSavedGame(JSON.parse(JSON.stringify(save)), adventure);
    expect(playOn(read, pair, adventure, 0).roomId).toBe('second');
  });

  it('lights all the rooms finished before the break on the map', () => {
    const end = finished(playOn(saved(over), pair, adventure, 0), pair, second, 1, codeIn(second, SEED));
    expect(viewForMap(end, pair, adventure).next).toBe(2);
  });
});

describe('reading a save', () => {
  const read = (data: unknown) => (): SavedGame => readSavedGame(data, adventure);
  const without = (field: string): object =>
    Object.fromEntries(Object.entries(SAVED).filter(([name]) => name !== field));

  it('drops a field that it does not know', () => {
    expect(read({ ...SAVED, name: 'Ola' })()).toEqual(SAVED);
  });

  it.each([0, MAX_SEED])('takes the seed %i', (seed) => {
    expect(read({ ...SAVED, seed })().seed).toBe(seed);
  });

  it('takes a room of 0 seconds, and another number of times than rooms', () => {
    expect(read({ ...SAVED, seconds: [0, 5, 7] })().seconds).toEqual([0, 5, 7]);
  });

  it.each([null, undefined, 5, 'text', [SAVED]])('refuses %j, which is not an object', (data) => {
    expect(read(data)).toThrow(/^it is not an object$/);
  });

  it.each<[string, string, unknown[]]>([
    ['version', 'it has another version of the format', [null, '1', 0, 2, {}]],
    ['room', 'room is wrong', [null, 5, '', ['MRÓZ']]],
    ['level', 'level is wrong', [null, 1, '', 'veryHard']],
    ['seed', 'seed is wrong', [null, '2026', -1, 1.5, MAX_SEED + 1, [2026]]],
    [
      'seconds',
      'seconds is wrong',
      [null, 161, {}, [], [1, -1], ['1'], [1.5], [null], [Number.MAX_SAFE_INTEGER + 1]],
    ],
    ['lastRoomId', 'lastRoomId is wrong', [null, 5, '', ['first']]],
  ])('refuses a wrong or missing %s without repeating it', (field, reason, values) => {
    const problem = new RegExp(`^${reason}$`);
    expect(read(without(field))).toThrow(problem);
    for (const value of values) expect(read({ ...SAVED, [field]: value })).toThrow(problem);
  });

  it('refuses a room that is not in the adventure, and one with nothing after it', () => {
    expect(read({ ...SAVED, lastRoomId: 'cellar' })).toThrow(
      /^the last finished room is not in the adventure$/,
    );
    expect(read({ ...SAVED, lastRoomId: 'third' })).toThrow(/^no room comes after it$/);
  });

  it('says the first problem', () => {
    expect(read({ version: 2 })).toThrow(/version/);
    expect(read({ ...SAVED, seed: -1, seconds: [] })).toThrow(/^seed is wrong$/);
  });
});
