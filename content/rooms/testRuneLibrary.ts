import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone, type CloseUpView, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvObject } from '../../src/shared/game/tvView';
import type { Tile } from '../../src/shared/grid/tile';
import type { ElfId } from '../../src/shared/lobby/elves';
import { BOOK_SIGNS, type BookSign } from '../../src/shared/rooms/objects';

// For the tests of the Rune Library: what the clues mean, and players who only know what their phones and the TV have shown
// them.

export const BOOKS = ['book1', 'book2', 'book3', 'book4'] as const;
export type BookId = (typeof BOOKS)[number];
/** What the four books show, from the first to the fourth; `null` = closed. */
export type Setting = readonly (BookSign | null)[];

/** Every way to leave the four books, also closed. */
export const ALL_SETTINGS: readonly Setting[] = BOOKS.reduce<Setting[]>(
  (settings) => settings.flatMap((setting) => [null, ...BOOK_SIGNS].map((sign) => [...setting, sign])),
  [[]],
);
const OPEN_SETTINGS = ALL_SETTINGS.filter((setting) => !setting.includes(null));

const WORDS = ['snow', 'fire', 'song', 'sleep'] as const;
type Word = (typeof WORDS)[number];
/** What every rune means. */
type Dictionary = Readonly<Record<BookSign, Word>>;

/** Every way to give the four words to the four runes. */
const ALL_DICTIONARIES: readonly Dictionary[] = WORDS.flatMap((star) =>
  WORDS.flatMap((moon) =>
    WORDS.flatMap((heart) => WORDS.map((drop): Dictionary => ({ star, moon, heart, drop }))),
  ),
).filter((dictionary) => new Set(Object.values(dictionary)).size === WORDS.length);

export type Clue = (dictionary: Dictionary, setting: Setting) => boolean;
/** The books show these words, from the first to the fourth. */
const spell =
  (...words: readonly Word[]): Clue =>
  (dictionary, setting) =>
    setting.every((sign, i) => sign !== null && dictionary[sign] === words[i]);

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Clue>> = {
  '„Sen, śnieg, pieśń, ogień.” / Każda księga pokaże jedno słowo.': spell('sleep', 'snow', 'song', 'fire'),
  '„Śnieg, ogień, śnieg, pieśń.” / Są cztery runy: śnieg, ogień, pieśń i sen.': spell(
    ...(['snow', 'fire', 'snow', 'song'] as const),
  ),
  '„Pieśń zaczyna i pieśń kończy. / Drugi jest sen, a po nim ogień.” / Są cztery runy: śnieg, ogień, pieśń i sen.':
    spell('song', 'sleep', 'fire', 'song'),
  '„Gwiazda to śnieg… / Księżyc to sen…”': ({ star, moon }) => star === 'snow' && moon === 'sleep',
  '„Serce to sen… / Kropla to nie ogień…”': ({ heart, drop }) => heart === 'sleep' && drop !== 'fire',
  '„Gwiazda to ani śnieg, / ani ogień…”': ({ star }) => star !== 'snow' && star !== 'fire',
  'Świeci napis: / „Serce to ogień. Kropla to pieśń.”': ({ heart, drop }) =>
    heart === 'fire' && drop === 'song',
  'Świeci napis: / „Śnieg to księżyc albo serce.”': ({ moon, heart }) => moon === 'snow' || heart === 'snow',
  '„Strona 6. / Sen to kropla albo serce. / Śnieg to gwiazda albo serce.”': ({ star, heart, drop }) =>
    (drop === 'sleep' || heart === 'sleep') && (star === 'snow' || heart === 'snow'),
};

/** The settings of open books that fit all the clues with at least one dictionary. */
export function settingsFor(clues: readonly Clue[]): Setting[] {
  return OPEN_SETTINGS.filter((setting) =>
    ALL_DICTIONARIES.some((dictionary) => clues.every((clue) => clue(dictionary, setting))),
  );
}

/** Only who can repair the stand of the third book sees this. */
const CAN_REPAIR = 'Akcja go naprawi.';
/** How the message about the right spell starts. */
const AWAKE = 'Hu!';

const linesOf = ({ lines }: CloseUpView): string => lines.map(({ text }) => text.pl).join(' / ');

