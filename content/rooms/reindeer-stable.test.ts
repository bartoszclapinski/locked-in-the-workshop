import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { isFree } from '../../src/shared/game/floor';
import type { GameState } from '../../src/shared/game/gameState';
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
import { Solver } from './testReindeerStable';

// The Reindeer Stable on every level, see the tables of spec 022. They are written by hand, so that a mistake in the
// room file cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('reindeer-stable', ROOMS_DIR, level)]),
) as Record<Level, Room>;

/** In the order in which they have to be fed. */
const REINDEER = ['bell', 'star', 'moon', 'rudolf'] as const;
type Reindeer = (typeof REINDEER)[number];

const EATS: Record<Level, Record<Reindeer, string[]>> = {
  easy: { bell: ['hay'], star: ['carrots'], moon: ['acorns'], rudolf: ['moss'] },
  normal: { bell: ['hay', 'apples'], star: ['carrots'], moon: ['acorns', 'sugar'], rudolf: ['moss'] },
  hard: { bell: ['hay', 'apples'], star: ['carrots'], moon: ['acorns', 'sugar'], rudolf: ['moss'] },
};
const DECOYS: Record<Level, string[]> = { easy: [], normal: [], hard: ['gingerbread'] };
const itemsOn = (level: Level): string[] => [...Object.values(EATS[level]).flat(), ...DECOYS[level]];

/** When it is the turn of each reindeer, and what is set when it is full. */
const TURN: Record<Reindeer, string[]> = {
  bell: [],
  star: ['bellFed'],
  moon: ['bellFed', 'starFed'],
  rudolf: ['bellFed', 'starFed', 'moonFed', 'gateOpen'],
};
const FED: Record<Reindeer, string> = {
  ...{ bell: 'bellFed', star: 'starFed', moon: 'moonFed', rudolf: 'rudolfFed' },
};
const ALL_FED = [...TURN.rudolf, 'rudolfFed'];

/** A tile from which only this object is in reach. */
const NEXT_TO = {
  star: { x: 1, y: 1 },
  moon: { x: 2, y: 1 },
  bell: { x: 4, y: 1 },
  rudolf: { x: 7, y: 1 },
  door: { x: 10, y: 0 },
  runes: { x: 0, y: 4 },
  chest: { x: 11, y: 4 },
  feeder: { x: 8, y: 7 },
} as const satisfies Record<string, Tile>;
type ObjectId = keyof typeof NEXT_TO;

/** A game in which the first elf stands next to the object, with an item or with empty hands. */
function at(
  level: Level,
  id: ObjectId,
  elves: readonly ElfId[],
  { flags = [], item }: { flags?: readonly string[]; item?: string | undefined } = {},
): Play {
  const play = new Play(ROOMS[level], elves, TEST_SEED);
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const tiles = { ...play.game.tiles, [elf]: NEXT_TO[id] };
  const items: GameState['items'] =
    item === undefined ? play.game.items : { ...play.game.items, [item]: { elf } };
  play.game = { ...play.game, flags, tiles, items };
  return play;
}

const viewOf = (play: Play, elf: ElfId): PhoneView => viewForPhone(play.game, play.lobby, elf, play.room);
const TWO = ['tiny', 'keenEar'] as const;

/** The close-up on the phone of the first elf after the Magnifier. */
function look(level: Level, id: ObjectId, elves: readonly ElfId[], flags: readonly string[]) {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = at(level, id, elves, { flags });
  play.act(elf, { t: 'inspect' });
  const { closeUp } = viewOf(play, elf);
  if (closeUp === null) throw new Error(`nothing to see at ${id}`);
  const { title, lines, digit, helper, keypad } = closeUp;
  return { title, lines: lines.map(({ text }) => text), digit, helper, keypad };
}

const others = (elf: ElfId): ElfId[] => ELF_IDS.filter((other) => other !== elf);

