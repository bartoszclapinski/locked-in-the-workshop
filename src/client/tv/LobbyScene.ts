import * as Phaser from 'phaser';
import { palette } from '../common/palette';
import { drawElf } from './drawElf';
import { fitName } from './fitName';
import type { LobbyView } from './lobbyView';
import { qrMatrix } from './qrMatrix';
import type { TvScreen } from './startView';
import { strings } from './strings';

const FONT = 'system-ui, sans-serif';
const WIDTH = 1280;
const HEIGHT = 720;

// Layout from the design: padding 72, left column 560, gap 64.
const PADDING = 72;
const LEFT = PADDING;
const LEFT_WIDTH = 560;
const RIGHT = LEFT + LEFT_WIDTH + 64;
const RIGHT_EDGE = WIDTH - PADDING;
const BOTTOM = HEIGHT - PADDING;

/** Smallest text readable from the sofa. */
const SMALL = 24;

/** 29 modules and a quiet zone of 4 on each side, 6 px per module; scannable from the sofa. */
const QR_SIDE = 222;
const QUIET_MODULES = 4;
const JOIN_TEXT_X = LEFT + QR_SIDE + 24;

const CODE_BOX = { width: 62, height: 74, gap: 8, radius: 12 };

/** The title takes two lines; a wider system font makes it smaller instead of adding a third one. */
const TITLE = { size: 88, step: 4, lines: 2 };

const TILE = { width: 249, height: 142, gap: 14, radius: 22, padding: 20 };
const TILES_TOP = 130;
const ELF = { width: 60, height: 78, gap: 16 };
const NAME_SIZES = [26, 23, 20];
const NAME_WIDTH = TILE.width - 2 * TILE.padding - ELF.width - ELF.gap;

const BACKGROUND_KEY = 'lobby-background';
const EMPTY_TILE_KEY = 'lobby-empty-tile';

/** How to join (left) and who is already in (right). Redraws only when the view changes. */
export class LobbyScene extends Phaser.Scene {
  private changing!: Phaser.GameObjects.Container;
  private drawn: LobbyView | null = null;
  private readonly measureContext = document.createElement('canvas').getContext('2d');

  constructor(
    private readonly currentView: () => TvScreen,
    private readonly onSwitchLanguage: () => void,
  ) {
    super('lobby');
  }

  create(): void {
    this.createBackgroundTexture();
    this.createEmptyTileTexture();
    this.add.image(0, 0, BACKGROUND_KEY).setOrigin(0);
    this.changing = this.add.container();
  }

  override update(): void {
    const view = this.currentView();
    if (view.scene !== 'lobby' || view === this.drawn) return;
    this.drawn = view;
    this.changing.removeAll(true);
    this.drawHeadings(strings[view.language]);
    this.drawLanguageLabel(strings[view.language].switchLanguage);
    if (view.joinUrl !== null) {
      this.drawQr(view.joinUrl);
      this.drawAddressAndCode(view);
    }
    if (view.notice !== '') this.drawNotice(view.notice);
    this.changing.add(this.text(RIGHT_EDGE, 78, view.counter, SMALL, palette.gold.css, true).setOrigin(1, 0));
    view.tiles.forEach((tile, index) => this.drawTile(tile?.name ?? null, index, view));
    if (view.status !== '') this.drawStatus(view.status);
  }

