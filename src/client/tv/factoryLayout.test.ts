import { describe, expect, it } from 'vitest';
import adventure from '../../../content/adventure.json';
import type { TvMapView } from '../../shared/game/tvMap';
import type { Language } from '../../shared/i18n/language';
import { readFloors } from '../../shared/rooms/adventure';
import {
  GROUP,
  TICK_RADIUS,
  factoryLayout,
  groupPlaces,
  type Box,
  type FactoryLayout,
  type FactoryText,
} from './factoryLayout';
import { factoryView } from './factoryView';
import { GDD_FLOORS, mapOf, measured } from './testFactory';

const layoutOf = (roomCounts: readonly number[], language: Language, next = 1): FactoryLayout =>
  factoryLayout(factoryView(mapOf(roomCounts, next), language, '', ''), measured);

/** Where the text is drawn; a line is 1.25 of the size high. */
function boxOf({ text, size, x, centerY, centered }: FactoryText): Box {
  const [width, height] = [measured(text, size), size * 1.25];
  return { x: centered ? x - width / 2 : x, y: centerY - height / 2, width, height };
}

const isInside = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;
const isApart = (a: Box, b: Box): boolean =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

const SCREEN: Box = { x: 0, y: 0, width: 1280, height: 720 };

/** The rooms that can be played today, on the way to this one. */
const familyMap = (next: number): TvMapView => ({
  ...mapOf([], next),
  floors: readFloors(adventure).map(({ name, rooms }) => ({ name, rooms: rooms.map((room) => room.name) })),
});
const MAPS = [
  ['the ten rooms of the GDD', mapOf(GDD_FLOORS, 5)],
  ['the rooms of the family on the way to the second', familyMap(1)],
  ['the rooms of the family on the way to the stable', familyMap(2)],
  ['the rooms of the family on the way to the Boiler Room', familyMap(3)],
  ['the rooms of the family on the way to the Letter Sorting Room', familyMap(4)],
  ['the rooms of the family on the way to the Toy Workshop', familyMap(5)],
  ['the rooms of the family on the way to the Gingerbread Kitchen', familyMap(6)],
  ['the rooms of the family on the way to the Rune Library', familyMap(7)],
  ['the rooms of the family on the way to the Clock Tower', familyMap(8)],
  ['the rooms of the family on the way to the attic', familyMap(9)],
] as const;
const CASES = MAPS.flatMap(([name, map]) =>
  (['pl', 'en'] as const).map((language) => ({ name, map, language })),
);

describe.each(CASES)('$name in $language', ({ map, language }) => {
  const view = factoryView(map, language, '', '');
  const layout = factoryLayout(view, measured);
  const { rooms, floors, title, sentence } = layout;
  const texts = [title, sentence, ...floors.map(({ name }) => name), ...rooms.map(({ name }) => name)];

  it('have whole names of at least 24 px, each in its place', () => {
    expect(rooms.map(({ name }) => name.text)).toEqual(
      view.floors.flatMap((floor) => floor.rooms.map(({ name }) => name)),
    );
    expect(floors.map(({ name }) => name.text)).toEqual(view.floors.map(({ name }) => name));
    for (const { size } of texts) expect(size).toBeGreaterThanOrEqual(24);
    for (const { box, name } of rooms) expect(isInside(boxOf(name), box), name.text).toBe(true);
    for (const { box, name } of floors) {
      expect(boxOf(name).x + boxOf(name).width, name.text).toBeLessThan(box.x);
      expect(boxOf(name).y).toBeGreaterThanOrEqual(box.y);
      expect(boxOf(name).y + boxOf(name).height).toBeLessThanOrEqual(box.y + box.height);
    }
  });

  it('are on the screen, and no text covers another one or the factory', () => {
    const boxes = texts.map(boxOf);
    for (const box of [...boxes, layout.house]) expect(isInside(box, SCREEN)).toBe(true);
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1)) expect(isApart(a, b)).toBe(true);
    });
    for (const text of [title, sentence]) expect(isApart(boxOf(text), layout.house)).toBe(true);
    const [eaves, peak] = layout.roof;
    if (!eaves || !peak) throw new Error('no roof');
    const right = boxOf(title).x + boxOf(title).width;
    const roofY = eaves.y + ((peak.y - eaves.y) * (right - eaves.x)) / (peak.x - eaves.x);
    expect(boxOf(title).y + boxOf(title).height).toBeLessThan(roofY);
  });

  it.each([1, 2, 3, 4, 5, 6])('have place for %i elves with the arrow under every name', (count) => {
    const places = groupPlaces(count);
    expect(places).toHaveLength(count);
    for (const { name, box, feet, tick } of rooms) {
      const group: Box = {
        x: feet.x + Math.min(...places) - GROUP.halfElf,
        y: feet.y - GROUP.height,
        width: Math.max(...places) - Math.min(...places) + 2 * GROUP.halfElf,
        height: GROUP.height + GROUP.belowFeet,
      };
      expect(isInside(group, box)).toBe(true);
      expect(isApart(group, boxOf(name))).toBe(true);
      if (tick === null) continue;
      const circle = {
        ...{ x: tick.x - TICK_RADIUS, y: tick.y - TICK_RADIUS },
        ...{ width: 2 * TICK_RADIUS, height: 2 * TICK_RADIUS },
      };
      expect(isInside(circle, box)).toBe(true);
      expect(isApart(circle, boxOf(name))).toBe(true);
    }
  });
});

