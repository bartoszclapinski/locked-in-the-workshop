import { DOUBLE_TAP_MS } from '../../src/shared/game/doubleTap';
import { isWithin, type Light } from '../../src/shared/game/light';
import { viewForPhone, type PhoneView } from '../../src/shared/game/phoneView';
import { nameOf } from '../../src/shared/game/testFloor';
import type { Play } from '../../src/shared/game/testPlay';
import { TEST_ROOM_INFO } from '../../src/shared/game/testTvInfo';
import { viewForTv, type TvRoomView } from '../../src/shared/game/tvView';
import type { Tile } from '../../src/shared/grid/tile';
import type { LocalizedText } from '../../src/shared/i18n/localizedText';
import type { ElfId } from '../../src/shared/lobby/elves';

// For the tests of the Boiler Room: players who only know what their phones and the TV have shown them.

export const VALVES = ['star', 'moon', 'heart', 'sun', 'drop'] as const;
export type Valve = (typeof VALVES)[number];

/** Every choice of open valves. */
const ALL_SETTINGS = VALVES.reduce<Valve[][]>(
  (all, valve) => all.flatMap((open) => [open, [...open, valve]]),
  [[]],
);

/** All lines of a close-up, and what the players learn from them about the open valves. */
interface Clue {
  readonly text: LocalizedText;
  readonly allows: (isOpen: (valve: Valve) => boolean) => boolean;
}

const CLUES: readonly Clue[] = [
  {
    text: { pl: '„Otwórz Słońce i Kroplę.”', en: '“Open the Sun and the Drop.”' },
    allows: (isOpen) => isOpen('sun') && isOpen('drop'),
  },
  {
    text: {
      pl: '„Kropla zawsze tak samo jak Słońce. Serce ma być zamknięte.”',
      en: '“The Drop always the same as the Sun. The Heart must be closed.”',
    },
    allows: (isOpen) => isOpen('drop') === isOpen('sun') && !isOpen('heart'),
  },
  {
    text: {
      pl: '„Słońce albo Serce: jedno otwarte, drugie zamknięte.”',
      en: '“The Sun or the Heart: one open, the other closed.”',
    },
    allows: (isOpen) => isOpen('sun') !== isOpen('heart'),
  },
  {
    text: { pl: 'Kocioł szepcze: „Otwórz Księżyc…”', en: 'The boiler whispers: “Open the Moon…”' },
    allows: (isOpen) => isOpen('moon'),
  },
  {
    text: { pl: 'Kocioł szepcze: „Otwórz Słońce…”', en: 'The boiler whispers: “Open the Sun…”' },
    allows: (isOpen) => isOpen('sun'),
  },
  {
    text: {
      pl: 'Kocioł szepcze: „Kropla tak samo jak Słońce…”',
      en: 'The boiler whispers: “The Drop the same as the Sun…”',
    },
    allows: (isOpen) => isOpen('drop') === isOpen('sun'),
  },
  {
    text: {
      pl: 'Świeci napis: „Gwiazda i Serce mają być zamknięte.”',
      en: 'A sign glows: “The Star and the Heart must be closed.”',
    },
    allows: (isOpen) => !isOpen('star') && !isOpen('heart'),
  },
  {
    text: {
      pl: 'Świeci napis: „Księżyc albo Gwiazda: jedno otwarte, nigdy oba.”',
      en: 'A sign glows: “The Moon or the Star: one is open, never both.”',
    },
    allows: (isOpen) => isOpen('moon') !== isOpen('star'),
  },
  {
    text: {
      pl: 'Świeci napis: „Otwarte są dokładnie 3 zawory.”',
      en: 'A sign glows: “Exactly 3 valves are open.”',
    },
    allows: (isOpen) => VALVES.filter(isOpen).length === 3,
  },
  {
    text: {
      pl: 'Uszczelka jest dziurawa. Ten zawór musi być zamknięty.',
      en: 'The seal has a hole. This valve must be closed.',
    },
    allows: (isOpen) => !isOpen('star'),
  },
];

/** Free tiles in the middle of the room, from which nothing can be used. */
const ASIDE: readonly Tile[] = [4, 5].flatMap((x) => [2, 3, 4, 5].map((y) => ({ x, y })));

