import { describe, expect, it } from 'vitest';
import runeLibrary from './rune-library.json';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { isFree } from '../../src/shared/game/floor';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvObject } from '../../src/shared/game/tvView';
import { DIRECTIONS, neighbour } from '../../src/shared/grid/direction';
import type { Tile } from '../../src/shared/grid/tile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { BOOK_SIGNS, type BookSign } from '../../src/shared/rooms/objects';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import {
  ALL_SETTINGS,
  BOOKS,
  CLUE_MEANINGS,
  Solver,
  settingsFor,
  type BookId,
  type Clue,
  type Setting,
} from './testRuneLibrary';

// The Rune Library on every level, see the tables of spec 031. They are written by hand, so that a mistake in the room
// file cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('rune-library', ROOMS_DIR, level)]),
) as Record<Level, Room>;

const SPELLS: Record<Level, readonly BookSign[]> = {
  easy: ['moon', 'star', 'drop', 'heart'],
  normal: ['moon', 'star', 'moon', 'drop'],
  hard: ['star', 'drop', 'moon', 'star'],
};

/** The flag of a book at a rune. */
const flagOf = (book: BookId, sign: BookSign): string =>
  `${book}${{ star: 'Star', moon: 'Moon', heart: 'Heart', drop: 'Drop' }[sign]}`;
const flagsOf = (setting: Setting): string[] =>
  BOOKS.flatMap((book, i) => {
    const sign = setting[i];
    return sign ? [flagOf(book, sign)] : [];
  });

type ObjectId = 'door' | 'runes' | BookId | 'shelf' | 'table' | 'crate' | 'shaft';
/** A tile from which only this object is in reach. */
const NEXT_TO: Record<ObjectId, Tile> = {
  door: { x: 10, y: 0 },
  runes: { x: 0, y: 2 },
  ...{ book1: { x: 2, y: 5 }, book2: { x: 5, y: 5 }, book3: { x: 8, y: 5 }, book4: { x: 11, y: 5 } },
  shelf: { x: 3, y: 1 },
  table: { x: 10, y: 7 },
  crate: { x: 6, y: 7 },
  shaft: { x: 13, y: 6 },
};

const text = (pl: string, en: string): LocalizedText => ({ pl, en });

/** A game in which the first elf stands next to the object. */
function at(level: Level, id: ObjectId, elves: readonly ElfId[], flags: readonly string[] = []): Play {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = new Play(ROOMS[level], elves, TEST_SEED);
  play.game = { ...play.game, tiles: { ...play.game.tiles, [elf]: NEXT_TO[id] }, flags };
  return play;
}

const viewOf = (play: Play, elf: ElfId): PhoneView => viewForPhone(play.game, play.lobby, elf, play.room);
const others = (elf: ElfId): ElfId[] => ELF_IDS.filter((other) => other !== elf);
const TWO = ['tiny', 'keenEar'] as const;
const sorted = (flags: readonly string[]): string[] => [...flags].sort();
const onTv = ({ game, lobby, room }: Play): readonly TvObject[] =>
  viewForTv(game, lobby, room, TEST_ROOM_INFO).objects;
/** What the TV shows in the four books. */
const signsOnTv = (play: Play): (string | null)[] =>
  BOOKS.map((book) => onTv(play).find(({ id }) => id === book)?.sign ?? null);

/** The close-up on the phone of the first elf after the Magnifier. */
function look(level: Level, id: ObjectId, elves: readonly ElfId[], flags: readonly string[]) {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = at(level, id, elves, flags);
  play.act(elf, { t: 'inspect' });
  const { closeUp } = viewOf(play, elf);
  if (closeUp === null) throw new Error(`nothing to see at ${id}`);
  const { title, lines, digit, helper, keypad } = closeUp;
  return { title, lines: lines.map((line) => line.text), digit, helper, keypad };
}

