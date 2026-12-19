import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import {
  SILENCE_MS,
  START_TILES,
  choose,
  joinRoom,
  joinWithToken,
  joined,
  openPhone,
  openTv,
  ready,
  readyPlayer,
  receive,
  returning,
  send,
  start,
  startedPair,
  tokenOf,
  watchingTv,
} from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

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

const SHORT_MS = 300;
const SHORT_LIMITS = { lobbyMs: SHORT_MS, gameMs: SHORT_MS };
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const move = (phone: TestClient, dir: string): void => send(phone, { t: 'move', dir });

/** Closes the phone and waits until the tv shows its player as absent. */
async function lose(phone: TestClient, name: string, tv: TestClient): Promise<void> {
  phone.socket.close();
  await tv.until(
    (msg) =>
      (msg.t === 'lobbyInfo' || msg.t === 'tvView') &&
      msg.players.some((player) => 'name' in player && player.name === name && !player.connected),
  );
}

describe('a lost phone in the lobby', () => {
  it('gets back the name, elf, readiness and place in the order', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    await joined(server, 'Kuba');
    const tv = await watchingTv(server);
    await lose(ola, 'Ola', tv);

    const back = await returning(server, ola);
    expect(await back.next()).toMatchObject({ t: 'welcome', playerId: 'p1', name: 'Ola' });
    expect(await back.next()).toMatchObject({ t: 'phoneView', screen: 'lobby', elf: 'strongman' });
    expect((await receive(tv, 'lobbyInfo')).players).toEqual([
      { id: 'p1', name: 'Ola', elf: 'strongman', ready: true, connected: true },
      { id: 'p2', name: 'Kuba', elf: null, ready: false, connected: true },
    ]);
  });

  it('keeps its elf until its time is over, then the place is empty and the token gives nothing', async () => {
    const server = await startTestServer(running, { seatLimits: SHORT_LIMITS });
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await joined(server, 'Kuba');
    await receive(kuba, 'phoneView');
    const tv = await watchingTv(server);
    ola.socket.close();

    expect((await receive(tv, 'lobbyInfo')).players[0]).toMatchObject({
      name: 'Ola',
      elf: 'strongman',
      connected: false,
    });
    expect(await kuba.next()).toMatchObject({ takenElves: [{ elf: 'strongman', name: 'Ola' }] });
    expect((await receive(tv, 'lobbyInfo')).players.map(({ name }) => name)).toEqual(['Kuba']);
    expect(await kuba.next()).toMatchObject({ takenElves: [] });

    expect(await (await returning(server, ola)).next()).toMatchObject({ t: 'error', code: 'badName' });
  });

  it('gives the host role to the next player and takes it back', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await readyPlayer(server, 'Kuba', 'tiny');
    const tv = await watchingTv(server);

    ola.socket.close();
    expect(await receive(kuba, 'phoneView')).toMatchObject({
      isHost: true,
      hostName: 'Kuba',
      canStart: true,
    });
    expect(await receive(tv, 'lobbyInfo')).toMatchObject({ hostId: 'p2', canStart: true });

    const back = await returning(server, ola);
    expect(await receive(back, 'phoneView')).toMatchObject({ isHost: true, canStart: true });
    expect(await receive(kuba, 'phoneView')).toMatchObject({ isHost: false, hostName: 'Ola' });
    expect(await receive(tv, 'lobbyInfo')).toMatchObject({ hostId: 'p1' });
  });

  it('does not stop Start when it was ready, and returns straight to the pad', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await readyPlayer(server, 'Kuba', 'tiny');
    const tv = await watchingTv(server);
    await lose(kuba, 'Kuba', tv);

    start(ola);
    expect((await receive(tv, 'tvView')).players).toMatchObject([
      { name: 'Ola', connected: true, tile: START_TILES.strongman },
      { name: 'Kuba', connected: false, tile: null },
    ]);
    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toMatchObject({ screen: 'pad', elf: 'tiny' });
    expect((await receive(tv, 'tvView')).players[1]).toMatchObject({ tile: START_TILES.tiny });
  });

  it('is waited for by name when it was not ready', async () => {
    const server = await startTestServer(running, { seatLimits: SHORT_LIMITS });
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    await readyPlayer(server, 'Ala', 'tiny');
    const kuba = await joined(server, 'Kuba');
    await receive(ola, 'phoneView', ({ waitingFor }) => waitingFor[0] === 'Kuba');
    kuba.socket.close();
    expect(await ola.next()).toMatchObject({ canStart: false, waitingFor: ['Kuba'] });
    expect(await ola.next()).toMatchObject({ canStart: true, waitingFor: [] });
  });
});

