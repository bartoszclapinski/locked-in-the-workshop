import { describe, expect, it } from 'vitest';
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
import { CLOCK_SIGNS, type ClockSign } from '../../src/shared/rooms/objects';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import {
  ALL_SETTINGS,
  CLUE_MEANINGS,
  SMALL_CLOCKS,
  Solver,
  settingsFor,
  type Clue,
  type Setting,
  type SmallClockId,
} from './testClockTower';

// The Clock Tower on every level, see the tables of spec 032. They are written by hand, so that a mistake in the room file
// cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('clock-tower', ROOMS_DIR, level)]),
) as Record<Level, Room>;

/** Kitchen, stable, workshop. */
const RIGHT_TIMES: Record<Level, readonly ClockSign[]> = {
  easy: ['moon', 'bell', 'sun'],
  normal: ['star', 'moon', 'bell'],
  hard: ['sun', 'moon', 'moon'],
};

type ClockId = 'bigClock' | SmallClockId;
const CLOCKS = ['bigClock', ...SMALL_CLOCKS] as const;
/** The big clock standing still, and at each time. */
const BIG_TIMES = [null, ...CLOCK_SIGNS] as const;
type Time = (typeof BIG_TIMES)[number];

/** The flag of a clock at a time. */
const flagOf = (clock: ClockId, sign: ClockSign): string =>
  `${clock}${{ bell: 'Morning', sun: 'Day', star: 'Evening', moon: 'Night' }[sign]}`;
const bigAt = (time: Time): string[] => (time === null ? [] : [flagOf('bigClock', time)]);
const flagsOf = (setting: Setting): string[] =>
  SMALL_CLOCKS.flatMap((clock, i) => {
    const sign = setting[i];
    return sign ? [flagOf(clock, sign)] : [];
  });

type ObjectId = 'door' | 'runes' | ClockId | 'crank' | 'shelf' | 'table' | 'crate' | 'shaft';
/** A tile from which only this object is in reach. */
const NEXT_TO: Record<ObjectId, Tile> = {
  door: { x: 10, y: 0 },
  runes: { x: 0, y: 2 },
  bigClock: { x: 6, y: 5 },
  ...{ kitchen: { x: 2, y: 6 }, stable: { x: 12, y: 4 }, workshop: { x: 11, y: 8 } },
  crank: { x: 9, y: 4 },
  shelf: { x: 3, y: 1 },
  table: { x: 6, y: 7 },
  crate: { x: 8, y: 1 },
  shaft: { x: 13, y: 5 },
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
/** What the TV shows on the big clock and on the three small ones. */
const signsOnTv = (play: Play): (string | null)[] =>
  CLOCKS.map((clock) => onTv(play).find(({ id }) => id === clock)?.sign ?? null);
const openOnTv = (play: Play): string[] => onTv(play).flatMap(({ id, open }) => (open ? [id] : []));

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

describe.each(LEVELS)('the floor of the clock tower on %s', (level) => {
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
      ['bigClock', 'bigClock', undefined, '6,4', true, null, null],
      ['kitchen', 'smallClock', undefined, '2,5', true, null, null],
      ['stable', 'smallClock', undefined, '12,3', true, null, null],
      ['workshop', 'smallClock', undefined, '11,7', true, null, null],
      ['crank', 'valve', undefined, '9,3', true, 'towerOn', null],
      ['shelf', 'shelf', undefined, '3,0 4,0 5,0', true, null, null],
      ['table', 'table', undefined, '6,8 7,8', true, null, null],
      ['crate', 'crate', undefined, '8,0', true, null, null],
      ['shaft', 'shaft', undefined, '13,5', false, null, null],
    ]);
  });

  it('gives every clock its own flag for each time', () => {
    const flags = Object.fromEntries(
      room.objects.flatMap(({ id, signWhen }) => (signWhen ? [[id, signWhen]] : [])),
    );
    expect(flags).toEqual(
      Object.fromEntries(
        CLOCKS.map((clock) => [clock, CLOCK_SIGNS.map((sign) => ({ sign, flag: flagOf(clock, sign) }))]),
      ),
    );
  });

  it('says from where the flat objects are used, and the others from the tiles next to them', () => {
    const useFrom = room.objects.map((object) => [object.id, object.useFrom.map(nameOf).sort()]);
    expect(Object.fromEntries(useFrom)).toEqual({
      door: ['10,0', '11,0'],
      runes: ['0,2', '0,3'],
      bigClock: ['5,4', '6,3', '6,5', '7,4'],
      kitchen: ['1,5', '2,4', '2,6', '3,5'],
      stable: ['11,3', '12,2', '12,4', '13,3'],
      workshop: ['10,7', '11,6', '11,8', '12,7'],
      crank: ['10,3', '8,3', '9,2', '9,4'],
      shelf: ['2,0', '3,1', '4,1', '5,1', '6,0'],
      table: ['5,8', '6,7', '6,9', '7,7', '7,9', '8,8'],
      crate: ['7,0', '8,1', '9,0'],
      shaft: ['12,5', '13,4', '13,5', '13,6'],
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
      ['Drzwi wieży', 'Tower door'],
      ['Tablica z runami', 'Board with runes'],
      ['Wielki zegar', 'Big clock'],
      ['Zegar kuchni', 'Kitchen clock'],
      ['Zegar stajni', 'Stable clock'],
      ['Zegar warsztatu', 'Workshop clock'],
      ['Korba wieży', 'Tower crank'],
      ['Półka z kukułką', 'Shelf with a cuckoo'],
      ['Stół zegarmistrza', "Clockmaker's table"],
      ['Skrzynia z trybami', 'Crate of gears'],
      ['Szyb', 'Shaft'],
    ]);
  });
});