describe.each(LEVELS)('the floor of the rune library on %s', (level) => {
  const room = ROOMS[level];
  const atStart = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });

  it('has the size, the elves and the objects of the spec, and no items and no plates', () => {
    expect(room).toMatchObject({ cols: 14, rows: 10, tileWidth: 72, items: [], plates: [] });
    expect(room.darkUntil).toBeUndefined();
    expect(Object.fromEntries(ELF_IDS.map((elf) => [elf, nameOf(room.startTiles[elf])]))).toEqual({
      ...{ strongman: '1,7', handyman: '2,7', tiny: '3,7' },
      ...{ uvTorch: '1,8', runeReader: '2,8', keenEar: '3,8' },
    });
    expect(
      room.objects.map(({ id, look, sign, tiles, blocks, openWhen, lastWhen }) => [
        ...[id, look, sign, tiles.map(nameOf).join(' ')],
        ...[blocks, openWhen, lastWhen],
      ]),
    ).toEqual([
      ['door', 'door', undefined, '10,0 11,0', false, 'doorOpen', null],
      ['runes', 'runeBoard', undefined, '0,2 0,3', false, null, null],
      ['book1', 'book', undefined, '2,4', true, null, null],
      ['book2', 'book', undefined, '5,4', true, null, null],
      ['book3', 'book', undefined, '8,4', true, null, null],
      ['book4', 'book', undefined, '11,4', true, null, null],
      ['shelf', 'shelf', undefined, '3,0 4,0 5,0', true, null, null],
      ['table', 'table', undefined, '10,8 11,8', true, null, null],
      ['crate', 'crate', undefined, '6,8', true, null, null],
      ['shaft', 'shaft', undefined, '13,6', false, null, null],
    ]);
  });

  it('gives every book its own flag for each rune', () => {
    const flags = Object.fromEntries(
      room.objects.flatMap(({ id, signWhen }) => (signWhen ? [[id, signWhen]] : [])),
    );
    expect(flags).toEqual(
      Object.fromEntries(
        BOOKS.map((book) => [book, BOOK_SIGNS.map((sign) => ({ sign, flag: flagOf(book, sign) }))]),
      ),
    );
  });

  it('says from where the flat objects are used, and the others from the tiles next to them', () => {
    const useFrom = room.objects.map((object) => [object.id, object.useFrom.map(nameOf).sort()]);
    expect(Object.fromEntries(useFrom)).toEqual({
      door: ['10,0', '11,0'],
      runes: ['0,2', '0,3'],
      book1: ['1,4', '2,3', '2,5', '3,4'],
      book2: ['4,4', '5,3', '5,5', '6,4'],
      book3: ['7,4', '8,3', '8,5', '9,4'],
      book4: ['10,4', '11,3', '11,5', '12,4'],
      shelf: ['2,0', '3,1', '4,1', '5,1', '6,0'],
      table: ['10,7', '10,9', '11,7', '11,9', '12,8', '9,8'],
      crate: ['5,8', '6,7', '6,9', '7,8'],
      shaft: ['12,6', '13,5', '13,6', '13,7'],
    });
  });

  it('never has two objects in reach of one free tile, and no elf starts in reach of an object', () => {
    const names = room.objects.flatMap(({ useFrom }) =>
      useFrom.filter((tile) => isFree({}, atStart, tile)).map(nameOf),
    );
    expect(new Set(names).size).toBe(names.length);
    for (const elf of ELF_IDS) expect(names).not.toContain(nameOf(room.startTiles[elf]));
  });

  it('has a tile next to every object from which only this one is in reach', () => {
    expect(Object.keys(NEXT_TO).sort()).toEqual(room.objects.map(({ id }) => id).sort());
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

  it('asks for as many digits as the spec says', () => {
    expect(codeIn(room)).toHaveLength({ easy: 3, normal: 4, hard: 5 }[level]);
  });

  it('has the names of the spec', () => {
    expect(room.objects.map(({ name }) => [name?.pl, name?.en])).toEqual([
      ['Drzwi biblioteki', 'Library door'],
      ['Tablica z runami', 'Board with runes'],
      ['Pierwsza księga', 'First book'],
      ['Druga księga', 'Second book'],
      ['Trzecia księga', 'Third book'],
      ['Czwarta księga', 'Fourth book'],
      ['Regał ze starymi księgami', 'Shelf of old books'],
      ['Stół do czytania', 'Reading table'],
      ['Skrzynia z książkami', 'Crate of books'],
      ['Szyb', 'Shaft'],
    ]);
  });
});

const PAGE: Record<BookSign, LocalizedText> = {
  star: text('Szeleści kartka… To runa: gwiazda.', 'The page rustles… This is the rune: star.'),
  moon: text('Szeleści kartka… To runa: księżyc.', 'The page rustles… This is the rune: moon.'),
  heart: text('Szeleści kartka… To runa: serce.', 'The page rustles… This is the rune: heart.'),
  drop: text('Szeleści kartka… To runa: kropla.', 'The page rustles… This is the rune: drop.'),
};
const RESTING = text(
  'Zaklęcie działa! Ta księga już odpoczywa.',
  'The spell works! This book is resting now.',
);
const STAND_FIXED = text(
  'Pulpit naprawiony! Trzecia księga znowu się otwiera.',
  'The stand is fixed! The third book opens again.',
);
const AWAKE = text(
  'Hu! Drzwi się obudziły, a jedna z ksiąg zaczęła świecić!',
  'The door is awake, and one of the books has begun to glow!',
);
const SILENCE = text(
  'Drzwi milczą. W księgach stoi inne zaklęcie niż na tablicy.',
  'Silence. The books show a different spell than the board.',
);
const check = (pl: string, en: string): LocalizedText =>
  text(`Jeszcze nie to zaklęcie. Sprawdźcie ${pl} księgę!`, `Not the right spell yet. Check the ${en} book!`);
const CHECK = [
  check('pierwszą', 'first'),
  check('drugą', 'second'),
  check('trzecią', 'third'),
  check('czwartą', 'fourth'),
] as const;

/** The other books closed, or each at some rune. */
const AROUND: readonly Setting[] = [
  [null, null, null, null],
  ['heart', 'drop', 'star', 'moon'],
  ['drop', 'moon', 'moon', 'star'],
];
const withBook = (setting: Setting, i: number, sign: BookSign | null): Setting =>
  setting.map((other, k) => (k === i ? sign : other));
