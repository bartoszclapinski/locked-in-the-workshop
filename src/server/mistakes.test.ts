import { afterEach, describe, expect, it } from 'vitest';
import type { ServerMessage } from '../shared/protocol';
import type { Room } from '../shared/rooms/room';
import { onEveryLevel } from '../shared/rooms/testAdventure';
import { codeIn } from '../shared/rooms/testCodes';
import { loadAdventure } from './adventureFile';
import type { GameServer } from './gameServer';
import {
  SILENCE_MS,
  openTv,
  pressAction,
  rawFrames,
  ready,
  receive,
  send,
  start,
  startedPair,
} from './testPlayers';
import { TEST_ADVENTURE_DIR, closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// The public count of mistakes (ADR 0005) over real connections, with the test adventure.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const adventure = loadAdventure(TEST_ADVENTURE_DIR);
const [cellar, hall, attic] = adventure.rooms as [Room, Room, Room];
const wrongCodeOf = (room: Room): string =>
  codeIn(room).replace(/\d$/, (digit) => String((Number(digit) + 1) % 10));

const type = (phone: TestClient, digits: string): void => send(phone, { t: 'keypad', digits });
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

type TvMessage = Extract<ServerMessage, { t: 'tvView' }>;
/** The count of an open room; `null` for any other view. */
const countOf = (view: TvMessage): number | null => (view.scene === 'room' ? view.mistakes : null);
const withCount = (count: number) => (view: TvMessage) => countOf(view) === count;
const isSafeOpen = (view: TvMessage): boolean =>
  view.scene === 'room' && view.objects.some(({ look, open }) => look === 'safe' && open);

/** Ola opens the safe and the door of the room; the TV has shown the result. */
async function finish(ola: TestClient, tv: TestClient, room: Room): Promise<void> {
  await pressAction(ola);
  await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.keypad != null);
  type(ola, codeIn(room));
  await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.open === true);
  await pressAction(ola);
  await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');
}

/** Ola goes on; the TV shows the next room open. */
async function goOn(ola: TestClient, tv: TestClient): Promise<TvMessage> {
  send(ola, { t: 'nextRoom' });
  return receive(tv, 'tvView', ({ scene }) => scene === 'room');
}

describe('the count of mistakes', () => {
  it('grows with every wrong code on the TV only, and starts at 0 in every new room', async () => {
    const server = await startTestServer(running, { adventures: onEveryLevel(adventure), walkMs: 100 });
    const { ola, kuba } = await startedPair(server);
    const tv = await openTv(server);
    expect(countOf(await receive(tv, 'tvView'))).toBe(0);

    await pressAction(ola);
    await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.keypad != null);
    await pause(SILENCE_MS);
    const toKuba = rawFrames(kuba);
    type(ola, wrongCodeOf(cellar));
    await receive(tv, 'tvView', withCount(1));
    type(ola, wrongCodeOf(cellar));
    await receive(tv, 'tvView', withCount(2));
    await pause(SILENCE_MS);
    expect(toKuba).toEqual([]);

    const late = await openTv(server);
    expect(countOf(await receive(late, 'tvView'))).toBe(2);

    type(ola, codeIn(cellar));
    expect(countOf(await receive(tv, 'tvView', isSafeOpen))).toBe(2);
    await pressAction(ola);
    const done = await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');
    expect(done).not.toHaveProperty('mistakes');

    expect(countOf(await goOn(ola, tv))).toBe(0);
    await finish(ola, tv, hall);
    expect(countOf(await goOn(ola, tv))).toBe(0);
    await finish(ola, tv, attic);

    send(ola, { t: 'playAgain' });
    await receive(tv, 'lobbyInfo');
    for (const phone of [ola, kuba]) ready(phone);
    await receive(ola, 'phoneView', ({ canStart }) => canStart);
    start(ola);
    expect(countOf(await receive(tv, 'tvView', ({ scene }) => scene === 'room'))).toBe(0);
  }, 15_000);
});
