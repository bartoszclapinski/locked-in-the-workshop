import { describe, expect, it } from 'vitest';
import { loadRoom } from '../../src/server/roomFile';
import { finderOf } from '../../src/shared/game/finder';
import { gameAfterLobbyChange, type GameState } from '../../src/shared/game/gameState';
import { reduceGame, type GameAction } from '../../src/shared/game/reduceGame';
import type { Direction } from '../../src/shared/grid/direction';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { viewForPhone } from '../../src/shared/game/phoneView';
import { createLobby, type LobbyState } from '../../src/shared/lobby/lobby';
import type { Tile } from '../../src/shared/grid/tile';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import { firstMet } from '../../src/shared/rooms/conditions';

// The playthrough. It ends at the closed safe and door, because the room cannot be finished before S-10.

const room = loadRoom('packing-room-v1');

function playing(...elves: ElfId[]): LobbyState {
  const players = elves.map((elf) => ({ id: elf, name: elf, elf, ready: true, absentSince: null }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

/** Starts the room with these elves; every player has the id of their elf. */
function play(...elves: ElfId[]) {
  const lobby = playing(...elves);
  const first = gameAfterLobbyChange(null, lobby, room, 0);
  if (first === null) throw new Error('the game has not started');
  let game: GameState = first;
  const take = (elf: ElfId, action: GameAction): void => {
    const result = reduceGame(game, lobby, elf, action, room, 0);
    if (!result.ok) throw new Error(`${action.t} of ${elf} refused`);
    game = result.state;
  };
  return {
    walk(elf: ElfId, ...steps: Direction[]) {
      for (const dir of steps) take(elf, { t: 'move', dir });
      return game.tiles[elf];
    },
    /** The message after Action. */
    act(elf: ElfId) {
      take(elf, { t: 'action' });
      return game.toasts[elf]?.text;
    },
    /** The object that is open after the Magnifier. */
    inspect(elf: ElfId) {
      take(elf, { t: 'inspect' });
      return game.inspecting[elf];
    },
    /** The digit on the phone after the Magnifier, e.g. `9 at 4`. */
    digit(elf: ElfId) {
      take(elf, { t: 'inspect' });
      const digit = viewForPhone(game, lobby, elf, room).closeUp?.digit;
      return digit ? `${digit.value} at ${digit.place}` : null;
    },
    /** Where the crate is now. */
    crate: () => roomNow(room, game).objects.find(({ id }) => id === 'crate')?.tiles,
  };
}

const WAY_TO_THE_CRATE: Record<ElfId, Direction[]> = {
  strongman: [],
  tiny: [],
  // From the left and from below, because the Strongman and Tiny stand at the other sides.
  handyman: ['sw', 'sw', 'nw', 'nw'],
  uvTorch: ['sw', 'sw', 'se', 'se'],
  runeReader: ['sw', 'sw', 'sw', 'sw', 'se', 'se'],
  keenEar: ['se', 'sw', 'sw', 'sw', 'sw', 'sw', 'nw', 'nw', 'nw'],
};

const MOVED = { pl: 'Skrzynia przesunięta!', en: 'The crate has moved!' };

describe('the packing room', () => {
  it('lets the Strongman push the crate until there is no room behind it', () => {
    const { walk, act, crate } = play('strongman', 'tiny');
    expect(act('strongman')).toEqual(MOVED);
    expect(crate()).toEqual([{ x: 4, y: 6 }]);
    expect(walk('strongman', 'sw')).toEqual({ x: 4, y: 5 });
    expect(act('strongman')).toEqual({
      pl: 'Nie ma miejsca, żeby ją pchnąć.',
      en: 'There is no room to push it.',
    });
    expect(crate()).toEqual([{ x: 4, y: 6 }]);
  });

  it.each(ELF_IDS.filter((elf) => elf !== 'strongman'))('sends %s at the crate to the Strongman', (elf) => {
    const { walk, act, crate } = play(elf, 'strongman');
    walk(elf, ...WAY_TO_THE_CRATE[elf]);
    expect(act(elf)).toEqual({
      pl: 'Ani drgnie. Potrzebny Siłacz.',
      en: "It won't budge. You need the Strongman.",
    });
    expect(crate()).toEqual([{ x: 4, y: 5 }]);
  });

  it.each(ELF_IDS.filter((elf) => elf !== 'strongman'))(
    'without the Strongman lets %s push the crate',
    (elf) => {
      const { walk, act, crate } = play(elf, elf === 'handyman' ? 'keenEar' : 'handyman');
      walk(elf, ...WAY_TO_THE_CRATE[elf]);
      expect(act(elf)).toEqual(MOVED);
      expect(crate()).not.toEqual([{ x: 4, y: 5 }]);
    },
  );

  it('has a locked door, and next to it a locked safe, which is first', () => {
    const { walk, act } = play('strongman', 'keenEar');
    const safe = { pl: 'Sejf jest zamknięty. Potrzebny kod.', en: 'The safe is locked. It needs a code.' };
    expect(walk('strongman', 'ne', 'ne', 'ne', 'se', 'ne')).toEqual({ x: 5, y: 0 });
    expect(act('strongman')).toEqual({ pl: 'Zamknięte na klucz.', en: 'The door is locked.' });
    expect(walk('strongman', 'se')).toEqual({ x: 6, y: 0 });
    expect(act('strongman')).toEqual(safe);
    expect(walk('keenEar', 'se')).toEqual({ x: 7, y: 1 });
    expect(act('keenEar')).toEqual(safe);
  });

  it('has a note on the table, two steps from the Strongman', () => {
    const { walk, inspect } = play('strongman', 'tiny');
    expect(walk('strongman', 'ne', 'ne')).toEqual({ x: 4, y: 2 });
    expect(inspect('strongman')).toBe('table');
  });

  it('has nothing to do in the middle of the floor', () => {
    const { walk, act } = play('strongman', 'tiny');
    walk('strongman', 'ne');
    expect(act('strongman')).toBe('nothingHere');
  });
});

describe('the four digits of the safe', () => {
  it('are found by the six elves, each with the own skill', () => {
    const { walk, act, digit, crate } = play(...ELF_IDS);
    expect(act('strongman')).toEqual(MOVED);
    expect(crate()).toEqual([{ x: 4, y: 6 }]);
    expect(digit('tiny')).toBe('9 at 4');
    expect(walk('runeReader', 'sw', 'nw')).toEqual({ x: 0, y: 2 });
    expect(digit('runeReader')).toBe('7 at 2');
    expect(walk('uvTorch', 'sw')).toEqual({ x: 1, y: 4 });
    expect(digit('uvTorch')).toBe('1 at 3');
    expect(walk('strongman', 'ne', 'ne')).toEqual({ x: 4, y: 2 });
    expect(digit('strongman')).toBe('4 at 1');
  });

  it('are found by the Handyman and the Keen Ear alone', () => {
    const { walk, act, digit, crate } = play('handyman', 'keenEar');
    expect(walk('handyman', 'nw', 'nw')).toEqual({ x: 4, y: 4 });
    expect(act('handyman')).toEqual(MOVED);
    expect(crate()).toEqual([{ x: 4, y: 6 }]);
    expect(digit('handyman')).toBe('9 at 4');
    expect(walk('handyman', 'ne', 'nw', 'nw', 'nw', 'nw')).toEqual({ x: 0, y: 3 });
    expect(digit('handyman')).toBe('7 at 2');
    expect(walk('handyman', 'sw', 'se')).toEqual({ x: 1, y: 4 });
    expect(digit('handyman')).toBe('1 at 3');
    expect(walk('keenEar', 'nw')).toEqual({ x: 5, y: 1 });
    expect(digit('keenEar')).toBe('4 at 1');
  });
});

interface Expected {
  title: [pl: string, en: string];
  lines: [pl: string, en: string][];
  crossedOut?: number[];
  digit?: { value: number; place: number; of: number };
  helper?: ElfId;
}

/** The tables of specs 009 and 010: what `special` sees and what everybody else sees. */
const CLOSE_UPS: Record<
  string,
  { name: [string, string]; special?: ElfId; forSpecial?: Expected; others: Expected }
> = {
  table: {
    name: ['Stół z kartką', 'Table with a note'],
    others: {
      title: ['Lista na dziś', 'To do today'],
      lines: [
        ['1. Zapakować 300 kolejek', '1. Wrap 300 toy trains'],
        ['2. Klucz od drzwi schować do sejfu', '2. Hide the door key in the safe'],
        ['3. Kod sejfu zaczyna się od:', '3. The safe code starts with:'],
      ],
      crossedOut: [0],
      digit: { value: 4, place: 1, of: 4 },
    },
  },
  runeBoard: {
    name: ['Ściana z runami', 'Wall with runes'],
    special: 'runeReader',
    forSpecial: {
      title: ['Runy elfów', 'Elf runes'],
      lines: [
        ['„Druga cyfra to tyle, ile dni ma tydzień”', '“The second digit is the number of days in a week”'],
      ],
      digit: { value: 7, place: 2, of: 4 },
    },
    others: {
      title: ['Dziwne znaki. Nic z tego nie rozumiesz.', 'Strange signs. They make no sense to you.'],
      lines: [
        [
          'Runy przeczyta tylko Niebieski, czyli Tłumacz run.',
          'Only Blue, the Rune Reader, can read the runes.',
        ],
      ],
      helper: 'runeReader',
    },
  },
  present: {
    name: ['Duży prezent', 'Large present'],
    special: 'uvTorch',
    forSpecial: {
      title: ['Latarka UV', 'UV Torch'],
      lines: [['Na kokardzie coś świeci pod lampą', 'Something on the bow glows under the lamp']],
      digit: { value: 1, place: 3, of: 4 },
    },
    others: {
      title: ['Duży prezent', 'Large present'],
      lines: [
        ['„Nie otwierać przed Wigilią”', '“Do not open before Christmas Eve”'],
        [
          'Na kokardzie coś jest, ale gołym okiem tego nie widać. Pomoże tylko Zielony, czyli Latarka UV.',
          'There is something on the bow, but you cannot see it. Only Green, the UV Torch, can help.',
        ],
      ],
      helper: 'uvTorch',
    },
  },
  shaft: {
    name: ['Szyb wentylacyjny', 'Ventilation shaft'],
    special: 'tiny',
    forSpecial: {
      title: ['W szybie', 'In the shaft'],
      lines: [['Między kurzem leży zwinięta karteczka', 'A rolled-up note lies in the dust']],
      digit: { value: 9, place: 4, of: 4 },
    },
    others: {
      title: ['Za wąsko', 'Too narrow'],
      lines: [
        [
          'Głowa się mieści, reszta już nie. Do szybu wejdzie tylko Żółty, czyli Mały.',
          'Your head fits, the rest does not. Only Yellow, Tiny, can get into the shaft.',
        ],
      ],
      helper: 'tiny',
    },
  },
  safe: {
    name: ['Sejf', 'Safe'],
    special: 'keenEar',
    forSpecial: {
      title: ['Sejf', 'Safe'],
      lines: [
        [
          'Słyszysz cichy trzask zapadek. Ten sejf ma 4 cyfry.',
          'You hear a quiet click inside. This safe has 4 digits.',
        ],
      ],
    },
    others: {
      title: ['Sejf', 'Safe'],
      lines: [['Zamknięty. Otworzy go tylko kod.', 'Locked. Only a code will open it.']],
    },
  },
  door: {
    name: ['Drzwi wyjściowe', 'Exit door'],
    others: {
      title: ['Zamknięte na klucz', 'Locked'],
      lines: [
        [
          'Na drzwiach wisi tabliczka: „Klucz w sejfie. Kod znają wszyscy po trochu.”',
          'A sign on the door says: “The key is in the safe. Everyone knows a bit of the code.”',
        ],
      ],
    },
  },
  crate: {
    name: ['Skrzynia', 'Crate'],
    special: 'strongman',
    forSpecial: {
      title: ['Ciężka skrzynia', 'Heavy crate'],
      lines: [
        [
          'Dla ciebie to nie problem. Stań z boku i naciśnij Akcję, a pchniesz ją w przeciwną stronę.',
          'No problem for you. Stand beside it and press Action to push it the other way.',
        ],
      ],
    },
    others: {
      title: ['Ani drgnie', "It won't budge"],
      lines: [
        [
          'Spod skrzyni czuć przeciąg. Przesunie ją tylko Czerwony, czyli Siłacz.',
          'You feel a draught from under the crate. Only Red, the Strongman, can move it.',
        ],
      ],
      helper: 'strongman',
    },
  },
};

const localized = ([pl, en]: [string, string]) => ({ pl, en });

/** What this elf sees at the object when these elves are on the floor. */
function expectCloseUp(id: string, elf: ElfId, onFloor: readonly ElfId[], expected?: Expected): void {
  if (!expected) throw new Error('nothing expected');
  const object = room.objects.find((other) => other.id === id);
  const tiles = Object.fromEntries(onFloor.map((other) => [other, room.startTiles[other]]));
  expect(firstMet(object?.closeUps ?? [], finderOf({ tiles, flags: [] }, elf))).toMatchObject({
    title: localized(expected.title),
    lines: expected.lines.map((text, i) => ({
      text: localized(text),
      crossedOut: expected.crossedOut?.includes(i) ?? false,
    })),
    digit: expected.digit ?? null,
    helper: expected.helper ?? null,
  });
}

describe('the close-ups of the packing room', () => {
  it('belong to these objects', () => {
    const named = room.objects.filter(({ name }) => name !== null).map(({ id, name }) => [id, name]);
    const expected = Object.entries(CLOSE_UPS).map(([id, { name }]) => [id, localized(name)]);
    expect(named).toEqual(expected);
  });

  it.each(Object.keys(CLOSE_UPS).flatMap((id) => ELF_IDS.map((elf): [string, ElfId] => [id, elf])))(
    'at the object %s are right for %s',
    (id, elf) => {
      const entry = CLOSE_UPS[id];
      expectCloseUp(id, elf, ELF_IDS, entry?.special === elf ? entry.forSpecial : entry?.others);
    },
  );

  it.each(
    Object.entries(CLOSE_UPS).flatMap(([id, { special }]) =>
      ELF_IDS.filter((elf) => special !== undefined && elf !== special).map(
        (elf) => [id, special, elf] as const,
      ),
    ),
  )('at the object %s show the secret of the missing %s to %s', (id, special, elf) => {
    const onFloor = ELF_IDS.filter((other) => other !== special);
    expectCloseUp(id, elf, onFloor, CLOSE_UPS[id]?.forSpecial);
  });

  it('of the shaft and its name are on no phone while the crate is on it', () => {
    const lobby = playing(...ELF_IDS);
    const first = gameAfterLobbyChange(null, lobby, room, 0);
    if (first === null) throw new Error('the game has not started');
    const { name, forSpecial, others } = CLOSE_UPS.shaft ?? {};
    const secrets = [
      name,
      forSpecial?.title,
      others?.title,
      ...(forSpecial?.lines ?? []),
      ...(others?.lines ?? []),
    ];
    const texts = secrets.flatMap((text) => text ?? []);
    expect(texts).toHaveLength(10);
    const around: Tile[] = [
      { x: 4, y: 4 },
      { x: 5, y: 5 },
      { x: 4, y: 6 },
      { x: 3, y: 5 },
    ];
    for (const elf of ELF_IDS) {
      for (const tile of around) {
        const game: GameState = { ...first, tiles: { ...first.tiles, [elf]: tile } };
        // Action of the Strongman moves the crate, and then the shaft is free.
        const presses = elf === 'strongman' ? (['inspect'] as const) : (['inspect', 'action'] as const);
        for (const action of presses) {
          const result = reduceGame(game, lobby, elf, { t: action }, room, 0);
          if (!result.ok) throw new Error(`${action} of ${elf} refused`);
          const view = viewForPhone(result.state, lobby, elf, room);
          expect(view.nearby).toEqual({ pl: 'Skrzynia', en: 'Crate' });
          const sent = JSON.stringify(view);
          for (const text of [...texts, '"value":9']) expect(sent).not.toContain(text);
        }
      }
    }
  });
});