const NUMBERED = BOOKS.map((book, i) => [book, i] as const);

describe.each(LEVELS)('the pages on %s', (level) => {
  it.each(NUMBERED)('of %s go from the star to the drop and back, and no other book changes', (book, i) => {
    for (const around of AROUND) {
      const closed = withBook(around, i, null);
      const play = at(level, book, TWO, ['thirdReady', ...flagsOf(closed)]);
      expect(signsOnTv(play)).toEqual(closed);
      for (const sign of ['star', 'moon', 'heart', 'drop', 'star'] as const) {
        play.press('tiny');
        const now = withBook(around, i, sign);
        expect(play.game.toasts.tiny?.text).toEqual(PAGE[sign]);
        // Exactly one flag of this book.
        expect(sorted(play.game.flags)).toEqual(sorted(['thirdReady', ...flagsOf(now)]));
        expect(signsOnTv(play)).toEqual(now);
        expect(play.game.inspecting).toEqual({});
      }
    }
  });

  it.each(NUMBERED)('of %s never turn after the spell', (book, i) => {
    for (const sign of [null, ...BOOK_SIGNS]) {
      const setting = withBook(SPELLS[level], i, sign);
      const flags = ['thirdReady', ...flagsOf(setting), 'spellDone'];
      const play = at(level, book, TWO, flags);
      for (let k = 0; k < 2; k++) {
        play.press('tiny');
        expect(play.game.flags).toEqual(flags);
        expect(signsOnTv(play)).toEqual(setting);
      }
      // The third one has a digit now, so Action shows it.
      expect(play.game.toasts.tiny?.text).toEqual(book === 'book3' ? undefined : RESTING);
      expect(play.game.inspecting.tiny).toBe(book === 'book3' ? 'book3' : undefined);
    }
  });
});

describe.each(LEVELS)('after the spell on %s', (level) => {
  const flags = ['thirdReady', ...flagsOf(SPELLS[level]), 'spellDone'];

  it.each(['book1', 'book2', 'book4'] as const)('%s tells every elf only about itself', (book) => {
    for (const elf of ELF_IDS) {
      const play = at(level, book, [elf, ...others(elf)], flags);
      const before = play.game;
      play.press(elf);
      expect(play.game, elf).toEqual({
        ...before,
        toasts: { [elf]: { number: 1, text: RESTING } },
        lastActionAt: { [elf]: play.now },
      });
    }
  });

  it('the third book opens its close-up with the digit, and has no message', () => {
    for (const elf of ELF_IDS) {
      const play = at(level, 'book3', [elf, ...others(elf)], flags);
      play.press(elf);
      expect([play.game.flags, play.game.toasts], elf).toEqual([flags, {}]);
      expect(viewOf(play, elf).closeUp, elf).toMatchObject({ digit: { of: codeIn(ROOMS[level]).length } });
    }
  });
});

it('the room file no longer speaks about all the books at once', () => {
  const file = JSON.stringify(runeLibrary);
  expect(file).not.toContain('Tych ksiąg');
  expect(file).not.toContain('these books');
  for (const sentence of Object.values(RESTING)) expect(file.split(sentence)).toHaveLength(4);
});

describe.each(LEVELS)('quick and slow presses at a book on %s', (level) => {
  it.each(NUMBERED)('%s turns five pages with five presses half a second apart', (book, i) => {
    const play = at(level, book, TWO, ['thirdReady']);
    for (const sign of ['star', 'moon', 'heart', 'drop', 'star'] as const) {
      play.act('tiny', { t: 'action' });
      expect(signsOnTv(play)[i]).toBe(sign);
      play.wait(DOUBLE_TAP_MS);
    }
  });

  it.each(NUMBERED)('%s turns one page with a double tap', (book, i) => {
    const play = at(level, book, TWO, ['thirdReady']);
    play.press('tiny');
    const once = play.game;
    expect(signsOnTv(play)[i]).toBe('star');
    play.tapAgain('tiny');
    expect(play.game).toBe(once);
  });
});

describe.each(LEVELS)('the third book on %s', (level) => {
  it('stays closed before the repair, and the others only see its close-up', () => {
    for (const elf of others('handyman')) {
      for (const flags of [[], flagsOf(['star', 'moon', null, 'drop'])]) {
        const play = at(level, 'book3', [elf, ...others(elf)], flags);
        play.press(elf);
        expect([play.game.flags, play.game.toasts, play.game.inspecting[elf]]).toEqual([flags, {}, 'book3']);
      }
    }
  });

  it('is repaired by the Handyman, who then turns its pages, and it stays repaired', () => {
    const play = at(level, 'book3', ['handyman', ...others('handyman')]);
    play.press('handyman');
    expect([play.game.flags, play.game.toasts.handyman?.text]).toEqual([['thirdReady'], STAND_FIXED]);
    expect(signsOnTv(play)).toEqual([null, null, null, null]);
    for (const sign of [...BOOK_SIGNS, ...BOOK_SIGNS]) {
      play.press('handyman');
      expect(play.game.toasts.handyman?.text).toEqual(PAGE[sign]);
      expect(sorted(play.game.flags)).toEqual(sorted(['thirdReady', flagOf('book3', sign)]));
    }
  });

  it('is repaired by everybody when the Handyman is not on the floor', () => {
    for (const elf of others('handyman')) {
      const all = [elf, ...others(elf)].filter((one) => one !== 'handyman');
      const play = at(level, 'book3', all);
      play.press(elf);
      expect([play.game.flags, play.game.toasts[elf]?.text], elf).toEqual([['thirdReady'], STAND_FIXED]);
    }
  });
});

