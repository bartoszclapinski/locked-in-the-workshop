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
import { TOY_SIGNS, type ToySign } from '../../src/shared/rooms/objects';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';
import { CLUE_MEANINGS, Solver, melodiesOf, type Melody } from './testToyWorkshop';

// The Toy Workshop on every level, see the tables of spec 029. They are written by hand, so that a mistake in the room
// file cannot get into them.

const ROOMS = Object.fromEntries(
  LEVELS.map((level) => [level, loadRoom('toy-workshop', ROOMS_DIR, level)]),
) as Record<Level, Room>;

const MELODIES: Record<Level, Melody> = {
  easy: ['bear', 'drum', 'duck', 'train'],
  normal: ['duck', 'bear', 'drum', 'train', 'duck', 'bear'],
  hard: ['train', 'drum', 'bear', 'duck', 'drum', 'train', 'bear'],
};

/** A tile from which only this object is in reach. */
const NEXT_TO = {
  door: { x: 10, y: 0 },
  runes: { x: 0, y: 2 },
  drum: { x: 5, y: 6 },
  duck: { x: 10, y: 6 },
  train: { x: 3, y: 4 },
  bear: { x: 7, y: 3 },
  clock: { x: 12, y: 2 },
  table: { x: 11, y: 7 },
  shaft: { x: 0, y: 6 },
  crate: { x: 7, y: 8 },
  shelf: { x: 4, y: 1 },
} as const satisfies Record<string, Tile>;
type ObjectId = keyof typeof NEXT_TO;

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
const openIn = (room: Room, game: GameState): string[] =>
  roomNow(room, game).objects.flatMap(({ id, isOpen }) => (isOpen ? [id] : []));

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

describe.each(LEVELS)('the floor of the toy workshop on %s', (level) => {
  const room = ROOMS[level];
  const atStart = roomNow(room, { movedTiles: {}, flags: [], seed: 0 });

  it('has the size, the elves and the objects of the spec, and no items and no plates', () => {
    expect(room).toMatchObject({ cols: 14, rows: 10, tileWidth: 72, items: [], plates: [] });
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
      ['drum', 'toy', 'drum', '5,5', true, 'drumPlays'],
      ['duck', 'toy', 'duck', '10,5', true, 'duckPlays'],
      ['train', 'toy', 'train', '3,3', true, 'trainPlays'],
      ['bear', 'toy', 'bear', '7,2', true, 'bearPlays'],
      ['clock', 'clock', undefined, '13,2', true, null],
      ['table', 'table', undefined, '11,8 12,8', true, null],
      ['shaft', 'shaft', undefined, '0,6', false, null],
      ['crate', 'crate', undefined, '7,9', true, null],
      ['shelf', 'shelf', undefined, '3,0 4,0 5,0', true, null],
    ]);
  });

  it('says from where the flat objects are used, and the others from the tiles next to them', () => {
    const useFromOf = (id: string) =>
      room.objects
        .find((one) => one.id === id)
        ?.useFrom.map(nameOf)
        .sort();
    expect(useFromOf('door')).toEqual(['10,0', '11,0']);
    expect(useFromOf('runes')).toEqual(['0,2', '0,3']);
    expect(useFromOf('shaft')).toEqual(['0,5', '0,6', '0,7', '1,6']);
    expect(useFromOf('drum')).toEqual(['4,5', '5,4', '5,6', '6,5']);
    expect(useFromOf('clock')).toEqual(['12,2', '13,1', '13,3']);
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

  it('asks for as many digits as the spec says', () => {
    expect(codeIn(room)).toHaveLength({ easy: 3, normal: 4, hard: 5 }[level]);
  });

  it('has the names of the spec', () => {
    expect(room.objects.map(({ name }) => [name?.pl, name?.en])).toEqual([
      ['Drzwi warsztatu', 'Workshop door'],
      ['Tablica z runami', 'Board with runes'],
      ['Bęben', 'Drum'],
      ['Kaczka', 'Duck'],
      ['Pociąg', 'Train'],
      ['Miś', 'Bear'],
      ['Grający zegar', 'Musical clock'],
      ['Stół z nutami', 'Table with sheet music'],
      ['Szyb', 'Shaft'],
      ['Skrzynia z klockami', 'Crate of building blocks'],
      ['Półka z zabawkami', 'Shelf of toys'],
    ]);
  });
});

