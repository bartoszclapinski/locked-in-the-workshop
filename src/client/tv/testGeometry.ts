import type { ScreenPoint } from '../../shared/iso/iso';

// Distances between shapes on the screen, for the tests of what may not touch what.

export type Polygon = readonly ScreenPoint[];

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

/** 0 when they overlap or one is inside the other. */
export function distance(a: Polygon, b: Polygon): number {
  if (a.some((point) => isInside(point, b)) || b.some((point) => isInside(point, a))) return 0;
  let least = Infinity;
  for (const [p, q] of edges(a)) {
    for (const [r, s] of edges(b)) least = Math.min(least, segmentDistance(p, q, r, s));
  }
  return least;
}

function edges(polygon: Polygon): [ScreenPoint, ScreenPoint][] {
  return polygon.map((point, i) => [point, polygon[(i + 1) % polygon.length] ?? point]);
}

/** Even-odd rule; a point on an edge may count either way, but then the edges touch and the distance is 0. */
function isInside({ x, y }: ScreenPoint, polygon: Polygon): boolean {
  let inside = false;
  for (const [p, q] of edges(polygon)) {
    if (p.y > y !== q.y > y && x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x) inside = !inside;
  }
  return inside;
}

function segmentDistance(p: ScreenPoint, q: ScreenPoint, r: ScreenPoint, s: ScreenPoint): number {
  if (crosses(p, q, r, s)) return 0;
  return Math.min(
    pointDistance(p, r, s),
    pointDistance(q, r, s),
    pointDistance(r, p, q),
    pointDistance(s, p, q),
  );
}

function cross(o: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function crosses(p: ScreenPoint, q: ScreenPoint, r: ScreenPoint, s: ScreenPoint): boolean {
  const [d1, d2, d3, d4] = [cross(r, s, p), cross(r, s, q), cross(p, q, r), cross(p, q, s)];
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function pointDistance(point: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = dx * dx + dy * dy;
  const t =
    length === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}
