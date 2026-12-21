import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { isFree } from '../../src/shared/game/floor';
import type { GameState } from '../../src/shared/game/gameState';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv } from '../../src/shared/game/tvView';
import { DIRECTIONS, neighbour } from '../../src/shared/grid/direction';
import type { Tile } from '../../src/shared/grid/tile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { COOKIE_SIGNS, type CookieSign } from '../../src/shared/rooms/objects';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import { ALL_PATTERNS, CLUE_MEANINGS, ROWS, Solver, type Pattern } from './testGingerbreadKitchen';

// The Gingerbread Kitchen on every level, see the tables of spec 030. They are written by hand, so that a mistake in the
// room file cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('gingerbread-kitchen', ROOMS_DIR, level)]),
) as Record<Level, Room>;

/** `#` has icing, `-` is plain; the rows are counted from the oven. */
const rows = (star: string, heart: string, moon: string): Pattern => {
  const read = (marks: string): boolean[] => [...marks].map((mark) => mark === '#');
  return { star: read(star), heart: read(heart), moon: read(moon) };
};
const RECIPES: Record<Level, Pattern> = {
  easy: rows('####', '#---', '-##-'),
  normal: rows('#--#', '-##-', '###-'),
  hard: rows('-##-', '###-', '-###'),
};

type CookieId = `${CookieSign}${(typeof ROWS)[number]}`;
const COOKIES = COOKIE_SIGNS.flatMap((sign) =>
  ROWS.map((row, i) => ({
    ...{ id: `${sign}${row}` as CookieId, sign, i },
    tile: { x: { star: 5, heart: 7, moon: 9 }[sign], y: 2 * row },
  })),
);
const COOKIE_IDS = COOKIES.map(({ id }) => id);
const iced = (id: CookieId): string => `${id}Iced`;
/** The flags of this picture. */
const icingOf = (pattern: Pattern): string[] =>
  COOKIES.filter(({ sign, i }) => pattern[sign][i]).map(({ id }) => iced(id));

/** The light bands on the floor, one under every row of cookies. */
const TRAYS = ROWS.map((row) => ({
  id: `row${row}`,
  tiles: [5, 6, 7, 8, 9].map((x) => ({ x, y: 2 * row })),
}));

/** A tile from which only this object is in reach. */
const NEXT_TO: Record<ObjectId, Tile> = {
  door: { x: 10, y: 0 },
  oven: { x: 7, y: 1 },
  runes: { x: 0, y: 2 },
  ...(Object.fromEntries(COOKIES.map(({ id, tile }) => [id, tile])) as Record<CookieId, Tile>),
  shelf: { x: 3, y: 1 },
  table: { x: 11, y: 7 },
  crate: { x: 11, y: 3 },
  shaft: { x: 2, y: 9 },
};
type ObjectId = 'door' | 'oven' | 'runes' | CookieId | 'shelf' | 'table' | 'crate' | 'shaft';

const text = (pl: string, en: string): LocalizedText => ({ pl, en });

/** The same game with this elf next to the object. */
const movedTo = (game: GameState, elf: ElfId, id: ObjectId): GameState => ({
  ...game,
  tiles: { ...game.tiles, [elf]: NEXT_TO[id] },
});

/** A game in which the first elf stands next to the object. */
function at(level: Level, id: ObjectId, elves: readonly ElfId[], flags: readonly string[] = []): Play {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = new Play(ROOMS[level], elves, TEST_SEED);
  play.game = { ...movedTo(play.game, elf, id), flags };
  return play;
}

const viewOf = (play: Play, elf: ElfId): PhoneView => viewForPhone(play.game, play.lobby, elf, play.room);
const TWO = ['tiny', 'keenEar'] as const;
const others = (elf: ElfId): ElfId[] => ELF_IDS.filter((other) => other !== elf);
const openOnTv = ({ game, lobby, room }: Play): string[] =>
  viewForTv(game, lobby, room, TEST_ROOM_INFO).objects.flatMap(({ id, open }) => (open ? [id] : []));
const sorted = (flags: readonly string[]): string[] => [...flags].sort();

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

