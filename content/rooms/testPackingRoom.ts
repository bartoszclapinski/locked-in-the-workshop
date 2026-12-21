import { expect } from 'vitest';
import { finderOf } from '../../src/shared/game/finder';
import { gameAfterLobbyChange, type GameState } from '../../src/shared/game/gameState';
import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone } from '../../src/shared/game/phoneView';
import { reduceGame, type GameAction } from '../../src/shared/game/reduceGame';
import type { Direction } from '../../src/shared/grid/direction';
import type { ElfId } from '../../src/shared/lobby/elves';
import { createLobby, type LobbyState } from '../../src/shared/lobby/lobby';
import { firstMet } from '../../src/shared/rooms/conditions';
import { roomNow } from '../../src/shared/rooms/placedRoom';
import type { Room } from '../../src/shared/rooms/room';
import { TEST_SEED, codeIn } from '../../src/shared/rooms/testCodes';

// For the tests of the Packing Room on every level: playing it, and what its close-ups show on Normal.

export function playing(...elves: ElfId[]): LobbyState {
  const players = elves.map((elf) => ({ id: elf, name: elf, elf, ready: true, absentSince: null }));
  return { ...createLobby('MRÓZ'), players, started: true };
}

/** Starts the room with these elves; every player has the id of their elf. */
export const play = (room: Room, ...elves: ElfId[]) => playWithSeed(TEST_SEED, room, ...elves);

export function playWithSeed(seed: number, room: Room, ...elves: ElfId[]) {
  const lobby = playing(...elves);
  const first = gameAfterLobbyChange(null, lobby, room, 0, seed);
  if (first === null) throw new Error('the game has not started');
  let game: GameState = first;
  let now = 0;
  const take = (elf: ElfId, action: GameAction): void => {
    if (action.t === 'action') now += DOUBLE_TAP_MS;
    const result = reduceGame(game, lobby, elf, action, room, now);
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
    /** The close-up on the phone after Action. */
    look(elf: ElfId) {
      take(elf, { t: 'action' });
      return viewForPhone(game, lobby, elf, room).closeUp;
    },
    /** The message after this code. */
    type(elf: ElfId, digits: string) {
      take(elf, { t: 'keypad', digits });
      return game.toasts[elf]?.text;
    },
    nearby: (elf: ElfId) => viewForPhone(game, lobby, elf, room).nearby?.en,
    /** The title of the end screen; `null` = the game goes on. */
    ending: () => game.completed?.title ?? null,
    /** Where the crate is now. */
    crate: () => roomNow(room, game).objects.find(({ id }) => id === 'crate')?.tiles,
  };
}

export const ENDING = { pl: 'Pakowalnia otwarta!', en: 'The Packing Room is open!' };
export const CLICK = { pl: 'Klik! Sejf otwarty.', en: 'Click! The safe is open.' };
/** The code made of what the players have read, e.g. `9 at 4`; `null` = there was no digit. */
export function codeOf(...found: (string | null)[]): string {
  const digits = found.map((text) => /^(\d) at (\d)$/.exec(text ?? '') ?? []);
  return digits
    .sort(([, , a = ''], [, , b = '']) => Number(a) - Number(b))
    .map(([, digit]) => digit)
    .join('');
}

export const MOVED = { pl: 'Skrzynia przesunięta!', en: 'The crate has moved!' };

export interface Expected {
  title: [pl: string, en: string];
  lines: [pl: string, en: string][];
  crossedOut?: number[];
  /** Its value comes from the code of the game. */
  digit?: { place: number; of: number } | undefined;
  helper?: ElfId | undefined;
  /** Only for the safe: there is a keypad with the code of the game. */
  asksForCode?: boolean;
}

/** What `special` sees at the object and what everybody else sees. */
export interface ExpectedObject {
  name: [pl: string, en: string];
  special?: ElfId;
  forSpecial?: Expected;
  others: Expected;
}

/** The tables of specs 009–011 for Normal, with the safe and the door closed. */
export const CLOSE_UPS: Record<string, ExpectedObject> = {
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
      digit: { place: 1, of: 4 },
    },
  },
  runeBoard: {
    name: ['Ściana z runami', 'Wall with runes'],
    special: 'runeReader',
    forSpecial: {
      title: ['Runy elfów', 'Elf runes'],
      lines: [
        ['„Kto to czyta, zna drugą cyfrę kodu”', '“Whoever reads this knows the second digit of the code”'],
      ],
      digit: { place: 2, of: 4 },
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
      digit: { place: 3, of: 4 },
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
      digit: { place: 4, of: 4 },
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
        ['Wpisz 4 cyfry i naciśnij OK.', 'Type 4 digits and press OK.'],
        [
          'Słyszysz cichy trzask zapadek. Ten sejf ma 4 cyfry.',
          'You hear a quiet click inside. This safe has 4 digits.',
        ],
      ],
      asksForCode: true,
    },
    others: {
      title: ['Sejf', 'Safe'],
      lines: [['Wpisz 4 cyfry i naciśnij OK.', 'Type 4 digits and press OK.']],
      asksForCode: true,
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

/** After the right code, the same for everybody. */
export const OPEN: Record<string, Expected> = {
  safe: {
    title: ['Sejf otwarty', 'The safe is open'],
    lines: [
      [
        'Klucz już tkwi w drzwiach. Podejdź do nich i naciśnij Akcję.',
        'The key is already in the door. Walk up to it and press Action.',
      ],
    ],
  },
  door: {
    title: ['Drzwi otwarte', 'The door is open'],
    lines: [['Naciśnij Akcję, żeby wyjść z pakowalni.', 'Press Action to leave the Packing Room.']],
  },
};

export const localized = ([pl, en]: [string, string]) => ({ pl, en });

/** What this elf sees at the object when these elves are on the floor. */
export function expectCloseUp(
  room: Room,
  id: string,
  elf: ElfId,
  onFloor: readonly ElfId[],
  expected?: Expected,
  flags: string[] = [],
): void {
  if (!expected) throw new Error('nothing expected');
  const code = codeIn(room);
  const { objects } = roomNow(room, { movedTiles: {}, flags, seed: TEST_SEED });
  const object = objects.find((other) => other.id === id);
  const tiles = Object.fromEntries(onFloor.map((other) => [other, room.startTiles[other]]));
  expect(firstMet(object?.closeUps ?? [], finderOf({ tiles, flags }, elf))).toMatchObject({
    title: localized(expected.title),
    lines: expected.lines.map((text, i) => ({
      text: localized(text),
      crossedOut: expected.crossedOut?.includes(i) ?? false,
    })),
    digit: expected.digit ? { ...expected.digit, value: Number(code[expected.digit.place - 1]) } : null,
    helper: expected.helper ?? null,
    keypad: expected.asksForCode ? { code, flag: 'safeOpen', message: CLICK } : null,
  });
}
