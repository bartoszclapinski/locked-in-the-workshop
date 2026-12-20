import { afterEach, describe, expect, it } from 'vitest';
import { parseRoom } from '../shared/rooms/room';
import { onEveryLevel, onOneFloor } from '../shared/rooms/testAdventure';
import { codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { loadRoom } from './roomFile';
import {
  SILENCE_MS,
  START_TILES,
  openPhone,
  rawFrames,
  readyPlayer,
  receive,
  returning,
  send,
  startedPair,
  watchingTv,
  withoutTime,
} from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const move = (phone: TestClient, dir: string): void => send(phone, { t: 'move', dir });
const inspect = (phone: TestClient): void => send(phone, { t: 'inspect' });
const closePanel = (phone: TestClient): void => send(phone, { t: 'closePanel' });

const CRATE = { pl: 'Skrzynia', en: 'Crate' };
const TABLE = { pl: 'Stół z kartką', en: 'Table with a note' };

describe('the object next to the elf', () => {
  it('is on the phone at Start', async () => {
    const server = await startTestServer(running);
    const { kuba } = await startedPair(server);
    send(kuba, { t: 'action' });
    expect(await kuba.next()).toMatchObject({ t: 'phoneView', nearby: CRATE, closeUp: null });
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

const NOTE = {
  look: 'table',
  open: false,
  title: { pl: 'Lista na dziś', en: 'To do today' },
  lines: [
    { text: { pl: '1. Zapakować 300 kolejek', en: '1. Wrap 300 toy trains' }, crossedOut: true },
    {
      text: { pl: '2. Klucz od drzwi schować do sejfu', en: '2. Hide the door key in the safe' },
      crossedOut: false,
    },
    {
      text: { pl: '3. Kod sejfu zaczyna się od:', en: '3. The safe code starts with:' },
      crossedOut: false,
    },
  ],
  digit: { value: Number(codeIn(loadRoom('packing-room-v1'))[0]), place: 1, of: 4 },
  helper: null,
  keypad: null,
};
const SECRETS = [NOTE.title, ...NOTE.lines.map(({ text }) => text)].flatMap(({ pl, en }) => [pl, en]);

/** Nothing of the note, whatever the fields around it are called. */
function expectNoNote(frames: string[]): void {
  expect(frames.length).toBeGreaterThan(0);
  const all = frames.join('\n');
  for (const secret of [...SECRETS, '"value"', '"digit":{']) expect(all).not.toContain(secret);
}

/** Two steps from the starting tile of the Strongman. */
async function walkToTheTable(ola: TestClient): Promise<void> {
  move(ola, 'ne');
  move(ola, 'ne');
  await receive(ola, 'phoneView', ({ nearby }) => nearby?.pl === TABLE.pl);
}

describe('the Magnifier', () => {
  it('opens the note with the first digit on this phone', async () => {
    const server = await startTestServer(running);
    const { ola } = await startedPair(server);
    await walkToTheTable(ola);
    inspect(ola);
    expect(await ola.next()).toMatchObject({ t: 'phoneView', nearby: TABLE, closeUp: NOTE });
  });

  it('sends the note to nobody before the press, and later only to this phone', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    const [own, tvFrames, others] = [rawFrames(ola), rawFrames(tv), rawFrames(kuba)];
    await walkToTheTable(ola);
    const before = await receive(tv, 'tvView', ({ players }) => players[0]?.tile?.y === 2);
    expectNoNote(own);

    inspect(ola);
    await receive(ola, 'phoneView', ({ closeUp }) => closeUp !== null);
    const [olaBefore, kubaBefore] = before.players;
    expect(withoutTime(await tv.next())).toEqual(
      withoutTime({ ...before, players: [{ ...olaBefore, looking: true }, kubaBefore] }),
    );
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);

    // Kuba goes away and comes back, so everybody gets new views.
    kuba.socket.close();
    await receive(ola, 'phoneView');
    const back = await returning(server, kuba);
    others.push(JSON.stringify(await receive(back, 'phoneView')));
    await receive(tv, 'tvView', ({ players }) => players.every(({ connected }) => connected));
    expect((await receive(ola, 'phoneView')).closeUp).toEqual(NOTE);
    expectNoNote(tvFrames);
    expectNoNote(others);
    expect(own.join()).toContain(NOTE.title.pl);
  });

  it('pressed twice before the answer opens the note once', async () => {
    const server = await startTestServer(running);
    const { ola } = await startedPair(server);
    const tv = await watchingTv(server);
    await walkToTheTable(ola);
    inspect(ola);
    inspect(ola);
    expect(await ola.next()).toMatchObject({ closeUp: NOTE });
    await ola.silence(SILENCE_MS);
    await receive(tv, 'tvView', ({ players }) => players[0]?.looking === true);
    await tv.silence(0);
  });

  it('away from everything only sends a message to this phone', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    move(ola, 'ne');
    await ola.next();
    const tv = await watchingTv(server);
    inspect(ola);
    expect(await ola.next()).toMatchObject({ toast: { number: 1, text: 'moveCloser' }, closeUp: null });
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);
  });
});

describe('a close-up is closed', () => {
  it.each([
    ['by closePanel', closePanel, TABLE],
    ['by a step', (phone: TestClient) => move(phone, 'sw'), null],
  ])('%s, and the tv knows it', async (_case, close, nearby) => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    await walkToTheTable(ola);
    inspect(ola);
    await ola.next();
    const tv = await watchingTv(server);
    close(ola);
    expect(await ola.next()).toMatchObject({ closeUp: null, nearby });
    expect((await receive(tv, 'tvView')).players.map(({ looking }) => looking)).toEqual([false, false]);
    closePanel(ola);
    await ola.silence(SILENCE_MS);
    await tv.silence(0);
    await kuba.silence(0);
  });

  it('when the connection is lost, and the tv knows it at once', async () => {
    const server = await startTestServer(running);
    const { ola } = await startedPair(server);
    await walkToTheTable(ola);
    inspect(ola);
    await ola.next();
    const tv = await watchingTv(server);
    ola.socket.close();
    expect((await receive(tv, 'tvView')).players[0]).toMatchObject({ connected: false, looking: false });
    const back = await returning(server, ola);
    expect(await receive(back, 'phoneView')).toMatchObject({ closeUp: null, nearby: TABLE });
    expect((await receive(tv, 'tvView')).players[0]).toMatchObject({ connected: true, looking: false });
  });

  it('by a newer connection, when the loss of the old one was not noticed', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    await walkToTheTable(ola);
    inspect(ola);
    await ola.next();
    const tv = await watchingTv(server);
    const back = await returning(server, ola);
    expect(await receive(back, 'phoneView')).toMatchObject({ closeUp: null, nearby: TABLE });
    expect((await receive(tv, 'tvView')).players[0]).toMatchObject({ connected: true, looking: false });
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);
  });

  it('and after the return to another tile the phone names what is there', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    inspect(ola);
    expect(await ola.next()).toMatchObject({ nearby: CRATE, closeUp: { look: 'crate' } });
    ola.socket.close();
    await receive(kuba, 'phoneView');
    const tv = await watchingTv(server);
    for (const dir of ['ne', 'nw']) move(kuba, dir);
    await receive(tv, 'tvView', ({ players }) => players[1]?.tile?.x === START_TILES.strongman.x);
    const back = await returning(server, ola);
    expect(await receive(back, 'phoneView')).toMatchObject({ closeUp: null, nearby: null });
    expect((await receive(tv, 'tvView')).players[0]?.tile).toEqual({ x: 4, y: 3 });
  });
});

