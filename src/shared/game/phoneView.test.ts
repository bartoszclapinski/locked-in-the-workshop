import { describe, expect, it } from 'vitest';
import { createLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import { viewForPlayer } from '../lobby/views';
import { parseRoom } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { viewForPhone } from './phoneView';

const lobby: LobbyState = {
  ...createLobby('MRÓZ'),
  players: [
    { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, absentSince: null },
    { id: 'p2', name: 'Kuba', elf: 'tiny', ready: true, absentSince: null },
  ],
  started: true,
};

const tableName = { pl: 'Stół', en: 'Table' };
const note = {
  title: { pl: 'Kartka', en: 'Note' },
  lines: [{ text: { pl: 'Kod zaczyna się od:', en: 'The code starts with:' }, crossedOut: false }],
  digit: { value: 4, place: 1, of: 4 },
};
const lampName = { pl: 'Lampa', en: 'Lamp' };
const line = (pl: string, en: string) => ({ text: { pl, en }, crossedOut: false });
const dark = { title: lampName, lines: [line('Ciemno.', 'It is dark.')] };
const bright = { title: lampName, lines: [line('Świeci!', 'It shines!')] };
const onlyTiny = { title: lampName, lines: [line('Pomoże Mały.', 'Tiny can help.')], helper: 'tiny' };

const room = parseRoom('test-room', {
  cols: 8,
  rows: 7,
  tileWidth: 96,
  startTiles: {
    strongman: { x: 4, y: 4 },
    handyman: { x: 6, y: 4 },
    tiny: { x: 5, y: 5 },
    uvTorch: { x: 1, y: 3 },
    runeReader: { x: 1, y: 1 },
    keenEar: { x: 6, y: 1 },
  },
  objects: [
    {
      id: 'desk',
      look: 'table',
      tiles: [{ x: 2, y: 2 }],
      blocks: true,
      name: tableName,
      closeUps: [{ conditions: [], ...note }],
    },
    {
      id: 'lamp',
      look: 'safe',
      tiles: [{ x: 7, y: 6 }],
      blocks: true,
      rules: [{ conditions: [], effects: [{ type: 'setFlag', flag: 'lampOn' }] }],
      name: lampName,
      closeUps: [
        { conditions: [{ type: 'flag', flag: 'lampOn' }], ...bright },
        { conditions: [{ type: 'skill', elf: 'tiny' }], ...dark },
        { conditions: [], ...onlyTiny },
      ],
    },
  ],
});

const toast = { number: 2, text: { pl: 'Zamknięte.', en: 'Locked.' } };
/** p1 is next to the desk, p2 next to the lamp. */
const game: GameState = {
  roomId: 'test-room',
  startedAt: 0,
  completed: null,
  wrongCodes: {},
  tiles: { strongman: { x: 2, y: 1 }, tiny: { x: 7, y: 5 } },
  absentTiles: {},
  movedTiles: {},
  flags: [],
  toasts: { p1: toast },
  inspecting: {},
};
const NOTHING = { toast: null, nearby: null, closeUp: null };

describe('viewForPhone', () => {
  it('is the view of the lobby with nothing more away from everything', () => {
    const away = { ...game, tiles: { strongman: { x: 4, y: 4 } } };
    expect(viewForPhone(away, lobby, 'p2', room)).toEqual({ ...viewForPlayer(lobby, 'p2'), ...NOTHING });
    expect(viewForPhone(away, lobby, 'p1', room)).toEqual({
      ...viewForPlayer(lobby, 'p1'),
      ...NOTHING,
      toast,
    });
  });

  it('names only the object next to the own elf, without what is on it', () => {
    const view = viewForPhone(game, lobby, 'p1', room);
    expect(view).toEqual({ ...viewForPlayer(lobby, 'p1'), toast, nearby: tableName, closeUp: null });
    const sent = JSON.stringify(view);
    for (const secret of ['Kartka', 'Note', 'Kod zaczyna', 'The code', 'digit', '"value":4']) {
      expect(sent).not.toContain(secret);
    }
  });

  it('names a moved object where it is now', () => {
    const nearbyAt = (tile: { x: number; y: number }) =>
      viewForPhone(
        { ...game, tiles: { strongman: tile }, movedTiles: { desk: { x: 4, y: 3 } } },
        lobby,
        'p1',
        room,
      ).nearby;
    expect(nearbyAt({ x: 4, y: 4 })).toEqual(tableName);
    expect(nearbyAt({ x: 2, y: 1 })).toBeNull();
  });

  it('has the open close-up of this player, and not its conditions', () => {
    expect(viewForPhone({ ...game, inspecting: { p1: 'desk' } }, lobby, 'p1', room)).toEqual({
      ...viewForPlayer(lobby, 'p1'),
      toast,
      nearby: tableName,
      closeUp: { look: 'table', ...note, helper: null },
    });
  });

  it('never has the message or the close-up of another player', () => {
    const view = viewForPhone({ ...game, inspecting: { p1: 'desk' } }, lobby, 'p2', room);
    expect(view).toEqual({ ...viewForPlayer(lobby, 'p2'), toast: null, nearby: lampName, closeUp: null });
  });

  it('shows the first close-up that fits the elf and the flags now', () => {
    const tiles = { strongman: { x: 6, y: 6 }, tiny: { x: 7, y: 5 } };
    const looking: GameState = { ...game, tiles, inspecting: { p1: 'lamp', p2: 'lamp' } };
    const shown = (state: GameState, id: string) => viewForPhone(state, lobby, id, room).closeUp;
    const look = { look: 'safe', digit: null };
    expect(shown(looking, 'p1')).toEqual({ ...look, ...onlyTiny });
    expect(shown(looking, 'p2')).toEqual({ ...look, ...dark, helper: null });
    const lit = { ...looking, flags: ['lampOn'] };
    expect(shown(lit, 'p1')).toEqual({ ...look, ...bright, helper: null });
    expect(shown(lit, 'p2')).toEqual({ ...look, ...bright, helper: null });
  });

  it('changes an open "not for you" while the elf with the skill is away', () => {
    const tiles = { strongman: { x: 6, y: 6 }, tiny: { x: 7, y: 5 } };
    const looking: GameState = { ...game, tiles, inspecting: { p1: 'lamp' } };
    const look = { look: 'safe', digit: null };
    expect(viewForPhone(looking, lobby, 'p1', room).closeUp).toEqual({ ...look, ...onlyTiny });

    const without = markAbsent(lobby, 'p2', 0);
    const left = gameAfterLobbyChange(looking, without, room, 0);
    expect(viewForPhone(left, without, 'p1', room).closeUp).toEqual({ ...look, ...dark, helper: null });

    const back = gameAfterLobbyChange(left, lobby, room, 0);
    expect(viewForPhone(back, lobby, 'p1', room).closeUp).toEqual({ ...look, ...onlyTiny });
  });

  it('has nothing private for an absent player', () => {
    const changed = markAbsent(lobby, 'p1', 0);
    const after = gameAfterLobbyChange({ ...game, inspecting: { p1: 'desk' } }, changed, room, 0);
    expect(viewForPhone(after, changed, 'p1', room)).toMatchObject(NOTHING);
  });

  it('has nothing private before Start', () => {
    expect(viewForPhone(null, { ...lobby, started: false }, 'p1', room)).toMatchObject(NOTHING);
  });
});