const TICK: Record<ClockSign, LocalizedText> = {
  bell: text(
    'Tik-tak! W całej wieży jest teraz ranek (dzwonek).',
    'Tick-tock! In the whole tower it is now morning (bell).',
  ),
  sun: text(
    'Tik-tak! W całej wieży jest teraz dzień (słońce).',
    'Tick-tock! In the whole tower it is now day (sun).',
  ),
  star: text(
    'Tik-tak! W całej wieży jest teraz wieczór (gwiazda).',
    'Tick-tock! In the whole tower it is now evening (star).',
  ),
  moon: text(
    'Tik-tak! W całej wieży jest teraz noc (księżyc).',
    'Tick-tock! In the whole tower it is now night (moon).',
  ),
};
const WILL_RING: Record<SmallClockId, Record<ClockSign, LocalizedText>> = {
  kitchen: {
    bell: text('Zegar kuchni zadzwoni rano.', 'The kitchen clock will ring in the morning.'),
    sun: text('Zegar kuchni zadzwoni w dzień.', 'The kitchen clock will ring by day.'),
    star: text('Zegar kuchni zadzwoni wieczorem.', 'The kitchen clock will ring in the evening.'),
    moon: text('Zegar kuchni zadzwoni w nocy.', 'The kitchen clock will ring at night.'),
  },
  stable: {
    bell: text('Zegar stajni zadzwoni rano.', 'The stable clock will ring in the morning.'),
    sun: text('Zegar stajni zadzwoni w dzień.', 'The stable clock will ring by day.'),
    star: text('Zegar stajni zadzwoni wieczorem.', 'The stable clock will ring in the evening.'),
    moon: text('Zegar stajni zadzwoni w nocy.', 'The stable clock will ring at night.'),
  },
  workshop: {
    bell: text('Zegar warsztatu zadzwoni rano.', 'The workshop clock will ring in the morning.'),
    sun: text('Zegar warsztatu zadzwoni w dzień.', 'The workshop clock will ring by day.'),
    star: text('Zegar warsztatu zadzwoni wieczorem.', 'The workshop clock will ring in the evening.'),
    moon: text('Zegar warsztatu zadzwoni w nocy.', 'The workshop clock will ring at night.'),
  },
};
const START_IT_FIRST = text(
  'Wielki zegar stoi. Najpierw trzeba go uruchomić.',
  'The big clock has stopped. Start it first.',
);
const LEAVE_IT = text(
  'Wieża działa! Tego zegara już nie przestawiamy.',
  'The tower is running! We leave this clock alone now.',
);
const RUNNING = text(
  'Bim-bam! Wieża działa! Obejrzyjcie wszystko jeszcze raz.',
  'Ding-dong! The tower is running! Look at everything again.',
);
const SOME_CLOCK = text(
  'Zgrzyt! Któryś mały zegar dzwoni o złej porze.',
  'Crunch! One of the small clocks rings at the wrong time.',
);
const THIS_CLOCK = [
  text('Zgrzyt! Zegar kuchni dzwoni o złej porze.', 'Crunch! The kitchen clock rings at the wrong time.'),
  text('Zgrzyt! Zegar stajni dzwoni o złej porze.', 'Crunch! The stable clock rings at the wrong time.'),
  text('Zgrzyt! Zegar warsztatu dzwoni o złej porze.', 'Crunch! The workshop clock rings at the wrong time.'),
] as const;

const rightTimesOn = (level: Level): string[] => flagsOf(RIGHT_TIMES[level]);
/** The small clocks not set, or each at some time. */
const AROUND: readonly Setting[] = [
  [null, null, null],
  ['star', 'bell', 'moon'],
  ['sun', 'sun', 'bell'],
];

describe.each(LEVELS)('the big clock on %s', (level) => {
  it.each<[string, readonly string[]]>([
    ...AROUND.map((setting): [string, string[]] => [`[${setting.join()}]`, flagsOf(setting)]),
    ['the tower that runs', [...rightTimesOn(level), 'towerOn']],
  ])('goes from the morning to the night and back, and no small clock changes: %s', (_name, rest) => {
    const play = at(level, 'bigClock', TWO, rest);
    const [, ...small] = signsOnTv(play);
    for (const sign of ['bell', 'sun', 'star', 'moon', 'bell'] as const) {
      play.press('tiny');
      expect(play.game.toasts.tiny?.text).toEqual(TICK[sign]);
      // Exactly one flag of the big clock.
      expect(sorted(play.game.flags)).toEqual(sorted([...rest, flagOf('bigClock', sign)]));
      expect(signsOnTv(play)).toEqual([sign, ...small]);
      expect(play.game.inspecting).toEqual({});
    }
  });
});

