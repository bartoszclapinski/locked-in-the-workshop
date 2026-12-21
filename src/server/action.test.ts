import { afterEach, describe, expect, it } from 'vitest';
import type { GameServer } from './gameServer';
import {
  ROOM,
  SILENCE_MS,
  START_TILES,
  openPhone,
  pressAction,
  rawFrames,
  readyPlayer,
  receive,
  returning,
  send,
  start,
  startedPair,
  watchingTv,
} from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const action = (phone: TestClient): void => send(phone, { t: 'action' });
const move = (phone: TestClient, dir: string): void => send(phone, { t: 'move', dir });

// Ola and Kuba start next to the crate.
const FOR_OTHERS = { pl: 'Ani drgnie. Potrzebny Siłacz.', en: "It won't budge. You need the Strongman." };
const FOR_THE_STRONGMAN = { pl: 'Skrzynia przesunięta!', en: 'The crate has moved!' };

describe('an action', () => {
  it('at the crate answers only the phone that pressed, by its elf, and only the Strongman moves it', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    action(kuba);
    expect(await kuba.next()).toMatchObject({
      t: 'phoneView',
      screen: 'pad',
      toast: { number: 1, text: FOR_OTHERS },
    });
    await ola.silence(SILENCE_MS);
    await tv.silence(0);

    action(ola);
    expect(await ola.next()).toMatchObject({ t: 'phoneView', toast: { number: 1, text: FOR_THE_STRONGMAN } });
    const crate = (await receive(tv, 'tvView')).objects.find(({ id }) => id === 'crate');
    expect(crate?.tiles).toEqual([{ x: 4, y: 6 }]);
    // The shaft is next to Kuba now; the message is still the old one.
    expect(await kuba.next()).toMatchObject({
      t: 'phoneView',
      toast: { number: 1, text: FOR_OTHERS },
      nearby: { pl: 'Szyb wentylacyjny', en: 'Ventilation shaft' },
    });
    await kuba.silence(SILENCE_MS);
    await tv.silence(0);
  });

  it('never shows its text to the tv or to another phone, also when the lobby changes later', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    const others = [rawFrames(tv), rawFrames(ola)];
    action(kuba);
    const { toast } = await receive(kuba, 'phoneView');

    // Ola goes away and comes back, so everybody gets new views.
    ola.socket.close();
    expect((await receive(kuba, 'phoneView')).toast).toEqual(toast);
    const back = await returning(server, ola);
    others.push(rawFrames(back));
    await receive(back, 'phoneView');
    expect((await receive(kuba, 'phoneView')).toast).toEqual(toast);
    await receive(tv, 'tvView', ({ players }) => players.every(({ connected }) => connected));

    expect(others[0]?.length).toBeGreaterThan(0);
    expect(others[2]?.length).toBeGreaterThan(0);
    for (const text of Object.values(FOR_OTHERS)) expect(others.flat().join('\n')).not.toContain(text);
  });

  it('pressed twice quickly is carried out once, and nobody hears about the second tap', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    action(kuba);
    action(kuba);
    expect(await kuba.next()).toMatchObject({ toast: { number: 1, text: FOR_OTHERS } });
    await kuba.silence(SILENCE_MS);
    for (const client of [ola, tv]) await client.silence(0);
    await pressAction(kuba);
    expect(await kuba.next()).toMatchObject({ toast: { number: 2, text: FOR_OTHERS } });
  });

  it('of two phones at once at the same object works for both', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    action(kuba);
    action(ola);
    expect((await receive(kuba, 'phoneView')).toast).toEqual({ number: 1, text: FOR_OTHERS });
    expect((await receive(ola, 'phoneView')).toast).toEqual({ number: 1, text: FOR_THE_STRONGMAN });
  });

  it('pressed twice with a pause gives two messages that differ', async () => {
    const server = await startTestServer(running);
    const { kuba } = await startedPair(server);
    action(kuba);
    await pressAction(kuba);
    expect((await receive(kuba, 'phoneView')).toast).toEqual({ number: 1, text: FOR_OTHERS });
    expect((await receive(kuba, 'phoneView')).toast).toEqual({ number: 2, text: FOR_OTHERS });
  });
});

