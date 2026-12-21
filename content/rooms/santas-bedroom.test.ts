import { describe, expect, it } from 'vitest';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { isFree } from '../../src/shared/game/floor';
import type { GameState } from '../../src/shared/game/gameState';
import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { platesForTv } from '../../src/shared/game/plates';
import { nameOf } from '../../src/shared/game/testFloor';
import { Play } from '../../src/shared/game/testPlay';
import { DIRECTIONS, neighbour } from '../../src/shared/grid/direction';
import type { Tile } from '../../src/shared/grid/tile';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import { neededPlates } from '../../src/shared/rooms/plates';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import { Solver } from './testSantasBedroom';

// Santa's Bedroom on every level, see the tables of spec 021. They are written by hand, so that a mistake in the room
// file cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('santas-bedroom', ROOMS_DIR, level)]),
) as Record<Level, Room>;

const PLACES = ['nightstand', 'wardrobe', 'tree'] as const;
type PlaceId = (typeof PLACES)[number];
const FULL: Record<PlaceId, string> = {
  ...{ nightstand: 'nightstandFull', wardrobe: 'wardrobeFull', tree: 'treeFull' },
};
const ALL_FULL = Object.values(FULL);
const WOUND_UP = [...ALL_FULL, 'clockOn'];

/** What belongs where. */
const BELONGS: Record<Level, Record<PlaceId, string[]>> = {
  easy: { nightstand: ['glasses', 'cocoa'], wardrobe: ['hat'], tree: ['gift'] },
  normal: { nightstand: ['glasses', 'cocoa'], wardrobe: ['hat', 'belt'], tree: ['gift'] },
  hard: { nightstand: ['glasses', 'cocoa'], wardrobe: ['hat', 'belt'], tree: ['gift'] },
};
const itemsOn = (level: Level): string[] => Object.values(BELONGS[level]).flat();