describe.each(LEVELS)('quick and slow presses at the big clock on %s', (level) => {
  it('move it five times with five presses half a second apart', () => {
    const play = at(level, 'bigClock', TWO);
    for (const sign of ['bell', 'sun', 'star', 'moon', 'bell'] as const) {
      play.act('tiny', { t: 'action' });
      expect(signsOnTv(play)[0]).toBe(sign);
      play.wait(DOUBLE_TAP_MS);
    }
  });

  it('move it once with a double tap', () => {
    const play = at(level, 'bigClock', TWO);
    play.press('tiny');
    const once = play.game;
    expect(signsOnTv(play)[0]).toBe('bell');
    play.tapAgain('tiny');
    expect(play.game).toBe(once);
  });
});

const NUMBERED = SMALL_CLOCKS.map((clock, i) => [clock, i] as const);
const withClock = (setting: Setting, i: number, sign: Time): Setting =>
  setting.map((other, k) => (k === i ? sign : other));

describe.each(LEVELS)('the small clocks on %s', (level) => {
  it.each(NUMBERED)('take the time of the big one: %s', (clock, i) => {
    for (const around of AROUND) {
      for (const own of BIG_TIMES) {
        for (const big of CLOCK_SIGNS) {
          const before = withClock(around, i, own);
          const play = at(level, clock, TWO, [...bigAt(big), ...flagsOf(before)]);
          expect(signsOnTv(play)).toEqual([big, ...before]);
          play.press('tiny');
          const after = withClock(around, i, big);
          const name = `[${before.join()}] at ${big}`;
          expect(play.game.toasts.tiny?.text, name).toEqual(WILL_RING[clock][big]);
          // Exactly one flag of this clock.
          expect(sorted(play.game.flags), name).toEqual(sorted([...bigAt(big), ...flagsOf(after)]));
          expect(signsOnTv(play), name).toEqual([big, ...after]);
          expect(play.game.inspecting).toEqual({});
        }
      }
    }
  });

  it.each(NUMBERED)('stay as they are while the big one stands still: %s', (clock, i) => {
    for (const around of AROUND) {
      for (const own of BIG_TIMES) {
        const flags = flagsOf(withClock(around, i, own));
        const play = at(level, clock, TWO, flags);
        play.press('tiny');
        expect([play.game.flags, play.game.toasts.tiny?.text]).toEqual([flags, START_IT_FIRST]);
      }
    }
  });

  it.each(NUMBERED)('stay as they are when the tower runs: %s', (clock) => {
    for (const big of BIG_TIMES) {
      const flags = [...bigAt(big), ...rightTimesOn(level), 'towerOn'];
      const play = at(level, clock, TWO, flags);
      play.press('tiny');
      expect([play.game.flags, play.game.toasts.tiny?.text]).toEqual([flags, LEAVE_IT]);
    }
  });
});

/** What the crank says to these times, as the spec describes it. */
function answerTo(level: Level, setting: Setting): LocalizedText {
  const wrong = THIS_CLOCK.find((_, i) => setting[i] !== RIGHT_TIMES[level][i]);
  if (wrong === undefined) return RUNNING;
  return level === 'easy' ? wrong : SOME_CLOCK;
}

describe.each(LEVELS)('the crank on %s', (level) => {
  const answers = ALL_SETTINGS.map((setting) => ({ setting, answer: answerTo(level, setting) }));

  it('marks exactly the crunches as mistakes', () => {
    const rules = ROOMS[level].objects.flatMap(({ rules }) => rules);
    const marked = rules.filter(({ effects }) => effects.some(({ type }) => type === 'mistake'));
    const crunches = rules.filter(({ effects }) =>
      effects.some((effect) => effect.type === 'message' && effect.text.pl.startsWith('Zgrzyt!')),
    );
    expect(marked).toEqual(crunches);
    expect(marked).toHaveLength({ easy: 3, normal: 1, hard: 1 }[level]);
    const crank = ROOMS[level].objects.find(({ id }) => id === 'crank');
    for (const rule of marked) expect(crank?.rules).toContain(rule);
    for (const { effects } of marked) expect(effects.at(-1)).toEqual({ type: 'mistake' });
  });

  it('is tried with every setting, and one of them is right', () => {
    expect(new Set(ALL_SETTINGS.map((setting) => setting.join())).size).toBe(125);
    expect(answers.filter(({ answer }) => answer === RUNNING).map(({ setting }) => setting)).toEqual([
      RIGHT_TIMES[level],
    ]);
    const counts = THIS_CLOCK.map((one) => answers.filter(({ answer }) => answer === one).length);
    expect(counts).toEqual(level === 'easy' ? [100, 20, 4] : [0, 0, 0]);
  });

  it.each(['handyman', 'keenEar'] as const)(
    'turned by %s starts the tower only with three right clocks, at any time of the big one',
    (elf) => {
      const play = at(level, 'crank', [elf, ...others(elf)]);
      const { game } = play;
      for (const big of BIG_TIMES) {
        for (const { setting, answer } of answers) {
          const flags = [...bigAt(big), ...flagsOf(setting)];
          play.game = { ...game, flags };
          play.press(elf);
          const name = `[${setting.join()}] at ${big}`;
          expect(play.game.toasts[elf]?.text, name).toEqual(answer);
          expect(play.game.flags, name).toEqual(answer === RUNNING ? [...flags, 'towerOn'] : flags);
          expect(play.game.mistakes, name).toBe(answer === RUNNING ? 0 : 1);
          expect(play.game.inspecting, name).toEqual({});
        }
      }
    },
  );

  it('turns golden when the tower runs, and the second Action opens its close-up', () => {
    const play = at(level, 'crank', TWO, rightTimesOn(level));
    expect(openOnTv(play)).toEqual([]);
    play.press('tiny');
    expect(openOnTv(play)).toEqual(['crank']);
    const { flags } = play.game;
    play.press('tiny');
    expect([play.game.flags, play.game.inspecting.tiny]).toEqual([flags, 'crank']);
  });
});