/** What the door says to these books, as the spec describes it. */
function answerTo(level: Level, setting: Setting): LocalizedText {
  const wrong = CHECK.find((_, i) => setting[i] !== SPELLS[level][i]);
  if (wrong === undefined) return AWAKE;
  return level === 'easy' ? wrong : SILENCE;
}

describe.each(LEVELS)('the spell at the door on %s', (level) => {
  const answers = ALL_SETTINGS.map((setting) => ({ setting, answer: answerTo(level, setting) }));

  it('is tried with every setting, and one of them is right', () => {
    expect(new Set(ALL_SETTINGS.map((setting) => setting.join())).size).toBe(625);
    expect(answers.filter(({ answer }) => answer === AWAKE).map(({ setting }) => setting)).toEqual([
      SPELLS[level],
    ]);
    const counts = CHECK.map((one) => answers.filter(({ answer }) => answer === one).length);
    expect(counts).toEqual(level === 'easy' ? [500, 100, 20, 4] : [0, 0, 0, 0]);
  });

  it.each(['handyman', 'keenEar'] as const)('said by %s works only with all four books right', (elf) => {
    const play = at(level, 'door', [elf, ...others(elf)]);
    const { game } = play;
    for (const { setting, answer } of answers) {
      const flags = ['thirdReady', ...flagsOf(setting)];
      play.game = { ...game, flags };
      play.press(elf);
      const name = setting.join();
      expect(play.game.toasts[elf]?.text, name).toEqual(answer);
      expect(play.game.flags, name).toEqual(answer === AWAKE ? [...flags, 'spellDone'] : flags);
      expect(play.game.inspecting, name).toEqual({});
    }
  });
});

describe('the door on easy', () => {
  it.each<[string, Setting, LocalizedText]>([
    ['all are closed', [null, null, null, null], CHECK[0]],
    ['only the first is right', ['moon', null, null, null], CHECK[1]],
    ['only the first is wrong', ['star', 'star', 'drop', 'heart'], CHECK[0]],
    ['the second and the fourth are wrong', ['moon', 'heart', 'drop', 'star'], CHECK[1]],
    ['the third is closed', ['moon', 'star', null, 'heart'], CHECK[2]],
    ['the fourth is closed', ['moon', 'star', 'drop', null], CHECK[3]],
    ['the fourth is wrong', ['moon', 'star', 'drop', 'drop'], CHECK[3]],
  ])('names the first book that is not right when %s', (_name, setting, answer) => {
    const play = at('easy', 'door', TWO, flagsOf(setting));
    play.press('tiny');
    expect(play.game.toasts.tiny?.text).toEqual(answer);
  });
});

const CLUE_KEEPERS = { runes: 'runeReader', shelf: 'keenEar', table: 'uvTorch' } as const;

describe.each(LEVELS)('the clues about the spell on %s', (level) => {
  /** What the elf with the skill reads at the start, as a key of `CLUE_MEANINGS`. */
  const clueAt = (id: keyof typeof CLUE_KEEPERS): Clue => {
    const elf = CLUE_KEEPERS[id];
    const clue = look(level, id, [elf, ...others(elf)], [])
      .lines.map(({ pl }) => pl)
      .join(' / ');
    const meaning = CLUE_MEANINGS[clue];
    if (meaning === undefined) throw new Error(`no meaning for ${clue}`);
    return meaning;
  };

  it('fit together only the setting of the spec', () => {
    expect(settingsFor([clueAt('runes'), clueAt('shelf'), clueAt('table')])).toEqual([SPELLS[level]]);
  });

  it('leave at least two settings without any one of them', () => {
    const [runes, shelf, table] = [clueAt('runes'), clueAt('shelf'), clueAt('table')];
    const left = [settingsFor([shelf, table]), settingsFor([runes, table]), settingsFor([runes, shelf])];
    const expected = { easy: [256, 2, 2], normal: [256, 12, 4], hard: [256, 6, 12] }[level];
    expect(left.map(({ length }) => length)).toEqual(expected);
  });
});

/** The title and the lines, each in Polish and in English. */
type Texts = readonly (readonly [pl: string, en: string])[];
type Line = Texts[number];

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

const inEvery = (scene: Scene, flagsList: readonly (readonly string[])[]): State[] =>
  flagsList.map((flags) => ({ ...scene, flags }));
const HALF_DONE = flagsOf(['star', 'drop', null, 'moon']);
const BEFORE = [[], HALF_DONE, [...HALF_DONE, 'thirdReady', flagOf('book3', 'heart')]];
const rightBooksOn = (level: Level): string[] => ['thirdReady', ...flagsOf(SPELLS[level])];
const saidOn = (level: Level): string[] => [...rightBooksOn(level), 'spellDone'];
const afterOn = (level: Level): string[][] => [saidOn(level), [...saidOn(level), 'doorOpen']];