/** A tile from which only this object is in reach. */
const NEXT_TO = {
  bed: { x: 5, y: 5 },
  clock: { x: 11, y: 1 },
  nightstand: { x: 3, y: 1 },
  wardrobe: { x: 6, y: 1 },
  tree: { x: 0, y: 1 },
  runes: { x: 0, y: 4 },
  chest: { x: 1, y: 7 },
  vent: { x: 9, y: 8 },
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
function look(level: Level, id: ObjectId, elves: readonly ElfId[], flags: readonly string[] = []) {
  const [elf] = elves;
  if (elf === undefined) throw new Error('nobody plays');
  const play = at(level, id, elves, { flags });
  play.act(elf, { t: 'inspect' });
  const { closeUp } = viewOf(play, elf);
  if (closeUp === null) throw new Error(`nothing to see at ${id}`);
  const { title, lines, digit, helper, keypad } = closeUp;
  return {
    ...{ title: title.pl, lines: lines.map(({ text }) => text.pl), digit, helper, keypad },
    english: lines.map(({ text }) => text.en),
  };
}

const others = (elf: ElfId): ElfId[] => ELF_IDS.filter((other) => other !== elf);

describe.each(LEVELS)('the floor of the bedroom on %s', (level) => {
  const room = ROOMS[level];

  it('has the size, the elves and the furniture of the spec', () => {
    expect(room).toMatchObject({ cols: 12, rows: 10, tileWidth: 72 });
    expect(Object.fromEntries(ELF_IDS.map((elf) => [elf, nameOf(room.startTiles[elf])]))).toEqual({
      ...{ strongman: '4,7', handyman: '5,7', tiny: '6,7' },
      ...{ uvTorch: '4,8', runeReader: '5,8', keenEar: '6,8' },
    });
    expect(
      room.objects.map(({ id, look, tiles, blocks }) => [id, look, tiles.map(nameOf).join(' '), blocks]),
    ).toEqual([
      ['bed', 'bed', '4,4 5,4 6,4', true],
      ['clock', 'clock', '11,0', true],
      ['nightstand', 'table', '3,0', true],
      ['wardrobe', 'shelf', '6,0 7,0', true],
      ['tree', 'tree', '0,0', true],
      ['runes', 'runeBoard', '0,4 0,5', false],
      ['chest', 'crate', '1,8', true],
      ['vent', 'shaft', '9,8', false],
    ]);
  });

  it('never has two objects in reach of one tile', () => {
    const names = room.objects.flatMap(({ useFrom }) => useFrom.map(nameOf));
    expect(new Set(names).size).toBe(names.length);
    const vent = room.objects.find(({ id }) => id === 'vent');
    expect(vent?.useFrom.map(nameOf).sort()).toEqual(['10,8', '8,8', '9,7', '9,8', '9,9']);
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

  it('has the presents in their colors on their tiles, without labels', () => {
    const all: Record<string, unknown[]> = {
      cocoa: ['red', '10,6', 'Czerwony prezent', 'Red present'],
      glasses: ['blue', '2,7', 'Niebieski prezent', 'Blue present'],
      hat: ['green', '10,4', 'Zielony prezent', 'Green present'],
      belt: ['purple', '8,6', 'Fioletowy prezent', 'Purple present'],
      gift: ['gold', '11,9', 'Złoty prezent', 'Gold present'],
    };
    const seen = room.items.map(({ id, look, color, tile, name, label }) => {
      expect([look, label]).toEqual(['present', null]);
      return [id, [color, nameOf(tile), name.pl, name.en]] as const;
    });
    expect(Object.fromEntries(seen)).toEqual(
      Object.fromEntries(itemsOn(level).map((id) => [id, all[id]] as const)),
    );
    expect(seen).toHaveLength(level === 'easy' ? 4 : 5);
  });

  it('asks for as many digits as the spec says', () => {
    expect(codeIn(room)).toHaveLength({ easy: 3, normal: 4, hard: 5 }[level]);
  });
});

describe.each(LEVELS)('the presents on %s', (level) => {
  const room = ROOMS[level];

  it('belong to exactly the places of the spec', () => {
    const waiting = room.objects.flatMap(({ id, place }) =>
      place === null ? [] : [[id, [...place.items].sort(), place.flag] as const],
    );
    expect(waiting).toEqual(PLACES.map((id) => [id, [...BELONGS[level][id]].sort(), FULL[id]]));
  });

  it('are taken by their place and stay in the hands at every other one', () => {
    for (const place of PLACES) {
      for (const id of itemsOn(level)) {
        const items = { ...new Play(room, 2).game.items, [id]: { elf: 'tiny' } } as const;
        const play = at(level, place, ['tiny', 'keenEar'], { items });
        play.act('tiny', { t: 'action' });
        const name = `${id} at the ${place}`;
        if (BELONGS[level][place].includes(id)) {
          expect(play.game.items[id], name).toEqual({ object: place, nth: 0 });
        } else {
          expect(play.game.items, name).toEqual(items);
          expect(play.game.flags, name).toEqual([]);
          expect(play.game.toasts.tiny?.text, name).toEqual(
            level === 'hard'
              ? { pl: 'To nie tutaj.', en: 'Not here.' }
              : { pl: 'To nie tutaj. Kto wie, co jest w środku?', en: 'Not here. Who knows what is inside?' },
          );
        }
      }
    }
  });

  it('make a place full one by one, and only the last one brings its message', () => {
    const messages: Record<PlaceId, string> = {
      nightstand: 'Okulary i kakao czekają. Ale lampka nie świeci…',
      wardrobe: 'Ubranie Mikołaja czeka.',
      tree: `Niespodzianka dla Mikołaja czeka.${level === 'easy' ? '' : ' Spójrz na gwiazdę!'}`,
    };
    for (const place of PLACES) {
      // Any order of the presents is good.
      for (const ids of [BELONGS[level][place], [...BELONGS[level][place]].reverse()]) {
        const play = at(level, place, ['tiny', 'keenEar']);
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
    }
  });
});

/** One state of an object: what the elf with the skill sees, and what the others see. */
interface State {
  readonly id: ObjectId;
  readonly flags: readonly string[];
  /** `null` = everybody sees the same. */
  readonly skilled: ElfId | null;
  /** The title and the Polish lines for the skilled one; for everybody when there is no skill. */
  readonly seen: readonly string[];
  /** The place of the digit in the code. */
  readonly digit?: number;
  readonly keypad?: true;
  /** The title and the Polish line for the others. */
  readonly others?: readonly [title: string, line: string];
}

function statesOn(level: Level): State[] {
  const isHard = level === 'hard';
  const isEasy = level === 'easy';
  const withoutNightstand = ['wardrobeFull', 'treeFull'];

  const asleep = {
    id: 'bed',
    skilled: 'keenEar',
    others: [
      'Mikołaj śpi',
      `Coś mamrocze przez sen. ${isHard ? 'Trzeba bardzo dobrego ucha.' : 'Zrozumie to tylko Fioletowy, czyli Słuch.'}`,
    ],
  } as const;
  const cocoa = isHard
    ? '„Moje kakao… w czerwonym prezencie… Jeszcze 7 minut…”'
    : '„Moje kakao… w czerwonym prezencie…”';
  const mumbling = { ...asleep, seen: ['Mikołaj mamrocze', cocoa] };
  const snoring = { ...asleep, seen: ['Mikołaj chrapie', 'Chrapie tyle razy, ile wynosi cyfra'], digit: 5 };
  const stopped = {
    id: 'clock',
    skilled: null,
    seen: [
      ...['Budzik stoi', 'Najpierw przygotujcie wszystko dla Mikołaja:'],
      'szafkę nocną, półkę na ubrania i choinkę.',
    ],
  } as const;
  const keypad = {
    easy: ['Wpisz 3 cyfry i naciśnij OK.', 'Szukajcie ich w kufrze, w szybie i na szafce nocnej.'],
    normal: ['Wpisz 4 cyfry i naciśnij OK.'],
    hard: ['Wpisz 5 cyfr i naciśnij OK.'],
  }[level];
  const note = {
    id: 'nightstand',
    skilled: null,
    seen: ['Karteczka od Mikołaja', '„Tu mają leżeć okulary i kakao.”', 'Ktoś zapakował je w prezenty!'],
  } as const;
  const lamp = {
    id: 'nightstand',
    skilled: 'handyman',
    digit: 3,
    seen: ['Naprawiona lampka', 'Na abażurze świeci cyfra'],
    others: [
      'Zepsuta lampka',
      isHard ? 'Ktoś musi ją naprawić.' : 'Naprawi ją tylko Pomarańczowy, czyli Złota rączka.',
    ],
  } as const;
  const sign = {
    id: 'wardrobe',
    skilled: 'uvTorch',
    seen: [
      ...['Latarka UV', 'Na desce świeci napis:'],
      isEasy ? '„Czapka: zielony prezent.”' : '„Czapka: zielony prezent. Pas: fioletowy.”',
    ],
    others: [
      'Półka na ubrania',
      isHard
        ? 'Brakuje ubrania Mikołaja. W zwykłym świetle napisu nie widać.'
        : 'Brakuje ubrania Mikołaja. Niewidzialny napis przeczyta tylko Zielony, czyli Latarka UV.',
    ],
  } as const;
  const empty = {
    id: 'tree',
    skilled: null,
    seen: [
      ...['Pusto pod choinką', 'Tu ma leżeć niespodzianka od was dla Mikołaja.'],
      'Nikt nie pamięta, jaki ma kolor.',
    ],
  } as const;
  const star: Pick<State, 'seen' | 'digit'> = isEasy
    ? { seen: ['Gwiazda się zapaliła', 'Mikołaj się ucieszy!'] }
    : { seen: ['Gwiazda się zapaliła', 'W środku gwiazdy widać cyfrę'], digit: 4 };

  return [
    { ...mumbling, flags: [] },
    { ...mumbling, flags: withoutNightstand },
    { ...(isHard ? snoring : mumbling), flags: ['nightstandFull'] },
    { ...(isHard ? snoring : mumbling), flags: ALL_FULL },
    {
      ...{ id: 'bed', flags: WOUND_UP, skilled: null },
      seen: [
        ...['Mikołaj śpi dalej', 'Obudzicie go tylko wszyscy razem.'],
        'Stańcie na świecących płytach wokół łóżka.',
      ],
    },
    {
      ...{ id: 'bed', flags: [...WOUND_UP, 'awake'], skilled: null },
      seen: ['Mikołaj nie śpi!', 'Naciśnij Akcję, żeby powiedzieć mu „dzień dobry”.'],
    },
    { ...stopped, flags: [] },
    ...ALL_FULL.map((missing) => ({ ...stopped, flags: ALL_FULL.filter((flag) => flag !== missing) })),
    { id: 'clock', flags: ALL_FULL, skilled: null, seen: ['Wielki budzik', ...keypad], keypad: true },
    {
      ...{ id: 'clock', flags: WOUND_UP, skilled: null },
      seen: ['Budzik dzwoni', 'Mikołaj go nie słyszy. Stańcie wszyscy wokół łóżka.'],
    },
    { ...note, flags: [] },
    { ...note, flags: withoutNightstand },
    { ...lamp, flags: ['nightstandFull'] },
    { ...lamp, flags: WOUND_UP },
    { ...sign, flags: [] },
    { ...sign, flags: ['nightstandFull', 'treeFull'] },
    {
      ...{ id: 'wardrobe', flags: ['wardrobeFull'], skilled: null },
      seen: ['Półka na ubrania', 'Wszystko wisi na miejscu.'],
    },
    { ...empty, flags: [] },
    { ...empty, flags: ['nightstandFull', 'wardrobeFull'] },
    { id: 'tree', skilled: null, flags: ['treeFull'], ...star },
    {
      ...{ id: 'runes', flags: [], skilled: 'runeReader' },
      seen: ['Runy elfów', '„Okulary śpią w niebieskim prezencie.”'],
      others: [
        'Dziwne znaki',
        isHard ? 'Ktoś musi znać stare pismo elfów.' : 'Runy przeczyta tylko Niebieski, czyli Tłumacz run.',
      ],
    },
    {
      ...{ id: 'chest', flags: [], skilled: 'strongman', digit: 1 },
      seen: ['Pod wiekiem', 'Na wieku ktoś wyrzeźbił cyfrę'],
      others: [
        'Ani drgnie',
        isHard ? 'Trzeba kogoś naprawdę silnego.' : 'Wieko podniesie tylko Czerwony, czyli Siłacz.',
      ],
    },
    {
      ...{ id: 'vent', flags: [], skilled: 'tiny', digit: 2 },
      seen: ['W szybie', 'Ktoś narysował cyfrę w kurzu'],
      others: ['Za wąsko', isHard ? 'Trzeba się tam wcisnąć.' : 'Wejdzie tam tylko Żółty, czyli Mały.'],
    },
  ];
}

const ALL_STATES = LEVELS.flatMap((level) =>
  statesOn(level).map((state) => ({ level, state, name: `${state.id} with [${state.flags.join()}]` })),
);

describe.each(ALL_STATES)('on $level the $name', ({ level, state }) => {
  const { id, flags, skilled, seen } = state;
  const code = codeIn(ROOMS[level]);
  const [title, ...lines] = seen;
  const digit =
    state.digit === undefined
      ? null
      : { value: Number(code[state.digit - 1]), place: state.digit, of: code.length };
  const keypad = state.keypad ? { length: code.length, wrongCodes: 0 } : null;
  const right = { title, lines, digit, keypad, helper: null };

  it('shows the elf with the skill, or everybody, what the spec says', () => {
    for (const elf of skilled === null ? ELF_IDS : [skilled]) {
      expect(look(level, id, [elf, ...others(elf)], flags), elf).toMatchObject(right);
    }
  });

  it('shows the others only who can help, and everything when this elf is not on the floor', () => {
    expect(state.others === undefined).toBe(skilled === null);
    if (skilled === null) return;
    const [otherTitle, line] = state.others ?? [];
    for (const elf of others(skilled)) {
      const all = [elf, ...others(elf)];
      expect(look(level, id, all, flags), elf).toMatchObject({
        ...{ title: otherTitle, lines: [line], digit: null, keypad: null },
        helper: level === 'hard' ? null : skilled,
      });
      const without = all.filter((one) => one !== skilled);
      expect(look(level, id, without, flags), `${elf} without ${skilled}`).toMatchObject(right);
    }
  });
});

describe.each(LEVELS)('the clues on %s', (level) => {
  it('say the same in English', () => {
    const english = (id: ObjectId, elf: ElfId): string[] => look(level, id, [elf, ...others(elf)]).english;
    expect(english('bed', 'keenEar')).toEqual([
      `“My cocoa… in the red present…${level === 'hard' ? ' 7 more minutes…' : ''}”`,
    ]);
    expect(english('runes', 'runeReader')).toEqual(['“The glasses sleep in the blue present.”']);
    expect(english('wardrobe', 'uvTorch')).toEqual([
      'A sign glows on the board:',
      level === 'easy' ? '“Hat: green present.”' : '“Hat: green present. Belt: purple.”',
    ]);
  });
});

describe.each(LEVELS)('the alarm clock on %s', (level) => {
  const code = codeIn(ROOMS[level]);

  it('takes the code only when all three places are full', () => {
    for (const flags of [[], ...ALL_FULL.map((missing) => ALL_FULL.filter((flag) => flag !== missing))]) {
      const play = at(level, 'clock', ['tiny', 'keenEar'], { flags });
      play.act('tiny', { t: 'action' });
      expect(viewOf(play, 'tiny').closeUp).toMatchObject({ title: { pl: 'Budzik stoi' }, keypad: null });
      play.act('tiny', { t: 'keypad', digits: code });
      expect(play.game.flags).toEqual(flags);
    }
  });

  it.each(['action', 'inspect'] as const)('opens the keypad with %s and rings with the right code', (t) => {
    const play = at(level, 'clock', ['tiny', 'keenEar'], { flags: ALL_FULL });
    play.act('tiny', { t });
    const wrong = [...code].reverse().join('');
    play.act('tiny', { t: 'keypad', digits: wrong });
    expect(play.game.flags).toEqual(ALL_FULL);
    expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 1 });
    play.act('tiny', { t: 'keypad', digits: code });
    expect(play.game.flags).toEqual(WOUND_UP);
    expect(play.game.toasts.tiny?.text).toEqual({
      pl: 'Drrryń! Budzik dzwoni, a Mikołaj śpi dalej.',
      en: 'Rrring! The clock rings, but Santa sleeps on.',
    });
  });
});

describe.each(LEVELS)('the plates around the bed on %s', (level) => {
  const room = ROOMS[level];
  const PLATES = ['4,6', '6,6', '8,4', '2,4', '4,2', '6,2'];
  const way = { easy: { holdSeconds: 2 }, normal: { holdSeconds: 3 }, hard: { sameTime: true } }[level];

  it('are one for every elf, and wait for the clock', () => {
    const [wake, ...more] = room.plates;
    if (!wake) throw new Error('no plates');
    expect(more).toEqual([]);
    expect(wake.tiles.map(nameOf)).toEqual(PLATES);
    expect([2, 3, 4, 5, 6].map((elves) => neededPlates(wake, elves))).toEqual([2, 3, 4, 5, 6]);
    expect(wake).toMatchObject({ way, shinesWhen: 'clockOn', flag: 'awake' });
  });

  /** A game of so many elves, with these tiles under the first of them. */
  function standing(count: number, tiles: readonly Tile[], flags: readonly string[]): Play {
    const play = new Play(room, count);
    const moved = Object.fromEntries(tiles.map((tile, i) => [ELF_IDS[i], tile]));
    play.game = { ...play.game, flags, tiles: { ...play.game.tiles, ...moved } };
    play.wait(0);
    return play;
  }

  it.each([2, 3, 4, 5, 6])('are dark before the clock rings, also under %i elves', (count) => {
    const play = standing(count, room.plates[0]?.tiles.slice(0, count) ?? [], ALL_FULL);
    play.wait(60_000);
    const states = platesForTv(play.game, room)[0]?.plates.map(({ state }) => state);
    expect(states).toEqual(PLATES.map(() => 'dark'));
    expect(play.game.flags).toEqual(ALL_FULL);
  });

  it.each([2, 3, 4, 5, 6])('let Santa sleep while one of %i elves is missing, and wake him then', (count) => {
    // So many have to shine; the number is not taken from the room.
    const plates = room.plates[0]?.tiles.slice(0, count) ?? [];
    const last = ELF_IDS[count - 1];
    if (last === undefined) throw new Error('no last elf');
    for (const missing of plates) {
      const play = standing(
        count,
        plates.filter((tile) => tile !== missing),
        WOUND_UP,
      );
      const shining = platesForTv(play.game, room)[0]?.plates.filter(({ state }) => state !== 'dark');
      expect(shining).toHaveLength(count);
      play.wait('holdSeconds' in way ? 60_000 : 900);
      expect(play.game.flags).toEqual(WOUND_UP);
      expect(roomNow(room, play.game).objects[0]?.isOpen).toBe(false);

      play.game = { ...play.game, tiles: { ...play.game.tiles, [last]: missing } };
      play.wait(0);
      if ('holdSeconds' in way) {
        play.wait((way.holdSeconds ?? 0) * 1000 - 1);
        expect(play.game.flags).toEqual(WOUND_UP);
        play.wait(1);
      }
      expect(play.game.flags, nameOf(missing)).toEqual([...WOUND_UP, 'awake']);
      expect(roomNow(room, play.game).objects[0]?.isOpen).toBe(true);
      for (const elf of ELF_IDS.slice(0, count)) {
        expect(play.game.toasts[elf]?.text).toEqual({
          pl: 'Mikołaj otwiera oczy! Podejdź do łóżka.',
          en: 'Santa opens his eyes! Go to his bed.',
        });
      }
    }
  });
});

describe.each(LEVELS)('Action at the bed on %s', (level) => {
  it.each([
    ['empty', {}],
    ['full', { gift: { elf: 'tiny' } }],
  ] as const)('completes the room only when Santa is awake, with %s hands', (_hands, carried) => {
    const items = { ...new Play(ROOMS[level], 2).game.items, ...carried };
    const cases = [
      [[], 'Chrrr… Mikołaj przewrócił się na drugi bok.'],
      [ALL_FULL, 'Chrrr… Mikołaj przewrócił się na drugi bok.'],
      [WOUND_UP, 'Jeden elf nie wystarczy. Stańcie wszyscy na płytach!'],
    ] as const;
    for (const [flags, message] of cases) {
      const play = at(level, 'bed', ['tiny', 'keenEar'], { flags, items });
      play.act('tiny', { t: 'action' });
      expect(play.game.completed).toBeNull();
      expect(play.game.items).toEqual(items);
      expect(play.game.toasts.tiny?.text).toMatchObject({ pl: message });
    }
    const play = at(level, 'bed', ['tiny', 'keenEar'], { flags: [...WOUND_UP, 'awake'], items });
    play.act('tiny', { t: 'action' });
    expect(play.game.completed).toMatchObject({
      title: { pl: 'Mikołaj wstał!', en: 'Santa is up!' },
      ending: [
        {
          pl: 'Sanie już lecą, a worek jest pełen prezentów.',
          en: 'The sleigh is on its way with a sack full of presents.',
        },
        {
          pl: '„Dziękuję, elfy! Bez was przespałbym święta!”',
          en: '“Thank you, elves! I would have slept through it all!”',
        },
        { pl: 'Wesołych Świąt!', en: 'Merry Christmas!' },
      ],
    });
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

  it('never has a 7 in its code, because Santa mumbles about one', () => {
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
const ORDERS = [
  ['nightstand', 'wardrobe', 'tree'],
  ['nightstand', 'tree', 'wardrobe'],
  ['wardrobe', 'nightstand', 'tree'],
  ['wardrobe', 'tree', 'nightstand'],
  ['tree', 'nightstand', 'wardrobe'],
  ['tree', 'wardrobe', 'nightstand'],
] as const satisfies PlaceId[][];

describe.each(LEVELS)('the whole bedroom on %s', (level) => {
  const room = ROOMS[level];
  const started = (elves: number | readonly ElfId[], seed = TEST_SEED) =>
    new Solver(new Play(room, elves, seed));
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title, message).toEqual({ pl: 'Mikołaj wstał!', en: 'Santa is up!' });
  };
  /** All places are full and the clock rings: only the plates and the bed are left. */
  const inTheFinale = (elves: number | readonly ElfId[]): Solver => {
    const solver = started(elves);
    solver.readClues();
    for (const errand of solver.errands(PLACES)) solver.bring(errand);
    solver.readDigits();
    solver.windUp();
    return solver;
  };

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i',
    (count, seed) => {
      const solver = started(count, seed);
      solver.solve();
      expectCompleted(solver);
      expect(Object.values(solver.play.game.items).filter((spot) => !('object' in spot))).toEqual([]);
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

  it.each(ORDERS)('asks for the code only after the last present: %s, %s, %s', (...order) => {
    for (const count of [2, 6]) {
      const solver = started(count);
      solver.readClues();
      const errands = solver.errands(order);
      expect(errands).toHaveLength(itemsOn(level).length);
      for (const errand of errands) {
        for (const elf of ELF_IDS.slice(0, count)) {
          expect(solver.openClock(elf)).toBeNull();
          solver.play.act(elf, { t: 'closePanel' });
          solver.play.walk(elf, { x: 9, y: 2 + ELF_IDS.indexOf(elf) });
        }
        solver.bring(errand);
      }
      solver.finish();
      expectCompleted(solver);
    }
  });

  describe.each([false, true])('when a player disappears and comes back: %s', (isBack) => {
    it.each(ELF_IDS)('is completed although %s had a present in the hands', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      solver.pickUp(elf, 'gold');
      expect(play.game.items.gift).toEqual({ elf });
      play.lose(elf);
      expect(play.game.items.gift).toEqual({ tile: { x: 11, y: 9 } });
      if (isBack) play.comeBack(elf);
      solver.solve();
      expectCompleted(solver);
    });

    it('is completed although this one had a present on a dark plate', () => {
      const solver = started(['strongman', 'tiny', 'uvTorch', 'keenEar']);
      const { play } = solver;
      const plate = { x: 4, y: 6 };
      solver.pickUp('tiny', 'blue');
      play.walk('tiny', plate);
      play.lose('tiny');
      if (isBack) play.comeBack('tiny');
      expect(play.game.items.glasses).toHaveProperty('tile');
      solver.solve();
      expectCompleted(solver);
    });

    it('is completed although this one was at the keypad', () => {
      const solver = started(['strongman', 'handyman', 'runeReader']);
      const { play } = solver;
      solver.readClues();
      for (const errand of solver.errands(PLACES)) solver.bring(errand);
      expect(solver.openClock('handyman')).toBe(codeIn(room).length);
      play.lose('handyman');
      if (isBack) play.comeBack('handyman');
      solver.finish();
      expectCompleted(solver);
    });

    it('is completed although this one stood on a shining plate', () => {
      const solver = inTheFinale(['strongman', 'tiny', 'uvTorch', 'keenEar']);
      const { play } = solver;
      const shining = () =>
        platesForTv(play.game, room)[0]?.plates.filter(({ state }) => state !== 'dark').length;
      play.walk('tiny', { x: 4, y: 6 });
      expect(shining()).toBe(4);
      play.lose('tiny');
      expect(shining()).toBe(3);
      if (isBack) {
        play.comeBack('tiny');
        expect(shining()).toBe(4);
      }
      solver.wake();
      solver.sayGoodMorning('keenEar');
      expectCompleted(solver);
    });
  });

  it('can be finished by one elf alone when everybody else disappears in the finale', () => {
    const solver = inTheFinale(2);
    solver.play.lose('strongman');
    solver.wake();
    solver.sayGoodMorning();
    expectCompleted(solver);
  });

  it('has a way to every free plate, and from each to the bed, whoever already stands on theirs', () => {
    const bed = room.objects.find(({ id }) => id === 'bed')?.useFrom ?? [];
    for (const count of COUNTS) {
      const plates = room.plates[0]?.tiles.slice(0, count) ?? [];
      // Every choice of taken plates, as the bits of a number.
      for (let taken = 0; taken < 2 ** count; taken++) {
        const isTaken = (i: number) => Math.floor(taken / 2 ** i) % 2 === 1;
        const play = new Play(room, count);
        const tiles = { ...play.game.tiles };
        plates.forEach((tile, i) => {
          const elf = ELF_IDS[i];
          if (isTaken(i) && elf) tiles[elf] = tile;
        });
        play.game = { ...play.game, tiles, flags: WOUND_UP };
        ELF_IDS.slice(0, count).forEach((elf, i) => {
          const name = `${elf} of ${count}, taken ${taken.toString(2)}`;
          if (isTaken(i)) {
            expect(play.wayTo(elf, bed), name).not.toBeNull();
            return;
          }
          plates.forEach((plate, j) => {
            if (!isTaken(j)) expect(play.wayTo(elf, [plate]), name).not.toBeNull();
          });
        });
      }
    }
  });
});
