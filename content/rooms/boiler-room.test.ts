import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { isFree } from '../../src/shared/game/floor';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import { Play } from '../../src/shared/game/testPlay';
import { DIRECTIONS, neighbour } from '../../src/shared/grid/direction';
import type { Tile } from '../../src/shared/grid/tile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import { Solver } from './testBoilerRoom';

// The Boiler Room on every level, see the tables of spec 023. They are written by hand, so that a mistake in the room
// file cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('boiler-room', ROOMS_DIR, level)]),
) as Record<Level, Room>;

const VALVES = ['star', 'moon', 'heart', 'sun', 'drop'] as const;
type Valve = (typeof VALVES)[number];
const OPEN: Record<Valve, string> = {
  ...{ star: 'starOpen', moon: 'moonOpen', heart: 'heartOpen', sun: 'sunOpen', drop: 'dropOpen' },
};
/** The open valves with which the steam starts. */
const RIGHT: readonly Valve[] = ['moon', 'sun', 'drop'];
/** Every choice of open valves. */
const SETTINGS = VALVES.reduce<Valve[][]>(
  (all, valve) => all.flatMap((open) => [open, [...open, valve]]),
  [[]],
);
const isRight = (open: readonly Valve[]): boolean => open.join() === RIGHT.join();

const STEAM = [...RIGHT.map((valve) => OPEN[valve]), 'steamOn'];
const DOOR_OPEN = [...STEAM, 'doorOpen'];

/** A tile from which only this object is in reach. */
const NEXT_TO = {
  boiler: { x: 5, y: 1 },
  door: { x: 10, y: 0 },
  runes: { x: 0, y: 4 },
  star: { x: 2, y: 3 },
  moon: { x: 12, y: 4 },
  heart: { x: 7, y: 5 },
  sun: { x: 3, y: 7 },
  drop: { x: 9, y: 8 },
  crate: { x: 1, y: 7 },
  vent: { x: 12, y: 8 },
} as const satisfies Record<string, Tile>;
type ObjectId = keyof typeof NEXT_TO;

/** Puts this elf next to the object, with the lantern in its hands. */
function putAt(play: Play, elf: ElfId, id: ObjectId): void {
  const tiles = { ...play.game.tiles, [elf]: NEXT_TO[id] };
  play.game = { ...play.game, tiles, items: { lamp: { elf } } };
}

/** A game in which the first elf stands next to the object. */
function at(level: Level, id: ObjectId, elves: readonly ElfId[], flags: readonly string[] = []): Play {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = new Play(ROOMS[level], elves, TEST_SEED);
  putAt(play, elf, id);
  play.game = { ...play.game, flags };
  return play;
}

const viewOf = (play: Play, elf: ElfId): PhoneView => viewForPhone(play.game, play.lobby, elf, play.room);
const TWO = ['tiny', 'keenEar'] as const;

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

const others = (elf: ElfId): ElfId[] => ELF_IDS.filter((other) => other !== elf);