function cluesOn(level: Level): State[] {
  const onHard = (hard: Line, other: Line): Line => (level === 'hard' ? hard : other);
  const after = afterOn(level);
  const fourRunes: Line = [
    'Są cztery runy: śnieg, ogień, pieśń i sen.',
    // Shorter than in the spec, or the card on Hard would not fit a small phone; see plan 031.
    'Four runes: snow, fire, song, sleep.',
  ];
  const onTheBoard: Record<Level, Texts> = {
    easy: [
      ['„Sen, śnieg, pieśń, ogień.”', '“Sleep, snow, song, fire.”'],
      ['Każda księga pokaże jedno słowo.', 'Each book shows one word.'],
    ],
    normal: [['„Śnieg, ogień, śnieg, pieśń.”', '“Snow, fire, snow, song.”'], fourRunes],
    hard: [
      ['„Pieśń zaczyna i pieśń kończy.', '“Song begins and song ends.'],
      ['Drugi jest sen, a po nim ogień.”', 'Sleep is second, and after it comes fire.”'],
      fourRunes,
    ],
  };
  const inItsSleep: Record<Level, Texts> = {
    easy: [
      ['„Gwiazda to śnieg…', '“The star is snow…'],
      ['Księżyc to sen…”', 'The moon is sleep…”'],
    ],
    normal: [
      ['„Serce to sen…', '“The heart is sleep…'],
      ['Kropla to nie ogień…”', 'The drop is not fire…”'],
    ],
    hard: [
      ['„Gwiazda to ani śnieg,', '“The star is neither snow'],
      ['ani ogień…”', 'nor fire…”'],
    ],
  };
  const glow: Line = ['Świeci napis:', 'Glowing letters:'];
  const inTheNotebook: Record<Level, Texts> = {
    easy: [glow, ['„Serce to ogień. Kropla to pieśń.”', '“The heart is fire. The drop is song.”']],
    normal: [glow, ['„Śnieg to księżyc albo serce.”', '“Snow is the moon or the heart.”']],
    hard: [
      ['„Strona 6.', '“Page 6.'],
      ['Sen to kropla albo serce.', 'Sleep is the drop or the heart.'],
      ['Śnieg to gwiazda albo serce.”', 'Snow is the star or the heart.”'],
    ],
  };
  const runesForOthers: Texts = [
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
    ...{ id: 'runes', skilled: 'runeReader', others: runesForOthers },
    seen: [['Zaklęcie', 'The spell'], ...onTheBoard[level]],
  };
  const runesWithDigit: Scene = {
    ...{ id: 'runes', skilled: 'runeReader', digit: 4, others: runesForOthers },
    seen: [
      ['Nowe runy', 'New runes'],
      ['Napis się zmienił. Teraz to cyfra', 'The writing has changed. Now it is a digit'],
    ],
  };
  const runesGoneOut: Scene = {
    ...{ id: 'runes', skilled: null },
    seen: [
      ['Tablica z runami', 'Board with runes'],
      ['Runy zgasły. Zaklęcie działa!', 'The runes have gone out. The spell works!'],
    ],
  };
  const shelfForOthers: Texts = [
    ['Regał ze starymi księgami', 'Shelf of old books'],
    onHard(
      [
        'Któraś księga mamrocze przez sen. Trzeba bardzo dobrego ucha.',
        'One of the books mumbles in its sleep. It takes a very good ear.',
      ],
      [
        'Któraś księga mamrocze przez sen. Usłyszy ją tylko Fioletowy, czyli Słuch.',
        'One of the books mumbles in its sleep. Only Purple, the Keen Ear, can hear it.',
      ],
    ),
  ];
  const talks: Line = ['Księga mówi przez sen', 'A book talks in its sleep'];
  const shelf: Scene = {
    ...{ id: 'shelf', skilled: 'keenEar', others: shelfForOthers },
    seen: [talks, ...inItsSleep[level]],
  };
  const shelfWithDigit: Scene = {
    ...{ id: 'shelf', skilled: 'keenEar', digit: 5, others: shelfForOthers },
    seen: [talks, ['„Zapamiętaj cyfrę…”', '“Remember the digit…”']],
  };
  const shelfAsleep: Scene = {
    ...{ id: 'shelf', skilled: null },
    seen: [
      ['Regał ze starymi księgami', 'Shelf of old books'],
      ['Wszystkie księgi śpią cichutko.', 'All the books are fast asleep.'],
    ],
  };
  const table: Scene = {
    ...{ id: 'table', skilled: 'uvTorch' },
    seen: [['Słownik run', 'Rune dictionary'], ...inTheNotebook[level]],
    others: [
      ['Pusty zeszyt', 'Empty notebook'],
      onHard(
        [
          'Zeszyt wygląda na pusty, ale tylko w zwykłym świetle.',
          'The notebook looks empty, but only in ordinary light.',
        ],
        [
          'Zeszyt wygląda na pusty. Przeczyta go tylko Zielony, czyli Latarka UV.',
          'The notebook looks empty. Only Green, the UV Torch, can read it.',
        ],
      ),
    ],
  };
  return [
    ...inEvery(runes, BEFORE),
    ...inEvery(level === 'easy' ? runesGoneOut : runesWithDigit, after),
    ...inEvery(shelf, BEFORE),
    ...inEvery(level === 'hard' ? shelfWithDigit : shelfAsleep, after),
    ...inEvery(table, [...BEFORE, ...after]),
  ];
}

