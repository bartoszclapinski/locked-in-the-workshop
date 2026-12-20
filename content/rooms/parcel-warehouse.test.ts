import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import type { GameState } from '../../src/shared/game/gameState';
import { DOUBLE_TAP_MS } from '../../src/shared/game/items';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import { Play } from '../../src/shared/game/testPlay';
import type { Tile } from '../../src/shared/grid/tile';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { neededPlates } from '../../src/shared/rooms/plates';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import { Solver } from './testParcelWarehouse';

// The Parcel Warehouse on every level, see the tables of spec 020. They are written by hand, so that a mistake in the
// room file cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('parcel-warehouse', ROOMS_DIR, level)]),
) as Record<Level, Room>;

const PLACES = ['table', 'shelf', 'belt'] as const;
type PlaceId = (typeof PLACES)[number];
const FULL: Record<PlaceId, string> = { table: 'tableFull', shelf: 'shelfFull', belt: 'beltFull' };
const ALL_FULL = Object.values(FULL);

/** What belongs where. */
const BELONGS: Record<Level, Record<PlaceId, string[]>> = {
  easy: { table: ['parcel1'], shelf: ['parcel3'], belt: ['parcel5', 'parcel6'] },
  normal: {
    ...{ table: ['parcel1', 'parcel2'], shelf: ['parcel3', 'parcel4'] },
    belt: ['parcel5', 'parcel6'],
  },
  hard: {
    ...{ table: ['parcel1', 'parcel2'], shelf: ['parcel3', 'parcel4', 'parcel7'] },
    belt: ['parcel5', 'parcel6', 'parcel8'],
  },
};
const RETURNS: Record<Level, string[]> = { easy: [], normal: [], hard: ['return1', 'return2'] };
const itemsOn = (level: Level): string[] => [...Object.values(BELONGS[level]).flat(), ...RETURNS[level]];

/** A tile from which only this object is in reach. */
const NEXT_TO = {
  table: { x: 6, y: 5 },
  shelf: { x: 4, y: 1 },
  belt: { x: 9, y: 8 },
  runes: { x: 0, y: 4 },
  crate: { x: 12, y: 3 },
  door: { x: 10, y: 0 },
} as const satisfies Record<string, Tile>;
type ObjectId = keyof typeof NEXT_TO;

/** A game in which the first elf stands next to the object. */
function at(level: Level, id: ObjectId, elves: readonly ElfId[], changes: Partial<GameState> = {}): Play {
  const play = new Play(ROOMS[level], elves, TEST_SEED);
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const tiles = { ...play.game.tiles, [elf]: NEXT_TO[id] };
  play.game = { ...play.game, ...changes, tiles };
  return play;
}

const viewOf = (play: Play, elf: ElfId): PhoneView => viewForPhone(play.game, play.lobby, elf, play.room);

/** The close-up on the phone of the first elf after the Magnifier. */
function look(level: Level, id: ObjectId, elves: readonly ElfId[], flags: string[] = []) {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = at(level, id, elves, { flags });
  play.act(elf, { t: 'inspect' });
  const { closeUp } = viewOf(play, elf);
  if (closeUp === null) throw new Error(`nothing to see at ${id}`);
  const { title, lines, digit, helper, keypad } = closeUp;
  const english = lines.map(({ text }) => text.en);
  return { title: title.pl, lines: lines.map(({ text }) => text.pl), english, digit, helper, keypad };
}

/** Where every item is once these places have everything that belongs there, except the items in `without`. */
function placed(level: Level, places: readonly PlaceId[], without: readonly string[] = []) {
  const spots = places.flatMap((object) =>
    BELONGS[level][object]
      .filter((id) => !without.includes(id))
      .map((id, nth) => [id, { object, nth }] as const),
  );
  return { ...new Play(ROOMS[level], 2).game.items, ...Object.fromEntries(spots) };
}

const others = (elf: ElfId): ElfId[] => ELF_IDS.filter((other) => other !== elf);