const CLUE_KEEPERS = {
  runes: { elf: 'runeReader', time: 'moon' },
  shelf: { elf: 'keenEar', time: 'bell' },
  table: { elf: 'uvTorch', time: 'star' },
} as const;

describe.each(LEVELS)('the clues about the times on %s', (level) => {
  /** What the elf with the skill reads at the right time, as a key of `CLUE_MEANINGS`. */
  const clueAt = (id: keyof typeof CLUE_KEEPERS): Clue => {
    const { elf, time } = CLUE_KEEPERS[id];
    const clue = look(level, id, [elf, ...others(elf)], bigAt(time))
      .lines.map(({ pl }) => pl)
      .join(' / ');
    const meaning = CLUE_MEANINGS[clue];
    if (meaning === undefined) throw new Error(`no meaning for ${clue}`);
    return meaning;
  };

  it('fit together only the setting of the spec', () => {
    expect(settingsFor([])).toHaveLength(64);
    expect(settingsFor([clueAt('runes'), clueAt('shelf'), clueAt('table')])).toEqual([RIGHT_TIMES[level]]);
  });

  it('leave at least two settings without any one of them', () => {
    const [runes, shelf, table] = [clueAt('runes'), clueAt('shelf'), clueAt('table')];
    const left = [settingsFor([shelf, table]), settingsFor([runes, table]), settingsFor([runes, shelf])];
    const expected = { easy: [4, 4, 4], normal: [4, 12, 2], hard: [6, 3, 8] }[level];
    expect(left.map(({ length }) => length)).toEqual(expected);
  });

  it('fit the same setting when nobody thinks that the morning comes right after the night', () => {
    // The runes on Normal and Hard count moves of the big clock from the kitchen; on Easy nothing changes.
    const later = ({ easy: null, normal: 'stable', hard: 'workshop' } as const)[level];
    const runes: Clue = (times) =>
      clueAt('runes')(times) &&
      (later === null || CLOCK_SIGNS.indexOf(times.kitchen) < CLOCK_SIGNS.indexOf(times[later]));
    expect(settingsFor([runes, clueAt('shelf'), clueAt('table')])).toEqual([RIGHT_TIMES[level]]);
  });
});

/** The title and the lines, each in Polish and in English. */
type Texts = readonly (readonly [pl: string, en: string])[];
type Line = Texts[number];

/** What the phones show of an object in one state. */
interface Scene {
  /** `null` = everybody sees the same. */
  readonly skilled: ElfId | null;
  /** For the skilled one; for everybody when there is no skill. */
  readonly seen: Texts;
  /** The place of the digit in the code. */
  readonly digit?: number;
  readonly keypad?: true;
  readonly others?: Texts;
}
const forAll = (...seen: Texts): Scene => ({ skilled: null, seen });

/** How far the players are. */
const PHASES = ['the start', 'wrong times', 'right times', 'a running tower', 'an open door'] as const;
type Phase = (typeof PHASES)[number];
const settingIn = (level: Level, phase: Phase): Setting => {
  if (phase === 'the start') return [null, null, null];
  return phase === 'wrong times' ? ['bell', null, 'star'] : RIGHT_TIMES[level];
};
const isRunning = (phase: Phase): boolean => phase === 'a running tower' || phase === 'an open door';
const flagsIn = (level: Level, phase: Phase, big: Time): string[] => [
  ...bigAt(big),
  ...flagsOf(settingIn(level, phase)),
  ...(isRunning(phase) ? ['towerOn'] : []),
  ...(phase === 'an open door' ? ['doorOpen'] : []),
];

const SHINING: Line = ['Świecące runy', 'Shining runes'];
const RUNE_CLUE: Record<Level, Texts> = {
  easy: [
    ['„Kuchnia wstaje w nocy,', '“The kitchen gets up at night'],
    ['bo piecze pierniki.”', 'to bake gingerbread.”'],
  ],
  normal: [
    ['„Kuchnia wstaje.', '“The kitchen gets up.'],
    ['Wielki zegar rusza się raz', 'The big clock moves once,'],
    ['i wstaje stajnia.”', 'and the stable gets up.”'],
  ],
  hard: [
    ['„Kuchnia wstaje.', '“The kitchen gets up.'],
    ['Wielki zegar rusza się 2 razy', 'The big clock moves 2 times,'],
    ['i wstaje warsztat.”', 'and the workshop gets up.”'],
  ],
};
const DARK_BOARD: Record<Level, Line> = {
  easy: ['Te runy świecą tylko w nocy.', 'These runes shine only at night.'],
  normal: ['Te runy świecą tylko przy księżycu.', 'These runes shine only by the moon.'],
  hard: ['Te runy lubią srebrne światło.', 'These runes like silver light.'],
};

