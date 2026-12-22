import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOUBLE_TAP_MS } from '../shared/game/doubleTap';
import { SEAT_LIMITS } from '../shared/lobby/lobby';
import type { ServerMessage } from '../shared/protocol';
import { roomOf } from '../shared/rooms/adventure';
import { TEST_SEED, codeIn } from '../shared/rooms/testCodes';
import { loadAdventures } from './adventureFile';
import type { GameServer } from './gameServer';
import { Hub, type PhonePeer, type TvPeer } from './hub';
import { NO_SAVES } from './saves';
import { openTv, receive, startedPair } from './testPlayers';
import { TEST_ADVENTURE_DIR, TEST_ROOM, closeAll, startTestServer } from './testServer';

// The time since the opening of a room: the server sends it only together with a real change, and the TV counts on.

const adventures = loadAdventures(TEST_ADVENTURE_DIR);
const [CELLAR, HALL] = ['test-cellar', 'test-hall'] as const;
const codeOf = (id: string): string => codeIn(roomOf(adventures.normal, id));
const wrongCodeOf = (id: string): string =>
  codeOf(id).replace(/\d$/, (digit) => String((Number(digit) + 1) % 10));

/** The clock of the server, moved only by the test. */
let clock = 0;
afterEach(() => vi.restoreAllMocks());

/** A screen that keeps everything it gets. */
class Screen implements TvPeer, PhonePeer {
  readonly got: ServerMessage[] = [];
  send(msg: ServerMessage): void {
    this.got.push(msg);
  }
  /** The time of every room view, in the order they came; the others are left out. */
  times(): number[] {
    return this.got.flatMap((msg) => (msg.t === 'tvView' && msg.scene === 'room' ? [msg.elapsedMs] : []));
  }
}

const ask = (hub: Hub, phone: Screen, fields: object): void =>
  hub.onPhoneMessage(phone, JSON.stringify({ v: 0, ...fields }));

/** Two players in the cellar, opened at the moment 1000. */
function startedGame(): { hub: Hub; tv: Screen; host: Screen; other: Screen } {
  clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const hub = new Hub(TEST_ROOM, null, adventures, SEAT_LIMITS, 0, () => TEST_SEED, NO_SAVES);
  const tv = new Screen();
  hub.addTv(tv);
  const [host, other] = [new Screen(), new Screen()];
  for (const [phone, name, elf] of [
    [host, 'Ola', 'strongman'],
    [other, 'Kuba', 'tiny'],
  ] as const) {
    ask(hub, phone, { t: 'join', room: 'MROZ', name });
    ask(hub, phone, { t: 'chooseElf', elf });
    ask(hub, phone, { t: 'ready', ready: true });
  }
  ask(hub, host, { t: 'start' });
  return { hub, tv, host, other };
}

describe('the time of a room', () => {
  it('starts at 0 and costs no message while nothing changes on the TV', () => {
    const { hub, tv, host, other } = startedGame();
    expect(tv.times()).toEqual([0]);
    tv.got.length = 0;
    for (let i = 0; i < 50; i++) {
      clock += 100;
      hub.tick();
    }
    expect(tv.got).toEqual([]);

    ask(hub, host, { t: 'action' });
    expect(tv.times()).toEqual([5000]);
    tv.got.length = 0;
    other.got.length = 0;
    // Now the time goes on while the server works, so two readings of the clock are never the same.
    vi.spyOn(performance, 'now').mockImplementation(() => (clock += 1));
    // The Magnifier with nothing to look at gives only Kuba a message.
    ask(hub, other, { t: 'inspect' });
    expect(other.got).toMatchObject([{ t: 'phoneView', toast: {} }]);
    expect(tv.got).toEqual([]);
  });

  it('comes once with a wrong code, which the TV only counts', () => {
    const { hub, tv, host } = startedGame();
    ask(hub, host, { t: 'action' });
    tv.got.length = 0;
    clock += 2000;
    ask(hub, host, { t: 'keypad', digits: wrongCodeOf(CELLAR) });
    expect(tv.times()).toEqual([2000]);
    expect(tv.got).toMatchObject([{ t: 'tvView', scene: 'room', mistakes: 1 }]);
  });

  it('is the whole time since the opening for a TV that comes later, and the same for two of them', () => {
    const { hub } = startedGame();
    clock = 66_000.7;
    const [first, second] = [new Screen(), new Screen()];
    hub.addTv(first);
    hub.addTv(second);
    expect(first.times()).toEqual([65_000]);
    expect(second.times()).toEqual([65_000]);
  });

  it('comes with a step of an elf, once and with the time of now, and begins again in the next room', () => {
    const { hub, tv, host, other } = startedGame();
    tv.got.length = 0;
    clock = 3500;
    ask(hub, other, { t: 'move', dir: 'sw' });
    expect(tv.times()).toEqual([2500]);

    ask(hub, host, { t: 'action' });
    ask(hub, host, { t: 'keypad', digits: codeOf(CELLAR) });
    clock += DOUBLE_TAP_MS;
    ask(hub, host, { t: 'action' });
    clock = 9000;
    ask(hub, host, { t: 'nextRoom' });
    tv.got.length = 0;
    hub.tick();
    const opened = tv.got.at(-1);
    expect(opened).toMatchObject({ t: 'tvView', scene: 'room', room: { id: HALL }, elapsedMs: 0 });
  });
});

describe('the time of a room over a real connection', () => {
  const running: GameServer[] = [];
  afterEach(() => closeAll(running));

  it('is the time since the opening for a TV that comes after a silence', async () => {
    const server = await startTestServer(running);
    const beforeStart = performance.now();
    await startedPair(server);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const tv = await openTv(server);
    const view = await receive(tv, 'tvView');
    const measured = performance.now() - beforeStart;
    if (view.scene !== 'room') throw new Error('the room is not open');
    expect(view.elapsedMs).toBeGreaterThanOrEqual(1200);
    expect(view.elapsedMs).toBeLessThanOrEqual(measured);
  });
});
