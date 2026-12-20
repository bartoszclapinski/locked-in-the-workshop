import { describe, expect, it } from 'vitest';
import { createLobby, markAbsent, type LobbyState } from '../lobby/lobby';
import type { Adventure } from '../rooms/adventure';
import { parseRoom, type Room } from '../rooms/room';
import { gameAfterLobbyChange, type GameState } from './gameState';
import { viewForMap } from './tvMap';

const corner = { x: 0, y: 0 };
const room = (id: string): Room =>
  parseRoom(id, {
    ...{ cols: 8, rows: 6, tileWidth: 72 },
    startTiles: {
      ...{ strongman: corner, tiny: { x: 1, y: 0 }, handyman: { x: 2, y: 0 } },
      ...{ uvTorch: { x: 3, y: 0 }, runeReader: { x: 4, y: 0 }, keenEar: { x: 5, y: 0 } },
    },
    objects: [],
  });
const [first, second, third] = [room('secret-a'), room('secret-b'), room('secret-c')];
const names = {
  down: { pl: 'Na dole', en: 'Downstairs' },
  up: { pl: 'Na górze', en: 'Upstairs' },
  cellar: { pl: 'Piwnica', en: 'Cellar' },
  hall: { pl: 'Korytarz', en: 'Hall' },
  attic: { pl: 'Strych', en: 'Attic' },
};
const adventure: Adventure = {
  rooms: [first, second, third],
  floors: [
    {
      name: names.down,
      rooms: [
        { id: first.id, name: names.cellar },
        { id: second.id, name: names.hall },
      ],
    },
    { name: names.up, rooms: [{ id: third.id, name: names.attic }] },
  ],
};
const lobby: LobbyState = {
  ...createLobby('MRÓZ'),
  players: [
    { id: 'p2', name: 'Kuba', elf: 'tiny', ready: true, absentSince: null },
    { id: 'p3', name: 'Ola', elf: 'strongman', ready: true, absentSince: null },
  ],
  started: true,
};

function walkingFrom(finished: Room, players = lobby): GameState {
  const game = gameAfterLobbyChange(null, players, finished, 0, 0);
  if (game === null) throw new Error('the game has not started');
  const title = { pl: 'Tajny tytuł', en: 'Secret title' };
  return { ...game, completed: { durationMs: 5000, title, walkingSince: 9000 } };
}

const FLOORS = [
  { name: names.down, rooms: [names.cellar, names.hall] },
  { name: names.up, rooms: [names.attic] },
];

describe('viewForMap', () => {
  it('has the floors with the names of their rooms, the next room and the elves, and nothing else', () => {
    expect(viewForMap(walkingFrom(first), lobby, adventure)).toEqual({
      scene: 'map',
      floors: FLOORS,
      next: 1,
      players: [
        { elf: 'tiny', connected: true },
        { elf: 'strongman', connected: true },
      ],
    });
  });

  it('counts the next room through all floors', () => {
    expect(viewForMap(walkingFrom(second), lobby, adventure)).toMatchObject({ floors: FLOORS, next: 2 });
  });

  it('keeps a napping player in their place', () => {
    const without = markAbsent(lobby, 'p2', 0);
    expect(viewForMap(walkingFrom(first, without), without, adventure).players).toEqual([
      { elf: 'tiny', connected: false },
      { elf: 'strongman', connected: true },
    ]);
  });

  it('has no id, no title and no name of a player', () => {
    const sent = JSON.stringify(viewForMap(walkingFrom(first), lobby, adventure));
    for (const secret of ['secret', 'Tajny', 'Secret', 'Kuba', 'p2']) expect(sent).not.toContain(secret);
  });
});