const NOTES = [
  text('Gra! To był pierwszy dźwięk.', 'It plays! That was the first note.'),
  text('Gra! To był drugi dźwięk.', 'It plays! That was the second note.'),
  text('Gra! To był trzeci dźwięk.', 'It plays! That was the third note.'),
  text('Gra! To był czwarty dźwięk.', 'It plays! That was the fourth note.'),
  text('Gra! To był piąty dźwięk.', 'It plays! That was the fifth note.'),
  text('Gra! To był szósty dźwięk.', 'It plays! That was the sixth note.'),
];
const JUST_PLAYED = text(
  'Ta zabawka właśnie grała. Teraz inna!',
  'This toy has just played. Now another one!',
);
const WRONG_FIRST = text('Melodia zaczyna się inaczej.', 'The melody starts differently.');
const WRONG_LATER: Record<Level, LocalizedText> = {
  easy: text('Jeszcze nie teraz. Kto zna następny dźwięk?', 'Not yet. Who knows the next note?'),
  normal: text('To nie ten dźwięk. Gramy od początku!', 'Not this note. We play from the start!'),
  hard: text('Coś się nie zgadzało. Gramy od początku!', 'Something was not right. We play from the start!'),
};
const DIGITS_NOW = text('Koncert! Teraz zabawki pokazują cyfry!', 'A concert! Now the toys show digits!');
const CONCERT: Record<Level, LocalizedText> = {
  ...{ easy: DIGITS_NOW, normal: DIGITS_NOW },
  hard: text('Koncert! Cyfry pokazują zabawki i zegar!', 'A concert! The toys and the clock show digits!'),
};
const WHEEL_FIXED = text(
  'Kółko naprawione! Pociąg może już grać.',
  'The wheel is fixed! The train can play now.',
);
const STICKS = text('Są pałeczki! Bęben może już grać.', 'The drumsticks! The drum can play now.');
const KEY = text('Jest kluczyk! Kaczka może już grać.', 'The key! The duck can play now.');

/** The room as the spec describes it, without flags and rules. */
interface Model {
  /** In the order of `TOY_SIGNS`. */
  readonly ready: readonly ToySign[];
  /** How many notes of the melody have been played. */
  readonly played: number;
  readonly last: ToySign | null;
  readonly mistake: boolean;
  readonly concert: boolean;
}
const AT_START: Model = { ready: ['bear'], played: 0, last: null, mistake: false, concert: false };
const repaired = (model: Model, toy: ToySign): Model => ({
  ...model,
  ready: TOY_SIGNS.filter((one) => one === toy || model.ready.includes(one)),
});

/** What a press leads to; `says` is the message, `null` = the close-up of the toy. */
interface Pressed {
  readonly model: Model;
  readonly says: LocalizedText | null;
}

/** "What a toy does" of the spec. */
function pressed(level: Level, model: Model, toy: ToySign, canRepair: boolean): Pressed {
  const melody = MELODIES[level];
  const { ready, played, last, mistake, concert } = model;
  if (concert) return { model, says: null };
  if (last === toy) return { model, says: JUST_PLAYED };
  if (!ready.includes(toy)) {
    return toy === 'train' && canRepair
      ? { model: repaired(model, toy), says: WHEEL_FIXED }
      : { model, says: null };
  }
  const isRight = melody[played] === toy;
  if (played === 0 && !isRight) return { model, says: WRONG_FIRST };
  const isLast = played === melody.length - 1;
  if (isLast && isRight && !mistake) return { model: { ...model, concert: true }, says: CONCERT[level] };
  if (!isLast && (isRight || level === 'hard')) {
    const next = { ...model, played: played + 1, last: toy, mistake: mistake || !isRight };
    return { model: next, says: NOTES[played] ?? null };
  }
  if (level === 'easy') return { model, says: WRONG_LATER.easy };
  return { model: { ...AT_START, ready }, says: WRONG_LATER[level] };
}

interface Reached {
  readonly model: Model;
  readonly game: GameState;
}
interface Press {
  readonly before: Reached;
  /** The model as the spec wants it, and the real game. */
  readonly after: Reached;
  readonly toy: ToySign;
  readonly elf: ElfId;
  readonly says: LocalizedText | null;
}

/** Every state that the repairs and the toys can reach, by its flags, and every press of a toy in each of them. */
function explore(level: Level): { states: Reached[]; presses: Press[] } {
  const play = new Play(ROOMS[level], ELF_IDS, TEST_SEED);
  const act = (game: GameState, elf: ElfId, id: ObjectId): GameState => {
    play.game = movedTo(game, elf, id);
    play.press(elf);
    return { ...play.game, tiles: game.tiles };
  };
  const keyOf = ({ flags }: GameState): string => [...flags].sort().join();
  const found = new Map<string, Reached>([[keyOf(play.game), { model: AT_START, game: play.game }]]);
  const add = ({ model, game }: Reached): void => {
    const key = keyOf(game);
    if (!found.has(key))
      found.set(key, { model, game: { ...game, toasts: {}, inspecting: {}, lastActionAt: {} } });
    // Two ways to the same flags are the same state of the model.
    else expect(found.get(key)?.model, key).toEqual(model);
  };
  const presses: Press[] = [];
  for (const before of found.values()) {
    const { model, game } = before;
    add({ model: repaired(model, 'drum'), game: act(game, 'strongman', 'crate') });
    add({ model: repaired(model, 'duck'), game: act(game, 'tiny', 'shaft') });
    for (const toy of TOY_SIGNS) {
      for (const elf of ['handyman', 'keenEar'] as const) {
        const { model: next, says } = pressed(level, model, toy, elf === 'handyman');
        const after = { model: next, game: act(game, elf, toy) };
        presses.push({ before, after, toy, elf, says });
        add(after);
      }
    }
  }
  return { states: [...found.values()], presses };
}