describe('a lost phone in the game', () => {
  it('returns to the pad, and the elf goes on from where it stood', async () => {
    const server = await startTestServer(running);
    const { ola } = await startedPair(server);
    const tv = await watchingTv(server);
    move(ola, 'ne');
    await receive(tv, 'tvView');
    await lose(ola, 'Ola', tv);

    const back = await returning(server, ola);
    expect(await back.next()).toMatchObject({ t: 'welcome', playerId: 'p1', name: 'Ola' });
    expect(await back.next()).toMatchObject({ t: 'phoneView', screen: 'pad', elf: 'strongman' });
    expect((await receive(tv, 'tvView')).players[0]).toMatchObject({ connected: true, tile: { x: 4, y: 3 } });
    move(back, 'ne');
    expect((await receive(tv, 'tvView')).players[0]).toMatchObject({ tile: { x: 4, y: 2 } });
  });

  it('leaves its tile free, and the others stay', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    kuba.socket.close();
    expect((await receive(tv, 'tvView')).players).toEqual([
      {
        id: 'p1',
        name: 'Ola',
        elf: 'strongman',
        connected: true,
        tile: START_TILES.strongman,
        looking: false,
      },
      { id: 'p2', name: 'Kuba', elf: 'tiny', connected: false, tile: null, looking: false },
    ]);
    move(ola, 'se');
    move(ola, 'sw');
    await receive(tv, 'tvView');
    expect((await receive(tv, 'tvView')).players[0]).toMatchObject({ tile: START_TILES.tiny });

    await returning(server, kuba);
    expect((await receive(tv, 'tvView')).players).toMatchObject([
      { name: 'Ola', tile: START_TILES.tiny },
      { name: 'Kuba', tile: { x: 5, y: 4 } },
    ]);
  });

  it('can return after any time while somebody is connected', async () => {
    const server = await startTestServer(running, { seatLimits: SHORT_LIMITS });
    const { kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    await lose(kuba, 'Kuba', tv);
    await tv.silence(3 * SHORT_MS);

    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toMatchObject({ screen: 'pad', elf: 'tiny' });
    expect((await receive(tv, 'tvView')).players[1]).toMatchObject({ tile: START_TILES.tiny });
  });
});

describe('when nobody is connected after start', () => {
  it('the game goes on with the first who returns in time, and the others can still return', async () => {
    const gameMs = 1500;
    const server = await startTestServer(running, { seatLimits: { lobbyMs: SHORT_MS, gameMs } });
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    move(ola, 'ne');
    await receive(tv, 'tvView');
    await lose(ola, 'Ola', tv);
    await lose(kuba, 'Kuba', tv);
    await tv.silence(gameMs / 3);

    const olaBack = await returning(server, ola);
    expect(await receive(olaBack, 'phoneView')).toMatchObject({ screen: 'pad' });
    expect((await receive(tv, 'tvView')).players).toMatchObject([
      { name: 'Ola', tile: { x: 4, y: 3 } },
      { name: 'Kuba', connected: false, tile: null },
    ]);
    await pause(gameMs);
    const kubaBack = await returning(server, kuba);
    expect(await receive(kubaBack, 'phoneView')).toMatchObject({ screen: 'pad', elf: 'tiny' });
    expect((await receive(tv, 'tvView')).players[1]).toMatchObject({ tile: START_TILES.tiny });
  });

  it('for too long, the lobby opens with the same code and the old seats are gone', async () => {
    const server = await startTestServer(running, { seatLimits: SHORT_LIMITS });
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    ola.socket.close();
    kuba.socket.close();
    expect(await receive(tv, 'lobbyInfo')).toMatchObject({ room: 'MRÓZ', players: [], hostId: null });
    for (const lost of [ola, kuba]) {
      expect(await (await returning(server, lost)).next()).toMatchObject({ t: 'error', code: 'badName' });
    }
    await tv.silence(SILENCE_MS);
  });
});

describe('privacy', () => {
  it('no token reaches the tv or another phone in a whole course of the game', async () => {
    const server = await startTestServer(running, { seatLimits: SHORT_LIMITS });
    /** Every frame a client gets from now on, as text. */
    const framesOf = (client: TestClient): string[] => {
      const frames: string[] = [];
      client.socket.on('message', (data) => frames.push(String(data)));
      return frames;
    };
    const tv = await openTv(server);
    const onTv = framesOf(tv);
    const kuba = await openPhone(server);
    const onKuba = framesOf(kuba);
    joinRoom(kuba, 'Kuba');
    choose(kuba, 'tiny');
    ready(kuba);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const onOla = framesOf(ola);

    await receive(kuba, 'phoneView', ({ canStart }) => canStart);
    start(kuba);
    await receive(ola, 'phoneView', ({ screen }) => screen === 'pad');
    move(ola, 'ne');
    await receive(tv, 'tvView');
    const newer = await returning(server, ola);
    const onNewer = framesOf(newer);
    await receive(ola, 'error', ({ code }) => code === 'replaced');
    await lose(newer, 'Ola', tv);
    const back = await returning(server, ola);
    const onBack = framesOf(back);
    await receive(back, 'phoneView');
    await lose(back, 'Ola', tv);
    kuba.socket.close();
    await receive(tv, 'lobbyInfo', ({ players }) => players.length === 0);

    const welcome = onKuba.map((frame) => JSON.parse(frame) as { sessionToken?: string });
    const kubaToken = welcome.find(({ sessionToken }) => sessionToken !== undefined)?.sessionToken ?? '';
    expect(kubaToken).not.toBe('');
    const all = { tv: onTv.join(), kuba: onKuba.join(), ola: onOla.join() };
    for (const token of [tokenOf(ola), kubaToken]) expect(all.tv).not.toContain(token);
    expect(all.kuba).not.toContain(tokenOf(ola));
    for (const frames of [onOla, onNewer, onBack]) {
      expect(frames.join()).toContain('phoneView');
      expect(frames.join()).not.toContain(kubaToken);
    }
    expect(all.tv + all.ola).not.toContain('sessionToken');
  });
});
