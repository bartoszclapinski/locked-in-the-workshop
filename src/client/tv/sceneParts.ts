import * as Phaser from 'phaser';
import { palette } from '../common/palette';
import { canvasFont, textFont, textPadding } from './fonts';
import { STATUS } from './hudLayout';
import type { Shape } from './roomShapes';
import { HEIGHT, WIDTH } from './screen';

// Drawing shared by the scenes of the TV.

/** Distance of the content from the edges of the screen. */
export const PADDING = 72;

/** Smallest text readable from the sofa. */
export const SMALL = 24;

/** How visible the tile or the pill of an absent player is; with less "Napping…" cannot be read from the sofa. */
export const NAPPING_ALPHA = 0.6;

/** Pixels of the drawing for one pixel of the layout. */
export const pictureScale = (scene: Phaser.Scene): number => scene.scale.width / WIDTH;

/** Enlarges the layout to the whole drawing. */
export function fitCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0).setZoom(pictureScale(scene));
}

/** A text is a texture, which the camera would only stretch, so it is made for the size of the drawing. */
export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  content: string,
  size: number,
  color: string,
  bold = false,
): Phaser.GameObjects.Text {
  const { family, weight } = textFont(bold);
  return scene.add.text(x, y, content, {
    fontFamily: family,
    fontSize: `${size}px`,
    fontStyle: weight,
    color,
    padding: textPadding(content, size),
    resolution: pictureScale(scene),
  });
}

const measureContext = document.createElement('canvas').getContext('2d');

export function measureText(text: string, size: number, bold: boolean): number {
  if (!measureContext) return 0;
  measureContext.font = canvasFont(size, bold);
  return measureContext.measureText(text).width;
}

export const measureBold = (text: string, size: number): number => measureText(text, size, true);

/**
 * A scene may be created many times, but a texture only once: it belongs to the whole game, and creating an existing
 * one logs an error.
 */
export function createTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  draw(texture.context);
  texture.refresh();
}

/**
 * `radial-gradient(ellipse 70% 65% at x y, glow 0%, edge 70%)` from the design; `x` and `y` are fractions of the screen.
 * Every place of the glow needs its own `key`, because the texture is made once. It has no edges, so it may be stretched.
 */
export function addBackground(scene: Phaser.Scene, glow: { key: string; x: number; y: number }): void {
  createTexture(scene, glow.key, WIDTH, HEIGHT, (ctx) => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.7);
    gradient.addColorStop(0, palette.glow.css);
    gradient.addColorStop(1, palette.edge.css);
    ctx.fillStyle = palette.edge.css;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.translate(glow.x * WIDTH, glow.y * HEIGHT);
    ctx.scale(0.7 * WIDTH, 0.65 * HEIGHT);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
  });
  scene.add.image(0, 0, glow.key).setOrigin(0);
}

/** Where the language label is on the screens without a timer. */
const LABEL_PLACE = { right: WIDTH - PADDING, top: 34 };

/** Quiet, in the top right corner; the status pill in the middle does not reach it. In a room it is under the timer. */
export function addLanguageLabel(
  scene: Phaser.Scene,
  content: string,
  onSwitchLanguage: () => void,
  { right, top } = LABEL_PLACE,
): Phaser.GameObjects.Text {
  const label = addText(scene, right, top, content, SMALL, palette.muted.css).setOrigin(1, 0);
  return label.setInteractive({ useHandCursor: true }).on('pointerdown', onSwitchLanguage);
}

/** Under the strip of the room, which ends at 696: it covers nothing. */
const SOUND_LINE = { y: 704, size: 16 };

/** The request to turn on the sound, or the note after M, small at the bottom; nothing when empty. */
export function addSoundLine(scene: Phaser.Scene, text: string): Phaser.GameObjects.Text[] {
  if (text === '') return [];
  const { y, size } = SOUND_LINE;
  return [addText(scene, WIDTH / 2, y, text, size, palette.muted.css).setOrigin(0.5)];
}

/** The connection status at the top of the screen. */
export function addStatusPill(scene: Phaser.Scene, status: string): Phaser.GameObjects.GameObject[] {
  const { top, height, size, extra } = STATUS;
  const label = addText(scene, WIDTH / 2, top + height / 2, status, size, palette.night.css, true).setOrigin(
    0.5,
  );
  const width = label.width + extra;
  const pill = scene.add.graphics().fillStyle(palette.gold.hex);
  pill.fillRoundedRect((WIDTH - width) / 2, top, width, height, height / 2);
  return [pill, label];
}

/** Draws the shapes once, one over the other; without their outlines. */
export function fillShapes(
  g: Phaser.GameObjects.Graphics,
  shapes: readonly Shape[],
): Phaser.GameObjects.Graphics {
  for (const { points, fill: color, alpha = 1 } of shapes) {
    const corners = points.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
    g.fillStyle(color, alpha).fillPoints(corners, true);
  }
  return g;
}
