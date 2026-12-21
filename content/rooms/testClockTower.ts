import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone, type CloseUpView, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvObject } from '../../src/shared/game/tvView';
import type { Tile } from '../../src/shared/grid/tile';
import type { ElfId } from '../../src/shared/lobby/elves';
import { CLOCK_SIGNS, type ClockSign } from '../../src/shared/rooms/objects';

// For the tests of the Clock Tower: what the clues mean, and players who only know what their phones and the TV have shown
// them.

export const SMALL_CLOCKS = ['kitchen', 'stable', 'workshop'] as const;
export type SmallClockId = (typeof SMALL_CLOCKS)[number];
/** What the three small clocks show, in the order of `SMALL_CLOCKS`; `null` = not set. */
export type Setting = readonly (ClockSign | null)[];

/** Every way to leave the three small clocks, also not set. */
export const ALL_SETTINGS: readonly Setting[] = SMALL_CLOCKS.reduce<Setting[]>(
  (settings) => settings.flatMap((setting) => [null, ...CLOCK_SIGNS].map((sign) => [...setting, sign])),
  [[]],
);

type Times = Readonly<Record<SmallClockId, ClockSign>>;
export type Clue = (times: Times) => boolean;

/** Moves of the big clock from one time to the other; after the night comes the morning. */
export const movesBetween = (from: ClockSign, to: ClockSign): number =>
  (CLOCK_SIGNS.indexOf(to) - CLOCK_SIGNS.indexOf(from) + CLOCK_SIGNS.length) % CLOCK_SIGNS.length;
const differentTimes = (times: Times): number => new Set(Object.values(times)).size;

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Clue>> = {
  '„Kuchnia wstaje w nocy, / bo piecze pierniki.”': ({ kitchen }) => kitchen === 'moon',
  '„Kuku! Stajnia wstaje rano.”': ({ stable }) => stable === 'bell',
  '„Warsztat wstaje w dzień.”': ({ workshop }) => workshop === 'sun',
  '„Kuchnia wstaje. / Wielki zegar rusza się raz / i wstaje stajnia.”': ({ kitchen, stable }) =>
    movesBetween(kitchen, stable) === 1,
  '„Kuku! W dzień nie wstaje nikt, / a każdy o innej porze.”': (times) =>
    !Object.values(times).includes('sun') && differentTimes(times) === 3,
  '„Warsztat nie wstaje wieczorem.”': ({ workshop }) => workshop !== 'star',
  '„Kuchnia wstaje. / Wielki zegar rusza się 2 razy / i wstaje warsztat.”': ({ kitchen, workshop }) =>
    movesBetween(kitchen, workshop) === 2,
  '„Kuku! Dwa zegary dzwonią razem, / a trzeci o innej porze.”': (times) => differentTimes(times) === 2,
  '„Stajnia wstaje w nocy, / a kuchnia o innej porze.”': ({ kitchen, stable }) =>
    stable === 'moon' && kitchen !== 'moon',
};

/** The settings of clocks that are all set and that fit all the clues. */
export function settingsFor(clues: readonly Clue[]): Setting[] {
  return ALL_SETTINGS.filter(([kitchen, stable, workshop]) => {
    if (!kitchen || !stable || !workshop) return false;
    return clues.every((clue) => clue({ kitchen, stable, workshop }));
  });
}

/** What can be seen only at one time, and at which one. */
const TIME_FOR = { runes: 'moon', shelf: 'bell', table: 'star', shaft: 'sun' } as const satisfies Record<
  string,
  ClockSign
>;
const isTimed = (id: string): id is keyof typeof TIME_FOR => id in TIME_FOR;

const linesOf = ({ lines }: CloseUpView): string => lines.map(({ text }) => text.pl).join(' / ');

/**
 * Plays the room by real steps. The players see the times and the running tower on the TV; clues and digits count only
 * after they were on a phone. `readClues` and `findFirstDigits` come in any order, then `setClocks`, `turnCrank` and `leave`.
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

  private timeOn(clock: 'bigClock' | SmallClockId): string | null {
    return this.onTv(clock)?.sign ?? null;
  }

  /** With `mistake` they set the workshop one time too late first, and turn the crank once. */
  solve({ mistake = false } = {}): void {
    this.readClues();
    this.findFirstDigits();
    if (mistake) {
      this.setClocks({ workshopLate: true });
      if (this.turnCrank()) throw new Error('the tower runs with a wrong time');
    }
    this.setClocks();
    if (!this.turnCrank()) throw new Error('the tower stands still');
    this.leave();
  }

  readClues(): void {
    for (const id of ['shelf', 'table', 'runes'] as const) {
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

  /** Until the TV shows the right time on every small clock, or on the first `count` of them. */
  setClocks({ workshopLate = false, count = SMALL_CLOCKS.length as number } = {}): void {
    const [setting, ...more] = settingsFor(this.clues);
    if (!setting || more.length > 0) throw new Error(`the clues allow ${more.length + 1} settings`);
    for (const [i, clock] of SMALL_CLOCKS.slice(0, count).entries()) {
      const right = setting[i];
      if (!right) throw new Error(`no time for ${clock}`);
      const time = workshopLate && clock === 'workshop' ? timeAfter(right) : right;
      if (this.timeOn(clock) === time) continue;
      this.moveBigClock(time);
      this.press(this.goToNearest(clock));
      if (this.timeOn(clock) !== time) throw new Error(`${clock} does not take the time ${time}`);
    }
  }

  private moveBigClock(time: ClockSign): void {
    if (this.timeOn('bigClock') === time) return;
    const elf = this.goToNearest('bigClock');
    // Four times, so more presses than that mean that the clock is stuck.
    for (let k = 0; k < CLOCK_SIGNS.length && this.timeOn('bigClock') !== time; k++) this.press(elf);
    if (this.timeOn('bigClock') !== time) throw new Error(`the big clock never shows ${time}`);
  }

  /** Whether the tower runs now; everybody sees it on the TV. */
  turnCrank(): boolean {
    this.press(this.goToNearest('crank'));
    return this.onTv('crank')?.open === true;
  }

  /** They look for the digits that are still missing; then the nearest elf types the code at the door and goes out. */
  leave(): void {
    for (const id of ['crank', 'runes', 'shelf']) {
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

  /** At its time, one after the other looks at the object, the nearest first, until one of them sees what they need. */
  private whoSees(id: string, isIt: (closeUp: CloseUpView) => boolean): void {
    if (isTimed(id)) this.moveBigClock(TIME_FOR[id]);
    for (const elf of this.byDistance(id)) {
      this.goTo(elf, this.tilesFor(id));
      if (isIt(this.look(elf, id))) return;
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

const timeAfter = (time: ClockSign): ClockSign =>
  CLOCK_SIGNS.find((next) => movesBetween(time, next) === 1) ?? time;

/** Free tiles from which nothing is in reach. */
const ASIDE: readonly Tile[] = [
  { x: 2, y: 2 },
  { x: 6, y: 2 },
  { x: 12, y: 1 },
  { x: 4, y: 6 },
  { x: 9, y: 6 },
  { x: 1, y: 9 },
  { x: 13, y: 9 },
];
