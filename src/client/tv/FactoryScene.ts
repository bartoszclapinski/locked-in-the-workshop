import * as Phaser from 'phaser';
import { elfColors, palette } from '../common/palette';
import { drawElf } from './drawElf';
import {
  GROUP,
  TICK_RADIUS,
  factoryLayout,
  groupPlaces,
  type Box,
  type FactoryLayout,
  type FactoryText,
  type Point,
} from './factoryLayout';
import { sameFactory, type FactoryView, type RoomState } from './factoryView';
import { placeAt, walkAfter, wayTo, type Walk } from './factoryWalk';
import type { TvScreen } from './roomView';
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
import { strings } from './strings';

// Colors from the design, converted once from oklch.
const ROOM_COLORS: Record<RoomState, number> = {
  /** oklch(0.5 0.08 60) */
  finished: 0x855831,
  /** oklch(0.3 0.03 265) */
  next: 0x262e3d,
  /** oklch(0.24 0.03 265) */
  later: 0x181f2e,
};
/** The design shows later rooms at half opacity; here the name has to be readable from the sofa. */
const NAME_COLORS: Record<RoomState, string> = {
  finished: palette.cream.css,
  next: palette.gold.css,
  later: palette.soft.css,
};
/** The walls, the ground and the stairs, oklch(0.45 0.04 60), the color of the way in the design. */
const WOOD = 0x66503f;
/** Not from the design, which has no house; oklch(0.36 0.07 30) */
const ROOF = 0x5c2e26;
const WALL = 8;
const ROOM_CORNER = 12;
const FRAME = 3;
const LADDER = { inset: 18, rail: 4, step: 16 };
const ARROW = { halfWidth: 11, top: -64, tip: -47 };

/** The middle of the feet in the 60×78 drawing of an elf. */
const FEET = { x: 30, y: 73 };

/** The map between two rooms. The factory is drawn once; in every frame only the group of elves gets a new position. */
export class FactoryScene extends Phaser.Scene {
  /** The house and all texts; drawn again only when one of them or the size of the picture changes. */
  private factory!: Phaser.GameObjects.Container;
  /** The elves and the arrow; drawn again only when an elf changes. */
  private group!: Phaser.GameObjects.Container;
  private way: readonly Point[] = [];
  private walk: Walk | null = null;
  private drawn: FactoryView | null = null;
  private drawnScale = 0;

  constructor(
    private readonly currentView: () => TvScreen,
    private readonly onSwitchLanguage: () => void,
  ) {
    super('map');
  }

  /** Runs at the start of every walk, so nothing may be left from the previous one. */
  create(): void {
    addBackground(this, { key: 'map-background', x: 0.5, y: 0.55 });
    this.factory = this.add.container();
    this.group = this.add.container();
    this.walk = null;
    this.drawn = null;
    this.drawnScale = 0;
  }

  override update(time: number): void {
    const view = this.currentView();
    if (view.scene !== 'map') {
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
    this.walk = walkAfter(this.walk, view.next, time);
    const { x, y } = placeAt(this.way, time - this.walk.startedAt);
    this.group.setPosition(x, y);
  }

  private show(view: FactoryView, isResized: boolean): void {
    const { drawn } = this;
    // Texts are textures, made for the size of the picture.
    if (isResized || drawn === null || !sameFactory(drawn, view)) this.drawFactory(view);
    if (drawn === null || JSON.stringify(drawn.elves) !== JSON.stringify(view.elves)) this.drawGroup(view);
    this.drawn = view;
  }

  private drawFactory(view: FactoryView): void {
    const layout = factoryLayout(view, measureText);
    this.way = wayTo(layout, view.next);
    this.factory.removeAll(true);
    this.factory.add(this.drawHouse(layout));
    this.addText(layout.title, palette.cream.css);
    this.addText(layout.sentence, palette.cream.css);
    for (const { name } of layout.floors) this.addText(name, palette.soft.css);
    for (const { name, state } of layout.rooms) this.addText(name, NAME_COLORS[state]);
    this.factory.add(addLanguageLabel(this, strings[view.language].switchLanguage, this.onSwitchLanguage));
    if (view.status !== '') this.factory.add(addStatusPill(this, view.status));
    this.factory.add(addSoundLine(this, view.soundLine));
  }

  private addText({ text, size, bold, x, centerY, centered }: FactoryText, color: string): void {
    const label = addText(this, x, centerY, text, size, color, bold).setOrigin(centered ? 0.5 : 0, 0.5);
    this.factory.add(label);
  }

  private drawHouse({ house, roof, stairs, slabs, rooms }: FactoryLayout): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    const corners = roof.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
    g.fillStyle(ROOF).fillPoints(corners, true);
    // The walls are outside, so that the stairs keep their width.
    g.fillStyle(WOOD).fillRect(house.x - WALL, house.y, house.width + 2 * WALL, house.height);
    g.fillStyle(palette.night.hex).fillRect(house.x, house.y, house.width, house.height);
    g.fillStyle(WOOD);
    for (const { x, y, width, height } of slabs) g.fillRect(x, y, width, height);
    for (const box of stairs) drawLadder(g, box);
    for (const { box, state, tick } of rooms) {
      const { x, y, width, height } = box;
      g.fillStyle(ROOM_COLORS[state]).fillRoundedRect(x, y, width, height, ROOM_CORNER);
      if (state === 'next') {
        g.lineStyle(FRAME, palette.gold.hex).strokeRoundedRect(x, y, width, height, ROOM_CORNER);
      }
      if (tick !== null) drawTick(g, tick);
    }
    return g;
  }

  /** The middle of the feet is at (0, 0). */
  private drawGroup({ elves }: FactoryView): void {
    this.group.removeAll(true);
    groupPlaces(elves.length).forEach((x, i) => {
      const player = elves[i];
      if (!player) return;
      const picture = this.add.graphics().setScale(GROUP.scale);
      drawElf(picture, -FEET.x, -FEET.y, elfColors[player.elf].hex);
      picture.setX(x).setAlpha(player.connected ? 1 : NAPPING_ALPHA);
      this.group.add(picture);
    });
    const { halfWidth, top, tip } = ARROW;
    const arrow = this.add.graphics().fillStyle(palette.gold.hex);
    this.group.add(arrow.fillTriangle(-halfWidth, top, halfWidth, top, 0, tip));
  }
}

/** From the ground of the lower floor to the ground of the upper one. */
function drawLadder(g: Phaser.GameObjects.Graphics, { x, y, width, height }: Box): void {
  const { inset, rail, step } = LADDER;
  const [left, right] = [x + inset, x + width - inset];
  const top = y + height / 2 - step;
  const bottom = y + height;
  for (const railX of [left, right - rail]) g.fillRect(railX, top, rail, bottom - top);
  for (let rungY = top + step; rungY < bottom; rungY += step) g.fillRect(left, rungY, right - left, rail);
}

function drawTick(g: Phaser.GameObjects.Graphics, { x, y }: Point): void {
  g.fillStyle(palette.gold.hex).fillCircle(x, y, TICK_RADIUS);
  g.lineStyle(3, palette.night.hex);
  g.beginPath()
    .moveTo(x - 6, y)
    .lineTo(x - 1.5, y + 5)
    .lineTo(x + 6.5, y - 5)
    .strokePath();
}
