import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { Play } from '../../src/shared/game/testPlay';
import type { Tile } from '../../src/shared/grid/tile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import type { ElfId } from '../../src/shared/lobby/elves';
import type { BucketLook } from '../../src/shared/rooms/items';

// For the tests of the Reindeer Stable: players who only know what their phones have shown them.

type Hungry = 'bell' | 'star' | 'moon';
export type ReindeerId = Hungry | 'rudolf';
export type Order = readonly [Hungry, Hungry, Hungry];

const ALL_ORDERS: readonly Order[] = [
  ['bell', 'star', 'moon'],
  ['bell', 'moon', 'star'],
  ['star', 'bell', 'moon'],
  ['star', 'moon', 'bell'],
  ['moon', 'bell', 'star'],
  ['moon', 'star', 'bell'],
];

/** A text on a phone, the same in both languages, and what the players learn from it. */
interface Clue {
  readonly text: LocalizedText;
  /** What a reindeer eats. The TV shows what is in a bucket. */
  readonly eats?: Partial<Record<ReindeerId, readonly BucketLook[]>>;
  /** Whether the order is possible. */
  readonly allows?: (order: Order) => boolean;
}

const isBefore = (order: Order, first: Hungry, second: Hungry): boolean =>
  order.indexOf(first) < order.indexOf(second);

const CLUES: readonly Clue[] = [
  { text: { pl: '„Siano.”', en: '“Hay.”' }, eats: { bell: ['hayBucket'] } },
  {
    text: { pl: '„Siano i jabłka.”', en: '“Hay and apples.”' },
    eats: { bell: ['hayBucket', 'appleBucket'] },
  },
  {
    text: {
      pl: 'Same ogryzione marchewki! To jego ulubione jedzenie.',
      en: 'Nothing but nibbled carrots! They are its favorite food.',
    },
    eats: { star: ['carrotBucket'] },
  },
  {
    text: { pl: 'Leżą tu same ogryzione marchewki.', en: 'There are only nibbled carrots here.' },
    eats: { star: ['carrotBucket'] },
  },
  { text: { pl: '„Księżyc: żołędzie.”', en: '“Moon: acorns.”' }, eats: { moon: ['acornBucket'] } },
  {
    text: { pl: '„Księżyc: żołędzie i cukier.”', en: '“Moon: acorns and sugar.”' },
    eats: { moon: ['acornBucket', 'sugarBucket'] },
  },
  {
    text: {
      pl: '„Kochany Mikołaju! Rudolf je tylko mech. Zosia”',
      en: '“Dear Santa! Rudolph eats only moss. Zosia”',
    },
    eats: { rudolf: ['mossBucket'] },
  },
  {
    text: { pl: '„Rudolf je tylko mech. Zosia”', en: '“Rudolph eats only moss. Zosia”' },
    eats: { rudolf: ['mossBucket'] },
  },
  {
    text: {
      pl: '„Rudolf je tylko mech, a pierniki są dla elfów. Zosia, 6 lat”',
      en: '“Rudolph eats only moss, and gingerbread is for elves. Zosia, aged 6”',
    },
    eats: { rudolf: ['mossBucket'] },
  },
  {
    text: {
      pl: '„Najpierw je Dzwonek, potem Gwiazda, a po niej Księżyc.”',
      en: '“First the Bell eats, then the Star, and after it the Moon.”',
    },
    allows: (order) => order.join() === 'bell,star,moon',
  },
  {
    text: { pl: '„Gwiazda je zaraz po Dzwonku.”', en: '“The Star eats right after the Bell.”' },
    allows: (order) => order.indexOf('star') === order.indexOf('bell') + 1,
  },
  {
    text: {
      pl: 'Gwiazda nie jest pierwsza ani trzecia.”',
      en: 'The Star is neither the first nor the third.”',
    },
    allows: ([, second]) => second === 'star',
  },
  {
    text: {
      pl: '„Znowu muszę czekać, aż naje się ten z gwiazdą…”',
      en: '“Again I have to wait until the one with the star is full…”',
    },
    allows: (order) => isBefore(order, 'star', 'moon'),
  },
  {
    text: {
      pl: '„Ten z dzwonkiem zawsze je przede mną…”',
      en: '“The one with the bell always eats before me…”',
    },
    allows: (order) => isBefore(order, 'bell', 'moon'),
  },
];

/** Free tiles in the middle of the room, from which nothing can be used. */
const ASIDE: readonly Tile[] = [3, 4, 5, 6, 7].flatMap((x) => [2, 4].map((y) => ({ x, y })));

/**
 * Plays the room by real steps. The players see the reindeer, their signs and the buckets on the TV; clues and digits
 * count only after they were on a phone.
 */
export class Solver {
  private readonly eats = new Map<ReindeerId, readonly BucketLook[]>();
  private readonly digits = new Map<number, number>();
  private orders = ALL_ORDERS;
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

  solve(): void {
    this.readClues();
    this.feedTheThree();
    this.finish();
  }

  /** Everything after the third reindeer. */
  finish(): void {
    this.readDigits();
    this.openGate();
    if (!this.feed('rudolf')) throw new Error('Rudolph is still hungry');
    this.leave();
  }

  readClues(): void {
    for (const id of ['bell', 'star', 'moon', 'runes', 'chest', 'feeder']) this.lookAll(id);
  }

  /** Most digits come only when a reindeer is fed. */
  readDigits(): void {
    for (const id of ['bell', 'star', 'moon', 'chest', 'feeder']) this.lookAll(id);
  }