function runes(level: Level, running: boolean, big: Time): Scene {
  if (running && level === 'easy') {
    return forAll(
      ['Tablica z runami', 'Board with runes'],
      ['Runy zgasły. Wieża działa!', 'The runes have gone out. The tower is running!'],
    );
  }
  if (big !== 'moon') return forAll(['Ciemna tablica', 'Dark board'], DARK_BOARD[level]);
  const forOthers: Line =
    level === 'hard'
      ? ['Ktoś musi znać stare pismo elfów.', 'Somebody has to know the old elf writing.']
      : [
          'Runy przeczyta tylko Niebieski, czyli Tłumacz run.',
          'Only Blue, the Rune Reader, can read the runes.',
        ];
  const scene = { skilled: 'runeReader', others: [SHINING, forOthers] } as const;
  if (!running) return { ...scene, seen: [SHINING, ...RUNE_CLUE[level]] };
  const changed: Line = ['Napis się zmienił. Teraz to cyfra', 'The writing has changed. Now it is a digit'];
  return { ...scene, digit: 4, seen: [['Nowe runy', 'New runes'], changed] };
}

const WHISPERS: Line = ['Kukułka szepcze', 'The cuckoo whispers'];
const CUCKOO_CLUE: Record<Level, Texts> = {
  easy: [['„Kuku! Stajnia wstaje rano.”', '“Cuckoo! The stable gets up in the morning.”']],
  normal: [
    ['„Kuku! W dzień nie wstaje nikt,', '“Cuckoo! Nobody gets up by day,'],
    ['a każdy o innej porze.”', 'and each at a different time.”'],
  ],
  hard: [
    ['„Kuku! Dwa zegary dzwonią razem,', '“Cuckoo! Two clocks ring together,'],
    ['a trzeci o innej porze.”', 'and the third at another time.”'],
  ],
};
const CUCKOO_ASLEEP: Record<Level, Line> = {
  easy: ['Kukułka mówi tylko rano.', 'The cuckoo talks only in the morning.'],
  normal: ['Obudzi ją dopiero dzwonek.', 'Only the bell will wake it.'],
  hard: ['Chrapie. Wstanie dopiero o świcie.', 'It is snoring. It will not get up before dawn.'],
};

function shelf(level: Level, running: boolean, big: Time): Scene {
  if (running && level !== 'hard') {
    return forAll(
      ['Półka z kukułką', 'Shelf with a cuckoo'],
      ['Kukułka słucha, jak bije wieża.', 'The cuckoo listens to the tower.'],
    );
  }
  if (big !== 'bell') return forAll(['Kukułka śpi', 'The cuckoo is asleep'], CUCKOO_ASLEEP[level]);
  const forOthers: Line =
    level === 'hard'
      ? [
          'Szepcze bardzo cicho. Trzeba bardzo dobrego ucha.',
          'It whispers very quietly. It takes a very good ear.',
        ]
      : [
          'Szepcze bardzo cicho. Usłyszy ją tylko Fioletowy, czyli Słuch.',
          'It whispers very quietly. Only Purple, the Keen Ear, can hear it.',
        ];
  const scene = { skilled: 'keenEar', others: [WHISPERS, forOthers] } as const;
  if (!running) return { ...scene, seen: [WHISPERS, ...CUCKOO_CLUE[level]] };
  const digit: Line = ['„Kuku! Zapamiętaj cyfrę…”', '“Cuckoo! Remember the digit…”'];
  return { ...scene, digit: 5, seen: [WHISPERS, digit] };
}

const INK_CLUE: Record<Level, Texts> = {
  easy: [['„Warsztat wstaje w dzień.”', '“The workshop gets up by day.”']],
  normal: [['„Warsztat nie wstaje wieczorem.”', '“The workshop does not get up in the evening.”']],
  hard: [
    ['„Stajnia wstaje w nocy,', '“The stable gets up at night,'],
    ['a kuchnia o innej porze.”', 'and the kitchen at another time.”'],
  ],
};
const NO_INK: Record<Level, Line> = {
  easy: ['Ten atrament świeci tylko wieczorem.', 'This ink glows only in the evening.'],
  normal: ['Ten atrament czeka na gwiazdę.', 'This ink is waiting for the star.'],
  hard: [
    'Ten atrament czeka na pierwsze światełko na niebie.',
    'This ink is waiting for the first little light in the sky.',
  ],
};

function table(level: Level, big: Time): Scene {
  if (big !== 'star') return forAll(['Pusta kartka', 'Empty sheet'], NO_INK[level]);
  const forOthers: Line =
    level === 'hard'
      ? [
          'Coś na niej świeci, ale za słabo na zwykłe oczy.',
          'Something glows on it, but too faintly for ordinary eyes.',
        ]
      : [
          'Coś na niej świeci. Przeczyta to tylko Zielony, czyli Latarka UV.',
          'Something glows on it. Only Green, the UV Torch, can read it.',
        ];
  return {
    skilled: 'uvTorch',
    seen: [['Świecąca kartka', 'Glowing sheet'], ...INK_CLUE[level]],
    others: [['Blada kartka', 'Pale sheet'], forOthers],
  };
}