/** A game with everything repaired, in which one elf presses the toys. */
function concertGame(level: Level) {
  const play = at(level, 'bear', ['keenEar', 'tiny'], ['drumReady', 'duckReady', 'trainReady']);
  /** The message after it. */
  const press = (toy: ToySign) => {
    play.game = movedTo(play.game, 'keenEar', toy);
    play.press('keenEar');
    return play.game.toasts.keenEar?.text;
  };
  const isConcert = (): boolean => play.game.flags.includes('concert');
  const open = (): string[] => openIn(play.room, play.game);
  /** No note is left, and no toy is open. */
  const isFresh = (): boolean =>
    open().length === 0 && !play.game.flags.some((flag) => /^note|Plays$|mistake|concert/.test(flag));
  return { play, press, isConcert, isFresh, open };
}

/** Whether the message says that a note was wrong: only these presses are mistakes. */
const isWrongNote = (level: Level, says: LocalizedText | null): boolean =>
  says !== null && [WRONG_FIRST.pl, WRONG_LATER[level].pl].includes(says.pl);

describe.each(LEVELS)('the mistakes on %s', (level) => {
  it('mark exactly the wrong notes', () => {
    const rules = ROOMS[level].objects.flatMap(({ rules }) => rules);
    const marked = rules.filter(({ effects }) => effects.some(({ type }) => type === 'mistake'));
    const wrong = rules.filter(({ effects }) =>
      effects.some((effect) => effect.type === 'message' && isWrongNote(level, effect.text)),
    );
    expect(marked).toEqual(wrong);
    expect(marked).toHaveLength({ easy: 12, normal: 18, hard: 7 }[level]);
    for (const { effects } of marked) expect(effects.at(-1)).toEqual({ type: 'mistake' });
  });
});

describe.each(LEVELS)('the melody on %s', (level) => {
  const melody = MELODIES[level];

  it('does what the spec says after every press in every state that can be reached', () => {
    const { states, presses } = explore(level);
    expect(states).toHaveLength({ easy: 23, normal: 21, hard: 69 }[level]);
    expect(presses).toHaveLength(states.length * 8);
    for (const { before, after, toy, elf, says } of presses) {
      const { model, game } = after;
      const name = `${elf} at ${toy} with [${before.game.flags.join()}]`;
      expect(game.toasts[elf]?.text ?? null, name).toEqual(says);
      expect(game.inspecting[elf] ?? null, name).toBe(says === null ? toy : null);
      expect(openIn(ROOMS[level], game), name).toEqual(
        TOY_SIGNS.filter((one) => model.concert || one === model.last),
      );
      expect(game.flags.includes('concert'), name).toBe(model.concert);
      expect(game.mistakes - before.game.mistakes, name).toBe(isWrongNote(level, says) ? 1 : 0);
      if (model === before.model) {
        const unchanged = { toasts: {}, inspecting: {}, lastActionAt: {}, mistakes: before.game.mistakes };
        expect({ ...game, ...unchanged }, name).toEqual(before.game);
      }
    }
  });

  it('ends with the concert after the last note, and not earlier', () => {
    const { press, isConcert, open } = concertGame(level);
    melody.forEach((toy, i) => {
      const isLast = i === melody.length - 1;
      expect(press(toy)).toEqual(isLast ? CONCERT[level] : NOTES[i]);
      expect(isConcert()).toBe(isLast);
      expect(open()).toEqual(isLast ? ['drum', 'duck', 'train', 'bear'] : [toy]);
    });
  });

  it('is not disturbed by a second press of the toy that has just played', () => {
    const { play, press, isConcert } = concertGame(level);
    for (const toy of melody) {
      press(toy);
      if (isConcert()) break;
      const { flags } = play.game;
      expect(press(toy)).toEqual(JUST_PLAYED);
      expect(play.game.flags).toBe(flags);
    }
    expect(isConcert()).toBe(true);
  });

  const mistakes = melody.flatMap((right, i) =>
    TOY_SIGNS.filter((toy) => toy !== right && toy !== melody[i - 1]).map((wrong) => ({ wrong, i })),
  );

  it('can go wrong with three toys at the first note and with two at every other one', () => {
    expect(mistakes).toHaveLength(3 + 2 * (melody.length - 1));
  });

  it.each(mistakes)('comes back from the $wrong after $i right notes', ({ wrong, i }) => {
    const { play, press, isConcert, isFresh, open } = concertGame(level);
    for (const toy of melody.slice(0, i)) press(toy);
    expect(play.game.mistakes).toBe(0);
    const { flags } = play.game;
    const says = press(wrong);
    let left = melody;
    if (i === 0) {
      expect([says, play.game.flags, play.game.mistakes]).toEqual([WRONG_FIRST, flags, 1]);
    } else if (level === 'easy') {
      expect([says, play.game.flags, play.game.mistakes]).toEqual([WRONG_LATER.easy, flags, 1]);
      left = melody.slice(i);
    } else if (level === 'normal' || i === melody.length - 1) {
      expect([says, play.game.mistakes]).toEqual([WRONG_LATER[level], 1]);
      expect(isFresh()).toBe(true);
    } else {
      expect([says, open(), play.game.mistakes]).toEqual([NOTES[i], [wrong], 0]);
      // The right toys as far as possible, so that only this one mistake counts.
      let last = wrong;
      for (let k = i + 1; k < melody.length; k++) {
        const next = [...melody.slice(k, k + 1), ...TOY_SIGNS].find((toy) => toy !== last) ?? wrong;
        const isLast = k === melody.length - 1;
        expect(press(next), `the note ${k + 1}`).toEqual(isLast ? WRONG_LATER.hard : NOTES[k]);
        expect(play.game.mistakes, `the note ${k + 1}`).toBe(isLast ? 1 : 0);
        last = next;
      }
      expect(isFresh()).toBe(true);
    }
    for (const toy of left) press(toy);
    expect(isConcert()).toBe(true);
    expect(play.game.mistakes).toBe(1);
  });
});