describe.each(LEVELS)('the floor of the boiler room on %s', (level) => {
  const room = ROOMS[level];
  const atStart = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });

  it('has the size, the elves and the objects of the spec, and is dark until the steam', () => {
    expect(room).toMatchObject({ cols: 14, rows: 10, tileWidth: 72, plates: [], darkUntil: 'steamOn' });
    expect(Object.fromEntries(ELF_IDS.map((elf) => [elf, nameOf(room.startTiles[elf])]))).toEqual({
      ...{ strongman: '4,7', handyman: '5,7', tiny: '6,7' },
      ...{ uvTorch: '4,8', runeReader: '5,8', keenEar: '6,8' },
    });
    expect(
      room.objects.map(({ id, look, sign, tiles, blocks, openWhen }) => [
        ...[id, look, sign, tiles.map(nameOf).join(' ')],
        ...[blocks, openWhen],
      ]),
    ).toEqual([
      ['boiler', 'boiler', undefined, '5,0 6,0', true, 'steamOn'],
      ['door', 'door', undefined, '10,0 11,0', false, 'doorOpen'],
      ['runes', 'runeBoard', undefined, '0,4 0,5', false, null],
      ['star', 'valve', 'star', '2,2', true, 'starOpen'],
      ['moon', 'valve', 'moon', '12,3', true, 'moonOpen'],
      ['heart', 'valve', 'heart', '7,4', true, 'heartOpen'],
      ['sun', 'valve', 'sun', '3,6', true, 'sunOpen'],
      ['drop', 'valve', 'drop', '9,7', true, 'dropOpen'],
      ['crate', 'crate', undefined, '1,8', true, null],
      ['vent', 'shaft', undefined, '12,8', false, null],
    ]);
  });

  it('has one item, the lantern with the radius of this level', () => {
    expect(room.items).toEqual([
      {
        ...{ id: 'lamp', look: 'lantern', color: null, tile: { x: 5, y: 6 } },
        radius: { easy: 3, normal: 2.5, hard: 2 }[level],
        name: { pl: 'Lampa', en: 'Lantern' },
        label: {
          pl: 'Idź przodem, inni widzą dzięki tobie.',
          en: 'Go first, the others need your light.',
        },
      },
    ]);
  });

  it('never has two objects in reach of one tile, and says from where the flat ones are used', () => {
    const names = room.objects.flatMap(({ useFrom }) =>
      useFrom.filter((tile) => isFree({}, atStart, tile)).map(nameOf),
    );
    expect(new Set(names).size).toBe(names.length);
    const useFromOf = (id: string) =>
      room.objects
        .find((one) => one.id === id)
        ?.useFrom.map(nameOf)
        .sort();
    expect(useFromOf('door')).toEqual(['10,0', '11,0']);
    expect(useFromOf('runes')).toEqual(['0,4', '0,5']);
    expect(useFromOf('vent')).toEqual(['11,8', '12,7', '12,8', '12,9', '13,8']);
  });

  it('lets every elf take the first step when all six stand at the start', () => {
    for (const elf of ELF_IDS) {
      const ways = DIRECTIONS.filter((dir) =>
        isFree(room.startTiles, atStart, neighbour(room.startTiles[elf], dir)),
      );
      expect(ways.length, elf).toBeGreaterThan(0);
    }
  });

  it('begins with all elves in the light, on Hard without the two that stand farthest', () => {
    const play = new Play(room, 6);
    expect(ELF_IDS.filter((elf) => viewOf(play, elf).inDark)).toEqual(
      level === 'hard' ? ['uvTorch', 'keenEar'] : [],
    );
  });

  it('asks for as many digits as the spec says', () => {
    expect(codeIn(room)).toHaveLength({ easy: 3, normal: 4, hard: 5 }[level]);
  });

  it('has the names of the spec', () => {
    expect(room.objects.map(({ name }) => [name?.pl, name?.en])).toEqual([
      ['Stary kocioł', 'Old boiler'],
      ['Drzwi na parę', 'Steam door'],
      ['Ściana z runami', 'Wall with runes'],
      ['Zawór z gwiazdą', 'Valve with the star'],
      ['Zawór z księżycem', 'Valve with the moon'],
      ['Zawór z sercem', 'Valve with the heart'],
      ['Zawór ze słońcem', 'Valve with the sun'],
      ['Zawór z kroplą', 'Valve with the drop'],
      ['Skrzynia z węglem', 'Crate with coal'],
      ['Kratka w podłodze', 'Grate in the floor'],
    ]);
  });
});

