import { afterEach, describe, expect, it, vi } from 'vitest';
import { onEveryLevel } from '../shared/rooms/testAdventure';
import { loadAdventure } from './adventureFile';
import type { GameServer } from './gameServer';
import { openTv, ready, receive, returning, send, start, startedPair } from './testPlayers';
import { TEST_ADVENTURE_DIR, closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// Codes that are different in every game, over real connections.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** The host, who stands next to the safe, opens it and then completes the room. */
async function finish(host: TestClient, code: string): Promise<void> {
  send(host, { t: 'action' });
  await receive(host, 'phoneView', ({ closeUp }) => closeUp?.keypad != null);
  send(host, { t: 'keypad', digits: code });
  await receive(host, 'phoneView', ({ closeUp }) => closeUp?.open === true);
  send(host, { t: 'action' });
  await receive(host, 'phoneView', ({ screen }) => screen === 'done');
}

describe('the seed of a game', () => {
  it('is new at every Start and only then', async () => {
    const newSeed = vi.fn(() => 5);
    const server = await startTestServer(running, {
      adventures: onEveryLevel(loadAdventure(TEST_ADVENTURE_DIR)),
      walkMs: 100,
      newSeed,
    });
    const { ola, kuba } = await startedPair(server);
    expect(newSeed).toHaveBeenCalledTimes(1);

    const tv = await openTv(server);
    await tv.next();
    kuba.socket.close();
    await receive(tv, 'tvView', ({ players }) => players.some(({ connected }) => !connected));
    const back = await returning(server, kuba);
    await receive(back, 'phoneView', ({ screen }) => screen === 'pad');
    for (const code of ['38', '57']) {
      await finish(ola, code);
      send(ola, { t: 'nextRoom' });
      await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
    }
    await finish(ola, '92');
    send(ola, { t: 'playAgain' });
    for (const phone of [ola, back]) ready(phone);
    await receive(ola, 'phoneView', ({ canStart }) => canStart);
    expect(newSeed).toHaveBeenCalledTimes(1);

    start(ola);
    await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
    expect(newSeed).toHaveBeenCalledTimes(2);
  });
});
