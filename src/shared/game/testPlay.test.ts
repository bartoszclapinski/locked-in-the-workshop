import { describe, expect, it } from 'vitest';
import { parseRoom } from '../rooms/room';
import { DOUBLE_TAP_MS } from './doubleTap';
import { ROOM_DATA } from './testItemRoom';
import { Play } from './testPlay';

describe('a game played in a test', () => {
  const room = parseRoom('test', ROOM_DATA);

  it('is played by the given elves with the given seed', () => {
    const play = new Play(room, ['tiny', 'keenEar'], 7);
    expect(Object.keys(play.game.tiles)).toEqual(['tiny', 'keenEar']);
    expect(play.game.seed).toBe(7);
    expect(Object.keys(new Play(room, 3).game.tiles)).toEqual(['strongman', 'handyman', 'tiny']);
    expect(new Play(room, 2).game.seed).toBe(0);
  });

  it('lets the item of a lost player fall, and the elf leaves the floor', () => {
    const play = new Play(room, ['tiny', 'keenEar']);
    const [item] = room.items;
    if (!item) throw new Error('no item');
    play.walk('tiny', item.tile);
    play.act('tiny', { t: 'action' });
    expect(play.game.items[item.id]).toEqual({ elf: 'tiny' });
    play.lose('tiny');
    expect(play.game.items[item.id]).toEqual({ tile: item.tile });
    expect(Object.keys(play.game.tiles)).toEqual(['keenEar']);
    expect(() => play.act('tiny', { t: 'action' })).toThrow('refused');
  });

  it('waits before a press only for what is missing to the pause of the same player', () => {
    const play = new Play(room, ['tiny', 'keenEar']);
    play.press('tiny');
    expect(play.now).toBe(0);
    play.wait(200);
    play.press('keenEar');
    expect(play.now).toBe(200);
    play.press('tiny');
    expect(play.now).toBe(DOUBLE_TAP_MS);
    play.press('keenEar');
    expect(play.now).toBe(200 + DOUBLE_TAP_MS);
    play.wait(DOUBLE_TAP_MS);
    play.press('keenEar');
    expect(play.now).toBe(200 + 2 * DOUBLE_TAP_MS);
    expect(play.game.toasts.keenEar?.number).toBe(3);
  });

  it('tells a deliberate press from a double tap', () => {
    const play = new Play(room, ['tiny', 'keenEar']);
    expect(() => play.tapAgain('tiny')).toThrow('no double tap');
    play.press('tiny');
    const once = play.game;
    expect(() => play.act('tiny', { t: 'action' })).toThrow('is a double tap');
    play.tapAgain('tiny');
    expect(play.game).toBe(once);
    play.wait(DOUBLE_TAP_MS);
    expect(() => play.tapAgain('tiny')).toThrow('no double tap');
  });
});
