import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../lobby/elves';
import { parseRoom } from '../rooms/room';
import { viewForPhone } from './phoneView';
import { Play } from './testPlay';
import { TEST_ROOM_INFO } from './testTvInfo';
import { viewForTv } from './tvView';

const both = (text: string) => ({ pl: `${text} (pl)`, en: `${text} (en)` });

const says = (text: string) => ({ type: 'message', text: both(text) });
const set = { type: 'setFlag', flag: 'open' };
const clear = { type: 'clearFlag', flag: 'open' };
const isOpen = [{ type: 'flag', flag: 'open' }];
const closeUp = (title: string, conditions: object[]) => ({
  ...{ conditions, title: both(title), lines: [{ text: both('Look') }] },
});
const object = (id: string, x: number, rules: object[], more: object = {}) => ({
  ...{ id, look: 'safe', tiles: [{ x, y: 0 }], blocks: true, rules, ...more },
});
const always = (...effects: object[]) => [{ conditions: [], effects }];

const room = parseRoom('yard', {
  ...{ cols: 10, rows: 4, tileWidth: 96 },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 3 }])),
  objects: [
    object(
      'valve',
      1,
      [
        { conditions: isOpen, effects: [clear, says('Closed')] },
        { conditions: [], effects: [set, says('Open')] },
      ],
      {
        ...{ openWhen: 'open', name: both('Valve') },
        closeUps: [closeUp('It is open', isOpen), closeUp('It is closed', [])],
      },
    ),
    object('onlyClears', 4, always(clear, says('Closed'))),
    object('setsThenClears', 6, always(set, clear)),
    object('clearsThenSets', 8, always(clear, set)),
  ],
});

const at = (x: number) => ({ x, y: 1 });
const newPlay = () => new Play(room, ['tiny', 'strongman']);
const isOpenOnTv = ({ game, lobby }: Play): boolean | undefined =>
  viewForTv(game, lobby, room, TEST_ROOM_INFO).objects[0]?.open;

describe('the effect clearFlag', () => {
  it('takes the flag back, so the object is closed again and can be opened again', () => {
    const play = newPlay();
    play.walk('tiny', at(1));
    play.act('tiny', { t: 'action' });
    expect(play.game.flags).toEqual(['open']);
    expect(isOpenOnTv(play)).toBe(true);

    play.act('tiny', { t: 'action' });
    expect(play.game.flags).toEqual([]);
    expect(isOpenOnTv(play)).toBe(false);
    expect(play.game.toasts.tiny?.text).toEqual(both('Closed'));

    play.act('tiny', { t: 'action' });
    expect(isOpenOnTv(play)).toBe(true);
  });

  it('changes the open close-up of another player', () => {
    const play = newPlay();
    const titleOfOther = () => viewForPhone(play.game, play.lobby, 'strongman', room).closeUp?.title;
    play.walk('strongman', { x: 0, y: 0 });
    play.act('strongman', { t: 'inspect' });
    play.walk('tiny', at(1));
    play.act('tiny', { t: 'action' });
    expect(titleOfOther()).toEqual(both('It is open'));
    play.act('tiny', { t: 'action' });
    expect(titleOfOther()).toEqual(both('It is closed'));
  });

  it('changes nothing but the message when the flag is not set', () => {
    const play = newPlay();
    play.walk('tiny', at(4));
    const before = play.game;
    play.act('tiny', { t: 'action' });
    expect(play.game.flags).toBe(before.flags);
    expect(play.game).toEqual({ ...before, toasts: { tiny: { number: 1, text: both('Closed') } } });
  });

  it.each([
    ['clears last', 6, []],
    ['sets last', 8, ['open']],
  ] as const)('is applied in the order of the rule, which %s', (_case, x, flags) => {
    const play = newPlay();
    play.walk('tiny', at(x));
    play.act('tiny', { t: 'action' });
    expect(play.game.flags).toEqual(flags);
    play.act('tiny', { t: 'action' });
    expect(play.game.flags).toEqual(flags);
  });
});
