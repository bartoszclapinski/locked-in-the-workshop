import { describe, expect, it } from 'vitest';
import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { Level } from '../lobby/level';
import { DOUBLE_TAP_MS } from './doubleTap';
import { withoutPrivate } from './gameState';
import { isDark, isInLight, isWithin, lightOf } from './light';
import { viewForPhone, type PhoneView } from './phoneView';
import { AT, LANTERN_TILE, darkRoom } from './testDarkRoom';
import { both } from './testItemRoom';
import { Play } from './testPlay';
import { TEST_ROOM_INFO } from './testTvInfo';
import { viewForTv } from './tvView';

/** Drawn by hand: `#` is lit, `o` is the lantern. */
const LIT: Record<string, { level: Level; radius: number; around: string[] }> = {
  '2 tiles': { level: 'hard', radius: 2, around: ['..#..', '.###.', '##o##', '.###.', '..#..'] },
  '2.5 tiles': { level: 'normal', radius: 2.5, around: ['.###.', '#####', '##o##', '#####', '.###.'] },
  '3 tiles': {
    level: 'easy',
    radius: 3,
    around: ['...#...', '.#####.', '.#####.', '###o###', '.#####.', '.#####.', '...#...'],
  },
};
const litAround = (around: readonly string[], { x, y }: Tile): string[] => {
  const half = (around.length - 1) / 2;
  return around.flatMap((row, j) =>
    [...row].flatMap((sign, i) => (sign === '.' ? [] : [`${x + i - half},${y + j - half}`])),
  );
};

const tilesOf = ({ room }: Play): Tile[] =>
  Array.from({ length: room.cols * room.rows }, (_, i) => ({
    x: i % room.cols,
    y: Math.floor(i / room.cols),
  }));
const litTiles = (play: Play): string[] =>
  tilesOf(play)
    .filter((tile) => isInLight(play.game, play.room, tile))
    .map(({ x, y }) => `${x},${y}`);
const inRoom = (names: string[], { room }: Play): string[] =>
  tilesOf({ room } as Play)
    .map(({ x, y }) => `${x},${y}`)
    .filter((name) => names.includes(name));

const newPlay = (level?: Level) => new Play(darkRoom(level), ['tiny', 'strongman', 'handyman']);
const viewOf = ({ game, lobby, room }: Play, elf: ElfId = 'tiny'): PhoneView =>
  viewForPhone(game, lobby, elf, room);
const pressAction = (play: Play, elf: ElfId = 'tiny'): void => {
  play.wait(1000);
  play.press(elf);
};
/** The lantern in the hands of the elf, who then walks to the tile. */
function carryTo(play: Play, elf: ElfId, to: Tile): void {
  play.walk(elf, LANTERN_TILE);
  pressAction(play, elf);
  play.walk(elf, to);
}
/** Everything but the message and the time of the last Action. */
const withoutToasts = ({ game }: Play) => ({ ...game, toasts: {}, lastActionAt: {} });
const textFor = ({ game }: Play, elf: ElfId = 'tiny') => game.toasts[elf]?.text;

describe.each(Object.entries(LIT))('a lantern with a light of %s', (_name, { level, radius, around }) => {
  it('lights these tiles while it lies on the floor', () => {
    const play = newPlay(level);
    expect(lightOf(play.game, play.room)).toEqual({ tile: LANTERN_TILE, radius });
    expect(litTiles(play)).toEqual(inRoom(litAround(around, LANTERN_TILE), play));
    expect(litTiles(play)).toHaveLength({ 2: 13, 2.5: 21, 3: 29 }[radius] ?? 0);
  });

  it('lights the same tiles around the elf that carries it, also at a wall', () => {
    const play = newPlay(level);
    for (const tile of [{ x: 4, y: 4 }, { x: 9, y: 3 }, AT.safe]) {
      if (play.game.tiles.strongman?.y === 8) carryTo(play, 'strongman', tile);
      else play.walk('strongman', tile);
      expect(play.game.items.lamp).toEqual({ elf: 'strongman' });
      expect(litTiles(play)).toEqual(inRoom(litAround(around, tile), play));
    }
  });

  it('says the same for one tile', () => {
    const light = { tile: { x: 0, y: 0 }, radius };
    expect([Math.floor(radius), Math.floor(radius) + 1].map((x) => isWithin(light, { x, y: 0 }))).toEqual([
      ...[true, false],
    ]);
  });
});