describe.each(LEVELS)('the floor of the warehouse on %s', (level) => {
  const room = ROOMS[level];

  it('has the size, the elves and the furniture of the spec', () => {
    expect(room).toMatchObject({ cols: 14, rows: 10, tileWidth: 72 });
    expect(Object.fromEntries(ELF_IDS.map((elf) => [elf, nameOf(room.startTiles[elf])]))).toEqual({
      ...{ strongman: '4,7', handyman: '5,7', tiny: '6,7' },
      ...{ uvTorch: '4,8', runeReader: '5,8', keenEar: '6,8' },
    });
    expect(
      room.objects.map(({ id, look, tiles, blocks }) => [id, look, tiles.map(nameOf).join(' '), blocks]),
    ).toEqual([
      ['tree', 'tree', '0,0', true],
      ['door', 'door', '10,0 11,0', false],
      ['runes', 'runeBoard', '0,4 0,5', false],
      ['shelf', 'shelf', '3,0 4,0 5,0', true],
      ['table', 'table', '6,4 7,4', true],
      ['belt', 'conveyor', '8,7 9,7 10,7 11,7', true],
      ['crate', 'crate', '12,2', true],
    ]);
  });

  it('never has two objects in reach of one tile', () => {
    const names = room.objects.flatMap(({ useFrom }) => useFrom.map(nameOf));
    expect(new Set(names).size).toBe(names.length);
  });

  it('has the items on their tiles, all with the same look and name', () => {
    const tiles: Record<string, string> = {
      ...{ parcel1: '2,2', parcel2: '12,8', parcel3: '9,4', parcel4: '1,8', parcel5: '5,2' },
      ...{ parcel6: '3,5', parcel7: '13,4', parcel8: '7,9', return1: '2,4', return2: '10,3' },
    };
    const expected = itemsOn(level).map((id) => [id, tiles[id]]);
    expect(room.items.map(({ id, tile }) => [id, nameOf(tile)]).sort()).toEqual(expected.sort());
    for (const { look, name } of room.items) {
      expect([look, name]).toEqual(['parcel', { pl: 'Brązowa paczka', en: 'Brown parcel' }]);
    }
  });

  it('has the plates of the spec for every number of elves', () => {
    const [power, ...more] = room.plates;
    if (!power) throw new Error('no plates');
    expect(more).toEqual([]);
    expect(power.tiles.map(nameOf)).toEqual(['2,7', '12,5', '8,2']);
    const numbers = { easy: [2, 2, 2, 2, 2], normal: [2, 2, 3, 3, 3], hard: [2, 2, 3, 3, 3] };
    expect([2, 3, 4, 5, 6].map((elves) => neededPlates(power, elves))).toEqual(numbers[level]);
    const ways = { easy: { holdSeconds: 2 }, normal: { holdSeconds: 3 }, hard: { sameTime: true } };
    expect(power.way).toEqual(ways[level]);
  });

  it('asks for as many digits as the spec says', () => {
    expect(codeIn(room)).toHaveLength({ easy: 3, normal: 4, hard: 5 }[level]);
  });
});

