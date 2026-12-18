import * as Phaser from 'phaser';
import { palette } from '../common/palette';
import { t } from './strings';
import type { TvTexts } from './tvTexts';

const WIDTH = 1280;
const FONT = 'system-ui, sans-serif';

/** Temporary scene for S-01: proves the TV is connected and sees phone pings. Replaced by the Lobby in S-02. */
export class ConnectionTestScene extends Phaser.Scene {
  private statusText!: Phaser.GameObjects.Text;
  private phonesText!: Phaser.GameObjects.Text;
  private noticeText!: Phaser.GameObjects.Text;

  constructor(private readonly readTexts: (now: number) => TvTexts) {
    super('connection-test');
  }

  create(): void {
    const cream = palette.cream.css;
    const centered = (y: number, size: number, color: string): Phaser.GameObjects.Text =>
      this.add.text(WIDTH / 2, y, '', { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0.5);

    centered(200, 72, cream).setText(t.title).setFontStyle('bold');
    this.statusText = centered(340, 36, cream);
    this.phonesText = centered(410, 36, cream);
    this.noticeText = centered(540, 56, palette.gold.css).setFontStyle('bold');
  }

  override update(): void {
    const texts = this.readTexts(performance.now());
    this.statusText.setText(texts.status);
    this.phonesText.setText(texts.phones);
    this.noticeText.setText(texts.notice);
  }
}
