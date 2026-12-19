import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { strings as elfNames } from '../../src/client/common/strings';
import { strings as phoneStrings } from '../../src/client/phone/strings';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { finderOf } from '../../src/shared/game/finder';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { LEVELS, type Level } from '../../src/shared/lobby/level';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import type { CloseUp } from '../../src/shared/rooms/closeUps';
import { firstMet } from '../../src/shared/rooms/conditions';
import { objectInReach, objectToInspect, roomNow } from '../../src/shared/rooms/placedRoom';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import {
  CLICK,
  CLOSE_UPS,
  ENDING,
  MOVED,
  OPEN,
  codeOf,
  expectCloseUp,
  localized,
  play,
  playWithSeed,
  type Expected,
  type ExpectedObject,
} from './testPackingRoom';

// The Packing Room on Easy and Hard, see the tables of spec 016, and its drawn codes, see spec 017.

const onLevel = (level: Level) => loadRoom('packing-room-v1', ROOMS_DIR, level);
const CODES: Record<Level, string> = {
  easy: codeIn(onLevel('easy')),
  normal: codeIn(onLevel('normal')),
  hard: codeIn(onLevel('hard')),
};

const PLAYED_SEEDS = Array.from({ length: 20 }, (_, seed) => seed);
const GAMES = LEVELS.flatMap((level) => PLAYED_SEEDS.map((seed) => ({ level, seed })));

describe.each(GAMES)('the whole room on $level with the seed $seed', ({ level, seed }) => {
  const room = onLevel(level);
  const code = codeIn(room, seed);

  it('is completed by the six elves, each with the own skill', () => {
    const { walk, act, digit, look, type, ending } = playWithSeed(seed, room, ...ELF_IDS);
    expect(act('strongman')).toEqual(MOVED);
    const inShaft = digit('tiny');
    expect(walk('runeReader', 'sw', 'nw')).toEqual({ x: 0, y: 2 });
    const onBoard = digit('runeReader');
    expect(walk('uvTorch', 'sw')).toEqual({ x: 1, y: 4 });
    const onPresent = digit('uvTorch');
    expect(walk('strongman', 'ne', 'ne')).toEqual({ x: 4, y: 2 });
    const onTable = digit('strongman');
    expect(walk('handyman', 'nw', 'ne', 'nw', 'nw', 'ne', 'ne')).toEqual({ x: 3, y: 1 });
    const inConveyor = digit('handyman');
    const found = [onTable, onBoard, onPresent, inShaft, inConveyor];
    expect(found.filter((text) => text !== null)).toHaveLength(code.length);
    expect(codeOf(...found)).toBe(code);

    expect(walk('keenEar', 'ne')).toEqual({ x: 6, y: 0 });
    expect(look('keenEar')?.keypad?.length).toBe(code.length);
    expect(type('keenEar', codeOf(...found))).toEqual(CLICK);
    act('keenEar');
    expect(ending()).toEqual(ENDING);
  });

  it('is completed by the Handyman and the Keen Ear alone', () => {
    const { walk, act, digit, look, type, ending } = playWithSeed(seed, room, 'handyman', 'keenEar');
    expect(walk('handyman', 'nw', 'nw')).toEqual({ x: 4, y: 4 });
    expect(act('handyman')).toEqual(MOVED);
    const inShaft = digit('handyman');
    expect(walk('handyman', 'ne', 'nw', 'nw', 'nw', 'nw')).toEqual({ x: 0, y: 3 });
    const onBoard = digit('handyman');
    expect(walk('handyman', 'sw', 'se')).toEqual({ x: 1, y: 4 });
    const onPresent = digit('handyman');
    expect(walk('handyman', 'ne', 'ne', 'ne')).toEqual({ x: 1, y: 1 });
    const inConveyor = digit('handyman');
    expect(walk('keenEar', 'nw')).toEqual({ x: 5, y: 1 });
    const found = [digit('keenEar'), onBoard, onPresent, inShaft, inConveyor];
    expect(codeOf(...found)).toBe(code);

    expect(walk('keenEar', 'se', 'ne')).toEqual({ x: 6, y: 0 });
    expect(look('keenEar')?.keypad?.length).toBe(code.length);
    expect(type('keenEar', codeOf(...found))).toEqual(CLICK);
    act('keenEar');
    expect(ending()).toEqual(ENDING);
  });
});

