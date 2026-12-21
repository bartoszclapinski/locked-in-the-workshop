import { DOUBLE_TAP_MS } from '../../src/shared/game/items';
import { viewForPhone, type CloseUpView, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvObject } from '../../src/shared/game/tvView';
import type { Tile } from '../../src/shared/grid/tile';
import type { ElfId } from '../../src/shared/lobby/elves';
import { COOKIE_SIGNS, type CookieSign } from '../../src/shared/rooms/objects';

// For the tests of the Gingerbread Kitchen: players who only know what their phones and the TV have shown them.

/** Which cookies have icing: for every shape the four rows, counted from the oven. */
export type Pattern = Readonly<Record<CookieSign, readonly boolean[]>>;
export const ROWS = [1, 2, 3, 4] as const;

/** Every way to put icing on twelve cookies. */
export const ALL_PATTERNS: readonly Pattern[] = Array.from({ length: 2 ** 12 }, (_, number) => {
  const rowsOf = (shape: number): boolean[] => ROWS.map((_row, i) => ((number >> (4 * shape + i)) & 1) === 1);
  return { star: rowsOf(0), heart: rowsOf(1), moon: rowsOf(2) };
});

type Allows = (pattern: Pattern) => boolean;
/** Exactly these rows of the shape have icing; they are counted from 1, as in the texts. */
const onlyRows =
  (sign: CookieSign, ...rows: readonly number[]): Allows =>
  (pattern) =>
    pattern[sign].every((hasIcing, i) => hasIcing === rows.includes(i + 1));
/** How many cookies of the row have icing. */
const inRow = (pattern: Pattern, i: number): number =>
  COOKIE_SIGNS.filter((sign) => pattern[sign][i] === true).length;

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Allows>> = {
  '„Wszystkie gwiazdki / mają lukier.”': onlyRows('star', 1, 2, 3, 4),
  '„Gwiazdki z lukrem: / tylko rząd pierwszy i czwarty.”': onlyRows('star', 1, 4),
  // Of the neighbours 1–2, 2–3 and 3–4 only the ones in the middle have no end row.
  '„Dwie gwiazdki mają lukier. / Są w sąsiednich rzędach, ale żadna w skrajnym.”': onlyRows('star', 2, 3),
  '„Z serc lukier ma / tylko to w pierwszym rzędzie.”': onlyRows('heart', 1),
  '„Serce ma lukier zawsze tam, gdzie gwiazdka w jego rzędzie go nie ma, / i tylko tam.”': ({
    star,
    heart,
  }) => heart.every((hasIcing, i) => hasIcing !== star[i]),
  '„Księżyc ma lukier, gdy gwiazdka i serce w jego rzędzie są takie same: / oba z lukrem albo oba bez. Inaczej nie.”':
    ({ star, heart, moon }) => moon.every((hasIcing, i) => hasIcing === (star[i] === heart[i])),
  'Świeci przepis: / „Księżyce z lukrem: tylko rząd drugi i trzeci.”': onlyRows('moon', 2, 3),
  'Świeci przepis: / „W każdym rzędzie dwa pierniki z lukrem, w ostatnim tylko jeden.”': (pattern) =>
    ROWS.every((row, i) => inRow(pattern, i) === (row === 4 ? 1 : 2)),
  '„Piec 8 minut. / Tylko jedno serce jest bez lukru: w ostatnim rzędzie, w którym gwiazdka też go nie ma.”':
    ({ star, heart }) => {
      const plainStar = star.lastIndexOf(false);
      return plainStar >= 0 && heart.every((hasIcing, i) => hasIcing === (i !== plainStar));
    },
};

/** Only who can repair the oven sees this. */
const CAN_REPAIR = 'Akcja je naprawi.';

const linesOf = ({ lines }: CloseUpView): string => lines.map(({ text }) => text.pl).join(' / ');

/**
 * Plays the room by real steps. The players see the cookies and the oven on the TV; clues and digits count only after they
 * were on a phone. `repair`, `readClues` and `findFirstDigits` come in any order, then `putIcing`, `bake` and `leave`.
 */
export class Solver {
  private readonly digits = new Map<number, number>();
  private readonly clues: Allows[] = [];

  constructor(readonly play: Play) {}

  /** The elves on the floor. */
  private get elves(): ElfId[] {
    return Object.keys(this.play.game.tiles) as ElfId[];
  }

  private view(elf: ElfId): PhoneView {
    const { game, lobby, room } = this.play;
    return viewForPhone(game, lobby, elf, room);
  }

  private get seenOnTv(): readonly TvObject[] {
    const { game, lobby, room } = this.play;
    return viewForTv(game, lobby, room, TEST_ROOM_INFO).objects;
  }

  private isOpen(id: string): boolean {
    return this.seenOnTv.some((object) => object.id === id && object.open);
  }

  /** With `mistake` they bake once with one cookie missing. */
  solve({ mistake = false } = {}): void {
    this.repair();
    this.readClues();
    this.findFirstDigits();
    if (mistake) {
      this.putIcing({ missing: 1 });
      if (this.bake()) throw new Error('the wrong pattern is baked');
    }
    this.putIcing();
    if (!this.bake()) throw new Error('the oven stays cold');
    this.leave();
  }

  repair(): void {
    const elf = this.whoSees('oven', (closeUp) => linesOf(closeUp).includes(CAN_REPAIR));
    this.press(elf);
  }

