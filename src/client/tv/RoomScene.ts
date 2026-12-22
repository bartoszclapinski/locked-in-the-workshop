import * as Phaser from 'phaser';
import { isWithin } from '../../shared/game/light';
import type { Tile } from '../../shared/grid/tile';
import type { TvItem } from '../../shared/game/tvView';
import { project, tileCentre } from '../../shared/iso/iso';
import type { ElfId } from '../../shared/lobby/elves';
import { elfColors, palette } from '../common/palette';
import { itemPictures } from './coveredItems';
import {
  brightness,
  darkAfter,
  darknessAt,
  darknessShapes,
  elfInDarkShapes,
  lightIn,
  type Darkness,
} from './darkness';
import { CARD, DOT_RADIUS, doneLayout, type DoneText } from './doneLayout';
import { timeText, type DoneView } from './doneView';
import { ROOM_SHADOW, drawElf, drawMagnifier } from './drawElf';
import { TimerDrawing, drawHud } from './hudDrawing';
import { LABEL, hudLayout, timerLayout } from './hudLayout';
import { clockSeconds } from './hudView';
import { carriedShapes, inStandingOrder, itemKey, magnifierShift } from './itemShapes';
import { flatShapes, pieceTile, standingPieces, type ObjectPiece } from './objectShapes';
import { PLATE_LINE, plateLineBoxes } from './plateLinesLayout';
import { plateShapes } from './plateShapes';
import { roomProjection, roomShapes, type Shape } from './roomShapes';
import { NO_SLIDES, roomSlidesAfter, type RoomSlides } from './roomSlides';
import {
  sameFurniture,
  sameItems,
  sameLines,
  samePlates,
  sameTexts,
  type RoomView,
  type TvScreen,
} from './roomView';
import {
  NAPPING_ALPHA,
  addBackground,
  addLanguageLabel,
  addSoundLine,
  addStatusPill,
  addText,
  fitCamera,
  measureText,
  pictureScale,
} from './sceneParts';
import { secondLine } from './secondLine';
import { HEIGHT, WIDTH } from './screen';
import { positionAt } from './slide';
import { strings } from './strings';
import { PILL, PILL_TEXT_X, stripPills } from './stripLayout';
import { wallDecorShapes } from './wallDecor';

/** The feet of the 60×78 drawing, which stand in the middle of a tile. */
const ELF = { scale: 0.95, feetX: 30, feetY: 73 };
/** Centres of the two lines of a pill, from its middle. */
const NAME_Y = -13;
const SKILL_Y = 14;

/** The colors of the card at the end, converted once from oklch; the dark layer is over the room. */
const DONE = { layer: 0x020511, layerAlpha: 0.72 };
const DONE_TEXT: Record<DoneText['part'], string> = {
  heading: '#9c433f',
  title: palette.night.css,
  result: '#404858',
  total: '#404858',
  saved: '#404858',
  again: palette.night.css,
};

/** Behind the seconds, from file 02, converted once from oklch; the number of plates is on gold. */
const QUIET_VALUE = 0x2b3342;

/** Something flat on the floor or on a wall. */
interface FlatPicture {
  readonly tiles: readonly Tile[];
  readonly picture: Phaser.GameObjects.Graphics;
}

/** Something that stands on the floor: an elf, a piece of furniture or an item. */
interface Standing {
  readonly tile: Tile;
  readonly picture: Phaser.GameObjects.Graphics;
}

interface FurniturePicture {
  readonly piece: ObjectPiece;
  readonly graphics: Phaser.GameObjects.Graphics;
}

interface ElfPicture {
  readonly graphics: Phaser.GameObjects.Graphics;
  /** What is drawn with the elf: the magnifier and the carried item, or only the cap in the dark. */
  readonly key: string;
}

/** An item on the floor or on furniture. */
interface ItemPicture extends Standing {
  /** Where it is; `tile` is only for the order, and differs when furniture covers the item. */
  readonly place: Tile;
  readonly nth: number;
  readonly key: string;
}