const DARK_SHAFT: Record<Level, Line> = {
  easy: ['Widać tu coś tylko w dzień.', 'Something can be seen here only by day.'],
  normal: ['Zagląda tu tylko słońce.', 'Only the sun looks in here.'],
  hard: ['Teraz jest tu za ciemno.', 'It is too dark in here now.'],
};

function shaft(level: Level, big: Time): Scene {
  if (big !== 'sun') return forAll(['Ciemny szyb', 'Dark shaft'], DARK_SHAFT[level]);
  const forOthers: Line =
    level === 'hard'
      ? [
          'Słońce coś tam oświetla. Trzeba się tam wcisnąć.',
          'The sun shines on something. Somebody has to squeeze in.',
        ]
      : [
          'Słońce coś tam oświetla. Wciśnie się tam tylko Żółty, czyli Mały.',
          'The sun shines on something. Only Yellow, Tiny, can squeeze in.',
        ];
  return {
    ...{ skilled: 'tiny', digit: 2 },
    seen: [
      ['W szybie', 'In the shaft'],
      ['Słońce świeci na małą cyfrę', 'The sun shines on a little digit'],
    ],
    others: [['Za wąsko', 'Too narrow'], forOthers],
  };
}

function crate(level: Level): Scene {
  const forOthers: Line =
    level === 'hard'
      ? [
          'Coś pod nią jest. Trzeba kogoś naprawdę silnego.',
          'Something is under it. It takes somebody really strong.',
        ]
      : [
          'Coś pod nią jest. Podniesie ją tylko Czerwony, czyli Siłacz.',
          'Something is under it. Only Red, the Strongman, can lift it.',
        ];
  return {
    ...{ skilled: 'strongman', digit: 1 },
    seen: [
      ['Pod skrzynią', 'Under the crate'],
      ['Na podłodze jest cyfra', 'There is a digit on the floor'],
    ],
    others: [['Ciężka skrzynia', 'Heavy crate'], forOthers],
  };
}

function crank(level: Level, running: boolean): Scene {
  if (!running) {
    return forAll(
      ['Korba wieży', 'Tower crank'],
      [
        'Trzy małe zegary budzą kuchnię, stajnię i warsztat.',
        'Three small clocks wake the kitchen, the stable and the workshop.',
      ],
      ['Gdy każdy ma dobrą porę, zakręćcie korbą.', 'When each has the right time, turn the crank.'],
    );
  }
  const forOthers: Line =
    level === 'hard'
      ? [
          'Coś na nich widać. Trzeba kogoś, kto zna się na maszynach.',
          'Something is on them. It takes somebody who knows machines.',
        ]
      : [
          'Coś na nich widać. Sprawdzi to tylko Pomarańczowy, czyli Złota rączka.',
          'Something is on them. Only Orange, the Handyman, can check it.',
        ];
  return {
    ...{ skilled: 'handyman', digit: 3 },
    seen: [
      ['Między trybami', 'Between the gears'],
      ['Na najmniejszym trybie jest cyfra', 'There is a digit on the smallest gear'],
    ],
    others: [['Tryby się kręcą', 'The gears are turning'], forOthers],
  };
}

const TYPE_DIGITS: Record<Level, Texts> = {
  easy: [
    ['Wpisz 3 cyfry i naciśnij OK.', 'Type 3 digits and press OK.'],
    ['Są pod skrzynią, w szybie i przy korbie.', 'Look under the crate, in the shaft and at the crank.'],
  ],
  normal: [['Wpisz 4 cyfry i naciśnij OK.', 'Type 4 digits and press OK.']],
  hard: [['Wpisz 5 cyfr i naciśnij OK.', 'Type 5 digits and press OK.']],
};

function door(level: Level, phase: Phase): Scene {
  const name: Line = ['Drzwi wieży', 'Tower door'];
  if (phase === 'an open door') {
    return forAll(
      ['Drzwi otwarte', 'The door is open'],
      ['Naciśnij Akcję, żeby wyjść z wieży.', 'Press Action to leave the tower.'],
    );
  }
  if (phase === 'a running tower') return { ...forAll(name, ...TYPE_DIGITS[level]), keypad: true };
  return forAll(name, ['Zamek ruszy dopiero razem z wieżą.', 'The lock will work only when the tower does.']);
}

const TIME_NAMES: Record<ClockSign, Line> = {
  bell: ['ranek (dzwonek)', 'morning (bell)'],
  sun: ['dzień (słońce)', 'day (sun)'],
  star: ['wieczór (gwiazda)', 'evening (star)'],
  moon: ['noc (księżyc)', 'night (moon)'],
};

function bigClock(big: Time): Scene {
  if (big === null) {
    return forAll(
      ['Wielki zegar stoi', 'The big clock is still'],
      ['Akcja go uruchomi.', 'Action starts it.'],
    );
  }
  const [pl, en] = TIME_NAMES[big];
  return forAll(
    ['Wielki zegar', 'Big clock'],
    [`Teraz: ${pl}.`, `Now: ${en}.`],
    ['Kolejność: ranek, dzień, wieczór, noc.', 'Order: morning, day, evening, night.'],
    ['Akcja przesuwa wskazówkę.', 'Action moves the hand.'],
  );
}

