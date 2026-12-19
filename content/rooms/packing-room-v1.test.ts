import { describe, expect, it } from 'vitest';
import { loadRoom } from '../../src/server/roomFile';
import { gameAfterLobbyChange, type GameState } from '../../src/shared/game/gameState';
import { reduceGame, type GameAction } from '../../src/shared/game/reduceGame';
import type { Direction } from '../../src/shared/grid/direction';
import { ELF_IDS, type ElfId } from '../../src/shared/lobby/elves';
import { createLobby, type LobbyState } from '../../src/shared/lobby/lobby';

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

  it('has nothing to do in the middle of the floor', () => {
    const { walk, act } = play('strongman', 'tiny');
    walk('strongman', 'ne');
    expect(act('strongman')).toBe('nothingHere');
  });
});