describe.each(LEVELS)('the floor of the stable on %s', (level) => {
  const room = ROOMS[level];

  it('has the size, the elves and the objects of the spec', () => {
    expect(room).toMatchObject({ cols: 14, rows: 10, tileWidth: 72, plates: [] });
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
      ['star', 'reindeer', 'star', '0,0 1,0', true, 'starFed'],
      ['moon', 'reindeer', 'moon', '2,0 3,0', true, 'moonFed'],
      ['bell', 'reindeer', 'bell', '4,0 5,0', true, 'bellFed'],
      ['rudolf', 'reindeer', 'nose', '6,0 7,0', true, 'rudolfFed'],
      ['door', 'door', undefined, '10,0 11,0', false, 'rudolfFed'],
      ['runes', 'runeBoard', undefined, '0,4 0,5', false, null],
      ['chest', 'crate', undefined, '11,3', true, null],
      ['feeder', 'conveyor', undefined, '8,6 9,6', true, null],
    ]);
  });

  it('never has two objects in reach of one tile, and the flat ones are used from their own tiles', () => {
    const now = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
    const names = room.objects.flatMap(({ useFrom }) =>
      useFrom.filter((tile) => isFree({}, now, tile)).map(nameOf),
    );
    expect(new Set(names).size).toBe(names.length);
    for (const id of ['door', 'runes']) {
      const object = room.objects.find((one) => one.id === id);
      expect(object?.useFrom, id).toEqual(object?.tiles);
    }
  });

  it('lets every elf take the first step when all six stand at the start', () => {
    const now = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });
    for (const elf of ELF_IDS) {
      const ways = DIRECTIONS.filter((dir) =>
        isFree(room.startTiles, now, neighbour(room.startTiles[elf], dir)),
      );
      expect(ways.length, elf).toBeGreaterThan(0);
    }
  });

  it('has the buckets on their tiles, without labels', () => {
    const all: Record<string, unknown[]> = {
      hay: ['hayBucket', '1,8', 'Wiadro siana', 'Bucket of hay'],
      apples: ['appleBucket', '9,9', 'Wiadro jabłek', 'Bucket of apples'],
      carrots: ['carrotBucket', '12,8', 'Wiadro marchewek', 'Bucket of carrots'],
      acorns: ['acornBucket', '8,3', 'Wiadro żołędzi', 'Bucket of acorns'],
      sugar: ['sugarBucket', '2,3', 'Wiadro kostek cukru', 'Bucket of sugar cubes'],
      moss: ['mossBucket', '13,5', 'Wiadro mchu', 'Bucket of moss'],
      gingerbread: ['gingerbreadBucket', '4,5', 'Wiadro pierników', 'Bucket of gingerbread'],
    };
    const seen = room.items.map(({ id, look, color, tile, name, label }) => {
      expect([color, label]).toEqual([null, null]);
      return [id, [look, nameOf(tile), name.pl, name.en]] as const;
    });
    expect(Object.fromEntries(seen)).toEqual(
      Object.fromEntries(itemsOn(level).map((id) => [id, all[id]] as const)),
    );
    expect(seen).toHaveLength({ easy: 4, normal: 6, hard: 7 }[level]);
  });

  it('asks for as many digits as the spec says', () => {
    expect(codeIn(room)).toHaveLength({ easy: 3, normal: 4, hard: 5 }[level]);
  });

  it('has the names of the spec', () => {
    expect(room.objects.map(({ name }) => [name?.pl, name?.en])).toEqual([
      ['Renifer z gwiazdą', 'Reindeer with the star'],
      ['Renifer z księżycem', 'Reindeer with the moon'],
      ['Renifer z dzwonkiem', 'Reindeer with the bell'],
      ['Rudolf', 'Rudolph'],
      ['Ciemne przejście', 'Dark passage'],
      ['Ściana z runami', 'Wall with runes'],
      ['Ciężka skrzynia', 'Heavy chest'],
      ['Podajnik karmy', 'Feed conveyor'],
    ]);
  });
});