describe.each(LEVELS)('the parcels on %s', (level) => {
  const room = ROOMS[level];

  /** The rules as the texts of the room say them. */
  function placesFor(label: string): PlaceId[] {
    const [, kind, weight] = /^Nalepka: (?:(szkło|zwrot), )?(\d+) kg$/.exec(label) ?? [];
    if (weight === undefined) throw new Error(`not a label: ${label}`);
    const isGlass = kind === 'szkło';
    const isHeavy = Number(weight) > 20;
    if (kind === 'zwrot') return [];
    const fits = { table: isGlass, shelf: !isGlass && !isHeavy, belt: !isGlass && isHeavy };
    return PLACES.filter((place) => fits[place]);
  }

  it('have the labels of the spec in both languages', () => {
    const weights: Record<string, number> = {
      ...{ parcel1: 14, parcel2: 32, parcel3: 11, parcel4: 19, parcel5: 24, parcel6: 41 },
      ...{ parcel7: 17, parcel8: 28, return1: 13, return2: 36 },
    };
    for (const { id, label } of room.items) {
      const kg = `${weights[id]} kg`;
      const isGlass = ['parcel1', 'parcel2'].includes(id);
      const expected = id.startsWith('return')
        ? { pl: `Nalepka: zwrot, ${kg}`, en: `Label: return, ${kg}` }
        : isGlass
          ? { pl: `Nalepka: szkło, ${kg}`, en: `Label: glass, ${kg}` }
          : { pl: `Nalepka: ${kg}`, en: `Label says ${kg}` };
      expect(label, id).toEqual(expected);
    }
  });

  it('belong, by the rules in the texts, to exactly the place that waits for them', () => {
    const isHard = level === 'hard';
    const table = look(level, 'table', ['tiny', 'uvTorch']);
    expect(table.lines).toEqual(['Tu kładziemy tylko szkło.', 'Waga nie ma znaczenia.']);
    expect(table.english).toEqual(['Only glass goes here.', 'The weight does not matter.']);
    const runes = look(level, 'runes', ['runeReader', 'tiny']);
    const [onShelf, onShelfInEnglish] = [
      '„Na regał: do 20 kg, ale bez szkła.”',
      '“On the shelf: 20 kg or less, but no glass.”',
    ];
    expect(runes.lines).toEqual(isHard ? [onShelf, '„Zwroty zostają na podłodze.”'] : [onShelf]);
    expect(runes.english).toEqual(
      isHard ? [onShelfInEnglish, '“Returns stay on the floor.”'] : [onShelfInEnglish],
    );
    const belt = look(level, 'belt', ['uvTorch', 'tiny']);
    expect(belt.lines).toEqual(['Na boku taśmy świeci napis:', '„Więcej niż 20 kg. Bez szkła.”']);
    expect(belt.english).toEqual(['A sign glows on the side of the belt:', '“More than 20 kg. No glass.”']);

    const waiting = Object.fromEntries(
      room.objects.flatMap(({ id, place }) => (place === null ? [] : [[id, [...place.items]]])),
    );
    expect(waiting).toEqual(BELONGS[level]);
    for (const { id, label } of room.items) {
      const right = PLACES.filter((place) => BELONGS[level][place].includes(id));
      expect(placesFor(label?.pl ?? ''), id).toEqual(right);
      expect(right, id).toHaveLength(RETURNS[level].includes(id) ? 0 : 1);
    }
  });

  it('stay in the hands at a wrong place that is not full, with its message', () => {
    const messages: Record<PlaceId, string> = {
      table: 'Ta paczka nie jest ze szkła. Nie na stół.',
      shelf: 'Regał tego nie przyjmie. Co mówią runy?',
      belt: 'Taśma się cofa. Coś jest napisane na jej boku.',
    };
    const onHard = 'Ta paczka tu nie pasuje.';
    let tried = 0;
    for (const place of PLACES) {
      for (const id of itemsOn(level).filter((item) => !BELONGS[level][place].includes(item))) {
        const start = new Play(room, 2).game.items;
        const items = { ...start, [id]: { elf: 'tiny' } } as const;
        const play = at(level, place, ['tiny', 'keenEar'], { items });
        play.act('tiny', { t: 'action' });
        expect(play.game.items, `${id} at ${place}`).toEqual(items);
        expect(play.game.toasts.tiny?.text).toMatchObject({
          pl: level === 'hard' ? onHard : messages[place],
        });
        expect(play.game.flags).toEqual([]);
        tried++;
      }
    }
    expect(tried).toBe(2 * itemsOn(level).length + RETURNS[level].length);
  });

  it('go on the floor at a place that is already full', () => {
    for (const place of PLACES) {
      const wrong = itemsOn(level).find((id) => !BELONGS[level][place].includes(id));
      if (wrong === undefined) throw new Error('no wrong item');
      const items = { ...placed(level, [place]), [wrong]: { elf: 'tiny' } } as const;
      const play = at(level, place, ['tiny', 'keenEar'], { items, flags: [FULL[place]] });
      play.act('tiny', { t: 'action' });
      expect(play.game.items, place).toEqual({ ...items, [wrong]: { tile: NEXT_TO[place] } });
    }
  });

  it('make a place full one by one, and only the last one brings its message', () => {
    const messages: Record<PlaceId, string> = {
      table: 'Stół jest pełny. Coś na nim cicho tyka…',
      shelf: 'Regał jest pełny. Coś spadło za deski.',
      belt: 'Taśma pełna. Drukarka zgrzytnęła i stanęła.',
    };
    for (const place of PLACES) {
      const play = at(level, place, ['tiny', 'keenEar']);
      const ids = BELONGS[level][place];
      ids.forEach((id, i) => {
        play.wait(DOUBLE_TAP_MS);
        play.game = { ...play.game, items: { ...play.game.items, [id]: { elf: 'tiny' } } };
        play.act('tiny', { t: 'action' });
        const isLast = i === ids.length - 1;
        expect(play.game.flags, id).toEqual(isLast ? [FULL[place]] : []);
        const { text } = play.game.toasts.tiny ?? {};
        if (isLast) expect(text).toMatchObject({ pl: messages[place] });
        else expect(text).toBe('itFits');
      });
    }
  });
});

