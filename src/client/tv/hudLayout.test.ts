import { describe, expect, it } from 'vitest';
import boilerRoom from '../../../content/rooms/boiler-room.json';
import clockTower from '../../../content/rooms/clock-tower.json';
import gingerbreadKitchen from '../../../content/rooms/gingerbread-kitchen.json';
import letterSortingRoom from '../../../content/rooms/letter-sorting-room.json';
import packingRoom from '../../../content/rooms/packing-room-v1.json';
import warehouse from '../../../content/rooms/parcel-warehouse.json';
import stable from '../../../content/rooms/reindeer-stable.json';
import runeLibrary from '../../../content/rooms/rune-library.json';
import bedroom from '../../../content/rooms/santas-bedroom.json';
import toyWorkshop from '../../../content/rooms/toy-workshop.json';
import { parseRoom } from '../../shared/rooms/room';
import type { HudView } from './hudView';
import {
  NAME,
  hudLayout,
  labelBox,
  statusBox,
  textBox,
  timerLayout,
  type Box,
  type HudLayout,
} from './hudLayout';
import { flatShapes, standingPieces } from './objectShapes';
import { roomProjection, roomShapes } from './roomShapes';
import { strings } from './strings';
import { HUD_WIDTHS } from './testHudWidths';
import { distance, type Polygon } from './screenGeometry';
import { boxPolygon, circlePolygon } from './testGeometry';

/** A text of the table at another size is as much wider as its letters are bigger. */
function measure(text: string, size: number, bold: boolean): number {
  const known = HUD_WIDTHS[text];
  if (known === undefined) throw new Error(`not measured: ${text}`);
  const [measuredSize, measuredBold, width] = known;
  if (bold !== measuredBold) throw new Error(`measured with another weight: ${text}`);
  return (width * size) / measuredSize;
}

const name = (pl: string, en: string) => ({ pl, en });
/** The ten rooms of GDD section 10. */
const GDD_NAMES = [
  name('Pakowalnia', 'Packing Room'),
  name('Magazyn paczek', 'Parcel Warehouse'),
  name('Stajnia reniferów', 'Reindeer Stable'),
  name('Kotłownia', 'Boiler Room'),
  name('Sortownia listów', 'Letter Sorting Room'),
  name('Warsztat zabawek', 'Toy Workshop'),
  name('Piernikowa kuchnia', 'Gingerbread Kitchen'),
  name('Biblioteka run', 'Rune Library'),
  name('Wieża zegarowa', 'Clock Tower'),
  name('Sypialnia Mikołaja', "Santa's Bedroom"),
];
const ROOMS = [
  parseRoom('packing-room-v1', packingRoom),
  parseRoom('parcel-warehouse', warehouse),
  parseRoom('reindeer-stable', stable),
  parseRoom('boiler-room', boilerRoom),
  parseRoom('letter-sorting-room', letterSortingRoom),
  parseRoom('toy-workshop', toyWorkshop),
  parseRoom('gingerbread-kitchen', gingerbreadKitchen),
  parseRoom('rune-library', runeLibrary),
  parseRoom('clock-tower', clockTower),
  parseRoom('santas-bedroom', bedroom),
];
const LANGUAGES = ['pl', 'en'] as const;
const TIMES = ['00:00', '59:59', '100:00'];
/** Nothing of the HUD comes nearer than this to anything else. */
const GAP = 2;

/** Everything that the room draws at the top, with the door, the board and the furniture, closed and open. */
function roomPolygons(room: (typeof ROOMS)[number]): Polygon[] {
  const projection = roomProjection(room);
  const objects = [false, true].flatMap((open) =>
    room.objects.map((object) => ({ ...object, open: open && object.openWhen !== null })),
  );
  const shapes = [
    ...roomShapes(room),
    ...flatShapes(objects, projection),
    ...standingPieces(objects, projection).flatMap(({ shapes: pieces }) => pieces),
  ];
  return shapes.map(({ points }) => points);
}

