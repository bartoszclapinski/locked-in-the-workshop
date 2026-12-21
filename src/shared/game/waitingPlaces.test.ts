import { describe, expect, it } from 'vitest';
import type { Tile } from '../grid/tile';
import { ELF_IDS } from '../lobby/elves';
import { parseRoom } from '../rooms/room';
import { actionNameOf, deedAt } from './deeds';
import { Play } from './testPlay';

const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });

const place = (id: string, x: number, waitsFor: string[], more: object = {}) => ({
  ...{ id, look: 'shelf', tiles: [{ x, y: 0 }], blocks: true, waitsFor, completeFlag: `${id}Full` },
  ...{ completeMessage: both(`${id} full`), wrongMessage: both(`${id} refuses`), ...more },
});
const waits = (takesWhen: string) => ({ takesWhen, tooEarlyMessage: both('Too early') });
/** Its own keypad sets the flag for which it waits. */
const gate = {
  ...place('gate', 5, ['moss'], waits('gateOpen')),
  name: both('Gate'),
  closeUps: [
    {
      ...{ conditions: [], title: both('Gate'), lines: [{ text: both('Type 2 digits') }] },
      keypad: { code: '12', flag: 'gateOpen', message: both('Click') },
    },
  ],
};
const item = (id: string, x: number) => ({ id, look: 'parcel', tile: { x, y: 3 }, name: both(id) });
const plates = [
  {
    id: 'power',
    tiles: [
      { x: 0, y: 4 },
      { x: 2, y: 4 },
    ],
    ...{ needed: { 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 }, way: { holdSeconds: 2 } },
    ...{ flag: 'powerOn', message: both('Power') },
  },
];

const room = parseRoom('yard', {
  ...{ cols: 8, rows: 7, tileWidth: 96 },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 6 }])),
  objects: [
    place('first', 1, ['hay']),
    place('second', 3, ['carrots', 'sugar'], waits('firstFull')),
    gate,
    place('last', 7, ['acorns'], waits('powerOn')),
  ],
  plates,
  items: ['hay', 'carrots', 'sugar', 'moss', 'acorns'].map(item),
});

const AT = { first: { x: 1, y: 1 }, second: { x: 3, y: 1 }, gate: { x: 5, y: 1 }, last: { x: 7, y: 1 } };
const ITEM_X = { hay: 0, carrots: 1, sugar: 2, moss: 3, acorns: 4 };
type Item = keyof typeof ITEM_X;

const newPlay = () => new Play(room, ['tiny', 'strongman', 'handyman']);
const press = (play: Play, elf: 'tiny' | 'strongman' = 'tiny'): void => {
  play.press(elf);
};
function bring(play: Play, what: Item, to: Tile, elf: 'tiny' | 'strongman' = 'tiny'): void {
  play.walk(elf, { x: ITEM_X[what], y: 3 });
  press(play, elf);
  play.walk(elf, to);
}
const buttonOf = ({ game }: Play): string =>
  actionNameOf(deedAt(game, room, 'tiny', game.tiles.tiny ?? AT.first));

describe('a place that waits for a flag', () => {
  it.each(['carrots', 'hay'] as const)('refuses everything before it with the same words: %s', (what) => {
    const play = newPlay();
    bring(play, what, AT.second);
    const before = play.game;
    expect(buttonOf(play)).toBe('putDown');
    press(play);
    expect(play.game.toasts.tiny?.text).toEqual(both('Too early'));
    expect({ ...play.game, toasts: before.toasts }).toEqual({ ...before, lastActionAt: { tiny: play.now } });
    expect(play.game.items[what]).toEqual({ elf: 'tiny' });
  });

  it('works as every other one after the flag, which another player may have set', () => {
    const play = newPlay();
    bring(play, 'carrots', AT.second);
    press(play);
    bring(play, 'hay', AT.first, 'strongman');
    press(play, 'strongman');
    expect(play.game.flags).toEqual(['firstFull']);

    expect(buttonOf(play)).toBe('putDown');
    press(play);
    expect(play.game.items.carrots).toEqual({ object: 'second', nth: 0 });
    expect(play.game.toasts.tiny?.text).toBe('itFits');
    bring(play, 'moss', AT.second);
    press(play);
    expect(play.game.items.moss).toEqual({ elf: 'tiny' });
    expect(play.game.toasts.tiny?.text).toEqual(both('second refuses'));
    play.walk('tiny', { x: 3, y: 2 });
    bring(play, 'sugar', AT.second, 'strongman');
    press(play, 'strongman');
    expect(play.game.toasts.strongman?.text).toEqual(both('second full'));
    expect(play.game.flags).toEqual(['firstFull', 'secondFull']);
    play.walk('strongman', { x: 2, y: 2 });
    play.walk('tiny', AT.second);
    press(play);
    expect(play.game.items.moss).toEqual({ tile: AT.second });
  });

  it('says nothing to the second tap of a double tap', () => {
    const play = newPlay();
    bring(play, 'carrots', AT.second);
    press(play);
    const refused = play.game;
    expect(refused.toasts.tiny?.text).toEqual(both('Too early'));
    play.tapAgain('tiny');
    expect(play.game).toBe(refused);
  });

  it('may get the flag from its own keypad', () => {
    const play = newPlay();
    bring(play, 'moss', AT.gate);
    press(play);
    expect(play.game.toasts.tiny?.text).toEqual(both('Too early'));
    play.act('tiny', { t: 'inspect' });
    play.act('tiny', { t: 'keypad', digits: '12' });
    press(play);
    expect(play.game.flags).toEqual(['gateOpen', 'gateFull']);
  });

  it('may get the flag from pressure plates', () => {
    const play = newPlay();
    bring(play, 'acorns', AT.last);
    press(play);
    expect(play.game.toasts.tiny?.text).toEqual(both('Too early'));
    play.walk('strongman', { x: 0, y: 4 });
    play.walk('handyman', { x: 2, y: 4 });
    play.wait(2000);
    press(play);
    expect(play.game.flags).toEqual(['powerOn', 'lastFull']);
  });
});
