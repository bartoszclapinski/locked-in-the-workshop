import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import { Play } from '../../src/shared/game/testPlay';
import type { Tile } from '../../src/shared/grid/tile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import type { ElfId } from '../../src/shared/lobby/elves';

// For the tests of the Parcel Warehouse: players who only know what their phones have shown them.

type Place = 'table' | 'shelf' | 'belt' | 'floor';

/** What a label says. */
interface Parcel {
  readonly kind: 'glass' | 'return' | 'other';
  readonly kg: number;
}

/** A text on a phone, the same in both languages, and what it means: which parcels go where. */
interface Rule {
  readonly text: LocalizedText;
  readonly place: Place;
  fits(parcel: Parcel): boolean;
}

const isLight = ({ kind, kg }: Parcel): boolean => kind === 'other' && kg <= 20;
const isHeavy = ({ kind, kg }: Parcel): boolean => kind === 'other' && kg > 20;
const RULES: readonly Rule[] = [
  {
    text: { pl: 'Tu kładziemy tylko szkło.', en: 'Only glass goes here.' },
    place: 'table',
    fits: ({ kind }) => kind === 'glass',
  },
  {
    text: { pl: '„Na regał: do 20 kg, ale bez szkła.”', en: '“On the shelf: 20 kg or less, but no glass.”' },
    place: 'shelf',
    fits: isLight,
  },
  {
    text: { pl: '„Więcej niż 20 kg. Bez szkła.”', en: '“More than 20 kg. No glass.”' },
    place: 'belt',
    fits: isHeavy,
  },
  {
    text: { pl: '„Zwroty zostają na podłodze.”', en: '“Returns stay on the floor.”' },
    place: 'floor',
    fits: ({ kind }) => kind === 'return',
  },
];

function parcelOf(label: string): Parcel {
  const [, kind, kg] = /^Nalepka: (?:(szkło|zwrot), )?(\d+) kg$/.exec(label) ?? [];
  if (kg === undefined) throw new Error(`not a label: ${label}`);
  return { kind: kind === undefined ? 'other' : kind === 'szkło' ? 'glass' : 'return', kg: Number(kg) };
}

type Strand = 'parcels' | 'crate' | 'power';

/**
 * Plays the room by real steps. The players see the furniture, the items and the plates on the TV; rules, labels and
 * digits count only after they were on a phone. `parcels`, `crate` and `power` can come in any order, then `leave`.
 */
export class Solver {
  private readonly known = new Map<string, Rule>();
  private readonly digits = new Map<number, number>();
  /** Whose turn it is to carry. */
  private turn = 0;

  constructor(readonly play: Play) {}

  /** The elves on the floor. */
  private get elves(): ElfId[] {
    return Object.keys(this.play.game.tiles) as ElfId[];
  }

  view(elf: ElfId): PhoneView {
    const { game, lobby, room } = this.play;
    return viewForPhone(game, lobby, elf, room);
  }

  /** Only what the TV shows: where the object stands and from where it can be used. */
  private tilesFor(id: string): readonly Tile[] {
    const object = this.play.room.objects.find((one) => one.id === id);
    if (!object) throw new Error(`no ${id}`);
    return object.useFrom;
  }

  do(strand: Strand): void {
    if (strand === 'parcels') this.parcels();
    else if (strand === 'crate') this.crate();
    else this.power();
  }

  solve(strands: readonly Strand[] = ['parcels', 'crate', 'power']): void {
    for (const strand of strands) this.do(strand);
    this.leave();
  }

  /** Looks at the object and remembers the rules and the digit on the own phone. */
  private look(elf: ElfId, id: string): void {
    this.goTo(elf, this.tilesFor(id));
    this.play.act(elf, { t: 'inspect' });
    const { closeUp } = this.view(elf);
    if (closeUp === null) throw new Error(`${elf} sees nothing at ${id}`);
    for (const { text } of closeUp.lines) {
      const rule = RULES.find((one) => one.text.pl === text.pl && one.text.en === text.en);
      if (rule) this.known.set(rule.text.pl, rule);
    }
    if (closeUp.digit) this.digits.set(closeUp.digit.place, closeUp.digit.value);
    this.play.act(elf, { t: 'closePanel' });
  }

  /** Past the others; when they stand in the way, one of them steps aside first, as at home. */
  private goTo(elf: ElfId, tiles: readonly Tile[]): void {
    if (this.play.wayTo(elf, tiles) === null) this.makeRoom(elf, tiles);
    this.play.walk(elf, tiles);
  }

