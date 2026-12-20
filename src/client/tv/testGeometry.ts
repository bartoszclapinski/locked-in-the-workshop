import type { ScreenPoint } from '../../shared/iso/iso';
import type { Polygon } from './screenGeometry';

// Shapes for the tests of what may not touch what.

export function boxPolygon({
  x,
  y,
  width,
  height,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
}): Polygon {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

/** A circle as a polygon of 32 corners, a little outside the circle. */
export function circlePolygon({ x, y }: ScreenPoint, radius: number): Polygon {
  const outer = radius / Math.cos(Math.PI / 32);
  return Array.from({ length: 32 }, (_, i) => {
    const angle = (2 * Math.PI * i) / 32;
    return { x: x + outer * Math.cos(angle), y: y + outer * Math.sin(angle) };
  });
}
