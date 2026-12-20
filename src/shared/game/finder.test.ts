import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../lobby/elves';
import { createLobby, joinLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import { finderOf } from './finder';
import { gameAfterLobbyChange } from './gameState';

const startTiles: Room['startTiles'] = {
  strongman: { x: 4, y: 4 },
  handyman: { x: 6, y: 4 },
  tiny: { x: 5, y: 5 },
  uvTorch: { x: 1, y: 3 },
  runeReader: { x: 1, y: 1 },
  keenEar: { x: 6, y: 1 },
};

describe('finderOf', () => {
  it.each(ELF_IDS)('with all six on the floor gives %s only the own skill', (elf) => {
    expect(finderOf({ tiles: startTiles, flags: [] }, elf).skills).toEqual([elf]);
  });

  it('adds the skills of all elves nobody has chosen', () => {
    const { strongman, tiny } = startTiles;
    const { skills } = finderOf({ tiles: { strongman, tiny }, flags: [] }, 'tiny');
    expect([...skills].sort()).toEqual(['handyman', 'keenEar', 'runeReader', 'tiny', 'uvTorch']);
  });

  it('always has the own skill, also without a tile', () => {
    expect(finderOf({ tiles: {}, flags: [] }, 'tiny').skills).toContain('tiny');
  });

  it('has the flags of the game', () => {
    expect(finderOf({ tiles: startTiles, flags: ['lampOn'] }, 'tiny').flags).toEqual(['lampOn']);
  });

  it('adds the skill of an absent player until the return', () => {
    const room: Room = {
      id: 'test-room',
      cols: 8,
      rows: 7,
      tileWidth: 96,
      startTiles,
      objects: [],
      drawnCodes: [],
      plates: [],
      items: [],
    };
    const lobby: LobbyState = {
      ...createLobby('MRÓZ'),
      players: ELF_IDS.map((elf) => ({ id: elf, name: elf, elf, ready: true, absentSince: null })),
      started: true,
    };
    const without = markAbsent(lobby, 'strongman', 0);
    const left = gameAfterLobbyChange(gameAfterLobbyChange(null, lobby, room, 0, 0), without, room, 0, 0);
    if (left === null) throw new Error('the game has ended');
    expect([...finderOf(left, 'tiny').skills].sort()).toEqual(['strongman', 'tiny']);

    const back = joinLobby(without, { room: 'MROZ', name: '', seat: 'strongman' });
    if (!back.ok) throw new Error(`return refused: ${back.code}`);
    const again = gameAfterLobbyChange(left, back.state, room, 0, 0);
    if (again === null) throw new Error('the game has ended');
    expect(finderOf(again, 'tiny').skills).toEqual(['tiny']);
  });
});
