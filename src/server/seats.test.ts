import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import {
  SILENCE_MS,
  choose,
  joinRoom,
  joinWithToken,
  joined,
  openPhone,
  openTv,
  receive,
  returning,
  send,
  startedPair,
  tokenOf,
  watchingTv,
} from './testPlayers';
import { closeAll, startTestServer } from './testServer';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** 16 random bytes in base64url. */
const TOKEN_LENGTH = 22;

describe('the session token', () => {
  it('is long and different for every player', async () => {
    const server = await startTestServer(running);
    const tokens = [tokenOf(await joined(server, 'Ola')), tokenOf(await joined(server, 'Ola 2'))];
    for (const token of tokens) expect(token.length).toBeGreaterThanOrEqual(TOKEN_LENGTH);
    expect(tokens[0]).not.toBe(tokens[1]);
  });

  it.each([
    ['made up', 'A'.repeat(TOKEN_LENGTH)],
    ['empty', ''],
    ['the public id of a player', 'p1'],
  ])('that is %s takes no seat', async (_case, token) => {
    const server = await startTestServer(running);
    const ola = await joined(server, 'Ola');
    await receive(ola, 'phoneView');
    const tv = await watchingTv(server);
    const stranger = await openPhone(server);
    joinWithToken(stranger, token);
    expect(await stranger.next()).toMatchObject({ t: 'error', code: 'badName' });
    send(stranger, { t: 'join', room: 'MROZ', name: 'Ola', sessionToken: token });
    const welcome = await receive(stranger, 'welcome');
    expect(welcome).toMatchObject({ playerId: 'p2', name: 'Ola 2' });
    expect(welcome.sessionToken).not.toBe(token);
    expect((await receive(tv, 'lobbyInfo')).players.map(({ name }) => name)).toEqual(['Ola', 'Ola 2']);
  });

  it('that is not a string is a bad message', async () => {
    const server = await startTestServer(running);
    await joined(server, 'Ola');
    const stranger = await openPhone(server);
    joinWithToken(stranger, 5);
    expect(await stranger.next()).toMatchObject({ t: 'error', code: 'badMessage' });
  });

  it('does not open another room', async () => {
    const server = await startTestServer(running);
    const ola = await joined(server, 'Ola');
    await receive(ola, 'phoneView');
    const stranger = await openPhone(server);
    joinWithToken(stranger, tokenOf(ola), 'ZIMA');
    expect(await stranger.next()).toMatchObject({ t: 'error', code: 'wrongRoom' });
    await ola.silence(SILENCE_MS);
  });
});

describe('a second connection with the same token', () => {
  it('gets the seat at once in the lobby, and the first is told', async () => {
    const server = await startTestServer(running);
    const ola = await joined(server, 'Ola');
    choose(ola, 'strongman');
    await receive(ola, 'phoneView', ({ elf }) => elf === 'strongman');
    const tv = await watchingTv(server);

    const newer = await returning(server, ola);
    expect(await newer.next()).toEqual({
      v: 0,
      t: 'welcome',
      playerId: 'p1',
      name: 'Ola',
      sessionToken: tokenOf(ola),
    });
    expect(await newer.next()).toMatchObject({ t: 'phoneView', screen: 'chooseElf', elf: 'strongman' });
    expect(await ola.next()).toMatchObject({ t: 'error', code: 'replaced' });
    await tv.silence(SILENCE_MS);

    ola.socket.close();
    await tv.silence(SILENCE_MS);
    expect((await receive(await openTv(server), 'lobbyInfo')).players).toEqual([
      { id: 'p1', name: 'Ola', elf: 'strongman', ready: false, connected: true },
    ]);
  });

  it('gets the pad after start, and late moves of the first move nothing', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);

    const newer = await returning(server, ola);
    expect(await newer.next()).toMatchObject({ t: 'welcome', playerId: 'p1' });
    expect(await newer.next()).toMatchObject({ t: 'phoneView', screen: 'pad', elf: 'strongman' });
    expect(await ola.next()).toMatchObject({ t: 'error', code: 'replaced' });
    send(ola, { t: 'move', dir: 'ne' });
    expect(await ola.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);

    send(newer, { t: 'move', dir: 'ne' });
    expect((await receive(tv, 'tvView')).players[0]).toMatchObject({ name: 'Ola', tile: { x: 4, y: 3 } });
  });

  it('loses the seat again when the first one asks for it', async () => {
    const server = await startTestServer(running);
    const ola = await joined(server, 'Ola');
    const newer = await returning(server, ola);
    await receive(newer, 'phoneView');
    await receive(ola, 'error', ({ code }) => code === 'replaced');

    joinWithToken(ola, tokenOf(ola));
    expect(await ola.next()).toMatchObject({ t: 'welcome', playerId: 'p1' });
    expect(await ola.next()).toMatchObject({ t: 'phoneView' });
    expect(await newer.next()).toMatchObject({ t: 'error', code: 'replaced' });
  });

  it('is not allowed for a phone that already has a seat', async () => {
    const server = await startTestServer(running);
    const ola = await joined(server, 'Ola');
    const kuba = await joined(server, 'Kuba');
    await receive(kuba, 'phoneView');
    joinWithToken(kuba, tokenOf(ola));
    expect(await kuba.next()).toMatchObject({ t: 'error', code: 'alreadyJoined' });
    joinRoom(kuba, 'Kuba');
    expect(await kuba.next()).toMatchObject({ t: 'error', code: 'alreadyJoined' });
  });
});