describe.each(['inspect', 'closePanel'])('a refused %s', (t) => {
  it('from a phone that has not joined', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    const stranger = await openPhone(server);
    send(stranger, { t });
    expect(await stranger.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    await tv.silence(SILENCE_MS);
    await ola.silence(0);
    await kuba.silence(0);
  });

  it('before Start', async () => {
    const server = await startTestServer(running);
    const ola = await readyPlayer(server, 'Ola', 'strongman');
    const tv = await watchingTv(server);
    send(ola, { t });
    expect(await ola.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    await tv.silence(SILENCE_MS);
  });
});

describe('a flag set by another player', () => {
  const name = { pl: 'Lampa', en: 'Lamp' };
  const closeUp = (pl: string, en: string, conditions: object[] = []): object => ({
    conditions,
    title: name,
    lines: [{ text: { pl, en } }],
  });
  const gameRoom = parseRoom('test-room', {
    cols: 8,
    rows: 7,
    tileWidth: 96,
    startTiles: START_TILES,
    objects: [
      {
        id: 'lamp',
        look: 'safe',
        tiles: [{ x: 4, y: 5 }],
        blocks: true,
        rules: [{ conditions: [], effects: [{ type: 'setFlag', flag: 'lampOn' }] }],
        name,
        closeUps: [
          closeUp('Świeci!', 'It shines!', [{ type: 'flag', flag: 'lampOn' }]),
          closeUp('Ciemno.', 'It is dark.'),
        ],
      },
    ],
  });

  it('changes the open close-up at once, and the tv does not notice', async () => {
    const server = await startTestServer(running, { adventures: onEveryLevel(onOneFloor(gameRoom)) });
    const { ola, kuba } = await startedPair(server);
    inspect(ola);
    expect(await ola.next()).toMatchObject({ closeUp: { lines: [{ text: { pl: 'Ciemno.' } }] } });
    const tv = await watchingTv(server);
    send(kuba, { t: 'action' });
    expect(await ola.next()).toMatchObject({ closeUp: { lines: [{ text: { pl: 'Świeci!' } }] } });
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);
  });
});
