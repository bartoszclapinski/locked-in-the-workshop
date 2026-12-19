import { describe, expect, it } from 'vitest';
import type { ElfId } from './elves';
import { createLobby, leaveLobby, type LobbyState } from './lobby';
import { viewForPlayer, viewForTv } from './views';

/** Players p1, p2, … with a given elf and ready state. */
function lobby(...players: [name: string, elf: ElfId | null, ready: boolean][]): LobbyState {
  return {
    ...createLobby('MRÓZ'),
    players: players.map(([name, elf, ready], i) => ({ id: `p${i + 1}`, name, elf, ready })),
  };
}

const three = lobby(['Ola', 'strongman', true], ['Kuba', null, false], ['Ala', 'tiny', false]);
const pair = lobby(['Ola', 'strongman', true], ['Kuba', 'keenEar', true]);

describe('viewForPlayer', () => {
  it('shows the whole view of a player', () => {
    expect(viewForPlayer(three, 'p3')).toEqual({
      screen: 'chooseElf',
      elf: 'tiny',
      takenElves: [{ elf: 'strongman', name: 'Ola' }],
      isHost: false,
      hostName: 'Ola',
      canStart: false,
      waitingFor: ['Kuba', 'Ala'],
    });
  });

  it('opens the choice, the waiting screen and the pad', () => {
    expect(viewForPlayer(three, 'p2').screen).toBe('chooseElf');
    expect(viewForPlayer(three, 'p1').screen).toBe('lobby');
    expect(viewForPlayer({ ...pair, started: true }, 'p1')).toMatchObject({
      screen: 'pad',
      elf: 'strongman',
      canStart: false,
    });
  });

  it('lists only the elves of the others', () => {
    expect(viewForPlayer(three, 'p1').takenElves).toEqual([{ elf: 'tiny', name: 'Ala' }]);
    expect(viewForPlayer(three, 'p2').takenElves).toEqual([
      { elf: 'strongman', name: 'Ola' },
      { elf: 'tiny', name: 'Ala' },
    ]);
  });

  it('moves the host role to the next player when the host leaves', () => {
    expect(viewForPlayer(pair, 'p1')).toMatchObject({ isHost: true, hostName: 'Ola', canStart: true });
    expect(viewForPlayer(pair, 'p2')).toMatchObject({ isHost: false, hostName: 'Ola', canStart: true });
    expect(viewForPlayer(leaveLobby(pair, 'p1'), 'p2')).toMatchObject({ isHost: true, hostName: 'Kuba' });
  });

  it('waits for nobody when the ready host is alone, but cannot start', () => {
    const alone = lobby(['Ola', 'strongman', true]);
    expect(viewForPlayer(alone, 'p1')).toMatchObject({ isHost: true, canStart: false, waitingFor: [] });
  });

  it('refuses an unknown player', () => {
    expect(() => viewForPlayer(three, 'p9')).toThrow('p9');
  });
});

describe('viewForTv', () => {
  it('lists the players with their elves in joining order', () => {
    expect(viewForTv({ ...pair, started: true })).toEqual({
      scene: 'room',
      players: [
        { id: 'p1', name: 'Ola', elf: 'strongman' },
        { id: 'p2', name: 'Kuba', elf: 'keenEar' },
      ],
    });
  });
});
