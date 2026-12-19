import { describe, expect, it } from 'vitest';
import { loadRoom } from '../../src/server/roomFile';
import { gameAfterLobbyChange, type GameState } from '../../src/shared/game/gameState';
import { viewForPhone } from '../../src/shared/game/phoneView';
import { reduceGame } from '../../src/shared/game/reduceGame';
import type { Direction } from '../../src/shared/grid/direction';
import type { Tile } from '../../src/shared/grid/tile';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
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
  playing,
} from './testPackingRoom';

// The playthrough on Normal, from Start to the open door.

const room = loadRoom('packing-room-v1');
const CODE = codeIn(room);
/** The digit at this place, as `digit` gives it. */
const at = (place: number): string => `${CODE[place - 1]} at ${place}`;

const WAY_TO_THE_CRATE: Record<ElfId, Direction[]> = {
  strongman: [],
  tiny: [],
  // From the left and from below, because the Strongman and Tiny stand at the other sides.
  handyman: ['sw', 'sw', 'nw', 'nw'],
  uvTorch: ['sw', 'sw', 'se', 'se'],
  runeReader: ['sw', 'sw', 'sw', 'sw', 'se', 'se'],
  keenEar: ['se', 'sw', 'sw', 'sw', 'sw', 'sw', 'nw', 'nw', 'nw'],
};
const LOCKED = { pl: 'Zamknięte na klucz.', en: 'The door is locked.' };

describe('the packing room', () => {
  it('lets the Strongman push the crate until there is no room behind it', () => {
    const { walk, act, crate } = play(room, 'strongman', 'tiny');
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
    const { walk, act, crate } = play(room, elf, 'strongman');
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
      const { walk, act, crate } = play(room, elf, elf === 'handyman' ? 'keenEar' : 'handyman');
      walk(elf, ...WAY_TO_THE_CRATE[elf]);
      expect(act(elf)).toEqual(MOVED);
      expect(crate()).not.toEqual([{ x: 4, y: 5 }]);
    },
  );

  it('has a locked door, which does not end the game', () => {
    const { walk, act, nearby, ending } = play(room, 'strongman', 'keenEar');
    expect(walk('strongman', 'ne', 'ne', 'ne', 'se', 'ne')).toEqual({ x: 5, y: 0 });
    expect(nearby('strongman')).toBe('Exit door');
    expect(act('strongman')).toEqual(LOCKED);
    expect(ending()).toBeNull();
  });

  it('has the safe before the door until it is open, and after it later', () => {
    const { walk, look, inspect, type, act, nearby, ending } = play(room, 'strongman', 'keenEar');
    // Strongman on the tile of both, the Keen Ear on the other side of the safe.
    walk('strongman', 'ne', 'ne', 'ne', 'se', 'ne', 'se');
    expect(walk('keenEar', 'se')).toEqual({ x: 7, y: 1 });
    for (const elf of ['strongman', 'keenEar'] as const) {
      expect(nearby(elf)).toBe('Safe');
      expect(look(elf)).toMatchObject({ look: 'safe', keypad: { length: 4, wrongCodes: 0 } });
    }
    expect(type('strongman', '4791')).toBeUndefined();
    expect(type('strongman', CODE)).toEqual(CLICK);

    expect(nearby('strongman')).toBe('Exit door');
    expect(nearby('keenEar')).toBe('Safe');
    // Away and back, because the close-up of the safe is still open.
    walk('strongman', 'nw', 'se');
    expect(inspect('strongman')).toBe('door');
    expect(look('keenEar')).toMatchObject({ look: 'safe', open: true, keypad: null });
    expect(ending()).toBeNull();
    act('strongman');
    expect(ending()).toEqual(ENDING);
  });

  it('has a note on the table, two steps from the Strongman', () => {
    const { walk, inspect } = play(room, 'strongman', 'tiny');
    expect(walk('strongman', 'ne', 'ne')).toEqual({ x: 4, y: 2 });
    expect(inspect('strongman')).toBe('table');
  });

  it('has nothing to do in the middle of the floor', () => {
    const { walk, act } = play(room, 'strongman', 'tiny');
    walk('strongman', 'ne');
    expect(act('strongman')).toBe('nothingHere');
  });
});

