import { expect, vi } from 'vitest';
import type { GameState } from '../shared/game/gameState';
import { DOUBLE_TAP_MS, itemOf } from '../shared/game/items';
import { viewForPhone, type PhoneView } from '../shared/game/phoneView';
import { nameOf } from '../shared/game/testFloor';
import type { RecordedPlay } from '../shared/game/testPlay';
import { ELF_IDS, type ElfId } from '../shared/lobby/elves';
import type { ServerMessage } from '../shared/protocol';
import { roomNow } from '../shared/rooms/placedRoom';
import type { Room } from '../shared/rooms/room';
import { receive, send } from './testPlayers';
import type { TestClient } from './wsTestClient';

// For tests: a game that was played by its rules, once more over real connections.

/** What every phone got, see `rawFrames`. */
export type PhoneFrames = readonly (readonly [ElfId, readonly string[]])[];

type TvRoomMessage = Exclude<Extract<ServerMessage, { t: 'tvView' }>, { scene: 'map' }>;
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** What the TV shows of the game, in a form that can be compared. */
function onTv(game: GameState, room: Room): string {
  const elves = ELF_IDS.map((elf) => {
    const tile = game.tiles[elf];
    return `${elf} ${tile ? nameOf(tile) : '-'} ${game.inspecting[elf] !== undefined}`;
  });
  return JSON.stringify([
    elves,
    room.items.map(({ id }) => game.items[id]),
    // Each one, not how many are open; the sign of a book also changes while its `open` stays the same.
    roomNow(room, game).objects.map(({ id, isOpen, sign = null }) => [id, isOpen, sign]),
    room.plates.map(({ flag }) => game.flags.includes(flag)),
  ]);
}

/** The same of a message. */
function shown({ players, items, objects, plates }: TvRoomMessage): string {
  return JSON.stringify([
    players.map(({ elf, tile, looking }) => `${elf} ${tile ? nameOf(tile) : '-'} ${looking}`),
    items.map(({ at }) => at),
    objects.map(({ id, open, sign = null }) => [id, open, sign]),
    plates.map((group) => group.plates.every(({ state }) => state === 'done')),
  ]);
}

interface Carried {
  /** In Polish; `null` = the hands are empty. */
  readonly name: string | null;
  /** In Polish; `null` = the hands are empty, or the item has none. */
  readonly label: string | null;
}

/** The item in the hands of the elf. */
export function carriedBy(game: GameState, elf: ElfId, room: Room): Carried {
  const item = itemOf(game, room, elf);
  return { name: item?.name.pl ?? null, label: item?.label?.pl ?? null };
}

/** The carried item in every view that this phone got, one after the other. */
export function carriedIn(sent: readonly string[]): Carried[] {
  return sent.flatMap((raw) => {
    const message = JSON.parse(raw) as ServerMessage;
    if (message.t !== 'phoneView') return [];
    const { carrying } = message;
    return [{ name: carrying?.name.pl ?? null, label: carrying?.label?.pl ?? null }];
  });
}

type Answer = Pick<PhoneView, 'closeUp' | 'toast'>;

/** The close-up and the message in the last view of this phone. */
function lastAnswer(sent: readonly string[]): Answer {
  const messages = sent.map((raw) => JSON.parse(raw) as ServerMessage);
  const last = messages.findLast((message) => message.t === 'phoneView');
  return { closeUp: last?.closeUp ?? null, toast: last?.toast ?? null };
}

/**
 * Everybody does on a phone what the players of `steps` did; the TV shows every step before the next one, and every
 * phone has the item that its elf carries now. After a step that changes nothing on the TV, such as a code that only
 * unlocks something or a repair, the phone of this player has the new close-up and the message.
 */
export async function replay(
  phones: ReadonlyMap<ElfId, TestClient>,
  frames: PhoneFrames,
  tv: TestClient,
  { steps, room, lobby }: RecordedPlay,
): Promise<void> {
  const usedAt = new Map<ElfId, number>();
  let before: string | null = null;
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
    const expected = onTv(game, room);
    if (expected !== before) {
      // Long enough for the plates that are held.
      await receive(tv, 'tvView', (view) => shown(view) === expected, 5000);
    } else if (by) {
      const { closeUp, toast } = viewForPhone(game, lobby, by.elf, room);
      const sent = frames.find(([elf]) => elf === by.elf)?.[1] ?? [];
      await vi.waitFor(() => expect(lastAnswer(sent)).toEqual({ closeUp, toast }));
    }
    before = expected;
    await vi.waitFor(() => {
      for (const [elf, sent] of frames) {
        expect(carriedIn(sent.slice(-1)), elf).toEqual([carriedBy(game, elf, room)]);
      }
    });
  }
}