describe.each(LEVELS)('a double tap at a toy on %s', (level) => {
  const melody = MELODIES[level];

  it('plays the right note once, and its message stays', () => {
    const { play, press } = concertGame(level);
    for (const [i, toy] of melody.entries()) {
      expect(press(toy)).toEqual(i === melody.length - 1 ? CONCERT[level] : NOTES[i]);
      const once = play.game;
      play.tapAgain('keenEar');
      expect(play.game).toBe(once);
    }
  });

  it('plays a wrong note once, and its message stays', () => {
    const { play, press } = concertGame(level);
    const wrongAt = (i: number) =>
      TOY_SIGNS.find((toy) => toy !== melody[i] && toy !== melody[i - 1]) ?? 'bear';
    expect(press(wrongAt(0))).toEqual(WRONG_FIRST);
    const first = play.game;
    play.tapAgain('keenEar');
    expect(play.game).toBe(first);

    press(melody[0] ?? 'bear');
    expect(press(wrongAt(1))).toEqual(level === 'hard' ? NOTES[1] : WRONG_LATER[level]);
    const later = play.game;
    play.tapAgain('keenEar');
    expect(play.game).toBe(later);
  });

  it('repairs the train and does not play it, but a press after the pause does', () => {
    const play = at(level, 'train', ['handyman', ...others('handyman')]);
    play.press('handyman');
    const repairedOnce = play.game;
    expect([repairedOnce.flags, repairedOnce.toasts.handyman?.text]).toEqual([['trainReady'], WHEEL_FIXED]);
    play.tapAgain('handyman');
    expect(play.game).toBe(repairedOnce);
    play.press('handyman');
    expect(play.game.toasts.handyman?.text).toEqual(melody[0] === 'train' ? NOTES[0] : WRONG_FIRST);
  });
});

describe('a melody with a mistake on Hard', () => {
  it('looks like a right one on the TV and on every phone', () => {
    const wrong = explore('hard').states.filter(({ game }) => game.flags.includes('mistake'));
    expect(wrong.length).toBeGreaterThan(20);
    const places = ['drum', 'duck', 'train', 'bear', 'clock', 'door'] as const;
    const { lobby, room } = new Play(ROOMS.hard, ELF_IDS, TEST_SEED);
    const tiles = Object.fromEntries(ELF_IDS.map((elf, i) => [elf, NEXT_TO[places[i] ?? 'door']]));
    const inspecting = Object.fromEntries(ELF_IDS.map((elf, i) => [elf, places[i] ?? 'door']));
    for (const { game } of wrong) {
      const seen = (flags: readonly string[]) => {
        const now = { ...game, tiles, inspecting, flags };
        return [
          viewForTv(now, lobby, room, TEST_ROOM_INFO),
          ...ELF_IDS.map((elf) => viewForPhone(now, lobby, elf, room)),
        ];
      };
      expect(seen(game.flags)).toEqual(seen(game.flags.filter((flag) => flag !== 'mistake')));
    }
  });
});