const WRONG: LocalizedText = {
  pl: 'Kręci nosem. Tego nie zje!',
  en: 'It turns up its nose. It will not eat this!',
};
const TOO_EARLY: LocalizedText = {
  pl: 'Patrzy na sąsiadów. Teraz kolej na kogoś innego!',
  en: "It looks at the others. It is somebody else's turn!",
};
const TURNS_AWAY: LocalizedText = { pl: 'Odwraca głowę.', en: 'It turns its head away.' };
const GATE_CLOSED: LocalizedText = {
  pl: 'Bramka Rudolfa jest zamknięta na kod.',
  en: "Rudolph's gate is locked with a code.",
};
const SPITS: LocalizedText = {
  pl: 'Rudolf wypluwa to na podłogę!',
  en: 'Rudolph spits it out on the floor!',
};
const FULL: Record<Reindeer, LocalizedText> = {
  bell: {
    pl: 'Najedzony! Dzwonek na jego szyi cicho dzwoni…',
    en: 'It is full! The bell on its neck rings softly…',
  },
  star: {
    pl: 'Najedzony! Coś mignęło na jego derce…',
    en: 'It is full! Something flashed on its blanket…',
  },
  moon: {
    pl: 'Najedzony! Odsunął się od żłobu…',
    en: 'It is full! It has stepped back from the trough…',
  },
  rudolf: {
    pl: 'Nos Rudolfa świeci! Teraz widać drogę.',
    en: "Rudolph's nose is shining! Now you can see the way.",
  },
};

