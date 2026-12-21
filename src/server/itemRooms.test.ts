import { describe, expect, it } from 'vitest';
import { DOUBLE_TAP_MS } from '../shared/game/doubleTap';
import { viewForPhone } from '../shared/game/phoneView';
import { itemsOutOfReach, placesOutOfReach, tilesCutOff } from '../shared/game/testFloor';
import { Play } from '../shared/game/testPlay';
import type { LocalizedText } from '../shared/i18n/localizedText';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import { roomNow } from '../shared/rooms/placedRoom';
import type { Room } from '../shared/rooms/room';
import { textsTooLong } from '../shared/rooms/testTexts';
import { loadAdventures } from './adventureFile';
import { ITEMS_ADVENTURE_DIR } from './testServer';

// The room of the test adventure with items, played by the real rules.

const adventures = loadAdventures(ITEMS_ADVENTURE_DIR);
const roomOn = (level: Level): Room => {
  const { rooms } = adventures[level];
  const [room] = rooms;
  if (!room || rooms.length > 1) throw new Error('not one room');
  return room;
};
const ROOMS = LEVELS.map((level) => ({ level, room: roomOn(level) }));

const objectOf = (room: Room, id: string) => {
  const found = room.objects.find((object) => object.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};
/** The items every place waits for, by the id of the object. */
const placesOf = ({ objects }: Room) =>
  Object.fromEntries(objects.flatMap(({ id, place }) => (place === null ? [] : [[id, place.items]])));

/** Presses Action after a check that the button says what it will do. */
function press(play: Play, elf: ElfId, button: string): void {
  play.wait(DOUBLE_TAP_MS);
  expect(viewForPhone(play.game, play.lobby, elf, play.room).action).toBe(button);
  play.act(elf, { t: 'action' });
}

const toastOf = (play: Play, elf: ElfId) => play.game.toasts[elf]?.text;

/** Walks to the item and picks it up. */
function fetch(play: Play, elf: ElfId, id: string): void {
  const item = play.room.items.find((one) => one.id === id);
  if (!item) throw new Error(`no ${id}`);
  play.walk(elf, item.tile);
  press(play, elf, 'pickUp');
  expect(play.game.items[id]).toEqual({ elf });
  const { carrying } = viewForPhone(play.game, play.lobby, elf, play.room);
  expect(carrying).toEqual({ name: item.name, label: item.label });
}

describe.each(ROOMS)('the test room with parcels on $level', ({ room }) => {
  it.each([2, 3, 4, 5, 6])('is completed by %i players', (count) => {
    const play = new Play(room, count);
    const elves = ELF_IDS.slice(0, count);
    const [first] = elves;
    if (!first) throw new Error('nobody plays');
    const tasks = Object.entries(placesOf(room)).flatMap(([place, items]) =>
      items.map((item) => ({ place, item })),
    );
    tasks.forEach(({ place, item }, i) => {
      expect(play.game.flags).not.toContain('doorOpen');
      const elf = elves[i % count] ?? first;
      fetch(play, elf, item);
      play.walk(elf, objectOf(room, place).useFrom);
      press(play, elf, 'putDown');
      expect(play.game.items[item]).toMatchObject({ object: place });
    });
    expect([...play.game.flags].sort()).toEqual(['beltFull', 'tableFull']);

    play.walk(first, objectOf(room, 'door').useFrom);
    press(play, first, 'use');
    expect(play.game.flags).toContain('doorOpen');
    expect(play.game.completed).toBeNull();
    press(play, first, 'use');
    expect(play.game.completed).not.toBeNull();
  });

  it('keeps the door closed before everything is in its place', () => {
    const play = new Play(room, 2);
    play.walk('strongman', objectOf(room, 'door').useFrom);
    press(play, 'strongman', 'use');
    expect(play.game.flags).toEqual([]);
    expect(toastOf(play, 'strongman')).toMatchObject({ en: 'First put everything in its place.' });
  });

  it('has a floor on which every elf can get everywhere, and nobody cuts it in two', () => {
    expect(itemsOutOfReach(room)).toEqual([]);
    expect(placesOutOfReach(room)).toEqual([]);
    expect(tilesCutOff(roomNow(room, { movedTiles: {}, flags: [], seed: 0 }))).toEqual([]);
  });

  it('has texts short enough for a small phone', () => {
    expect(textsTooLong(room)).toEqual([]);
  });
});

describe('the levels', () => {
  const TO_TABLE: LocalizedText = { pl: 'Nalepka: na stół', en: 'Label: to the table' };
  const TO_BELT: LocalizedText = { pl: 'Nalepka: na taśmę', en: 'Label: to the conveyor' };
  const NOWHERE: LocalizedText = { pl: 'Nalepka: pusta, donikąd', en: 'Label: empty, to nowhere' };

  it.each<[Level, Record<string, string[]>, Record<string, LocalizedText | null>]>([
    [
      'easy',
      { table: ['parcelA', 'presentRed'], conveyor: ['parcelB', 'presentGreen'] },
      { parcelA: TO_TABLE, parcelB: TO_BELT, presentRed: TO_TABLE, presentGreen: TO_BELT },
    ],
    [
      'normal',
      {
        table: ['parcelA', 'presentRed', 'presentBlue'],
        conveyor: ['parcelB', 'parcelC', 'presentGreen'],
      },
      {
        ...{ parcelA: TO_TABLE, parcelB: TO_BELT, parcelC: TO_BELT },
        ...{ presentRed: TO_TABLE, presentBlue: TO_TABLE, presentGreen: TO_BELT },
      },
    ],
    [
      'hard',
      {
        table: ['parcelA', 'presentRed', 'presentBlue'],
        conveyor: ['parcelB', 'parcelC', 'presentGreen'],
      },
      {
        ...{ parcelA: TO_TABLE, parcelB: TO_BELT, parcelC: TO_BELT },
        ...{ presentRed: TO_TABLE, presentBlue: TO_TABLE, presentGreen: null, decoy: NOWHERE },
      },
    ],
  ])('differ in the items, their labels and where they belong: %s', (level, places, labels) => {
    const room = roomOn(level);
    expect(placesOf(room)).toEqual(places);
    expect(Object.fromEntries(room.items.map(({ id, label }) => [id, label]))).toEqual(labels);
  });

  it('have their own message of the conveyor only on Hard', () => {
    const [easy, normal, hard] = LEVELS.map(
      (level) => objectOf(roomOn(level), 'conveyor').place?.wrongMessage,
    );
    expect(easy).toEqual(normal);
    expect(hard).not.toEqual(normal);
  });
});

describe('the decoy on Hard', () => {
  it('fits nowhere, and stays in the hands', () => {
    const room = roomOn('hard');
    const play = new Play(room, 2);
    fetch(play, 'handyman', 'decoy');
    for (const id of ['table', 'conveyor']) {
      const { place, useFrom } = objectOf(room, id);
      play.walk('handyman', useFrom);
      press(play, 'handyman', 'putDown');
      expect(toastOf(play, 'handyman')).toEqual(place?.wrongMessage);
      expect(play.game.items.decoy).toEqual({ elf: 'handyman' });
    }
    expect(play.game.flags).toEqual([]);
  });
});
