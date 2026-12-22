import * as Phaser from 'phaser';
import type { ElfId } from '../../shared/lobby/elves';
import { elfColors, palette } from '../common/palette';
import { drawElf } from './drawElf';
import { skyShapes } from './endingShapes';
import { filmFrame, placeAt, type Place } from './film/filmFrame';
import {
  HOUSES,
  armShapes,
  bigMoonShapes,
  lightShapes,
  presentShapes,
  roofsShapes,
  starShape,
  yardShapes,
} from './film/filmShapes';
import type { Sprite } from './film/sprites';
import { WISHES_SIZE, type FilmView } from './filmView';
import type { Shape } from './roomShapes';
import type { TvScreen } from './roomView';
import {
  addBackground,
  addSoundLine,
  addStatusPill,
  addText,
  fillShapes,
  fitCamera,
  pictureScale,
} from './sceneParts';
import { HEIGHT, WIDTH } from './screen';
import {
  darkSleighShapes,
  emptySleighShapes,
  sackShapes,
  sittingSantaShapes,
  sleighShapes,
  standingSantaShapes,
} from './sleighShapes';

/** A moment of each place: the cast is the same in all of them. */
const PLACES: Record<Place, { readonly moment: number; readonly shapes: () => Shape[] }> = {
  yard: { moment: 0, shapes: yardShapes },
  moon: { moment: 11_000, shapes: bigMoonShapes },
  roofs: { moment: 17_000, shapes: roofsShapes },
  sky: { moment: 23_000, shapes: skyShapes },
};

/**
 * The ending film. Everything is drawn once when it opens; a frame only moves, turns and fades what is there, as
 * `filmFrame` says for the moment of the clock. The scene itself remembers nothing about the time.
 */
export class FilmScene extends Phaser.Scene {
  private places!: Record<Place, Phaser.GameObjects.Container>;
  /** What moves, by place and id. */
  private readonly cast = new Map<string, Phaser.GameObjects.Graphics>();
  private curtain!: Phaser.GameObjects.Graphics;
  /** The wishes are a texture, made for the language and the size of the picture. */
  private wishes: Phaser.GameObjects.Text | null = null;
  /** The status and the line about the sound. */
  private texts!: Phaser.GameObjects.Container;
  private drawn: FilmView | null = null;
  private drawnScale = 0;

  constructor(private readonly currentView: () => TvScreen) {
    super('film');
  }

  /** Runs at every film, so nothing may be left from the previous one. */
  create(): void {
    const view = this.currentView();
    const elves = view.scene === 'film' ? view.elves : [];
    this.cast.clear();
    this.wishes = null;
    this.drawn = null;
    this.drawnScale = 0;
    // The one of the results, so that the end of the film goes over into them.
    addBackground(this, { key: 'ending-background', x: 0.5, y: 0.5 });
    this.places = {
      yard: this.addPlace('yard', elves),
      moon: this.addPlace('moon', elves),
      roofs: this.addPlace('roofs', elves),
      sky: this.addPlace('sky', elves),
    };
    this.curtain = this.add.graphics().fillStyle(palette.edge.hex).fillRect(0, 0, WIDTH, HEIGHT);
    this.texts = this.add.container();
  }

  private addPlace(place: Place, elves: readonly ElfId[]): Phaser.GameObjects.Container {
    const { moment, shapes } = PLACES[place];
    const container = this.add.container(0, 0, fillShapes(this.add.graphics(), shapes()));
    for (const sprite of filmFrame(moment, elves.length)) {
      if (sprite.picture === 'curtain' || sprite.picture === 'wishes') continue;
      const drawing = drawSprite(this.add.graphics(), sprite, elves);
      container.add(drawing);
      this.cast.set(castKey(place, sprite), drawing);
    }
    return container.setVisible(false);
  }

  override update(): void {
    const view = this.currentView();
    if (view.scene !== 'film') {
      this.scene.start(view.scene);
      return;
    }
    const scale = pictureScale(this);
    const isResized = scale !== this.drawnScale;
    if (isResized) {
      this.drawnScale = scale;
      fitCamera(this);
    }
    if (view !== this.drawn || isResized) this.drawTexts(view, isResized);
    this.showMoment(performance.now() - view.startedAt, view.elves.length);
  }

  private showMoment(ms: number, elfCount: number): void {
    const now = placeAt(ms);
    for (const place of Object.keys(this.places) as Place[]) this.places[place].setVisible(place === now);
    for (const sprite of filmFrame(ms, elfCount)) {
      const { x, y, scale, angle, alpha } = sprite;
      const drawing = this.drawingOf(now, sprite);
      drawing?.setPosition(x, y).setScale(scale).setAngle(angle).setAlpha(alpha);
    }
  }

  private drawingOf(
    place: Place,
    sprite: Sprite,
  ): Phaser.GameObjects.Graphics | Phaser.GameObjects.Text | null {
    if (sprite.picture === 'curtain') return this.curtain;
    if (sprite.picture === 'wishes') return this.wishes;
    return this.cast.get(castKey(place, sprite)) ?? null;
  }

  private drawTexts(view: FilmView, isResized: boolean): void {
    if (isResized || this.wishes === null || this.drawn?.wishes !== view.wishes) {
      this.wishes?.destroy();
      this.wishes = addText(this, 0, 0, view.wishes, WISHES_SIZE, palette.cream.css, true).setOrigin(0.5);
      this.places.sky.add(this.wishes);
    }
    if (isResized || this.drawn?.status !== view.status || this.drawn.soundLine !== view.soundLine) {
      this.texts.removeAll(true);
      if (view.status !== '') this.texts.add(addStatusPill(this, view.status));
      this.texts.add(addSoundLine(this, view.soundLine));
    }
    this.drawn = view;
  }
}

const castKey = (place: Place, { id }: Sprite): string => `${place} ${id}`;

/** Around the point (0, 0), in its own size and full color. */
function drawSprite(
  g: Phaser.GameObjects.Graphics,
  { picture, nth }: Sprite,
  elves: readonly ElfId[],
): Phaser.GameObjects.Graphics {
  const elf = elves[nth];
  const color = elf === undefined ? palette.elfGray.hex : elfColors[elf].hex;
  switch (picture) {
    case 'elf':
      drawElf(g, 0, 0, color);
      return g;
    case 'arm':
      return fillShapes(g, armShapes(color));
    case 'present':
      return fillShapes(g, presentShapes(nth));
    case 'sack':
      return fillShapes(g, sackShapes());
    case 'santaWalking':
      return fillShapes(g, standingSantaShapes());
    case 'santaSitting':
      return fillShapes(g, sittingSantaShapes());
    case 'emptySleigh':
      return fillShapes(g, emptySleighShapes());
    case 'sleigh':
      return fillShapes(g, sleighShapes());
    case 'darkSleigh':
      return fillShapes(g, darkSleighShapes());
    case 'star':
      return fillShapes(g, starShape());
    case 'lights': {
      const house = HOUSES[nth];
      return house === undefined ? g : fillShapes(g, lightShapes(house));
    }
    // Both are made in another way and are never asked for here.
    case 'wishes':
    case 'curtain':
      return g;
  }
}
