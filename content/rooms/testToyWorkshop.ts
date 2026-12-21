import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { viewForPhone, type CloseUpView, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvRoomView } from '../../src/shared/game/tvView';
import type { Tile } from '../../src/shared/grid/tile';
import type { ElfId } from '../../src/shared/lobby/elves';
import { TOY_SIGNS, type ToySign } from '../../src/shared/rooms/objects';

// For the tests of the Toy Workshop: players who only know what their phones and the TV have shown them.

export type Melody = readonly ToySign[];

/** Every melody of this length in which no toy plays twice in a row. */
export function melodiesOf(length: number): Melody[] {
  let all: Melody[] = [[]];
  for (let i = 0; i < length; i++) {
    all = all.flatMap((notes) =>
      TOY_SIGNS.filter((toy) => toy !== notes.at(-1)).map((toy) => [...notes, toy]),
    );
  }
  return all;
}

type Allows = (melody: Melody) => boolean;
/** The notes are counted from 1, as in the texts. */
const plays =
  (notes: Readonly<Record<number, ToySign>>): Allows =>
  (melody) =>
    Object.entries(notes).every(([place, toy]) => melody[Number(place) - 1] === toy);
const same =
  (a: number, b: number): Allows =>
  (melody) =>
    melody[a - 1] === melody[b - 1];

/** What each clue says, by all its lines in Polish; the reviewer checks that a text says what its predicate says. */
export const CLUE_MEANINGS: Readonly<Record<string, Allows>> = {
  '„Pierwszy gra miś. / Czwarty gra pociąg.”': plays({ 1: 'bear', 4: 'train' }),
  '„Pierwsza gra kaczka. / Czwarty gra pociąg.”': plays({ 1: 'duck', 4: 'train' }),
  '„Pierwszy gra pociąg, czwarta kaczka. / Siódmy dźwięk jest taki jak trzeci.”': (melody) =>
    plays({ 1: 'train', 4: 'duck' })(melody) && same(7, 3)(melody),
  'Zegar nuci: / „Drugi gra bęben.”': plays({ 2: 'drum' }),
  'Zegar nuci: / „Drugi gra miś, piąta kaczka.”': plays({ 2: 'bear', 5: 'duck' }),
  'Zegar nuci: / „Drugi i piąty dźwięk gra zabawka, która potrzebuje pałeczek.”': plays({
    2: 'drum',
    5: 'drum',
  }),
  'Świecą nuty: / „Trzecia gra kaczka.”': plays({ 3: 'duck' }),
  'Świecą nuty: / „Trzeci gra bęben, szósty miś.”': plays({ 3: 'drum', 6: 'bear' }),
  '„Próba o 9. / Trzeci gra miś. / Szósty dźwięk jest taki jak pierwszy.”': (melody) =>
    plays({ 3: 'bear' })(melody) && same(6, 1)(melody),
};

/** What the door says about the melody. */
const LENGTHS: Readonly<Record<string, number>> = {
  'Melodia ma cztery dźwięki.': 4,
  'Melodia ma sześć dźwięków.': 6,
  'Melodia ma siedem dźwięków.': 7,
};
/** What a toy says after a note. */
const NOTE_NUMBERS: Readonly<Record<string, number>> = {
  ...{ 'Gra! To był pierwszy dźwięk.': 1, 'Gra! To był drugi dźwięk.': 2, 'Gra! To był trzeci dźwięk.': 3 },
  ...{ 'Gra! To był czwarty dźwięk.': 4, 'Gra! To był piąty dźwięk.': 5, 'Gra! To był szósty dźwięk.': 6 },
};
/** Only who can repair something sees one of these. */
const CAN_REPAIR = ['Akcja ją podniesie.', 'Akcja to wyciągnie.', 'Akcja je naprawi.'];

const linesOf = ({ lines }: CloseUpView): string => lines.map(({ text }) => text.pl).join(' / ');

/**
 * Plays the room by real steps. The players see the toys and which of them play on the TV; clues, notes and digits count
 * only after they were on a phone. `repair` and `readClues` come in any order, then `playConcert` and `leave`.
 */
export class Solver {
  private readonly digits = new Map<number, number>();
  private readonly clues: Allows[] = [];
  private length: number | null = null;
  /** How many notes have been played, as the phones said. */
  private played = 0;

  constructor(readonly play: Play) {}

  /** The elves on the floor. */
  private get elves(): ElfId[] {
    return Object.keys(this.play.game.tiles) as ElfId[];
  }