/** The room with the elves. Elves and furniture are moved in every frame, the rest is drawn again only when it changes. */
export class RoomScene extends Phaser.Scene {
  /**
   * The floor and the walls; drawn again only for another room, or when something opens, a book turns its page, a clock of
   * the tower changes its time or a reindeer is fed.
   */
  private empty!: Phaser.GameObjects.Container;
  /** One layer over the floor and the walls of a dark room; drawn once, and then only moved with the light. */
  private darkness!: Phaser.GameObjects.Container;
  /** What is flat on the floor and on the walls, over the darkness; drawn again together with the empty room. */
  private flat!: Phaser.GameObjects.Container;
  /** The pressure plates, under everything that stands; drawn again only when one of them changes. */
  private plates!: Phaser.GameObjects.Container;
  /** The elves, and the furniture and the items among them. */
  private standing!: Phaser.GameObjects.Container;
  /** Who has just been fed, and how the holding of plates goes; apart from the other texts, because it changes every second. */
  private lines!: Phaser.GameObjects.Container;
  /** Number, name and safe at the top; above the darkness, and under the card at the end. */
  private hud!: Phaser.GameObjects.Container;
  /** The pill of the time, on its own, because it changes every second. */
  private timer!: Phaser.GameObjects.Container;
  private timerDrawing!: TimerDrawing;
  /** What `hud` shows now; empty = nothing yet. */
  private drawnHud = '';
  /** The strip, the card at the end, the language label and the status. */
  private texts!: Phaser.GameObjects.Container;
  /** One for every elf in the room, drawn again only when its close-up or the item in its hands changes. */
  private pictures = new Map<ElfId, ElfPicture>();
  /** Drawn together with the empty room; a pushed object only changes the position of its pictures. */
  private furniture: FurniturePicture[] = [];
  private flatPictures: FlatPicture[] = [];
  /** By the number of the item in the room; drawn again only when it gets another place or furniture covers it. */
  private items = new Map<number, ItemPicture>();
  private slides: RoomSlides = NO_SLIDES;
  /** What is dark on the screen now; `null` = everything can be seen. */
  private dark: Darkness | null = null;
  private drawn: RoomView | null = null;
  private drawnScale = 0;

  constructor(
    private readonly currentView: () => TvScreen,
    private readonly onSwitchLanguage: () => void,
    /** With every new text of the timer, for the mirror; not in every frame. */
    private readonly onTime: (time: string) => void,
  ) {
    super('room');
  }

  /** Runs at every start of a game, so nothing may be left from the previous one. */
  create(): void {
    addBackground(this, { key: 'room-background', x: 0.5, y: 0.48 });
    this.empty = this.add.container();
    this.darkness = this.add.container();
    this.flat = this.add.container();
    this.plates = this.add.container();
    this.standing = this.add.container();
    this.lines = this.add.container();
    this.hud = this.add.container();
    this.timer = this.add.container();
    this.timerDrawing = new TimerDrawing(this, this.timer);
    this.drawnHud = '';
    this.texts = this.add.container();
    this.pictures = new Map();
    this.furniture = [];
    this.flatPictures = [];
    this.items = new Map();
    this.slides = NO_SLIDES;
    this.dark = null;
    this.drawn = null;
    this.drawnScale = 0;
  }

  override update(time: number): void {
    const view = this.currentView();
    if (view.scene !== 'room') {
      this.scene.start(view.scene);
      return;
    }
    const scale = pictureScale(this);
    if (scale !== this.drawnScale) {
      this.drawnScale = scale;
      fitCamera(this);
      // Only texts are textures; `show` draws them when there are none yet.
      if (this.drawn !== null) {
        this.drawTexts(this.drawn);
        this.drawLines(this.drawn);
        this.timerDrawing.build(this.timerDrawing.time);
        this.drawHud(this.drawn, true);
      }
    }
    if (view !== this.drawn) this.show(view, time);
    this.updateTimer(view);
    this.placeStanding(view, time);
    if (this.dark !== null) this.placeLight(view, this.dark, time);
  }

  private show(view: RoomView, time: number): void {
    if (this.drawn === null || !sameFurniture(this.drawn, view)) this.drawRoom(view);
    if (this.drawn === null || !samePlates(this.drawn, view)) this.drawPlates(view);
    this.slides = roomSlidesAfter(this.slides, view, time);
    this.updateDarkness(view, time);
    this.updatePictures(view);
    if (this.drawn === null || !sameItems(this.drawn, view)) this.updateItems(view);
    // Making text textures takes time, which would be seen in the middle of a slide.
    if (this.drawn === null || !sameTexts(this.drawn, view)) this.drawTexts(view);
    if (this.drawn === null || !sameLines(this.drawn, view)) this.drawLines(view);
    this.drawHud(view, false);
    this.drawn = view;
  }