function digitsAndDoorOn(level: Level): State[] {
  const onHard = (hard: Line, other: Line): Line => (level === 'hard' ? hard : other);
  const after = afterOn(level);
  const crate: Scene = {
    ...{ id: 'crate', skilled: 'strongman', digit: 1 },
    seen: [
      ['Pod skrzynią', 'Under the crate'],
      ['Na podłodze jest cyfra', 'There is a digit on the floor'],
    ],
    others: [
      ['Ciężka skrzynia', 'Heavy crate'],
      onHard(
        [
          'Coś pod nią jest. Trzeba kogoś naprawdę silnego.',
          'Something is under it. It takes somebody really strong.',
        ],
        [
          'Coś pod nią jest. Podniesie ją tylko Czerwony, czyli Siłacz.',
          'Something is under it. Only Red, the Strongman, can lift it.',
        ],
      ),
    ],
  };
  const shaft: Scene = {
    ...{ id: 'shaft', skilled: 'tiny', digit: 2 },
    seen: [
      ['W szybie', 'In the shaft'],
      ['Leży tu zakładka do książki, a na niej cyfra', 'A bookmark lies here, and on it a digit'],
    ],
    others: [
      ['Za wąsko', 'Too narrow'],
      onHard(
        ['W środku coś leży. Trzeba się tam wcisnąć.', 'Something lies inside. Somebody has to squeeze in.'],
        [
          'W środku coś leży. Wciśnie się tam tylko Żółty, czyli Mały.',
          'Something lies inside. Only Yellow, Tiny, can squeeze in.',
        ],
      ),
    ],
  };
  const doorName: Line = ['Drzwi biblioteki', 'Library door'];
  const waitingDoor: Scene = {
    ...{ id: 'door', skilled: null },
    seen: [
      doorName,
      ['Te drzwi czekają na zaklęcie.', 'This door is waiting for the spell.'],
      [
        'Ustawcie je w księgach, od pierwszej do czwartej.',
        'Set it in the books, from the first to the fourth.',
      ],
      ['Akcja je wypowie.', 'Action says it.'],
    ],
  };
  const typeDigits: Record<Level, Texts> = {
    easy: [
      ['Wpisz 3 cyfry i naciśnij OK.', 'Type 3 digits and press OK.'],
      [
        'Są pod skrzynią, w szybie i w trzeciej księdze.',
        'Look under the crate, in the shaft and in the third book.',
      ],
    ],
    normal: [['Wpisz 4 cyfry i naciśnij OK.', 'Type 4 digits and press OK.']],
    hard: [['Wpisz 5 cyfr i naciśnij OK.', 'Type 5 digits and press OK.']],
  };
  const keypad: Scene = {
    ...{ id: 'door', skilled: null, keypad: true },
    seen: [doorName, ...typeDigits[level]],
  };
  const openDoor: Scene = {
    ...{ id: 'door', skilled: null },
    seen: [
      ['Drzwi otwarte', 'The door is open'],
      ['Naciśnij Akcję, żeby wyjść z biblioteki.', 'Press Action to leave the library.'],
    ],
  };
  return [
    ...[crate, shaft].flatMap((scene) => inEvery(scene, [...BEFORE, ...after])),
    ...inEvery(waitingDoor, [...BEFORE, rightBooksOn(level)]),
    ...inEvery(keypad, after.slice(0, 1)),
    ...inEvery(openDoor, after.slice(1)),
  ];
}