describe.each(LEVELS)('the floor of the gingerbread kitchen on %s', (level) => {
  const room = ROOMS[level];
  const atStart = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
  /** What a player can use or look at. */
  const useful = room.objects.filter(({ rules, closeUps }) => rules.length + closeUps.length > 0);

  it('has only the four trays as objects that nobody can use', () => {
    const others = room.objects.filter((object) => !useful.includes(object));
    expect(others.map(({ id, look }) => [id, look])).toEqual(TRAYS.map(({ id }) => [id, 'tray']));
  });

  it('has the size, the elves and the objects of the spec, and no items and no plates', () => {
    expect(room).toMatchObject({ cols: 14, rows: 10, tileWidth: 72, items: [], plates: [] });
    expect(room.darkUntil).toBeUndefined();
    expect(Object.fromEntries(ELF_IDS.map((elf) => [elf, nameOf(room.startTiles[elf])]))).toEqual({
      ...{ strongman: '1,6', handyman: '2,6', tiny: '3,6' },
      ...{ uvTorch: '1,7', runeReader: '2,7', keenEar: '3,7' },
    });
    expect(
      room.objects.map(({ id, look, sign, tiles, blocks, openWhen }) => [
        ...[id, look, sign, tiles.map(nameOf).join(' ')],
        ...[blocks, openWhen],
      ]),
    ).toEqual([
      ['door', 'door', undefined, '10,0 11,0', false, 'doorOpen'],
      ['oven', 'boiler', undefined, '7,0 8,0', true, 'baked'],
      ['runes', 'runeBoard', undefined, '0,2 0,3', false, null],
      ['row1', 'tray', undefined, '5,2 6,2 7,2 8,2 9,2', false, null],
      ['row2', 'tray', undefined, '5,4 6,4 7,4 8,4 9,4', false, null],
      ['row3', 'tray', undefined, '5,6 6,6 7,6 8,6 9,6', false, null],
      ['row4', 'tray', undefined, '5,8 6,8 7,8 8,8 9,8', false, null],
      ['star1', 'cookie', 'star', '5,2', false, 'star1Iced'],
      ['star2', 'cookie', 'star', '5,4', false, 'star2Iced'],
      ['star3', 'cookie', 'star', '5,6', false, 'star3Iced'],
      ['star4', 'cookie', 'star', '5,8', false, 'star4Iced'],
      ['heart1', 'cookie', 'heart', '7,2', false, 'heart1Iced'],
      ['heart2', 'cookie', 'heart', '7,4', false, 'heart2Iced'],
      ['heart3', 'cookie', 'heart', '7,6', false, 'heart3Iced'],
      ['heart4', 'cookie', 'heart', '7,8', false, 'heart4Iced'],
      ['moon1', 'cookie', 'moon', '9,2', false, 'moon1Iced'],
      ['moon2', 'cookie', 'moon', '9,4', false, 'moon2Iced'],
      ['moon3', 'cookie', 'moon', '9,6', false, 'moon3Iced'],
      ['moon4', 'cookie', 'moon', '9,8', false, 'moon4Iced'],
      ['shelf', 'shelf', undefined, '2,0 3,0 4,0', true, null],
      ['table', 'table', undefined, '11,8 12,8', true, null],
      ['crate', 'crate', undefined, '12,3', true, null],
      ['shaft', 'shaft', undefined, '2,9', false, null],
    ]);
  });

  it('says from where the flat objects are used, and the others from the tiles next to them', () => {
    const useFromOf = (id: string) =>
      room.objects
        .find((one) => one.id === id)
        ?.useFrom.map(nameOf)
        .sort();
    for (const { id, tile } of COOKIES) expect(useFromOf(id), id).toEqual([nameOf(tile)]);
    expect(useFromOf('door')).toEqual(['10,0', '11,0']);
    expect(useFromOf('runes')).toEqual(['0,2', '0,3']);
    expect(useFromOf('shaft')).toEqual(['1,9', '2,8', '2,9', '3,9']);
    expect(useFromOf('oven')).toEqual(['6,0', '7,1', '8,1', '9,0']);
    expect(useFromOf('shelf')).toEqual(['1,0', '2,1', '3,1', '4,1', '5,0']);
  });

  it('never has two objects in reach of one free tile', () => {
    const names = useful.flatMap(({ useFrom }) =>
      useFrom.filter((tile) => isFree({}, atStart, tile)).map(nameOf),
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('has a tile next to every object from which only this one is in reach', () => {
    expect(Object.keys(NEXT_TO).sort()).toEqual(useful.map(({ id }) => id).sort());
    for (const [id, tile] of Object.entries(NEXT_TO)) {
      expect(isFree({}, atStart, tile), id).toBe(true);
      const inReach = useful.filter(({ useFrom }) => useFrom.some((one) => nameOf(one) === nameOf(tile)));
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
    const star = ['Piernikowa gwiazdka', 'Gingerbread star'];
    const heart = ['Piernikowe serce', 'Gingerbread heart'];
    const moon = ['Piernikowy księżyc', 'Gingerbread moon'];
    expect(room.objects.map(({ name }) => [name?.pl, name?.en])).toEqual([
      ['Drzwi kuchni', 'Kitchen door'],
      ['Piec', 'Oven'],
      ['Tablica z runami', 'Board with runes'],
      ...TRAYS.map(() => [undefined, undefined]),
      ...[star, star, star, star],
      ...[heart, heart, heart, heart],
      ...[moon, moon, moon, moon],
      ['Półka z przyprawami', 'Shelf of spices'],
      ['Stół z przepisem', 'Table with the recipe'],
      ['Skrzynia z mąką', 'Crate of flour'],
      ['Szyb', 'Shaft'],
    ]);
  });
});

describe.each(LEVELS)('the bands on the floor on %s', (level) => {
  const room = ROOMS[level];
  const cookieAt = (tile: Tile) => COOKIES.find((cookie) => nameOf(cookie.tile) === nameOf(tile));

  it('go from the star to the moon of every row, and come before the cookies in the file', () => {
    const ids = room.objects.map(({ id }) => id);
    const firstCookie = Math.min(...COOKIE_IDS.map((id) => ids.indexOf(id)));
    TRAYS.forEach(({ id, tiles }, i) => {
      expect(room.objects.find((object) => object.id === id)?.tiles, id).toEqual(tiles);
      expect(ids.indexOf(id), id).toBeLessThan(firstCookie);
      const inRow = COOKIES.filter((cookie) => cookie.i === i);
      expect(tiles.flatMap((tile) => cookieAt(tile)?.id ?? [])).toEqual(
        inRow.map(({ id: cookie }) => cookie),
      );
      expect([tiles[0], tiles.at(-1)]).toEqual([inRow[0]?.tile, inRow.at(-1)?.tile]);
    });
  });

  it.each([
    ['at the start', []],
    ['after the baking', [...icingOf(RECIPES[level]), 'ovenReady', 'baked']],
  ])('do nothing by themselves %s', (_when, flags) => {
    for (const tile of TRAYS.flatMap(({ tiles }) => tiles)) {
      const play = new Play(room, TWO, TEST_SEED);
      const { tiles } = play.game;
      play.game = { ...play.game, flags, tiles: { ...tiles, tiny: neighbour(tile, 'ne') } };
      play.act('tiny', { t: 'move', dir: 'sw' });
      expect(play.game.tiles.tiny, nameOf(tile)).toEqual(tile);
      const cookie = cookieAt(tile);
      const name = room.objects.find(({ id }) => id === cookie?.id)?.name ?? null;
      expect(viewOf(play, 'tiny').nearby, nameOf(tile)).toEqual(name);
      play.press('tiny');
      if (cookie === undefined) {
        expect(play.game.toasts.tiny?.text, nameOf(tile)).toBe('nothingHere');
        expect(play.game.flags).toEqual(flags);
      } else {
        expect(play.game.toasts.tiny?.text, nameOf(tile)).toEqual(flags.length > 0 ? LEAVE_IT : ICING_ON);
      }
    }
  });

  it('change nothing for the Magnifier', () => {
    const bare = { ...room, objects: room.objects.filter(({ look }) => look !== 'tray') };
    expect(bare.objects).toHaveLength(room.objects.length - TRAYS.length);
    for (const tile of TRAYS.flatMap(({ tiles }) => tiles)) {
      const [withTrays, without] = [room, bare].map((one) => {
        const play = new Play(one, TWO, TEST_SEED);
        play.game = { ...play.game, tiles: { ...play.game.tiles, tiny: tile } };
        play.act('tiny', { t: 'inspect' });
        return play.game;
      });
      expect(withTrays, nameOf(tile)).toEqual(without);
    }
  });

  it('look the same on the TV with any icing, after the baking, and for 2 and 6 players', () => {
    const expected = TRAYS.map(({ id, tiles }) => ({ id, look: 'tray', tiles, open: false }));
    const allIced = COOKIE_IDS.map(iced);
    for (const elves of [TWO, ELF_IDS]) {
      for (const flags of [[], allIced, [...icingOf(RECIPES[level]), 'ovenReady', 'baked']]) {
        const play = at(level, 'oven', elves, flags);
        const { objects } = viewForTv(play.game, play.lobby, play.room, TEST_ROOM_INFO);
        expect(objects.filter(({ look }) => look === 'tray')).toEqual(expected);
      }
    }
  });
});

const ICING_ON = text('Piernik ma lukier!', 'The gingerbread has icing!');
const ICING_OFF = text('Lukier zlizany. Mniam!', 'You licked the icing off. Yum!');
const LEAVE_IT = text(
  'Gotowe! Tych pierników już nie ruszamy.',
  'Done! We leave this gingerbread alone now.',
);
const OVEN_FIXED = text(
  'Drzwiczki naprawione! Piec może już piec.',
  'The oven door is fixed! We can bake now.',
);
const CHECK: Record<CookieSign, LocalizedText> = {
  star: text('Jeszcze nie. Sprawdźcie gwiazdki!', 'Not yet. Check the stars!'),
  heart: text('Jeszcze nie. Sprawdźcie serca!', 'Not yet. Check the hearts!'),
  moon: text('Jeszcze nie. Sprawdźcie księżyce!', 'Not yet. Check the moons!'),
};
const DIFFERENT = text(
  'Jeszcze nie. W przepisie lukier jest inaczej.',
  'Not yet. The icing in the recipe is different.',
);
const BAKED = text('Upieczone! Ale pachnie!', 'Baked! What a smell!');

describe.each(LEVELS)('the icing on %s', (level) => {
  /** Nothing done, the oven repaired, the whole recipe, only other cookies. */
  const BEFORE = [[], ['ovenReady'], ['ovenReady', ...icingOf(RECIPES[level])], ['star2Iced', 'moon4Iced']];

  it.each(COOKIE_IDS)('of %s comes and goes with every press, and nothing else changes', (id) => {
    for (const before of BEFORE) {
      const start = before.filter((flag) => flag !== iced(id));
      const play = at(level, id, TWO, start);
      const open = openOnTv(play);
      for (const isOn of [true, false, true]) {
        play.press('tiny');
        expect(play.game.toasts.tiny?.text).toEqual(isOn ? ICING_ON : ICING_OFF);
        expect(sorted(play.game.flags)).toEqual(sorted(isOn ? [...start, iced(id)] : start));
        expect(sorted(openOnTv(play))).toEqual(sorted(isOn ? [...open, id] : open));
        expect(play.game.inspecting).toEqual({});
      }
    }
  });

  it.each(COOKIE_IDS)('of %s never changes after the baking', (id) => {
    for (const icing of [icingOf(RECIPES[level]), [], [iced(id)]]) {
      const flags = [...icing, 'ovenReady', 'baked'];
      const play = at(level, id, TWO, flags);
      play.press('tiny');
      expect(play.game.toasts.tiny?.text).toEqual(LEAVE_IT);
      expect(play.game.flags).toEqual(flags);
    }
  });
});

describe.each(LEVELS)('a double tap on %s', (level) => {
  it.each(COOKIE_IDS)('on %s puts the icing on once, and takes it off once', (id) => {
    const play = at(level, id, TWO);
    for (const message of [ICING_ON, ICING_OFF]) {
      play.press('tiny');
      const once = play.game;
      expect(once.toasts.tiny?.text).toEqual(message);
      play.tapAgain('tiny');
      expect(play.game).toBe(once);
    }
  });

  it('repairs the oven and does not bake, but a press after the pause does', () => {
    const icing = icingOf(RECIPES[level]);
    const play = at(level, 'oven', ['handyman', ...others('handyman')], icing);
    play.press('handyman');
    const repaired = play.game;
    expect([repaired.flags, repaired.toasts.handyman?.text]).toEqual([[...icing, 'ovenReady'], OVEN_FIXED]);
    play.tapAgain('handyman');
    expect(play.game).toBe(repaired);
    play.press('handyman');
    expect(play.game.flags).toContain('baked');
    expect(play.game.toasts.handyman?.text).toEqual(BAKED);
  });
});

const isSame = (a: readonly boolean[], b: readonly boolean[]): boolean => a.every((one, i) => one === b[i]);
/** What the oven says to this picture, as the spec describes it. */
function answerTo(level: Level, pattern: Pattern): LocalizedText {
  const wrong = COOKIE_SIGNS.find((sign) => !isSame(pattern[sign], RECIPES[level][sign]));
  if (wrong === undefined) return BAKED;
  return level === 'easy' ? CHECK[wrong] : DIFFERENT;
}

describe.each(LEVELS)('the oven on %s', (level) => {
  const answers = ALL_PATTERNS.map((pattern) => ({
    icing: icingOf(pattern),
    answer: answerTo(level, pattern),
  }));

  it('is tried with every pattern, and one of them is right', () => {
    expect(new Set(answers.map(({ icing }) => icing.join())).size).toBe(4096);
    expect(answers.filter(({ answer }) => answer === BAKED).map(({ icing }) => icing)).toEqual([
      icingOf(RECIPES[level]),
    ]);
  });

  it.each(['handyman', 'keenEar'] as const)('repaired and used by %s bakes only the recipe', (elf) => {
    const play = at(level, 'oven', [elf, ...others(elf)]);
    const { game } = play;
    for (const { icing, answer } of answers) {
      const flags = ['ovenReady', ...icing];
      play.game = { ...game, flags };
      play.press(elf);
      const name = icing.join();
      expect(play.game.toasts[elf]?.text, name).toEqual(answer);
      expect(play.game.flags, name).toEqual(answer === BAKED ? [...flags, 'baked'] : flags);
    }
  });

  it.each(['handyman', 'keenEar'] as const)('not repaired and used by %s never bakes', (elf) => {
    const play = at(level, 'oven', [elf, ...others(elf)]);
    const { game } = play;
    const isRepaired = elf === 'handyman';
    for (const { icing } of answers) {
      play.game = { ...game, flags: icing };
      play.press(elf);
      const name = icing.join();
      expect(play.game.flags, name).toEqual(isRepaired ? [...icing, 'ovenReady'] : icing);
      expect(play.game.toasts[elf]?.text, name).toEqual(isRepaired ? OVEN_FIXED : undefined);
      expect(play.game.inspecting[elf], name).toBe(isRepaired ? undefined : 'oven');
    }
  });

  it('stays repaired, and is repaired by everybody when the Handyman is not on the floor', () => {
    for (const elf of others('handyman')) {
      const all = [elf, ...others(elf)].filter((one) => one !== 'handyman');
      const play = at(level, 'oven', all);
      play.press(elf);
      expect([play.game.flags, play.game.toasts[elf]?.text], elf).toEqual([['ovenReady'], OVEN_FIXED]);
      for (let i = 0; i < 2; i++) {
        play.press(elf);
        expect(play.game.flags, elf).toEqual(['ovenReady']);
      }
    }
  });

  it('shows its close-up after the baking, and changes nothing', () => {
    const flags = [...icingOf(RECIPES[level]), 'ovenReady', 'baked'];
    for (const elf of ELF_IDS) {
      const play = at(level, 'oven', [elf, ...others(elf)], flags);
      play.press(elf);
      expect([play.game.flags, play.game.toasts, play.game.inspecting[elf]]).toEqual([flags, {}, 'oven']);
    }
  });
});

describe('the oven on easy', () => {
  it.each([
    ['a star is missing', rows('##-#', '#---', '-##-'), CHECK.star],
    ['one heart too many has icing', rows('####', '#-#-', '-##-'), CHECK.heart],
    ['the first heart is plain', rows('####', '----', '-##-'), CHECK.heart],
    ['one moon too many has icing', rows('####', '#---', '-###'), CHECK.moon],
    ['a moon is missing', rows('####', '#---', '-#--'), CHECK.moon],
    ['a star and a moon are wrong', rows('-###', '#---', '####'), CHECK.star],
    ['a star is missing and one heart has too much', rows('###-', '##--', '-##-'), CHECK.star],
    ['nothing has icing', rows('----', '----', '----'), CHECK.star],
  ])('names the first shape that is not right when %s', (_name, pattern, answer) => {
    const play = at('easy', 'oven', TWO, ['ovenReady', ...icingOf(pattern)]);
    play.press('tiny');
    expect(play.game.toasts.tiny?.text).toEqual(answer);
  });
});

const CLUE_KEEPERS = { runes: 'runeReader', shelf: 'keenEar', table: 'uvTorch' } as const;

describe.each(LEVELS)('the clues about the icing on %s', (level) => {
  type Allows = (pattern: Pattern) => boolean;
  /** What the elf with the skill reads at the start, as a key of `CLUE_MEANINGS`. */
  const clueAt = (id: keyof typeof CLUE_KEEPERS): Allows => {
    const elf = CLUE_KEEPERS[id];
    const clue = look(level, id, [elf, ...others(elf)], [])
      .lines.map(({ pl }) => pl)
      .join(' / ');
    const meaning = CLUE_MEANINGS[clue];
    if (meaning === undefined) throw new Error(`no meaning for ${clue}`);
    return meaning;
  };
  const clues = { runes: clueAt('runes'), shelf: clueAt('shelf'), table: clueAt('table') };
  const allowedBy = (some: readonly Allows[]): Pattern[] =>
    ALL_PATTERNS.filter((pattern) => some.every((allows) => allows(pattern)));
  const without = (left: keyof typeof clues): number =>
    allowedBy(Object.entries(clues).flatMap(([id, allows]) => (id === left ? [] : [allows]))).length;

  it('fit together only the pattern of the spec', () => {
    expect(allowedBy(Object.values(clues))).toEqual([RECIPES[level]]);
  });

  it('leave at least two patterns without any one of them', () => {
    const expected = { easy: [16, 16, 16], normal: [16, 2, 16], hard: [15, 16, 16] }[level];
    expect([without('runes'), without('shelf'), without('table')]).toEqual(expected);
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

const HALF_DONE = ['star1Iced', 'heart2Iced', 'moon2Iced'];
const inEvery = (scene: Scene, flagsList: readonly (readonly string[])[]): State[] =>
  flagsList.map((flags) => ({ ...scene, flags }));
const bakedOn = (level: Level): string[] => [...icingOf(RECIPES[level]), 'ovenReady', 'baked'];
const BEFORE = [[], HALF_DONE, [...HALF_DONE, 'ovenReady']];
const afterOn = (level: Level): string[][] => [bakedOn(level), [...bakedOn(level), 'doorOpen']];

function cluesOn(level: Level): State[] {
  const onHard = (hard: Line, other: Line): Line => (level === 'hard' ? hard : other);
  const after = afterOn(level);
  const runes: Record<Level, Texts> = {
    easy: [
      ['„Wszystkie gwiazdki', '“All the stars'],
      ['mają lukier.”', 'have icing.”'],
    ],
    normal: [
      ['„Gwiazdki z lukrem:', '“Stars with icing:'],
      ['tylko rząd pierwszy i czwarty.”', 'only the first and the fourth row.”'],
    ],
    hard: [
      ['„Dwie gwiazdki mają lukier.', '“Two stars have icing.'],
      [
        'Są w sąsiednich rzędach, ale żadna w skrajnym.”',
        'They are in neighbouring rows, but neither in an end row.”',
      ],
    ],
  };
  const mouse: Record<Level, Texts> = {
    easy: [
      ['„Z serc lukier ma', '“Of the hearts, only the one'],
      ['tylko to w pierwszym rzędzie.”', 'in the first row has icing.”'],
    ],
    normal: [
      [
        '„Serce ma lukier zawsze tam, gdzie gwiazdka w jego rzędzie go nie ma,',
        '“A heart has icing wherever the star in its row has none,',
      ],
      ['i tylko tam.”', 'and only there.”'],
    ],
    hard: [
      [
        '„Księżyc ma lukier, gdy gwiazdka i serce w jego rzędzie są takie same:',
        '“A moon has icing when the star and the heart in its row are the same:',
      ],
      ['oba z lukrem albo oba bez. Inaczej nie.”', 'both with icing or both without. Otherwise not.”'],
    ],
  };
  const glow: Line = ['Świeci przepis:', 'The recipe glows:'];
  const recipe: Record<Level, Texts> = {
    easy: [
      glow,
      [
        '„Księżyce z lukrem: tylko rząd drugi i trzeci.”',
        '“Moons with icing: only the second and the third row.”',
      ],
    ],
    normal: [
      glow,
      [
        '„W każdym rzędzie dwa pierniki z lukrem, w ostatnim tylko jeden.”',
        '“Two with icing in every row, but only one in the last row.”',
      ],
    ],
    hard: [
      ['„Piec 8 minut.', '“Bake for 8 minutes.'],
      [
        'Tylko jedno serce jest bez lukru: w ostatnim rzędzie, w którym gwiazdka też go nie ma.”',
        'Only one heart is plain: in the last row where the star is plain, too.”',
      ],
    ],
  };
  const runeBoard: Scene = {
    ...{ id: 'runes', skilled: 'runeReader' },
    seen: [['Runy elfów', 'Elf runes'], ...runes[level]],
    others: [
      ['Dziwne znaki', 'Strange signs'],
      onHard(
        ['Ktoś musi znać stare pismo elfów.', 'Somebody has to know the old elf writing.'],
        [
          'Runy przeczyta tylko Niebieski, czyli Tłumacz run.',
          'Only Blue, the Rune Reader, can read the runes.',
        ],
      ),
    ],
  };
  const shelfForOthers: Texts = [
    ['Półka z przyprawami', 'Shelf of spices'],
    onHard(
      [
        'Ktoś tu cichutko piszczy. Trzeba bardzo dobrego ucha.',
        'Somebody squeaks very quietly. It takes a very good ear.',
      ],
      [
        'Ktoś tu cichutko piszczy. Usłyszy go tylko Fioletowy, czyli Słuch.',
        'Somebody squeaks very quietly. Only Purple, the Keen Ear, can hear it.',
      ],
    ),
  ];
  const whispers: Line = ['Mysz szepcze', 'A mouse whispers'];
  const shelf: Scene = {
    ...{ id: 'shelf', skilled: 'keenEar', others: shelfForOthers },
    seen: [whispers, ...mouse[level]],
  };
  const shelfWithDigit: Scene = {
    ...{ id: 'shelf', skilled: 'keenEar', digit: 5, others: shelfForOthers },
    seen: [whispers, ['„Mniam! Zapamiętaj cyfrę”', '“Yum! Remember the digit”']],
  };
  const shelfWithCrumbs: Scene = {
    ...{ id: 'shelf', skilled: null },
    seen: [
      ['Półka z przyprawami', 'Shelf of spices'],
      ['Mysz je okruszki piernika.', 'The mouse is eating gingerbread crumbs.'],
      ['Nie ma czasu na rozmowy.', 'It has no time to talk.'],
    ],
  };
  const tableForOthers: Texts = [
    ['Pusta kartka', 'Empty sheet'],
    onHard(
      [
        'Przepis wygląda na pusty, ale tylko w zwykłym świetle.',
        'The recipe looks empty, but only in ordinary light.',
      ],
      [
        'Przepis wygląda na pusty. Przeczyta go tylko Zielony, czyli Latarka UV.',
        'The recipe looks empty. Only Green, the UV Torch, can read it.',
      ],
    ),
  ];
  const torch: Line = ['Latarka UV', 'UV Torch'];
  const table: Scene = {
    ...{ id: 'table', skilled: 'uvTorch', others: tableForOthers },
    seen: [torch, ...recipe[level]],
  };
  const tableWithDigit: Scene = {
    ...{ id: 'table', skilled: 'uvTorch', digit: 4, others: tableForOthers },
    seen: [torch, ['Na przepisie świeci cyfra', 'A digit glows on the recipe']],
  };
  const tableOnEasy: Scene = {
    ...{ id: 'table', skilled: null },
    seen: [
      ['Stół z przepisem', 'Table with the recipe'],
      ['Przepis się udał. Brawo!', 'The recipe worked. Bravo!'],
    ],
  };
  return [
    ...inEvery(runeBoard, [...BEFORE, ...after]),
    ...inEvery(shelf, BEFORE),
    ...inEvery(level === 'hard' ? shelfWithDigit : shelfWithCrumbs, after),
    ...inEvery(table, BEFORE),
    ...inEvery(level === 'easy' ? tableOnEasy : tableWithDigit, after),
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
      ['Ktoś napisał mąką cyfrę', 'Somebody wrote a digit in flour'],
    ],
    others: [
      ['Za wąsko', 'Too narrow'],
      onHard(
        [
          'W środku coś się bieli. Trzeba się tam wcisnąć.',
          'Something white is inside. Somebody has to squeeze in.',
        ],
        [
          'W środku coś się bieli. Wciśnie się tam tylko Żółty, czyli Mały.',
          'Something white is inside. Only Yellow, Tiny, can squeeze in.',
        ],
      ),
    ],
  };
  const doorName: Line = ['Drzwi kuchni', 'Kitchen door'];
  const waitingDoor: Scene = {
    ...{ id: 'door', skilled: null },
    seen: [
      doorName,
      ['Te drzwi czekają na zapach pierników.', 'This door is waiting for the smell of gingerbread.'],
    ],
  };
  const typeDigits: Record<Level, Texts> = {
    easy: [
      ['Wpisz 3 cyfry i naciśnij OK.', 'Type 3 digits and press OK.'],
      ['Są pod skrzynią, w szybie i na piecu.', 'Look under the crate, in the shaft and at the oven.'],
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
      ['Naciśnij Akcję, żeby wyjść z kuchni.', 'Press Action to leave the kitchen.'],
    ],
  };
  return [
    ...[crate, shaft].flatMap((scene) => inEvery(scene, [...BEFORE, ...after])),
    ...inEvery(waitingDoor, BEFORE),
    ...inEvery(keypad, after.slice(0, 1)),
    ...inEvery(openDoor, after.slice(1)),
  ];
}

function ovenOn(level: Level): State[] {
  const broken: Line = ['Zepsuty piec', 'Broken oven'];
  const notRepaired: Scene = {
    ...{ id: 'oven', skilled: 'handyman' },
    seen: [
      broken,
      ['Drzwiczki odpadły.', 'The oven door has come off.'],
      ['Akcja je naprawi.', 'Action fixes it.'],
    ],
    others: [
      broken,
      level === 'hard'
        ? [
            'Drzwiczki odpadły. Musi je obejrzeć ktoś, kto umie naprawiać.',
            'The oven door has come off. Somebody who can repair things must look.',
          ]
        : [
            'Drzwiczki odpadły. Naprawi je tylko Pomarańczowy, czyli Złota rączka.',
            'The oven door has come off. Only Orange, the Handyman, can fix it.',
          ],
    ],
  };
  const repaired: Scene = {
    ...{ id: 'oven', skilled: null },
    seen: [
      ['Piec', 'Oven'],
      ['Zróbcie lukier jak w przepisie.', 'Do the icing as in the recipe.'],
      ['Rzędy liczcie od pieca.', 'Count the rows from the oven.'],
      ['Akcja upiecze pierniki.', 'Action bakes the gingerbread.'],
    ],
  };
  const hot: Scene = {
    ...{ id: 'oven', skilled: null, digit: 3 },
    seen: [
      ['Gorący piec', 'Hot oven'],
      ['Na piecu, w parze, widać cyfrę', 'A digit shows in the steam on the oven'],
    ],
  };
  return [
    ...inEvery(notRepaired, [[], HALF_DONE, icingOf(RECIPES[level])]),
    ...inEvery(repaired, [['ovenReady'], ['ovenReady', ...icingOf(RECIPES[level])]]),
    ...inEvery(hot, afterOn(level)),
  ];
}

function cookiesOn(level: Level): State[] {
  const names: Record<CookieSign, Line> = {
    star: ['Piernikowa gwiazdka', 'Gingerbread star'],
    heart: ['Piernikowe serce', 'Gingerbread heart'],
    moon: ['Piernikowy księżyc', 'Gingerbread moon'],
  };
  const count: Line = ['Rzędy liczcie od pieca.', 'Count the rows from the oven.'];
  return COOKIES.flatMap(({ id, sign }) => {
    const scene = (...lines: Line[]): Scene => ({ id, skilled: null, seen: [names[sign], ...lines] });
    const plain = scene(['Jeszcze bez lukru. Akcja go doda.', 'No icing yet. Action adds it.'], count);
    const withIcing = scene(['Ma lukier. Akcja go zdejmie.', 'It has icing. Action takes it off.'], count);
    const baked = scene(
      ['Upieczony i pachnący!', 'Baked, and it smells lovely!'],
      ['To dla Mikołaja.', 'This is for Santa.'],
    );
    const rest = HALF_DONE.filter((flag) => flag !== iced(id));
    return [
      ...inEvery(plain, [[], [...rest, 'ovenReady']]),
      ...inEvery(withIcing, [[iced(id)], [...rest, iced(id), 'ovenReady']]),
      ...inEvery(baked, afterOn(level)),
    ];
  });
}

const ALL_STATES = LEVELS.flatMap((level) =>
  [...cluesOn(level), ...digitsAndDoorOn(level), ...ovenOn(level), ...cookiesOn(level)].map((state) => ({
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
  it.each(['runes', 'shelf', 'table', 'crate', 'shaft', 'door'] as const)(
    'opens the close-up where there is nothing else to do: %s',
    (id) => {
      for (const elf of ELF_IDS) {
        const play = at(level, id, [elf, ...others(elf)]);
        play.press(elf);
        expect(play.game.inspecting[elf]).toBe(id);
        expect([play.game.flags, play.game.toasts]).toEqual([[], {}]);
      }
    },
  );
});

describe.each(LEVELS)('the door on %s', (level) => {
  const code = codeIn(ROOMS[level]);
  const baked = bakedOn(level);

  it('has no keypad before the baking', () => {
    for (const flags of [...BEFORE, ['ovenReady', ...icingOf(RECIPES[level])]]) {
      const play = at(level, 'door', TWO, flags);
      play.press('tiny');
      expect(viewOf(play, 'tiny').closeUp?.keypad).toBeNull();
      play.act('tiny', { t: 'keypad', digits: code });
      expect([play.game.flags, play.game.completed]).toEqual([flags, null]);
    }
  });

  it.each(['action', 'inspect'] as const)(
    'opens its keypad with %s after the baking, and after the right code it completes the room',
    (t) => {
      const play = at(level, 'door', TWO, baked);
      play.act('tiny', { t });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 0 });
      const wrong = [...code].map((digit) => (Number(digit) + 1) % 10).join('');
      play.act('tiny', { t: 'keypad', digits: wrong });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 1 });
      expect(play.game.flags).toEqual(baked);
      play.act('tiny', { t: 'keypad', digits: code });
      expect(play.game.flags).toEqual([...baked, 'doorOpen']);
      expect(openOnTv(play)).toContain('door');
      expect(play.game.toasts.tiny?.text).toEqual(text('Klik! Drzwi otwarte!', 'Click! The door is open!'));
      expect(play.game.completed).toBeNull();
      play.press('tiny');
      expect(play.game.completed?.title).toEqual(
        text('Pierniki gotowe! Mikołaj będzie zachwycony!', 'The gingerbread is ready! Santa will love it!'),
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

  it('never has an 8 in its code, because there is one in the recipe', () => {
    const codes = (level: Level) => Array.from({ length: 200 }, (_, seed) => codeIn(ROOMS[level], seed));
    expect(codes('hard').filter((code) => code.includes('8'))).toEqual([]);
    expect(codes('normal').some((code) => code.includes('8'))).toBe(true);
  });
});

const SEEDS = [TEST_SEED, 1, 2, 3, 4];
const COUNTS = [2, 3, 4, 5, 6];
/** Every choice of 2 to 6 elves. */
const CHOICES = ELF_IDS.reduce<ElfId[][]>(
  (choices, elf) => [...choices, ...choices.map((choice) => [...choice, elf])],
  [[]],
).filter(({ length }) => length >= 2);

describe.each(LEVELS)('the whole gingerbread kitchen on %s', (level) => {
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
  const wrongIn = (messages: readonly string[]): string[] =>
    messages.filter((message) => message.startsWith('Jeszcze nie.'));
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title.en, message).toBe('The gingerbread is ready! Santa will love it!');
  };

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i, and the oven never says no',
    (count, seed) => {
      const solver = started(count, seed);
      const messages = watched(solver);
      solver.solve();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
      expect(messages).toContain(BAKED.pl);
      expect(messages.filter((message) => message === ICING_ON.pl)).toHaveLength(
        icingOf(RECIPES[level]).length,
      );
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
  }, 20_000);

  it.each(COUNTS)('is completed by %i players who bake once with one cookie missing', (count) => {
    const solver = started(count);
    const messages = watched(solver);
    solver.solve({ mistake: true });
    expectCompleted(solver);
    expect(wrongIn(messages)).toEqual([level === 'easy' ? CHECK.moon.pl : DIFFERENT.pl]);
  });

  it('is completed when the clues and the icing come before the repair', () => {
    const solver = started(4);
    solver.readClues();
    solver.putIcing();
    solver.repair();
    expect(solver.bake()).toBe(true);
    solver.findFirstDigits();
    solver.leave();
    expectCompleted(solver);
  });

  describe.each([false, true])('when a player disappears and comes back: %s', (isBack) => {
    it.each(ELF_IDS)('keeps the icing and is completed although %s disappeared in the middle', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      solver.repair();
      solver.readClues();
      solver.putIcing({ presses: 3 });
      const { flags } = play.game;
      expect(flags.filter((flag) => flag.endsWith('Iced'))).toHaveLength(3);
      play.lose(elf);
      if (isBack) play.comeBack(elf);
      expect(play.game.flags).toEqual(flags);
      const messages = watched(solver);
      solver.putIcing();
      expect(solver.bake()).toBe(true);
      solver.findFirstDigits();
      solver.leave();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
    });
  });
});