const OPENED: LocalizedText = { pl: 'Zawór otwarty.', en: 'The valve is open.' };
const CLOSED: LocalizedText = { pl: 'Zawór zamknięty.', en: 'The valve is closed.' };
const ALREADY: LocalizedText = {
  pl: 'Para już płynie. Lepiej tego nie ruszać!',
  en: 'The steam is flowing. Better leave it alone!',
};
const STEAM_STARTS: LocalizedText = {
  pl: 'Jest para! Zapalają się lampy!',
  en: 'Steam! The lamps are coming on!',
};
const WRONG_SETTING: LocalizedText = {
  pl: 'Pfff… Para nie dochodzi. Coś jest źle ustawione.',
  en: 'Pfff… The steam gets lost. Something is set wrong.',
};
const WRONG: Record<Level, LocalizedText> = {
  easy: {
    pl: 'Pfff… Źle ustawione. Pomogą runy i szum w kotle.',
    en: 'Pfff… Set wrong. The runes and the boiler can help.',
  },
  normal: WRONG_SETTING,
  hard: WRONG_SETTING,
};
const ONLY_STRONGMAN: LocalizedText = {
  pl: 'Dźwignia ani drgnie. Pociągnie ją tylko Siłacz.',
  en: "The lever won't move. Only the Strongman can pull it.",
};
const NOT_STRONG: Record<Level, LocalizedText> = {
  easy: ONLY_STRONGMAN,
  normal: ONLY_STRONGMAN,
  hard: {
    pl: 'Dźwignia ani drgnie. Trzeba kogoś silnego.',
    en: "The lever won't move. It takes somebody strong.",
  },
};

describe.each(LEVELS)('the valves and the lever on %s', (level) => {
  /** Presses Action there; gives back the message. */
  const use = (play: Play, elf: ElfId, id: ObjectId) => {
    putAt(play, elf, id);
    play.press(elf);
    return play.game.toasts[elf]?.text;
  };
  const openOnTv = (play: Play): string[] =>
    roomNow(play.room, play.game).objects.flatMap(({ id, isOpen }) => (isOpen ? [id] : []));

  it('start the steam only with one of the 32 settings, and it can be reached from all others', () => {
    expect(new Set(SETTINGS.map((open) => open.join())).size).toBe(32);
    expect(SETTINGS.filter(isRight)).toHaveLength(1);
    for (const open of SETTINGS) {
      const name = open.join();
      const play = new Play(ROOMS[level], ['strongman', 'tiny']);
      for (const valve of open) expect(use(play, 'strongman', valve), name).toEqual(OPENED);
      expect(openOnTv(play), name).toEqual(open);
      const before = play.game.flags;
      const message = use(play, 'strongman', 'boiler');
      if (isRight(open)) {
        expect(message, name).toEqual(STEAM_STARTS);
      } else {
        expect(message, name).toEqual(WRONG[level]);
        expect(play.game.flags, name).toEqual(before);
        for (const valve of VALVES) {
          const isOpen = open.includes(valve);
          if (isOpen === RIGHT.includes(valve)) continue;
          expect(use(play, 'strongman', valve), name).toEqual(isOpen ? CLOSED : OPENED);
        }
        expect(openOnTv(play), name).toEqual(RIGHT);
        expect(use(play, 'strongman', 'boiler'), name).toEqual(STEAM_STARTS);
      }
      expect(play.game.flags, name).toContain('steamOn');
      expect(openOnTv(play), name).toEqual(['boiler', ...RIGHT]);
    }
  });

  it.each(VALVES)('can be opened and closed again and again: %s', (valve) => {
    const play = new Play(ROOMS[level], TWO);
    for (const [message, open] of [
      [OPENED, [valve]],
      [CLOSED, []],
      [OPENED, [valve]],
      [CLOSED, []],
    ]) {
      expect(use(play, 'tiny', valve)).toEqual(message);
      expect(openOnTv(play)).toEqual(open);
    }
  });

  it('can be turned by everybody, but only the Strongman pulls the lever', () => {
    for (const elf of ELF_IDS) {
      const play = new Play(ROOMS[level], ELF_IDS);
      for (const valve of RIGHT) expect(use(play, elf, valve), elf).toEqual(OPENED);
      const isStrong = elf === 'strongman';
      expect(use(play, elf, 'boiler'), elf).toEqual(isStrong ? STEAM_STARTS : NOT_STRONG[level]);
      expect(play.game.flags.includes('steamOn'), elf).toBe(isStrong);
    }
  });

  it('are for everybody when the Strongman is not on the floor', () => {
    const play = new Play(ROOMS[level], TWO);
    for (const valve of RIGHT) use(play, 'tiny', valve);
    expect(use(play, 'tiny', 'boiler')).toEqual(STEAM_STARTS);
  });

  it.each([...VALVES, 'boiler'] as const)('only give a message with steam: %s', (id) => {
    for (const elf of ELF_IDS) {
      const play = at(level, id, [elf, ...others(elf)], STEAM);
      const before = play.game;
      play.press(elf);
      expect(play.game.toasts[elf]?.text).toEqual(ALREADY);
      const lastActionAt = { [elf]: play.now };
      expect({ ...play.game, toasts: {} }).toEqual({ ...before, toasts: {}, lastActionAt });
    }
  });
});

