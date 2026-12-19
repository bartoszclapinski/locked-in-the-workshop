import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { SILENCE_MS, receive, send, startedPair, watchingTv } from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const move = (phone: TestClient, dir: string): void => send(phone, { t: 'move', dir });

const CRATE = { pl: 'Skrzynia', en: 'Crate' };
const TABLE = { pl: 'Stół z kartką', en: 'Table with a note' };

describe('the object next to the elf', () => {
  it('is on the phone at Start', async () => {
    const server = await startTestServer(running);
    const { ola } = await startedPair(server);
    send(ola, { t: 'action' });
    expect(await ola.next()).toMatchObject({ t: 'phoneView', nearby: CRATE, closeUp: null });
  });

  it('comes and goes with the steps, only on the phone of this player', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    move(ola, 'ne');
    expect(await ola.next()).toMatchObject({ t: 'phoneView', nearby: null });
    move(ola, 'ne');
    expect(await ola.next()).toMatchObject({ t: 'phoneView', nearby: TABLE, closeUp: null });
    move(ola, 'sw');
    expect(await ola.next()).toMatchObject({ t: 'phoneView', nearby: null });
    await ola.silence(SILENCE_MS);
    await kuba.silence(0);
  });

  it('sends nothing to any phone after a step that does not change it', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    move(ola, 'ne');
    await ola.next();
    move(ola, 'nw');
    const walked = await receive(tv, 'tvView', ({ players }) => players[0]?.tile?.x === 3);
    expect(walked.players[0]?.tile).toEqual({ x: 3, y: 3 });
    await ola.silence(SILENCE_MS);
    await kuba.silence(0);
  });
});
