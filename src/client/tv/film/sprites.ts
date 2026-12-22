import type { Box } from '../hudLayout';
import { HEIGHT, WIDTH } from '../screen';
import { SANTA, SLEIGH } from '../sleighShapes';
import { ARM, HOUSES, PRESENT, STAR, lightsBox } from './filmShapes';

/** A drawing of the film that can be moved, turned and made transparent, but never drawn again. */
export type FilmPicture =
  | 'elf'
  | 'arm'
  | 'present'
  | 'sack'
  | 'santaWalking'
  | 'santaSitting'
  /** Without Santa and the sack, which are pictures of their own in the yard. */
  | 'emptySleigh'
  | 'sleigh'
  | 'darkSleigh'
  | 'star'
  | 'lights'
  | 'wishes'
  | 'curtain';

/** One thing of the film at one moment. */
export interface Sprite {
  /** The same in every frame of its shot: 'elf0', 'arm0', 'present3', 'star12' … */
  readonly id: string;
  readonly picture: FilmPicture;
  /** Which one of its kind: the elf, the paper of the present, the house of the lights. */
  readonly nth: number;
  /**
   * The point (0, 0) of the picture in the layout of 1280×720: its top left corner, but the shoulder of an arm, the
   * middle of the wishes, and the corner of the screen for the lights, which only get visible.
   */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** In degrees; only the arms turn. */
  readonly angle: number;
  /** 0 = not there now. */
  readonly alpha: number;
}

/** A sprite that stands straight in its own size; `nth` 0 when it is the only one of its kind. */
export function sprite(
  picture: FilmPicture,
  { x, y }: { readonly x: number; readonly y: number },
  more: Partial<Pick<Sprite, 'id' | 'nth' | 'scale' | 'angle' | 'alpha'>> = {},
): Sprite {
  const id = more.nth === undefined ? picture : `${picture}${more.nth}`;
  return { id, picture, nth: 0, x, y, scale: 1, angle: 0, alpha: 1, ...more };
}

/** Where the wishes may be at most; the text itself is measured in the test of `filmView.ts`. */
const WISHES: Box = { x: -568, y: -70, width: 1136, height: 140 };

/** The box of each picture around its point (0, 0), in its own size. */
const BOXES: Record<FilmPicture, (nth: number) => Box> = {
  elf: () => ({ x: 0, y: 0, width: 60, height: 78 }),
  arm: () => ARM,
  present: () => PRESENT,
  sack: () => ({ x: 4, y: 8, width: 48, height: 53 }),
  santaWalking: () => ({ x: 0, y: 0, ...SANTA }),
  santaSitting: () => ({ x: 47, y: 0, width: 46, height: 67 }),
  emptySleigh: () => ({ x: 0, y: 0, ...SLEIGH }),
  sleigh: () => ({ x: 0, y: 0, ...SLEIGH }),
  darkSleigh: () => ({ x: 0, y: 0, ...SLEIGH }),
  star: () => STAR,
  lights: (nth) => {
    const house = HOUSES[nth];
    if (house === undefined) throw new Error(`no house ${nth}`);
    return lightsBox(house);
  },
  wishes: () => WISHES,
  curtain: () => ({ x: 0, y: 0, width: WIDTH, height: HEIGHT }),
};

/** The straight box around the sprite on the screen, also when it is turned. */
export function boxOf({ picture, nth, x, y, scale, angle }: Sprite): Box {
  const box = BOXES[picture](nth);
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const corners = [box.x, box.x + box.width].flatMap((cx) =>
    [box.y, box.y + box.height].map((cy) => ({
      x: x + scale * (cx * cos - cy * sin),
      y: y + scale * (cx * sin + cy * cos),
    })),
  );
  const [xs, ys] = [corners.map((corner) => corner.x), corners.map((corner) => corner.y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

/** How far the time is on the way from `from` to `to`, from 0 to 1. */
export const progress = (ms: number, from: number, to: number): number =>
  Math.min(Math.max((ms - from) / (to - from), 0), 1);

export const between = (from: number, to: number, part: number): number => from + (to - from) * part;