describe.each([
  { level: 'easy', length: 3, digits: '0123456789', old: '719' },
  { level: 'normal', length: 4, digits: '0123456789', old: '4719' },
  { level: 'hard', length: 5, digits: '01345679', old: '47196' },
] as const)('the drawn code on $level', ({ level, length, digits, old }) => {
  const room = onLevel(level);

  it('has the right length and different digits, and every allowed digit comes at every place', () => {
    const seen = Array.from({ length }, () => new Set<string>());
    for (let seed = 0; seed < 10_000; seed++) {
      const code = codeIn(room, seed);
      if (code.length !== length || new Set(code).size !== length) throw new Error(`${code}, seed ${seed}`);
      [...code].forEach((digit, i) => seen[i]?.add(digit));
    }
    for (const atPlace of seen) expect([...atPlace].sort().join('')).toBe(digits);
  });

  it('has each of its places in one object, and its length on the keypad', () => {
    const { objects } = roomNow(room, { movedTiles: {}, flags: [], seed: TEST_SEED });
    const shown = objects.flatMap(({ closeUps }) => closeUps.flatMap(({ digit }) => digit ?? []));
    const places = Array.from({ length }, (_, i) => ({ place: i + 1, of: length }));
    expect(shown.map(({ place, of }) => ({ place, of })).sort((a, b) => a.place - b.place)).toEqual(places);
    const { walk, look } = play(room, 'keenEar', 'handyman');
    walk('keenEar', 'ne');
    expect(look('keenEar')?.keypad?.length).toBe(length);
  });

  it('is not the old one, which is now a wrong code like any other', () => {
    const others = PLAYED_SEEDS.filter((seed) => codeIn(room, seed) !== old);
    expect(others.length).toBeGreaterThan(0);
    for (const seed of others) {
      const { walk, look, type, inspect } = playWithSeed(seed, room, 'keenEar', 'handyman');
      walk('keenEar', 'ne');
      look('keenEar');
      expect(type('keenEar', old)).toBeUndefined();
      expect(inspect('keenEar')).toBe('safe');
      expect(type('keenEar', codeIn(room, seed))).toEqual(CLICK);
    }
  });
});

describe('the file of the room', () => {
  const file = readFileSync(join(ROOMS_DIR, 'packing-room-v1.json'), 'utf8');

  it('has no code and no value of a digit, also not in a sentence', () => {
    expect(file).toContain('"drawnCode"');
    for (const gone of ['"code"', '"value"', 'tydzień', 'week']) expect(file).not.toContain(gone);
  });
});

/** What is at the object on Normal, with these changes. A level that has forgotten a change of Normal fails. */
function changed(
  id: string,
  { forSpecial, others }: { forSpecial?: Partial<Expected>; others?: Partial<Expected> },
): ExpectedObject {
  const normal = CLOSE_UPS[id];
  if (!normal) throw new Error(`no object ${id}`);
  return {
    ...normal,
    ...(normal.forSpecial && { forSpecial: { ...normal.forSpecial, ...forSpecial } }),
    others: { ...normal.others, ...others },
  };
}

/** The first line of the safe for everybody, the second one only for the Keen Ear. */
const safeWith = (first: [string, string], second: [string, string]): ExpectedObject =>
  changed('safe', { forSpecial: { lines: [first, second] }, others: { lines: [first] } });