describe.each(LEVELS)('the repairs on %s', (level) => {
  const REPAIRS = [
    { id: 'crate', skilled: 'strongman', flag: 'drumReady', message: STICKS },
    { id: 'shaft', skilled: 'tiny', flag: 'duckReady', message: KEY },
    { id: 'train', skilled: 'handyman', flag: 'trainReady', message: WHEEL_FIXED },
  ] as const;

  it.each(REPAIRS)('need the skill of $skilled at the $id', ({ id, skilled, flag, message }) => {
    for (const elf of ELF_IDS) {
      const all = [elf, ...others(elf)];
      const play = at(level, id, all);
      play.press(elf);
      if (elf === skilled) {
        expect([play.game.flags, play.game.toasts[elf]?.text]).toEqual([[flag], message]);
        continue;
      }
      expect([play.game.flags, play.game.toasts], elf).toEqual([[], {}]);
      expect(viewOf(play, elf).closeUp, elf).not.toBeNull();
      const without = at(
        level,
        id,
        all.filter((one) => one !== skilled),
      );
      without.press(elf);
      expect(without.game.flags, `${elf} without ${skilled}`).toEqual([flag]);
    }
  });

  it.each(REPAIRS.slice(0, 2))('change nothing after a second press at the $id', ({ id, skilled, flag }) => {
    const play = at(level, id, [skilled, ...others(skilled)], [flag]);
    play.press(skilled);
    expect([play.game.flags, play.game.toasts]).toEqual([[flag], {}]);
    expect(viewOf(play, skilled).closeUp).not.toBeNull();
  });

  it('are never taken back by a melody that starts again', () => {
    const { play, press } = concertGame(level);
    for (const toy of [...TOY_SIGNS, ...TOY_SIGNS, ...TOY_SIGNS, ...TOY_SIGNS]) press(toy);
    expect(play.game.flags).toEqual(expect.arrayContaining(['drumReady', 'duckReady', 'trainReady']));
  });
});

const CLUE_KEEPERS = { runes: 'runeReader', clock: 'keenEar', table: 'uvTorch' } as const;