/** Who finds the digit of a full place, and at which place of the code it is. */
const DIGITS = {
  table: { elf: 'keenEar', place: 1 },
  shelf: { elf: 'tiny', place: 2 },
  belt: { elf: 'handyman', place: 3 },
} as const satisfies Record<PlaceId, object>;

const IN_EVERY_PLACE = LEVELS.flatMap((level) => PLACES.map((place) => ({ level, place })));

describe.each(IN_EVERY_PLACE)('the digit of the $place on $level', ({ level, place }) => {
  const { elf, place: number } = DIGITS[place];
  const code = codeIn(ROOMS[level]);
  const digit = { value: Number(code[number - 1]), place: number, of: code.length };

  it('is seen by nobody before the place is full', () => {
    const flagSets = [[], ALL_FULL.filter((flag) => flag !== FULL[place])];
    for (const flags of flagSets) {
      for (const first of ELF_IDS) {
        for (const second of others(first)) {
          expect(look(level, place, [first, second], flags).digit, `${first}, ${second}`).toBeNull();
        }
      }
    }
  });

  it('comes exactly with the last parcel', () => {
    const last = BELONGS[level][place].at(-1);
    if (last === undefined) throw new Error('no parcels');
    const items = { ...placed(level, [place], [last]), [last]: { elf } } as const;
    const play = at(level, place, [elf, others(elf)[0] ?? 'tiny'], { items });
    play.act(elf, { t: 'inspect' });
    expect(viewOf(play, elf).closeUp?.digit).toBeNull();
    play.act(elf, { t: 'action' });
    expect(play.game.flags).toEqual([FULL[place]]);
    expect(viewOf(play, elf).closeUp?.digit).toEqual(digit);
  });

  it('is seen only by the elf with the skill, or by everybody when this elf does not play', () => {
    const flags = [FULL[place]];
    expect(look(level, place, [elf, ...others(elf)], flags).digit).toEqual(digit);
    for (const other of others(elf)) {
      const all = [other, ...others(other)];
      const seen = look(level, place, all, flags);
      expect(seen.digit, other).toBeNull();
      expect(seen.helper, other).toBe(level === 'hard' ? null : elf);
      const without = all.filter((one) => one !== elf);
      expect(look(level, place, without, flags).digit, `${other} without ${elf}`).toEqual(digit);
    }
  });
});

