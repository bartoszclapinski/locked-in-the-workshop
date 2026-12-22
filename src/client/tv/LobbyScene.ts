import * as Phaser from 'phaser';
import { elfColors, palette } from '../common/palette';
import { drawElf } from './drawElf';
import { fitName } from './fitName';
import { hintLines } from './hintLines';
import type { LobbyTile, LobbyView } from './lobbyView';
import { qrMatrix } from './qrMatrix';
import { secondLine } from './secondLine';
import {
  NAPPING_ALPHA,
  PADDING,
  SMALL,
  addBackground,
  addLanguageLabel,
  addStatusPill,
  addText,
  createTexture,
  fitCamera,
  measureBold,
  measureText,
  pictureScale,
} from './sceneParts';
import { HEIGHT, WIDTH } from './screen';
import type { TvScreen } from './roomView';
import { strings } from './strings';

// Layout from the design: padding 72, left column 560, gap 64.
const LEFT = PADDING;
const LEFT_WIDTH = 560;
const RIGHT = LEFT + LEFT_WIDTH + 64;
const RIGHT_EDGE = WIDTH - PADDING;
const BOTTOM = HEIGHT - PADDING;

/** 29 modules and a quiet zone of 4 on each side, 6 px per module; scannable from the sofa. */
const QR_SIDE = 222;
const QUIET_MODULES = 4;
const JOIN_TEXT_X = LEFT + QR_SIDE + 24;

const CODE_BOX = { width: 62, height: 74, gap: 8, radius: 12 };

/** The title takes two lines; a wider font of the device makes it smaller instead of adding a third one. */
const TITLE = { size: 88, step: 4, lines: 2 };

/** Height: 10 px less than in the design, which leaves room for two lines of the hint. */
const TILE = { width: 249, height: 132, gap: 14, radius: 22, padding: 20 };
const TILES_TOP = 130;
const ELF = { width: 60, height: 78, gap: 16 };
const NAME_SIZES = [26, 23, 20];
const SKILL_SIZES = [24, 22, 20];
const NAME_WIDTH = TILE.width - 2 * TILE.padding - ELF.width - ELF.gap;

const READY_MARK = { radius: 11, margin: 12 };
const HINT = { paddingX: 20, paddingY: 10, lineHeight: 30, radius: 28 };
const HINT_WIDTH = RIGHT_EDGE - RIGHT - 2 * HINT.paddingX;

/** Under both columns, which always end at the bottom, so the level and the reminder of full screen never move. */
const LEVEL_TOP = BOTTOM + 6;

/**
 * Above the tagline: the margins under both columns belong to the reminder of full screen and the level alone. Not with
 * the status pill, which would cover it.
 */
const SOUND_LINE = { top: 24, size: 18 };

/** The key M, or instead of it the request to turn on the sound or the note after M. */
const soundOrKey = ({ soundLine, musicKey }: LobbyView): string => (soundLine === '' ? musicKey : soundLine);

const EMPTY_TILE_KEY = 'lobby-empty-tile';

/** How to join (left) and who is already in (right). Redraws only when the view or the size of the drawing changes. */
export class LobbyScene extends Phaser.Scene {
  private changing!: Phaser.GameObjects.Container;
  private drawn: LobbyView | null = null;
  private drawnScale = 0;

  constructor(
    private readonly currentView: () => TvScreen,
    private readonly onSwitchLanguage: () => void,
  ) {
    super('lobby');
  }

  /** Runs again when a game ends, so nothing may be left from the previous lobby. */
  create(): void {
    addBackground(this, { key: 'lobby-background', x: 0.3, y: 0.4 });
    this.changing = this.add.container();
    this.drawn = null;
    this.drawnScale = 0;
  }