  /** From the clock of the page, not from the frames of Phaser: right also after a tab in the background. */
  private updateTimer(view: RoomView): void {
    const time = timeText(clockSeconds(view.clock, performance.now()));
    if (time === this.timerDrawing.time) return;
    if (this.timerDrawing.time === '') this.timerDrawing.build(time);
    else this.timerDrawing.show(time);
    this.onTime(time);
    // A wider timer pushes the safe to the left.
    this.drawHud(view, false);
  }

  /** Only when its texts, the status or the width of the timer change, or `always` for another scale. */
  private drawHud(view: RoomView, always: boolean): void {
    const time = this.timerDrawing.time || timeText(clockSeconds(view.clock, performance.now()));
    const timerLeft = timerLayout(time).pill.x;
    const key = JSON.stringify([view.hud, view.status !== '', timerLeft]);
    if (!always && key === this.drawnHud) return;
    this.drawnHud = key;
    drawHud(this, this.hud, hudLayout(view.hud, timerLeft, view.status !== '', measureText));
  }

  private drawRoom({ room, objects, items }: RoomView): void {
    const projection = roomProjection(room);
    this.empty.removeAll(true);
    this.empty.add(this.drawShapes(roomShapes(room)));
    this.empty.add(this.drawShapes(wallDecorShapes(room, objects)));
    this.flat.removeAll(true);
    this.flatPictures = objects.flatMap((object) => {
      const shapes = flatShapes([object], projection);
      return shapes.length === 0 ? [] : [{ tiles: object.tiles, picture: this.drawShapes(shapes) }];
    });
    this.flat.add(this.flatPictures.map(({ picture }) => picture));
    for (const { graphics } of this.furniture) graphics.destroy();
    this.furniture = standingPieces(objects, projection, items).map((piece) => ({
      piece,
      graphics: this.drawShapes(piece.shapes),
    }));
    this.standing.add(this.furniture.map(({ graphics }) => graphics));
  }

  /** The layer is drawn only when the room gets dark, and stays until the light is everywhere. */
  private updateDarkness(view: RoomView, time: number): void {
    const before = this.dark;
    this.dark = darkAfter(before, view, time);
    if (this.dark?.roomId === before?.roomId && this.dark?.radius === before?.radius) return;
    this.darkness.removeAll(true);
    if (this.dark === null) return;
    this.darkness.add(this.drawShapes(darknessShapes(view.room.tileWidth, this.dark.radius)));
  }

  /** Moves the darkness with the light, and shows only the things that are lit. Elves are always seen. */
  private placeLight({ room }: RoomView, dark: Darkness, time: number): void {
    const slide = this.slides.light;
    if (slide === null) return;
    const tile = positionAt(slide, time);
    const isStill = tile.x === slide.to.x && tile.y === slide.to.y;
    const amount = darknessAt(dark, time);
    const { x, y } = tileCentre(roomProjection(room), tile);
    this.darkness.setPosition(x, y).setAlpha(amount);
    const light = { tile, radius: dark.radius };
    const show = (picture: Phaser.GameObjects.Graphics, tiles: readonly Tile[]): void => {
      picture.setAlpha(Math.max(brightness(tiles, light, isStill), 1 - amount));
    };
    for (const { picture, tiles } of this.flatPictures) show(picture, tiles);
    for (const { piece, graphics } of this.furniture) show(graphics, [this.tileNow(piece, time)]);
    for (const { picture, place } of this.items.values()) show(picture, [place]);
    if (amount > 0) return;
    this.darkness.removeAll(true);
    this.dark = null;
  }

  private drawPlates({ room, plates }: RoomView): void {
    this.plates.removeAll(true);
    this.plates.add(this.drawShapes(plateShapes(plates, roomProjection(room))));
  }

