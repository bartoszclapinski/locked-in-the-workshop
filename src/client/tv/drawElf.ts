import type * as Phaser from 'phaser';
import { palette } from '../common/palette';

/** The ellipse under the feet, in pixels of the 60×78 drawing. */
export interface ElfShadow {
  readonly width: number;
  readonly height: number;
  readonly alpha: number;
}

/** In the lobby, on the map and at the end. */
export const SMALL_SHADOW: ElfShadow = { width: 34, height: 10, alpha: 0.3 };
/** In a room, as in `scene()` of file 01 of the design. */
export const ROOM_SHADOW: ElfShadow = { width: 38, height: 18, alpha: 0.28 };

/** The elf from the design (a 60×78 drawing) with its top-left corner at `x`, `y`. */
export function drawElf(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  color: number,
  shadow: ElfShadow = SMALL_SHADOW,
): void {
  const { cream, skin, tile } = palette;
  g.fillStyle(0x000000, shadow.alpha).fillEllipse(x + 30, y + 73, shadow.width, shadow.height);
  g.fillStyle(color).fillRoundedRect(x + 16, y + 40, 28, 33, 12);
  g.fillStyle(0x000000, 0.22).fillRect(x + 16, y + 55, 28, 5);
  g.fillStyle(skin.hex).fillCircle(x + 30, y + 31, 12);
  g.fillStyle(color).fillTriangle(x + 17, y + 27, x + 43, y + 27, x + 35, y + 3);
  g.fillStyle(cream.hex).fillRoundedRect(x + 15, y + 23, 30, 7, 3.5);
  g.fillStyle(cream.hex).fillCircle(x + 35, y + 4, 4.5);
  g.fillStyle(tile.hex).fillCircle(x + 25.5, y + 33, 1.8);
  g.fillStyle(tile.hex).fillCircle(x + 34.5, y + 33, 1.8);
}

/** In pixels of the screen. */
export const MAGNIFIER_WIDTH = 34;

/**
 * The bubble from the design, 34×28 px, above an elf whose player is looking at a close-up. `x` is its middle, `y` the
 * height of the feet and `px` the size of one pixel of the screen, both in the units of `g`.
 */
export function drawMagnifier(g: Phaser.GameObjects.Graphics, x: number, y: number, px: number): void {
  const { cream, tile } = palette;
  const box = [x - (MAGNIFIER_WIDTH / 2) * px, y - 114 * px, MAGNIFIER_WIDTH * px, 28 * px, 14 * px] as const;
  g.fillStyle(cream.hex).fillRoundedRect(...box);
  g.lineStyle(px, tile.hex).strokeRoundedRect(...box);
  g.lineStyle(2.5 * px, tile.hex).strokeCircle(x - 2 * px, y - 102 * px, 6 * px);
  g.lineStyle(3 * px, tile.hex).lineBetween(x + 2.5 * px, y - 97.5 * px, x + 8 * px, y - 92 * px);
}