/**
 * Plays the room by real steps. The players see the objects, the open valves and the lantern on the TV; clues and
 * digits count only after they were on a phone.
 */
export class Solver {
  private readonly digits = new Map<number, number>();
  private settings = ALL_SETTINGS;
  /** Whose turn it is to turn a valve or to use the door. */
  private turn = 0;
  /** Who has had the lantern in the hands. */
  readonly carriers = new Set<ElfId>();

  constructor(readonly play: Play) {}

  /** The elves on the floor. */
  private get elves(): ElfId[] {
    return Object.keys(this.play.game.tiles) as ElfId[];
  }

  private nextElf(): ElfId {
    const elf = this.elves[this.turn++ % this.elves.length];
    if (elf === undefined) throw new Error('nobody plays');
    return elf;
  }

  view(elf: ElfId): PhoneView {
    const { game, lobby, room } = this.play;
    return viewForPhone(game, lobby, elf, room);
  }

  get tv(): TvRoomView {
    const { game, lobby, room } = this.play;
    return viewForTv(game, lobby, room, TEST_ROOM_INFO);
  }

  get isDark(): boolean {
    return this.tv.dark === true;
  }

  solve(): void {
    this.readClues();
    this.setValves(this.setting);
    if (!this.pullLever()) throw new Error('no steam');
    this.finish();
  }

  /** Everything after the steam. */
  finish(): void {
    for (const id of ['vent', 'crate', 'boiler', 'runes', 'star']) this.lookAll(id);
    this.openDoor();
    this.leave();
  }

  /** In the dark: everybody goes from place to place with the lantern, and the next one carries it. */
  readClues(): void {
    for (const id of ['star', 'runes', 'boiler', 'moon', 'vent', 'crate']) {
      this.passLantern();
      this.lookAll(id);
    }
  }

  /** The open valves that all clues together allow. */
  get setting(): readonly Valve[] {
    const [setting, ...more] = this.settings;
    if (setting === undefined || more.length > 0) {
      throw new Error(`the clues allow ${this.settings.length} settings`);
    }
    return setting;
  }

  setValves(open: readonly Valve[]): void {
    for (const valve of VALVES) {
      if (this.isOpen(valve) === open.includes(valve)) continue;
      const elf = this.nextElf();
      this.goAndSee(elf, valve);
      this.press(elf, 'use');
      if (this.isOpen(valve) !== open.includes(valve)) throw new Error(`the ${valve} did not move`);
    }
  }

  /** Everybody tries it. Whether there is steam now. */
  pullLever(): boolean {
    for (const elf of this.elves) {
      this.goAndSee(elf, 'boiler');
      this.press(elf, 'use');
      if (!this.isDark) return true;
    }
    return false;
  }

  private isOpen(id: string): boolean {
    return this.tv.objects.some((object) => object.id === id && object.open);
  }

  /** Where the lantern is on the TV, and how far it shines. */
  private get light(): Light {
    const { items, players } = this.tv;
    const lantern = items.find(({ look }) => look === 'lantern');
    const { at, radius } = lantern ?? {};
    if (at === undefined || radius === undefined || 'object' in at) throw new Error('no light');
    const tile = 'elf' in at ? players.find(({ elf }) => elf === at.elf)?.tile : at.tile;
    if (!tile) throw new Error('the lantern is nowhere');
    return { tile, radius };
  }

  /** `null` = the lantern lies on the floor. */
  get carrier(): ElfId | null {
    return this.elves.find((elf) => this.view(elf).carrying !== null) ?? null;
  }

  /** The next elf takes the lantern, from the floor or after its carrier has put it down. */
  passLantern(): void {
    const { carrier, elves } = this;
    if (carrier !== null) this.putLanternDown(carrier);
    const next = elves[carrier === null ? 0 : (elves.indexOf(carrier) + 1) % elves.length];
    if (next !== undefined) this.takeLantern(next);
  }

  putLanternDown(elf: ElfId): void {
    this.goTo(elf, ASIDE);
    this.press(elf, 'putDown');
  }

  takeLantern(elf: ElfId): void {
    this.goTo(elf, [this.light.tile]);
    this.press(elf, 'pickUp');
    this.carriers.add(elf);
  }

