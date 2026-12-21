import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { isFree } from '../../src/shared/game/floor';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { SAME_TIME_MS } from '../../src/shared/game/plates';
import { nameOf } from '../../src/shared/game/testFloor';
import { Play } from '../../src/shared/game/testPlay';
import { DIRECTIONS, neighbour, type Direction } from '../../src/shared/grid/direction';
import type { Tile } from '../../src/shared/grid/tile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import { neededPlates } from '../../src/shared/rooms/plates';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import { CLUE_MEANINGS, Solver, seenDrawers } from './testLetterSortingRoom';

// The Letter Sorting Room on every level, see the tables of spec 028. They are written by hand, so that a mistake in
// the room file cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('letter-sorting-room', ROOMS_DIR, level)]),
) as Record<Level, Room>;

const DRAWERS = ['star', 'bell', 'heart', 'moon', 'mitten', 'snowflake', 'sun', 'drop'] as const;
type Drawer = (typeof DRAWERS)[number];
/** The wall of each drawer and its place in the row, from the end next to the corner. */
const ROW_OF: Record<Drawer, { row: 'door' | 'runes'; place: number }> = {
  ...{ star: { row: 'door', place: 0 }, bell: { row: 'door', place: 1 } },
  ...{ heart: { row: 'door', place: 2 }, moon: { row: 'door', place: 3 } },
  ...{ mitten: { row: 'runes', place: 0 }, snowflake: { row: 'runes', place: 1 } },
  ...{ sun: { row: 'runes', place: 2 }, drop: { row: 'runes', place: 3 } },
};

const ON = ['machineOn'];
const FOUND = ['letterFound'];
const BOTH = ['machineOn', 'letterFound'];
const DOOR_OPEN = [...BOTH, 'doorOpen'];

/** A tile from which only this object is in reach. */
const NEXT_TO = {
  door: { x: 10, y: 0 },
  runes: { x: 0, y: 2 },
  star: { x: 2, y: 1 },
  bell: { x: 3, y: 1 },
  heart: { x: 4, y: 1 },
  moon: { x: 5, y: 1 },
  mitten: { x: 1, y: 4 },
  snowflake: { x: 1, y: 5 },
  sun: { x: 1, y: 6 },
  drop: { x: 1, y: 7 },
  machine: { x: 3, y: 4 },
  tree: { x: 12, y: 2 },
  table: { x: 11, y: 6 },
  chute: { x: 13, y: 9 },
  crate: { x: 6, y: 8 },
} as const satisfies Record<string, Tile>;
type ObjectId = keyof typeof NEXT_TO;

/** A game in which the first elf stands next to the object. */
function at(level: Level, id: ObjectId, elves: readonly ElfId[], flags: readonly string[] = []): Play {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = new Play(ROOMS[level], elves, TEST_SEED);
  play.game = { ...play.game, tiles: { ...play.game.tiles, [elf]: NEXT_TO[id] }, flags };
  return play;
}

const viewOf = (play: Play, elf: ElfId): PhoneView => viewForPhone(play.game, play.lobby, elf, play.room);
const TWO = ['tiny', 'keenEar'] as const;
const others = (elf: ElfId): ElfId[] => ELF_IDS.filter((other) => other !== elf);
const openOnTv = (play: Play): string[] =>
  roomNow(play.room, play.game).objects.flatMap(({ id, isOpen }) => (isOpen ? [id] : []));

/** The close-up on the phone of the first elf after the Magnifier. */
function look(level: Level, id: ObjectId, elves: readonly ElfId[], flags: readonly string[]) {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = at(level, id, elves, flags);
  play.act(elf, { t: 'inspect' });
  const { closeUp } = viewOf(play, elf);
  if (closeUp === null) throw new Error(`nothing to see at ${id}`);
  const { title, lines, digit, helper, keypad } = closeUp;
  return { title, lines: lines.map(({ text }) => text), digit, helper, keypad };
}

