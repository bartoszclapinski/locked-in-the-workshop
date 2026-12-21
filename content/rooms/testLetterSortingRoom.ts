import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvObject, type TvRoomView } from '../../src/shared/game/tvView';
import type { Tile } from '../../src/shared/grid/tile';
import type { ElfId } from '../../src/shared/lobby/elves';
import type { ObjectSign } from '../../src/shared/rooms/objects';
import { MAX_HOLD_SECONDS } from '../../src/shared/rooms/plates';

// For the tests of the Letter Sorting Room: players who only know what their phones and the TV have shown them.

/** A drawer as the players see it on the TV: its sign, its wall and its place in the row from the corner. */
export interface SeenDrawer {
  readonly sign: ObjectSign;
  readonly row: 'door' | 'runes';
  readonly place: number;
}
type Allows = (drawer: SeenDrawer, all: readonly SeenDrawer[]) => boolean;

const nextTo =
  (sign: ObjectSign): Allows =>
  (drawer, all) =>
    all.some(
      (other) =>
        other.sign === sign && other.row === drawer.row && Math.abs(other.place - drawer.place) === 1,
    );

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Allows>> = {
  '„List leży w szufladzie / ze śnieżynką.”': ({ sign }) => sign === 'snowflake',
  '„Szukaj gwiazdki, księżyca, / śnieżynki albo słońca.”': ({ sign }) =>
    ['star', 'moon', 'snowflake', 'sun'].includes(sign),
  '„Wisi tuż obok słońca / albo tuż obok serca.”': (drawer, all) =>
    nextTo('sun')(drawer, all) || nextTo('heart')(drawer, all),
  'Wróbel ćwierka: / „Na ścianie z runami!”': ({ row }) => row === 'runes',
  'Wróbel ćwierka: / „Nie na ścianie z drzwiami!”': ({ row }) => row !== 'door',
  'Świeci napis: / „Nie słońce.”': ({ sign }) => sign !== 'sun',
  'Świeci napis: / „Nie słońce, nie serce, nie dzwonek.”': ({ sign }) =>
    !['sun', 'heart', 'bell'].includes(sign),
  'Świeci napis: / „Nie na końcu rzędu.”': ({ row, place }, all) =>
    place !== 0 && all.some((other) => other.row === row && other.place > place),
};

/** The drawers of the TV, each with what the players can say about it. */
export function seenDrawers(objects: readonly TvObject[]): (SeenDrawer & { readonly id: string })[] {
  const drawers = objects.filter(({ look }) => look === 'drawers');
  return drawers.map(({ id, sign, tiles: [tile] }) => {
    if (sign === undefined || tile === undefined) throw new Error(`the drawer ${id} has no sign`);
    const row = tile.y === 0 ? 'door' : 'runes';
    const along = (other: Tile): number => (row === 'door' ? other.x : other.y);
    const inRow = drawers.flatMap(({ tiles: [other] }) =>
      other !== undefined && (row === 'door' ? other.y === 0 : other.x === 0 && other.y > 0)
        ? [along(other)]
        : [],
    );
    return { id, sign, row, place: inRow.filter((other) => other < along(tile)).length };
  });
}

export type Strand = 'letter' | 'machine';

/**
 * Plays the room by real steps. The players see the drawers with their signs, the open ones and the pedals on the TV;
 * clues and digits count only after they were on a phone. `letter` and `machine` come in any order, then `leave`.
 */
export class Solver {
  private readonly digits = new Map<number, number>();
  private readonly clues: Allows[] = [];

  constructor(readonly play: Play) {}

  /** The elves on the floor. */
  private get elves(): ElfId[] {
    return Object.keys(this.play.game.tiles) as ElfId[];
  }

  view(elf: ElfId): PhoneView {
    const { game, lobby, room } = this.play;
    return viewForPhone(game, lobby, elf, room);
  }

  get tv(): TvRoomView {
    const { game, lobby, room } = this.play;
    return viewForTv(game, lobby, room, TEST_ROOM_INFO);
  }

  solve(strands: readonly Strand[] = ['letter', 'machine']): void {
    this.readClues();
    for (const strand of strands) {
      if (strand === 'letter') this.findLetter();
      else this.startMachine();
    }
    this.leave();
  }

  /** Everybody looks at everything that can be read from the start. */
  readClues(): void {
    for (const id of ['runes', 'tree', 'table', 'crate', 'chute']) this.lookAll(id);
  }

  /** The drawers that all clues read so far allow. */
  get candidates(): string[] {
    const all = seenDrawers(this.tv.objects);
    return all.filter((drawer) => this.clues.every((allows) => allows(drawer, all))).map(({ id }) => id);
  }

  /** Opens the drawer only when the clues leave exactly one, or looks into it when the TV shows it open. */
  findLetter(elf = this.elves[0]): void {
    if (elf === undefined) throw new Error('nobody plays');
    const [drawer, ...more] = this.candidates;
    if (drawer === undefined || more.length > 0) {
      throw new Error(`the clues allow the drawers [${this.candidates.join()}]`);
    }
    if (!this.isOpen(drawer)) this.openDrawer(elf, drawer);
    this.lookAll(drawer);
  }

