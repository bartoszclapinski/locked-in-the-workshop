import { afterEach, describe, expect, it } from 'vitest';
import { Solver as BoilerSolver } from '../../content/rooms/testBoilerRoom';
import { Solver as TowerSolver } from '../../content/rooms/testClockTower';
import { Solver as KitchenSolver } from '../../content/rooms/testGingerbreadKitchen';
import { Solver as LetterSolver } from '../../content/rooms/testLetterSortingRoom';
import { Solver as WarehouseSolver } from '../../content/rooms/testParcelWarehouse';
import { Solver as StableSolver } from '../../content/rooms/testReindeerStable';
import { Solver as LibrarySolver } from '../../content/rooms/testRuneLibrary';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { Solver as ToySolver } from '../../content/rooms/testToyWorkshop';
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
      { pl: 'Warsztat zabawek', en: 'Toy Workshop' },
    ],
  },
  {
    name: { pl: 'Drugie piętro', en: 'Second floor' },
    rooms: [
      { pl: 'Piernikowa kuchnia', en: 'Gingerbread Kitchen' },
      { pl: 'Biblioteka run', en: 'Rune Library' },
      { pl: 'Wieża zegarowa', en: 'Clock Tower' },
    ],
  },
  { name: { pl: 'Strych', en: 'Attic' }, rooms: [{ pl: 'Sypialnia Mikołaja', en: "Santa's Bedroom" }] },
];
const ROOMS = [
  { id: 'parcel-warehouse', Solver: WarehouseSolver },
  { id: 'reindeer-stable', Solver: StableSolver },
  { id: 'boiler-room', Solver: BoilerSolver },
  { id: 'letter-sorting-room', Solver: LetterSolver },
  { id: 'toy-workshop', Solver: ToySolver },
  { id: 'gingerbread-kitchen', Solver: KitchenSolver },
  { id: 'rune-library', Solver: LibrarySolver },
  { id: 'clock-tower', Solver: TowerSolver },
  { id: 'santas-bedroom', Solver: BedroomSolver },
];
/** Rooms without items and plates: their first picture is the same on every level. */
const SAME_AT_START = ['toy-workshop', 'gingerbread-kitchen', 'rune-library', 'clock-tower'];

/** The items and the plates that the TV shows when the room opens with six elves. */
function startOf(id: string, level: Level) {
  const { room, game, lobby } = new Play(loadRoom(id, ROOMS_DIR, level), ELF_IDS);
  const { items, plates } = viewForTv(game, lobby, room, TEST_ROOM_INFO);
  return { items, plates };
}

/** Whether these steps, played on Easy, also complete the room on another level. */
function completes({ steps }: RecordedPlay, id: string, level: Level): boolean {
  const play = new Play(loadRoom(id, ROOMS_DIR, level), ELF_IDS, TEST_SEED);
  let now = 0;
  for (const { by, now: at } of steps) {
    play.wait(at - now);
    now = at;
    if (by) play.act(by.elf, by.action);
  }
  return play.game.completed !== null;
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
      // The same level: these items or plates are only on Easy. Four rooms have neither and open the same on every level,
      // but what completes a room on Easy, below, does not complete it on Normal.
      const seen = { items: opened.items, plates: opened.plates };
      expect(seen).toEqual(startOf(id, 'easy'));
      if (!SAME_AT_START.includes(id)) expect(seen).not.toEqual(startOf(id, 'normal'));

      const play = new RecordedPlay(room, ELF_IDS, TEST_SEED);
      new Solver(play).solve();
      expect(completes(play, id, 'easy'), id).toBe(true);
      expect(completes(play, id, 'normal'), id).toBe(false);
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

  it.each(LEVELS)('plays on in the Toy Workshop after the Letter Sorting Room, on %s', (level) => {
    const adventure = loadAdventures()[level];
    const saved = readSavedGame(savedAfterRoom('letter-sorting-room', level), adventure);
    expect(offerOf(saved, adventure).nextRoom).toEqual({ pl: 'Warsztat zabawek', en: 'Toy Workshop' });
    expect(playOn(saved, lobbyOf(level), adventure, 0).roomId).toBe('toy-workshop');
  });

  it.each(LEVELS)('plays on in the Gingerbread Kitchen after the Toy Workshop, on %s', (level) => {
    const adventure = loadAdventures()[level];
    const saved = readSavedGame(savedAfterRoom('toy-workshop', level), adventure);
    expect(offerOf(saved, adventure).nextRoom).toEqual({
      pl: 'Piernikowa kuchnia',
      en: 'Gingerbread Kitchen',
    });
    expect(playOn(saved, lobbyOf(level), adventure, 0).roomId).toBe('gingerbread-kitchen');
  });

  it.each(LEVELS)('plays on in the Rune Library after the Gingerbread Kitchen, on %s', (level) => {
    const adventure = loadAdventures()[level];
    const saved = readSavedGame(savedAfterRoom('gingerbread-kitchen', level), adventure);
    expect(offerOf(saved, adventure).nextRoom).toEqual({ pl: 'Biblioteka run', en: 'Rune Library' });
    expect(playOn(saved, lobbyOf(level), adventure, 0).roomId).toBe('rune-library');
  });

  it.each(LEVELS)('plays on in the Clock Tower after the Rune Library, on %s', (level) => {
    const adventure = loadAdventures()[level];
    const saved = readSavedGame(savedAfterRoom('rune-library', level), adventure);
    expect(offerOf(saved, adventure).nextRoom).toEqual({ pl: 'Wieża zegarowa', en: 'Clock Tower' });
    expect(playOn(saved, lobbyOf(level), adventure, 0).roomId).toBe('clock-tower');
  });

  it.each(LEVELS)("plays on in Santa's Bedroom after the Clock Tower, on %s", (level) => {
    const adventure = loadAdventures()[level];
    const saved = readSavedGame(savedAfterRoom('clock-tower', level), adventure);
    expect(offerOf(saved, adventure).nextRoom).toEqual({ pl: 'Sypialnia Mikołaja', en: "Santa's Bedroom" });
    expect(playOn(saved, lobbyOf(level), adventure, 0).roomId).toBe('santas-bedroom');
  });
});
