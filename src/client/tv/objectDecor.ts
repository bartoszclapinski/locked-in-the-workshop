import type { ObjectDecor, ObjectLook } from '../../shared/rooms/objects';
import { BAUBLES, CANDLE_COLORS, FLAME, NOTE, PRESENT_COLORS, RIBBON_COLORS } from './decorColors';
import { box, circle, sized, type At } from './isoBox';
import type { Shape } from './roomShapes';

// What `scene()` of file 01 draws on the furniture only to make the room nicer: never a clue, an item or something to use.

/** Height of the belt of a conveyor and of the top of a table, as `objectShapes` draws them. */
const BELT_TOP = 29;
const TABLE_TOP = 46;

/** On the tiles of a conveyor one after another, and again from the first on a longer one; `x` is in its tile. */
const GIFTS = [
  { x: 0.25, y: 0.25, width: 0.5, height: 24 },
  { x: 0.3, y: 0.2, width: 0.56, height: 30 },
  { x: 0.5, y: 0.28, width: 0.44, height: 20 },
  { x: 0.3, y: 0.24, width: 0.5, height: 26 },
] as const;

/** For the piece number `i` of `count` of an object; every tree has its baubles. */
export function decorShapes(
  look: ObjectLook,
  decor: ObjectDecor | undefined,
  at: At,
  i: number,
  count: number,
): Shape[] {
  if (look === 'tree' && i === 0) return baubles(at);
  if (decor === 'presents') return gift(at, i);
  if (decor === 'noteAndCandle')
    return [...(i === 0 ? note(at) : []), ...(i === count - 1 ? candle(at, i) : [])];
  return [];
}

function baubles(at: At): Shape[] {
  return [
    circle(at(0.5, 0.9, 28), 4, BAUBLES.red),
    circle(at(0.9, 0.45, 32), 4, BAUBLES.gold),
    circle(at(0.62, 0.8, 62), 3.5, BAUBLES.blue),
    circle(at(0.8, 0.5, 58), 3.5, BAUBLES.red),
    circle(at(0.6, 0.7, 90), 3, BAUBLES.gold),
  ];
}

/** A square box with a gold ribbon both ways. */
function gift(at: At, i: number): Shape[] {
  const k = i % GIFTS.length;
  const place = GIFTS[k];
  const colors = PRESENT_COLORS[k];
  if (place === undefined || colors === undefined) return [];
  const { width, height } = place;
  const [x, y] = [i + place.x, place.y];
  return [
    ...box(at, sized(x, y, width, width, height, BELT_TOP), colors),
    ...box(at, sized(x + width / 2 - 0.05, y - 0.01, 0.1, width + 0.02, height + 1, BELT_TOP), RIBBON_COLORS),
    ...box(at, sized(x - 0.01, y + width / 2 - 0.05, width + 0.02, 0.1, height + 1, BELT_TOP), RIBBON_COLORS),
  ];
}

/** Flat on the table: faces of 1 px would be smoothed differently in every size of the window. */
function note(at: At): Shape[] {
  const [x, y, right, front] = [0.55, 0.35, 1, 0.67];
  const points = [
    at(x, y, TABLE_TOP),
    at(right, y, TABLE_TOP),
    at(right, front, TABLE_TOP),
    at(x, front, TABLE_TOP),
  ];
  return [{ points, fill: NOTE.paper, stroke: NOTE.edge }];
}

/** On the last tile, with its flame above it. */
function candle(at: At, i: number): Shape[] {
  return [
    ...box(at, sized(i + 0.3, 0.35, 0.18, 0.18, 16, TABLE_TOP), CANDLE_COLORS),
    circle(at(i + 0.39, 0.44, 66), 3, FLAME),
  ];
}
