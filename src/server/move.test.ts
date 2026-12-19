import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import {
  SILENCE_MS,
  START_TILES,
  joinRoom,
  openPhone,
  openTv,
  readyPlayer,
  receive,
  send,
  startedPair,
  watchingTv,
} from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const move = (phone: TestClient, dir: string): void => send(phone, { t: 'move', dir });

/** The tiles in the next `tvView`, by the name of the player. */
async function nextTiles(tv: TestClient): Promise<Record<string, unknown>> {
  const { players } = await receive(tv, 'tvView');
  return Object.fromEntries(players.map(({ name, tile }) => [name, tile]));
}

describe('a move', () => {
  it('is shown on every tv, and a phone gets only a change of what is next to its elf', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tvs = [await watchingTv(server), await watchingTv(server)];
    move(ola, 'ne');
    for (const tv of tvs)
      expect(await nextTiles(tv)).toEqual({ Ola: { x: 4, y: 3 }, Kuba: START_TILES.tiny });
    // Ola has left the crate.
    expect(await ola.next()).toMatchObject({ t: 'phoneView', nearby: null });
    await ola.silence(SILENCE_MS);
    await kuba.silence(0);

    move(ola, 'nw');
    for (const tv of tvs)
      expect(await nextTiles(tv)).toEqual({ Ola: { x: 3, y: 3 }, Kuba: START_TILES.tiny });
    await ola.silence(SILENCE_MS);
    await kuba.silence(0);
  });

  it('into the wall sends nothing to anybody', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    for (const x of [5, 6, 7]) {
      move(ola, 'se');
      expect(await nextTiles(tv)).toMatchObject({ Ola: { x, y: 4 } });
    }
    // Only the first step, away from the crate, changes something on the phone.
    expect(await ola.next()).toMatchObject({ t: 'phoneView', nearby: null });
    move(ola, 'se');
    await tv.silence(SILENCE_MS);
    await ola.silence(0);
    await kuba.silence(0);
  });

  it('into another elf sends nothing to anybody', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    move(ola, 'se');
    expect(await nextTiles(tv)).toEqual({ Ola: { x: 5, y: 4 }, Kuba: { x: 5, y: 5 } });
    expect(await ola.next()).toMatchObject({ t: 'phoneView', nearby: null });
    move(ola, 'sw');
    move(kuba, 'ne');
    await tv.silence(SILENCE_MS);
    await ola.silence(0);
    await kuba.silence(0);
  });

  it('into the crate sends nothing to anybody', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    move(ola, 'sw');
    move(kuba, 'nw');
    await tv.silence(SILENCE_MS);
    await ola.silence(0);
    await kuba.silence(0);
  });

  it('of two players to the same free tile works for exactly one of them', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    move(ola, 'se');
    move(kuba, 'ne');
    const contested = { x: 5, y: 4 };
    expect([
      { Ola: contested, Kuba: START_TILES.tiny },
      { Ola: START_TILES.strongman, Kuba: contested },
    ]).toContainEqual(await nextTiles(tv));
    await tv.silence(SILENCE_MS);
  });

  it('is seen by a tv opened later', async () => {
    const server = await startTestServer(running);
    const { ola } = await startedPair(server);
    const tv = await watchingTv(server);
    move(ola, 'nw');
    await receive(tv, 'tvView');
    expect(await nextTiles(await openTv(server))).toEqual({ Ola: { x: 3, y: 4 }, Kuba: START_TILES.tiny });
  });
});

describe('a player who leaves after some moves', () => {
  it('does not move the others and frees the tile', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    move(ola, 'se');
    await receive(tv, 'tvView');
    kuba.socket.close();
    expect(await nextTiles(tv)).toEqual({ Ola: { x: 5, y: 4 }, Kuba: null });
    move(ola, 'sw');
    expect(await nextTiles(tv)).toEqual({ Ola: START_TILES.tiny, Kuba: null });
  });
});

describe('a refused move', () => {
  it('from a phone that has not joined', async () => {
    const server = await startTestServer(running);
    await startedPair(server);
    const tv = await watchingTv(server);
    const phone = await openPhone(server);
    move(phone, 'ne');
    expect(await phone.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    await tv.silence(SILENCE_MS);
  });

  it('before Start', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const tv = await watchingTv(server);
    move(ola, 'ne');
    expect(await ola.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    await tv.silence(SILENCE_MS);
  });

  it.each([
    ['a missing dir', { t: 'move' }],
    ['an unknown dir', { t: 'move', dir: 'up' }],
  ])('with %s, also before joining', async (_case, request) => {
    const server = await startTestServer(running);
    const { ola } = await startedPair(server);
    const tv = await watchingTv(server);
    const stranger = await openPhone(server);
    for (const phone of [ola, stranger]) {
      send(phone, request);
      expect(await phone.next()).toMatchObject({ t: 'error', code: 'badMessage' });
    }
    await tv.silence(SILENCE_MS);
    // The connection still works.
    joinRoom(stranger, 'Ala');
    expect(await stranger.next()).toMatchObject({ t: 'error', code: 'gameStarted' });
  });
});
