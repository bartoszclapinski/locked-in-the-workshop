import { describe, expect, it } from 'vitest';
import { gameAfterLobbyChange, type GameState } from '../game/gameState';
import { reduceGame, type GameAction } from '../game/reduceGame';
import { createLobby, type LobbyState } from '../lobby/lobby';
import { MAX_SEED, drawCodes, type DrawnCode } from './drawnCodes';
import { roomNow, type PlacedRoom } from './placedRoom';
import { parseRoom } from './room';

const SEEDS = Array.from({ length: 10_000 }, (_, seed) => seed);
const code = (length: number, without: number[] = [], name = 'safe'): DrawnCode => ({
  name,
  length,
  without,
});
const draw = (drawn: DrawnCode, seed: number, roomId = 'packing-room-v1'): string =>
  drawCodes(roomId, [drawn], seed).get(drawn.name) ?? '';

describe('drawCodes', () => {
  it('always gives the same code for the same seed, room and name', () => {
    for (const seed of SEEDS.slice(0, 100)) expect(draw(code(4), seed)).toBe(draw(code(4), seed));
  });

  // A change here would change the codes of the games that are already saved.
  it.each([
    [2026, code(3), '189'],
    [2026, code(4), '1896'],
    [2026, code(5, [2, 8]), '19754'],
    [MAX_SEED, code(4), '7548'],
  ])('gives a known code: seed %i, %o', (seed, drawn, expected) => {
    expect(draw(drawn, seed)).toBe(expected);
  });

  // Nothing is random here: the seeds are always the same.
  describe.each([
    ['3 of 10 digits', code(3)],
    ['4 of 10 digits', code(4)],
    ['5 of 8 digits', code(5, [2, 8])],
  ])('%s', (_, drawn) => {
    const codes = SEEDS.map((seed) => draw(drawn, seed));

    it('has the right length and only different, allowed digits', () => {
      const forbidden = new RegExp(`[^${allowed(drawn).join('')}]`);
      const wrong = codes.filter(
        (digits) =>
          digits.length !== drawn.length || new Set(digits).size !== drawn.length || forbidden.test(digits),
      );
      expect(wrong).toEqual([]);
    });

    it('has every allowed digit about equally often at every place', () => {
      const expected = SEEDS.length / allowed(drawn).length;
      for (let place = 0; place < drawn.length; place++) {
        for (const digit of allowed(drawn)) {
          const count = codes.filter((digits) => digits[place] === String(digit)).length;
          const where = `${digit} at place ${place + 1}`;
          expect(count, where).toBeGreaterThan(expected * 0.85);
          expect(count, where).toBeLessThan(expected * 1.15);
        }
      }
    });
  });

  it('draws another code in another room', () => {
    const same = SEEDS.filter((seed) => draw(code(4), seed, 'cellar') === draw(code(4), seed, 'attic'));
    expect(same.length).toBeLessThan(SEEDS.length / 100);
  });

  it('draws every code of a room on its own', () => {
    const same = SEEDS.filter((seed) => {
      const codes = drawCodes('cellar', [code(4, [], 'safe'), code(4, [], 'gate')], seed);
      return codes.get('safe') === codes.get('gate');
    });
    expect(same.length).toBeLessThan(SEEDS.length / 100);
  });

  it.each([0, MAX_SEED])('works with the seed %i', (seed) => {
    expect(draw(code(6), seed)).toMatch(/^\d{6}$/);
  });

  it('has no codes for a room without them', () => {
    expect(drawCodes('cellar', [], 1).size).toBe(0);
  });
});

function allowed({ without }: DrawnCode): number[] {
  return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => !without.includes(digit));
}

// A room that has nothing from the Packing Room: two drawn codes and a fixed one, each with its own keypad.
const text = { pl: 'Tekst', en: 'Text' };
const closeUp = { conditions: [], title: text, lines: [{ text }] };
const digitOf = (drawnCode: string, place: number): object => ({ ...closeUp, digit: { drawnCode, place } });
const keypadOf = (code: object, flag: string): object => ({
  ...closeUp,
  keypad: { ...code, flag, message: text },
});
const startTiles = {
  ...{ strongman: { x: 0, y: 4 }, handyman: { x: 1, y: 4 }, tiny: { x: 2, y: 4 } },
  ...{ uvTorch: { x: 3, y: 4 }, runeReader: { x: 4, y: 4 }, keenEar: { x: 5, y: 4 } },
};
const at = (x: number) => ({ tiles: [{ x, y: 0 }], useFrom: [{ x, y: 1 }], blocks: true });
const shows = (id: string, x: number, closeUps: unknown) => ({
  ...{ id, look: 'tree', ...at(x), name: text },
  closeUps,
});
/** The objects by the places in the list that the errors name. */
const objects = [
  shows('gate', 0, [keypadOf({ drawnCode: 'gate' }, 'gateOpen')]),
  shows('lamp', 1, [keypadOf({ drawnCode: 'lamp' }, 'lampLit')]),
  shows('crate', 2, [keypadOf({ code: '4719' }, 'crateOpen')]),
  ...[1, 2, 3, 4].map((place) => shows(`gate${place}`, 2 + place, [digitOf('gate', place)])),
  ...[1, 2, 3, 4].map((place) => shows(`lamp${place}`, 6 + place, [digitOf('lamp', place)])),
  shows('crate1', 11, [{ ...closeUp, digit: { value: 4, place: 1, of: 4 } }]),
];
const drawnCodes = { gate: { length: 4 }, lamp: { length: 4 } };
const data = { cols: 12, rows: 5, tileWidth: 72, startTiles, drawnCodes, objects };
const yard = parseRoom('yard', data);