describe.each(LEVELS)('the floor of the letter sorting room on %s', (level) => {
  const room = ROOMS[level];
  const atStart = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });

  it('has the size, the elves and the objects of the spec, and no items', () => {
    expect(room).toMatchObject({ cols: 14, rows: 10, tileWidth: 72, items: [] });
    expect(room.darkUntil).toBeUndefined();
    expect(Object.fromEntries(ELF_IDS.map((elf) => [elf, nameOf(room.startTiles[elf])]))).toEqual({
      ...{ strongman: '2,7', handyman: '3,7', tiny: '4,7' },
      ...{ uvTorch: '2,8', runeReader: '3,8', keenEar: '4,8' },
    });
    expect(
      room.objects.map(({ id, look, sign, tiles, blocks, openWhen }) => [
        ...[id, look, sign, tiles.map(nameOf).join(' ')],
        ...[blocks, openWhen],
      ]),
    ).toEqual([
      ['door', 'door', undefined, '10,0 11,0', false, 'doorOpen'],
      ['runes', 'runeBoard', undefined, '0,2 0,3', false, null],
      ['star', 'drawers', 'star', '2,0', true, null],
      ['bell', 'drawers', 'bell', '3,0', true, null],
      ['heart', 'drawers', 'heart', '4,0', true, null],
      ['moon', 'drawers', 'moon', '5,0', true, null],
      ['mitten', 'drawers', 'mitten', '0,4', true, null],
      ['snowflake', 'drawers', 'snowflake', '0,5', true, 'letterFound'],
      ['sun', 'drawers', 'sun', '0,6', true, null],
      ['drop', 'drawers', 'drop', '0,7', true, null],
      ['machine', 'conveyor', undefined, '3,5 4,5 5,5', true, null],
      ['tree', 'tree', undefined, '12,3', true, null],
      ['table', 'table', undefined, '11,7 12,7', true, null],
      ['chute', 'shaft', undefined, '13,9', false, null],
      ['crate', 'crate', undefined, '6,9', true, null],
    ]);
  });

  it('says from where the flat objects and the drawers are used', () => {
    const useFromOf = (id: string) =>
      room.objects
        .find((one) => one.id === id)
        ?.useFrom.map(nameOf)
        .sort();
    expect(useFromOf('door')).toEqual(['10,0', '11,0']);
    expect(useFromOf('runes')).toEqual(['0,2', '0,3']);
    expect(useFromOf('chute')).toEqual(['12,9', '13,8', '13,9']);
    expect(DRAWERS.map((id) => useFromOf(id)?.join())).toEqual([
      ...['2,1', '3,1', '4,1', '5,1'],
      ...['1,4', '1,5', '1,6', '1,7'],
    ]);
  });

  it('never has two objects in reach of one free tile', () => {
    const names = room.objects.flatMap(({ useFrom }) =>
      useFrom.filter((tile) => isFree({}, atStart, tile)).map(nameOf),
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('has a tile next to every object from which only this one is in reach', () => {
    for (const [id, tile] of Object.entries(NEXT_TO)) {
      expect(isFree({}, atStart, tile), id).toBe(true);
      const inReach = room.objects.filter(({ useFrom }) =>
        useFrom.some((one) => nameOf(one) === nameOf(tile)),
      );
      expect(inReach.map((object) => object.id)).toEqual([id]);
    }
  });

  it('lets every elf take the first step when all six stand at the start', () => {
    for (const elf of ELF_IDS) {
      const ways = DIRECTIONS.filter((dir) =>
        isFree(room.startTiles, atStart, neighbour(room.startTiles[elf], dir)),
      );
      expect(ways.length, elf).toBeGreaterThan(0);
    }
  });

  it('has the pedals of the spec for every number of elves', () => {
    const [pedals, ...more] = room.plates;
    if (!pedals) throw new Error('no plates');
    expect(more).toEqual([]);
    expect(pedals).toMatchObject({
      ...{ id: 'pedals', flag: 'machineOn' },
      message: {
        pl: 'Sortownica ruszyła! Drzwi działają.',
        en: 'The sorting machine is running! The door works.',
      },
    });
    expect(pedals.tiles.map(nameOf)).toEqual(['8,3', '9,5', '8,7']);
    const numbers = { easy: [2, 2, 2, 2, 2], normal: [2, 2, 3, 3, 3], hard: [2, 2, 3, 3, 3] };
    expect([2, 3, 4, 5, 6].map((elves) => neededPlates(pedals, elves))).toEqual(numbers[level]);
    const ways = { easy: { holdSeconds: 2 }, normal: { holdSeconds: 3 }, hard: { sameTime: true } };
    expect(pedals.way).toEqual(ways[level]);
  });

  it('asks for as many digits as the spec says', () => {
    expect(codeIn(room)).toHaveLength({ easy: 3, normal: 4, hard: 5 }[level]);
  });

  it('has the names of the spec', () => {
    expect(room.objects.map(({ name }) => [name?.pl, name?.en])).toEqual([
      ['Drzwi sortowni', 'Sorting room door'],
      ['Ściana z runami', 'Wall with runes'],
      ...NAMES,
      ['Sortownica', 'Sorting machine'],
      ['Choinka z wróbelkiem', 'Tree with a sparrow'],
      ['Stół z kopertami', 'Table with envelopes'],
      ['Zsyp na listy', 'Letter chute'],
      ['Skrzynia z listami', 'Crate of letters'],
    ]);
  });
});

const NAMES = [
  ['Szuflada z gwiazdką', 'Drawer with the star'],
  ['Szuflada z dzwonkiem', 'Drawer with the bell'],
  ['Szuflada z sercem', 'Drawer with the heart'],
  ['Szuflada z księżycem', 'Drawer with the moon'],
  ['Szuflada z rękawiczką', 'Drawer with the mitten'],
  ['Szuflada ze śnieżynką', 'Drawer with the snowflake'],
  ['Szuflada ze słońcem', 'Drawer with the sun'],
  ['Szuflada z kroplą', 'Drawer with the drop'],
] as const;
const NAME_OF = Object.fromEntries(DRAWERS.map((id, i) => [id, NAMES[i]])) as Record<
  Drawer,
  (typeof NAMES)[number]
>;

const FOUND_NOW: LocalizedText = { pl: 'Jest! List do Mikołaja!', en: 'Here it is! The letter to Santa!' };
const ALREADY_FOUND: LocalizedText = {
  pl: 'List już znaleziony. Teraz drzwi!',
  en: 'The letter is found. Now the door!',
};
const NOT_THIS: LocalizedText = {
  pl: 'Same rysunki bałwanków. To nie ta szuflada.',
  en: 'Only drawings of snowmen. Not this drawer.',
};
const WRONG: Record<Level, LocalizedText> = {
  easy: { pl: 'To nie ta. Runy wiedzą, która szuflada.', en: 'Not this one. The runes know which drawer.' },
  normal: NOT_THIS,
  hard: NOT_THIS,
};

describe.each(LEVELS)('the drawers on %s', (level) => {
  const letterTitle = { pl: 'List do Mikołaja', en: 'Letter to Santa' };

  it.each(DRAWERS)('give the letter only in the drawer with the snowflake: %s', (id) => {
    for (const elf of ELF_IDS) {
      const play = at(level, id, [elf, ...others(elf)], ON);
      const before = play.game;
      play.press(elf);
      if (id === 'snowflake') {
        expect(play.game.flags, elf).toEqual(BOTH);
        expect(play.game.toasts[elf]?.text).toEqual(FOUND_NOW);
        expect(viewOf(play, elf).closeUp?.title).toEqual(letterTitle);
        expect(openOnTv(play)).toEqual(['snowflake']);
      } else {
        expect(play.game.toasts[elf]?.text, elf).toEqual(WRONG[level]);
        const lastActionAt = { [elf]: play.now };
        expect({ ...play.game, toasts: {} }, elf).toEqual({ ...before, toasts: {}, lastActionAt });
      }
    }
  });

  it.each(DRAWERS)('after the letter show it again or only say a message: %s', (id) => {
    for (const elf of ELF_IDS) {
      const play = at(level, id, [elf, ...others(elf)], FOUND);
      const before = play.game;
      play.press(elf);
      if (id === 'snowflake') {
        expect(play.game.flags, elf).toEqual(FOUND);
        expect(play.game.toasts[elf]).toBeUndefined();
        expect(viewOf(play, elf).closeUp?.title).toEqual(letterTitle);
      } else {
        expect(play.game.toasts[elf]?.text, elf).toEqual(ALREADY_FOUND);
        const lastActionAt = { [elf]: play.now };
        expect({ ...play.game, toasts: {} }, elf).toEqual({ ...before, toasts: {}, lastActionAt });
      }
      expect(openOnTv(play)).toEqual(['snowflake']);
    }
  });

  it('set the flag once when two elves open the snowflake one after the other', () => {
    const play = at(level, 'snowflake', TWO);
    play.press('tiny');
    play.act('tiny', { t: 'closePanel' });
    play.walk('tiny', { x: 2, y: 3 });
    play.walk('keenEar', NEXT_TO.snowflake);
    play.press('keenEar');
    expect(play.game.flags).toEqual(FOUND);
    expect(viewOf(play, 'keenEar').closeUp?.title).toEqual(letterTitle);
    expect(play.game.toasts.keenEar).toBeUndefined();
  });
});

const CLUE_KEEPERS = { runes: 'runeReader', tree: 'keenEar', table: 'uvTorch' } as const;

describe.each(LEVELS)('the clues about the drawer on %s', (level) => {
  const seen = seenDrawers(new Solver(new Play(ROOMS[level], 2)).tv.objects);
  type Allows = (drawer: Drawer) => boolean;
  /** What the elf with the skill reads at the start, as a key of `CLUE_MEANINGS`. */
  const clueAt = (id: keyof typeof CLUE_KEEPERS): Allows => {
    const elf = CLUE_KEEPERS[id];
    const text = look(level, id, [elf, ...others(elf)], [])
      .lines.map(({ pl }) => pl)
      .join(' / ');
    const meaning = CLUE_MEANINGS[text];
    if (meaning === undefined) throw new Error(`no meaning for ${text}`);
    return (drawer) => seen.some((one) => one.id === drawer && meaning(one, seen));
  };

  it('see the walls and the places in the rows of the spec on the TV', () => {
    expect(Object.fromEntries(seen.map(({ id, sign, row, place }) => [id, { sign, row, place }]))).toEqual(
      Object.fromEntries(DRAWERS.map((id) => [id, { sign: id, ...ROW_OF[id] }])),
    );
  });

  const clues = { runes: clueAt('runes'), tree: clueAt('tree'), table: clueAt('table') };
  const allowedBy = (some: readonly Allows[]): Drawer[] =>
    DRAWERS.filter((drawer) => some.every((allows) => allows(drawer)));
  const without = (left: keyof typeof clues): Drawer[] =>
    allowedBy(Object.entries(clues).flatMap(([id, allows]) => (id === left ? [] : [allows])));

  it('point together at the snowflake only', () => {
    expect(allowedBy(Object.values(clues))).toEqual(['snowflake']);
  });

  it('leave the drawers of the spec without any one of them', () => {
    const expected = {
      easy: { runes: ['mitten', 'snowflake', 'drop'], tree: ['snowflake'], table: ['snowflake'] },
      normal: {
        ...{ runes: ['mitten', 'snowflake', 'drop'], tree: ['star', 'moon', 'snowflake'] },
        table: ['snowflake', 'sun'],
      },
      hard: { runes: ['snowflake', 'sun'], tree: ['bell', 'snowflake'], table: ['snowflake', 'drop'] },
    }[level];
    expect({ runes: without('runes'), tree: without('tree'), table: without('table') }).toEqual(expected);
    if (level !== 'easy') {
      for (const left of ['runes', 'tree', 'table'] as const) {
        expect(without(left).length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('name the snowflake by the runes alone only on Easy', () => {
    expect(allowedBy([clues.runes])).toEqual(
      level === 'easy' ? ['snowflake'] : expect.arrayContaining(['snowflake']),
    );
    expect(allowedBy([clues.runes]).length === 1).toBe(level === 'easy');
  });
});

/** The title and the lines, each in Polish and in English. */
type Texts = readonly (readonly [pl: string, en: string])[];

/** One state of an object: what the elf with the skill sees, and what the others see. */
interface State {
  readonly id: ObjectId;
  readonly flags: readonly string[];
  /** `null` = everybody sees the same. */
  readonly skilled: ElfId | null;
  /** For the skilled one; for everybody when there is no skill. */
  readonly seen: Texts;
  /** The place of the digit in the code. */
  readonly digit?: number;
  readonly keypad?: true;
  readonly others?: Texts;
}
type Scene = Omit<State, 'flags'>;

const DOOR = ['Drzwi sortowni', 'Sorting room door'] as const;
const FULL: Texts = [
  ['Pełna listów.', 'Full of letters.'],
  ['Akcja ją otworzy.', 'Action opens it.'],
];
const ALL_FLAGS = [[], ON, FOUND, BOTH, DOOR_OPEN];

function statesOn(level: Level): State[] {
  type Text = Texts[number];
  const onHard = (hard: Text, other: Text): Text => (level === 'hard' ? hard : other);
  const inEvery = (scene: Scene, flagsList: readonly (readonly string[])[] = ALL_FLAGS): State[] =>
    flagsList.map((flags) => ({ ...scene, flags }));

  const runesClue: Record<Level, Texts> = {
    easy: [
      ['„List leży w szufladzie', '“The letter is in the drawer'],
      ['ze śnieżynką.”', 'with the snowflake.”'],
    ],
    normal: [
      ['„Szukaj gwiazdki, księżyca,', '“Look for the star, the moon,'],
      ['śnieżynki albo słońca.”', 'the snowflake or the sun.”'],
    ],
    hard: [
      ['„Wisi tuż obok słońca', '“It hangs right next to the sun'],
      ['albo tuż obok serca.”', 'or right next to the heart.”'],
    ],
  };
  const strangeSigns: Texts = [
    ['Dziwne znaki', 'Strange signs'],
    onHard(
      ['Ktoś musi znać stare pismo elfów.', 'Somebody has to know the old elf writing.'],
      [
        'Runy przeczyta tylko Niebieski, czyli Tłumacz run.',
        'Only Blue, the Rune Reader, can read the runes.',
      ],
    ),
  ];
  const runes: Scene = {
    ...{ id: 'runes', skilled: 'runeReader' },
    seen: [['Runy elfów', 'Elf runes'], ...runesClue[level]],
    others: strangeSigns,
  };
  const newRunes: Scene = {
    ...{ id: 'runes', skilled: 'runeReader', digit: 5 },
    seen: [
      ['Nowe runy', 'New runes'],
      ['Runy się zmieniły:', 'The runes have changed:'],
      ['teraz to cyfra', 'now they are a digit'],
    ],
    others: strangeSigns,
  };
  const runesStates =
    level === 'hard'
      ? [...inEvery(runes, [[], ON]), ...inEvery(newRunes, [FOUND, BOTH, DOOR_OPEN])]
      : inEvery(runes);

  const tree: Scene = {
    ...{ id: 'tree', skilled: 'keenEar' },
    seen: [
      ['Wróbelek', 'The sparrow'],
      ['Wróbel ćwierka:', 'The sparrow chirps:'],
      level === 'easy'
        ? ['„Na ścianie z runami!”', '“On the wall with the runes!”']
        : ['„Nie na ścianie z drzwiami!”', '“Not on the wall with the door!”'],
    ],
    others: [
      ['Choinka', 'The tree'],
      onHard(
        ['Ktoś tu ćwierka. Trzeba bardzo dobrego ucha.', 'Something is chirping. It takes a very good ear.'],
        [
          'Ktoś tu ćwierka. Zrozumie to tylko Fioletowy, czyli Słuch.',
          'Something is chirping. Only Purple, the Keen Ear, can make it out.',
        ],
      ),
    ],
  };
  const sign: Record<Level, Text> = {
    easy: ['„Nie słońce.”', '“Not the sun.”'],
    normal: ['„Nie słońce, nie serce, nie dzwonek.”', '“Not the sun, not the heart, not the bell.”'],
    hard: ['„Nie na końcu rzędu.”', '“Not at the end of a row.”'],
  };
  const table: Scene = {
    ...{ id: 'table', skilled: 'uvTorch' },
    seen: [['Latarka UV', 'UV Torch'], ['Świeci napis:', 'A sign glows:'], sign[level]],
    others: [
      ['Stół z kopertami', 'Table with envelopes'],
      onHard(
        [
          'Coś tu napisano, ale w zwykłym świetle tego nie widać.',
          'Something is written here, but ordinary light does not show it.',
        ],
        [
          'Jest tu niewidzialny napis. Przeczyta go tylko Zielony, czyli Latarka UV.',
          'There is an invisible sign here. Only Green, the UV Torch, can read it.',
        ],
      ),
    ],
  };
  const crate: Scene = {
    ...{ id: 'crate', skilled: 'strongman', digit: 2 },
    seen: [
      ['Pod skrzynią', 'Under the crate'],
      ['Na podłodze ktoś zgubił cyfrę', 'Somebody has lost a digit on the floor'],
    ],
    others: [
      ['Ciężka skrzynia', 'Heavy crate'],
      onHard(
        ['Trzeba kogoś naprawdę silnego.', 'It takes somebody really strong.'],
        ['Podniesie ją tylko Czerwony, czyli Siłacz.', 'Only Red, the Strongman, can lift it.'],
      ),
    ],
  };
  const chute: Scene = {
    ...{ id: 'chute', skilled: 'tiny', digit: 3 },
    seen: [
      ['W zsypie', 'In the chute'],
      ['Na ściance zsypu jest cyfra', 'There is a digit on the wall of the chute'],
    ],
    others: [
      ['Za wąsko', 'Too narrow'],
      onHard(
        ['Trzeba się tam wcisnąć.', 'Somebody has to squeeze in.'],
        ['Wciśnie się tam tylko Żółty, czyli Mały.', 'Only Yellow, Tiny, can squeeze in.'],
      ),
    ],
  };

  const machine = ['Sortownica', 'Sorting machine'] as const;
  const still: Scene = {
    ...{ id: 'machine', skilled: null },
    seen: [
      machine,
      ['Maszyna stoi.', 'The machine is still.'],
      ['Ruszy, gdy elfy nacisną pedały.', 'It starts when elves press the pedals.'],
    ],
  };
  const running: Scene =
    level === 'easy'
      ? {
          ...{ id: 'machine', skilled: null },
          seen: [
            machine,
            ['Maszyna szumi.', 'The machine is humming.'],
            ['Drzwi już działają.', 'The door works now.'],
          ],
        }
      : {
          ...{ id: 'machine', skilled: 'handyman', digit: 4 },
          seen: [
            ['Licznik listów', 'Letter counter'],
            ['Licznik pokazuje cyfrę', 'The counter shows a digit'],
          ],
          others: [
            machine,
            onHard(
              [
                'Licznik się zaciął. Musi go obejrzeć ktoś, kto umie naprawiać.',
                'The counter is stuck. Somebody who can repair things must look.',
              ],
              [
                'Licznik się zaciął. Naprawi go tylko Pomarańczowy, czyli Złota rączka.',
                'The counter is stuck. Only Orange, the Handyman, can fix it.',
              ],
            ),
          ],
        };

  const firstLine: Text = onHard(
    ['„Kochany Mikołaju! Mam 7 lat.', '“Dear Santa! I am 7 years old.'],
    ['„Kochany Mikołaju!', '“Dear Santa!'],
  );
  const letter: Scene = {
    ...{ id: 'snowflake', skilled: null, digit: 1 },
    seen: [
      ['List do Mikołaja', 'Letter to Santa'],
      firstLine,
      ['Proszę o sanki.”', 'Please bring me a sledge.”'],
      ['Pod spodem jest cyfra', 'Below it there is a digit'],
    ],
  };
  const closed = (id: Drawer): Scene => ({ id, skilled: null, seen: [NAME_OF[id], ...FULL] });
  const drawers = DRAWERS.flatMap((id) =>
    id === 'snowflake'
      ? [...inEvery(closed(id), [[], ON]), ...inEvery(letter, [FOUND, BOTH, DOOR_OPEN])]
      : inEvery(closed(id)),
  );

  const typeDigits: Record<Level, Texts> = {
    easy: [
      ['Wpisz 3 cyfry i naciśnij OK.', 'Type 3 digits and press OK.'],
      ['Są w liście, pod skrzynią i w zsypie.', 'They are in the letter, under the crate and in the chute.'],
    ],
    normal: [['Wpisz 4 cyfry i naciśnij OK.', 'Type 4 digits and press OK.']],
    hard: [['Wpisz 5 cyfr i naciśnij OK.', 'Type 5 digits and press OK.']],
  };
  const doorStill: Scene = {
    ...{ id: 'door', skilled: null },
    seen: [
      DOOR,
      ['Drzwi stoją.', 'The door does not move.'],
      ['Najpierw musi ruszyć sortownica.', 'The sorting machine has to start first.'],
    ],
  };
  const keypad: Scene = {
    ...{ id: 'door', skilled: null, keypad: true },
    seen: [DOOR, ...typeDigits[level]],
  };
  const doorOpen: Scene = {
    ...{ id: 'door', skilled: null },
    seen: [
      ['Drzwi otwarte', 'The door is open'],
      ['Naciśnij Akcję, żeby wyjść z sortowni.', 'Press Action to leave the sorting room.'],
    ],
  };

  return [
    ...runesStates,
    ...[tree, table, crate, chute].flatMap((scene) => inEvery(scene)),
    ...inEvery(still, [[], FOUND]),
    ...inEvery(running, [ON, BOTH, DOOR_OPEN]),
    ...drawers,
    ...inEvery(doorStill, [[], FOUND]),
    ...inEvery(keypad, [ON, BOTH]),
    ...inEvery(doorOpen, [DOOR_OPEN, ['machineOn', 'doorOpen']]),
  ];
}

const ALL_STATES = LEVELS.flatMap((level) =>
  statesOn(level).map((state) => ({ level, state, name: `${state.id} with [${state.flags.join()}]` })),
);

describe.each(ALL_STATES)('on $level the $name', ({ level, state }) => {
  const { id, flags, skilled, seen } = state;
  const code = codeIn(ROOMS[level]);
  const asTexts = (texts: Texts) => {
    const [title, ...lines] = texts.map(([pl, en]) => ({ pl, en }));
    return { title, lines };
  };
  const digit =
    state.digit === undefined
      ? null
      : { value: Number(code[state.digit - 1]), place: state.digit, of: code.length };
  const keypad = state.keypad ? { length: code.length, wrongCodes: 0 } : null;
  const right = { ...asTexts(seen), digit, keypad, helper: null };

  it('shows the elf with the skill, or everybody, what the spec says', () => {
    for (const elf of skilled === null ? ELF_IDS : [skilled]) {
      expect(look(level, id, [elf, ...others(elf)], flags), elf).toEqual(right);
    }
  });

  it('shows the others only who can help, and everything when this elf is not on the floor', () => {
    expect(state.others === undefined).toBe(skilled === null);
    if (skilled === null) return;
    const notForYou = {
      ...{ ...asTexts(state.others ?? []), digit: null, keypad: null },
      helper: level === 'hard' ? null : skilled,
    };
    for (const elf of others(skilled)) {
      const all = [elf, ...others(elf)];
      expect(look(level, id, all, flags), elf).toEqual(notForYou);
      const without = all.filter((one) => one !== skilled);
      expect(look(level, id, without, flags), `${elf} without ${skilled}`).toEqual(right);
    }
  });
});

describe.each(LEVELS)('the door on %s', (level) => {
  const code = codeIn(ROOMS[level]);
  const DOOR_STILL: LocalizedText = {
    pl: 'Drzwi są częścią sortownicy. Najpierw pedały!',
    en: 'The door is part of the machine. Pedals first!',
  };

  it('has no keypad without the machine, and says what is missing', () => {
    for (const flags of [[], FOUND]) {
      const play = at(level, 'door', TWO, flags);
      play.press('tiny');
      expect(viewOf(play, 'tiny').closeUp).toBeNull();
      expect(play.game.toasts.tiny?.text).toEqual(DOOR_STILL);
      play.act('tiny', { t: 'inspect' });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toBeNull();
      play.act('tiny', { t: 'keypad', digits: code });
      expect(play.game.flags).toEqual(flags);
      expect(play.game.completed).toBeNull();
    }
  });

  it.each(['action', 'inspect'] as const)(
    'opens its keypad with %s when the machine runs, and after the right code it completes the room',
    (t) => {
      const play = at(level, 'door', TWO, ON);
      play.act('tiny', { t });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 0 });
      const wrong = [...code].map((digit) => (Number(digit) + 1) % 10).join('');
      play.act('tiny', { t: 'keypad', digits: wrong });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 1 });
      expect([play.game.flags, openOnTv(play)]).toEqual([ON, []]);
      play.act('tiny', { t: 'keypad', digits: code });
      expect([play.game.flags, openOnTv(play)]).toEqual([[...ON, 'doorOpen'], ['door']]);
      expect(play.game.toasts.tiny?.text).toEqual({
        pl: 'Klik! Drzwi otwarte!',
        en: 'Click! The door is open!',
      });
      expect(play.game.completed).toBeNull();
      play.press('tiny');
      expect(play.game.completed).toMatchObject({
        title: {
          pl: 'Listy posortowane, Mikołaj je przeczyta!',
          en: 'Letters sorted, Santa will read them!',
        },
      });
    },
  );
});

/** One step before each pedal, and the step onto it. */
const BEFORE_PEDALS: readonly { readonly tile: Tile; readonly dir: Direction }[] = [
  { tile: { x: 7, y: 3 }, dir: 'se' },
  { tile: { x: 9, y: 4 }, dir: 'sw' },
  { tile: { x: 7, y: 7 }, dir: 'se' },
];

describe.each(LEVELS)('the pedals on %s', (level) => {
  const room = ROOMS[level];
  const holdMs = { easy: 2000, normal: 3000, hard: 0 }[level];
  const MACHINE_ON: LocalizedText = {
    pl: 'Sortownica ruszyła! Drzwi działają.',
    en: 'The sorting machine is running! The door works.',
  };

  /** The first `onPedals` elves stand one step before a pedal; the others at the start. */
  function before(count: number, onPedals: number): Play {
    const play = new Play(room, count, TEST_SEED);
    const tiles = { ...play.game.tiles };
    ELF_IDS.slice(0, onPedals).forEach((elf, i) => {
      const spot = BEFORE_PEDALS[i];
      if (spot) tiles[elf] = spot.tile;
    });
    play.game = { ...play.game, tiles };
    return play;
  }
  const stepOn = (play: Play, from: number, to: number): void =>
    ELF_IDS.slice(from, to).forEach((elf, i) => {
      const spot = BEFORE_PEDALS[from + i];
      if (spot) play.act(elf, { t: 'move', dir: spot.dir });
    });

  it.each([2, 3, 4, 5, 6])('do not start the machine with too few of %i elves', (count) => {
    const [pedals] = room.plates;
    if (!pedals) throw new Error('no plates');
    const needed = neededPlates(pedals, count);
    const play = before(count, needed - 1);
    stepOn(play, 0, needed - 1);
    play.wait(10_000);
    expect(play.game.flags).toEqual([]);
  });

  it.each([2, 3, 4, 5, 6])('start the machine with enough of %i elves, and it stays on', (count) => {
    const [pedals] = room.plates;
    if (!pedals) throw new Error('no plates');
    const needed = neededPlates(pedals, count);
    const play = before(count, needed);
    stepOn(play, 0, needed);
    if (holdMs > 0) {
      play.wait(holdMs - 1);
      expect(play.game.flags).toEqual([]);
    }
    play.wait(1);
    expect(play.game.flags).toEqual(ON);
    for (const elf of ELF_IDS.slice(0, needed)) expect(play.game.toasts[elf]?.text).toEqual(MACHINE_ON);
    ELF_IDS.slice(0, needed).forEach((elf, i) => {
      const spot = BEFORE_PEDALS[i];
      if (spot) play.walk(elf, spot.tile);
    });
    play.wait(10_000);
    expect(play.game.flags).toEqual(ON);
  });

  it('start the machine with an elf who comes one second later only when the pedals are held', () => {
    const play = before(6, 3);
    stepOn(play, 0, 2);
    play.wait(SAME_TIME_MS + 1);
    stepOn(play, 2, 3);
    play.wait(holdMs);
    expect(play.game.flags).toEqual(level === 'hard' ? [] : ON);
  });
});

describe('Hard', () => {
  const words = [
    ...['siłacz', 'złota rączk', 'mały', 'latark', 'tłumacz', 'słuch'],
    ...['strongman', 'handyman', 'tiny', 'uv', 'rune reader', 'keen ear'],
    ...['czerwon', 'pomarańcz', 'żółt', 'zielon', 'niebiesk', 'fiolet'],
    ...['red', 'orange', 'yellow', 'green', 'blue', 'purple'],
  ].map((word) => new RegExp(`(?<!\\p{L})${word}`, 'iu'));
  const named = (texts: readonly LocalizedText[]): string[] =>
    texts.flatMap(({ pl, en }) => [pl, en]).filter((text) => words.some((word) => word.test(text)));

  it('never names an elf or a color to those who cannot help, and has no picture of an elf', () => {
    const inCloseUps = (level: Level): string[] =>
      named(
        ROOMS[level].objects.flatMap(({ closeUps }) =>
          closeUps
            .filter(({ conditions }) => !conditions.some(({ type }) => type === 'skill'))
            .flatMap(({ title, lines }) => [title, ...lines.map(({ text }) => text)]),
        ),
      );
    expect(inCloseUps('hard')).toEqual([]);
    expect(inCloseUps('normal').length).toBeGreaterThan(5);
    const helpers = ROOMS.hard.objects.flatMap(({ closeUps }) => closeUps.map(({ helper }) => helper));
    expect(new Set(helpers)).toEqual(new Set([null]));
  });

  it('names nobody in its messages, on any level', () => {
    for (const level of LEVELS) {
      const messages = ROOMS[level].objects.flatMap(({ rules }) =>
        rules.flatMap(({ effects }) =>
          effects.flatMap((effect) => (effect.type === 'message' ? [effect.text] : [])),
        ),
      );
      expect(messages.length).toBeGreaterThan(10);
      expect(named(messages), level).toEqual([]);
    }
  });

  it('never has a 7 in its code, because there is one in the letter', () => {
    const codes = (level: Level) => Array.from({ length: 200 }, (_, seed) => codeIn(ROOMS[level], seed));
    expect(codes('hard').filter((code) => code.includes('7'))).toEqual([]);
    expect(codes('normal').some((code) => code.includes('7'))).toBe(true);
  });
});

const SEEDS = [TEST_SEED, 1, 2, 3, 4];
const COUNTS = [2, 3, 4, 5, 6];
/** Every choice of 2 to 6 elves. */
const CHOICES = ELF_IDS.reduce<ElfId[][]>(
  (choices, elf) => [...choices, ...choices.map((choice) => [...choice, elf])],
  [[]],
).filter(({ length }) => length >= 2);

describe.each(LEVELS)('the whole letter sorting room on %s', (level) => {
  const room = ROOMS[level];
  const started = (elves: number | readonly ElfId[], seed = TEST_SEED) =>
    new Solver(new Play(room, elves, seed));
  /** Every message that any phone has shown during the game. */
  function watched(solver: Solver): LocalizedText[] {
    const seen: LocalizedText[] = [];
    const { play } = solver;
    const act = play.act.bind(play);
    play.act = (elf, action) => {
      act(elf, action);
      for (const toast of Object.values(play.game.toasts)) {
        if (toast && typeof toast.text === 'object') seen.push(toast.text);
      }
    };
    return seen;
  }
  const wrongIn = (messages: readonly LocalizedText[]): LocalizedText[] =>
    messages.filter(({ pl }) => pl === WRONG[level].pl || pl === ALREADY_FOUND.pl);
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title, message).toEqual({
      pl: 'Listy posortowane, Mikołaj je przeczyta!',
      en: 'Letters sorted, Santa will read them!',
    });
  };

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i, and no phone says that a drawer is wrong',
    (count, seed) => {
      const solver = started(count, seed);
      const messages = watched(solver);
      solver.solve();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
      expect(messages).toContainEqual(FOUND_NOW);
    },
  );

  it('is completed by every choice of elves', () => {
    expect(CHOICES).toHaveLength(57);
    for (const elves of CHOICES) {
      const solver = started(elves);
      const messages = watched(solver);
      solver.solve();
      expectCompleted(solver, elves.join());
      expect(wrongIn(messages), elves.join()).toEqual([]);
    }
  });

  it.each([[['letter', 'machine']], [['machine', 'letter']]] as const)(
    'is completed with the letter and the machine in the order %j',
    (strands) => {
      const solver = started(4);
      solver.solve(strands);
      expectCompleted(solver);
    },
  );

  it('cannot point at one drawer before the clues are read, and needs all three on Normal and Hard', () => {
    const solver = started(6);
    expect(solver.candidates).toHaveLength(8);
    solver.look('runeReader', 'runes');
    expect(solver.candidates.length === 1).toBe(level === 'easy');
    solver.look('keenEar', 'tree');
    solver.look('uvTorch', 'table');
    expect(solver.candidates).toEqual(['snowflake']);
  });

  describe.each([false, true])('when a player disappears and comes back: %s', (isBack) => {
    it.each(ELF_IDS)('is completed although %s disappeared on a pedal', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      play.walk(elf, { x: 8, y: 3 });
      play.lose(elf);
      if (isBack) play.comeBack(elf);
      solver.solve(['machine', 'letter']);
      expectCompleted(solver);
    });

    it.each(ELF_IDS)('is completed although %s disappeared while reading the letter', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      solver.readClues();
      solver.openDrawer(elf, 'snowflake');
      play.act(elf, { t: 'inspect' });
      play.lose(elf);
      if (isBack) play.comeBack(elf);
      solver.solve(['letter', 'machine']);
      expectCompleted(solver);
    });
  });
});