  private view(elf: ElfId): PhoneView {
    const { game, lobby, room } = this.play;
    return viewForPhone(game, lobby, elf, room);
  }

  private get tv(): TvRoomView {
    const { game, lobby, room } = this.play;
    return viewForTv(game, lobby, room, TEST_ROOM_INFO);
  }

  /** With `mistake` they play one wrong toy after the first note. */
  solve({ mistake = false } = {}): void {
    this.repair();
    this.readClues();
    this.playConcert({ mistake });
    this.leave();
  }

  repair(): void {
    for (const id of ['crate', 'shaft', 'train']) {
      const elf = this.whoSees(id, (closeUp) => CAN_REPAIR.some((line) => linesOf(closeUp).includes(line)));
      this.press(elf);
    }
  }

  readClues(): void {
    this.whoSees('door', (closeUp) => {
      this.length = LENGTHS[closeUp.lines.at(-1)?.text.pl ?? ''] ?? null;
      return this.length !== null;
    });
    for (const id of ['runes', 'clock', 'table']) {
      this.whoSees(id, (closeUp) => {
        const clue = CLUE_MEANINGS[linesOf(closeUp)];
        if (clue) this.clues.push(clue);
        return clue !== undefined;
      });
    }
  }

  /** The melodies that everything read so far allows. */
  get candidates(): Melody[] {
    if (this.length === null) throw new Error('nobody has read how long the melody is');
    return melodiesOf(this.length).filter((melody) => this.clues.every((allows) => allows(melody)));
  }

  /** Until all toys play, or only the first `notes`. After every press they go by what the phone said. */
  playConcert({ mistake = false, notes = Infinity } = {}): void {
    const [melody, ...more] = this.candidates;
    if (!melody || more.length > 0) throw new Error(`the clues allow ${more.length + 1} melodies`);
    let isWrongDue = mistake;
    let refused: ToySign | undefined;
    for (let presses = 0; !this.isConcert && this.played < notes; presses++) {
      if (presses > 3 * melody.length) throw new Error('the concert never ends');
      const right = melody[this.played];
      const isWrong = isWrongDue && this.played === 1;
      if (isWrong) isWrongDue = false;
      const avoided = isWrong ? [right, melody[0]] : [refused];
      const toy = [...(right ? [right] : []), ...TOY_SIGNS].find((one) => !avoided.includes(one));
      if (!toy) throw new Error('no toy is left');
      refused = this.playToy(toy) ? undefined : toy;
    }
  }

  /** Whether another note may come now; not when this toy has just played. */
  private playToy(toy: ToySign): boolean {
    const elf = this.goToNearest(toy);
    this.press(elf);
    const text = this.view(elf).toast?.text;
    const said = typeof text === 'object' ? text.pl : '';
    if (said.includes('właśnie grała')) return false;
    if (said.includes('od początku')) this.played = 0;
    else if (NOTE_NUMBERS[said] !== undefined) this.played = NOTE_NUMBERS[said];
    else if (!said.startsWith('Koncert!') && !said.startsWith('Jeszcze nie teraz')) {
      throw new Error(`the ${toy} says "${said}"`);
    }
    return true;
  }

  private get isConcert(): boolean {
    return this.tv.objects.every(({ look, open }) => look !== 'toy' || open);
  }

  /** Whoever is near looks for a digit at each toy and at the clock; one elf types the code and goes out. */
  leave(): void {
    for (const id of [...TOY_SIGNS, 'clock']) this.look(this.goToNearest(id), id);
    const elf = this.goToNearest('door');
    this.press(elf);
    const length = this.view(elf).closeUp?.keypad?.length;
    if (length === undefined) throw new Error('no keypad at the door');
    const seen = Array.from({ length }, (_, i) => this.digits.get(i + 1));
    if (seen.includes(undefined)) throw new Error(`only the digits ${seen.join()}`);
    this.play.act(elf, { t: 'keypad', digits: seen.join('') });
    if (!this.tv.objects.some(({ id, open }) => id === 'door' && open)) {
      throw new Error(`the door does not open with ${seen.join()}`);
    }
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

/** Free tiles far from everything. */
const ASIDE: readonly Tile[] = [
  { x: 5, y: 3 },
  { x: 8, y: 5 },
  { x: 2, y: 5 },
  { x: 10, y: 3 },
  { x: 9, y: 8 },
  { x: 5, y: 8 },
  { x: 13, y: 5 },
];