function booksOn(level: Level): State[] {
  const names: Record<BookId, Line> = {
    book1: ['Pierwsza księga', 'First book'],
    book2: ['Druga księga', 'Second book'],
    book3: ['Trzecia księga', 'Third book'],
    book4: ['Czwarta księga', 'Fourth book'],
  };
  const openAt: Record<BookSign, Line> = {
    star: ['Otwarta na runie: gwiazda.', 'Open at the rune: star.'],
    moon: ['Otwarta na runie: księżyc.', 'Open at the rune: moon.'],
    heart: ['Otwarta na runie: serce.', 'Open at the rune: heart.'],
    drop: ['Otwarta na runie: kropla.', 'Open at the rune: drop.'],
  };
  const broken: Line = ['Zepsuty pulpit', 'Broken stand'];
  const notRepaired: Scene = {
    ...{ id: 'book3', skilled: 'handyman' },
    seen: [
      broken,
      ['Pulpit się zaciął i trzyma księgę.', 'The stand is jammed and holds the book shut.'],
      ['Akcja go naprawi.', 'Action fixes it.'],
    ],
    others: [
      broken,
      level === 'hard'
        ? [
            'Pulpit się zaciął i trzyma księgę. Musi go obejrzeć ktoś, kto umie naprawiać.',
            'The stand is jammed and holds the book shut. Somebody who can repair things must look.',
          ]
        : [
            'Pulpit się zaciął i trzyma księgę. Naprawi go tylko Pomarańczowy, czyli Złota rączka.',
            'The stand is jammed and holds the book shut. Only Orange, the Handyman, can fix it.',
          ],
    ],
  };
  const glowing: Scene = {
    ...{ id: 'book3', skilled: null, digit: 3 },
    seen: [
      ['Świecąca księga', 'Glowing book'],
      ['Obok runy świeci cyfra', 'A digit glows beside the rune'],
    ],
  };
  const ofBook = (id: BookId): State[] => {
    const scene = (...lines: Line[]): Scene => ({ id, skilled: null, seen: [names[id], ...lines] });
    const closed = scene(['Zamknięta. Akcja ją otworzy.', 'Closed. Action opens it.']);
    const resting = scene(
      ['Zaklęcie działa.', 'The spell works.'],
      ['Ta księga już odpoczywa.', 'This book is resting now.'],
    );
    const rest = ['thirdReady', ...HALF_DONE.filter((flag) => !flag.startsWith(id))];
    const open = BOOK_SIGNS.flatMap((sign) =>
      inEvery(scene(openAt[sign], ['Akcja przewróci kartkę.', 'Action turns the page.']), [
        [...rest, flagOf(id, sign)],
      ]),
    );
    if (id === 'book3') return [...inEvery(closed, [['thirdReady'], rest]), ...open];
    return [...inEvery(closed, [[], rest]), ...open, ...inEvery(resting, afterOn(level))];
  };
  return [
    ...inEvery(notRepaired, [[], HALF_DONE]),
    ...inEvery(glowing, afterOn(level)),
    ...BOOKS.flatMap(ofBook),
  ];
}

const ALL_STATES = LEVELS.flatMap((level) =>
  [...cluesOn(level), ...digitsAndDoorOn(level), ...booksOn(level)].map((state) => ({
    ...{ level, state },
    name: `${state.id} with [${state.flags.join()}]`,
  })),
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

describe.each(LEVELS)('Action on %s', (level) => {
  const LOOKED_AT = ['runes', 'shelf', 'table', 'crate', 'shaft'] as const;
  it.each<[ObjectId, readonly string[]]>([
    ...LOOKED_AT.map((id): [ObjectId, string[]] => [id, []]),
    ...[...LOOKED_AT, 'book3' as const].map((id): [ObjectId, string[]] => [id, saidOn(level)]),
  ])('opens the close-up where there is nothing else to do: %s with %o', (id, flags) => {
    for (const elf of ELF_IDS) {
      const play = at(level, id, [elf, ...others(elf)], flags);
      play.press(elf);
      expect(play.game.inspecting[elf]).toBe(id);
      expect([play.game.flags, play.game.toasts]).toEqual([flags, {}]);
    }
  });
});

describe.each(LEVELS)('the door on %s', (level) => {
  const code = codeIn(ROOMS[level]);
  const said = saidOn(level);

  it('has no keypad before the spell, also with the right books', () => {
    for (const flags of [...BEFORE, rightBooksOn(level)]) {
      const play = at(level, 'door', TWO, flags);
      play.act('tiny', { t: 'inspect' });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toBeNull();
      play.act('tiny', { t: 'keypad', digits: code });
      expect([play.game.flags, play.game.completed]).toEqual([flags, null]);
    }
  });

  it.each(['action', 'inspect'] as const)(
    'opens its keypad with %s after the spell, and after the right code it completes the room',
    (t) => {
      const play = at(level, 'door', TWO, said);
      play.act('tiny', { t });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 0 });
      const wrong = [...code].map((digit) => (Number(digit) + 1) % 10).join('');
      play.act('tiny', { t: 'keypad', digits: wrong });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 1 });
      expect(play.game.flags).toEqual(said);
      play.act('tiny', { t: 'keypad', digits: code });
      expect(play.game.flags).toEqual([...said, 'doorOpen']);
      expect(onTv(play).flatMap(({ id, open }) => (open ? [id] : []))).toEqual(['door']);
      expect(play.game.toasts.tiny?.text).toEqual(text('Klik! Drzwi otwarte!', 'Click! The door is open!'));
      expect(play.game.completed).toBeNull();
      play.press('tiny');
      expect(play.game.completed?.title).toEqual(
        text(
          'Cicho sza! Biblioteka otwarta. Coraz bliżej Mikołaja!',
          'Shhh! The library is open. Santa is getting closer!',
        ),
      );
    },
  );
});