interface Bounds {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

function boundsOf(points: Polygon): Bounds {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/** Whether two shapes can be nearer than the gap; the others need no exact distance. */
function areNear(a: Bounds, b: Bounds): boolean {
  return a.left - GAP < b.right && b.left - GAP < a.right && a.top - GAP < b.bottom && b.top - GAP < a.bottom;
}

/** Every part of the HUD with its name. */
function parts(layout: HudLayout, time: string, label: string): [string, Polygon][] {
  const { number, name: title, safe } = layout;
  return [
    ...(number === null ? [] : [['number', boxPolygon(textBox(number))] as [string, Polygon]]),
    ...(title === null ? [] : [['name', boxPolygon(textBox(title))] as [string, Polygon]]),
    ...(safe === null ? [] : [['safe', boxPolygon(safe.pill)] as [string, Polygon]]),
    ['timer', boxPolygon(timerLayout(time).pill)],
    ['label', boxPolygon(labelBox(label, measure))],
  ];
}

function hudOf(number: number, language: 'pl' | 'en', roomName: string, safe: HudView['safe']): HudView {
  return { number: strings[language].roomNumber(String(number)), name: roomName, safe };
}

function safes(language: 'pl' | 'en'): HudView['safe'][] {
  const t = strings[language];
  return [null, { text: t.safeLocked, open: false }, { text: t.safeOpen, open: true }];
}

describe('the layout of the hud', () => {
  it.each(ROOMS.map((room) => [room.id, room] as const))(
    'touches nothing in %s, with every name, safe and time in both languages',
    (_id, room) => {
      const polygons = roomPolygons(room).map((points) => ({ points, box: boundsOf(points) }));
      // Each part once against the room: it is the same with many other texts.
      const checked = new Set<string>();
      for (const language of LANGUAGES) {
        const label = strings[language].switchLanguage;
        for (const [i, names] of GDD_NAMES.entries()) {
          for (const safe of safes(language)) {
            for (const time of TIMES) {
              const hud = hudOf(i + 1, language, names[language], safe);
              const layout = hudLayout(hud, timerLayout(time).pill.x, false, measure);
              const all = parts(layout, time, label);
              for (const [j, [part, polygon]] of all.entries()) {
                const where = `${part} with ${names[language]}, ${time}`;
                for (const [other, otherPolygon] of all.slice(j + 1)) {
                  expect(distance(polygon, otherPolygon), `${where} and ${other}`).toBeGreaterThanOrEqual(
                    GAP,
                  );
                }
                const key = JSON.stringify(polygon);
                if (checked.has(key)) continue;
                checked.add(key);
                const box = boundsOf(polygon);
                for (const shape of polygons) {
                  if (!areNear(box, shape.box)) continue;
                  expect(distance(polygon, shape.points), `${where} and the room`).toBeGreaterThanOrEqual(
                    GAP,
                  );
                }
              }
            }
          }
        }
      }
    },
  );

  it('keeps 36 px for all ten names, and makes a longer one smaller, but not below 24 px', () => {
    for (const names of GDD_NAMES) {
      for (const language of LANGUAGES) {
        const layout = hudLayout(hudOf(1, language, names[language], null), 1103, false, measure);
        expect(layout.name?.size, names[language]).toBe(36);
      }
    }
    const wider = (text: string, size: number, bold: boolean): number =>
      text === 'Piernikowa kuchnia' ? (480 * size) / 36 : measure(text, size, bold);
    const longer = hudLayout(hudOf(1, 'pl', 'Piernikowa kuchnia', null), 1103, false, wider);
    expect(longer.name).toMatchObject({ text: 'Piernikowa kuchnia', size: 24 });
    expect(longer.name?.width).toBeLessThanOrEqual(NAME.maxWidth);
    const widest = (text: string, size: number): number => (text.length * 30 * size) / 36;
    const longest = hudLayout(hudOf(1, 'pl', 'Piernikowa kuchnia', null), 1103, false, widest);
    expect(longest.name?.size).toBe(24);
    expect(longest.name?.width).toBeLessThanOrEqual(NAME.maxWidth);
    expect(longest.name?.text.endsWith('…')).toBe(true);
  });

  it('hides number, name and safe under the status, and what stays is not under it', () => {
    for (const language of LANGUAGES) {
      const t = strings[language];
      const hud = hudOf(10, language, 'Gingerbread Kitchen', { text: t.safeLocked, open: false });
      const hidden = hudLayout(hud, timerLayout('100:00').pill.x, true, measure);
      expect(hidden).toEqual({ number: null, name: null, safe: null });
      for (const status of [t.connecting, t.disconnected]) {
        const box = boxPolygon(statusBox(status, measure));
        for (const [part, polygon] of parts(hidden, '100:00', t.switchLanguage)) {
          expect(distance(box, polygon), `${part} and ${status}`).toBeGreaterThanOrEqual(GAP);
        }
      }
    }
  });

  it('would let the status cover the safe and a long name, which is why they are hidden', () => {
    const t = strings.pl;
    const shown = hudLayout(
      hudOf(10, 'pl', 'Gingerbread Kitchen', { text: t.safeLocked, open: false }),
      timerLayout('00:00').pill.x,
      false,
      measure,
    );
    const box = boxPolygon(statusBox(t.disconnected, measure));
    const covered = parts(shown, '00:00', t.switchLanguage).filter(
      ([, polygon]) => distance(box, polygon) === 0,
    );
    expect(covered.map(([part]) => part)).toEqual(['name', 'safe']);
  });

  it('has the cells of the digits in the same places, each wider than its digit', () => {
    const cells = (time: string) => timerLayout(time).cells.map(({ centerX, width }) => [centerX, width]);
    expect(cells('11:11')).toEqual(cells('20:58'));
    expect(timerLayout('11:11').pill).toEqual(timerLayout('20:58').pill);
    expect(timerLayout('00:00').pill.width).toBe(137);
    expect(timerLayout('100:00').pill.width).toBe(158);
    for (const digit of '0123456789') {
      const [cell] = timerLayout(`${digit}0:00`).cells;
      expect(measure(digit, 36, true)).toBeLessThan(cell?.width ?? 0);
    }
  });

  it('has the safe 12 px left of the timer, with the dot in front of the text', () => {
    const safe = { text: 'Sejf zamknięty', open: false };
    const timer: Box = timerLayout('00:00').pill;
    const layout = hudLayout(hudOf(1, 'pl', 'Pakowalnia', safe), timer.x, false, measure);
    expect(layout.safe?.pill.x).toBeCloseTo(1103 - 12 - (2 * 18 + 14 + 11 + 165.14), 5);
    expect(layout.safe?.pill.x).toBeGreaterThan(864);
    const dot = layout.safe?.dot;
    const text = layout.safe?.text;
    if (dot === undefined || text === undefined) throw new Error('no safe');
    expect(distance(circlePolygon(dot, dot.radius), boxPolygon(textBox(text)))).toBeGreaterThan(0);
  });
});