  override update(): void {
    const view = this.currentView();
    if (view.scene !== 'lobby') {
      this.scene.start(view.scene);
      return;
    }
    const scale = pictureScale(this);
    if (view === this.drawn && scale === this.drawnScale) return;
    this.changing.removeAll(true);
    if (scale !== this.drawnScale) {
      fitCamera(this);
      this.createEmptyTileTexture(scale);
    }
    this.drawn = view;
    this.drawnScale = scale;
    this.drawHeadings(strings[view.language]);
    this.changing.add(addLanguageLabel(this, strings[view.language].switchLanguage, this.onSwitchLanguage));
    if (view.joinUrl !== null) {
      this.drawQr(view.joinUrl);
      this.drawAddressAndCode(view);
    }
    if (view.notice !== '') this.drawNotice(view.notice);
    this.changing.add(
      addText(this, RIGHT_EDGE, 78, view.counter, SMALL, palette.gold.css, true).setOrigin(1, 0),
    );
    view.tiles.forEach((tile, index) => this.drawTile(tile, index, view));
    if (view.hint !== '') this.drawHint(view.hint, strings[view.language].start);
    this.changing.add(addText(this, RIGHT, LEVEL_TOP, view.level, SMALL, palette.soft.css));
    this.changing.add(addText(this, LEFT, LEVEL_TOP, view.fullScreen, SMALL, palette.soft.css));
    if (view.status !== '') this.changing.add(addStatusPill(this, view.status));
    else
      this.changing.add(
        addText(this, LEFT, SOUND_LINE.top, soundOrKey(view), SOUND_LINE.size, palette.muted.css),
      );
  }

