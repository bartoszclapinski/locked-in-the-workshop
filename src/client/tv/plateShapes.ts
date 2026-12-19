import type { PlateState, TvPlateGroup } from '../../shared/game/plates';
import type { Tile } from '../../shared/grid/tile';
import { project, tileCentre, type Projection } from '../../shared/iso/iso';
import { palette } from '../common/palette';
import { round } from './isoBox';
import type { Shape } from './roomShapes';

interface PlateLook {
  readonly fill: number;
  readonly edge: number;
  /** The square inside: its color and how wide its line is, in tiles. */
  readonly inner: { readonly color: number; readonly width: number };
  /** How strong the light on the floor is; `null` = none. */
  readonly light: number | null;
}

// The plates of stage 1 in file 02, converted once from oklch.
const LIGHT = 0xfed252;
const THIN = 0.02;
const YELLOW_EDGE = 0xa57710;
const GRAY = { fill: 0x6a727d, edge: 0x464e58, inner: { color: 0x464e58, width: THIN } };
const LOOKS: Record<PlateState, PlateLook> = {
  shining: { fill: 0xddb13a, edge: YELLOW_EDGE, inner: { color: YELLOW_EDGE, width: THIN }, light: 0.28 },
  occupied: { fill: 0xffd84b, edge: YELLOW_EDGE, inner: { color: YELLOW_EDGE, width: THIN }, light: 0.45 },
  out: { ...GRAY, light: 0.14 },
  dark: { ...GRAY, light: null },
  // Wider than in the design, or it could not be told from a dark one from the sofa.
  done: { ...GRAY, inner: { color: palette.gold.hex, width: 0.06 }, light: null },
};

/** Distances of the two squares from the sides of the tile, in tiles. */
const OUTER = 0.12;
const INNER = 0.28;
/** Half of the light, in widths of a tile; on the floor it is twice as wide as high. */
const LIGHT_SIZE = { x: 0.72, y: 0.36 };
const LIGHT_CORNERS = 32;

/** All plates of the room, flat on the floor. The lights go first, so none of them covers the next plate. */
export function plateShapes(groups: readonly TvPlateGroup[], projection: Projection): Shape[] {
  const plates = groups.flatMap((group) => group.plates);
  return [
    ...plates.flatMap(({ tile, state }) => light(tile, LOOKS[state].light, projection)),
    ...plates.flatMap(({ tile, state }) => squares(tile, LOOKS[state], projection)),
  ];
}

function light(tile: Tile, alpha: number | null, projection: Projection): Shape[] {
  if (alpha === null) return [];
  const { x, y } = tileCentre(projection, tile);
  const width = projection.tileWidth;
  const place = (dx: number, dy: number) => ({
    x: x + dx * LIGHT_SIZE.x * width,
    y: y + dy * LIGHT_SIZE.y * width,
  });
  return [{ ...round(place, LIGHT, LIGHT_CORNERS), alpha }];
}

/** A shape has no thick outline, so every line is a square under a smaller one. */
function squares({ x, y }: Tile, { fill, edge, inner }: PlateLook, projection: Projection): Shape[] {
  const square = (from: number, color: number): Shape => {
    const to = 1 - from;
    const corners = [
      [from, from],
      [to, from],
      [to, to],
      [from, to],
    ] as const;
    return { points: corners.map(([dx, dy]) => project(projection, x + dx, y + dy)), fill: color };
  };
  return [
    square(OUTER, edge),
    square(OUTER + THIN, fill),
    square(INNER, inner.color),
    square(INNER + inner.width, fill),
  ];
}