function smallClock(id: SmallClockId, level: Level, phase: Phase): Scene {
  const names: Record<SmallClockId, Line> = {
    kitchen: ['Zegar kuchni', 'Kitchen clock'],
    stable: ['Zegar stajni', 'Stable clock'],
    workshop: ['Zegar warsztatu', 'Workshop clock'],
  };
  if (isRunning(phase)) {
    return forAll(names[id], ['Tyka równo z całą wieżą.', 'It ticks together with the whole tower.']);
  }
  const own = settingIn(level, phase)[SMALL_CLOCKS.indexOf(id)];
  const willRing = (sign: ClockSign): Line => {
    const [pl, en] = TIME_NAMES[sign];
    return [`Zadzwoni: ${pl}.`, `It will ring: ${en}.`];
  };
  return forAll(
    names[id],
    own ? willRing(own) : ['Jeszcze nie wie, kiedy ma dzwonić.', 'It does not know yet when to ring.'],
    ['Akcja da mu porę z wielkiego zegara.', 'Action gives it the time of the big clock.'],
  );
}

function sceneOf(level: Level, id: ObjectId, phase: Phase, big: Time): Scene {
  const running = isRunning(phase);
  switch (id) {
    case 'door':
      return door(level, phase);
    case 'runes':
      return runes(level, running, big);
    case 'bigClock':
      return bigClock(big);
    case 'crank':
      return crank(level, running);
    case 'shelf':
      return shelf(level, running, big);
    case 'table':
      return table(level, big);
    case 'crate':
      return crate(level);
    case 'shaft':
      return shaft(level, big);
    default:
      return smallClock(id, level, phase);
  }
}

const OBJECTS = Object.keys(NEXT_TO) as ObjectId[];
const VIEWS = LEVELS.flatMap((level) =>
  OBJECTS.flatMap((id) => PHASES.map((phase) => ({ level, id, phase }))),
);

describe.each(VIEWS)('on $level the $id with $phase', ({ level, id, phase }) => {
  const code = codeIn(ROOMS[level]);
  const asTexts = (texts: Texts) => {
    const [title, ...lines] = texts.map(([pl, en]) => ({ pl, en }));
    return { title, lines };
  };

  it.each(BIG_TIMES)('shows every elf what the spec says when the big clock shows %s', (big) => {
    const { skilled, seen, digit: place, keypad, others: forOthers = [] } = sceneOf(level, id, phase, big);
    const flags = flagsIn(level, phase, big);
    const right = {
      ...asTexts(seen),
      digit: place === undefined ? null : { value: Number(code[place - 1]), place, of: code.length },
      keypad: keypad ? { length: code.length, wrongCodes: 0 } : null,
      helper: null,
    };
    for (const elf of skilled === null ? ELF_IDS : [skilled]) {
      expect(look(level, id, [elf, ...others(elf)], flags), elf).toEqual(right);
    }
    if (skilled === null) return;
    const notForYou = {
      ...{ ...asTexts(forOthers), digit: null, keypad: null },
      helper: level === 'hard' ? null : skilled,
    };
    for (const elf of others(skilled)) {
      const all = [elf, ...others(elf)];
      expect(look(level, id, all, flags), elf).toEqual(notForYou);
      // Nobody on the floor has the skill, so it belongs to everybody.
      const without = all.filter((one) => one !== skilled);
      expect(look(level, id, without, flags), `${elf} without ${skilled}`).toEqual(right);
    }
  });
});

describe.each(LEVELS)('Action on %s', (level) => {
  it.each(['runes', 'shelf', 'table', 'crate', 'shaft'] as const)(
    'opens the close-up where there is nothing else to do: %s',
    (id) => {
      for (const phase of ['the start', 'a running tower'] as const) {
        for (const big of BIG_TIMES) {
          const flags = flagsIn(level, phase, big);
          for (const elf of ELF_IDS) {
            const play = at(level, id, [elf, ...others(elf)], flags);
            play.press(elf);
            expect(play.game.inspecting[elf]).toBe(id);
            expect([play.game.flags, play.game.toasts]).toEqual([flags, {}]);
          }
        }
      }
    },
  );
});