  private text(
    x: number,
    y: number,
    content: string,
    size: number,
    color: string,
    bold = false,
  ): Phaser.GameObjects.Text {
    return this.add.text(x, y, content, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: bold ? 'bold' : 'normal',
      color,
      // Keeps the accents of Ż, Ó and Ś inside the text canvas.
      padding: { top: 4 },
    });
  }

  private drawHeadings(t: typeof strings.pl): void {
    const title = this.text(LEFT, 92, t.title, TITLE.size, palette.cream.css, true)
      .setWordWrapWidth(LEFT_WIDTH)
      .setLineSpacing(-26);
    for (let size = TITLE.size; title.getWrappedText().length > TITLE.lines && size > TITLE.step;) {
      size -= TITLE.step;
      title.setFontSize(size);
    }
    this.changing.add([
      this.text(LEFT, 64, t.tagline.toUpperCase(), SMALL, palette.gold.css, true).setLetterSpacing(2),
      title,
      this.text(LEFT, 316, t.description, SMALL, palette.soft.css).setWordWrapWidth(LEFT_WIDTH),
      this.text(RIGHT, 70, t.elves, 30, palette.cream.css, true),
    ]);
  }

  /** Quiet, above the counter; the status pill in the middle does not reach it. */
  private drawLanguageLabel(content: string): void {
    const label = this.text(RIGHT_EDGE, 34, content, SMALL, palette.muted.css).setOrigin(1, 0);
    label.setInteractive({ useHandCursor: true }).on('pointerdown', this.onSwitchLanguage);
    this.changing.add(label);
  }

  private drawQr(joinUrl: string): void {
    const qr = qrMatrix(joinUrl);
    const module = Math.floor(QR_SIDE / (qr.size + 2 * QUIET_MODULES));
    const margin = Math.floor((QR_SIDE - qr.size * module) / 2);
    const top = BOTTOM - QR_SIDE;
    const g = this.add.graphics();
    g.fillStyle(palette.cream.hex).fillRoundedRect(LEFT, top, QR_SIDE, QR_SIDE, 16);
    g.fillStyle(palette.night.hex);
    for (let row = 0; row < qr.size; row++) {
      for (let col = 0; col < qr.size; col++) {
        if (!qr.isDark(row, col)) continue;
        g.fillRect(LEFT + margin + col * module, top + margin + row * module, module, module);
      }
    }
    this.changing.add(g);
  }

  private drawAddressAndCode(view: LobbyView): void {
    const t = strings[view.language];
    const top = BOTTOM - QR_SIDE;
    this.changing.add([
      this.text(JOIN_TEXT_X, top + 8, t.goTo, SMALL, palette.soft.css),
      this.text(JOIN_TEXT_X, top + 40, view.address, 26, palette.cream.css, true),
      this.text(JOIN_TEXT_X, top + 76, t.typeCode, SMALL, palette.soft.css),
    ]);
    const boxTop = BOTTOM - CODE_BOX.height - 8;
    const boxes = this.add.graphics().fillStyle(palette.cream.hex);
    this.changing.add(boxes);
    view.codeLetters.forEach((letter, i) => {
      const x = JOIN_TEXT_X + i * (CODE_BOX.width + CODE_BOX.gap);
      boxes.fillRoundedRect(x, boxTop, CODE_BOX.width, CODE_BOX.height, CODE_BOX.radius);
      const centerX = x + CODE_BOX.width / 2;
      const centerY = boxTop + CODE_BOX.height / 2 - 2;
      this.changing.add(this.text(centerX, centerY, letter, 46, palette.night.css, true).setOrigin(0.5));
    });
  }

  private drawNotice(notice: string): void {
    const text = this.text(LEFT, BOTTOM, notice, 34, palette.gold.css, true);
    this.changing.add(text.setWordWrapWidth(LEFT_WIDTH).setOrigin(0, 1));
  }

  private drawTile(name: string | null, index: number, { language }: LobbyView): void {
    const x = RIGHT + (index % 2) * (TILE.width + TILE.gap);
    const y = TILES_TOP + Math.floor(index / 2) * (TILE.height + TILE.gap);
    const centerY = y + TILE.height / 2;
    if (name === null) {
      const label = this.text(
        x + TILE.width / 2,
        centerY,
        strings[language].emptyPlace,
        SMALL,
        palette.muted.css,
      );
      this.changing.add([this.add.image(x, y, EMPTY_TILE_KEY).setOrigin(0), label.setOrigin(0.5)]);
      return;
    }
    const g = this.add.graphics().fillStyle(palette.tile.hex);
    g.fillRoundedRect(x, y, TILE.width, TILE.height, TILE.radius);
    drawElf(g, x + TILE.padding, centerY - ELF.height / 2, palette.elfGray.hex);
    const fitted = fitName(name, NAME_WIDTH, NAME_SIZES, (text, size) => this.measureBold(text, size));
    const nameX = x + TILE.padding + ELF.width + ELF.gap;
    const label = this.text(nameX, centerY, fitted.text, fitted.size, palette.cream.css, true);
    this.changing.add([g, label.setOrigin(0, 0.5)]);
  }

  private drawStatus(status: string): void {
    const label = this.text(WIDTH / 2, 34, status, 26, palette.night.css, true).setOrigin(0.5);
    const width = label.width + 56;
    const pill = this.add.graphics().fillStyle(palette.gold.hex);
    pill.fillRoundedRect((WIDTH - width) / 2, 10, width, 48, 24);
    this.changing.add([pill, label]);
  }

  private measureBold(text: string, size: number): number {
    if (!this.measureContext) return 0;
    this.measureContext.font = `bold ${size}px ${FONT}`;
    return this.measureContext.measureText(text).width;
  }

  /** `radial-gradient(ellipse 70% 65% at 30% 40%, glow 0%, edge 70%)` from the design. */
  private createBackgroundTexture(): void {
    const texture = this.textures.createCanvas(BACKGROUND_KEY, WIDTH, HEIGHT);
    if (!texture) return;
    const ctx = texture.context;
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.7);
    gradient.addColorStop(0, palette.glow.css);
    gradient.addColorStop(1, palette.edge.css);
    ctx.fillStyle = palette.edge.css;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.translate(0.3 * WIDTH, 0.4 * HEIGHT);
    ctx.scale(0.7 * WIDTH, 0.65 * HEIGHT);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    texture.refresh();
  }

  /** A canvas texture, because Phaser `Graphics` has no dashed lines. */
  private createEmptyTileTexture(): void {
    const texture = this.textures.createCanvas(EMPTY_TILE_KEY, TILE.width, TILE.height);
    if (!texture) return;
    const ctx = texture.context;
    ctx.strokeStyle = palette.tileBorder.css;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.roundRect(1, 1, TILE.width - 2, TILE.height - 2, TILE.radius - 1);
    ctx.stroke();
    texture.refresh();
  }
}
