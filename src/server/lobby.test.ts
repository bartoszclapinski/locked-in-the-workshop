import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import { closeAll, startTestServer } from './testServer';
import { connect, type TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const SHORT_LIMITS = { lobbyMs: 300, gameMs: 300 };

/** Long enough for a loopback message that should not come. */
const SILENCE_MS = 150;

const openPhone = (server: GameServer) => connect(server.port, '/ws?role=phone');

/** A TV that has already received the first `lobbyInfo`. */
async function openTv(server: GameServer): Promise<TestClient> {
  const tv = await connect(server.port, '/ws?role=tv');
  await tv.next();
  return tv;
}

function sendJoin(phone: TestClient, name: unknown, room = 'MROZ'): void {
  phone.socket.send(JSON.stringify({ v: 0, t: 'join', room, name }));
}

async function joinedPhone(server: GameServer, name: string): Promise<TestClient> {
  const phone = await openPhone(server);
  sendJoin(phone, name);
  expect(await phone.next()).toMatchObject({ t: 'welcome' });
  expect(await phone.next()).toMatchObject({ t: 'phoneView', screen: 'chooseElf' });
  return phone;
}

/** Player names in the next message to the TV (which must be a `lobbyInfo`). */
async function nextNames(tv: TestClient): Promise<string[]> {
  const msg = await tv.next();
  if (msg.t !== 'lobbyInfo') throw new Error(`expected lobbyInfo, got ${msg.t}`);
  return msg.players.map((player) => player.name);
}

describe('lobbyInfo', () => {
  it('reaches the tv on connect, with the LAN address and the real port', async () => {
    const server = await startTestServer(running);
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toEqual({
      v: 0,
      t: 'lobbyInfo',
      room: 'MRÓZ',
      joinUrl: `http://192.168.1.20:${server.port}/phone/?room=MROZ`,
      players: [],
      hostId: null,
      canStart: false,
      level: 'normal',
    });
  });

  it('uses the client port when the pages are served elsewhere (dev)', async () => {
    const server = await startTestServer(running, { clientPort: 5173 });
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toMatchObject({ joinUrl: 'http://192.168.1.20:5173/phone/?room=MROZ' });
  });

  it('has no join address without a network', async () => {
    const server = await startTestServer(running, { lanAddress: null });
    const tv = await connect(server.port, '/ws?role=tv');
    expect(await tv.next()).toMatchObject({ room: 'MRÓZ', joinUrl: null });
  });

  it('is the same on every tv, also one opened later', async () => {
    const server = await startTestServer(running);
    const tvs = [await openTv(server), await openTv(server)];
    await joinedPhone(server, 'Ola');
    for (const tv of tvs) expect(await nextNames(tv)).toEqual(['Ola']);
    const later = await connect(server.port, '/ws?role=tv');
    expect(await nextNames(later)).toEqual(['Ola']);
  });
});

describe('joining', () => {
  it('welcomes each phone by name and lists both on the tv in joining order', async () => {
    const server = await startTestServer(running);
    const tv = await openTv(server);
    const ola = await openPhone(server);
    const kuba = await openPhone(server);

    sendJoin(ola, ' Ola ', ' mróz ');
    expect(await ola.next()).toEqual({
      v: 0,
      t: 'welcome',
      playerId: 'p1',
      name: 'Ola',
      sessionToken: expect.any(String) as string,
    });
    expect(await nextNames(tv)).toEqual(['Ola']);

    sendJoin(kuba, 'Kuba');
    expect(await kuba.next()).toMatchObject({ v: 0, t: 'welcome', playerId: 'p2', name: 'Kuba' });
    expect(await tv.next()).toMatchObject({
      players: [
        { id: 'p1', name: 'Ola' },
        { id: 'p2', name: 'Kuba' },
      ],
      hostId: 'p1',
      canStart: false,
    });
    // One view after her own join and one after Kuba's, nothing else.
    for (let i = 0; i < 2; i++) expect(await ola.next()).toMatchObject({ t: 'phoneView' });
    await ola.silence(SILENCE_MS);
  });

  it('does not list a phone that has not joined', async () => {
    const server = await startTestServer(running);
    const tv = await openTv(server);
    const phone = await openPhone(server);
    phone.socket.close();
    await tv.silence(SILENCE_MS);
  });

  it.each([
    ['a wrong room', 'Ola', 'ZIMA', 'wrongRoom'],
    ['an empty name', '', 'MROZ', 'badName'],
    ['a blank name', '   ', 'MROZ', 'badName'],
    ['a name of 13 letters', 'a'.repeat(13), 'MROZ', 'badName'],
    ['a name that is not a string', 5, 'MROZ', 'badMessage'],
  ])('refuses %s and lets the same phone try again', async (_case, name, room, code) => {
    const server = await startTestServer(running);
    const tv = await openTv(server);
    const phone = await openPhone(server);

    sendJoin(phone, name, room);
    expect(await phone.next()).toMatchObject({ v: 0, t: 'error', code });
    await tv.silence(SILENCE_MS);

    sendJoin(phone, 'Ola');
    expect(await phone.next()).toMatchObject({ t: 'welcome', name: 'Ola' });
    expect(await nextNames(tv)).toEqual(['Ola']);
  });

  it('adds a number to a name that is taken', async () => {
    const server = await startTestServer(running);
    await joinedPhone(server, 'Ola');
    const tv = await openTv(server);
    const phone = await openPhone(server);
    sendJoin(phone, 'ola');
    expect(await phone.next()).toMatchObject({ t: 'welcome', name: 'ola 2' });
    expect(await nextNames(tv)).toEqual(['Ola', 'ola 2']);
  });

  it('refuses a second join and the removed ping from a joined phone', async () => {
    const server = await startTestServer(running);
    const phone = await joinedPhone(server, 'Ola');
    const tv = await openTv(server);
    sendJoin(phone, 'Ala');
    expect(await phone.next()).toMatchObject({ t: 'error', code: 'alreadyJoined' });
    phone.socket.send('{"v":0,"t":"ping","id":1}');
    expect(await phone.next()).toMatchObject({ t: 'error', code: 'badMessage' });
    await tv.silence(SILENCE_MS);
  });
});

describe('a full lobby', () => {
  it('refuses the seventh phone until the seat of someone who left ends', async () => {
    const server = await startTestServer(running, { seatLimits: SHORT_LIMITS });
    const phones: TestClient[] = [];
    for (const name of ['A', 'B', 'C', 'D', 'E', 'F']) phones.push(await joinedPhone(server, name));
    const tv = await openTv(server);
    const seventh = await openPhone(server);

    sendJoin(seventh, 'G');
    expect(await seventh.next()).toMatchObject({ t: 'error', code: 'roomFull' });
    await tv.silence(SILENCE_MS);

    phones[1]?.socket.close();
    expect(await nextNames(tv)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    sendJoin(seventh, 'G');
    expect(await seventh.next()).toMatchObject({ t: 'error', code: 'roomFull' });
    expect(await nextNames(tv)).toEqual(['A', 'C', 'D', 'E', 'F']);
    sendJoin(seventh, 'G');
    expect(await seventh.next()).toMatchObject({ t: 'welcome', name: 'G' });
    expect(await nextNames(tv)).toEqual(['A', 'C', 'D', 'E', 'F', 'G']);
  });

  it('gives the last place to exactly one of two phones', async () => {
    const server = await startTestServer(running);
    for (const name of ['A', 'B', 'C', 'D', 'E']) await joinedPhone(server, name);
    const rivals = [await openPhone(server), await openPhone(server)];
    for (const phone of rivals) sendJoin(phone, 'Ola');
    const answers = await Promise.all(rivals.map((phone) => phone.next()));
    expect(answers.map((msg) => msg.t).sort()).toEqual(['error', 'welcome']);
  });
});

describe('leaving', () => {
  it('shows a closed phone as absent within a second, and takes it off the tv when its time is over', async () => {
    const server = await startTestServer(running, { seatLimits: SHORT_LIMITS });
    const ola = await joinedPhone(server, 'Ola');
    await joinedPhone(server, 'Kuba');
    const tv = await openTv(server);
    ola.socket.close();
    expect(await tv.next()).toMatchObject({
      t: 'lobbyInfo',
      players: [
        { name: 'Ola', connected: false },
        { name: 'Kuba', connected: true },
      ],
    });
    expect(await nextNames(tv)).toEqual(['Kuba']);
  });
});