describe('the whole room', () => {
  it('is completed by the six elves, each with the own skill', () => {
    const { walk, act, digit, crate, look, type, ending } = play(room, ...ELF_IDS);
    expect(act('strongman')).toEqual(MOVED);
    expect(crate()).toEqual([{ x: 4, y: 6 }]);
    const fourth = digit('tiny');
    expect(fourth).toBe(at(4));
    expect(walk('runeReader', 'sw', 'nw')).toEqual({ x: 0, y: 2 });
    const second = digit('runeReader');
    expect(second).toBe(at(2));
    expect(walk('uvTorch', 'sw')).toEqual({ x: 1, y: 4 });
    const third = digit('uvTorch');
    expect(third).toBe(at(3));
    expect(walk('strongman', 'ne', 'ne')).toEqual({ x: 4, y: 2 });
    const first = digit('strongman');
    expect(first).toBe(at(1));

    expect(walk('keenEar', 'ne')).toEqual({ x: 6, y: 0 });
    expect(look('keenEar')?.keypad?.length).toBe(4);
    expect(type('keenEar', codeOf(first, second, third, fourth))).toEqual(CLICK);
    expect(ending()).toBeNull();
    act('keenEar');
    expect(ending()).toEqual(ENDING);
  });

  it('is completed by the Handyman and the Keen Ear alone', () => {
    const { walk, act, digit, crate, look, type, ending } = play(room, 'handyman', 'keenEar');
    expect(walk('handyman', 'nw', 'nw')).toEqual({ x: 4, y: 4 });
    expect(act('handyman')).toEqual(MOVED);
    expect(crate()).toEqual([{ x: 4, y: 6 }]);
    const fourth = digit('handyman');
    expect(fourth).toBe(at(4));
    expect(walk('handyman', 'ne', 'nw', 'nw', 'nw', 'nw')).toEqual({ x: 0, y: 3 });
    const second = digit('handyman');
    expect(second).toBe(at(2));
    expect(walk('handyman', 'sw', 'se')).toEqual({ x: 1, y: 4 });
    const third = digit('handyman');
    expect(third).toBe(at(3));
    expect(walk('keenEar', 'nw')).toEqual({ x: 5, y: 1 });
    const first = digit('keenEar');
    expect(first).toBe(at(1));

    expect(walk('keenEar', 'se', 'ne')).toEqual({ x: 6, y: 0 });
    expect(look('keenEar')?.keypad?.length).toBe(4);
    expect(type('keenEar', codeOf(first, second, third, fourth))).toEqual(CLICK);
    // One tile to the side, still at the door.
    expect(walk('keenEar', 'nw')).toEqual({ x: 5, y: 0 });
    act('keenEar');
    expect(ending()).toEqual(ENDING);
  });
});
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
      expectCloseUp(room, id, elf, ELF_IDS, entry?.special === elf ? entry.forSpecial : entry?.others);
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
    expectCloseUp(room, id, elf, onFloor, CLOSE_UPS[id]?.forSpecial);
  });

  it.each(Object.keys(OPEN).flatMap((id) => ELF_IDS.map((elf): [string, ElfId] => [id, elf])))(
    'at the open object %s are the same for %s',
    (id, elf) => {
      expectCloseUp(room, id, elf, ELF_IDS, OPEN[id], ['safeOpen']);
    },
  );

  it('of the shaft and its name are on no phone while the crate is on it', () => {
    const lobby = playing(...ELF_IDS);
    const first = gameAfterLobbyChange(null, lobby, room, 0, TEST_SEED);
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
          for (const text of [...texts, `"value":${CODE[3]}`]) expect(sent).not.toContain(text);
        }
      }
    }
  });
});
