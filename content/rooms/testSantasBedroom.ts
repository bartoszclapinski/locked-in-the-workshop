import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { Play } from '../../src/shared/game/testPlay';
import { DIRECTIONS, neighbour } from '../../src/shared/grid/direction';
import type { Tile } from '../../src/shared/grid/tile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import type { ElfId } from '../../src/shared/lobby/elves';

// For the tests of Santa's Bedroom: players who only know what their phones have shown them.

export type PlaceId = 'nightstand' | 'wardrobe' | 'tree';
type Thing = 'cocoa' | 'glasses' | 'hat' | 'belt' | 'surprise';

/** A text on a phone, the same in both languages, and what the players learn from it. */
interface Clue {
  readonly text: LocalizedText;
  /** The color of the present in which a thing is. */
  readonly colors?: Partial<Record<Thing, string>>;
  /** Where things belong. */
  readonly belong?: Partial<Record<Thing, PlaceId>>;
}

const CLUES: readonly Clue[] = [
  {
    text: { pl: '„Moje kakao… w czerwonym prezencie…”', en: '“My cocoa… in the red present…”' },
    colors: { cocoa: 'red' },
  },
  {
    text: {
      pl: '„Moje kakao… w czerwonym prezencie… Jeszcze 7 minut…”',
      en: '“My cocoa… in the red present… 7 more minutes…”',
    },
    colors: { cocoa: 'red' },
  },
  {
    text: {
      pl: '„Okulary śpią w niebieskim prezencie.”',
      en: '“The glasses sleep in the blue present.”',
    },
    colors: { glasses: 'blue' },
  },
  // This sign hangs at the wardrobe, so it also says what belongs there.
  {
    text: { pl: '„Czapka: zielony prezent.”', en: '“Hat: green present.”' },
    colors: { hat: 'green' },
    belong: { hat: 'wardrobe' },
  },
  {
    text: {
      pl: '„Czapka: zielony prezent. Pas: fioletowy.”',
      en: '“Hat: green present. Belt: purple.”',
    },
    colors: { hat: 'green', belt: 'purple' },
    belong: { hat: 'wardrobe', belt: 'wardrobe' },
  },
  {
    text: { pl: '„Tu mają leżeć okulary i kakao.”', en: '“My glasses and cocoa belong here.”' },
    belong: { glasses: 'nightstand', cocoa: 'nightstand' },
  },
  {
    text: {
      pl: 'Tu ma leżeć niespodzianka od was dla Mikołaja.',
      en: 'Your surprise for Santa belongs here.',
    },
    belong: { surprise: 'tree' },
  },
];

/** A present, known only by its color, and where the players want to bring it. */
export interface Errand {
  readonly color: string;
  readonly place: PlaceId;
}

export const ALL_PLACES: readonly PlaceId[] = ['nightstand', 'wardrobe', 'tree'];

/** Free tiles far from everything, next to the tree. */
const ASIDE: readonly Tile[] = [
  ...[1, 2, 3].map((x) => ({ x, y: 2 })),
  ...[1, 2, 3].map((x) => ({ x, y: 3 })),
];

/**
 * Plays the room by real steps. The players see the furniture, the presents and the plates on the TV; clues and digits
 * count only after they were on a phone.
 */
export class Solver {
  private readonly colors = new Map<Thing, string>();
  private readonly belong = new Map<Thing, PlaceId>();
  private readonly digits = new Map<number, number>();
  /** Whose turn it is to carry. */
  private turn = 0;

  constructor(readonly play: Play) {}

  /** The elves on the floor. */
  private get elves(): ElfId[] {
    return Object.keys(this.play.game.tiles) as ElfId[];
  }

  private get firstElf(): ElfId {
    const [elf] = this.elves;
    if (elf === undefined) throw new Error('nobody plays');
    return elf;
  }

  view(elf: ElfId): PhoneView {
    const { game, lobby, room } = this.play;
    return viewForPhone(game, lobby, elf, room);
  }

  solve(order: readonly PlaceId[] = ALL_PLACES): void {
    this.readClues();
    for (const errand of this.errands(order)) this.bring(errand);
    this.finish();
  }

  /** Everything after the last present. */
  finish(): void {
    this.readDigits();
    this.windUp();
    this.wake();
    this.sayGoodMorning();
  }

  readClues(): void {
    for (const id of ['nightstand', 'wardrobe', 'tree', 'runes', 'bed']) this.lookAll(id);
  }

  /** Some digits come only when a place is full. */
  readDigits(): void {
    for (const id of ['chest', 'vent', 'bed', 'nightstand', 'tree']) this.lookAll(id);
  }

  private lookAll(id: string): void {
    for (const elf of this.elves) this.look(elf, id);
  }

  /** Only what the TV shows: where the object stands and from where it can be used. */
  tilesFor(id: string): readonly Tile[] {
    const object = this.play.room.objects.find((one) => one.id === id);
    if (!object) throw new Error(`no ${id}`);
    return object.useFrom;
  }

  /** Those who stand where this elf wants to go step aside first, one by one, as at home at the tree. */
  private goTo(elf: ElfId, tiles: readonly Tile[]): void {
    const wanted = tiles.map(nameOf);
    for (const other of this.elves) {
      if (this.play.wayTo(elf, tiles) !== null) break;
      const isInTheWay = other !== elf && wanted.includes(nameOf(this.tileOf(other)));
      // Who is closed in by the others waits for them.
      if (isInTheWay && this.play.wayTo(other, ASIDE) !== null) this.play.walk(other, ASIDE);
    }
    this.play.walk(elf, tiles);
  }

