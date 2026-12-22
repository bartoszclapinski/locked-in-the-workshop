import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../shared/lobby/level';
import type { TvLobbyPlayer } from '../../shared/lobby/views';
import { lobbyView } from './lobbyView';
import { applyMessage, applyStatus, initialTvModel, type TvModel } from './tvModel';

const JOIN_URL = 'http://192.168.1.20:3000/phone/?room=MROZ';

/** Of every message. */
const NOW = 0;

function tvWith(players: TvLobbyPlayer[], canStart: boolean, joinUrl: string | null = JOIN_URL): TvModel {
  return applyMessage(
    applyStatus(initialTvModel, 'connected'),
    {
      v: 0,
      t: 'lobbyInfo',
      room: 'MRÓZ',
      joinUrl,
      players,
      hostId: players[0]?.id ?? null,
      canStart,
      level: 'normal',
    },
    NOW,
  );
}

/** Players who have only joined. */
function connectedTv(names: string[], joinUrl?: string | null): TvModel {
  const players = names.map((name, i) => ({
    id: `p${i + 1}`,
    name,
    elf: null,
    ready: false,
    connected: true,
  }));
  return tvWith(players, false, joinUrl);
}

const tile = (name: string) => ({ name, elf: null, ready: false, connected: true });

describe('lobbyView', () => {
  it('shows only that it is connecting before the first lobbyInfo', () => {
    expect(lobbyView(initialTvModel, 'pl')).toEqual({
      scene: 'lobby',
      language: 'pl',
      status: 'Łączenie z serwerem…',
      joinUrl: null,
      address: '',
      notice: '',
      codeLetters: [],
      counter: '',
      hint: '',
      level: '',
      fullScreen: '',
      musicKey: 'M: muzyka',
      musicOn: true,
      soundLine: '',
      tiles: [null, null, null, null, null, null],
    });
  });

  it('shows how to join an empty lobby', () => {
    expect(lobbyView(connectedTv([]), 'pl')).toEqual({
      scene: 'lobby',
      language: 'pl',
      status: '',
      joinUrl: JOIN_URL,
      address: '192.168.1.20:3000',
      notice: '',
      codeLetters: ['M', 'R', 'Ó', 'Z'],
      counter: '0 / 6',
      hint: 'Gdy wszyscy będą gotowi, gospodarz naciska Start na telefonie',
      level: 'Poziom: Normalny',
      fullScreen: '',
      musicKey: 'M: muzyka',
      musicOn: true,
      soundLine: '',
      tiles: [null, null, null, null, null, null],
    });
  });

  it.each([
    ['none', 'pl', '', ''],
    ['locked', 'pl', 'M: muzyka', 'Kliknij albo naciśnij klawisz, żeby włączyć dźwięk.'],
    ['locked', 'en', 'M: music', 'Click or press a key to turn on the sound.'],
    ['on', 'pl', 'M: muzyka', ''],
    ['on', 'en', 'M: music', ''],
  ] as const)('with the sound %s in %s has the key %o and the line %o', (sound, language, key, line) => {
    const view = lobbyView({ ...connectedTv([]), sound }, language);
    expect([view.musicKey, view.soundLine]).toEqual([key, line]);
  });

  it('says whether the music is on', () => {
    expect(lobbyView({ ...connectedTv([]), musicOn: false }, 'pl').musicOn).toBe(false);
  });

  it('shows the note after M instead of the line', () => {
    const model = { ...connectedTv([]), sound: 'on' as const, musicNote: { on: false, until: 2000 } };
    expect(lobbyView(model, 'pl').soundLine).toBe('Muzyka wyłączona');
    expect(lobbyView(model, 'en').soundLine).toBe('Music off');
  });

  it('puts the players first and fills up with empty places', () => {
    const view = lobbyView(connectedTv(['Ola', 'Kuba']), 'pl');
    expect(view.counter).toBe('2 / 6');
    expect(view.tiles).toEqual([tile('Ola'), tile('Kuba'), null, null, null, null]);
  });

  it('shows the elf and the ready mark of each player', () => {
    const model = tvWith(
      [
        { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, connected: true },
        { id: 'p2', name: 'Kuba', elf: 'tiny', ready: false, connected: true },
      ],
      false,
    );
    expect(lobbyView(model, 'pl').tiles.slice(0, 3)).toEqual([
      { name: 'Ola', elf: 'strongman', ready: true, connected: true },
      { name: 'Kuba', elf: 'tiny', ready: false, connected: true },
      null,
    ]);
  });

  it('says what start needs, and who presses it once everybody is ready', () => {
    const players: TvLobbyPlayer[] = [
      { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, connected: true },
      { id: 'p2', name: 'Kuba', elf: 'tiny', ready: true, connected: true },
    ];
    expect(lobbyView(tvWith(players, true), 'pl').hint).toBe('Wszyscy gotowi! Ola naciska Start');
    expect(lobbyView(tvWith(players, true), 'en').hint).toBe('Everyone is ready! Ola presses Start');
    expect(lobbyView(tvWith(players, false), 'en').hint).toBe(
      'When everyone is ready, the host presses Start on their phone',
    );
  });

  it('names the chosen level', () => {
    const model = connectedTv(['Ola']);
    const { lobby } = model;
    if (lobby === null) throw new Error('no lobby');
    const shown = (language: 'pl' | 'en'): string[] =>
      LEVELS.map((level) => lobbyView({ ...model, lobby: { ...lobby, level } }, language).level);
    expect(shown('pl')).toEqual(['Poziom: Łatwy', 'Poziom: Normalny', 'Poziom: Trudny']);
    expect(shown('en')).toEqual(['Difficulty: Easy', 'Difficulty: Normal', 'Difficulty: Hard']);
  });

  it('says which room comes next while a saved game is played on, and only the level of a new one', () => {
    const model = connectedTv(['Ola']);
    const { lobby } = model;
    if (lobby === null) throw new Error('no lobby');
    const nextRoom = { pl: 'Kotłownia', en: 'Boiler Room' };
    const shown = (playOn: boolean, language: 'pl' | 'en'): string =>
      lobbyView({ ...model, lobby: { ...lobby, savedGame: { nextRoom, playOn } } }, language).level;
    expect(shown(true, 'pl')).toBe('Dalej: Kotłownia · Normalny');
    expect(shown(true, 'en')).toBe('Next: Boiler Room · Normal');
    expect(shown(false, 'pl')).toBe('Poziom: Normalny');
    expect(shown(false, 'en')).toBe('Difficulty: Normal');
  });

  it('shows an absent player without a ready mark and names the connected host', () => {
    const players: TvLobbyPlayer[] = [
      { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, connected: false },
      { id: 'p2', name: 'Kuba', elf: 'tiny', ready: true, connected: true },
    ];
    const model = tvWith(players, true);
    const { lobby } = model;
    if (lobby === null) throw new Error('no lobby');
    const hostIs = (hostId: string | null): TvModel => ({ ...model, lobby: { ...lobby, hostId } });
    const view = lobbyView(hostIs('p2'), 'pl');
    expect(view.tiles.slice(0, 2)).toEqual([
      { name: 'Ola', elf: 'strongman', ready: false, connected: false },
      { name: 'Kuba', elf: 'tiny', ready: true, connected: true },
    ]);
    expect(view.hint).toBe('Wszyscy gotowi! Kuba naciska Start');
    // Everybody is ready, but nobody is connected.
    expect(lobbyView(hostIs(null), 'pl').hint).toBe(
      'Gdy wszyscy będą gotowi, gospodarz naciska Start na telefonie',
    );
  });

  it('asks for the Wi-Fi instead of showing an address without a network', () => {
    const view = lobbyView(connectedTv([], null), 'pl');
    expect(view).toMatchObject({ joinUrl: null, address: '' });
    expect(view.notice).toContain('Wi-Fi');
  });

  it('reminds of F11 only while the browser is not in full screen', () => {
    const withNetwork = connectedTv(['Ola']);
    const { lobby } = withNetwork;
    if (lobby === null) throw new Error('no lobby');
    const savedGame = { nextRoom: { pl: 'Kotłownia', en: 'Boiler Room' }, playOn: true };
    const saved: TvModel = { ...withNetwork, lobby: { ...lobby, savedGame } };
    for (const model of [initialTvModel, withNetwork, connectedTv([], null), saved]) {
      const reminding = { ...model, remindsOfFullScreen: true };
      expect(lobbyView(reminding, 'pl').fullScreen).toBe('Pełny ekran: klawisz F11');
      expect(lobbyView(reminding, 'en').fullScreen).toBe('Full screen: the F11 key');
      expect(lobbyView(model, 'pl').fullScreen).toBe('');
    }
  });

  it('keeps the list under the status message while disconnected', () => {
    const view = lobbyView(applyStatus(connectedTv(['Ola']), 'disconnected'), 'pl');
    expect(view.status).toBe('Brak połączenia z serwerem – ponowne łączenie…');
    expect(view.tiles[0]).toEqual(tile('Ola'));
    expect(view.codeLetters).toHaveLength(4);
  });

  it('shows the statuses and the Wi-Fi request in English', () => {
    expect(lobbyView(initialTvModel, 'en').status).toBe('Connecting to the server…');
    expect(lobbyView(applyStatus(connectedTv([]), 'disconnected'), 'en').status).toBe(
      'No connection to the server – reconnecting…',
    );
    expect(lobbyView(connectedTv([], null), 'en').notice).toBe(
      'Connect the laptop to the home Wi-Fi and start the game again.',
    );
  });

  it('changes only the language of a connected lobby', () => {
    const model = connectedTv(['Ola', 'Kuba']);
    const { hint, level, musicKey } = lobbyView(model, 'en');
    expect(musicKey).toBe('M: music');
    expect(lobbyView(model, 'en')).toEqual({
      ...lobbyView(model, 'pl'),
      language: 'en',
      hint,
      level,
      musicKey,
    });
  });
});
