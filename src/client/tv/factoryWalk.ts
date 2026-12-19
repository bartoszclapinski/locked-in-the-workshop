import type { FactoryLayout, Point } from './factoryLayout';

/** How long the elves stand in the finished room before they set off. */
const STAND_MS = 1000;
const MAX_WALK_MS = 4000;
/** Pixels of the layout in a millisecond; a longer way than 640 px is walked faster. */
const SPEED = 0.16;

/** From the finished room to the next one; to another floor over the stairs. */
export function wayTo({ rooms, stairs }: FactoryLayout, next: number): readonly Point[] {
  const [from, to] = [rooms[next - 1], rooms[next]];
  if (from === undefined || to === undefined) throw new Error(`there is no way to room ${next}`);
  const up = from.floor === to.floor ? undefined : stairs[from.floor];
  if (up === undefined) return [from.feet, to.feet];
  const x = up.x + up.width / 2;
  return [from.feet, { x, y: from.feet.y }, { x, y: to.feet.y }, to.feet];
}

/** Where the feet in the middle of the group are. */
export function placeAt(way: readonly Point[], elapsedMs: number): Point {
  const parts = way.slice(1).map((to, i) => {
    const from = way[i] ?? to;
    return { from, to, length: Math.hypot(to.x - from.x, to.y - from.y) };
  });
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const walkMs = Math.min(MAX_WALK_MS, length / SPEED);
  let left = (length * Math.max(0, elapsedMs - STAND_MS)) / walkMs;
  for (const { from, to, length } of parts) {
    if (left < length) {
      const part = left / length;
      return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
    }
    left -= length;
  }
  const end = way.at(-1);
  if (end === undefined) throw new Error('a way without points');
  return end;
}

export interface Walk {
  readonly next: number;
  readonly startedAt: number;
}

/** The same object for the same room: a new view, language or connection does not start the walk again. */
export function walkAfter(walk: Walk | null, next: number, now: number): Walk {
  return walk?.next === next ? walk : { next, startedAt: now };
}
