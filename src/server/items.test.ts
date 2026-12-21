import { afterEach, describe, expect, it } from 'vitest';
import { DOUBLE_TAP_MS } from '../shared/game/doubleTap';
import type { Direction } from '../shared/grid/direction';
import { ELF_IDS } from '../shared/lobby/elves';
import { LEVELS, type Level } from '../shared/lobby/level';
import type { Adventure } from '../shared/rooms/adventure';
import { parseRoom } from '../shared/rooms/room';
import { onOneFloor } from '../shared/rooms/testAdventure';
import type { GameServer } from './gameServer';
import {
  SILENCE_MS,
  openTv,
  rawFrames,
  readyPlayer,
  receive,
  returning,
  send,
  start,
  startedPlayers,
  watchingTv,
  withoutTime,
} from './testPlayers';
import { closeAll, startTestServer } from './testServer';
import type { TestClient } from './wsTestClient';

// Carried items over real connections: who gets what, and what nobody gets.

const running: GameServer[] = [];
afterEach(() => closeAll(running));

const text = (pl: string, en: string) => ({ pl, en });
const PARCEL = { name: text('Brązowa paczka', 'Brown parcel'), label: text('Na stół!', 'To the table!') };
const PRESENT = { name: text('Czerwony prezent', 'Red present'), label: text('Też na stół', 'Table, too') };
const OTHER = { name: text('Lekka paczka', 'Light parcel'), label: text('Pusta w środku', 'Empty inside') };
const REFUSES = text('To nie tutaj.', 'Not here.');
const FULL = text('Stół jest pełny!', 'The table is full!');

/** Elves start on the last row, the Strongman at x = 0; the items lie one step above, the table three. */
const data = {
  ...{ cols: 8, rows: 5, tileWidth: 88 },
  startTiles: Object.fromEntries(ELF_IDS.map((elf, x) => [elf, { x, y: 4 }])),
  objects: [
    {
      ...{ id: 'table', look: 'table', blocks: true, waitsFor: ['secretParcel', 'secretPresent'] },
      tiles: [
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ],
      ...{ completeFlag: 'tableFull', completeMessage: FULL, wrongMessage: REFUSES },
    },
    {
      ...{ id: 'door', look: 'door', tiles: [{ x: 3, y: 1 }], blocks: true, openWhen: 'tableFull' },
      rules: [
        {
          conditions: [{ type: 'flag', flag: 'tableFull' }],
          effects: [{ type: 'completeRoom', title: text('Koniec', 'The end') }],
        },
      ],
    },
  ],
  items: [
    { id: 'secretParcel', look: 'parcel', tile: { x: 0, y: 3 }, ...PARCEL },
    { id: 'secretPresent', look: 'present', color: 'red', tile: { x: 1, y: 3 }, ...PRESENT },
    { id: 'decoy', look: 'parcel', tile: { x: 2, y: 3 }, ...OTHER, inRoom: false },
  ],
  levels: {
    easy: { items: { secretPresent: { inRoom: false } }, table: { waitsFor: ['secretParcel'] } },
    hard: { items: { decoy: { inRoom: true } } },
  },
};
const on = (level: Level): Adventure => onOneFloor(parseRoom('depot', data, level));
const adventures = { easy: on('easy'), normal: on('normal'), hard: on('hard') };
const newServer = (): Promise<GameServer> => startTestServer(running, { adventures });

/** Steps that nothing blocks; the tv gets one view for each of them. */
async function walk(phone: TestClient, tv: TestClient, ...dirs: Direction[]): Promise<void> {
  for (const dir of dirs) {
    send(phone, { t: 'move', dir });
    await receive(tv, 'tvView');
  }
}
const act = (phone: TestClient): void => send(phone, { t: 'action' });
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** Until the hands can do the opposite. */
const pause = (): Promise<void> => wait(DOUBLE_TAP_MS + 20);
/** The tv gets its view first; now the phones have theirs, too. */
const settle = (): Promise<void> => wait(50);