const placed = (seed: number): PlacedRoom => roomNow(yard, { movedTiles: {}, flags: [], seed });
const keypadIn = (room: PlacedRoom, id: string) =>
  room.objects.find((object) => object.id === id)?.closeUps[0]?.keypad ?? null;

describe('a room with two drawn codes and a fixed one', () => {
  const lobby: LobbyState = {
    ...createLobby('MRÓZ'),
    players: [{ id: 'p1', name: 'Ola', elf: 'tiny', ready: true, absentSince: null }],
    started: true,
  };
  /** The game after typing the code at this object. */
  function typedAt(x: number, digits: string, seed: number): GameState {
    const game = gameAfterLobbyChange(null, lobby, yard, 0, seed);
    if (game === null) throw new Error('the game has not started');
    const actions: GameAction[] = [{ t: 'inspect' }, { t: 'keypad', digits }];
    return actions.reduce<GameState>(
      (state, action) => {
        const result = reduceGame(state, lobby, 'p1', action, yard, 0);
        if (!result.ok) throw new Error(`${action.t} refused`);
        return result.state;
      },
      { ...game, tiles: { tiny: { x, y: 1 } } },
    );
  }

  it.each([1, 2, 3, MAX_SEED])('has digits and keypads that agree, seed %i', (seed) => {
    const room = placed(seed);
    for (const name of ['gate', 'lamp']) {
      const digits = room.objects.flatMap(({ id, closeUps }) =>
        id.startsWith(name) ? closeUps.flatMap(({ digit }) => digit ?? []) : [],
      );
      expect(digits.map(({ place, of }) => [place, of])).toEqual([1, 2, 3, 4].map((place) => [place, 4]));
      const code = digits.map(({ value }) => value).join('');
      expect(keypadIn(room, name)).toEqual({ code, flag: expect.any(String) as string, message: text });
    }
    expect(keypadIn(room, 'crate')?.code).toBe('4719');
    expect(room.objects.at(-1)?.closeUps[0]?.digit).toEqual({ value: 4, place: 1, of: 4 });
  });

  it.each([1, 2, 3])('opens each keypad only with its own code, seed %i', (seed) => {
    const keypads = ['gate', 'lamp', 'crate'].map((id) => keypadIn(placed(seed), id));
    const codes = keypads.map((keypad) => keypad?.code ?? '');
    expect(new Set(codes).size).toBe(3);
    keypads.forEach((keypad, x) => {
      codes.forEach((digits, i) => {
        const { flags, wrongCodes } = typedAt(x, digits, seed);
        expect(flags).toEqual(i === x ? [keypad?.flag] : []);
        expect(wrongCodes).toEqual(i === x ? {} : { p1: 1 });
      });
    });
  });

  it('opens with a code that starts with 0, and not without the 0', () => {
    const codeFor = (seed: number): string => keypadIn(placed(seed), 'gate')?.code ?? '';
    const seed = SEEDS.find((one) => codeFor(one).startsWith('0')) ?? -1;
    const digits = codeFor(seed);
    expect(digits).toMatch(/^0\d{3}$/);
    expect(typedAt(0, digits, seed).flags).toEqual(['gateOpen']);
    const without = typedAt(0, digits.slice(1), seed);
    expect(without).toMatchObject({ flags: [], wrongCodes: { p1: 1 } });
  });
});