  /** Action at the drawer; the phone must show the letter, never a message of a wrong drawer. */
  openDrawer(elf: ElfId, id: string): void {
    this.goTo(elf, this.tilesFor(id));
    this.press(elf, 'use');
    const { closeUp } = this.view(elf);
    if (closeUp?.digit === undefined || closeUp.digit === null)
      throw new Error(`no letter in the drawer ${id}`);
    this.remember(closeUp);
    this.play.act(elf, { t: 'closePanel' });
  }

  /**
   * The nearest elf goes to each pedal that the TV shows shining. All stop one step before it and step on together,
   * which works whether the pedals are held or stepped on at the same time; then they wait while the TV counts.
   */
  startMachine(): void {
    const [group] = this.tv.plates;
    if (!group) throw new Error('no pedals');
    const needed = group.plates.filter(({ state }) => state !== 'dark' && state !== 'done');
    const free = this.elves;
    const pairs = needed.map(({ tile: plate }) => {
      const ways = free.map((elf) => ({ elf, steps: this.play.wayTo(elf, [plate])?.length ?? Infinity }));
      const [nearest] = ways.sort((a, b) => a.steps - b.steps);
      if (!nearest) throw new Error('too few elves');
      free.splice(free.indexOf(nearest.elf), 1);
      return { elf: nearest.elf, plate };
    });
    // Who already stands on a pedal steps off, or it would count too early.
    const last = pairs.map(({ elf, plate }) => {
      if (this.play.wayTo(elf, [plate])?.length === 0) this.play.walk(elf, NEXT_TO_PEDALS);
      return { elf, steps: this.play.walk(elf, plate, 1) };
    });
    for (const { elf, steps } of last) for (const dir of steps) this.play.act(elf, { t: 'move', dir });
    for (let second = 0; second <= MAX_HOLD_SECONDS && this.tv.plates[0]?.progress; second++) {
      this.play.wait(1000);
    }
    if (this.tv.plates[0]?.plates.some(({ state }) => state !== 'done'))
      throw new Error('the machine does not run');
    this.lookAll('machine');
  }

  /** On Hard the last digit comes only now. Then one elf types the code at the door and goes out. */
  leave(): void {
    this.lookAll('runes');
    const [elf] = this.elves;
    if (elf === undefined) throw new Error('nobody plays');
    this.goTo(elf, this.tilesFor('door'));
    this.press(elf, 'use');
    const length = this.view(elf).closeUp?.keypad?.length;
    if (length === undefined) throw new Error('no keypad at the door');
    const seen = Array.from({ length }, (_, i) => this.digits.get(i + 1));
    if (seen.includes(undefined)) throw new Error(`only the digits ${seen.join()}`);
    this.play.act(elf, { t: 'keypad', digits: seen.join('') });
    if (!this.isOpen('door')) throw new Error(`the door does not open with ${seen.join()}`);
    this.play.act(elf, { t: 'closePanel' });
    this.press(elf, 'use');
  }

  private lookAll(id: string): void {
    for (const elf of this.elves) this.look(elf, id);
  }

  /** Looks at the object and remembers what the own phone says. */
  look(elf: ElfId, id: string): void {
    this.goTo(elf, this.tilesFor(id));
    this.play.act(elf, { t: 'inspect' });
    const { closeUp } = this.view(elf);
    if (closeUp === null) throw new Error(`${elf} sees nothing at ${id}`);
    this.remember(closeUp);
    this.play.act(elf, { t: 'closePanel' });
  }

  private remember({ lines, digit }: NonNullable<PhoneView['closeUp']>): void {
    const clue = CLUE_MEANINGS[lines.map(({ text }) => text.pl).join(' / ')];
    if (clue) this.clues.push(clue);
    if (digit) this.digits.set(digit.place, digit.value);
  }

  private isOpen(id: string): boolean {
    return this.tv.objects.some((object) => object.id === id && object.open);
  }

  /** From where the object can be used, read from the room file; the players see it when they come close. */
  private tilesFor(id: string): readonly Tile[] {
    const object = this.play.room.objects.find((one) => one.id === id);
    if (!object) throw new Error(`no ${id}`);
    return object.useFrom;
  }

  /** Past the others; when they stand in the way, one of them steps aside first, as at home. */
  goTo(elf: ElfId, tiles: readonly Tile[]): void {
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

  /** Action, when the hands are ready again and the button says this. */
  private press(elf: ElfId, button: PhoneView['action']): void {
    this.play.wait(DOUBLE_TAP_MS);
    const { action } = this.view(elf);
    if (action !== button) throw new Error(`the button of ${elf} says ${action}, not ${button}`);
    this.play.act(elf, { t: 'action' });
  }
}

/** Free tiles far from everything. */
const ASIDE: readonly Tile[] = [
  { x: 10, y: 4 },
  { x: 6, y: 2 },
  { x: 7, y: 5 },
  { x: 10, y: 8 },
  { x: 9, y: 9 },
  { x: 2, y: 9 },
  { x: 13, y: 5 },
];
/** One step from each pedal. */
const NEXT_TO_PEDALS: readonly Tile[] = [
  { x: 7, y: 3 },
  { x: 9, y: 4 },
  { x: 7, y: 7 },
];
