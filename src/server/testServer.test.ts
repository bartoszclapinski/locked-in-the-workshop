import { describe, expect, it } from 'vitest';
import { allTiles } from '../shared/game/testFloor';
import { Play } from '../shared/game/testPlay';
import { ELF_IDS } from '../shared/lobby/elves';
import { LEVELS } from '../shared/lobby/level';
import { roomNow } from '../shared/rooms/placedRoom';
import { loadAdventures } from './adventureFile';
import { familyFrom } from './testServer';

describe.each(LEVELS)('familyFrom on %s', (level) => {
  const real = loadAdventures()[level];
  const { rooms, floors } = familyFrom('boiler-room')[level];

  it('has the floors, the names and the order of the family, and its real rooms from the given one on', () => {
    expect(floors).toEqual(real.floors);
    expect(rooms.map(({ id }) => id)).toEqual(real.rooms.map(({ id }) => id));
    expect(rooms.slice(3)).toEqual(real.rooms.slice(3));
    expect(rooms[3]?.id).toBe('boiler-room');
  });

  it('has quick rooms before it, of the same size, which one Action completes from every tile', () => {
    for (const [i, room] of rooms.slice(0, 3).entries()) {
      const { cols, rows, tileWidth, startTiles } = real.rooms[i] ?? real.rooms[0];
      expect(room).toMatchObject({ cols, rows, tileWidth, startTiles });
      const tiles = allTiles(roomNow(room, { movedTiles: {}, flags: [], seed: 0 }));
      expect(tiles).toHaveLength(cols * rows);
      for (const tile of tiles) {
        const play = new Play(room, ELF_IDS);
        play.game = { ...play.game, tiles: { ...play.game.tiles, tiny: tile } };
        play.act('tiny', { t: 'action' });
        expect(play.game.completed).not.toBeNull();
      }
    }
  });

  it('refuses a room that is not on the list', () => {
    expect(() => familyFrom('cellar')).toThrow('no room cellar in the adventure');
  });
});