  private drawHeadings(t: typeof strings.pl): void {
    const title = addText(this, LEFT, 84, t.title, TITLE.size, palette.cream.css, true)
      .setWordWrapWidth(LEFT_WIDTH)
      .setLineSpacing(-26);
    for (let size = TITLE.size; title.getWrappedText().length > TITLE.lines && size > TITLE.step;) {
      size -= TITLE.step;
      title.setFontSize(size);
    }
    this.changing.add([
      addText(this, LEFT, 64, t.tagline.toUpperCase(), SMALL, palette.gold.css, true).setLetterSpacing(2),
      title,
      addText(this, LEFT, 316, t.description, SMALL, palette.soft.css).setWordWrapWidth(LEFT_WIDTH),
      addText(this, RIGHT, 70, t.elves, 30, palette.cream.css, true),
    ]);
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
      addText(this, JOIN_TEXT_X, top + 8, t.goTo, SMALL, palette.soft.css),
      addText(this, JOIN_TEXT_X, top + 40, view.address, 26, palette.cream.css, true),
      addText(this, JOIN_TEXT_X, top + 76, t.typeCode, SMALL, palette.soft.css),
    ]);
    const boxTop = BOTTOM - CODE_BOX.height - 8;
    const boxes = this.add.graphics().fillStyle(palette.cream.hex);
    this.changing.add(boxes);
    view.codeLetters.forEach((letter, i) => {
      const x = JOIN_TEXT_X + i * (CODE_BOX.width + CODE_BOX.gap);
      boxes.fillRoundedRect(x, boxTop, CODE_BOX.width, CODE_BOX.height, CODE_BOX.radius);
      const centerX = x + CODE_BOX.width / 2;
      const centerY = boxTop + CODE_BOX.height / 2 - 2;
      this.changing.add(addText(this, centerX, centerY, letter, 46, palette.night.css, true).setOrigin(0.5));
    });
  }

  private drawNotice(notice: string): void {
    const text = addText(this, LEFT, BOTTOM, notice, 34, palette.gold.css, true);
    this.changing.add(text.setWordWrapWidth(LEFT_WIDTH).setOrigin(0, 1));
  }

  private drawTile(tile: LobbyTile | null, index: number, { language }: LobbyView): void {
    const x = RIGHT + (index % 2) * (TILE.width + TILE.gap);
    const y = TILES_TOP + Math.floor(index / 2) * (TILE.height + TILE.gap);
    const centerY = y + TILE.height / 2;
    if (tile === null) {
      const { emptyPlace } = strings[language];
      const label = addText(this, x + TILE.width / 2, centerY, emptyPlace, SMALL, palette.muted.css);
      const border = this.add.image(x, y, EMPTY_TILE_KEY).setOrigin(0);
      this.changing.add([border.setScale(1 / pictureScale(this)), label.setOrigin(0.5)]);
      return;
    }
    const { name, elf, ready, connected } = tile;
    const box = this.add.container().setAlpha(connected ? 1 : NAPPING_ALPHA);
    this.changing.add(box);
    const color = elf === null ? palette.elfGray : elfColors[elf];
    const g = this.add.graphics().fillStyle(palette.tile.hex);
    g.fillRoundedRect(x, y, TILE.width, TILE.height, TILE.radius);
    drawElf(g, x + TILE.padding, centerY - ELF.height / 2, color.hex);
    if (ready) this.drawReadyMark(g, x + TILE.width, y);
    box.add(g);

    const textX = x + TILE.padding + ELF.width + ELF.gap;
    const line = secondLine(language, tile);
    if (line === '') {
      box.add(this.fittedText(name, textX, centerY, NAME_SIZES, palette.cream.css));
    } else {
      box.add([
        this.fittedText(name, textX, centerY - 15, NAME_SIZES, palette.cream.css),
        this.fittedText(line, textX, centerY + 17, SKILL_SIZES, color.css),
      ]);
    }
  }

  /** One bold line of a tile, next to the elf. */
  private fittedText(
    content: string,
    x: number,
    centerY: number,
    sizes: readonly number[],
    color: string,
  ): Phaser.GameObjects.Text {
    const { text, size } = fitName(content, NAME_WIDTH, sizes, measureBold);
    return addText(this, x, centerY, text, size, color, true).setOrigin(0, 0.5);
  }

  /** A gold circle with a check mark in the top right corner of a tile. */
  private drawReadyMark(g: Phaser.GameObjects.Graphics, right: number, top: number): void {
    const x = right - READY_MARK.margin - READY_MARK.radius;
    const y = top + READY_MARK.margin + READY_MARK.radius;
    g.fillStyle(palette.gold.hex).fillCircle(x, y, READY_MARK.radius);
    g.lineStyle(3, palette.night.hex);
    g.beginPath();
    g.moveTo(x - 5, y);
    g.lineTo(x - 1.5, y + 4);
    g.lineTo(x + 5, y - 4);
    g.strokePath();
  }

  /** A dark pill that ends at the bottom of the column. */
  private drawHint(hint: string, boldWord: string): void {
    const measure = (text: string, bold: boolean): number => measureText(text, SMALL, bold);
    const lines = hintLines(hint, boldWord, HINT_WIDTH, measure);
    const width = Math.max(...lines.flat().map(({ text, bold, x }) => x + measure(text, bold)));
    const height = lines.length * HINT.lineHeight + 2 * HINT.paddingY;
    const top = BOTTOM - height;
    const pill = this.add.graphics().fillStyle(palette.tile.hex);
    pill.fillRoundedRect(RIGHT, top, width + 2 * HINT.paddingX, height, Math.min(HINT.radius, height / 2));
    this.changing.add(pill);
    lines.forEach((line, row) => {
      const centerY = top + HINT.paddingY + (row + 0.5) * HINT.lineHeight - 2;
      for (const { text, bold, x } of line) {
        const color = bold ? palette.cream.css : palette.soft.css;
        const label = addText(this, RIGHT + HINT.paddingX + x, centerY, text, SMALL, color, bold);
        this.changing.add(label.setOrigin(0, 0.5));
      }
    });
  }

  /** A canvas texture, because Phaser `Graphics` has no dashed lines. No image may use the previous one any more. */
  private createEmptyTileTexture(scale: number): void {
    if (this.textures.exists(EMPTY_TILE_KEY)) this.textures.remove(EMPTY_TILE_KEY);
    const [width, height] = [Math.ceil(TILE.width * scale), Math.ceil(TILE.height * scale)];
    createTexture(this, EMPTY_TILE_KEY, width, height, (ctx) => {
      ctx.scale(scale, scale);
      ctx.strokeStyle = palette.tileBorder.css;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.roundRect(1, 1, TILE.width - 2, TILE.height - 2, TILE.radius - 1);
      ctx.stroke();
    });
  }
}