describe.each(LEVELS)('the knowledge of the elves on %s', (level) => {
  const isHard = level === 'hard';

  it.each<[ObjectId, ElfId | null, string[], string, string]>([
    ['table', null, [], 'Kartka na kocu', 'Kartka na kocu'],
    ['table', 'keenEar', ['tableFull'], 'Słyszysz tykanie', 'Coś tyka'],
    ['shelf', null, [], 'Wysoki regał', 'Wysoki regał'],
    ['shelf', 'tiny', ['shelfFull'], 'Za regałem', 'Za wąsko'],
    ['belt', 'uvTorch', [], 'Latarka UV', 'Taśma do sań'],
    ['belt', 'handyman', ['beltFull'], 'Naprawiona drukarka', 'Drukarka się zacięła'],
    ['runes', 'runeReader', [], 'Runy elfów', 'Dziwne znaki'],
    ['crate', 'strongman', [], 'Pod wiekiem', 'Ani drgnie'],
    ['door', null, [], 'Ciemny zamek', 'Ciemny zamek'],
    ['door', null, ['powerOn'], 'Zamek', 'Zamek'],
    ['door', null, ['powerOn', 'doorOpen'], 'Drzwi otwarte', 'Drzwi otwarte'],
  ])('at the %s belongs to %s with the flags %j', (id, skilled, flags, forSkilled, forOthers) => {
    for (const elf of ELF_IDS) {
      const seen = look(level, id, [elf, ...others(elf)], flags);
      expect(seen.title, elf).toBe(elf === skilled ? forSkilled : forOthers);
      const needsHelp = skilled !== null && elf !== skilled && !isHard;
      expect(seen.helper, elf).toBe(needsHelp ? skilled : null);
    }
  });

  it('has in the crate a digit, or on Easy a note with both rules of weight', () => {
    const { lines, english, digit } = look(level, 'crate', ['strongman', 'tiny']);
    if (level === 'easy') {
      expect(digit).toBeNull();
      const note = 'Ściąga magazyniera:|Do 20 kg: regał.|Więcej niż 20 kg: taśma.|Szkło: zawsze stół.';
      expect(lines.join('|')).toBe(note);
      expect(english.slice(1, 3)).toEqual(['20 kg or less: shelf.', 'More than 20 kg: belt.']);
    } else {
      const code = codeIn(ROOMS[level]);
      expect(digit).toEqual({ value: Number(code[3]), place: 4, of: code.length });
      expect(lines).toEqual(['Na spodzie ktoś napisał cyfrę']);
    }
  });

  it('has in the runes the last digit only on Hard, and only after the last parcel', () => {
    const code = codeIn(ROOMS[level]);
    for (const missing of ALL_FULL) {
      const flags = ALL_FULL.filter((flag) => flag !== missing);
      const seen = look(level, 'runes', ['runeReader', 'tiny'], flags);
      expect([seen.title, seen.digit], missing).toEqual(['Runy elfów', null]);
    }
    const seen = look(level, 'runes', ['runeReader', 'tiny'], ALL_FULL);
    expect(seen.title).toBe(isHard ? 'Runy się zmieniły' : 'Runy elfów');
    expect(seen.digit).toEqual(isHard ? { value: Number(code[4]), place: 5, of: 5 } : null);
    expect(look(level, 'runes', ['tiny', 'runeReader'], ALL_FULL).title).toBe('Dziwne znaki');
  });
});

describe('the texts on Hard', () => {
  it('never name an elf or a color, and have no picture of an elf', () => {
    const elves = [
      ...['siłacz', 'złota rączk', 'mały', 'latark', 'tłumacz', 'słuch'],
      ...['strongman', 'handyman', 'tiny', 'uv', 'rune reader', 'keen ear'],
    ];
    const colors = [
      ...['czerwon', 'pomarańcz', 'żółt', 'zielon', 'niebiesk', 'fiolet'],
      ...['red', 'orange', 'yellow', 'green', 'blue', 'purple'],
    ];
    const named = (level: Level): string[] =>
      ROOMS[level].objects.flatMap(({ closeUps }) =>
        closeUps
          .filter(({ conditions }) => !conditions.some(({ type }) => type === 'skill'))
          .flatMap(({ title, lines }) => [title, ...lines.map(({ text }) => text)])
          .flatMap(({ pl, en }) => [pl, en])
          .filter((text) =>
            [...elves, ...colors].some((word) => new RegExp(`(?<!\\p{L})${word}`, 'iu').test(text)),
          ),
      );
    expect(named('hard')).toEqual([]);
    expect(named('normal').length).toBeGreaterThan(10);
    const helpers = ROOMS.hard.objects.flatMap(({ closeUps }) => closeUps.map(({ helper }) => helper));
    expect(new Set(helpers)).toEqual(new Set([null]));
  });
});