/**
 * Plays the room by real steps. The players see the books on the TV; clues, digits and what the door says count only after
 * they were on a phone. `repair`, `readClues` and `findFirstDigits` come in any order, then `turnPages`, `saySpell` and
 * `leave`.
 */
export class Solver {
  private readonly digits = new Map<number, number>();
  /** Every card with a digit says how many there are. */
  private codeLength = 0;
  private readonly clues: Clue[] = [];

  constructor(readonly play: Play) {}

  /** The elves on the floor. */
  private get elves(): ElfId[] {
    return Object.keys(this.play.game.tiles) as ElfId[];
  }

  private view(elf: ElfId): PhoneView {
    const { game, lobby, room } = this.play;
    return viewForPhone(game, lobby, elf, room);
  }

  private onTv(id: string): TvObject | undefined {
    const { game, lobby, room } = this.play;
    return viewForTv(game, lobby, room, TEST_ROOM_INFO).objects.find((object) => object.id === id);
  }

  /** With `mistake` they say the spell once before the last book is turned. */
  solve({ mistake = false } = {}): void {
    this.repair();
    this.readClues();
    this.findFirstDigits();
    if (mistake) {
      this.turnPages({ missing: 1 });
      if (this.saySpell()) throw new Error('the wrong spell works');
    }
    this.turnPages();
    if (!this.saySpell()) throw new Error('the door stays asleep');
    this.leave();
  }

  repair(): void {
    const elf = this.whoSees('book3', (closeUp) => linesOf(closeUp).includes(CAN_REPAIR));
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

  /** Until the TV shows the right rune in every book except for the last `missing` ones, or only `presses` pages. */
  turnPages({ missing = 0, presses = Infinity } = {}): void {
    const [setting, ...more] = settingsFor(this.clues);
    if (!setting || more.length > 0) throw new Error(`the clues allow ${more.length + 1} settings`);
    let left = presses;
    for (const [i, book] of BOOKS.slice(0, BOOKS.length - missing).entries()) {
      if (this.signOf(book) === setting[i]) continue;
      const elf = this.goToNearest(book);
      // Four runes, so more presses than that mean that the book is stuck.
      for (let k = 0; k <= BOOK_SIGNS.length && this.signOf(book) !== setting[i]; k++) {
        if (left-- === 0) return;
        const before = this.signOf(book);
        this.press(elf);
        if (this.signOf(book) === before) throw new Error(`the page of ${book} does not turn`);
      }
    }
  }

  private signOf(book: BookId): string | null {
    return this.onTv(book)?.sign ?? null;
  }

  /** Whether it was the right one. The TV shows nothing, so the players learn it from the message on the phone. */
  saySpell(): boolean {
    const elf = this.goToNearest('door');
    this.press(elf);
    const text = this.view(elf).toast?.text;
    return typeof text === 'object' && text.pl.startsWith(AWAKE);
  }

  /** They look for the digits that are still missing; then the nearest elf types the code at the door and goes out. */
  leave(): void {
    for (const id of ['book3', 'runes', 'shelf']) {
      if (this.digits.size < this.codeLength) this.whoSees(id, ({ digit }) => digit !== null);
    }
    const seen = Array.from({ length: this.codeLength }, (_, i) => this.digits.get(i + 1));
    if (seen.length === 0 || seen.includes(undefined)) throw new Error(`only the digits ${seen.join()}`);
    const elf = this.goToNearest('door');
    this.press(elf);
    if (this.view(elf).closeUp?.keypad?.length !== seen.length) throw new Error('no such keypad at the door');
    this.play.act(elf, { t: 'keypad', digits: seen.join('') });
    if (!this.onTv('door')?.open) throw new Error(`the door does not open with ${seen.join()}`);
    this.play.act(elf, { t: 'closePanel' });
    this.press(elf);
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
    if (closeUp.digit) {
      this.digits.set(closeUp.digit.place, closeUp.digit.value);
      this.codeLength = closeUp.digit.of;
    }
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
  { x: 4, y: 2 },
  { x: 8, y: 2 },
  { x: 12, y: 2 },
  { x: 1, y: 6 },
  { x: 4, y: 6 },
  { x: 8, y: 6 },
  { x: 10, y: 6 },
];
