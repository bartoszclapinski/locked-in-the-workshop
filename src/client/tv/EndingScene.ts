import * as Phaser from 'phaser';
import { elfColors, palette } from '../common/palette';
import { DOT_RADIUS } from './doneLayout';
import { FLIGHT_MS, sleighAt } from './endingFlight';
import { endingLayout, type EndingText } from './endingLayout';
import { skyShapes } from './endingShapes';
import { sameEnding, type EndingView } from './endingView';
import type { Shape } from './roomShapes';
import type { TvScreen } from './roomView';
import {
  addBackground,
  addLanguageLabel,
  addSoundLine,
  addStatusPill,
  addText,
  fitCamera,
  measureText,
  pictureScale,
} from './sceneParts';
import { WIDTH } from './screen';
import { sleighShapes } from './sleighShapes';
import { strings } from './strings';

const COLORS: Record<EndingText['part'], string> = {
  heading: palette.gold.css,
  title: palette.cream.css,
  sentence: palette.cream.css,
  times: palette.soft.css,
  again: palette.cream.css,
};

/** The end of the story. The picture is drawn once; only the sleigh moves, and after its flight nothing does. */
export class EndingScene extends Phaser.Scene {
  private sleigh!: Phaser.GameObjects.Graphics;
  /** The texts, the dots, the language label and the status; drawn again only when one of them or the size changes. */
  private texts!: Phaser.GameObjects.Container;
  /** When the scene opened; `null` before its first frame. Another view or size does not start the flight again. */
  private openedAt: number | null = null;
  private hasLanded = false;
  private drawn: EndingView | null = null;
  private drawnScale = 0;

  constructor(
    private readonly currentView: () => TvScreen,
    private readonly onSwitchLanguage: () => void,
  ) {
    super('ending');
  }

  /** Runs at every ending, so nothing may be left from the previous one. */
  create(): void {
    addBackground(this, { key: 'ending-background', x: 0.5, y: 0.5 });
    fill(this.add.graphics(), skyShapes());
    this.sleigh = fill(this.add.graphics(), sleighShapes());
    this.texts = this.add.container();
    this.openedAt = null;
    this.hasLanded = false;
    this.drawn = null;
    this.drawnScale = 0;
  }

  override update(time: number): void {
    const view = this.currentView();
    if (view.scene !== 'ending') {
      this.scene.start(view.scene);
      return;
    }
    const scale = pictureScale(this);
    const isResized = scale !== this.drawnScale;
    if (isResized) {
      this.drawnScale = scale;
      fitCamera(this);
    }
    if (view !== this.drawn || isResized) this.show(view, isResized);
    if (!this.hasLanded) this.fly(time);
  }

  private fly(time: number): void {
    this.openedAt ??= time;
    const elapsed = time - this.openedAt;
    const { x, y } = sleighAt(elapsed);
    this.sleigh.setPosition(x, y);
    this.hasLanded = elapsed >= FLIGHT_MS;
  }

  private show(view: EndingView, isResized: boolean): void {
    // Texts are textures, made for the size of the picture.
    if (isResized || this.drawn === null || !sameEnding(this.drawn, view)) this.drawTexts(view);
    this.drawn = view;
  }

  private drawTexts(view: EndingView): void {
    const { texts, dots } = endingLayout(view, measureText);
    this.texts.removeAll(true);
    for (const { part, text, size, bold, centerY } of texts) {
      this.texts.add(addText(this, WIDTH / 2, centerY, text, size, COLORS[part], bold).setOrigin(0.5));
    }
    const g = this.add.graphics();
    dots.forEach(({ x, y }, i) => {
      const elf = view.elves[i];
      if (elf !== undefined) g.fillStyle(elfColors[elf].hex).fillCircle(x, y, DOT_RADIUS);
    });
    this.texts.add(g);
    this.texts.add(addLanguageLabel(this, strings[view.language].switchLanguage, this.onSwitchLanguage));
    if (view.status !== '') this.texts.add(addStatusPill(this, view.status));
    this.texts.add(addSoundLine(this, view.soundLine));
  }
}

function fill(g: Phaser.GameObjects.Graphics, shapes: readonly Shape[]): Phaser.GameObjects.Graphics {
  for (const { points, fill: color, alpha = 1 } of shapes) {
    const corners = points.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
    g.fillStyle(color, alpha).fillPoints(corners, true);
  }
  return g;
}
