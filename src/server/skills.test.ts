import { afterEach, describe, expect, it } from 'vitest';
import type { Tile } from '../shared/grid/tile';
import { codeIn } from '../shared/rooms/testCodes';
import type { GameServer } from './gameServer';
import { loadRoom } from './roomFile';
import {
  FURNITURE,
  SILENCE_MS,
  START_TILES,
  openTv,
  rawFrames,
  receive,
  returning,
  send,
  startedPair,
  startedPlayers,
  watchingTv,
} from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const action = (phone: TestClient): void => send(phone, { t: 'action' });
const inspect = (phone: TestClient): void => send(phone, { t: 'inspect' });
const walk = (phone: TestClient, ...dirs: string[]): void => {
  for (const dir of dirs) send(phone, { t: 'move', dir });
};

const MOVED = { pl: 'Skrzynia przesunięta!', en: 'The crate has moved!' };
const SHAFT = { pl: 'Szyb wentylacyjny', en: 'Ventilation shaft' };
const CRATE = { pl: 'Skrzynia', en: 'Crate' };
const TOO_NARROW = { title: { pl: 'Za wąsko', en: 'Too narrow' }, digit: null, helper: 'tiny' };
const room = loadRoom('packing-room-v1');
const { objects } = room;
const CODE = codeIn(room);
/** The digit at this place of the code. */
const at = (place: number): number => Number(CODE[place - 1]);
const IN_THE_SHAFT = {
  title: { pl: 'W szybie', en: 'In the shaft' },
  digit: { value: at(4), place: 4, of: 4 },
  helper: null,
};

/** The titles and lines of these objects in both languages. */
const textsOf = (ids: readonly string[]): string[] =>
  objects
    .filter(({ id }) => ids.includes(id))
    .flatMap(({ closeUps }) =>
      closeUps.flatMap(({ title, lines }) => [title, ...lines.map(({ text }) => text)]),
    )
    .flatMap(({ pl, en }) => [pl, en]);
const SHAFT_SECRETS = [SHAFT.pl, SHAFT.en, ...textsOf(['shaft']), `"value":${at(4)}`];

function expectNone(frames: readonly string[], secrets: readonly string[]): void {
  expect(frames.length).toBeGreaterThan(0);
  const all = frames.join('\n');
  for (const secret of secrets) expect(all).not.toContain(secret);
}

const withCrateAt = (x: number, y: number): object[] =>
  FURNITURE.map((object) => (object.id === 'crate' ? { ...object, tiles: [{ x, y }] } : object));

describe('a push of the crate', () => {
  it('reaches every tv once, and only the phones on which something changed', async () => {
    const server = await startTestServer(running);
    const [ola, kuba, zosia] = await startedPlayers(server, 'strongman', 'tiny', 'keenEar');
    if (!ola || !kuba || !zosia) throw new Error('a player is missing');
    const tvs = [await watchingTv(server), await watchingTv(server)];
    action(ola);
    expect(await ola.next()).toMatchObject({
      t: 'phoneView',
      toast: { number: 1, text: MOVED },
      nearby: SHAFT,
      closeUp: null,
    });
    expect(await kuba.next()).toMatchObject({ t: 'phoneView', toast: null, nearby: SHAFT });
    for (const tv of tvs) {
      const view = await receive(tv, 'tvView');
      expect(view.objects).toEqual(withCrateAt(4, 6));
      expect(view.players.map(({ tile }) => tile)).toEqual([
        START_TILES.strongman,
        START_TILES.tiny,
        START_TILES.keenEar,
      ]);
    }
    await zosia.silence(SILENCE_MS);
    for (const client of [ola, kuba, ...tvs]) await client.silence(0);
  });

  it('frees the old tile and blocks the new one, also for a tv that comes later', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    action(ola);
    await receive(tv, 'tvView');
    walk(ola, 'sw');
    expect((await receive(tv, 'tvView')).players[0]?.tile).toEqual({ x: 4, y: 5 });
    walk(kuba, 'sw');
    expect((await receive(tv, 'tvView')).players[1]?.tile).toEqual({ x: 5, y: 6 });
    expect(await receive(kuba, 'phoneView', ({ nearby }) => nearby?.pl === CRATE.pl)).toBeTruthy();
    walk(kuba, 'nw');
    await tv.silence(SILENCE_MS);

    const later = await openTv(server);
    expect(await later.next()).toMatchObject({ t: 'tvView', objects: withCrateAt(4, 6) });
  });

  it('without the skill, or with a blocked way, shows the others nothing', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    action(ola);
    await kuba.next();
    walk(ola, 'sw');
    await receive(ola, 'phoneView');
    const tv = await watchingTv(server);
    action(ola);
    expect(await ola.next()).toMatchObject({
      toast: {
        number: 2,
        text: { pl: 'Nie ma miejsca, żeby ją pchnąć.', en: 'There is no room to push it.' },
      },
    });
    await tv.silence(SILENCE_MS);
    await kuba.silence(0);
  });
});