  /** Looks at the object and remembers what the own phone says. */
  private look(elf: ElfId, id: string): void {
    const tiles = this.tilesFor(id);
    this.goTo(elf, tiles);
    this.play.act(elf, { t: 'inspect' });
    const { closeUp } = this.view(elf);
    if (closeUp === null) throw new Error(`${elf} sees nothing at ${id}`);
    for (const { text } of closeUp.lines) {
      const clue = CLUES.find((one) => one.text.pl === text.pl && one.text.en === text.en);
      for (const [thing, color] of Object.entries(clue?.colors ?? {})) this.colors.set(thing as Thing, color);
      for (const [thing, place] of Object.entries(clue?.belong ?? {})) this.belong.set(thing as Thing, place);
    }
    if (closeUp.digit) this.digits.set(closeUp.digit.place, closeUp.digit.value);
    this.play.act(elf, { t: 'closePanel' });
  }

  /** The presents that lie on the floor of the TV. */
  private get onFloor(): { color: string; tile: Tile }[] {
    return this.play.room.items.flatMap(({ id, color }) => {
      const spot = this.play.game.items[id];
      return spot && 'tile' in spot && color !== null ? [{ color, tile: spot.tile }] : [];
    });
  }

  /** Which present goes where, place by place. The one that no clue is about must be the surprise. */
  errands(order: readonly PlaceId[]): Errand[] {
    const found = new Map(this.colors);
    const named = new Set(this.colors.values());
    const nameless = this.onFloor.filter(({ color }) => !named.has(color));
    const [surprise] = nameless;
    if (surprise === undefined || nameless.length > 1) {
      throw new Error(`no clue about [${nameless.map(({ color }) => color).join()}]`);
    }
    found.set('surprise', surprise.color);
    for (const thing of found.keys()) if (!this.belong.has(thing)) throw new Error(`where does ${thing} go?`);
    return order.flatMap((place) =>
      [...found].flatMap(([thing, color]) => (this.belong.get(thing) === place ? [{ color, place }] : [])),
    );
  }

  bring({ color, place }: Errand): void {
    const elf = this.elves[this.turn++ % this.elves.length] ?? this.firstElf;
    this.pickUp(elf, color);
    this.goTo(elf, this.tilesFor(place));
    this.press(elf, 'putDown');
    if (this.view(elf).carrying !== null) throw new Error(`the ${place} does not take the ${color} present`);
  }

  pickUp(elf: ElfId, color: string): void {
    const present = this.onFloor.find((one) => one.color === color);
    if (!present) throw new Error(`no ${color} present on the floor`);
    this.goTo(elf, [present.tile]);
    this.press(elf, 'pickUp');
  }

  /** Action, when the hands are ready again and the button says this. */
  private press(elf: ElfId, button: PhoneView['action']): void {
    this.play.wait(DOUBLE_TAP_MS);
    const { action } = this.view(elf);
    if (action !== button) throw new Error(`the button of ${elf} says ${action}, not ${button}`);
    this.play.act(elf, { t: 'action' });
  }

  /** Opens the clock; gives back the length of its code, or `null` when it has no keypad. */
  openClock(elf: ElfId): number | null {
    this.goTo(elf, this.tilesFor('clock'));
    this.press(elf, 'use');
    return this.view(elf).closeUp?.keypad?.length ?? null;
  }

  windUp(elf = this.firstElf): void {
    const length = this.openClock(elf);
    if (length === null) throw new Error('no keypad at the clock');
    const code = Array.from({ length }, (_, i) => this.digits.get(i + 1) ?? '?').join('');
    this.play.act(elf, { t: 'keypad', digits: code });
    if (this.view(elf).closeUp?.keypad) throw new Error(`${code} does not wind up the clock`);
    this.play.act(elf, { t: 'closePanel' });
  }

  /** The nearest elf goes to each shining plate. For "same time" all stop one step before it and then step on. */
  wake(): void {
    const { room } = this.play;
    const [group] = room.plates;
    if (!group) throw new Error('no plates');
    // On the TV: one plate shines for every elf.
    const shining = group.tiles.slice(0, this.elves.length);
    const free = this.elves;
    const pairs = shining.map((plate) => {
      const ways = free.map((elf) => ({ elf, steps: this.play.wayTo(elf, [plate])?.length ?? Infinity }));
      const [nearest] = ways.sort((a, b) => a.steps - b.steps);
      if (!nearest) throw new Error('too few elves');
      free.splice(free.indexOf(nearest.elf), 1);
      return { elf: nearest.elf, plate };
    });
    const isHeld = 'holdSeconds' in group.way;
    // Who already stands on a plate steps off, or it would count too early.
    const last = pairs.map(({ elf, plate }) => {
      if (!isHeld && this.play.wayTo(elf, [plate])?.length === 0) {
        this.play.walk(
          elf,
          DIRECTIONS.map((dir) => neighbour(plate, dir)),
        );
      }
      return { elf, steps: this.play.walk(elf, plate, isHeld ? 0 : 1) };
    });
    for (const { elf, steps } of last) for (const dir of steps) this.play.act(elf, { t: 'move', dir });
    if ('holdSeconds' in group.way) this.play.wait(group.way.holdSeconds * 1000);
  }

  sayGoodMorning(elf = this.firstElf): void {
    this.goTo(elf, this.tilesFor('bed'));
    if (this.view(elf).action !== 'use') throw new Error(`nothing to do at ${nameOf(this.tileOf(elf))}`);
    this.press(elf, 'use');
  }

  private tileOf(elf: ElfId): Tile {
    const tile = this.play.game.tiles[elf];
    if (!tile) throw new Error(`${elf} does not play`);
    return tile;
  }
}
