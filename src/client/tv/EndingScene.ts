import * as Phaser from 'phaser';
import { FILM_MS } from '../../shared/game/film';
import { elfColors, palette } from '../common/palette';
import { DOT_RADIUS } from './doneLayout';
import { endingLayout, type EndingText } from './endingLayout';
import { skyShapes } from './endingShapes';
import { sameEnding, type EndingView } from './endingView';
import { distantSleigh } from './film/farewell';
import type { TvScreen } from './roomView';
import {
  addBackground,
  addLanguageLabel,
  addSoundLine,
  addStatusPill,
  addText,
  fillShapes,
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

/** The results after the ending film, in its last picture. Nothing moves. */
export class EndingScene extends Phaser.Scene {
  /** The texts, the dots, the language label and the status; drawn again only when one of them or the size changes. */
  private texts!: Phaser.GameObjects.Container;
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
    fillShapes(this.add.graphics(), skyShapes());
    const { x, y, scale } = distantSleigh(FILM_MS);
    fillShapes(this.add.graphics(), sleighShapes()).setPosition(x, y).setScale(scale);
    this.texts = this.add.container();
    this.drawn = null;
    this.drawnScale = 0;
  }

  override update(): void {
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
