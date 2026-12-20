import { afterEach, describe, expect, it, vi } from 'vitest';
import { Solver } from '../../content/rooms/testParcelWarehouse';
import type { GameState } from '../shared/game/gameState';
import { DOUBLE_TAP_MS } from '../shared/game/items';
import { nameOf } from '../shared/game/testFloor';
import { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { ServerMessage } from '../shared/protocol';
import { roomNow } from '../shared/rooms/placedRoom';
import type { Room } from '../shared/rooms/room';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { ROOMS_DIR, loadRoom } from './roomFile';
import { openTv, rawFrames, ready, readyPlayer, receive, receiveMap, send, start } from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// The adventure of the family to its end over real connections: the Packing Room, the map and the Parcel Warehouse.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

type TvRoomMessage = Exclude<Extract<ServerMessage, { t: 'tvView' }>, { scene: 'map' }>;
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** What the TV shows of the game of a `Play`, in a form that can be compared. */
function onTv(game: GameState, level: Level): string {
  const room = loadRoom('parcel-warehouse', ROOMS_DIR, level);
  const elves = ELF_IDS.map((elf) => {
    const tile = game.tiles[elf];
    return `${elf} ${tile ? nameOf(tile) : '-'} ${game.inspecting[elf] !== undefined}`;
  });
  return JSON.stringify([
    elves,
    room.items.map(({ id }) => game.items[id]),
    roomNow(room, game).objects.filter(({ isOpen }) => isOpen).length,
    game.flags.includes('powerOn'),
  ]);
}

/** The same of a message. */
function shown({ players, items, objects, plates }: TvRoomMessage): string {
  return JSON.stringify([
    players.map(({ elf, tile, looking }) => `${elf} ${tile ? nameOf(tile) : '-'} ${looking}`),
    items.map(({ at }) => at),
    objects.filter(({ open }) => open).length,
    plates.every((group) => group.plates.every(({ state }) => state === 'done')),
  ]);
}

/** The label of the item in the hands of the elf; `null` = its hands are empty. */
function labelOf(game: GameState, elf: ElfId, { items }: Room): string | null {
  const carried = items.find(({ id }) => {
    const spot = game.items[id];
    return spot !== undefined && 'elf' in spot && spot.elf === elf;
  });
  return carried?.label?.pl ?? null;
}

/** The label in every view that this phone got, one after the other. */
function labelsIn(sent: readonly string[]): (string | null)[] {
  return sent.flatMap((raw) => {
    const message = JSON.parse(raw) as { t: string; carrying?: { label: { pl: string } | null } | null };
    return message.t === 'phoneView' ? [message.carrying?.label?.pl ?? null] : [];
  });
}

/** Without the ones that are the same as the one before. */
const changesOf = <T>(all: readonly T[]): T[] => all.filter((one, i) => i === 0 || one !== all[i - 1]);

/**
 * Everybody does on a phone what the players of `steps` did; the TV shows every step before the next one, and every
 * phone has the label that its elf carries now.
 */
async function replay(
  phones: ReadonlyMap<ElfId, TestClient>,
  frames: Frames['phones'],
  tv: TestClient,
  { steps, room }: RecordedPlay,
  level: Level,
): Promise<void> {
  const usedAt = new Map<ElfId, number>();
  for (const { by, game } of steps) {
    if (by) {
      const phone = phones.get(by.elf);
      if (!phone) throw new Error(`no phone of ${by.elf}`);
      if (by.action.t === 'action') {
        // The server ignores a second press that comes too early.
        await wait((usedAt.get(by.elf) ?? -Infinity) + DOUBLE_TAP_MS + 20 - performance.now());
        usedAt.set(by.elf, performance.now());
      }
      send(phone, by.action);
    }
    if (game.completed !== null) return;
    const expected = onTv(game, level);
    // Long enough for the plates that are held.
    await receive(tv, 'tvView', (view) => shown(view) === expected, 5000);
    await vi.waitFor(() => {
      for (const [elf, sent] of frames) {
        expect(labelsIn(sent.slice(-1)), elf).toEqual([labelOf(game, elf, room)]);
      }
    });
  }
}

/** Who may see which digit of the code. */
const DIGIT_OF: Partial<Record<ElfId, number>> = {
  ...{ keenEar: 1, tiny: 2, handyman: 3, strongman: 4, runeReader: 5 },
};

describe('the adventure of the family', () => {
  it.each(LEVELS)(
    'goes from the Packing Room to the warehouse and to its end, and tells no secrets: %s',
    async (level) => {
      // Without the address, which could have the digits of a code.
      const server = await startTestServer(running, { walkMs: 100, lanAddress: null });
      const tv = await openTv(server);
      const phones = new Map<ElfId, TestClient>();
      for (const elf of ELF_IDS) phones.set(elf, await readyPlayer(server, elf, elf));
      const phoneOf = (elf: ElfId): TestClient => phones.get(elf) as TestClient;
      const host = phoneOf('strongman');
      const everyPhone = async (screen: string): Promise<void> => {
        for (const phone of phones.values())
          await receive(phone, 'phoneView', (view) => view.screen === screen);
      };
      send(host, { t: 'chooseLevel', level });
      start(host);
      await everyPhone('pad');

      // The Keen Ear starts one step from the tile of both the safe and the door.
      const ear = phoneOf('keenEar');
      send(ear, { t: 'move', dir: 'ne' });
      send(ear, { t: 'action' });
      send(ear, { t: 'keypad', digits: codeIn(loadRoom('packing-room-v1', ROOMS_DIR, level)) });
      await receive(ear, 'phoneView', ({ closeUp }) => closeUp?.open === true);
      send(ear, { t: 'action' });
      const first = await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');
      if (first.scene !== 'roomDone') throw new Error('not the end');
      expect(first).toMatchObject({ room: { id: 'packing-room-v1' }, hasNextRoom: true, totalSeconds: null });
      await everyPhone('done');

      send(host, { t: 'nextRoom' });
      expect(await receiveMap(tv)).toMatchObject({
        next: 1,
        floors: [
          {
            name: { pl: 'Parter', en: 'Ground floor' },
            rooms: [
              { pl: 'Pakowalnia', en: 'Packing Room' },
              { pl: 'Magazyn paczek', en: 'Parcel Warehouse' },
            ],
          },
        ],
        players: ELF_IDS.map((elf) => ({ elf, connected: true })),
      });
      const frames = {
        tv: rawFrames(tv),
        phones: ELF_IDS.map((elf) => [elf, rawFrames(phoneOf(elf))] as const),
      };
      const room = loadRoom('parcel-warehouse', ROOMS_DIR, level);
      const opened = await receive(tv, 'tvView', ({ scene }) => scene === 'room');
      expect(opened.room).toEqual({ id: 'parcel-warehouse', cols: 14, rows: 10, tileWidth: 72 });
      const { players } = opened;
      expect(players.map(({ name, elf, tile }) => [name, elf, tile])).toEqual(
        ELF_IDS.map((elf) => [elf, elf, room.startTiles[elf]]),
      );
      // The same level: the items are the ones of this level, and so is the code below.
      expect(opened.items).toHaveLength(room.items.length);
      await everyPhone('pad');

      const play = new RecordedPlay(room, ELF_IDS, TEST_SEED);
      new Solver(play).solve();
      await replay(phones, frames.phones, tv, play, level);

      const end = await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');
      if (end.scene !== 'roomDone') throw new Error('not the end');
      expect(end).toMatchObject({
        ...{ title: { pl: 'Magazyn otwarty!', en: 'The warehouse is open!' }, hostId: 'p1' },
        ...{ hasNextRoom: false, totalSeconds: first.seconds + end.seconds },
      });
      expect(end.seconds).toBeGreaterThan(0);
      for (const [elf, phone] of phones) {
        const done = await receive(phone, 'phoneView', ({ screen }) => screen === 'done');
        expect(done).toMatchObject({ hasNextRoom: false, isHost: elf === 'strongman' });
      }

      checkSecrets(frames, play, codeIn(room));

      send(ear, { t: 'playAgain' });
      expect(await receive(ear, 'error')).toMatchObject({ code: 'notAllowed' });
      send(host, { t: 'playAgain' });
      await everyPhone('chooseElf');
      for (const phone of phones.values()) ready(phone);
      await receive(host, 'phoneView', ({ canStart }) => canStart);
      start(host);
      const again = await receive(tv, 'tvView');
      expect(again).toMatchObject({ scene: 'room', room: { id: 'packing-room-v1' } });
    },
    60_000,
  );
});

interface Frames {
  readonly tv: readonly string[];
  readonly phones: readonly (readonly [ElfId, readonly string[]])[];
}

/** What was sent in the warehouse; `play` knows who carried what. */
function checkSecrets(frames: Frames, play: RecordedPlay, code: string): void {
  const { room, steps } = play;
  const ids = room.items.map(({ id }) => `"${id}"`);
  const onServer = [...ids, code, 'tableFull', 'shelfFull', 'beltFull', 'powerOn', 'doorOpen', 'waitsFor'];
  const labels = room.items.flatMap(({ label }) => (label === null ? [] : [label.pl, label.en]));
  const rules = ['tylko szkło', 'do 20 kg', 'Więcej niż 20 kg', 'zostają na podłodze'];
  const digit = /"digit":\{[^}]*\}/;

  expect(frames.tv.length).toBeGreaterThan(300);
  const onScreen = frames.tv.join('\n');
  for (const secret of [
    ...onServer,
    ...labels,
    ...rules,
    'Nalepka',
    'Label:',
    'Label says',
    '"label"',
    'Brązowa paczka',
  ]) {
    expect(onScreen).not.toContain(secret);
  }
  expect(onScreen).not.toMatch(digit);

  for (const [elf, sent] of frames.phones) {
    expect(sent.length, elf).toBeGreaterThan(20);
    const all = sent.join('\n');
    for (const secret of onServer) expect(all, elf).not.toContain(secret);

    // It got the labels that its elf carried, in this order and gone in between, only as the label of the carried item.
    const carried = steps.map(({ game }) => labelOf(game, elf, room));
    expect(changesOf(labelsIn(sent)), elf).toEqual(changesOf([null, ...carried]));
    for (const raw of sent) {
      const rest = { ...(JSON.parse(raw) as object), carrying: null };
      expect(JSON.stringify(rest), elf).not.toMatch(/Nalepka|Label/);
    }

    const places = [...all.matchAll(/"digit":\{[^}]*"place":(\d)/g)].map(([, place]) => Number(place));
    const own = DIGIT_OF[elf];
    expect([...new Set(places)], elf).toEqual(own !== undefined && own <= code.length ? [own] : []);
    if (elf !== 'runeReader') expect(all, elf).not.toContain('„Na regał');
    if (elf !== 'uvTorch') expect(all, elf).not.toContain('„Więcej niż');
  }
  // Somebody carried, so the search above had something to find.
  expect(frames.phones.some(([, sent]) => sent.some((raw) => raw.includes('Nalepka: ')))).toBe(true);
}