describe('an elf in the dark', () => {
  const nextToThings = [
    ['an object', AT.bell],
    ['an item', AT.hay],
    ['a place', AT.rack],
    ['nothing', { x: 8, y: 7 }],
  ] as const;

  it.each(nextToThings)('can neither use nor look at %s', (_what, tile) => {
    const play = newPlay();
    play.walk('tiny', tile);
    const before = withoutToasts(play);
    for (const t of ['action', 'inspect', 'action'] as const) {
      const number = play.game.toasts.tiny?.number ?? 0;
      if (t === 'action') play.press('tiny');
      else play.act('tiny', { t });
      expect(play.game.toasts.tiny).toEqual({ number: number + 1, text: 'tooDark' });
      expect(withoutToasts(play)).toEqual(before);
    }
  });

  it('is told only once by a double tap', () => {
    const play = newPlay();
    play.walk('tiny', { x: 10, y: 8 });
    play.press('tiny');
    const once = play.game;
    expect(textFor(play)).toBe('tooDark');
    play.wait(DOUBLE_TAP_MS - 1);
    play.tapAgain('tiny');
    expect(play.game).toBe(once);
    play.wait(1);
    play.press('tiny');
    expect(play.game.toasts.tiny).toEqual({ number: 2, text: 'tooDark' });
  });

  it.each(nextToThings)('has a phone that does not name %s', (_what, tile) => {
    const play = newPlay();
    play.walk('tiny', tile);
    expect(viewOf(play)).toMatchObject({
      ...{ nearby: null, itemHere: null, closeUp: null, carrying: null, action: 'use', inDark: true },
    });
  });

  it('can walk, and the others are not disturbed', () => {
    const play = newPlay();
    play.walk('tiny', { x: 10, y: 8 });
    expect(play.game.tiles.tiny).toEqual({ x: 10, y: 8 });
    expect(play.game.toasts).toEqual({});
  });

  it('keeps an item in the hands, and cannot put it down', () => {
    const play = newPlay();
    carryTo(play, 'strongman', { x: 2, y: 6 });
    play.walk('tiny', AT.hay);
    pressAction(play);
    expect(play.game.items.hay).toEqual({ elf: 'tiny' });
    play.walk('tiny', { x: 8, y: 7 });
    expect(viewOf(play)).toMatchObject({
      ...{ carrying: { name: both('Hay'), label: null }, action: 'use', inDark: true },
    });
    pressAction(play);
    expect(textFor(play)).toBe('tooDark');
    expect(play.game.items.hay).toEqual({ elf: 'tiny' });
  });

  it('can do everything as soon as the light comes, without a step', () => {
    const play = newPlay();
    play.walk('tiny', AT.bell);
    carryTo(play, 'strongman', { x: 6, y: 2 });
    expect(viewOf(play)).toMatchObject({ nearby: null, inDark: true });
    pressAction(play);
    expect(textFor(play)).toBe('tooDark');

    play.act('strongman', { t: 'move', dir: 'se' });
    expect(play.game.tiles.strongman).toEqual({ x: 7, y: 2 });
    expect(viewOf(play).nearby).toEqual(both('Bell'));
    expect(viewOf(play)).not.toHaveProperty('inDark');
    pressAction(play);
    expect(textFor(play)).toEqual(both('Ding'));
    play.act('tiny', { t: 'inspect' });
    expect(viewOf(play).closeUp?.title).toEqual(both('A bell'));
  });
});

describe('an elf in the light', () => {
  it('can carry the lantern and use an object', () => {
    const play = newPlay();
    carryTo(play, 'tiny', AT.bell);
    expect(viewOf(play)).toMatchObject({ carrying: { name: both('Lantern'), label: both('Go first') } });
    expect(viewOf(play).nearby).toEqual(both('Bell'));
    pressAction(play);
    expect(textFor(play)).toEqual(both('Ding'));
  });

  it('can put the lantern down and go away, and another elf picks it up', () => {
    const play = newPlay();
    carryTo(play, 'tiny', { x: 8, y: 6 });
    expect(viewOf(play).action).toBe('putDown');
    pressAction(play);
    expect(play.game.items.lamp).toEqual({ tile: { x: 8, y: 6 } });
    play.walk('tiny', { x: 10, y: 8 });
    expect(viewOf(play)).toHaveProperty('inDark', true);
    play.walk('strongman', { x: 8, y: 6 });
    expect(viewOf(play, 'strongman')).toMatchObject({ itemHere: both('Lantern'), action: 'pickUp' });
    pressAction(play, 'strongman');
    expect(play.game.items.lamp).toEqual({ elf: 'strongman' });
  });
});