  private lookAll(id: string): void {
    for (const elf of this.elves) this.look(elf, id);
  }

  /** The order that all clues together allow. */
  get order(): Order {
    const [order, ...more] = this.orders;
    if (order === undefined || more.length > 0) {
      throw new Error(`the clues allow ${this.orders.length} orders`);
    }
    return order;
  }

  feedTheThree(): void {
    for (const id of this.order) if (!this.feed(id)) throw new Error(`the ${id} is still hungry`);
  }

  /** Only what the TV shows: where the object stands and from where it can be used. */
  private tilesFor(id: string): readonly Tile[] {
    const object = this.play.room.objects.find((one) => one.id === id);
    if (!object) throw new Error(`no ${id}`);
    return object.useFrom;
  }

  /** Those who stand where this elf wants to go step aside first: only two tiles lie in front of a stall. */
  private goTo(elf: ElfId, tiles: readonly Tile[]): void {
    const wanted = tiles.map(nameOf);
    for (const other of this.elves) {
      if (this.play.wayTo(elf, tiles) !== null) break;
      const isInTheWay = other !== elf && wanted.includes(nameOf(this.tileOf(other)));
      if (isInTheWay && this.play.wayTo(other, ASIDE) !== null) this.play.walk(other, ASIDE);
    }
    this.play.walk(elf, tiles);
  }

  /** Looks at the object and remembers what the own phone says. */
  private look(elf: ElfId, id: string): void {
    this.goTo(elf, this.tilesFor(id));
    this.play.act(elf, { t: 'inspect' });
    const { closeUp } = this.view(elf);
    if (closeUp === null) throw new Error(`${elf} sees nothing at ${id}`);
    for (const { text } of closeUp.lines) {
      const clue = CLUES.find((one) => one.text.pl === text.pl && one.text.en === text.en);
      for (const [reindeer, looks] of Object.entries(clue?.eats ?? {})) {
        this.eats.set(reindeer as ReindeerId, looks);
      }
      if (clue?.allows) this.orders = this.orders.filter(clue.allows);
    }
    if (closeUp.digit) this.digits.set(closeUp.digit.place, closeUp.digit.value);
    this.play.act(elf, { t: 'closePanel' });
  }

  /** On the floor of the TV; `null` = somebody has it, or a reindeer has eaten it. */
  private bucketTile(look: BucketLook): Tile | null {
    for (const item of this.play.room.items) {
      const spot = this.play.game.items[item.id];
      if (item.look === look && spot && 'tile' in spot) return spot.tile;
    }
    return null;
  }

  /** Brings what it eats, as the clues say. Whether it is full now; a refused bucket stays on the floor. */
  feed(id: ReindeerId): boolean {
    const looks = this.eats.get(id);
    if (looks === undefined) throw new Error(`what does the ${id} eat?`);
    let isFed = true;
    for (const look of looks) {
      if (this.bucketTile(look) === null) continue;
      const elf = this.elves[this.turn++ % this.elves.length] ?? this.firstElf;
      this.pickUp(elf, look);
      this.goTo(elf, this.tilesFor(id));
      this.press(elf, 'putDown');
      if (this.view(elf).carrying === null) continue;
      isFed = false;
      this.goTo(
        elf,
        ASIDE.filter((tile) => !this.hasBucket(tile)),
      );
      this.press(elf, 'putDown');
    }
    return isFed;
  }

  private hasBucket(tile: Tile): boolean {
    return Object.values(this.play.game.items).some(
      (spot) => 'tile' in spot && nameOf(spot.tile) === nameOf(tile),
    );
  }

  pickUp(elf: ElfId, look: BucketLook): void {
    const tile = this.bucketTile(look);
    if (tile === null) throw new Error(`no ${look} on the floor`);
    this.goTo(elf, [tile]);
    this.press(elf, 'pickUp');
  }

  /** Action, when the hands are ready again and the button says this. */
  private press(elf: ElfId, button: PhoneView['action']): void {
    this.play.wait(DOUBLE_TAP_MS);
    const { action } = this.view(elf);
    if (action !== button) throw new Error(`the button of ${elf} says ${action}, not ${button}`);
    this.play.act(elf, { t: 'action' });
  }

  /** Opens the keypad at the gate; gives back the length of its code. */
  openKeypad(elf: ElfId): number {
    this.goTo(elf, this.tilesFor('rudolf'));
    this.press(elf, 'use');
    const length = this.view(elf).closeUp?.keypad?.length;
    if (length === undefined) throw new Error('no keypad at the gate');
    return length;
  }

  /** With the digits that were seen, or with a guess. Whether the gate is open now. */
  tryGate(guess?: string, elf = this.firstElf): boolean {
    const length = this.openKeypad(elf);
    const seen = Array.from({ length }, (_, i) => this.digits.get(i + 1));
    const isKnown = guess !== undefined || !seen.includes(undefined);
    if (isKnown) this.play.act(elf, { t: 'keypad', digits: guess ?? seen.join('') });
    const isOpen = !this.view(elf).closeUp?.keypad;
    this.play.act(elf, { t: 'closePanel' });
    return isOpen;
  }

  private openGate(): void {
    if (!this.tryGate()) throw new Error(`the gate does not open with ${[...this.digits.values()].join()}`);
  }

  leave(elf = this.firstElf): void {
    this.goTo(elf, this.tilesFor('door'));
    this.press(elf, 'use');
  }

  private tileOf(elf: ElfId): Tile {
    const tile = this.play.game.tiles[elf];
    if (!tile) throw new Error(`${elf} does not play`);
    return tile;
  }
}
