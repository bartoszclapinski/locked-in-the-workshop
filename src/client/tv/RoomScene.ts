import * as Phaser from 'phaser';
import type { TvPlayer, TvRoom } from '../../shared/game/tvView';
import { inDrawingOrder, tileCentre } from '../../shared/iso/iso';
import { elfColors, palette } from '../common/palette';
import { strings as elfNames } from '../common/strings';
import { drawElf } from './drawElf';
import { roomProjection, roomShapes } from './roomShapes';
import type { RoomView, TvScreen } from './roomView';
import { addBackground, addLanguageLabel, addStatusPill, addText, measureText } from './sceneParts';
import { strings } from './strings';
import { PILL, PILL_TEXT_X, stripPills } from './stripLayout';

/** The feet of the 60×78 drawing, which stand in the middle of a tile. */
const ELF = { scale: 0.95, feetX: 30, feetY: 73 };
/** Centres of the two lines of a pill, from its middle. */
const NAME_Y = -13;
const SKILL_Y = 14;

/** The room with the elves. Redraws only when the view changes. */
export class RoomScene extends Phaser.Scene {
  /** The floor and the walls; drawn again only for another room. */
  private empty!: Phaser.GameObjects.Container;
  private changing!: Phaser.GameObjects.Container;
  private drawn: RoomView | null = null;
  private drawnRoomId: string | null = null;

  constructor(
    private readonly currentView: () => TvScreen,
    private readonly onSwitchLanguage: () => void,
  ) {
    super('room');
  }

  /** Runs at every start of a game, so nothing may be left from the previous one. */
  create(): void {
    addBackground(this, { key: 'room-background', x: 0.5, y: 0.48 });
    this.empty = this.add.container();
    this.changing = this.add.container();
    this.drawn = null;
    this.drawnRoomId = null;
  }

  override update(): void {
    const view = this.currentView();
    if (view.scene !== 'room') {
      this.scene.start(view.scene);
      return;
    }
    if (view === this.drawn) return;
    this.drawn = view;
    if (view.room.id !== this.drawnRoomId) this.drawEmptyRoom(view.room);
    this.changing.removeAll(true);
    this.drawElves(view.players, view.room);
    this.drawStrip(view);
    this.changing.add(addLanguageLabel(this, strings[view.language].switchLanguage, this.onSwitchLanguage));
    if (view.status !== '') this.changing.add(addStatusPill(this, view.status));
  }

  private drawEmptyRoom(room: TvRoom): void {
    this.drawnRoomId = room.id;
    this.empty.removeAll(true);
    const g = this.add.graphics();
    for (const { points, fill, stroke } of roomShapes(room)) {
      const corners = points.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
      g.fillStyle(fill).fillPoints(corners, true);
      if (stroke !== undefined) g.lineStyle(1, stroke).strokePoints(corners, true);
    }
    this.empty.add(g);
  }

  private drawElves(players: readonly TvPlayer[], room: TvRoom): void {
    const projection = roomProjection(room);
    for (const { elf, tile } of inDrawingOrder(players)) {
      const { x, y } = tileCentre(projection, tile);
      const picture = this.add.graphics({ x: x - ELF.feetX * ELF.scale, y: y - ELF.feetY * ELF.scale });
      drawElf(picture.setScale(ELF.scale), 0, 0, elfColors[elf].hex);
      this.changing.add(picture);
    }
  }

  /** Who is who: one dark pill per player under the room. */
  private drawStrip({ players, language }: RoomView): void {
    const centerY = PILL.top + PILL.height / 2;
    const g = this.add.graphics();
    this.changing.add(g);
    const texts = players.map(({ name, elf }) => ({ name, skill: elfNames[language][elf] }));
    stripPills(texts, measureText).forEach(({ x, width, name, skill }, i) => {
      const player = players[i];
      if (!player) return;
      g.fillStyle(palette.tile.hex).fillRoundedRect(x, PILL.top, width, PILL.height, PILL.height / 2);
      const radius = PILL.circle / 2;
      g.fillStyle(elfColors[player.elf].hex).fillCircle(x + PILL.padding + radius, centerY, radius);
      const textX = x + PILL_TEXT_X;
      this.changing.add([
        addText(this, textX, centerY + NAME_Y, name.text, name.size, palette.cream.css, true).setOrigin(
          0,
          0.5,
        ),
        addText(this, textX, centerY + SKILL_Y, skill.text, skill.size, palette.soft.css).setOrigin(0, 0.5),
      ]);
    });
  }
}