  private drawShapes(shapes: readonly Shape[]): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    this.fillShapes(g, shapes);
    return g;
  }

  private fillShapes(g: Phaser.GameObjects.Graphics, shapes: readonly Shape[]): void {
    for (const { points, fill, stroke, alpha } of shapes) {
      const corners = points.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
      g.fillStyle(fill, alpha).fillPoints(corners, true);
      if (stroke !== undefined) g.lineStyle(1, stroke).strokePoints(corners, true);
    }
  }

  /** Makes pictures of new elves and removes those of elves that are gone. */
  private updatePictures(view: RoomView): void {
    const { players, items, room } = view;
    const light = lightIn(view);
    for (const [elf, { graphics }] of this.pictures) {
      if (this.slides.elves.has(elf)) continue;
      graphics.destroy();
      this.pictures.delete(elf);
    }
    for (const elf of this.slides.elves.keys()) {
      const player = players.find((one) => one.elf === elf);
      const looking = player?.looking ?? false;
      const inDark = light !== null && !!player?.tile && !isWithin(light, player.tile);
      const item = items.find(({ at }) => 'elf' in at && at.elf === elf) ?? null;
      const { tileWidth } = room;
      const key = inDark ? 'inDark' : JSON.stringify([looking, item, item && tileWidth]);
      const picture = this.pictures.get(elf);
      if (picture?.key === key) continue;
      const graphics = picture?.graphics.clear() ?? this.add.graphics().setScale(ELF.scale);
      if (inDark) {
        this.fillShapes(graphics, elfInDarkShapes(elfColors[elf].hex));
      } else {
        drawElf(graphics, 0, 0, elfColors[elf].hex, ROOM_SHADOW);
        if (item !== null) this.drawCarried(graphics, item, tileWidth);
        const middle = ELF.feetX + magnifierShift(item, tileWidth) / ELF.scale;
        if (looking) drawMagnifier(graphics, middle, ELF.feetY, 1 / ELF.scale);
      }
      if (!picture) this.standing.add(graphics);
      this.pictures.set(elf, { graphics, key });
    }
  }

  /** Into the picture of the elf, so that both slide and are sorted together. */
  private drawCarried(g: Phaser.GameObjects.Graphics, item: TvItem, tileWidth: number): void {
    const shapes = carriedShapes(item, tileWidth).map((shape) => ({
      ...shape,
      points: shape.points.map(({ x, y }) => ({
        x: ELF.feetX + x / ELF.scale,
        y: ELF.feetY + y / ELF.scale,
      })),
    }));
    this.fillShapes(g, shapes);
  }

  /** Makes pictures of the items that have a new place or get covered, and removes those that are no longer there. */
  private updateItems({ items, objects, room }: RoomView): void {
    const before = this.items;
    this.items = new Map();
    itemPictures(items, objects, roomProjection(room)).forEach((drawing, i) => {
      const item = items[i];
      if (drawing === null || item === undefined) return;
      const { tile, nth, shapes, isCovered } = drawing;
      const key = JSON.stringify([itemKey(item, room.id), isCovered, tile]);
      const old = before.get(i);
      if (old?.key === key) {
        this.items.set(i, old);
        before.delete(i);
        return;
      }
      const picture = this.drawShapes(shapes);
      this.standing.add(picture);
      const place = 'tile' in item.at ? item.at.tile : tile;
      this.items.set(i, { tile, place, nth, picture, key });
    });
    for (const { picture } of before.values()) picture.destroy();
  }

  /** Puts everything where it is at this moment; elves and furniture closer to the viewer cover the others. */
  private placeStanding({ room }: RoomView, time: number): void {
    const projection = roomProjection(room);
    const elves = [...this.slides.elves].flatMap(([elf, slide]): Standing[] => {
      const picture = this.pictures.get(elf)?.graphics;
      if (!picture) return [];
      const tile = positionAt(slide, time);
      const { x, y } = tileCentre(projection, tile);
      picture.setPosition(x - ELF.feetX * ELF.scale, y - ELF.feetY * ELF.scale);
      return [{ tile, picture }];
    });
    const furniture = this.furniture.map(({ piece, graphics }): Standing => {
      const tile = this.tileNow(piece, time);
      // The shapes are drawn on the first tile, so only the way from there counts.
      const from = project(projection, piece.tile.x, piece.tile.y);
      const to = project(projection, tile.x, tile.y);
      graphics.setPosition(to.x - from.x, to.y - from.y);
      return { tile, picture: graphics };
    });
    for (const { picture } of inStandingOrder(furniture, [...this.items.values()], elves)) {
      this.standing.bringToTop(picture);
    }
  }

  private tileNow(piece: ObjectPiece, time: number): Tile {
    const slide = this.slides.objects.get(piece.id);
    return slide ? pieceTile(piece, positionAt(slide, time)) : piece.tile;
  }

  /** One pill per line above the strip: gold about a feeding, and dark about plates, with its value in a smaller pill. */
  private drawLines({ feedLines, plateLines }: RoomView): void {
    this.lines.removeAll(true);
    const { height, valueHeight, textSize } = PLATE_LINE;
    const lines = [...feedLines, ...plateLines];
    plateLineBoxes(lines, measureText).forEach(({ x, top, width, labelX, value }, i) => {
      const line = lines[i];
      if (!line) return;
      const isFeeding = i < feedLines.length;
      const centerY = top + height / 2;
      const g = this.add.graphics();
      g.fillStyle(isFeeding ? palette.gold.hex : palette.tile.hex);
      g.fillRoundedRect(x, top, width, height, height / 2);
      this.lines.add(g);
      const { label, isNumber } = line;
      const ink = isFeeding ? palette.night.css : palette.cream.css;
      this.lines.add(addText(this, labelX, centerY, label, textSize, ink).setOrigin(0, 0.5));
      if (value === null) return;
      g.fillStyle(isNumber ? palette.gold.hex : QUIET_VALUE);
      g.fillRoundedRect(value.x, centerY - valueHeight / 2, value.width, valueHeight, valueHeight / 2);
      const color = isNumber ? palette.night.css : palette.cream.css;
      const centerX = value.x + value.width / 2;
      this.lines.add(addText(this, centerX, centerY, line.value, textSize, color, true).setOrigin(0.5));
    });
  }

  private drawTexts(view: RoomView): void {
    this.texts.removeAll(true);
    this.drawStrip(view);
    if (view.done !== null) this.drawDone(view.done);
    const label = strings[view.language].switchLanguage;
    this.texts.add(addLanguageLabel(this, label, this.onSwitchLanguage, LABEL));
    if (view.status !== '') this.texts.add(addStatusPill(this, view.status));
    this.texts.add(addSoundLine(this, view.soundLine));
  }

  /** The room stays in the background, under a dark layer. */
  private drawDone(done: DoneView): void {
    const { card, texts, dots } = doneLayout(done, measureText);
    const g = this.add.graphics();
    g.fillStyle(DONE.layer, DONE.layerAlpha).fillRect(0, 0, WIDTH, HEIGHT);
    g.fillStyle(palette.cream.hex).fillRoundedRect(card.x, card.y, card.width, card.height, CARD.corner);
    dots.forEach(({ x, y }, i) => {
      const elf = done.elves[i];
      if (elf !== undefined) g.fillStyle(elfColors[elf].hex).fillCircle(x, y, DOT_RADIUS);
    });
    this.texts.add(g);
    for (const { part, text, size, bold, centerY } of texts) {
      this.texts.add(addText(this, WIDTH / 2, centerY, text, size, DONE_TEXT[part], bold).setOrigin(0.5));
    }
  }

  /** Who is who: one dark pill per player under the room. */
  private drawStrip({ players, language }: RoomView): void {
    const centerY = PILL.top + PILL.height / 2;
    const texts = players.map((player) => ({ name: player.name, skill: secondLine(language, player) }));
    stripPills(texts, measureText).forEach(({ x, width, name, skill }, i) => {
      const player = players[i];
      if (!player) return;
      const g = this.add.graphics();
      g.fillStyle(palette.tile.hex).fillRoundedRect(x, PILL.top, width, PILL.height, PILL.height / 2);
      const radius = PILL.circle / 2;
      g.fillStyle(elfColors[player.elf].hex).fillCircle(x + PILL.padding + radius, centerY, radius);
      const textX = x + PILL_TEXT_X;
      const pill = this.add.container().setAlpha(player.connected ? 1 : NAPPING_ALPHA);
      this.texts.add(pill);
      pill.add([
        g,
        addText(this, textX, centerY + NAME_Y, name.text, name.size, palette.cream.css, true).setOrigin(
          0,
          0.5,
        ),
        addText(this, textX, centerY + SKILL_Y, skill.text, skill.size, palette.soft.css).setOrigin(0, 0.5),
      ]);
    });
  }
}
