import { isWithin, type Light } from '../../shared/game/light';
import type { TvItem } from '../../shared/game/tvView';
import type { Tile } from '../../shared/grid/tile';
import type { ScreenPoint } from '../../shared/iso/iso';
import { palette } from '../common/palette';
import { circle, line } from './isoBox';
import type { Shape } from './roomShapes';
import type { RoomView } from './roomView';
import { HEIGHT, WIDTH } from './screen';

// A dark room on the TV. One layer covers the floor and the walls, and moves with the light. What stands in the room is
// higher than the light on the floor, so it is not covered but shown or hidden by its tile.

/** Where the light ends: rings up to so many tiles beyond its radius, each darker than the one before. */
const CLEAR = 0.1;
const RINGS = [
  { upTo: 0.3, alpha: 0.3 },
  { upTo: 0.5, alpha: 0.6 },
  { upTo: 0.75, alpha: 0.85 },
] as const;
/** Straight pieces of half an oval. */
const PIECES = 24;

/** Over so many tiles a thing at the edge fades while the light moves. */
const FADING = 0.15;
/** How long the dark takes to go away. */
export const LIFT_MS = 1000;

/**
 * Around the light in (0, 0), as big as the screen on every side, so wherever the light is on the screen, all of it is
 * covered. A circle on the floor is an oval. Every ring is cut into an upper and a lower half, because a shape cannot
 * have a hole, and no two of them overlap.
 */
export function darknessShapes(tileWidth: number, radius: number): Shape[] {
  const oval = (beyond: number, side: -1 | 1): ScreenPoint[] => {
    const half = ((radius + beyond) * tileWidth) / Math.SQRT2;
    return Array.from({ length: PIECES + 1 }, (_, i) => {
      const angle = (i / PIECES) * Math.PI;
      return { x: Math.cos(angle) * half, y: (side * Math.sin(angle) * half) / 2 };
    });
  };
  const screen = (side: -1 | 1): ScreenPoint[] => [
    { x: WIDTH, y: 0 },
    { x: WIDTH, y: side * HEIGHT },
    { x: -WIDTH, y: side * HEIGHT },
    { x: -WIDTH, y: 0 },
  ];
  const fill = palette.edge.hex;
  return ([-1, 1] as const).flatMap((side) => {
    const edges = [CLEAR, ...RINGS.map(({ upTo }) => upTo)].map((beyond) => oval(beyond, side));
    const rings = [...RINGS.map(({ alpha }) => alpha), 1];
    return rings.map((alpha, i): Shape => {
      const [inner, outer] = [edges[i] ?? [], edges[i + 1] ?? screen(side)];
      return { points: [...inner, ...[...outer].reverse()], fill, alpha };
    });
  });
}

/**
 * How well a thing on these tiles is seen, from 0 to 1, by the nearest of them. When the light is still, it is either
 * seen or not, exactly as an elf there can use it or not.
 */
export function brightness(tiles: readonly Tile[], light: Light, isStill: boolean): number {
  const ofTile = (tile: Tile): number => {
    if (isWithin(light, tile)) return 1;
    if (isStill) return 0;
    const beyond = Math.hypot(tile.x - light.tile.x, tile.y - light.tile.y) - light.radius;
    return Math.max(0, 1 - beyond / FADING);
  };
  return Math.max(0, ...tiles.map(ofTile));
}

type LightParts = Pick<RoomView, 'players' | 'items' | 'dark'>;

/** Where the lantern is, also in a room that is not dark; `null` = there is none. */
export function lanternTile({ players, items }: Pick<LightParts, 'players' | 'items'>): Tile | null {
  const at = lanternOf(items)?.at;
  if (at === undefined || 'object' in at) return null;
  return 'tile' in at ? at.tile : (players.find(({ elf }) => elf === at.elf)?.tile ?? null);
}

/** By the tiles of the view, so that the TV and the phones always say the same; `null` = the room is not dark. */
export function lightIn(view: LightParts): Light | null {
  const radius = lanternOf(view.items)?.radius;
  const tile = lanternTile(view);
  return !view.dark || radius === undefined || tile === null ? null : { tile, radius };
}

function lanternOf(items: readonly TvItem[]): TvItem | undefined {
  return items.find(({ look }) => look === 'lantern');
}

/** The dark that is on the screen now. */
export interface Darkness {
  readonly roomId: string;
  readonly radius: number;
  /** When the room stopped being dark; `null` = it still is. */
  readonly liftedAt: number | null;
}

/** After a new view. A room that was not seen dark has nothing to lift, e.g. when the TV is opened later. */
export function darkAfter(
  before: Darkness | null,
  view: LightParts & Pick<RoomView, 'room'>,
  now: number,
): Darkness | null {
  const light = lightIn(view);
  if (light !== null) return { roomId: view.room.id, radius: light.radius, liftedAt: null };
  if (before?.roomId !== view.room.id) return null;
  return before.liftedAt === null ? { ...before, liftedAt: now } : before;
}

/** From 1 to 0 while it goes away; 0 = there is none. */
export function darknessAt(dark: Darkness | null, now: number): number {
  if (dark === null) return 0;
  return dark.liftedAt === null ? 1 : Math.max(0, 1 - (now - dark.liftedAt) / LIFT_MS);
}

/** Only the cap and the eyes, on the places of `drawElf`, so that nobody loses their elf. */
export function elfInDarkShapes(color: number): Shape[] {
  const cream = palette.cream.hex;
  return [
    {
      points: [
        { x: 17, y: 27 },
        { x: 43, y: 27 },
        { x: 35, y: 3 },
      ],
      fill: color,
    },
    line({ x: 18.5, y: 26.5 }, { x: 41.5, y: 26.5 }, 7, cream),
    circle({ x: 18.5, y: 26.5 }, 3.5, cream),
    circle({ x: 41.5, y: 26.5 }, 3.5, cream),
    circle({ x: 35, y: 4 }, 4.5, cream),
    circle({ x: 24.5, y: 35 }, 3.4, cream),
    circle({ x: 35.5, y: 35 }, 3.4, cream),
  ];
}