describe('a mistake in the drawn codes', () => {
  const codes = (gate: unknown): object => ({ ...data, drawnCodes: { ...drawnCodes, gate } });
  const withCloseUp = (i: number, wrong: unknown): object => ({
    ...data,
    objects: objects.map((object, j) => (i === j ? { ...object, closeUps: [wrong] } : object)),
  });
  const digit = (fields: object): object => withCloseUp(3, { ...closeUp, digit: fields });
  const keypad = (fields: object): object => withCloseUp(0, keypadOf(fields, 'gateOpen'));
  const LENGTH = 'drawnCodes.gate.length must be a whole number from 1 to 6';
  const FORBIDDEN = 'must be a whole number from 0 to 9';

  const mistakes: [string, object, string][] = [
    ['length 0', codes({ length: 0 }), LENGTH],
    ['length 7', codes({ length: 7 }), LENGTH],
    ['length 1.5', codes({ length: 1.5 }), LENGTH],
    ['a text as the length', codes({ length: '4' }), LENGTH],
    ['no length', codes({}), LENGTH],
    [
      'more digits than are left',
      codes({ length: 6, without: [0, 1, 2, 3, 4] }),
      'drawnCodes.gate.length is 6, but only 5 digits are left to draw',
    ],
    ...[10, -1, 1.5, '2', null].map((wrong): [string, object, string] => [
      `a forbidden digit ${JSON.stringify(wrong)}`,
      codes({ length: 4, without: [2, wrong] }),
      `drawnCodes.gate.without[1] ${FORBIDDEN}`,
    ]),
    [
      'a forbidden digit twice',
      codes({ length: 4, without: [2, 8, 2] }),
      'drawnCodes.gate.without has 2 twice',
    ],
    [
      'a digit of an unknown code',
      digit({ drawnCode: 'gaet', place: 1 }),
      'objects[3].closeUps[0].digit.drawnCode is not a code of the room: "gaet"',
    ],
    [
      'a keypad of an unknown code',
      keypad({ drawnCode: 'gaet' }),
      'objects[0].closeUps[0].keypad.drawnCode is not a code of the room: "gaet"',
    ],
    [
      'a place beyond the length',
      digit({ drawnCode: 'gate', place: 5 }),
      'objects[3].closeUps[0].digit.place is 5, but the code "gate" has length 4',
    ],
    [
      'a digit that is drawn and has a value',
      digit({ drawnCode: 'gate', place: 1, value: 4 }),
      'objects[3].closeUps[0].digit cannot have both drawnCode and value',
    ],
    [
      'a digit that is drawn and has a length',
      digit({ drawnCode: 'gate', place: 1, of: 4 }),
      'objects[3].closeUps[0].digit cannot have both drawnCode and of',
    ],
    [
      'a keypad with a drawn code and a fixed one',
      keypad({ drawnCode: 'gate', code: '4719' }),
      'objects[0].closeUps[0].keypad cannot have both drawnCode and code',
    ],
    [
      'a code without a keypad',
      { ...data, drawnCodes: { ...drawnCodes, other: { length: 1 } } },
      'drawnCodes.other: no keypad in the room uses this code',
    ],
    [
      'a place that nobody can see',
      withCloseUp(3, closeUp),
      'drawnCodes.gate: no close-up in the room shows the digit at place 1',
    ],
    ['a list of codes', { ...data, drawnCodes: [] }, 'drawnCodes must be an object'],
    ['a code that is a number', codes(4), 'drawnCodes.gate must be an object'],
    [
      'a forbidden digit without a list',
      codes({ length: 4, without: 2 }),
      'drawnCodes.gate.without must be a list',
    ],
    ['a typo', codes({ lenght: 4 }), 'drawnCodes.gate.lenght is not a known field'],
    [
      'a code without a name',
      { ...data, drawnCodes: { ...drawnCodes, ' ': { length: 4 } } },
      'the name of a code in drawnCodes must be a text that is not empty',
    ],
    ...[0, 1.5, '1', undefined].map((place): [string, object, string] => [
      `the place ${JSON.stringify(place)}`,
      digit({ drawnCode: 'gate', place }),
      'objects[3].closeUps[0].digit.place must be a positive whole number',
    ]),
    [
      'a number as the name in a digit',
      digit({ drawnCode: 4, place: 1 }),
      'objects[3].closeUps[0].digit.drawnCode must be a text that is not empty',
    ],
    [
      'a number as the name in a keypad',
      keypad({ drawnCode: 4 }),
      'objects[0].closeUps[0].keypad.drawnCode must be a text that is not empty',
    ],
  ];

  it.each(mistakes)('is refused: %s', (_case, wrong, problem) => {
    expect(() => parseRoom('yard', wrong)).toThrow(new Error(problem));
  });

  it.each(mistakes)('on a level names the level: %s', (_case, wrong, problem) => {
    const { drawnCodes: onHard, objects: wrongObjects } = wrong as typeof data;
    const changed = wrongObjects.map(({ id, closeUps }) => [id, { closeUps }] as const);
    const hard = { ...Object.fromEntries(changed), drawnCodes: onHard };
    const room = { ...data, levels: { hard } };
    expect(() => parseRoom('yard', room, 'hard')).toThrow(new Error(`levels.hard: ${problem}`));
    expect(parseRoom('yard', room)).toEqual(yard);
  });

  it('is found when only a level makes the code shorter', () => {
    const room = { ...data, levels: { easy: { drawnCodes: { ...drawnCodes, gate: { length: 3 } } } } };
    expect(() => parseRoom('yard', room, 'easy')).toThrow(
      new Error('levels.easy: objects[6].closeUps[0].digit.place is 4, but the code "gate" has length 3'),
    );
    expect(parseRoom('yard', room)).toEqual(yard);
  });

  it('is an object with the id that the levels need for the codes', () => {
    const [first, ...others] = objects;
    const room = { ...data, objects: [{ ...first, id: 'drawnCodes' }, ...others] };
    expect(() => parseRoom('yard', room)).toThrow(new Error('objects[0].id must not be "drawnCodes"'));
  });
});
