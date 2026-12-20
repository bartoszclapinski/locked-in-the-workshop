import { ELF_IDS } from '../lobby/elves';
import type { Level } from '../lobby/level';
import { parseRoom, type Room } from '../rooms/room';
import { both } from './testItemRoom';

// A small dark room with everything that an elf can do in a room, for tests.

const closeUp = (title: string) => ({ conditions: [], title: both(title), lines: [{ text: both('Look') }] });
const always = (...effects: object[]) => [{ conditions: [], effects }];

/** Where the lantern lies at Start. */
export const LANTERN_TILE = { x: 5, y: 4 };
/** Next to the objects; all of them are dark at Start, also with the biggest light. */
export const AT = {
  lever: { x: 1, y: 0 },
  bell: { x: 9, y: 2 },
  safe: { x: 2, y: 1 },
  rack: { x: 10, y: 5 },
  hay: { x: 1, y: 6 },
};

const DATA = {
  ...{ cols: 11, rows: 9, tileWidth: 72, darkUntil: 'lampsOn' },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 8 }])),
  objects: [
    {
      ...{ id: 'lever', look: 'table', tiles: [{ x: 0, y: 0 }], blocks: true },
      ...{ name: both('Lever'), closeUps: [closeUp('A lever')] },
      rules: always({ type: 'setFlag', flag: 'lampsOn' }, { type: 'message', text: both('Light!') }),
    },
    {
      ...{ id: 'bell', look: 'clock', tiles: [{ x: 8, y: 2 }], blocks: true },
      ...{ name: both('Bell'), closeUps: [closeUp('A bell')] },
      rules: always({ type: 'message', text: both('Ding') }),
    },
    {
      ...{ id: 'safe', look: 'safe', tiles: [{ x: 2, y: 2 }], blocks: true, name: both('Safe') },
      closeUps: [{ ...closeUp('A safe'), keypad: { code: '12', flag: 'safeOpen', message: both('Click') } }],
    },
    {
      ...{ id: 'rack', look: 'shelf', tiles: [{ x: 10, y: 4 }], blocks: true, waitsFor: ['hay'] },
      ...{ completeFlag: 'rackFull', completeMessage: both('Full'), wrongMessage: both('No') },
    },
  ],
  items: [
    {
      ...{ id: 'lamp', look: 'lantern', radius: 2.5, tile: LANTERN_TILE },
      ...{ name: both('Lantern'), label: both('Go first') },
    },
    { id: 'hay', look: 'parcel', tile: AT.hay, name: both('Hay') },
  ],
  levels: { easy: { items: { lamp: { radius: 3 } } }, hard: { items: { lamp: { radius: 2 } } } },
};

/** The light reaches 3 tiles on Easy, 2.5 on Normal and 2 on Hard. */
export const darkRoom = (level: Level = 'normal'): Room => parseRoom('cellar', DATA, level);
