import { describe, expect, it } from 'vitest';
import type { ElfId } from './elves';
import { createLobby, leaveLobby, markAbsent, type LobbyState, type SavedGameOffer } from './lobby';
import { lobbyForTv, viewForPlayer } from './views';

/** Players p1, p2, … with a given elf and ready state. */
function lobby(...players: [name: string, elf: ElfId | null, ready: boolean][]): LobbyState {
  return {
    ...createLobby('MRÓZ'),
    players: players.map(([name, elf, ready], i) => ({
      id: `p${i + 1}`,
      name,
      elf,
      ready,
      absentSince: null,
    })),
  };
}

const three = lobby(['Ola', 'strongman', true], ['Kuba', null, false], ['Ala', 'tiny', false]);
const pair = lobby(['Ola', 'strongman', true], ['Kuba', 'keenEar', true]);

describe('a saved game', () => {
  const nextRoom = { pl: 'Kotłownia', en: 'Boiler Room' };
  const offer: SavedGameOffer = { nextRoom, level: 'hard', playOn: true };

  it.each([true, false])(
    'is for the tv and every phone only the next room and the choice (%j), and the level is the chosen one',
    (playOn) => {
      const state: LobbyState = { ...three, level: 'easy', savedGame: { ...offer, playOn } };
      const views = [lobbyForTv(state), ...['p1', 'p2', 'p3'].map((id) => viewForPlayer(state, id))];
      for (const view of views) {
        expect(view).toMatchObject({ level: 'easy' });
        expect(view.savedGame).toEqual({ nextRoom, playOn });
      }
    },
  );

  it('is left out when there is none, and on the phones after Start', () => {
    expect(lobbyForTv(pair)).not.toHaveProperty('savedGame');
    expect(viewForPlayer(pair, 'p1')).not.toHaveProperty('savedGame');
    expect(viewForPlayer({ ...pair, savedGame: offer, started: true }, 'p1')).not.toHaveProperty('savedGame');
  });
});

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
      level: 'normal',
    });
  });

  it('has the chosen level for the host and for the others, also after Start', () => {
    for (const state of [pair, { ...pair, started: true }]) {
      for (const id of ['p1', 'p2']) {
        expect(viewForPlayer({ ...state, level: 'hard' }, id).level).toBe('hard');
      }
    }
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

  it('still waits for an absent player and keeps their elf', () => {
    const view = viewForPlayer(markAbsent(three, 'p3', 0), 'p2');
    expect(view).toMatchObject({ waitingFor: ['Kuba', 'Ala'], canStart: false });
    expect(view.takenElves).toContainEqual({ elf: 'tiny', name: 'Ala' });
  });

  it('names a connected host', () => {
    expect(viewForPlayer(markAbsent(pair, 'p1', 0), 'p2')).toMatchObject({
      isHost: true,
      hostName: 'Kuba',
      canStart: true,
    });
  });

  it('waits for nobody when the ready host is alone, but cannot start', () => {
    const alone = lobby(['Ola', 'strongman', true]);
    expect(viewForPlayer(alone, 'p1')).toMatchObject({ isHost: true, canStart: false, waitingFor: [] });
  });

  it('refuses an unknown player', () => {
    expect(() => viewForPlayer(three, 'p9')).toThrow('p9');
  });
});

describe('lobbyForTv', () => {
  it('has only the chosen fields of the players, also when the state has more', () => {
    const players = three.players.map((player) => ({ ...player, secret: 'x' }));
    expect(lobbyForTv({ ...three, players })).toEqual({
      room: 'MRÓZ',
      players: [
        { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, connected: true },
        { id: 'p2', name: 'Kuba', elf: null, ready: false, connected: true },
        { id: 'p3', name: 'Ala', elf: 'tiny', ready: false, connected: true },
      ],
      hostId: 'p1',
      canStart: false,
      level: 'normal',
    });
    expect(lobbyForTv(pair).canStart).toBe(true);
    expect(lobbyForTv({ ...pair, level: 'easy' }).level).toBe('easy');
  });

  it('keeps an absent player in their place and names a connected host', () => {
    const { players, hostId } = lobbyForTv(markAbsent(pair, 'p1', 5000));
    expect(players).toEqual([
      { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, connected: false },
      { id: 'p2', name: 'Kuba', elf: 'keenEar', ready: true, connected: true },
    ]);
    expect(hostId).toBe('p2');
  });

  it('has no host in an empty lobby', () => {
    expect(lobbyForTv(createLobby('MRÓZ'))).toEqual({
      room: 'MRÓZ',
      players: [],
      hostId: null,
      canStart: false,
      level: 'normal',
    });
  });
});
