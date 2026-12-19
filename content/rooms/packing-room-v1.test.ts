import { describe, expect, it } from 'vitest';
import { loadRoom } from '../../src/server/roomFile';
import { finderOf } from '../../src/shared/game/finder';
import { gameAfterLobbyChange, type GameState } from '../../src/shared/game/gameState';
import { reduceGame, type GameAction } from '../../src/shared/game/reduceGame';
import type { Direction } from '../../src/shared/grid/direction';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { createLobby, type LobbyState } from '../../src/shared/lobby/lobby';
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
  const first = gameAfterLobbyChange(null, lobby, room);
  if (first === null) throw new Error('the game has not started');
  let game: GameState = first;
  const take = (elf: ElfId, action: GameAction): void => {
    const result = reduceGame(game, lobby, elf, action, room);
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

describe('the packing room', () => {
  it('tells the Strongman that the crate can be moved later', () => {
    const { act } = play('strongman', 'tiny');
    expect(act('strongman')).toEqual({
      pl: 'Dasz radę ją przesunąć, ale jeszcze nie teraz.',
      en: 'You can move it, but not just yet.',
    });
  });

  it.each(ELF_IDS.filter((elf) => elf !== 'strongman'))('sends %s at the crate to the Strongman', (elf) => {
    const { walk, act } = play(elf, 'strongman');
    walk(elf, ...WAY_TO_THE_CRATE[elf]);
    expect(act(elf)).toEqual({
      pl: 'Ani drgnie. Potrzebny Siłacz.',
      en: "It won't budge. You need the Strongman.",
    });
  });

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

interface Expected {
  title: [pl: string, en: string];
  lines: [pl: string, en: string][];
  crossedOut?: number[];
  digit?: { value: number; place: number; of: number };
  helper?: ElfId;
}

/** The table of spec 009: what `special` sees and what everybody else sees. */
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
        [
          'Znasz te znaki, ale jeszcze nie teraz je przeczytasz.',
          'You know these signs, but you cannot read them just yet.',
        ],
      ],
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
      title: ['Duży prezent', 'Large present'],
      lines: [
        [
          'Na kokardzie coś jest. Twoja latarka to pokaże, ale jeszcze nie teraz.',
          'There is something on the bow. Your torch will show it, but not just yet.',
        ],
      ],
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
      lines: [['Dla ciebie to nie problem, ale jeszcze nie teraz.', 'No problem for you, but not just yet.']],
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
      const expected = entry?.special === elf ? entry.forSpecial : entry?.others;
      if (!expected) throw new Error('nothing expected');
      const object = room.objects.find((other) => other.id === id);
      expect(
        firstMet(object?.closeUps ?? [], finderOf({ tiles: room.startTiles, flags: [] }, elf)),
      ).toMatchObject({
        title: localized(expected.title),
        lines: expected.lines.map((text, i) => ({
          text: localized(text),
          crossedOut: expected.crossedOut?.includes(i) ?? false,
        })),
        digit: expected.digit ?? null,
        helper: expected.helper ?? null,
      });
    },
  );
});