  readClues(): void {
    for (const id of ['runes', 'shelf', 'table']) {
      this.whoSees(id, (closeUp) => {
        const clue = CLUE_MEANINGS[linesOf(closeUp)];
        if (clue) this.clues.push(clue);
        return clue !== undefined;
      });
    }
  }

  findFirstDigits(): void {
    for (const id of ['crate', 'shaft']) this.whoSees(id, ({ digit }) => digit !== null);
  }

  /** The patterns that everything read so far allows. */
  get candidates(): Pattern[] {
    return ALL_PATTERNS.filter((pattern) => this.clues.every((allows) => allows(pattern)));
  }

  /** Until the picture on the TV is right except for the last `missing` cookies, or only the next `presses`. */
  putIcing({ missing = 0, presses = Infinity } = {}): void {
    const [pattern, ...more] = this.candidates;
    if (!pattern || more.length > 0) throw new Error(`the clues allow ${more.length + 1} patterns`);
    const wrong = this.cookies.filter(({ sign, row, open }) => open !== pattern[sign][row]);
    for (const { id, open } of wrong.slice(0, Math.min(wrong.length - missing, presses))) {
      this.press(this.goToNearest(id));
      if (this.isOpen(id) === open) throw new Error(`the icing of ${id} does not change`);
    }
  }

  /** As the TV shows them; the row 0 is the nearest one to the oven. */
  private get cookies(): { id: string; sign: CookieSign; row: number; open: boolean }[] {
    const all = this.seenOnTv.filter(({ look }) => look === 'cookie');
    return COOKIE_SIGNS.flatMap((sign) =>
      all
        .filter((cookie) => cookie.sign === sign)
        .sort((a, b) => (a.tiles[0]?.y ?? 0) - (b.tiles[0]?.y ?? 0))
        .map(({ id, open }, row) => ({ id, sign, row, open })),
    );
  }

  /** Whether the oven is hot now. */
  bake(): boolean {
    this.press(this.goToNearest('oven'));
    return this.isOpen('oven');
  }

  /** The keypad says how many digits there are; they look for the others, and one elf types the code and goes out. */
  leave(): void {
    const { elf: first, length } = this.keypad();
    this.play.act(first, { t: 'closePanel' });
    for (const id of ['oven', 'table', 'shelf']) {
      if (this.digits.size < length) this.whoSees(id, ({ digit }) => digit !== null);
    }
    const seen = Array.from({ length }, (_, i) => this.digits.get(i + 1));
    if (seen.includes(undefined)) throw new Error(`only the digits ${seen.join()}`);
    const { elf } = this.keypad();
    this.play.act(elf, { t: 'keypad', digits: seen.join('') });
    if (!this.isOpen('door')) throw new Error(`the door does not open with ${seen.join()}`);
    this.play.act(elf, { t: 'closePanel' });
    this.press(elf);
  }

  /** The nearest elf opens the keypad of the door. */
  private keypad(): { elf: ElfId; length: number } {
    const elf = this.goToNearest('door');
    this.press(elf);
    const length = this.view(elf).closeUp?.keypad?.length;
    if (length === undefined) throw new Error('no keypad at the door');
    return { elf, length };
  }

  /** One after the other looks at the object, the nearest first, until one of them sees what they need. */
  private whoSees(id: string, isIt: (closeUp: CloseUpView) => boolean): ElfId {
    for (const elf of this.byDistance(id)) {
      this.goTo(elf, this.tilesFor(id));
      if (isIt(this.look(elf, id))) return elf;
    }
    throw new Error(`nobody can use ${id}`);
  }

  /** Looks at the object next to the elf and remembers the digit that the own phone shows. */
  private look(elf: ElfId, id: string): CloseUpView {
    this.play.act(elf, { t: 'inspect' });
    const { closeUp } = this.view(elf);
    if (closeUp === null) throw new Error(`${elf} sees nothing at ${id}`);
    if (closeUp.digit) this.digits.set(closeUp.digit.place, closeUp.digit.value);
    this.play.act(elf, { t: 'closePanel' });
    return closeUp;
  }

  /** From where the object can be used, read from the room file; the players see it when they come close. */
  private tilesFor(id: string): readonly Tile[] {
    const object = this.play.room.objects.find((one) => one.id === id);
    if (!object) throw new Error(`no ${id}`);
    return object.useFrom;
  }

  private byDistance(id: string): ElfId[] {
    const steps = (elf: ElfId): number => this.play.wayTo(elf, this.tilesFor(id))?.length ?? Infinity;
    const ways = this.elves.map((elf) => ({ elf, steps: steps(elf) }));
    // `Infinity - Infinity` is no number.
    return ways.sort((a, b) => (a.steps === b.steps ? 0 : a.steps - b.steps)).map(({ elf }) => elf);
  }

  private goToNearest(id: string): ElfId {
    const [elf] = this.byDistance(id);
    if (elf === undefined) throw new Error('nobody plays');
    this.goTo(elf, this.tilesFor(id));
    return elf;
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

  /** Action, not as the second tap of a double tap. */
  private press(elf: ElfId): void {
    this.play.wait(DOUBLE_TAP_MS);
    this.play.act(elf, { t: 'action' });
  }
}

/** Free tiles from which nothing is in reach. */
const ASIDE: readonly Tile[] = [
  { x: 4, y: 4 },
  { x: 6, y: 3 },
  { x: 8, y: 5 },
  { x: 11, y: 5 },
  { x: 6, y: 7 },
  { x: 2, y: 4 },
  { x: 13, y: 6 },
];