  private makeRoom(elf: ElfId, tiles: readonly Tile[]): void {
    for (const other of this.elves.filter((one) => one !== elf)) {
      for (const aside of ASIDE) {
        if (this.play.wayTo(other, [aside]) === null) continue;
        this.play.walk(other, aside);
        if (this.play.wayTo(elf, tiles) !== null) return;
      }
    }
    throw new Error(`nobody can let ${elf} pass to ${tiles.map(nameOf).join(' or ')}`);
  }

  parcels(): void {
    for (const id of ['table', 'runes', 'belt']) for (const elf of this.elves) this.look(elf, id);
    const left = new Set<string>();
    for (;;) {
      const tile = this.parcelOnFloor(left);
      if (tile === null) break;
      this.carry(tile, left);
    }
    for (const id of ['table', 'shelf', 'belt']) for (const elf of this.elves) this.look(elf, id);
  }

  /** Where the TV shows a parcel that nobody has left there as a return. */
  private parcelOnFloor(left: ReadonlySet<string>): Tile | null {
    for (const spot of Object.values(this.play.game.items)) {
      if ('tile' in spot && !left.has(nameOf(spot.tile))) return spot.tile;
    }
    return null;
  }

  private carry(tile: Tile, left: Set<string>): void {
    const elf = this.elves[this.turn++ % this.elves.length];
    if (elf === undefined) throw new Error('nobody plays');
    this.pickUp(elf, tile);
    const label = this.view(elf).carrying?.label?.pl;
    const parcel = parcelOf(label ?? 'no label');
    const places = [...this.known.values()].filter((rule) => rule.fits(parcel)).map(({ place }) => place);
    const [place] = places;
    if (place === undefined || places.length > 1) {
      throw new Error(`${label} belongs to [${places.join()}], as far as the players know`);
    }
    if (place === 'floor') {
      this.press(elf, 'putDown');
      left.add(nameOf(tile));
      return;
    }
    this.goTo(elf, this.tilesFor(place));
    this.press(elf, 'putDown');
    if (this.view(elf).carrying !== null) throw new Error(`the ${place} does not take ${label}`);
  }

  pickUp(elf: ElfId, tile: Tile): void {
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

  crate(): void {
    for (const elf of this.elves) this.look(elf, 'crate');
  }

  /** The nearest elf goes to each shining plate. For "same time" all stop one step before it and then step on. */
  power(): void {
    const { room } = this.play;
    const [group] = room.plates;
    if (!group) throw new Error('no plates');
    // On the TV: the first ones shine, as many as the elves need.
    const needed = group.needed[this.elves.length as keyof typeof group.needed];
    const shining = group.tiles.slice(0, needed);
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
      if (!isHeld && this.play.wayTo(elf, [plate])?.length === 0) this.play.walk(elf, NEXT_TO_PLATES);
      return { elf, steps: this.play.walk(elf, plate, isHeld ? 0 : 1) };
    });
    for (const { elf, steps } of last) for (const dir of steps) this.play.act(elf, { t: 'move', dir });
    if ('holdSeconds' in group.way) this.play.wait(group.way.holdSeconds * 1000);
  }

  /** On Hard the last digit comes only now. Then one elf types the code at the door and goes out. */
  leave(): void {
    for (const elf of this.elves) this.look(elf, 'runes');
    const [elf] = this.elves;
    if (elf === undefined) throw new Error('nobody plays');
    this.goTo(elf, this.tilesFor('door'));
    this.press(elf, 'use');
    const length = this.view(elf).closeUp?.keypad?.length;
    if (length === undefined) throw new Error('no keypad at the door');
    const code = Array.from({ length }, (_, i) => this.digits.get(i + 1) ?? '?').join('');
    this.play.act(elf, { t: 'keypad', digits: code });
    if (this.view(elf).closeUp?.open !== true) throw new Error(`${code} does not open the door`);
    this.play.act(elf, { t: 'closePanel' });
    this.press(elf, 'use');
  }
}

/** Free tiles far from everything. */
const ASIDE: readonly Tile[] = [
  { x: 10, y: 5 },
  { x: 4, y: 3 },
  { x: 5, y: 6 },
  { x: 13, y: 7 },
  { x: 0, y: 9 },
  { x: 2, y: 9 },
];
/** One step from each plate. */
const NEXT_TO_PLATES: readonly Tile[] = [
  { x: 2, y: 6 },
  { x: 11, y: 5 },
  { x: 8, y: 3 },
];