  private lookAll(id: string): void {
    // The one with the lantern first, so that the others have light.
    const { carrier } = this;
    const others = this.elves.filter((elf) => elf !== carrier);
    for (const elf of carrier === null ? others : [carrier, ...others]) this.look(elf, id);
  }

  /** Looks at the object and remembers what the own phone says. */
  look(elf: ElfId, id: string): void {
    this.goAndSee(elf, id);
    this.play.act(elf, { t: 'inspect' });
    const { closeUp } = this.view(elf);
    if (closeUp === null) throw new Error(`${elf} sees nothing at ${id}`);
    const inLanguage = (language: 'pl' | 'en') => closeUp.lines.map(({ text }) => text[language]).join(' ');
    const [pl, en] = [inLanguage('pl'), inLanguage('en')];
    const clue = CLUES.find(({ text }) => text.pl === pl && text.en === en);
    if (clue) this.settings = this.settings.filter((open) => clue.allows((valve) => open.includes(valve)));
    if (closeUp.digit) this.digits.set(closeUp.digit.place, closeUp.digit.value);
    this.play.act(elf, { t: 'closePanel' });
  }

  /** Only what the TV shows: where the object stands and from where it can be used. */
  private tilesFor(id: string): readonly Tile[] {
    const object = this.play.room.objects.find((one) => one.id === id);
    if (!object) throw new Error(`no ${id}`);
    return object.useFrom;
  }

  /** To a tile from which this elf can use the object. In the dark somebody goes there with the lantern first. */
  goAndSee(elf: ElfId, id: string): void {
    const tiles = this.tilesFor(id);
    if (!this.isDark) {
      this.goTo(elf, tiles);
      return;
    }
    const carrier = this.carrier ?? elf;
    if (this.carrier === null) this.takeLantern(carrier);
    this.goTo(carrier, tiles);
    if (carrier !== elf) {
      const { light } = this;
      const isTaken = (tile: Tile): boolean => nameOf(tile) === nameOf(light.tile);
      this.goTo(
        elf,
        tiles.filter((tile) => isWithin(light, tile) && !isTaken(tile)),
      );
    }
    if (this.view(elf).inDark) throw new Error(`${elf} stands in the dark at ${id}`);
  }

  /** Those who stand where this elf wants to go step aside first. */
  goTo(elf: ElfId, tiles: readonly Tile[]): void {
    const wanted = tiles.map(nameOf);
    const aside = ASIDE.filter((tile) => !wanted.includes(nameOf(tile)));
    for (const other of this.elves) {
      if (this.play.wayTo(elf, tiles) !== null) break;
      const isInTheWay = other !== elf && wanted.includes(nameOf(this.tileOf(other)));
      if (isInTheWay) this.play.walk(other, aside);
    }
    this.play.walk(elf, tiles);
  }

  /** Action, when the hands are ready again and the button says this. */
  private press(elf: ElfId, button: PhoneView['action']): void {
    this.play.wait(DOUBLE_TAP_MS);
    const { action } = this.view(elf);
    if (action !== button) throw new Error(`the button of ${elf} says ${action}, not ${button}`);
    this.play.act(elf, { t: 'action' });
  }

  /** With the digits that were on the phones. */
  private openDoor(): void {
    const elf = this.nextElf();
    this.goTo(elf, this.tilesFor('door'));
    this.press(elf, 'use');
    const length = this.view(elf).closeUp?.keypad?.length;
    if (length === undefined) throw new Error('no keypad at the door');
    const seen = Array.from({ length }, (_, i) => this.digits.get(i + 1));
    if (seen.includes(undefined)) throw new Error(`only the digits ${seen.join()}`);
    this.play.act(elf, { t: 'keypad', digits: seen.join('') });
    if (!this.isOpen('door')) throw new Error(`the door does not open with ${seen.join()}`);
    this.play.act(elf, { t: 'closePanel' });
  }

  private leave(): void {
    const elf = this.nextElf();
    this.goTo(elf, this.tilesFor('door'));
    this.press(elf, 'use');
  }

  private tileOf(elf: ElfId): Tile {
    const tile = this.play.game.tiles[elf];
    if (!tile) throw new Error(`${elf} does not play`);
    return tile;
  }
}
