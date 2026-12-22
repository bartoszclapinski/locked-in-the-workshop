import type { ScreenPoint } from '../../../shared/iso/iso';
import type { Box } from '../hudLayout';

// For tests: how the boxes of the ending film lie to each other.

const ROUNDING = 1e-6;

export const middleOf = ({ x, y, width, height }: Box): ScreenPoint => ({
  x: x + width / 2,
  y: y + height / 2,
});

export const touches = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export const contains = (box: Box, { x, y }: ScreenPoint): boolean =>
  x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;

export const isInside = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x - ROUNDING &&
  inner.y >= outer.y - ROUNDING &&
  inner.x + inner.width <= outer.x + outer.width + ROUNDING &&
  inner.y + inner.height <= outer.y + outer.height + ROUNDING;