describe('Hard', () => {
  const words = [
    ...['siłacz', 'złota rączk', 'mały', 'latark', 'tłumacz', 'słuch'],
    ...['strongman', 'handyman', 'tiny', 'uv', 'rune reader', 'keen ear'],
    ...['czerwon', 'pomarańcz', 'żółt', 'zielon', 'niebiesk', 'fiolet'],
    ...['red', 'orange', 'yellow', 'green', 'blue', 'purple'],
  ].map((word) => new RegExp(`(?<!\\p{L})${word}`, 'iu'));
  const named = (texts: readonly LocalizedText[]): string[] =>
    texts.flatMap(({ pl, en }) => [pl, en]).filter((one) => words.some((word) => word.test(one)));

  it('never names an elf or a color to those who cannot help, and has no picture of an elf', () => {
    const inCloseUps = (level: Level): string[] =>
      named(
        ROOMS[level].objects.flatMap(({ closeUps }) =>
          closeUps
            .filter(({ conditions }) => !conditions.some(({ type }) => type === 'skill'))
            .flatMap(({ title, lines }) => [title, ...lines.map((line) => line.text)]),
        ),
      );
    expect(inCloseUps('hard')).toEqual([]);
    // Six objects, in two languages.
    expect(inCloseUps('normal')).toHaveLength(12);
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
      expect(messages.length).toBeGreaterThan(20);
      expect(named(messages), level).toEqual([]);
    }
  });

  it('never has a 6 in its code, because there is one in the dictionary', () => {
    const codes = (level: Level) => Array.from({ length: 200 }, (_, seed) => codeIn(ROOMS[level], seed));
    expect(codes('hard').filter((code) => code.includes('6'))).toEqual([]);
    expect(codes('normal').some((code) => code.includes('6'))).toBe(true);
  });
});

const SEEDS = [TEST_SEED, 1, 2, 3, 4];
const COUNTS = [2, 3, 4, 5, 6];
/** Every choice of 2 to 6 elves. */
const CHOICES = ELF_IDS.reduce<ElfId[][]>(
  (choices, elf) => [...choices, ...choices.map((choice) => [...choice, elf])],
  [[]],
).filter(({ length }) => length >= 2);
/** From closed: one press for the star, four for the drop. */
const PRESSES: Record<Level, number> = { easy: 10, normal: 9, hard: 8 };

describe.each(LEVELS)('the whole rune library on %s', (level) => {
  const room = ROOMS[level];
  const started = (elves: number | readonly ElfId[], seed = TEST_SEED) =>
    new Solver(new Play(room, elves, seed));
  /** Every message that any phone has shown during the game. */
  function watched({ play }: Solver): string[] {
    const seen: string[] = [];
    const act = play.act.bind(play);
    play.act = (elf, action) => {
      const before = play.game.toasts[elf];
      act(elf, action);
      const toast = play.game.toasts[elf];
      if (toast && toast !== before && typeof toast.text === 'object') seen.push(toast.text.pl);
    };
    return seen;
  }
  const WRONG = [SILENCE, ...CHECK].map(({ pl }) => pl);
  const PAGES = Object.values(PAGE).map(({ pl }) => pl);
  const wrongIn = (messages: readonly string[]): string[] => messages.filter((one) => WRONG.includes(one));
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title.en, message).toBe(
      'Shhh! The library is open. Santa is getting closer!',
    );
  };

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i, and the door never says no',
    (count, seed) => {
      const solver = started(count, seed);
      const messages = watched(solver);
      solver.solve();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
      expect(messages.filter((one) => one === AWAKE.pl)).toHaveLength(1);
      expect(messages.filter((one) => PAGES.includes(one))).toHaveLength(PRESSES[level]);
    },
  );

  it('is completed by every choice of elves, also after one wrong spell', () => {
    expect(CHOICES).toHaveLength(57);
    for (const elves of CHOICES) {
      for (const mistake of [false, true]) {
        const solver = started(elves);
        const messages = watched(solver);
        solver.solve({ mistake });
        expectCompleted(solver, elves.join());
        expect(wrongIn(messages), elves.join()).toHaveLength(mistake ? 1 : 0);
      }
    }
  }, 20_000);

  it.each(COUNTS)('is completed by %i players who say the spell once with a closed book', (count) => {
    const solver = started(count);
    const messages = watched(solver);
    solver.solve({ mistake: true });
    expectCompleted(solver);
    expect(wrongIn(messages)).toEqual([level === 'easy' ? CHECK[3].pl : SILENCE.pl]);
  });

  it('is completed when the clues and the digits come before the repair', () => {
    const solver = started(4);
    solver.readClues();
    solver.findFirstDigits();
    solver.repair();
    solver.turnPages();
    expect(solver.saySpell()).toBe(true);
    solver.leave();
    expectCompleted(solver);
  });

  describe.each([false, true])('when a player disappears and comes back: %s', (isBack) => {
    it.each(ELF_IDS)('keeps the runes and is completed although %s disappeared in the middle', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      solver.repair();
      solver.readClues();
      solver.turnPages({ presses: 3 });
      const [signs, { flags }] = [signsOnTv(play), play.game];
      expect(signs.filter((sign) => sign !== null).length).toBeGreaterThan(1);
      play.lose(elf);
      if (isBack) play.comeBack(elf);
      expect([signsOnTv(play), play.game.flags]).toEqual([signs, flags]);
      const messages = watched(solver);
      solver.turnPages();
      expect(solver.saySpell()).toBe(true);
      solver.findFirstDigits();
      solver.leave();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
    });
  });
});