const EMPTY = { carrying: null, itemHere: null, action: 'use' };
const tvParcel = { look: 'parcel', color: null, hasLabel: true };
const tvPresent = { look: 'present', color: 'red', hasLabel: true };

describe('an item in the hands of a player', () => {
  it('is told to this phone, and everybody sees on the tv where it is', async () => {
    const server = await newServer();
    const [ola, kuba] = (await startedPlayers(server, 'strongman', 'handyman')) as [TestClient, TestClient];
    const tv = await watchingTv(server);
    send(ola, { t: 'move', dir: 'ne' });
    expect(await ola.next()).toMatchObject({ ...EMPTY, itemHere: PARCEL.name, action: 'pickUp' });
    await receive(tv, 'tvView');
    act(ola);
    expect(await ola.next()).toMatchObject({ ...EMPTY, carrying: PARCEL, action: 'putDown' });
    expect((await receive(tv, 'tvView')).items).toEqual([
      { ...tvParcel, at: { elf: 'strongman' } },
      { ...tvPresent, at: { tile: { x: 1, y: 3 } } },
    ]);
    act(ola);
    await ola.silence(SILENCE_MS);
    await tv.silence(0);
    await kuba.silence(0);
  });

  it('falls when the connection is lost, and the player returns with empty hands', async () => {
    const server = await newServer();
    const [ola, kuba] = (await startedPlayers(server, 'strongman', 'handyman')) as [TestClient, TestClient];
    const tv = await watchingTv(server);
    await walk(kuba, tv, 'ne');
    act(kuba);
    await receive(tv, 'tvView');
    await walk(kuba, tv, 'ne', 'se');
    kuba.socket.close();
    const fallen = { ...tvPresent, at: { tile: { x: 2, y: 2 } } };
    expect((await receive(tv, 'tvView')).items[1]).toEqual(fallen);
    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toMatchObject({
      ...EMPTY,
      itemHere: PRESENT.name,
      action: 'pickUp',
    });
    expect((await receive(tv, 'tvView')).items[1]).toEqual(fallen);
    act(back);
    expect(await back.next()).toMatchObject({ carrying: PRESENT });
    ola.socket.close();
  });

  it('falls also when the loss was not noticed, and only those whose view changes are told', async () => {
    const server = await newServer();
    const [ola, kuba, zosia] = (await startedPlayers(server, 'strongman', 'handyman', 'tiny')) as [
      TestClient,
      TestClient,
      TestClient,
    ];
    const tv = await watchingTv(server);
    await walk(ola, tv, 'ne', 'ne');
    await walk(kuba, tv, 'ne');
    act(kuba);
    await receive(tv, 'tvView');
    // Onto the parcel, so the present has to fall on the next tile, under Ola.
    await walk(kuba, tv, 'nw');
    await settle();

    const frames = { ola: rawFrames(ola), zosia: rawFrames(zosia), tv: rawFrames(tv) };
    const back = await returning(server, kuba);
    expect(await receive(back, 'phoneView')).toMatchObject({
      ...EMPTY,
      itemHere: PARCEL.name,
      action: 'pickUp',
    });
    await back.silence(SILENCE_MS);
    expect(frames.zosia).toEqual([]);
    expect(frames.ola.map((frame) => JSON.parse(frame) as object)).toMatchObject([
      { ...EMPTY, itemHere: PRESENT.name, action: 'pickUp' },
    ]);
    expect(frames.tv.map((frame) => JSON.parse(frame) as object)).toMatchObject([
      { items: [{ at: { tile: { x: 0, y: 3 } } }, { at: { tile: { x: 0, y: 2 } } }] },
    ]);
  });
});

it('a reloaded tv shows every item where it was', async () => {
  const server = await newServer();
  const [ola, kuba] = (await startedPlayers(server, 'strongman', 'handyman')) as [TestClient, TestClient];
  const tv = await watchingTv(server);
  await walk(ola, tv, 'ne');
  act(ola);
  await receive(tv, 'tvView');
  await walk(ola, tv, 'ne');
  await walk(kuba, tv, 'ne');
  await pause();
  act(ola);
  act(kuba);
  const items = [
    { ...tvParcel, at: { object: 'table', nth: 0 } },
    { ...tvPresent, at: { elf: 'handyman' } },
  ];
  await receive(tv, 'tvView');
  const last = await receive(tv, 'tvView');
  expect(last.items).toEqual(items);
  tv.socket.close();
  expect(withoutTime(await receive(await openTv(server), 'tvView'))).toEqual(withoutTime(last));
});

