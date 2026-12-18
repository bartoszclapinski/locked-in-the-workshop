import { describe, expect, it } from 'vitest';
import { lobbyView } from './lobbyView';
import { applyMessage, applyStatus, initialTvModel, type TvModel } from './tvModel';

const JOIN_URL = 'http://192.168.1.20:3000/phone/?room=MROZ';

function connectedTv(names: string[], joinUrl: string | null = JOIN_URL): TvModel {
  const players = names.map((name, i) => ({ id: `p${i + 1}`, name }));
  return applyMessage(applyStatus(initialTvModel, 'connected'), {
    v: 0,
    t: 'lobbyInfo',
    room: 'MRÓZ',
    joinUrl,
    players,
  });
}

describe('lobbyView', () => {
  it('shows only that it is connecting before the first lobbyInfo', () => {
    expect(lobbyView(initialTvModel)).toEqual({
      status: 'Łączenie z serwerem…',
      joinUrl: null,
      address: '',
      notice: '',
      codeLetters: [],
      counter: '',
      tiles: [null, null, null, null, null, null],
    });
  });

  it('shows how to join an empty lobby', () => {
    expect(lobbyView(connectedTv([]))).toEqual({
      status: '',
      joinUrl: JOIN_URL,
      address: '192.168.1.20:3000',
      notice: '',
      codeLetters: ['M', 'R', 'Ó', 'Z'],
      counter: '0 / 6',
      tiles: [null, null, null, null, null, null],
    });
  });

  it('puts the players first and fills up with empty places', () => {
    const view = lobbyView(connectedTv(['Ola', 'Kuba']));
    expect(view.counter).toBe('2 / 6');
    expect(view.tiles).toEqual(['Ola', 'Kuba', null, null, null, null]);
  });

  it('asks for the Wi-Fi instead of showing an address without a network', () => {
    const view = lobbyView(connectedTv([], null));
    expect(view).toMatchObject({ joinUrl: null, address: '' });
    expect(view.notice).toContain('Wi-Fi');
  });

  it('keeps the list under the status message while disconnected', () => {
    const view = lobbyView(applyStatus(connectedTv(['Ola']), 'disconnected'));
    expect(view.status).toBe('Brak połączenia z serwerem – ponowne łączenie…');
    expect(view.tiles[0]).toBe('Ola');
    expect(view.codeLetters).toHaveLength(4);
  });
});
