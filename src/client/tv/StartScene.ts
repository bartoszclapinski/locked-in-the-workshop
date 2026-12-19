import * as Phaser from 'phaser';
import type { TvPlayer } from '../../shared/game/tvView';
import { elfColors, palette } from '../common/palette';
import { strings as elfNames } from '../common/strings';
import { drawElf } from './drawElf';
import { fitName } from './fitName';
import { PADDING, addBackground, addLanguageLabel, addStatusPill, addText, measureBold } from './sceneParts';
import { WIDTH } from './screen';
import type { StartView, TvScreen } from './startView';
import { strings } from './strings';

const ELF = { width: 60, scale: 2, top: 330 };
/** Six columns fit between the paddings. */
const COLUMN_WIDTH = (WIDTH - 2 * PADDING) / 6;
const TEXT_WIDTH = COLUMN_WIDTH - 12;
const NAME = { y: 524, sizes: [30, 26, 23, 20] };
const SKILL = { y: 562, sizes: [24, 22, 20] };

/** The temporary screen after Start: who plays which elf. S-04 replaces it with the room. */
export class StartScene extends Phaser.Scene {
  private changing!: Phaser.GameObjects.Container;
  private drawn: StartView | null = null;

  constructor(
    private readonly currentView: () => TvScreen,
    private readonly onSwitchLanguage: () => void,
  ) {
    super('start');
  }

  /** Runs at every start of a game, so nothing may be left from the previous one. */
  create(): void {
    addBackground(this);
    this.changing = this.add.container();
    this.drawn = null;
  }

  override update(): void {
    const view = this.currentView();
    if (view.scene !== 'start') {
      this.scene.start(view.scene);
      return;
    }
    if (view === this.drawn) return;
    this.drawn = view;
    this.changing.removeAll(true);
    const t = strings[view.language];
    this.changing.add([
      addLanguageLabel(this, t.switchLanguage, this.onSwitchLanguage),
      addText(this, WIDTH / 2, 210, t.started, 112, palette.cream.css, true).setOrigin(0.5),
    ]);
    view.players.forEach((player, index) => {
      const fromMiddle = index - (view.players.length - 1) / 2;
      this.drawPlayer(player, WIDTH / 2 + fromMiddle * COLUMN_WIDTH, view);
    });
    if (view.status !== '') this.changing.add(addStatusPill(this, view.status));
  }

  private drawPlayer({ name, elf }: TvPlayer, centerX: number, { language }: StartView): void {
    const color = elfColors[elf];
    const picture = this.add.graphics({ x: centerX - (ELF.width * ELF.scale) / 2, y: ELF.top });
    drawElf(picture.setScale(ELF.scale), 0, 0, color.hex);
    this.changing.add(picture);
    const texts = [
      { content: name, ...NAME, color: palette.cream.css },
      { content: elfNames[language][elf], ...SKILL, color: color.css },
    ];
    for (const { content, y, sizes, color: textColor } of texts) {
      const { text, size } = fitName(content, TEXT_WIDTH, sizes, measureBold);
      this.changing.add(addText(this, centerX, y, text, size, textColor, true).setOrigin(0.5));
    }
  }
}