describe.each(LEVELS)('the door on %s', (level) => {
  const code = codeIn(ROOMS[level]);
  const running = flagsIn(level, 'a running tower', 'star');

  it('has no keypad before the tower runs, also with the right times', () => {
    for (const phase of ['the start', 'wrong times', 'right times'] as const) {
      const flags = flagsIn(level, phase, 'sun');
      for (const t of ['inspect', 'action'] as const) {
        const play = at(level, 'door', TWO, flags);
        play.act('tiny', { t });
        expect(play.game.inspecting.tiny).toBe('door');
        expect(viewOf(play, 'tiny').closeUp?.keypad).toBeNull();
        play.act('tiny', { t: 'keypad', digits: code });
        expect([play.game.flags, play.game.completed]).toEqual([flags, null]);
      }
    }
  });

  it.each(['action', 'inspect'] as const)(
    'opens its keypad with %s when the tower runs, and after the right code it completes the room',
    (t) => {
      const play = at(level, 'door', TWO, running);
      play.act('tiny', { t });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 0 });
      const wrong = [...code].map((digit) => (Number(digit) + 1) % 10).join('');
      play.act('tiny', { t: 'keypad', digits: wrong });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 1 });
      expect(play.game.flags).toEqual(running);
      play.act('tiny', { t: 'keypad', digits: code });
      expect(play.game.flags).toEqual([...running, 'doorOpen']);
      expect(openOnTv(play)).toEqual(['door', 'crank']);
      expect(play.game.toasts.tiny?.text).toEqual(text('Klik! Drzwi otwarte!', 'Click! The door is open!'));
      expect(play.game.completed).toBeNull();
      play.press('tiny');
      expect(play.game.completed?.title).toEqual(
        text('Wieża bije! Tylko Mikołaj jeszcze śpi.', 'The tower strikes! Only Santa is still asleep.'),
      );
    },
  );
});

describe('Hard', () => {
  const words = [
    ...[
      ...['siłacz', 'złota rączk', 'latark', 'tłumacz'],
      ...['strongman', 'handyman', 'tiny', 'uv', 'rune reader', 'keen ear'],
      ...['czerwon', 'pomarańcz', 'żółt', 'zielon', 'niebiesk', 'fiolet'],
      ...['red', 'orange', 'yellow', 'green', 'blue', 'purple'],
    ].map((word) => new RegExp(`(?<!\\p{L})${word}`, 'iu')),
    // Only as names: a small clock is „mały”, too, and the cuckoo „słucha”.
    ...['Mały', 'Słuch'].map((word) => new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'u')),
  ];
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

  it('names nobody in its messages, on any level, and they are short', () => {
    for (const level of LEVELS) {
      const messages = ROOMS[level].objects.flatMap(({ rules }) =>
        rules.flatMap(({ effects }) =>
          effects.flatMap((effect) => (effect.type === 'message' ? [effect.text] : [])),
        ),
      );
      expect(messages.length).toBeGreaterThan(20);
      expect(named(messages), level).toEqual([]);
      for (const { pl, en } of messages) expect(Math.max(pl.length, en.length)).toBeLessThanOrEqual(70);
    }
  });

  it('never has a 2 in its code, because there is one in the clue of the runes', () => {
    const codes = (level: Level) => Array.from({ length: 200 }, (_, seed) => codeIn(ROOMS[level], seed));
    expect(codes('hard').filter((code) => code.includes('2'))).toEqual([]);
    expect(codes('normal').some((code) => code.includes('2'))).toBe(true);
  });
});

const SEEDS = [TEST_SEED, 1, 2, 3, 4];
const COUNTS = [2, 3, 4, 5, 6];
/** Every choice of 2 to 6 elves. */
const CHOICES = ELF_IDS.reduce<ElfId[][]>(
  (choices, elf) => [...choices, ...choices.map((choice) => [...choice, elf])],
  [[]],
).filter(({ length }) => length >= 2);

describe.each(LEVELS)('the whole clock tower on %s', (level) => {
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
  const WRONG = [SOME_CLOCK, ...THIS_CLOCK].map(({ pl }) => pl);
  const wrongIn = (messages: readonly string[]): string[] => messages.filter((one) => WRONG.includes(one));
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title.en, message).toBe('The tower strikes! Only Santa is still asleep.');
  };

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i, and the crank never says no',
    (count, seed) => {
      const solver = started(count, seed);
      const messages = watched(solver);
      solver.solve();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
      expect(messages.filter((one) => one === RUNNING.pl)).toHaveLength(1);
    },
  );

  it('is completed by every choice of elves, also after wrong times', () => {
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

  it.each(COUNTS)('is completed by %i players who set the workshop too late first', (count) => {
    const solver = started(count);
    const messages = watched(solver);
    solver.solve({ mistake: true });
    expectCompleted(solver);
    expect(wrongIn(messages)).toEqual([(level === 'easy' ? THIS_CLOCK[2] : SOME_CLOCK).pl]);
  });

  it('is completed when the digit in the shaft is found only after the tower runs', () => {
    const solver = started(4);
    solver.readClues();
    solver.setClocks();
    expect(solver.turnCrank()).toBe(true);
    solver.findFirstDigits();
    solver.leave();
    expectCompleted(solver);
  });

  describe.each([false, true])('when a player disappears and comes back: %s', (isBack) => {
    it.each(ELF_IDS)('keeps the times and is completed although %s disappeared in the middle', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      solver.readClues();
      solver.setClocks({ count: 2 });
      const [signs, { flags }] = [signsOnTv(play), play.game];
      // The big clock and two small ones.
      expect(signs.map((sign) => sign !== null)).toEqual([true, true, true, false]);
      play.lose(elf);
      if (isBack) play.comeBack(elf);
      expect([signsOnTv(play), play.game.flags]).toEqual([signs, flags]);
      const messages = watched(solver);
      solver.setClocks();
      expect(solver.turnCrank()).toBe(true);
      solver.findFirstDigits();
      solver.leave();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
    });
  });
});