it('the map of the family has ten rooms on four floors, and none of their names is cut', () => {
  for (const language of ['pl', 'en'] as const) {
    const { rooms, floors } = factoryLayout(factoryView(familyMap(6), language, '', ''), measured);
    const names = rooms.map(({ name }) => name.text);
    expect([names.length, floors.length]).toEqual([10, 4]);
    expect(names[5]).toBe({ pl: 'Warsztat zabawek', en: 'Toy Workshop' }[language]);
    expect(names[6]).toBe({ pl: 'Piernikowa kuchnia', en: 'Gingerbread Kitchen' }[language]);
    expect(names[7]).toBe({ pl: 'Biblioteka run', en: 'Rune Library' }[language]);
    expect(names[8]).toBe({ pl: 'Wieża zegarowa', en: 'Clock Tower' }[language]);
    expect(names.filter((name) => name.includes('…'))).toEqual([]);
  }
});

describe('factoryLayout', () => {
  it('goes from left to right, on the next floor back, and so on', () => {
    const { rooms, floors } = layoutOf([3, 2, 3, 1], 'pl');
    const xs = rooms.map(({ feet }) => feet.x);
    expect(xs.slice(0, 3)).toEqual([...xs.slice(0, 3)].sort((a, b) => a - b));
    expect(xs.slice(3, 5)).toEqual([...xs.slice(3, 5)].sort((a, b) => b - a));
    expect(xs.slice(5, 8)).toEqual([...xs.slice(5, 8)].sort((a, b) => a - b));
    expect(rooms.map(({ floor }) => floor)).toEqual([0, 0, 0, 1, 1, 2, 2, 2, 3]);
    const tops = floors.map(({ box }) => box.y);
    expect(tops).toEqual([...tops].sort((a, b) => b - a));
  });

  it('has stairs at the end of every floor but the highest', () => {
    const { stairs, floors, rooms, slabs } = layoutOf(GDD_FLOORS, 'pl');
    expect(stairs.map((box) => (box.x > 640 ? 'right' : 'left'))).toEqual(['right', 'left', 'right']);
    stairs.forEach((box, f) => {
      const [lower, upper] = [floors[f], floors[f + 1]];
      const ceiling = slabs[f + 1];
      if (!lower || !upper || !ceiling) throw new Error('no floor');
      expect(box.y).toBe(upper.box.y);
      expect(box.y + box.height).toBe(lower.box.y + lower.box.height);
      for (const room of rooms) expect(isApart(box, room.box)).toBe(true);
      expect(isApart(box, ceiling)).toBe(true);
    });
    expect(layoutOf([3], 'pl').stairs).toEqual([]);
  });

  it('marks only the finished rooms with a tick', () => {
    const { rooms } = layoutOf(GDD_FLOORS, 'pl', 4);
    expect(rooms.map(({ tick }) => tick !== null)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => i < 4));
    expect(rooms.map(({ state }) => state).slice(2, 6)).toEqual(['finished', 'finished', 'next', 'later']);
  });

  it('puts everything in the same places in both languages', () => {
    const places = (language: Language): unknown => {
      const { rooms, stairs, slabs, roof, house } = layoutOf(GDD_FLOORS, language);
      return { rooms: rooms.map(({ box, feet, tick }) => ({ box, feet, tick })), stairs, slabs, roof, house };
    };
    expect(places('en')).toEqual(places('pl'));
  });

  it('cuts a name that is too long, and never makes it smaller than 24 px', () => {
    const long = { pl: 'Bardzo długa nazwa pokoju bez końca', en: 'x' };
    const map = { ...mapOf([2]), floors: [{ name: long, rooms: [long, long, long] }] };
    const { rooms, floors } = factoryLayout(factoryView(map, 'pl', '', ''), measured);
    for (const { box, name } of rooms) {
      expect(name).toMatchObject({ size: 24 });
      expect(name.text).toMatch(/^Bardzo.*…$/);
      expect(isInside(boxOf(name), box)).toBe(true);
    }
    for (const { box, name } of floors) expect(boxOf(name).x + boxOf(name).width).toBeLessThan(box.x);
  });
});