describe('everything that is sent in a whole game with items', () => {
  it.each(LEVELS)(
    'has a label only for the phone that carries the item, and no solution: %s',
    async (level) => {
      const server = await newServer();
      const ola = await readyPlayer(server, 'Ola', 'strongman');
      const kuba = await readyPlayer(server, 'Kuba', 'handyman');
      const tv = await openTv(server);
      const clients = { tv: rawFrames(tv), ola: rawFrames(ola), kuba: rawFrames(kuba) };
      type Client = keyof typeof clients;
      const seen = { tv: 0, ola: 0, kuba: 0 };
      const all = [PARCEL, PRESENT, OTHER];
      /** What has come since the last call: exactly the phones in `carriers` have got the label of their item. */
      const check = async (carriers: Partial<Record<Client, (typeof all)[number]>>): Promise<void> => {
        await settle();
        for (const client of ['tv', 'ola', 'kuba'] as const) {
          const frames = clients[client].slice(seen[client]);
          seen[client] = clients[client].length;
          const labels = all.filter(({ label }) => frames.some((frame) => frame.includes(label.pl)));
          expect(labels, client).toEqual(client in carriers ? [carriers[client]] : []);
        }
      };
      /** The press changes the picture on the tv. */
      const press = async (phone: TestClient): Promise<void> => {
        await pause();
        act(phone);
        await receive(tv, 'tvView');
      };

      send(ola, { t: 'chooseLevel', level });
      await receive(ola, 'phoneView', (view) => view.level === level);
      start(ola);
      await receive(tv, 'tvView');
      await walk(ola, tv, 'ne');
      await check({});
      await press(ola);
      await check({ ola: PARCEL });
      await walk(ola, tv, 'ne');
      await press(ola);
      await check({});

      if (level === 'hard') {
        await walk(kuba, tv, 'se', 'ne');
        await check({});
        await press(kuba);
        await check({ kuba: OTHER });
        // Over the present to the table, which refuses the parcel.
        await walk(kuba, tv, 'nw', 'ne');
        await pause();
        act(kuba);
        await receive(
          kuba,
          'phoneView',
          ({ toast }) => JSON.stringify(toast?.text) === JSON.stringify(REFUSES),
        );
        await walk(kuba, tv, 'se');
        await check({ kuba: OTHER });
        await press(kuba);
        await check({});
        await walk(kuba, tv, 'sw');
        await walk(kuba, tv, 'nw');
      } else if (level === 'normal') {
        await walk(kuba, tv, 'ne');
      } else {
        await walk(kuba, tv, 'ne', 'ne');
      }
      if (level !== 'easy') {
        await press(kuba);
        await check({ kuba: PRESENT });
        await walk(kuba, tv, 'ne');
        await press(kuba);
        await check({});
      }
      await walk(kuba, tv, 'se', 'se');
      act(kuba);
      await receive(tv, 'tvView', ({ scene }) => scene === 'roomDone');

      const sent = Object.values(clients).flat();
      for (const secret of ['secret', 'decoy', 'waitsFor', 'tableFull', 'complete', 'wrong', 'inRoom']) {
        expect(sent.filter((frame) => frame.toLowerCase().includes(secret.toLowerCase()))).toEqual([]);
      }
      // Names are only for the phones.
      const named = (client: Client): boolean =>
        clients[client].some((frame) => all.some(({ name }) => frame.includes(name.pl)));
      expect([named('ola'), named('tv')]).toEqual([true, false]);
      expect(clients.tv.some((frame) => frame.includes('"hasLabel":true'))).toBe(true);
    },
    15_000,
  );
});