describe('the tv', () => {
  it('gets no rules, flags or texts of the room, after Start and after an action', async () => {
    const server = await startTestServer(running);
    const tv = await watchingTv(server);
    const frames = rawFrames(tv);
    const { ola, kuba } = await startedPair(server);
    action(kuba);
    await receive(kuba, 'phoneView');
    move(ola, 'ne');
    await receive(tv, 'tvView', ({ players }) => players[0]?.tile?.y === 3);
    // The name of the room is public, so it is the only text that may be there, and exactly this one.
    const name = JSON.stringify({ name: ROOM.name }).slice(1, -1);
    expect(frames.every((frame) => !frame.includes('"t":"tvView"') || frame.includes(name))).toBe(true);
    const all = frames.map((frame) => frame.replaceAll(name, '')).join('\n');
    expect(all).toContain('"look":"crate"');
    const secrets = ['rules', 'conditions', 'effects', 'useFrom', 'blocks', 'flags', 'toast', 'pl', 'en'];
    for (const field of secrets) expect(all).not.toContain(`"${field}"`);
    for (const text of [FOR_OTHERS, FOR_THE_STRONGMAN]) expect(all).not.toContain(text.pl);
  });
});

describe('a refused action', () => {
  it('from a phone that has not joined', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    const stranger = await openPhone(server);
    action(stranger);
    expect(await stranger.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    await tv.silence(SILENCE_MS);
    await ola.silence(0);
    await kuba.silence(0);
  });

  it('before Start changes nothing: the first message later has the number 1', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const kuba = await readyPlayer(server, 'Kuba', 'tiny');
    await receive(ola, 'phoneView', ({ canStart }) => canStart);
    const tv = await watchingTv(server);
    action(ola);
    expect(await ola.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);

    start(ola);
    expect(await receive(ola, 'phoneView')).toMatchObject({ screen: 'pad', toast: null });
    action(ola);
    expect((await receive(ola, 'phoneView')).toast?.number).toBe(1);
  });
});

describe('a player who returns has no old message', () => {
  it('after the connection was closed', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    action(kuba);
    await receive(kuba, 'phoneView');
    kuba.socket.close();
    await receive(ola, 'phoneView');
    const back = await returning(server, kuba);
    expect((await receive(back, 'phoneView')).toast).toBeNull();
    ola.socket.close();
    expect((await receive(back, 'phoneView')).toast).toBeNull();
  });

  it('through a newer connection, when the loss of the old one was not noticed', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    action(kuba);
    await receive(kuba, 'phoneView');
    const back = await returning(server, kuba);
    expect((await receive(back, 'phoneView')).toast).toBeNull();
    ola.socket.close();
    expect((await receive(back, 'phoneView')).toast).toBeNull();
    // Without the Strongman on the floor everybody has his skill.
    const olaBack = await returning(server, ola);
    await receive(olaBack, 'phoneView');
    expect((await receive(back, 'phoneView')).toast).toBeNull();
    action(back);
    expect((await receive(back, 'phoneView')).toast).toEqual({ number: 1, text: FOR_OTHERS });
  });
});

describe('a move after a message', () => {
  it('does not send the message again as a new one', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    action(kuba);
    const { toast } = await receive(kuba, 'phoneView');
    move(kuba, 'ne');
    const { players } = await receive(tv, 'tvView');
    expect(players.map(({ tile }) => tile)).toEqual([START_TILES.strongman, { x: 5, y: 4 }]);
    // Kuba has left the crate; the number of the message tells the phone that it knows it already.
    expect(await kuba.next()).toMatchObject({ t: 'phoneView', nearby: null, toast });
    move(kuba, 'se');
    await receive(tv, 'tvView', ({ players }) => players[1]?.tile?.x === 6);
    await kuba.silence(SILENCE_MS);
    await ola.silence(0);
  });
});