const toDo = (third: [string, string]): [string, string][] => [
  ['1. Zapakować 300 kolejek', '1. Wrap 300 toy trains'],
  ['2. Klucz od drzwi schować do sejfu', '2. Hide the door key in the safe'],
  third,
];

const EASY: Record<string, ExpectedObject> = {
  ...CLOSE_UPS,
  table: changed('table', {
    others: {
      lines: toDo([
        '3. Cyfry kodu ukryć: na ścianie z runami, na dużym prezencie i w szybie pod skrzynią',
        '3. Hide the code digits: on the wall with runes, on the large present and in the shaft under the crate',
      ]),
      digit: undefined,
    },
  }),
  runeBoard: changed('runeBoard', {
    forSpecial: {
      lines: [
        ['„Kto to czyta, zna pierwszą cyfrę kodu”', '“Whoever reads this knows the first digit of the code”'],
      ],
      digit: { place: 1, of: 3 },
    },
  }),
  present: changed('present', { forSpecial: { digit: { place: 2, of: 3 } } }),
  shaft: changed('shaft', { forSpecial: { digit: { place: 3, of: 3 } } }),
  safe: safeWith(
    ['Wpisz 3 cyfry i naciśnij OK.', 'Type 3 digits and press OK.'],
    [
      'Słyszysz cichy trzask zapadek. Ten sejf ma 3 cyfry.',
      'You hear a quiet click inside. This safe has 3 digits.',
    ],
  ),
};

const CONVEYOR: ExpectedObject = {
  name: ['Taśma', 'Conveyor'],
  special: 'handyman',
  forSpecial: {
    title: ['Pod klapką', 'Under the cover'],
    lines: [
      [
        'Odkręcasz klapkę. Między kółkami utknęła karteczka.',
        'You unscrew the cover. A note is stuck between the wheels.',
      ],
    ],
    digit: { place: 5, of: 5 },
  },
  others: {
    title: ['Taśma numer 2', 'Conveyor number 2'],
    lines: [
      [
        'Stoi w miejscu, a pod klapką coś szeleści. Trzeba kogoś, kto zna się na mechanizmach.',
        'It has stopped, and something rustles under the cover. It takes somebody who knows mechanisms.',
      ],
    ],
  },
};

const HARD: Record<string, ExpectedObject> = {
  conveyor: CONVEYOR,
  ...CLOSE_UPS,
  table: changed('table', { others: { digit: { place: 1, of: 5 } } }),
  runeBoard: changed('runeBoard', {
    forSpecial: { digit: { place: 2, of: 5 } },
    others: {
      lines: [['Ktoś z was na pewno umie to przeczytać.', 'One of you can surely read this.']],
      helper: undefined,
    },
  }),
  present: changed('present', {
    forSpecial: { digit: { place: 3, of: 5 } },
    others: {
      lines: [
        [
          '„Paczka numer 8. Nie otwierać przed Wigilią”',
          '“Parcel number 8. Do not open before Christmas Eve”',
        ],
        [
          'Na kokardzie coś jest, ale gołym okiem tego nie widać.',
          'There is something on the bow, but you cannot see it.',
        ],
      ],
      helper: undefined,
    },
  }),
  shaft: changed('shaft', {
    forSpecial: { digit: { place: 4, of: 5 } },
    others: {
      lines: [
        [
          'Głowa się mieści, reszta już nie. Trzeba kogoś mniejszego.',
          'Your head fits, the rest does not. It takes somebody smaller.',
        ],
      ],
      helper: undefined,
    },
  }),
  safe: safeWith(
    ['Wpisz 5 cyfr i naciśnij OK.', 'Type 5 digits and press OK.'],
    [
      'Słyszysz cichy trzask zapadek. Ten sejf ma 5 cyfr.',
      'You hear a quiet click inside. This safe has 5 digits.',
    ],
  ),
  crate: changed('crate', {
    others: {
      lines: [
        [
          'Spod skrzyni czuć przeciąg. Trzeba kogoś silniejszego.',
          'You feel a draught from under the crate. It takes somebody stronger.',
        ],
      ],
      helper: undefined,
    },
  }),
};

