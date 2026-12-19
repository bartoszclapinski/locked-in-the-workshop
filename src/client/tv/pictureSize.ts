import { HEIGHT, WIDTH } from './screen';

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Full HD, so the laptop with integrated graphics draws a light picture on a 4K screen, too. */
const DEFAULT_LIMIT = 1080;
/** What `?picture=` in the address may ask for: less for a slow computer, 4K for a strong graphics card. */
const LIMITS = [720, 1080, 2160];

/** The biggest height of the drawing that the address allows. */
export function pictureLimit(search: string): number {
  const wanted = new URLSearchParams(search).get('picture');
  return LIMITS.find((limit) => String(limit) === wanted) ?? DEFAULT_LIMIT;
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
