import { HEIGHT, WIDTH } from './screen';

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The biggest drawing, 4K. */
const MAX_HEIGHT = 2160;
/** What `?picture=` in the address may ask for: a rescue for a slow computer. */
const LIMITS = [720, 1080];

/** The biggest height of the drawing that the address allows. */
export function pictureLimit(search: string): number {
  const wanted = new URLSearchParams(search).get('picture');
  return LIMITS.find((limit) => String(limit) === wanted) ?? MAX_HEIGHT;
}

/** The biggest 16:9 rectangle in the window, in physical pixels; never smaller than the layout. */
export function pictureSize(window: Size, pixelRatio: number, limit: number): Size {
  const place = Math.min(window.height, (window.width * HEIGHT) / WIDTH);
  const height = Math.min(Math.max(Math.round(place * pixelRatio), HEIGHT), limit);
  return { width: Math.round((height * WIDTH) / HEIGHT), height };
}

const same = (a: Size, b: Size): boolean => a.width === b.width && a.height === b.height;

/** The size to change to, or null: only when two readings are equal and differ from the current drawing. */
export function settledSize(previous: Size, wanted: Size, current: Size): Size | null {
  return same(previous, wanted) && !same(wanted, current) ? wanted : null;
}