describe('an open close-up in the dark', () => {
  function withOpenSafe(): Play {
    const play = newPlay();
    carryTo(play, 'strongman', { x: 3, y: 1 });
    play.walk('tiny', AT.safe);
    play.act('tiny', { t: 'inspect' });
    play.walk('strongman', { x: 9, y: 7 });
    expect(isInLight(play.game, play.room, AT.safe)).toBe(false);
    return play;
  }

  it('stays open when the light goes away, also after another press of the Magnifier', () => {
    const play = withOpenSafe();
    expect(viewOf(play)).toMatchObject({ closeUp: { keypad: { length: 2 } }, inDark: true, nearby: null });
    const before = play.game;
    play.act('tiny', { t: 'inspect' });
    expect(play.game).toBe(before);
  });

  it('takes a wrong code and the right one', () => {
    const play = withOpenSafe();
    play.act('tiny', { t: 'keypad', digits: '21' });
    expect(viewOf(play).closeUp?.keypad?.wrongCodes).toBe(1);
    play.act('tiny', { t: 'keypad', digits: '12' });
    expect(play.game.flags).toEqual(['safeOpen']);
    expect(textFor(play)).toEqual(both('Click'));
  });

  it('is closed by a step, and cannot be opened again', () => {
    const play = withOpenSafe();
    play.walk('tiny', { x: 1, y: 1 });
    expect(viewOf(play).closeUp).toBeNull();
    play.walk('tiny', AT.safe);
    play.act('tiny', { t: 'inspect' });
    expect(viewOf(play).closeUp).toBeNull();
    expect(textFor(play)).toBe('tooDark');
  });
});

describe('the lantern of a lost player', () => {
  it('falls on the floor, shines there, and another elf picks it up', () => {
    const play = newPlay();
    carryTo(play, 'tiny', { x: 8, y: 6 });
    play.lose('tiny');
    expect(play.game.items.lamp).toEqual({ tile: { x: 8, y: 6 } });
    expect(lightOf(play.game, play.room)).toEqual({ tile: { x: 8, y: 6 }, radius: 2.5 });
    play.walk('strongman', { x: 8, y: 6 });
    pressAction(play, 'strongman');
    expect(lightOf(play.game, play.room)?.tile).toEqual({ x: 8, y: 6 });
    play.comeBack('tiny');
    expect(play.game.items.lamp).toEqual({ elf: 'strongman' });
  });

  it('also falls when the phone comes back before anybody has noticed', () => {
    const play = newPlay();
    carryTo(play, 'tiny', { x: 8, y: 6 });
    const game = withoutPrivate(play.game, play.lobby, 'tiny', play.room);
    expect(game && lightOf(game, play.room)?.tile).toEqual({ x: 8, y: 6 });
  });
});

describe('the end of the dark', () => {
  function lit(): Play {
    const play = newPlay();
    carryTo(play, 'strongman', AT.lever);
    expect(isDark(play.game, play.room)).toBe(true);
    pressAction(play, 'strongman');
    expect(textFor(play, 'strongman')).toEqual(both('Light!'));
    return play;
  }

  it('makes it a room that was never dark, wherever the elves stand', () => {
    const play = lit();
    const { darkUntil, ...plain } = play.room;
    expect(darkUntil).toBe('lampsOn');
    expect(isDark(play.game, play.room)).toBe(false);
    expect(litTiles(play)).toHaveLength(11 * 9);
    for (const tile of [AT.bell, AT.hay, AT.rack, { x: 8, y: 7 }]) {
      play.walk('tiny', tile);
      expect(viewOf(play)).toEqual(viewForPhone(play.game, play.lobby, 'tiny', plain));
      expect(viewOf(play)).not.toHaveProperty('inDark');
      expect(viewForTv(play.game, play.lobby, play.room, TEST_ROOM_INFO)).toEqual(
        viewForTv(play.game, play.lobby, plain, TEST_ROOM_INFO),
      );
    }
    play.walk('tiny', AT.bell);
    pressAction(play);
    expect(textFor(play)).toEqual(both('Ding'));
  });

  it('leaves the lantern as an ordinary item', () => {
    const play = lit();
    play.walk('strongman', { x: 4, y: 1 });
    pressAction(play, 'strongman');
    expect(play.game.items.lamp).toEqual({ tile: { x: 4, y: 1 } });
  });
});
