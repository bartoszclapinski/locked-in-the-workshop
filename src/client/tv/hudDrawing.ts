import type * as Phaser from 'phaser';
import { palette } from '../common/palette';
import { SAFE_DOT, SAFE_PILL_ALPHA } from './decorColors';
import { TIMER, timerLayout, type HudLayout } from './hudLayout';
import { addText } from './sceneParts';

// The HUD of a room: number, name and safe are drawn again only when they change, the timer one digit at a time.

export function drawHud(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  layout: HudLayout,
): void {
  container.removeAll(true);
  const { number, name, safe } = layout;
  if (number !== null) {
    const { x, centerY, text, size } = number;
    container.add(addText(scene, x, centerY, text, size, palette.gold.css).setOrigin(0, 0.5));
  }
  if (name !== null) {
    const { x, centerY, text, size } = name;
    container.add(addText(scene, x, centerY, text, size, palette.cream.css, true).setOrigin(0, 0.5));
  }
  if (safe === null) return;
  const { pill, dot, text, open } = safe;
  const g = scene.add.graphics();
  g.fillStyle(palette.night.hex, SAFE_PILL_ALPHA).fillRoundedRect(
    pill.x,
    pill.y,
    pill.width,
    pill.height,
    pill.height / 2,
  );
  g.fillStyle(open ? SAFE_DOT.open : SAFE_DOT.locked).fillCircle(dot.x, dot.y, dot.radius);
  container.add(g);
  container.add(
    addText(scene, text.x, text.centerY, text.text, text.size, palette.cream.css).setOrigin(0, 0.5),
  );
}

/** The pill of the time: every character is its own text, so a second changes only the digits that are different. */
export class TimerDrawing {
  private cells: Phaser.GameObjects.Text[] = [];
  private shown = '';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly container: Phaser.GameObjects.Container,
  ) {}

  /** The text on the screen; empty before the first one. */
  get time(): string {
    return this.shown;
  }

  /** Everything again: a new scene, another scale of the picture, or another number of characters. */
  build(time: string): void {
    this.container.removeAll(true);
    const { pill, centerY, cells } = timerLayout(time);
    const g = this.scene.add.graphics();
    g.fillStyle(palette.cream.hex).fillRoundedRect(pill.x, pill.y, pill.width, pill.height, pill.height / 2);
    this.container.add(g);
    this.cells = cells.map(({ text, centerX }) =>
      addText(this.scene, centerX, centerY, text, TIMER.size, palette.night.css, true).setOrigin(0.5),
    );
    this.container.add(this.cells);
    this.shown = time;
  }

  /** Only the characters that are different; nothing when the time is the same, as in almost every frame. */
  show(time: string): void {
    if (time === this.shown) return;
    if (time.length !== this.shown.length) {
      this.build(time);
      return;
    }
    [...time].forEach((char, i) => {
      if (char !== this.shown[i]) this.cells[i]?.setText(char);
    });
    this.shown = time;
  }
}