describe.each(LEVELS)('the door on %s', (level) => {
  const room = ROOMS[level];
  const code = codeIn(room);
  const PAIR = ['tiny', 'keenEar'] as const;

  it('has no keypad without the power, and says what is missing', () => {
    for (const tile of [
      { x: 10, y: 0 },
      { x: 11, y: 0 },
    ]) {
      const play = at(level, 'door', PAIR, { flags: ALL_FULL });
      play.game = { ...play.game, tiles: { ...play.game.tiles, tiny: tile } };
      play.act('tiny', { t: 'action' });
      expect(play.game.toasts.tiny?.text).toMatchObject({ pl: 'Zamek nie ma prądu.' });
      expect(viewOf(play, 'tiny').closeUp).toBeNull();
      play.act('tiny', { t: 'inspect' });
      const { closeUp } = viewOf(play, 'tiny');
      expect(closeUp).toMatchObject({ title: { pl: 'Ciemny zamek' }, keypad: null });
      expect(closeUp?.lines[0]?.text.pl).toContain('Zamek nie ma prądu.');
      play.act('tiny', { t: 'keypad', digits: code });
      expect(play.game.flags).toEqual(ALL_FULL);
    }
  });

  it.each(['action', 'inspect'] as const)('opens the keypad with %s when there is power', (t) => {
    const play = at(level, 'door', PAIR, { flags: ['powerOn'] });
    play.act('tiny', { t });
    expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 0 });
  });

  /** The elves step on the plates, so the power comes from them and not from a flag set by the test. */
  function withPower(): Play {
    const play = new Play(room, PAIR, TEST_SEED);
    const [first, second] = room.plates[0]?.tiles ?? [];
    if (!first || !second) throw new Error('no plates');
    play.game = { ...play.game, tiles: { tiny: { x: 2, y: 6 }, keenEar: { x: 12, y: 4 } } };
    for (const elf of PAIR) play.act(elf, { t: 'move', dir: 'sw' });
    expect(play.game.tiles).toEqual({ tiny: first, keenEar: second });
    play.wait({ easy: 2000, normal: 3000, hard: 0 }[level] - 1);
    if (level !== 'hard') expect(play.game.flags).toEqual([]);
    play.wait(1);
    expect(play.game.flags).toEqual(['powerOn']);
    for (const elf of PAIR) {
      expect(play.game.toasts[elf]?.text).toMatchObject({ pl: 'Jest prąd! Zamek w drzwiach działa.' });
    }
    return play;
  }

  it.each([false, true])('opens with the right code before the parcels, carrying one: %s', (isCarrying) => {
    const play = withPower();
    if (isCarrying) {
      play.walk('tiny', { x: 2, y: 2 });
      play.act('tiny', { t: 'action' });
      expect(play.game.items.parcel1).toEqual({ elf: 'tiny' });
    }
    play.walk('tiny', NEXT_TO.door);
    play.wait(DOUBLE_TAP_MS);
    play.act('tiny', { t: 'action' });
    const wrong = [...code].reverse().join('');
    play.act('tiny', { t: 'keypad', digits: wrong });
    expect(viewOf(play, 'tiny').closeUp?.keypad?.wrongCodes).toBe(1);
    play.act('tiny', { t: 'keypad', digits: code });
    expect(play.game.toasts.tiny?.text).toMatchObject({ pl: 'Klik! Drzwi otwarte.' });
    expect(viewOf(play, 'tiny').closeUp).toMatchObject({ open: true, title: { pl: 'Drzwi otwarte' } });
    play.act('tiny', { t: 'closePanel' });
    play.act('tiny', { t: 'action' });
    expect(play.game.completed?.title).toEqual({ pl: 'Magazyn otwarty!', en: 'The warehouse is open!' });
  });
});