describe.each([
  ['easy', EASY],
  ['hard', HARD],
] as const)('the close-ups on %s', (level, expected) => {
  const room = onLevel(level);

  it('belong to these objects', () => {
    const named = room.objects.filter(({ name }) => name !== null).map(({ id, name }) => [id, name]);
    expect(named).toEqual(Object.entries(expected).map(([id, { name }]) => [id, localized(name)]));
  });

  it.each(Object.keys(expected).flatMap((id) => ELF_IDS.map((elf): [string, ElfId] => [id, elf])))(
    'at the object %s are right for %s',
    (id, elf) => {
      const entry = expected[id];
      expectCloseUp(room, id, elf, ELF_IDS, entry?.special === elf ? entry.forSpecial : entry?.others);
    },
  );

  it('show everybody the secret of an elf that is not on the floor', () => {
    for (const [id, { special, forSpecial }] of Object.entries(expected)) {
      if (special === undefined) continue;
      const onFloor = ELF_IDS.filter((elf) => elf !== special);
      for (const elf of onFloor) expectCloseUp(room, id, elf, onFloor, forSpecial);
    }
  });

  it('are at the open safe and door as on Normal', () => {
    for (const [id, open] of Object.entries(OPEN)) {
      for (const elf of ELF_IDS) expectCloseUp(room, id, elf, ELF_IDS, open, ['safeOpen']);
    }
  });
});

/** What elves without the skill can read at the closed safe and door: every text of the last close-up, and messages. */
function textsForOthers(level: Level): LocalizedText[] {
  return onLevel(level).objects.flatMap(({ name, closeUps, rules }) => {
    const shown = closeUps.filter(({ conditions }) => !conditions.some(({ type }) => type === 'skill'));
    const messages = rules.flatMap(({ effects }) =>
      effects.flatMap((effect) => (effect.type === 'message' ? [effect.text] : [])),
    );
    const lines = shown.flatMap((closeUp) => [closeUp.title, ...closeUp.lines.map(({ text }) => text)]);
    return [...(name ? [name] : []), ...lines, ...messages];
  });
}

/** Names and colors of elves in these texts. */
function elvesIn(texts: readonly LocalizedText[]): string[] {
  return (['pl', 'en'] as const).flatMap((language) =>
    ELF_IDS.flatMap((elf) => [elfNames[language][elf], phoneStrings[language][`${elf}Color`]]).filter(
      (word) => {
        const whole = new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'iu');
        return texts.some((text) => whole.test(text[language]));
      },
    ),
  );
}

