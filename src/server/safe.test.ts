import { afterEach, describe, expect, it } from 'vitest';
import type { ServerMessage } from '../shared/protocol';
import { codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { loadRoom } from './roomFile';
import {
  FURNITURE,
  SILENCE_MS,
  START_TILES,
  openPhone,
  openTv,
  pressAction,
  rawFrames,
  ready,
  readyPlayer,
  receive,
  returning,
  send,
  start,
  startedPlayers,
  watchingTv,
  withoutTime,
} from './testPlayers';
import { closeAll, packingRoomOnly, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

/** The evening ends with the Packing Room. */
const startEvening = (): Promise<GameServer> => startTestServer(running, { adventures: packingRoomOnly() });

const CODE = codeIn(loadRoom('packing-room-v1'));
const SAFE = { pl: 'Sejf', en: 'Safe' };
const DOOR = { pl: 'Drzwi wyjściowe', en: 'Exit door' };
const CLICK = { pl: 'Klik! Sejf otwarty.', en: 'Click! The safe is open.' };
const ENDING = { pl: 'Pakowalnia otwarta!', en: 'The Packing Room is open!' };
const OPEN_SAFE = { look: 'safe', open: true, title: { en: 'The safe is open' }, keypad: null };
/** The view without the time and the count of mistakes, which change on their own. */
const withoutCount = (view: object): object =>
  Object.fromEntries(Object.entries(withoutTime(view)).filter(([key]) => key !== 'mistakes'));
const keypad = (wrongCodes = 0) => ({ closeUp: { look: 'safe', keypad: { length: 4, wrongCodes } } });

const action = (phone: TestClient): void => send(phone, { t: 'action' });
const inspect = (phone: TestClient): void => send(phone, { t: 'inspect' });
const type = (phone: TestClient, digits: string): void => send(phone, { t: 'keypad', digits });
const playAgain = (phone: TestClient): void => send(phone, { t: 'playAgain' });
const walk = (phone: TestClient, ...dirs: string[]): void => {
  for (const dir of dirs) send(phone, { t: 'move', dir });
};

/** The furniture as the TV gets it, with the safe and the door open. */
const OPENED = FURNITURE.map((object) =>
  object.id === 'safe' || object.id === 'door' ? { ...object, open: true } : object,
);

interface Pair {
  /** The Keen Ear, the host. */
  ola: TestClient;
  /** The Handyman. */
  kuba: TestClient;
}

async function pair(server: GameServer): Promise<Pair> {
  const [ola, kuba] = await startedPlayers(server, 'keenEar', 'handyman');
  if (!ola || !kuba) throw new Error('a player is missing');
  return { ola, kuba };
}

/** Ola at (6, 0), from where the door can be used, too, and Kuba at (7, 1). */
async function goToTheSafe({ ola, kuba }: Pair): Promise<void> {
  walk(ola, 'ne');
  walk(kuba, 'ne', 'se', 'ne', 'ne');
  for (const phone of [ola, kuba]) {
    await receive(phone, 'phoneView', ({ nearby }) => nearby?.en === SAFE.en);
  }
}

async function atTheSafe(server: GameServer): Promise<Pair> {
  const players = await pair(server);
  await goToTheSafe(players);
  return players;
}

/** Ola opens the safe; both phones have read everything. */
async function openTheSafe({ ola, kuba }: Pair): Promise<void> {
  action(ola);
  await receive(ola, 'phoneView', ({ closeUp }) => closeUp !== null);
  type(ola, CODE);
  await receive(ola, 'phoneView', ({ closeUp }) => closeUp?.open === true);
  await kuba.silence(SILENCE_MS);
}

const isDone = ({ screen }: { screen: string }): boolean => screen === 'done';

describe('the keypad', () => {
  it('opens only on the phone that asked, and the tvs see only that this player is looking', async () => {
    const server = await startEvening();
    const { ola, kuba } = await atTheSafe(server);
    const tv = await watchingTv(server);
    for (const open of [action, inspect]) {
      open(ola);
      expect(await ola.next()).toMatchObject({ t: 'phoneView', toast: null, ...keypad() });
      expect((await receive(tv, 'tvView')).players.map(({ looking }) => looking)).toEqual([true, false]);
      send(ola, { t: 'closePanel' });
      expect(await ola.next()).toMatchObject({ closeUp: null });
      await receive(tv, 'tvView');
    }
    await kuba.silence(SILENCE_MS);
  });

  it('answers every wrong code on this phone, and the TV only counts it', async () => {
    const server = await startEvening();
    const { ola, kuba } = await atTheSafe(server);
    action(kuba);
    expect(await kuba.next()).toMatchObject(keypad());
    action(ola);
    await ola.next();
    const tv = await openTv(server);
    const before = await receive(tv, 'tvView');
    type(ola, '4791');
    expect(await ola.next()).toMatchObject({ toast: null, ...keypad(1) });
    const once = await receive(tv, 'tvView');
    type(ola, '4791');
    expect(await ola.next()).toMatchObject({ toast: null, ...keypad(2) });
    const twice = await receive(tv, 'tvView');
    const counts = [before, once, twice].map((view) => (view.scene === 'room' ? view.mistakes : null));
    expect(counts).toEqual([0, 1, 2]);
    for (const view of [once, twice]) expect(withoutCount(view)).toEqual(withoutCount(before));
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);
  });

  it('is closed after a return', async () => {
    const server = await startEvening();
    const { ola } = await atTheSafe(server);
    action(ola);
    await ola.next();
    ola.socket.close();
    const back = await returning(server, ola);
    expect(await receive(back, 'phoneView')).toMatchObject({ screen: 'pad', closeUp: null });
    type(back, CODE);
    await back.silence(SILENCE_MS);
  });

  it('cannot be used by a phone that has not joined or before Start', async () => {
    const server = await startEvening();
    const stranger = await openPhone(server);
    type(stranger, CODE);
    expect(await stranger.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    const ola = await readyPlayer(server, 'Ola', 'keenEar');
    type(ola, CODE);
    expect(await ola.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
  });
});

describe('the right code', () => {
  it('opens the safe and the door on every screen, and a late code changes nothing', async () => {
    const server = await startEvening();
    const { ola, kuba } = await atTheSafe(server);
    for (const phone of [ola, kuba]) {
      action(phone);
      expect(await phone.next()).toMatchObject(keypad());
    }
    const tvs = [await watchingTv(server), await watchingTv(server)];
    type(ola, CODE);
    expect(await ola.next()).toMatchObject({
      toast: { number: 1, text: CLICK },
      nearby: DOOR,
      closeUp: OPEN_SAFE,
    });
    expect(await kuba.next()).toMatchObject({ toast: null, nearby: SAFE, closeUp: OPEN_SAFE });
    for (const tv of tvs) expect((await receive(tv, 'tvView')).objects).toEqual(OPENED);

    for (const late of [CODE, '4791']) type(kuba, late);
    await kuba.silence(SILENCE_MS);
    for (const client of [ola, ...tvs]) await client.silence(0);
  });

  it('is still known to a tv and a phone that come later', async () => {
    const server = await startEvening();
    const { ola, kuba } = await atTheSafe(server);
    await openTheSafe({ ola, kuba });
    const tv = await openTv(server);
    expect(await tv.next()).toMatchObject({ t: 'tvView', scene: 'room', objects: OPENED });
    const back = await returning(server, kuba);
    await receive(back, 'phoneView');
    inspect(back);
    expect(await receive(back, 'phoneView', ({ closeUp }) => closeUp !== null)).toMatchObject({
      closeUp: OPEN_SAFE,
    });
  });
});

describe('the end', () => {
  it('comes to every screen, with the same time after a reload', async () => {
    const server = await startEvening();
    const before = performance.now();
    const { ola, kuba } = await atTheSafe(server);
    await openTheSafe({ ola, kuba });
    const tvs = [await watchingTv(server), await watchingTv(server)];
    // So that the time is not 0.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await pressAction(ola);
    const views: ServerMessage[] = [];
    for (const tv of tvs) views.push(await receive(tv, 'tvView'));
    const atMost = (performance.now() - before) / 1000;
    for (const phone of [ola, kuba]) {
      expect(await phone.next()).toMatchObject({ screen: 'done', toast: null, nearby: null, closeUp: null });
    }
    const [view] = views;
    if (view?.t !== 'tvView' || view.scene !== 'roomDone') throw new Error('not the end');
    expect(view).toMatchObject({ title: ENDING, hostId: 'p1', objects: OPENED });
    expect(view.players.map(({ looking }) => looking)).toEqual([false, false]);
    expect(view.seconds).toBeGreaterThanOrEqual(1);
    expect(view.seconds).toBeLessThanOrEqual(atMost);
    expect(views[1]).toEqual(view);

    for (const phone of [ola, kuba]) {
      walk(phone, 'sw');
      action(phone);
      inspect(phone);
      type(phone, CODE);
    }
    await kuba.silence(SILENCE_MS);
    for (const client of [ola, ...tvs]) await client.silence(0);

    const later = await openTv(server);
    expect(await later.next()).toEqual(view);
    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toMatchObject({ screen: 'done', isHost: false });
  });
});

describe('playing again', () => {
  it('is refused before the end, and later for everybody but the host', async () => {
    const server = await startEvening();
    const { ola, kuba } = await atTheSafe(server);
    const stranger = await openPhone(server);
    const refused = async (phone: TestClient): Promise<void> => {
      playAgain(phone);
      expect(await phone.next()).toMatchObject({ t: 'error', code: 'notAllowed' });
    };
    for (const phone of [ola, kuba, stranger]) await refused(phone);
    await openTheSafe({ ola, kuba });
    await refused(ola);
    await pressAction(ola);
    for (const phone of [ola, kuba]) await receive(phone, 'phoneView', isDone);
    const tv = await watchingTv(server);
    for (const phone of [kuba, stranger]) await refused(phone);
    await tv.silence(SILENCE_MS);
    await ola.silence(0);
  });

  it('brings everybody back to the choice, and the second game is a fresh one', async () => {
    const server = await startEvening();
    const { ola, kuba } = await atTheSafe(server);
    await openTheSafe({ ola, kuba });
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await pressAction(ola);
    for (const phone of [ola, kuba]) await receive(phone, 'phoneView', isDone);
    const tv = await openTv(server);
    expect(await tv.next()).toMatchObject({ t: 'tvView', scene: 'roomDone' });

    playAgain(ola);
    expect(await tv.next()).toMatchObject({
      t: 'lobbyInfo',
      room: 'MRÓZ',
      players: [
        { name: 'Ola', elf: 'keenEar', ready: false, connected: true },
        { name: 'Kuba', elf: 'handyman', ready: false, connected: true },
      ],
      canStart: false,
    });
    expect(await ola.next()).toMatchObject({ screen: 'chooseElf', elf: 'keenEar', isHost: true });
    expect(await kuba.next()).toMatchObject({ screen: 'chooseElf', elf: 'handyman', isHost: false });

    for (const phone of [ola, kuba]) ready(phone);
    await receive(ola, 'phoneView', ({ canStart }) => canStart);
    const before = performance.now();
    start(ola);
    expect(await receive(tv, 'tvView')).toMatchObject({
      scene: 'room',
      objects: FURNITURE,
      players: [
        { tile: START_TILES.keenEar, looking: false },
        { tile: START_TILES.handyman, looking: false },
      ],
    });
    for (const phone of [ola, kuba]) {
      const view = await receive(phone, 'phoneView', ({ screen }) => screen === 'pad');
      expect(view).toMatchObject({ toast: null, closeUp: null });
    }

    await goToTheSafe({ ola, kuba });
    await openTheSafe({ ola, kuba });
    await pressAction(ola);
    const second = await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');
    const atMost = (performance.now() - before) / 1000;
    if (second.scene !== 'roomDone') throw new Error('not the end');
    // The first game took over a second, so its time added to this one would be more.
    expect(second.seconds).toBeLessThanOrEqual(atMost);
  });
});

describe('the code', () => {
  it('and the digits typed by others are never sent to any screen', async () => {
    const server = await startEvening();
    const tv = await openTv(server);
    const { ola, kuba } = await pair(server);
    const frames = [tv, ola, kuba].map(rawFrames);
    const wrong = ['4791', '8365'];
    await goToTheSafe({ ola, kuba });
    for (const phone of [ola, kuba]) {
      action(phone);
      await receive(phone, 'phoneView', ({ closeUp }) => closeUp !== null);
    }
    for (const digits of [...wrong, '47', 'abcd', '1234567']) type(ola, digits);
    await receive(ola, 'error');
    // A page that comes in the middle gets the whole view again.
    const back = await returning(server, kuba);
    frames.push(rawFrames(back));
    await receive(back, 'phoneView');
    inspect(back);
    await receive(back, 'phoneView', ({ closeUp }) => closeUp !== null);
    type(ola, CODE);
    await receive(back, 'phoneView', ({ closeUp }) => closeUp?.open === true);
    send(ola, { t: 'closePanel' });
    inspect(ola);
    await pressAction(ola);
    await receive(back, 'phoneView', isDone);
    playAgain(ola);
    await receive(tv, 'lobbyInfo', ({ players }) => players.length === 2 && !players[0]?.ready);

    let keypads = 0;
    for (const screen of frames) {
      // A random token can have any digits.
      const sent = screen.filter((raw) => !raw.includes('"welcome"'));
      expect(sent.length).toBeGreaterThan(3);
      for (const secret of [CODE, ...wrong, '1234567', 'safeOpen']) {
        expect(sent.join('\n')).not.toContain(secret);
      }
      for (const raw of sent) {
        const msg = JSON.parse(raw) as { closeUp?: { keypad: object | null } | null };
        if (!msg.closeUp?.keypad) continue;
        expect(Object.keys(msg.closeUp.keypad)).toEqual(['length', 'wrongCodes']);
        keypads++;
      }
    }
    expect(keypads).toBeGreaterThan(4);
  });
});