describe('the covered shaft', () => {
  it('is on no phone before the push, and its texts and digit are never on the tv', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    const tv = await watchingTv(server);
    const tvFrames = rawFrames(tv);
    const before = [rawFrames(ola), rawFrames(kuba)];
    action(kuba);
    await kuba.next();
    for (const phone of [ola, kuba]) {
      inspect(phone);
      expect(await phone.next()).toMatchObject({ nearby: CRATE, closeUp: { look: 'crate' } });
      send(phone, { t: 'closePanel' });
      expect(await phone.next()).toMatchObject({ closeUp: null });
    }
    for (const frames of before) expectNone(frames, SHAFT_SECRETS);

    const seenByOla = before[0] ?? [];
    action(ola);
    await kuba.next();
    await ola.next();
    inspect(kuba);
    expect(await kuba.next()).toMatchObject({ nearby: SHAFT, closeUp: IN_THE_SHAFT });
    const hasMoved = ({ objects }: { objects: readonly { id: string; tiles: readonly Tile[] }[] }): boolean =>
      objects.some(({ id, tiles }) => id === 'crate' && tiles[0]?.y === 6);
    await receive(tv, 'tvView', (view) => hasMoved(view) && view.players[1]?.looking === true);
    await tv.silence(SILENCE_MS);
    expectNone(tvFrames, SHAFT_SECRETS);
    // Ola knows only the name of what is next to her.
    expectNone(seenByOla, [...textsOf(['shaft']), `"value":${at(4)}`]);
  });
});

describe('the digits', () => {
  it('found by the Handyman are only on that phone', async () => {
    const server = await startTestServer(running);
    const [ola, kuba] = await startedPlayers(server, 'handyman', 'keenEar');
    if (!ola || !kuba) throw new Error('a player is missing');
    const tv = await watchingTv(server);
    const [tvFrames, others] = [rawFrames(tv), rawFrames(kuba)];
    const ownFrames = rawFrames(ola);
    const find = async (place: number): Promise<void> => {
      inspect(ola);
      const { closeUp } = await receive(ola, 'phoneView', (view) => view.closeUp !== null);
      expect(closeUp?.digit).toEqual({ value: at(place), place, of: 4 });
    };
    walk(ola, 'nw', 'nw');
    action(ola);
    await find(4);
    walk(ola, 'ne', 'nw', 'nw', 'nw', 'nw');
    await find(2);
    walk(ola, 'sw', 'se');
    await find(3);
    walk(ola, 'ne', 'se', 'se', 'se', 'ne');
    await find(1);
    await receive(tv, 'tvView', ({ players }) => {
      const [player] = players;
      return player?.looking === true && player.tile?.x === 4 && player.tile.y === 2;
    });
    // So that this phone gets something at all.
    action(kuba);
    expect(await kuba.next()).toMatchObject({ toast: { number: 1, text: 'tryMagnifier' }, closeUp: null });

    const secrets = [...textsOf(objects.map(({ id }) => id)), '"value"', '"digit"'];
    expectNone(tvFrames, secrets);
    expectNone(others, secrets);
    for (const value of CODE) expect(ownFrames.join()).toContain(`"value":${value}`);
  });
});

describe('the skill of a napping elf', () => {
  it('opens the shaft for another player until the owner returns', async () => {
    const server = await startTestServer(running);
    const { ola, kuba } = await startedPair(server);
    action(ola);
    await ola.next();
    inspect(ola);
    expect(await ola.next()).toMatchObject({ closeUp: TOO_NARROW });
    kuba.socket.close();
    expect(await ola.next()).toMatchObject({ closeUp: IN_THE_SHAFT });
    const back = await returning(server, kuba);
    await receive(back, 'phoneView');
    expect(await ola.next()).toMatchObject({ closeUp: TOO_NARROW });
  });
});
