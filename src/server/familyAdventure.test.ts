import { afterEach, describe, expect, it } from 'vitest';
import { Solver as BoilerSolver } from '../../content/rooms/testBoilerRoom';
import { Solver as WarehouseSolver } from '../../content/rooms/testParcelWarehouse';
import { Solver as StableSolver } from '../../content/rooms/testReindeerStable';
import { Solver as BedroomSolver } from '../../content/rooms/testSantasBedroom';
import { Play, RecordedPlay } from '../shared/game/testPlay';
import { TEST_ROOM_INFO } from '../shared/game/testTvInfo';
import { viewForTv } from '../shared/game/tvView';
import { ELF_IDS } from '../shared/lobby/elves';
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
  { name: { pl: 'Pierwsze piętro', en: 'First floor' }, rooms: [{ pl: 'Kotłownia', en: 'Boiler Room' }] },
  { name: { pl: 'Strych', en: 'Attic' }, rooms: [{ pl: 'Sypialnia Mikołaja', en: "Santa's Bedroom" }] },
];
const ROOMS = [
  { id: 'parcel-warehouse', Solver: WarehouseSolver },
  { id: 'reindeer-stable', Solver: StableSolver },
  { id: 'boiler-room', Solver: BoilerSolver },
  { id: 'santas-bedroom', Solver: BedroomSolver },
];

/** The items that the TV shows when the room opens. */
function itemsAtStart(id: string, level: Level) {
  const { room, game, lobby } = new Play(loadRoom(id, ROOMS_DIR, level), ELF_IDS);
  return viewForTv(game, lobby, room, TEST_ROOM_INFO).items;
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
      // The same level: these items are only on Easy, and the code below is the one of Easy.
      expect(opened.items).toEqual(itemsAtStart(id, 'easy'));
      expect(opened.items).not.toEqual(itemsAtStart(id, 'normal'));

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
