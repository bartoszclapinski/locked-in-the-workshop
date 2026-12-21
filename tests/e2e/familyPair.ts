import { expect, type Browser, type Page } from '@playwright/test';
import { ROOMS_DIR, loadRoom } from '../../src/server/roomFile';
import { RecordedPlay } from '../../src/shared/game/testPlay';
import type { Tile } from '../../src/shared/grid/tile';
import { project } from '../../src/shared/iso/iso';
import type { ElfId } from '../../src/shared/lobby/elves';
import { TEST_SEED } from '../../src/shared/rooms/testCodes';
import { roomProjection } from '../../src/client/tv/roomShapes';
import { chooseLevel, openTv, startedPlayers, takesTaps, type Part, type Player } from './pages';
import { replay } from './replay';

// Two players who go through the adventure of the family on Easy, for the tests that each play a part of it.

/** Ola is the host. */
const PLAYERS = [
  { name: 'Ola', elf: 'keenEar' },
  { name: 'Kuba', elf: 'handyman' },
] as const satisfies readonly Player[];

/** The walk of 6 seconds and some time for a slow machine. */
const AFTER_THE_WALK = { timeout: 10_000 };

const FLOORS = ['Parter', 'Pierwsze piętro', 'Drugie piętro', 'Strych'];
const ROOMS = [
  { id: 'packing-room-v1', name: 'Pakowalnia' },
  { id: 'parcel-warehouse', name: 'Magazyn paczek' },
  { id: 'reindeer-stable', name: 'Stajnia reniferów' },
  { id: 'boiler-room', name: 'Kotłownia' },
  { id: 'letter-sorting-room', name: 'Sortownia listów' },
  { id: 'toy-workshop', name: 'Warsztat zabawek' },
  { id: 'gingerbread-kitchen', name: 'Piernikowa kuchnia' },
  { id: 'rune-library', name: 'Biblioteka run' },
  { id: 'clock-tower', name: 'Wieża zegarowa' },
  { id: 'santas-bedroom', name: 'Sypialnia Mikołaja' },
] as const;

type RoomId = (typeof ROOMS)[number]['id'];

export class FamilyPair {
  private constructor(
    readonly tv: Page,
    readonly ola: Page,
    readonly kuba: Page,
  ) {}

  /** Both in the first room. */
  static async start(browser: Browser): Promise<FamilyPair> {
    const tv = await openTv(browser);
    const [ola, kuba] = await startedPlayers(browser, tv, PLAYERS, async ([host]) => {
      if (host) await chooseLevel(host, 'easy');
    });
    if (!ola || !kuba) throw new Error('a phone is missing');
    return new FamilyPair(tv, ola, kuba);
  }

  /** The host goes on; the map has the names of all rooms and floors, and the room opens with the same elves. */
  async goOn(id: RoomId): Promise<void> {
    const { tv, ola, kuba } = this;
    const next = ROOMS.findIndex((room) => room.id === id);
    await expect(ola.getByTestId('done')).not.toHaveAttribute('inert');
    await ola.getByTestId('next-room-button').tap();
    await expect(tv.getByTestId('tv-map-next')).toHaveText(`Następny pokój: ${ROOMS[next]?.name}`);
    await expect(tv.getByTestId('tv-map-floor')).toHaveText(FLOORS);
    const rooms = tv.getByTestId('tv-map-room');
    await expect(rooms).toHaveText(ROOMS.map(({ name }) => name));
    for (const i of ROOMS.keys()) {
      const state = i < next ? 'finished' : i === next ? 'next' : 'later';
      await expect(rooms.nth(i)).toHaveAttribute('data-state', state);
    }
    for (const phone of [ola, kuba]) await takesTaps(phone, 'pad', AFTER_THE_WALK);
    await expect(tv.getByTestId('tv-room')).toHaveAttribute('data-room', id);
  }

  /** From the first room to this one, when one Action completes every room before it, see `familyFrom`. */
  async hurryTo(id: RoomId): Promise<void> {
    const last = ROOMS.findIndex((room) => room.id === id);
    for (const { id: next } of ROOMS.slice(1, last + 1)) {
      await this.ola.getByTestId('action-button').tap();
      await expect(this.ola.getByTestId('done')).toBeVisible();
      await this.goOn(next);
    }
  }

  /** Both elves on the starting tiles of the room file. */
  async expectAtStart(id: RoomId): Promise<void> {
    const { startTiles } = loadRoom(id, ROOMS_DIR, 'easy');
    for (const { elf } of PLAYERS) {
      const { x, y } = startTiles[elf];
      await expect(this.tv.locator(`[data-elf="${elf}"]`)).toHaveAttribute('data-tile', `${x},${y}`);
    }
  }

  /** The same game by its rules, for a solver. */
  recorded(id: string): RecordedPlay {
    return new RecordedPlay(
      loadRoom(id, ROOMS_DIR, 'easy'),
      PLAYERS.map(({ elf }) => elf),
      TEST_SEED,
    );
  }

  /** What was played after the first `from` steps. */
  async replay({ room, lobby, steps }: Parameters<typeof replay>[0], from = 0): Promise<void> {
    const phones = new Map<ElfId, Page>([
      ['keenEar', this.ola],
      ['handyman', this.kuba],
    ]);
    await replay({ room, lobby, steps: steps.slice(from) }, this.tv, phones);
  }

  /** The room is completed, and it was not the last one. */
  async expectRoomDone(title: string): Promise<void> {
    await expect(this.tv.getByTestId('tv-done-heading')).toHaveText('Pokój ukończony');
    await expect(this.tv.getByTestId('tv-done-title')).toHaveText(title);
    await expect(this.tv.getByTestId('tv-ending-line')).toHaveCount(0);
  }
}

/** The middle of a tile of the rooms with 14×10 tiles, without its joints. */
export function middleOf({ x, y }: Tile): Part {
  const middle = project(roomProjection({ id: '', cols: 14, rows: 10, tileWidth: 72 }), x + 0.5, y + 0.5);
  return { x: Math.round(middle.x) - 6, y: Math.round(middle.y) - 3, width: 12, height: 6 };
}

/** Of a tile where `x + y` is odd. */
export const FLOOR_COLOR = '#a57449';