describe.each(LEVELS)('the buckets on %s', (level) => {
  it.each(REINDEER)('are taken by %s at its turn only if it likes them', (id) => {
    for (const item of itemsOn(level)) {
      const play = at(level, id, TWO, { flags: TURN[id], item });
      const before = play.game;
      play.act('tiny', { t: 'action' });
      const { text } = play.game.toasts.tiny ?? {};
      if (EATS[level][id].includes(item)) {
        expect(play.game.items[item], item).toEqual({ object: id, nth: 0 });
        const isFull = EATS[level][id].length === 1;
        expect(text, item).toEqual(isFull ? FULL[id] : 'itFits');
        expect(play.game.flags, item).toEqual(isFull ? [...TURN[id], FED[id]] : TURN[id]);
      } else {
        expect(play.game.items, item).toEqual(before.items);
        expect(play.game.flags, item).toEqual(TURN[id]);
        expect(text, item).toEqual(id === 'rudolf' ? SPITS : level === 'hard' ? TURNS_AWAY : WRONG);
      }
    }
  });

  it.each(['star', 'moon', 'rudolf'] as const)('are all refused by %s before its turn', (id) => {
    // Everything but the last thing that it waits for.
    const flags = TURN[id].slice(0, -1);
    for (const item of itemsOn(level)) {
      const play = at(level, id, TWO, { flags, item });
      const before = play.game;
      play.act('tiny', { t: 'action' });
      expect(play.game.items, item).toEqual(before.items);
      expect(play.game.flags, item).toEqual(flags);
      expect(play.game.toasts.tiny?.text, item).toEqual(
        id === 'rudolf' ? GATE_CLOSED : level === 'hard' ? TURNS_AWAY : TOO_EARLY,
      );
    }
  });

  it('are put down in front of a full reindeer', () => {
    for (const id of ['bell', 'star', 'moon'] as const) {
      const eaten = Object.fromEntries(EATS[level][id].map((item, nth) => [item, { object: id, nth }]));
      const play = at(level, id, TWO, { flags: [...TURN[id], FED[id]], item: 'moss' });
      play.game = { ...play.game, items: { ...play.game.items, ...eaten } };
      play.act('tiny', { t: 'action' });
      expect(play.game.items.moss, id).toEqual({ tile: NEXT_TO[id] });
    }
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

const UV = ['Latarka UV', 'UV Torch'] as const;
const HUNGRY = ['Głodny renifer', 'Hungry reindeer'] as const;

function statesOn(level: Level): State[] {
  const isHard = level === 'hard';
  const isEasy = level === 'easy';
  type Text = Texts[number];
  const onHard = (hard: Text, other: Text): Text => (isHard ? hard : other);

  const hungryBell: Omit<State, 'flags'> = {
    ...{ id: 'bell', skilled: 'uvTorch' },
    seen: [
      UV,
      ['Na żłobie świeci napis:', 'A sign glows on the trough:'],
      isEasy ? ['„Siano.”', '“Hay.”'] : ['„Siano i jabłka.”', '“Hay and apples.”'],
    ],
    others: [
      HUNGRY,
      onHard(
        [
          'Na żłobie coś jest, ale w zwykłym świetle tego nie widać.',
          'There is something on the trough, but ordinary light does not show it.',
        ],
        [
          'Napis na żłobie jest niewidzialny. Przeczyta go tylko Zielony, czyli Latarka UV.',
          'The sign on the trough is invisible. Only Green, the UV Torch, can read it.',
        ],
      ),
    ],
  };
  const fullBell: Omit<State, 'flags'> = {
    ...{ id: 'bell', skilled: 'keenEar', digit: 1 },
    seen: [
      ['Słyszysz dzwonek', 'You hear the bell'],
      ['Dzwonek wydzwania cyfrę', 'The bell rings out a digit'],
    ],
    others: [
      ['Dzwonek dzwoni', 'The bell is ringing'],
      onHard(
        [
          'Ledwo go słychać. Trzeba bardzo dobrego ucha.',
          'You can barely hear it. It takes a very good ear.',
        ],
        [
          'Ledwo go słychać. Zrozumie to tylko Fioletowy, czyli Słuch.',
          'You can barely hear it. Only Purple, the Keen Ear, can make it out.',
        ],
      ),
    ],
  };
  const hungryStar: Omit<State, 'flags'> = {
    ...{ id: 'star', skilled: 'tiny' },
    seen: [
      ['Pod żłobem', 'Under the trough'],
      onHard(
        ['Leżą tu same ogryzione marchewki.', 'There are only nibbled carrots here.'],
        [
          'Same ogryzione marchewki! To jego ulubione jedzenie.',
          'Nothing but nibbled carrots! They are its favorite food.',
        ],
      ),
    ],
    others: [
      HUNGRY,
      onHard(
        [
          'Pod żłobem leżą jakieś resztki. Trzeba się tam wcisnąć.',
          'There are some leftovers under the trough. Somebody has to squeeze in.',
        ],
        [
          'Co on lubi jeść? Resztki pod żłobem sprawdzi tylko Żółty, czyli Mały.',
          'What does it like to eat? Only Yellow, Tiny, can check the leftovers under the trough.',
        ],
      ),
    ],
  };
  const fullStar: Omit<State, 'flags'> = {
    ...{ id: 'star', skilled: 'uvTorch', digit: 2 },
    seen: [UV, ['Na derce świeci cyfra', 'A digit glows on the blanket']],
    others: [
      ['Derka renifera', "The reindeer's blanket"],
      onHard(
        [
          'Coś na niej jest, ale w zwykłym świetle tego nie widać.',
          'There is something on it, but ordinary light does not show it.',
        ],
        [
          'Coś na niej jest, ale zobaczy to tylko Zielony, czyli Latarka UV.',
          'There is something on it, but only Green, the UV Torch, can see it.',
        ],
      ),
    ],
  };
  const hungryMoon: Omit<State, 'flags'> = {
    ...{ id: 'moon', skilled: 'keenEar' },
    seen: [
      ['Renifer mruczy', 'The reindeer is mumbling'],
      onHard(
        ['„Ten z dzwonkiem zawsze je przede mną…”', '“The one with the bell always eats before me…”'],
        [
          '„Znowu muszę czekać, aż naje się ten z gwiazdą…”',
          '“Again I have to wait until the one with the star is full…”',
        ],
      ),
    ],
    others: [
      HUNGRY,
      onHard(
        [
          'Mruczy coś pod nosem. Trzeba bardzo dobrego ucha.',
          'It is mumbling something. It takes a very good ear.',
        ],
        [
          'Mruczy coś pod nosem. Zrozumie to tylko Fioletowy, czyli Słuch.',
          'It is mumbling something. Only Purple, the Keen Ear, can make it out.',
        ],
      ),
    ],
  };
  const fullMoon: Omit<State, 'flags'> = {
    ...{ id: 'moon', skilled: 'tiny', digit: 3 },
    seen: [
      ['Za żłobem', 'Behind the trough'],
      ['Ktoś wydrapał tu cyfrę', 'Somebody has scratched a digit here'],
    ],
    others: [
      ['Za wąsko', 'Too narrow'],
      onHard(
        [
          'Coś jest za żłobem. Trzeba się tam wcisnąć.',
          'There is something behind the trough. Somebody has to squeeze in.',
        ],
        [
          'Coś jest za żłobem. Wciśnie się tam tylko Żółty, czyli Mały.',
          'There is something behind the trough. Only Yellow, Tiny, can squeeze in.',
        ],
      ),
    ],
  };
  const typeDigits: Record<Level, Texts> = {
    easy: [
      ['Wpisz 3 cyfry i naciśnij OK.', 'Type 3 digits and press OK.'],
      ['Każdy najedzony renifer ma jedną.', 'Every reindeer that is full has one.'],
    ],
    normal: [['Wpisz 4 cyfry i naciśnij OK.', 'Type 4 digits and press OK.']],
    hard: [['Wpisz 5 cyfr i naciśnij OK.', 'Type 5 digits and press OK.']],
  };
  const gate: Omit<State, 'flags'> = {
    ...{ id: 'rudolf', skilled: null, keypad: true },
    seen: [['Bramka Rudolfa', "Rudolph's gate"], ...typeDigits[level]],
  };
  const dark: Omit<State, 'flags'> = {
    ...{ id: 'door', skilled: null },
    seen: [
      ['Ciemne przejście', 'Dark passage'],
      ['Nic tu nie widać.', 'You cannot see a thing.'],
      [
        'Ktoś ma nos, który świeci, gdy nie jest głodny.',
        'Somebody has a nose that shines when he is not hungry.',
      ],
    ],
  };
  const inRunes: Record<Level, Texts> = {
    easy: [
      [
        '„Najpierw je Dzwonek, potem Gwiazda, a po niej Księżyc.”',
        '“First the Bell eats, then the Star, and after it the Moon.”',
      ],
    ],
    normal: [['„Gwiazda je zaraz po Dzwonku.”', '“The Star eats right after the Bell.”']],
    hard: [
      ['„Przed bramką Rudolfa jedzą trzy renifery.', '“Three reindeer eat before Rudolph.'],
      ['Gwiazda nie jest pierwsza ani trzecia.”', 'The Star is neither the first nor the third.”'],
    ],
  };
  const runes: Omit<State, 'flags'> = {
    ...{ id: 'runes', skilled: 'runeReader' },
    seen: [['Runy elfów', 'Elf runes'], ...inRunes[level]],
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
  const nextToLetter = ['Obok listu jest cyfra.', 'There is a digit next to the letter.'] as const;
  const letter: Record<Level, Texts> = {
    easy: [
      ['„Kochany Mikołaju! Rudolf je tylko mech. Zosia”', '“Dear Santa! Rudolph eats only moss. Zosia”'],
    ],
    normal: [['„Rudolf je tylko mech. Zosia”', '“Rudolph eats only moss. Zosia”'], nextToLetter],
    hard: [
      [
        '„Rudolf je tylko mech, a pierniki są dla elfów. Zosia, 6 lat”',
        '“Rudolph eats only moss, and gingerbread is for elves. Zosia, aged 6”',
      ],
      nextToLetter,
    ],
  };
  const chest: Omit<State, 'flags'> = {
    ...{ id: 'chest', skilled: 'strongman', ...(isEasy ? {} : { digit: 4 }) },
    seen: [['List pod wiekiem', 'A letter under the lid'], ...letter[level]],
    others: [
      ['Ani drgnie', "It won't budge"],
      onHard(
        ['Trzeba kogoś naprawdę silnego.', 'It takes somebody really strong.'],
        ['Wieko podniesie tylko Czerwony, czyli Siłacz.', 'Only Red, the Strongman, can lift the lid.'],
      ),
    ],
  };
  const feeder: Omit<State, 'flags'> = {
    ...{ id: 'feeder', skilled: 'handyman' },
    seen: [
      ['Naprawiony podajnik', 'Conveyor repaired'],
      ['Na wyświetlaczu widać napis:', 'The display says:'],
      isEasy
        ? ['„Księżyc: żołędzie.”', '“Moon: acorns.”']
        : ['„Księżyc: żołędzie i cukier.”', '“Moon: acorns and sugar.”'],
    ],
    others: [
      ['Zepsuty podajnik', 'Broken conveyor'],
      onHard(
        ['Ktoś musi go naprawić.', 'Somebody has to repair it.'],
        ['Naprawi go tylko Pomarańczowy, czyli Złota rączka.', 'Only Orange, the Handyman, can repair it.'],
      ),
    ],
  };
  const feederAtTheEnd: Omit<State, 'flags'> = isHard
    ? {
        ...{ ...feeder, digit: 5 },
        seen: [
          ['Naprawiony podajnik', 'Conveyor repaired'],
          ['Wyświetlacz pokazuje teraz cyfrę', 'The display now shows a digit'],
        ],
      }
    : feeder;
  const threeFed = ['bellFed', 'starFed', 'moonFed'];

  return [
    { ...hungryBell, flags: [] },
    { ...hungryBell, flags: ['gateOpen', 'rudolfFed'] },
    { ...fullBell, flags: ['bellFed'] },
    { ...fullBell, flags: ALL_FED },
    { ...hungryStar, flags: [] },
    { ...hungryStar, flags: ['bellFed'] },
    { ...fullStar, flags: TURN.moon },
    { ...fullStar, flags: ALL_FED },
    { ...hungryMoon, flags: [] },
    { ...hungryMoon, flags: TURN.moon },
    { ...fullMoon, flags: threeFed },
    { ...fullMoon, flags: ALL_FED },
    { ...gate, flags: [] },
    { ...gate, flags: threeFed },
    {
      ...{ id: 'rudolf', flags: TURN.rudolf, skilled: null },
      seen: [
        ['Głodny Rudolf', 'Hungry Rudolph'],
        ['Bramka jest otwarta.', 'The gate is open.'],
        ['Rudolf czeka na swój przysmak.', 'Rudolph is waiting for his favorite food.'],
      ],
    },
    {
      ...{ id: 'rudolf', flags: ALL_FED, skilled: null },
      seen: [
        ['Nos świeci!', 'The nose is shining!'],
        ['Rudolf oświetla wam przejście.', 'Rudolph lights up the passage for you.'],
      ],
    },
    { ...dark, flags: [] },
    { ...dark, flags: TURN.rudolf },
    {
      ...{ id: 'door', flags: ALL_FED, skilled: null },
      seen: [
        ['Droga wolna', 'The way is clear'],
        ['Naciśnij Akcję, żeby wyjść ze stajni.', 'Press Action to leave the stable.'],
      ],
    },
    { ...runes, flags: [] },
    { ...runes, flags: ALL_FED },
    { ...chest, flags: [] },
    { ...chest, flags: ALL_FED },
    { ...feeder, flags: [] },
    { ...feeder, flags: TURN.moon },
    { ...feederAtTheEnd, flags: threeFed },
    { ...feederAtTheEnd, flags: ALL_FED },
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

describe.each(LEVELS)("Rudolph's gate on %s", (level) => {
  const code = codeIn(ROOMS[level]);

  it.each([
    ['action', undefined],
    ['inspect', undefined],
    ['inspect', 'moss'],
  ] as const)('opens its keypad with %s and %s in the hands, and then with the right code', (t, item) => {
    const play = at(level, 'rudolf', TWO, { item });
    play.act('tiny', { t });
    expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 0 });
    play.act('tiny', { t: 'keypad', digits: [...code].reverse().join('') });
    expect(play.game.flags).toEqual([]);
    expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 1 });
    play.act('tiny', { t: 'keypad', digits: code });
    expect(play.game.flags).toEqual(['gateOpen']);
    expect(play.game.toasts.tiny?.text).toEqual({
      pl: 'Klik! Bramka otwarta. Rudolf jest głodny!',
      en: 'Click! The gate is open. Rudolph is hungry!',
    });
  });

  it('does not open the keypad with Action and a bucket in the hands', () => {
    const play = at(level, 'rudolf', TWO, { item: 'moss' });
    play.act('tiny', { t: 'action' });
    expect(viewOf(play, 'tiny').closeUp).toBeNull();
    expect(play.game.toasts.tiny?.text).toEqual(GATE_CLOSED);
  });
});

describe.each(LEVELS)('Action at the door on %s', (level) => {
  const isOpen = (play: Play): boolean | undefined =>
    roomNow(ROOMS[level], play.game).objects.find(({ id }) => id === 'door')?.isOpen;

  it.each([undefined, 'hay'])('completes the room only when Rudolph is fed, with %s in the hands', (item) => {
    for (const flags of [[], TURN.star, TURN.rudolf]) {
      const play = at(level, 'door', TWO, { flags, item });
      const before = play.game;
      expect(isOpen(play)).toBe(false);
      play.act('tiny', { t: 'action' });
      expect(play.game.completed).toBeNull();
      expect(play.game.items).toEqual(before.items);
      expect(play.game.toasts.tiny?.text).toEqual({
        pl: 'Za ciemno, żeby iść dalej. Kto nam poświeci?',
        en: 'It is too dark to go on. Who will light the way?',
      });
    }
    const play = at(level, 'door', TWO, { flags: ALL_FED, item });
    expect(isOpen(play)).toBe(true);
    play.act('tiny', { t: 'action' });
    expect(play.game.completed).toMatchObject({
      title: { pl: 'Renifery najedzone!', en: 'The reindeer are full!' },
    });
  });
});

type Hungry = Exclude<Reindeer, 'rudolf'>;
const ORDERS: Hungry[][] = [
  ['bell', 'star', 'moon'],
  ['bell', 'moon', 'star'],
  ['star', 'bell', 'moon'],
  ['star', 'moon', 'bell'],
  ['moon', 'bell', 'star'],
  ['moon', 'star', 'bell'],
];

describe('the clues about the order', () => {
  const turn = (order: Hungry[], id: Hungry): number => order.indexOf(id) + 1;
  /** What the texts in `statesOn` say. */
  const CLUES: Record<'normal' | 'hard', Record<'runes' | 'moon', (order: Hungry[]) => boolean>> = {
    normal: {
      runes: (order) => turn(order, 'star') === turn(order, 'bell') + 1,
      moon: (order) => turn(order, 'moon') > turn(order, 'star'),
    },
    hard: {
      runes: (order) => ![1, 3].includes(turn(order, 'star')),
      moon: (order) => turn(order, 'moon') > turn(order, 'bell'),
    },
  };

  it.each(['normal', 'hard'] as const)('leave only one order together, and more alone: %s', (level) => {
    const { runes, moon } = CLUES[level];
    expect(ORDERS.filter((order) => runes(order) && moon(order))).toEqual([['bell', 'star', 'moon']]);
    expect(ORDERS.filter(runes).length).toBeGreaterThanOrEqual(2);
    expect(ORDERS.filter(moon).length).toBeGreaterThanOrEqual(2);
  });
});

describe('Hard', () => {
  it('never names an elf or a color to those who cannot help, and has no picture of an elf', () => {
    const words = [
      ...['siłacz', 'złota rączk', 'mały', 'latark', 'tłumacz', 'słuch'],
      ...['strongman', 'handyman', 'tiny', 'uv', 'rune reader', 'keen ear'],
      ...['czerwon', 'pomarańcz', 'żółt', 'zielon', 'niebiesk', 'fiolet'],
      ...['red', 'orange', 'yellow', 'green', 'blue', 'purple'],
    ].map((word) => new RegExp(`(?<!\\p{L})${word}`, 'iu'));
    const named = (level: Level): string[] =>
      ROOMS[level].objects.flatMap(({ closeUps }) =>
        closeUps
          .filter(({ conditions }) => !conditions.some(({ type }) => type === 'skill'))
          .flatMap(({ title, lines }) => [title, ...lines.map(({ text }) => text)])
          .flatMap(({ pl, en }) => [pl, en])
          .filter((text) => words.some((word) => word.test(text))),
      );
    expect(named('hard')).toEqual([]);
    expect(named('normal').length).toBeGreaterThan(10);
    const helpers = ROOMS.hard.objects.flatMap(({ closeUps }) => closeUps.map(({ helper }) => helper));
    expect(new Set(helpers)).toEqual(new Set([null]));
  });

  it('never has a 6 in its code, because there is one in the letter', () => {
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
/** Every order of the four. */
const ATTEMPTS = ORDERS.flatMap((order) =>
  [0, 1, 2, 3].map((i): Reindeer[] => [...order.slice(0, i), 'rudolf', ...order.slice(i)]),
);

describe.each(LEVELS)('the whole stable on %s', (level) => {
  const room = ROOMS[level];
  const started = (elves: number | readonly ElfId[], seed = TEST_SEED) =>
    new Solver(new Play(room, elves, seed));
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title, message).toEqual({
      pl: 'Renifery najedzone!',
      en: 'The reindeer are full!',
    });
  };
  const notEaten = ({ play }: Solver): string[] =>
    Object.entries(play.game.items).flatMap(([id, spot]) => ('object' in spot ? [] : [id]));

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i',
    (count, seed) => {
      const solver = started(count, seed);
      solver.solve();
      expectCompleted(solver);
      expect(notEaten(solver)).toEqual(DECOYS[level]);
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

  it('can be fed only in one of the 24 orders, and no attempt makes it impossible', () => {
    expect(new Set(ATTEMPTS.map((order) => order.join())).size).toBe(24);
    for (const attempt of ATTEMPTS) {
      const solver = started(2);
      solver.readClues();
      const fed = attempt.filter((id) => {
        if (id === 'rudolf') {
          solver.readDigits();
          // Without all the digits the gate stays closed.
          solver.tryGate();
        }
        return solver.feed(id);
      });
      const name = attempt.join();
      expect(fed.length === 4, name).toBe(name === 'bell,star,moon,rudolf');
      // A reindeer eats only after those that come before it in the right order.
      expect(fed, name).toEqual(REINDEER.slice(0, fed.length));
      if (fed.length < 4) {
        for (const id of REINDEER.slice(fed.length, 3)) expect(solver.feed(id), `${name}: ${id}`).toBe(true);
        solver.finish();
      } else solver.leave();
      expectCompleted(solver, name);
    }
  });

  it('can be completed when the code is guessed and Rudolph eats first', () => {
    const solver = started(3);
    expect(solver.tryGate(codeIn(room))).toBe(true);
    solver.readClues();
    expect(solver.feed('rudolf')).toBe(true);
    solver.feedTheThree();
    expect(solver.play.game.completed).toBeNull();
    solver.leave();
    expectCompleted(solver);
    expect(notEaten(solver)).toEqual(DECOYS[level]);
  });

  describe.each([false, true])('when a player disappears and comes back: %s', (isBack) => {
    it.each(ELF_IDS)('is completed although %s had a bucket in the hands', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      solver.pickUp(elf, 'mossBucket');
      expect(play.game.items.moss).toEqual({ elf });
      play.lose(elf);
      expect(play.game.items.moss).toEqual({ tile: { x: 13, y: 5 } });
      if (isBack) play.comeBack(elf);
      solver.solve();
      expectCompleted(solver);
    });

    it('is completed although this one was at the keypad', () => {
      const solver = started(['strongman', 'handyman', 'runeReader']);
      const { play } = solver;
      solver.readClues();
      solver.feedTheThree();
      expect(solver.openKeypad('handyman')).toBe(codeIn(room).length);
      play.lose('handyman');
      if (isBack) play.comeBack('handyman');
      solver.finish();
      expectCompleted(solver);
    });
  });
});