describe('on Hard', () => {
  const room = onLevel('hard');
  const { objects } = roomNow(room, { movedTiles: {}, flags: [], seed: TEST_SEED });

  it('no text tells those without the skill which elf can help, and there is no picture of one', () => {
    // The same search finds them on Normal.
    expect(elvesIn(textsForOthers('normal'))).toEqual(expect.arrayContaining(['Siłacz', 'Niebieski', 'Red']));
    expect(elvesIn(textsForOthers('hard'))).toEqual([]);
    const helpers = objects.flatMap(({ closeUps }) => closeUps.flatMap(({ helper }) => helper ?? []));
    expect(helpers).toEqual([]);
  });

  it('the crate says only that it does not move', () => {
    const { act, crate, walk } = play(room, 'handyman', 'strongman');
    walk('handyman', 'sw', 'sw', 'nw', 'nw');
    expect(act('handyman')).toEqual({ pl: 'Ani drgnie.', en: "It won't budge." });
    expect(crate()).toEqual([{ x: 4, y: 5 }]);
  });

  it('the crate moves for the Strongman with the same texts as on Normal', () => {
    const pushRule = (level: Level) => onLevel(level).objects.find(({ id }) => id === 'crate')?.rules[0];
    expect(pushRule('hard')?.effects.map(({ type }) => type)).toEqual(['push', 'message']);
    expect(pushRule('hard')).toEqual(pushRule('normal'));
  });

  const conveyorFor = (elf: ElfId, onFloor: readonly ElfId[]): CloseUp | null => {
    const tiles = Object.fromEntries(onFloor.map((other) => [other, room.startTiles[other]]));
    const conveyor = objects.find(({ id }) => id === 'conveyor');
    return firstMet(conveyor?.closeUps ?? [], finderOf({ tiles, flags: [] }, elf));
  };
  const numbersIn = ({ title, lines }: CloseUp, language: 'pl' | 'en'): string[] =>
    [title, ...lines.map(({ text }) => text)].flatMap((text) => text[language].match(/\d+/g) ?? []);

  it.each(ELF_IDS.filter((elf) => elf !== 'handyman'))(
    'the conveyor shows %s only the decoy, and the digit when there is no Handyman',
    (elf) => {
      const shown = conveyorFor(elf, ELF_IDS);
      if (shown === null) throw new Error('nothing at the conveyor');
      expect(shown.digit).toBeNull();
      expect(numbersIn(shown, 'pl')).toEqual(['2']);
      expect(numbersIn(shown, 'en')).toEqual(['2']);
      const alone = conveyorFor(
        elf,
        ELF_IDS.filter((other) => other !== 'handyman'),
      );
      expect(alone?.digit).toEqual({ value: Number(CODES.hard[4]), place: 5, of: 5 });
    },
  );

  it('the decoys are only numbers in a sentence, and not in the code', () => {
    const decoys = ['present', 'conveyor'].flatMap((id) => {
      const closeUp = objects.find((object) => object.id === id)?.closeUps.at(-1);
      if (!closeUp) throw new Error(`nothing at ${id}`);
      expect(closeUp.digit).toBeNull();
      expect(numbersIn(closeUp, 'pl')).toEqual(numbersIn(closeUp, 'en'));
      return numbersIn(closeUp, 'pl');
    });
    expect(decoys).toEqual(['8', '2']);
    const [drawn] = room.drawnCodes;
    for (const decoy of decoys) expect(drawn?.without).toContain(Number(decoy));
  });
});

describe('the conveyor and the door next to it', () => {
  const IN_FRONT = [1, 2, 3, 4].map((x) => ({ x, y: 1 }));
  const objectsOn = (level: Level) =>
    roomNow(onLevel(level), { movedTiles: {}, flags: [], seed: TEST_SEED }).objects;

  it('on Hard the conveyor is looked at from the four tiles in front of it', () => {
    for (const tile of IN_FRONT) expect(objectToInspect(objectsOn('hard'), tile)?.id).toBe('conveyor');
    const { nearby, act } = play(onLevel('hard'), 'runeReader', 'handyman');
    expect(nearby('runeReader')).toBe('Conveyor');
    expect(act('runeReader')).toBe('tryMagnifier');
  });

  it.each(['easy', 'normal'] as const)('on %s there is nothing to look at', (level) => {
    for (const tile of IN_FRONT) expect(objectToInspect(objectsOn(level), tile)).toBeNull();
  });

  it.each(LEVELS)('on %s the door is the one at (5, 0)', (level) => {
    const at = { x: 5, y: 0 };
    expect(objectToInspect(objectsOn(level), at)?.id).toBe('door');
    expect(objectInReach(objectsOn(level), at)?.id).toBe('door');
    const { walk, nearby, inspect, act } = play(onLevel(level), 'strongman', 'handyman');
    expect(walk('strongman', 'ne', 'ne', 'ne', 'se', 'ne')).toEqual(at);
    expect(nearby('strongman')).toBe('Exit door');
    expect(inspect('strongman')).toBe('door');
    expect(act('strongman')).toEqual({ pl: 'Zamknięte na klucz.', en: 'The door is locked.' });
  });
});