const SEEDS = [1, 2, 3, 4, 5];
const COUNTS = [2, 3, 4, 5, 6];
/** Every choice of 2 to 6 elves. */
const CHOICES = ELF_IDS.reduce<ElfId[][]>(
  (all, elf) => all.flatMap((some) => [some, [...some, elf]]),
  [[]],
).filter(({ length }) => length >= 2);

describe.each(LEVELS)('the whole warehouse on %s', (level) => {
  const room = ROOMS[level];
  const started = (elves: number | readonly ElfId[], seed = TEST_SEED) =>
    new Solver(new Play(room, elves, seed));
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title, message).toEqual({
      pl: 'Magazyn otwarty!',
      en: 'The warehouse is open!',
    });
  };

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i',
    (count, seed) => {
      const solver = started(count, seed);
      solver.solve();
      expectCompleted(solver);
      const { items } = solver.play.game;
      const onFloor = Object.keys(items).filter((id) => 'tile' in (items[id] ?? {}));
      expect(onFloor.sort()).toEqual(RETURNS[level]);
    },
  );

  it('is completed by every choice of elves', () => {
    expect(CHOICES).toHaveLength(57);
    for (const elves of CHOICES) {
      const solver = started(elves);
      solver.solve();
      expectCompleted(solver, elves.join());
    }
  });

  it.each([
    [['parcels', 'crate', 'power']],
    [['parcels', 'power', 'crate']],
    [['crate', 'parcels', 'power']],
    [['crate', 'power', 'parcels']],
    [['power', 'parcels', 'crate']],
    [['power', 'crate', 'parcels']],
  ] as const)('is completed in the order %j', (order) => {
    for (const count of [2, 6]) {
      const solver = started(count);
      solver.solve(order);
      expectCompleted(solver);
    }
  });

  it.each(ELF_IDS)('is completed by the others when %s disappears with a parcel', (elf) => {
    const solver = started(ELF_IDS);
    solver.pickUp(elf, { x: 5, y: 2 });
    expect(solver.play.game.items.parcel5).toEqual({ elf });
    solver.play.lose(elf);
    expect(solver.play.game.items.parcel5).toEqual({ tile: { x: 5, y: 2 } });
    solver.solve();
    expectCompleted(solver);
  });

  it('is completed by the others when a player disappears on a plate with a parcel', () => {
    const solver = started(['strongman', 'tiny', 'uvTorch', 'keenEar']);
    const { play } = solver;
    const plate = { x: 2, y: 7 };
    solver.pickUp('tiny', { x: 3, y: 5 });
    expect(play.game.items.parcel6).toEqual({ elf: 'tiny' });
    play.walk('tiny', plate);
    play.lose('tiny');
    const spot = play.game.items.parcel6;
    if (!spot || !('tile' in spot)) throw new Error('the parcel is not on the floor');
    // On a tile next to the plate, where it can be picked up.
    expect(Math.abs(spot.tile.x - plate.x) + Math.abs(spot.tile.y - plate.y)).toBe(1);
    solver.solve();
    expectCompleted(solver);
  });

  it('is completed by the others when a player disappears on a plate', () => {
    const solver = started(['strongman', 'tiny', 'uvTorch', 'keenEar']);
    const { play } = solver;
    play.walk('tiny', { x: 2, y: 7 });
    expect(play.game.plates.power?.steps.filter((step) => step !== null)).toHaveLength(1);
    play.lose('tiny');
    expect(play.game.plates).toEqual({});
    solver.solve();
    expectCompleted(solver);
  });

  it('is completed by the others when a player disappears at the keypad', () => {
    const solver = started(['strongman', 'handyman', 'runeReader']);
    const { play } = solver;
    solver.do('power');
    play.walk('handyman', NEXT_TO.door);
    play.wait(DOUBLE_TAP_MS);
    play.act('handyman', { t: 'action' });
    expect(solver.view('handyman').closeUp?.keypad).not.toBeNull();
    play.lose('handyman');
    solver.do('crate');
    solver.do('parcels');
    solver.leave();
    expectCompleted(solver);
  });
});