describe('the clues about the valves', () => {
  type Allows = (isOpen: (valve: Valve) => boolean) => boolean;
  const starLeaks: Allows = (isOpen) => !isOpen('star');
  /** What the texts in `statesOn` say. */
  const CLUES: Record<Level, Record<'runes' | 'boiler' | 'moon' | 'star', Allows>> = {
    easy: {
      runes: (isOpen) => isOpen('sun') && isOpen('drop'),
      boiler: (isOpen) => isOpen('moon'),
      moon: (isOpen) => !isOpen('star') && !isOpen('heart'),
      star: starLeaks,
    },
    normal: {
      runes: (isOpen) => isOpen('drop') === isOpen('sun') && !isOpen('heart'),
      boiler: (isOpen) => isOpen('sun'),
      moon: (isOpen) => isOpen('moon') !== isOpen('star'),
      star: starLeaks,
    },
    hard: {
      runes: (isOpen) => isOpen('sun') !== isOpen('heart'),
      boiler: (isOpen) => isOpen('drop') === isOpen('sun'),
      moon: (isOpen) => VALVES.filter(isOpen).length === 3,
      star: starLeaks,
    },
  };
  const allowedBy = (clues: readonly Allows[]): Valve[][] =>
    SETTINGS.filter((open) => clues.every((allows) => allows((valve) => open.includes(valve))));

  it.each(LEVELS)('leave only the right setting together: %s', (level) => {
    expect(allowedBy(Object.values(CLUES[level]))).toEqual([RIGHT]);
  });

  it.each(['normal', 'hard'] as const)('leave at least two settings without any one of them: %s', (level) => {
    const clues = Object.values(CLUES[level]);
    for (const left of clues) {
      expect(allowedBy(clues.filter((clue) => clue !== left)).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('name all valves to open in the runes and the boiler on Easy', () => {
    const { runes, boiler } = CLUES.easy;
    const always = VALVES.filter((valve) => allowedBy([runes, boiler]).every((open) => open.includes(valve)));
    expect(always).toEqual(RIGHT);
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

const NAMES = {
  star: ['Zawór z gwiazdą', 'Valve with the star'],
  moon: ['Zawór z księżycem', 'Valve with the moon'],
  heart: ['Zawór z sercem', 'Valve with the heart'],
  sun: ['Zawór ze słońcem', 'Valve with the sun'],
  drop: ['Zawór z kroplą', 'Valve with the drop'],
} as const;
const DOOR = ['Drzwi na parę', 'Steam door'] as const;

function statesOn(level: Level): State[] {
  type Text = Texts[number];
  const onHard = (hard: Text, other: Text): Text => (level === 'hard' ? hard : other);

  const runesCold: Record<Level, Texts> = {
    easy: [['„Otwórz Słońce i Kroplę.”', '“Open the Sun and the Drop.”']],
    normal: [
      ['„Kropla zawsze tak samo jak Słońce.', '“The Drop always the same as the Sun.'],
      ['Serce ma być zamknięte.”', 'The Heart must be closed.”'],
    ],
    hard: [
      ['„Słońce albo Serce:', '“The Sun or the Heart:'],
      ['jedno otwarte, drugie zamknięte.”', 'one open, the other closed.”'],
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
  const coldRunes: Scene = {
    ...{ id: 'runes', skilled: 'runeReader' },
    seen: [['Runy elfów', 'Elf runes'], ...runesCold[level]],
    others: strangeSigns,
  };
  const warmRunes: Scene =
    level === 'easy'
      ? {
          ...{ id: 'runes', skilled: null },
          seen: [
            ['Ciepłe runy', 'Warm runes'],
            ['„Brawo, elfy! Para płynie.”', '“Well done, elves! The steam is flowing.”'],
          ],
        }
      : {
          ...{ id: 'runes', skilled: 'runeReader', digit: 4 },
          seen: [
            ['Ciepłe runy', 'Warm runes'],
            ['Od ciepła pojawiła się cyfra', 'The warmth has brought out a digit'],
          ],
          others: strangeSigns,
        };
  const whisper: Record<Level, Text> = {
    easy: ['„Otwórz Księżyc…”', '“Open the Moon…”'],
    normal: ['„Otwórz Słońce…”', '“Open the Sun…”'],
    hard: ['„Kropla tak samo jak Słońce…”', '“The Drop the same as the Sun…”'],
  };
  const coldBoiler: Scene = {
    ...{ id: 'boiler', skilled: 'keenEar' },
    seen: [
      ['Szum w kotle', 'A murmur in the boiler'],
      ['Kocioł szepcze:', 'The boiler whispers:'],
      whisper[level],
    ],
    others: [
      ['Zimny kocioł', 'Cold boiler'],
      onHard(
        [
          'Coś w nim szumi. Trzeba bardzo dobrego ucha.',
          'Something murmurs inside. It takes a very good ear.',
        ],
        [
          'Coś w nim szumi. Zrozumie to tylko Fioletowy, czyli Słuch.',
          'Something murmurs inside. Only Purple, the Keen Ear, can make it out.',
        ],
      ),
    ],
  };
  const hotBoiler: Scene = {
    ...{ id: 'boiler', skilled: 'keenEar', digit: 3 },
    seen: [
      ['Gwizdek', 'The whistle'],
      ['Gwizdek wygwizduje cyfrę', 'The whistle whistles a digit'],
    ],
    others: [
      ['Gorący kocioł', 'Hot boiler'],
      onHard(
        [
          'Gwizdek coś wygwizduje. Trzeba bardzo dobrego ucha.',
          'The whistle is whistling something. It takes a very good ear.',
        ],
        [
          'Gwizdek coś wygwizduje. Policzy to tylko Fioletowy, czyli Słuch.',
          'The whistle is whistling something. Only Purple, the Keen Ear, can count it.',
        ],
      ),
    ],
  };
  const sign: Record<Level, Text> = {
    easy: ['„Gwiazda i Serce mają być zamknięte.”', '“The Star and the Heart must be closed.”'],
    normal: [
      '„Księżyc albo Gwiazda: jedno otwarte, nigdy oba.”',
      '“The Moon or the Star: one is open, never both.”',
    ],
    hard: ['„Otwarte są dokładnie 3 zawory.”', '“Exactly 3 valves are open.”'],
  };
  const coldMoon: Scene = {
    ...{ id: 'moon', skilled: 'uvTorch' },
    seen: [['Latarka UV', 'UV Torch'], ['Świeci napis:', 'A sign glows:'], sign[level]],
    others: [
      NAMES.moon,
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
  const coldStar: Scene = {
    ...{ id: 'star', skilled: 'handyman' },
    seen: [
      ['Cieknący zawór', 'A leaking valve'],
      ['Uszczelka jest dziurawa.', 'The seal has a hole.'],
      ['Ten zawór musi być zamknięty.', 'This valve must be closed.'],
    ],
    others: [
      NAMES.star,
      onHard(
        [
          'Coś z nim nie tak. Musi go obejrzeć ktoś, kto umie naprawiać.',
          'Something is wrong with it. Somebody who can repair things must look.',
        ],
        [
          'Coś z nim nie tak. Pozna się na tym tylko Pomarańczowy, czyli Złota rączka.',
          'Something is wrong with it. Only Orange, the Handyman, can tell what.',
        ],
      ),
    ],
  };
  const inPipes = ['W rurach szumi para.', 'Steam is rushing through the pipes.'] as const;
  const hotValve = (id: Valve): Scene => ({ id, skilled: null, seen: [NAMES[id], inPipes] });
  const hotStar: Scene =
    level === 'hard'
      ? {
          ...{ id: 'star', skilled: 'handyman', digit: 5 },
          seen: [
            ['Naprawiony zegar', 'The repaired gauge'],
            ['Wskazówka pokazuje cyfrę', 'The hand points to a digit'],
          ],
          others: [
            ['Zepsuty zegar', 'A broken gauge'],
            [
              'Wskazówka się zacięła. Ktoś musi to naprawić.',
              'The hand is stuck. Somebody has to repair it.',
            ],
          ],
        }
      : hotValve('star');
  const plainValves = (['heart', 'sun', 'drop'] as const).flatMap((id): State[] => {
    const rest = VALVES.filter((valve) => valve !== id).map((valve) => OPEN[valve]);
    const closed: Scene = {
      ...{ id, skilled: null },
      seen: [
        NAMES[id],
        ['Zawór jest zamknięty.', 'The valve is closed.'],
        ['Akcja go otworzy.', 'Action opens it.'],
      ],
    };
    const open: Scene = {
      ...{ id, skilled: null },
      seen: [
        NAMES[id],
        ['Zawór jest otwarty.', 'The valve is open.'],
        ['Akcja go zamknie.', 'Action closes it.'],
      ],
    };
    return [
      { ...closed, flags: [] },
      { ...closed, flags: rest },
      { ...open, flags: [OPEN[id]] },
      { ...open, flags: [OPEN[id], ...rest] },
      { ...hotValve(id), flags: STEAM },
    ];
  });
  const crate: Scene = {
    ...{ id: 'crate', skilled: 'strongman', digit: 2 },
    seen: [
      ['Pod węglem', 'Under the coal'],
      ['Na dnie skrzyni jest cyfra', 'There is a digit at the bottom of the crate'],
    ],
    others: [
      ['Ciężki węgiel', 'Heavy coal'],
      onHard(
        ['Trzeba kogoś naprawdę silnego.', 'It takes somebody really strong.'],
        ['Odsunie go tylko Czerwony, czyli Siłacz.', 'Only Red, the Strongman, can move it.'],
      ),
    ],
  };
  const vent: Scene = {
    ...{ id: 'vent', skilled: 'tiny', digit: 1 },
    seen: [
      ['Pod kratką', 'Under the grate'],
      ['Ktoś napisał tu kredą cyfrę', 'Somebody has chalked a digit here'],
    ],
    others: [
      ['Za wąsko', 'Too narrow'],
      onHard(
        ['Trzeba się tam wcisnąć.', 'Somebody has to squeeze in.'],
        ['Wciśnie się tam tylko Żółty, czyli Mały.', 'Only Yellow, Tiny, can squeeze in.'],
      ),
    ],
  };
  const coldDoor: Scene = {
    ...{ id: 'door', skilled: null },
    seen: [
      DOOR,
      ['Zamek jest zimny.', 'The lock is cold.'],
      ['Najpierw musi ruszyć kocioł.', 'The boiler has to start first.'],
    ],
  };
  const typeDigits: Record<Level, Texts> = {
    easy: [
      ['Wpisz 3 cyfry i naciśnij OK.', 'Type 3 digits and press OK.'],
      ['Są pod kratką, w węglu i w gwizdku.', 'They are under the grate, in the coal and in the whistle.'],
    ],
    normal: [['Wpisz 4 cyfry i naciśnij OK.', 'Type 4 digits and press OK.']],
    hard: [['Wpisz 5 cyfr i naciśnij OK.', 'Type 5 digits and press OK.']],
  };
  const everyValve = VALVES.map((valve) => OPEN[valve]);
  const inTheDark = (scene: Scene): State[] => [
    { ...scene, flags: [] },
    { ...scene, flags: everyValve },
  ];
  const withSteam = (scene: Scene): State[] => [
    { ...scene, flags: STEAM },
    { ...scene, flags: DOOR_OPEN },
  ];

  return [
    ...[coldRunes, coldBoiler, coldMoon, coldStar, coldDoor, crate, vent].flatMap(inTheDark),
    ...[warmRunes, hotBoiler, hotValve('moon'), hotStar, crate, vent].flatMap(withSteam),
    ...plainValves,
    {
      ...{ id: 'door', flags: STEAM, skilled: null, keypad: true },
      seen: [DOOR, ...typeDigits[level]],
    },
    {
      ...{ id: 'door', flags: DOOR_OPEN, skilled: null },
      seen: [
        ['Drzwi otwarte', 'The door is open'],
        ['Naciśnij Akcję, żeby wyjść z kotłowni.', 'Press Action to leave the boiler room.'],
      ],
    },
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
  const isOpen = (play: Play): boolean | undefined =>
    roomNow(ROOMS[level], play.game).objects.find(({ id }) => id === 'door')?.isOpen;

  it('has no keypad without steam', () => {
    for (const flags of [[], VALVES.map((valve) => OPEN[valve])]) {
      const play = at(level, 'door', TWO, flags);
      play.press('tiny');
      expect(viewOf(play, 'tiny').closeUp).toBeNull();
      expect(play.game.completed).toBeNull();
      expect(play.game.toasts.tiny?.text).toEqual({
        pl: 'Te drzwi działają na parę. Kocioł jest zimny.',
        en: 'This door runs on steam. The boiler is cold.',
      });
    }
  });

  it.each(['action', 'inspect'] as const)(
    'opens its keypad with %s when there is steam, and after the right code it completes the room',
    (t) => {
      const play = at(level, 'door', TWO, STEAM);
      play.act('tiny', { t });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 0 });
      const wrong = [...code].map((digit) => (Number(digit) + 1) % 10).join('');
      play.act('tiny', { t: 'keypad', digits: wrong });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 1 });
      expect([play.game.flags, isOpen(play)]).toEqual([STEAM, false]);
      play.act('tiny', { t: 'keypad', digits: code });
      expect([play.game.flags, isOpen(play)]).toEqual([DOOR_OPEN, true]);
      expect(play.game.toasts.tiny?.text).toEqual({
        pl: 'Klik! Drzwi otwarte!',
        en: 'Click! The door is open!',
      });
      expect(play.game.completed).toBeNull();
      play.press('tiny');
      expect(play.game.completed).toMatchObject({
        title: { pl: 'Para bucha, kotłownia działa!', en: 'Full steam, the boiler is running!' },
      });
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
    expect(inCloseUps('normal').length).toBeGreaterThan(10);
    const helpers = ROOMS.hard.objects.flatMap(({ closeUps }) => closeUps.map(({ helper }) => helper));
    expect(new Set(helpers)).toEqual(new Set([null]));
  });

  it('names nobody in its messages either', () => {
    const inMessages = (level: Level): string[] =>
      named(
        ROOMS[level].objects.flatMap(({ rules }) =>
          rules.flatMap(({ effects }) =>
            effects.flatMap((effect) => (effect.type === 'message' ? [effect.text] : [])),
          ),
        ),
      );
    expect(inMessages('hard')).toEqual([]);
    expect(inMessages('normal')).toHaveLength(2);
  });

  it('never has a 3 in its code, because there is one in a clue', () => {
    const codes = (level: Level) => Array.from({ length: 200 }, (_, seed) => codeIn(ROOMS[level], seed));
    expect(codes('hard').filter((code) => code.includes('3'))).toEqual([]);
    expect(codes('normal').some((code) => code.includes('3'))).toBe(true);
  });
});

const SEEDS = [TEST_SEED, 1, 2, 3, 4];
const COUNTS = [2, 3, 4, 5, 6];
/** Every choice of 2 to 6 elves. */
const CHOICES = ELF_IDS.reduce<ElfId[][]>(
  (choices, elf) => [...choices, ...choices.map((choice) => [...choice, elf])],
  [[]],
).filter(({ length }) => length >= 2);

describe.each(LEVELS)('the whole boiler room on %s', (level) => {
  const room = ROOMS[level];
  const started = (elves: number | readonly ElfId[], seed = TEST_SEED) =>
    new Solver(new Play(room, elves, seed));
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title, message).toEqual({
      pl: 'Para bucha, kotłownia działa!',
      en: 'Full steam, the boiler is running!',
    });
  };

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i, and everybody has carried the lantern',
    (count, seed) => {
      const solver = started(count, seed);
      solver.solve();
      expectCompleted(solver);
      expect(solver.carriers.size).toBe(count);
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

  it('cannot be completed without moving the lantern', () => {
    const lit = { easy: ['heart', 'sun'], normal: ['heart', 'sun'], hard: ['sun'] }[level];
    const usable = room.objects.filter(({ useFrom }) =>
      useFrom.some((tile) => {
        const play = new Play(room, TWO);
        if (!isFree({}, roomNow(room, play.game), tile)) return false;
        play.game = { ...play.game, tiles: { ...play.game.tiles, tiny: tile } };
        play.act('tiny', { t: 'inspect' });
        const { closeUp, toast } = viewOf(play, 'tiny');
        expect(closeUp === null, nameOf(tile)).toBe(toast?.text === 'tooDark');
        return closeUp !== null;
      }),
    );
    expect(usable.map(({ id }) => id)).toEqual(lit);
  });

  it('can be completed after a wrong setting', () => {
    const solver = started(3);
    solver.readClues();
    solver.setValves(VALVES);
    expect(solver.pullLever()).toBe(false);
    expect(solver.isDark).toBe(true);
    solver.setValves(solver.setting);
    expect(solver.pullLever()).toBe(true);
    solver.finish();
    expectCompleted(solver);
  });

  it('leaves a clue on the phone when the lantern goes away, until the next step', () => {
    const solver = started(['tiny', 'handyman']);
    const { play } = solver;
    solver.takeLantern('tiny');
    solver.goAndSee('handyman', 'star');
    play.act('handyman', { t: 'inspect' });
    const { closeUp } = solver.view('handyman');
    expect(closeUp).not.toBeNull();
    solver.goTo('tiny', [{ x: 10, y: 5 }]);
    expect(solver.view('handyman')).toMatchObject({ closeUp, inDark: true, nearby: null });
    play.walk('handyman', { x: 5, y: 3 });
    expect(solver.view('handyman').closeUp).toBeNull();
  });

  describe.each([false, true])('when a player disappears and comes back: %s', (isBack) => {
    it.each(ELF_IDS)('is completed although %s had the lantern in the dark', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      solver.takeLantern(elf);
      const far = { x: 10, y: 4 };
      solver.goTo(elf, [far]);
      play.lose(elf);
      expect(play.game.items.lamp).toEqual({ tile: far });
      expect(solver.tv).toMatchObject({ dark: true, items: [{ at: { tile: far } }] });
      if (isBack) play.comeBack(elf);
      solver.solve();
      expectCompleted(solver);
    });
  });
});