describe.each(LEVELS)('the clues about the melody on %s', (level) => {
  type Allows = (melody: Melody) => boolean;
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
  const clues = { runes: clueAt('runes'), clock: clueAt('clock'), table: clueAt('table') };
  const all = melodiesOf(MELODIES[level].length);
  const allowedBy = (some: readonly Allows[]): Melody[] =>
    all.filter((melody) => some.every((allows) => allows(melody)));
  const without = (left: keyof typeof clues): number =>
    allowedBy(Object.entries(clues).flatMap(([id, allows]) => (id === left ? [] : [allows]))).length;

  it('fit together only the melody of the spec', () => {
    expect(all).toHaveLength({ easy: 108, normal: 972, hard: 2916 }[level]);
    expect(allowedBy(Object.values(clues))).toEqual([MELODIES[level]]);
  });

  it('leave at least two melodies without any one of them', () => {
    const expected = { easy: [9, 2, 2], normal: [6, 4, 6], hard: [18, 4, 4] }[level];
    expect([without('runes'), without('clock'), without('table')]).toEqual(expected);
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

const REPAIRED = ['drumReady', 'duckReady', 'trainReady'];
const PLAYING = [...REPAIRED, 'note1', 'bearPlays'];
const ALL_PLAY = [...REPAIRED, 'concert', 'drumPlays', 'duckPlays', 'trainPlays', 'bearPlays'];
const DOOR_OPEN = [...ALL_PLAY, 'doorOpen'];
const BEFORE = [[], REPAIRED, PLAYING];
const AFTER = [ALL_PLAY, DOOR_OPEN];
const TOY_NAMES = {
  drum: ['Bęben', 'Drum'],
  duck: ['Kaczka', 'Duck'],
  train: ['Pociąg', 'Train'],
  bear: ['Miś', 'Bear'],
} as const;

type Line = Texts[number];
const inEvery = (scene: Scene, flagsList: readonly (readonly string[])[]): State[] =>
  flagsList.map((flags) => ({ ...scene, flags }));

function cluesOn(level: Level): State[] {
  const onHard = (hard: Line, other: Line): Line => (level === 'hard' ? hard : other);
  const runes: Record<Level, Texts> = {
    easy: [
      ['„Pierwszy gra miś.', '“The bear plays first.'],
      ['Czwarty gra pociąg.”', 'The train plays fourth.”'],
    ],
    normal: [
      ['„Pierwsza gra kaczka.', '“The duck plays first.'],
      ['Czwarty gra pociąg.”', 'The train plays fourth.”'],
    ],
    hard: [
      ['„Pierwszy gra pociąg, czwarta kaczka.', '“The train plays first, the duck fourth.'],
      ['Siódmy dźwięk jest taki jak trzeci.”', 'The seventh note is the same as the third.”'],
    ],
  };
  const hums: Record<Level, Line> = {
    easy: ['„Drugi gra bęben.”', '“The drum plays second.”'],
    normal: ['„Drugi gra miś, piąta kaczka.”', '“The bear plays second, the duck fifth.”'],
    hard: [
      '„Drugi i piąty dźwięk gra zabawka, która potrzebuje pałeczek.”',
      '“The second and the fifth note come from the toy that needs sticks.”',
    ],
  };
  const glow: Line = ['Świecą nuty:', 'The notes glow:'];
  const notes: Record<Level, Texts> = {
    easy: [glow, ['„Trzecia gra kaczka.”', '“The duck plays third.”']],
    normal: [glow, ['„Trzeci gra bęben, szósty miś.”', '“The drum plays third, the bear sixth.”']],
    hard: [
      ['„Próba o 9.', '“Rehearsal at 9.'],
      ['Trzeci gra miś.', 'The bear plays third.'],
      ['Szósty dźwięk jest taki jak pierwszy.”', 'The sixth note is the same as the first.”'],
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
  const clock: Scene = {
    ...{ id: 'clock', skilled: 'keenEar' },
    seen: [['Cicha melodia', 'A quiet melody'], ['Zegar nuci:', 'The clock hums:'], hums[level]],
    others: [
      ['Grający zegar', 'Musical clock'],
      onHard(
        [
          'Zegar nuci bardzo cicho. Trzeba bardzo dobrego ucha.',
          'The clock hums very quietly. It takes a very good ear.',
        ],
        [
          'Zegar nuci bardzo cicho. Usłyszy go tylko Fioletowy, czyli Słuch.',
          'The clock hums very quietly. Only Purple, the Keen Ear, can hear it.',
        ],
      ),
    ],
  };
  const clockWithDigit: Scene = {
    ...{ id: 'clock', skilled: null, digit: 5 },
    seen: [
      ['Grający zegar', 'Musical clock'],
      ['Wskazówka stanęła na cyfrze', 'The hand has stopped at a digit'],
    ],
  };
  const table: Scene = {
    ...{ id: 'table', skilled: 'uvTorch' },
    seen: [['Latarka UV', 'UV Torch'], ...notes[level]],
    others: [
      ['Puste nuty', 'Empty sheet music'],
      onHard(
        [
          'Kartki wyglądają na puste, ale tylko w zwykłym świetle.',
          'The sheets look empty, but only in ordinary light.',
        ],
        [
          'Kartki wyglądają na puste. Przeczyta je tylko Zielony, czyli Latarka UV.',
          'The sheets look empty. Only Green, the UV Torch, can read them.',
        ],
      ),
    ],
  };
  return [
    ...[runeBoard, table].flatMap((scene) => inEvery(scene, [...BEFORE, ...AFTER])),
    ...inEvery(clock, BEFORE),
    ...inEvery(level === 'hard' ? clockWithDigit : clock, AFTER),
  ];
}

function repairsOn(level: Level): State[] {
  const onHard = (hard: Line, other: Line): Line => (level === 'hard' ? hard : other);
  const crate: Scene = {
    ...{ id: 'crate', skilled: 'strongman' },
    seen: [
      ['Ciężka skrzynia', 'Heavy crate'],
      ['Coś pod nią leży.', 'Something is under it.'],
      ['Akcja ją podniesie.', 'Action lifts it.'],
    ],
    others: [
      ['Ciężka skrzynia', 'Heavy crate'],
      onHard(
        [
          'Coś pod nią leży. Trzeba kogoś naprawdę silnego.',
          'Something is under it. It takes somebody really strong.',
        ],
        [
          'Coś pod nią leży. Podniesie ją tylko Czerwony, czyli Siłacz.',
          'Something is under it. Only Red, the Strongman, can lift it.',
        ],
      ),
    ],
  };
  const emptyCrate: Scene = {
    ...{ id: 'crate', skilled: null },
    seen: [
      ['Skrzynia z klockami', 'Crate of building blocks'],
      ['Pod skrzynią nic już nie ma.', 'There is nothing under the crate any more.'],
    ],
  };
  const shaft: Scene = {
    ...{ id: 'shaft', skilled: 'tiny' },
    seen: [
      ['W szybie', 'In the shaft'],
      ['Coś tu błyszczy.', 'Something is shining here.'],
      ['Akcja to wyciągnie.', 'Action gets it out.'],
    ],
    others: [
      ['Za wąsko', 'Too narrow'],
      onHard(
        [
          'W środku coś błyszczy. Trzeba się tam wcisnąć.',
          'Something is shining inside. Somebody has to squeeze in.',
        ],
        [
          'W środku coś błyszczy. Wciśnie się tam tylko Żółty, czyli Mały.',
          'Something is shining inside. Only Yellow, Tiny, can squeeze in.',
        ],
      ),
    ],
  };
  const emptyShaft: Scene = {
    ...{ id: 'shaft', skilled: null },
    seen: [
      ['Szyb', 'Shaft'],
      ['Szyb jest już pusty.', 'The shaft is empty now.'],
    ],
  };
  const brokenDrum: Scene = {
    ...{ id: 'drum', skilled: null },
    seen: [
      TOY_NAMES.drum,
      ['Bęben nie ma pałeczek.', 'The drum has no sticks.'],
      ['Leżą pod czymś ciężkim.', 'They are under something heavy.'],
    ],
  };
  const brokenDuck: Scene = {
    ...{ id: 'duck', skilled: null },
    seen: [
      TOY_NAMES.duck,
      ['Kaczka nie ma kluczyka.', 'The duck has no key.'],
      ['Wpadł do szybu.', 'It fell into the shaft.'],
    ],
  };
  const brokenTrain: Scene = {
    ...{ id: 'train', skilled: 'handyman' },
    seen: [
      TOY_NAMES.train,
      ['Kółko odpadło.', 'A wheel has come off.'],
      ['Akcja je naprawi.', 'Action fixes it.'],
    ],
    others: [
      TOY_NAMES.train,
      onHard(
        [
          'Kółko odpadło. Musi je obejrzeć ktoś, kto umie naprawiać.',
          'A wheel has come off. Somebody who can repair things must look.',
        ],
        [
          'Kółko odpadło. Naprawi je tylko Pomarańczowy, czyli Złota rączka.',
          'A wheel has come off. Only Orange, the Handyman, can fix it.',
        ],
      ),
    ],
  };
  return [
    ...inEvery(crate, [[], ['duckReady', 'trainReady']]),
    ...inEvery(emptyCrate, [['drumReady'], PLAYING, ...AFTER]),
    ...inEvery(shaft, [[], ['drumReady', 'trainReady']]),
    ...inEvery(emptyShaft, [['duckReady'], PLAYING, ...AFTER]),
    ...inEvery(brokenDrum, [[], ['duckReady', 'trainReady', 'note1', 'bearPlays']]),
    ...inEvery(brokenDuck, [[], ['drumReady', 'trainReady', 'note1', 'bearPlays']]),
    ...inEvery(brokenTrain, [[], ['drumReady', 'duckReady', 'note1', 'bearPlays']]),
  ];
}

function concertOn(level: Level): State[] {
  const readyToy = (id: ToySign): Scene => ({
    ...{ id, skilled: null },
    seen: [
      TOY_NAMES[id],
      ['Gotowe do koncertu!', 'Ready for the concert!'],
      ['Akcja zagra jeden dźwięk.', 'Action plays one note.'],
    ],
  });
  const withDigit = (id: ToySign, digit: number): Scene => ({
    ...{ id, skilled: null, digit },
    seen: [TOY_NAMES[id], ['Zabawka pokazuje cyfrę', 'The toy shows a digit']],
  });
  const trainOnEasy: Scene = {
    ...{ id: 'train', skilled: null },
    seen: [
      TOY_NAMES.train,
      ['Tu-tuu! Brawo!', 'Choo-choo! Bravo!'],
      ['Cyfry mają inne zabawki.', 'The other toys have the digits.'],
    ],
  };
  const shelf: Scene = {
    ...{ id: 'shelf', skilled: null },
    seen: [
      ['Półka z zabawkami', 'Shelf of toys'],
      ['Te zabawki czekają na święta.', 'These toys are waiting for Christmas.'],
      ['Dziś słuchają koncertu.', 'Today they listen to the concert.'],
    ],
  };
  const doorName: Line = ['Drzwi warsztatu', 'Workshop door'];
  const length: Record<Level, Line> = {
    easy: ['Melodia ma cztery dźwięki.', 'The melody has four notes.'],
    normal: ['Melodia ma sześć dźwięków.', 'The melody has six notes.'],
    hard: ['Melodia ma siedem dźwięków.', 'The melody has seven notes.'],
  };
  const typeDigits: Record<Level, Texts> = {
    easy: [
      ['Wpisz 3 cyfry i naciśnij OK.', 'Type 3 digits and press OK.'],
      ['Mają je kaczka, miś i bęben.', 'The duck, the bear and the drum have them.'],
    ],
    normal: [['Wpisz 4 cyfry i naciśnij OK.', 'Type 4 digits and press OK.']],
    hard: [['Wpisz 5 cyfr i naciśnij OK.', 'Type 5 digits and press OK.']],
  };
  const waitingDoor: Scene = {
    ...{ id: 'door', skilled: null },
    seen: [doorName, ['Drzwi czekają na koncert.', 'The door is waiting for a concert.'], length[level]],
  };
  const keypad: Scene = {
    ...{ id: 'door', skilled: null, keypad: true },
    seen: [doorName, ...typeDigits[level]],
  };
  const openDoor: Scene = {
    ...{ id: 'door', skilled: null },
    seen: [
      ['Drzwi otwarte', 'The door is open'],
      ['Naciśnij Akcję, żeby wyjść z warsztatu.', 'Press Action to leave the workshop.'],
    ],
  };
  return [
    ...inEvery(readyToy('bear'), BEFORE),
    ...(['drum', 'duck', 'train'] as const).flatMap((toy) =>
      inEvery(readyToy(toy), [[`${toy}Ready`], PLAYING]),
    ),
    ...inEvery(withDigit('duck', 1), AFTER),
    ...inEvery(withDigit('bear', 2), AFTER),
    ...inEvery(withDigit('drum', 3), AFTER),
    ...inEvery(level === 'easy' ? trainOnEasy : withDigit('train', 4), AFTER),
    ...inEvery(shelf, [...BEFORE, ...AFTER]),
    ...inEvery(waitingDoor, BEFORE),
    ...inEvery(keypad, [ALL_PLAY]),
    ...inEvery(openDoor, [DOOR_OPEN]),
  ];
}

const ALL_STATES = LEVELS.flatMap((level) =>
  [...cluesOn(level), ...repairsOn(level), ...concertOn(level)].map((state) => ({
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
  it.each(['runes', 'clock', 'table', 'shelf', 'door'] as const)(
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

  it('has no keypad without the concert, and says how many notes the melody has', () => {
    for (const flags of BEFORE) {
      const play = at(level, 'door', TWO, flags);
      play.press('tiny');
      const { closeUp } = viewOf(play, 'tiny');
      expect(closeUp?.keypad).toBeNull();
      expect(closeUp?.lines.at(-1)?.text.en).toContain({ easy: 'four', normal: 'six', hard: 'seven' }[level]);
      play.act('tiny', { t: 'keypad', digits: code });
      expect([play.game.flags, play.game.completed]).toEqual([flags, null]);
    }
  });

  it.each(['action', 'inspect'] as const)(
    'opens its keypad with %s after the concert, and after the right code it completes the room',
    (t) => {
      const play = at(level, 'door', TWO, ALL_PLAY);
      play.act('tiny', { t });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 0 });
      const wrong = [...code].map((digit) => (Number(digit) + 1) % 10).join('');
      play.act('tiny', { t: 'keypad', digits: wrong });
      expect(viewOf(play, 'tiny').closeUp?.keypad).toEqual({ length: code.length, wrongCodes: 1 });
      expect(play.game.flags).toEqual(ALL_PLAY);
      play.act('tiny', { t: 'keypad', digits: code });
      expect(play.game.flags).toEqual(DOOR_OPEN);
      expect(openIn(play.room, play.game)).toContain('door');
      expect(play.game.toasts.tiny?.text).toEqual(text('Klik! Drzwi otwarte!', 'Click! The door is open!'));
      expect(play.game.completed).toBeNull();
      play.press('tiny');
      expect(play.game.completed?.title).toEqual(
        text(
          'Co za koncert! Zabawki są gotowe na święta!',
          'What a concert! The toys are ready for Christmas!',
        ),
      );
    },
  );
});

describe('Hard', () => {
  const words = [
    // „Słuchają” is what the toys do, not the name of an elf.
    ...['siłacz', 'złota rączk', 'mały', 'latark', 'tłumacz', 'słuch(?!ają)'],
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

  it('never has a 9 in its code, because there is one on the sheet music', () => {
    const codes = (level: Level) => Array.from({ length: 200 }, (_, seed) => codeIn(ROOMS[level], seed));
    expect(codes('hard').filter((code) => code.includes('9'))).toEqual([]);
    expect(codes('normal').some((code) => code.includes('9'))).toBe(true);
  });
});

const SEEDS = [TEST_SEED, 1, 2, 3, 4];
const COUNTS = [2, 3, 4, 5, 6];
/** Every choice of 2 to 6 elves. */
const CHOICES = ELF_IDS.reduce<ElfId[][]>(
  (choices, elf) => [...choices, ...choices.map((choice) => [...choice, elf])],
  [[]],
).filter(({ length }) => length >= 2);

describe.each(LEVELS)('the whole toy workshop on %s', (level) => {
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
    messages.filter((message) =>
      [WRONG_FIRST.pl, JUST_PLAYED.pl, ...LEVELS.map((one) => WRONG_LATER[one].pl)].includes(message),
    );
  const expectCompleted = ({ play }: Solver, message?: string): void => {
    expect(play.game.completed?.title.en, message).toBe('What a concert! The toys are ready for Christmas!');
  };

  it.each(COUNTS.flatMap((count) => SEEDS.map((seed) => [count, seed] as const)))(
    'is completed by %i players with the seed %i, and no phone says that a note is wrong',
    (count, seed) => {
      const solver = started(count, seed);
      const messages = watched(solver);
      solver.solve();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
      expect(messages).toContain(CONCERT[level].pl);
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

  it.each(COUNTS)('is completed by %i players who play one wrong note', (count) => {
    const solver = started(count);
    const messages = watched(solver);
    solver.solve({ mistake: true });
    expectCompleted(solver);
    expect(messages).toContain(WRONG_LATER[level].pl);
    expect(solver.play.game.mistakes).toBe(1);
  });

  it('is completed when the clues are read before the repairs', () => {
    const solver = started(4);
    solver.readClues();
    solver.repair();
    solver.playConcert();
    solver.leave();
    expectCompleted(solver);
  });

  describe.each([false, true])('when a player disappears and comes back: %s', (isBack) => {
    it.each(ELF_IDS)('keeps the notes and is completed although %s disappeared in the melody', (elf) => {
      const solver = started(ELF_IDS);
      const { play } = solver;
      solver.repair();
      solver.readClues();
      solver.playConcert({ notes: 2 });
      const { flags } = play.game;
      expect(flags).toContain('note2');
      play.lose(elf);
      if (isBack) play.comeBack(elf);
      expect(play.game.flags).toEqual(flags);
      const messages = watched(solver);
      solver.playConcert();
      solver.leave();
      expectCompleted(solver);
      expect(wrongIn(messages)).toEqual([]);
    });
  });
});
