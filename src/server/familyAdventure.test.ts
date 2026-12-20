import { afterEach, describe, expect, it } from 'vitest';
import { Solver as BoilerSolver } from '../../content/rooms/testBoilerRoom';
import { Solver as LetterSolver } from '../../content/rooms/testLetterSortingRoom';
import { Solver as WarehouseSolver } from '../../content/rooms/testParcelWarehouse';
import { Solver as StableSolver } from '../../content/rooms/testReindeerStable';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { offerOf, playOn, readSavedGame, type SavedGame } from '../shared/game/savedGame';
import { Play, RecordedPlay } from '../shared/game/testPlay';
import { TEST_ROOM_INFO } from '../shared/game/testTvInfo';
import { viewForTv } from '../shared/game/tvView';
import { ELF_IDS } from '../shared/lobby/elves';
import type { LobbyState } from '../shared/lobby/lobby';
import { LEVELS, type Level } from '../shared/lobby/level';
import { placeOf } from '../shared/rooms/adventure';
import { TEST_SEED } from '../shared/rooms/testCodes';
import { loadAdventures } from './adventureFile';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { FamilyGame } from './testFamily';
import { receiveMap, send } from './testPlayers';
import { closeAll } from './testServer';

// The whole adventure of the family as it is in `content/`, over real connections. A new room belongs here.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const FLOORS = [
  {
    name: { pl: 'Parter', en: 'Ground floor' },
    rooms: [
      { pl: 'Pakowalnia', en: 'Packing Room' },
      { pl: 'Magazyn paczek', en: 'Parcel Warehouse' },
      { pl: 'Stajnia reniferów', en: 'Reindeer Stable' },
    ],
  },
  {
    name: { pl: 'Pierwsze piętro', en: 'First floor' },
    rooms: [
      { pl: 'Kotłownia', en: 'Boiler Room' },
      { pl: 'Sortownia listów', en: 'Letter Sorting Room' },
    ],
  },
  { name: { pl: 'Strych', en: 'Attic' }, rooms: [{ pl: 'Sypialnia Mikołaja', en: "Santa's Bedroom" }] },
];
const ROOMS = [
  { id: 'parcel-warehouse', Solver: WarehouseSolver },
  { id: 'reindeer-stable', Solver: StableSolver },
  { id: 'boiler-room', Solver: BoilerSolver },
  { id: 'letter-sorting-room', Solver: LetterSolver },
  { id: 'santas-bedroom', Solver: BedroomSolver },
];

/** The items and the plates that the TV shows when the room opens with six elves. */
function startOf(id: string, level: Level) {
  const { room, game, lobby } = new Play(loadRoom(id, ROOMS_DIR, level), ELF_IDS);
  const { items, plates } = viewForTv(game, lobby, room, TEST_ROOM_INFO);
  return { items, plates };
}

describe('the adventure of the family', () => {
  it('goes through all its rooms with the same elves on the same level, and ends in the last one', async () => {
    const family = await FamilyGame.start(running, loadAdventures(), 'easy');
    const { tv, phones, host } = family;
    let end = await family.leavePackingRoom();
    let total = end.seconds;

    for (const [i, { id, Solver }] of ROOMS.entries()) {
      expect(end).toMatchObject({ hasNextRoom: true, ending: null });
      const frames = family.frames();
      send(host, { t: 'nextRoom' });
      expect(await receiveMap(tv)).toMatchObject({
        ...{ next: i + 1, floors: FLOORS },
        players: ELF_IDS.map((elf) => ({ elf, connected: true })),
      });

      const room = loadRoom(id, ROOMS_DIR, 'easy');
      const opened = await family.nextRoom();
      expect(opened.room.id).toBe(id);
      expect(opened.players.map(({ name, elf, tile }) => [name, elf, tile])).toEqual(
        ELF_IDS.map((elf) => [elf, elf, room.startTiles[elf]]),
      );
      // The same level: these items or plates are only on Easy, and the code below is the one of Easy.
      const seen = { items: opened.items, plates: opened.plates };
      expect(seen).toEqual(startOf(id, 'easy'));
      expect(seen).not.toEqual(startOf(id, 'normal'));

      const play = new RecordedPlay(room, ELF_IDS, TEST_SEED);
      new Solver(play).solve();
      await family.replay(frames, play);
      end = await family.roomDone();
      await family.everyPhone('done');
      total += end.seconds;
      expect(end.totalSeconds).toBe(total);
    }

    expect(end).toMatchObject({ hasNextRoom: false, title: { pl: 'Mikołaj wstał!' } });
    expect(end.ending).toHaveLength(3);
    expect(phones.size).toBe(6);
  }, 120_000);
});

describe('the decorations of the family', () => {
  it.each(LEVELS)('are only on the conveyor and the table of the Packing Room, on %s', (level) => {
    const decorated = loadAdventures()[level].rooms.flatMap(({ id, objects }) =>
      objects.flatMap((object) => (object.decor === undefined ? [] : [[id, object.id, object.decor]])),
    );
    expect(decorated).toEqual([
      ['packing-room-v1', 'conveyor', 'presents'],
      ['packing-room-v1', 'table', 'noteAndCandle'],
    ]);
  });
});

describe('the places of the rooms of the family', () => {
  it.each(LEVELS)('give every room its number and both names, on %s', (level) => {
    const adventure = loadAdventures()[level];
    const places = adventure.rooms.map(({ id }) => placeOf(adventure, id));
    expect(places).toEqual(FLOORS.flatMap(({ rooms }) => rooms).map((name, i) => ({ number: i + 1, name })));
  });
});

describe('a saved game of the family', () => {
  const lobbyOf = (level: Level): LobbyState => ({
    ...new Play(loadRoom('packing-room-v1', ROOMS_DIR, level), 2).lobby,
    level,
  });
  const savedAfterRoom = (lastRoomId: string, level: Level): SavedGame => ({
    ...{ version: 1, room: 'MRÓZ', level, seed: TEST_SEED, lastRoomId, seconds: [60, 60, 60, 60, 60] },
  });

  it.each(LEVELS)('plays on in the Letter Sorting Room after the Boiler Room, on %s', (level) => {
    const adventure = loadAdventures()[level];
    const saved = readSavedGame(savedAfterRoom('boiler-room', level), adventure);
    expect(offerOf(saved, adventure).nextRoom).toEqual({ pl: 'Sortownia listów', en: 'Letter Sorting Room' });
    expect(playOn(saved, lobbyOf(level), adventure, 0).roomId).toBe('letter-sorting-room');
  });

  it.each(LEVELS)("plays on in Santa's Bedroom after the Letter Sorting Room, on %s", (level) => {
    const adventure = loadAdventures()[level];
    const saved = readSavedGame(savedAfterRoom('letter-sorting-room', level), adventure);
    expect(offerOf(saved, adventure).nextRoom).toEqual({ pl: 'Sypialnia Mikołaja', en: "Santa's Bedroom" });
    expect(playOn(saved, lobbyOf(level), adventure, 0).roomId).toBe('santas-bedroom');
  });
});
