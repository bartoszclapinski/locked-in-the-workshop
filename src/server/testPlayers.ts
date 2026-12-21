import { expect } from 'vitest';
import { DOUBLE_TAP_MS } from '../shared/game/doubleTap';
import type { Tile } from '../shared/grid/tile';
import type { ElfId } from '../shared/lobby/elves';
import type { ServerMessage } from '../shared/protocol';
import type { GameServer } from './gameServer';
import { connect, type TestClient } from './wsTestClient';

// Players for tests over a real WebSocket: from a connected phone to a started game.

/** Long enough for a loopback message that should not come. */
export const SILENCE_MS = 150;

/** A `tvView` is a room; `receiveMap` reads the map. */
type Message<T extends ServerMessage['t']> = Exclude<Extract<ServerMessage, { t: T }>, { scene: 'map' }>;
type MapMessage = Extract<ServerMessage, { scene: 'map' }>;

export const ROOM = {
  ...{ id: 'packing-room-v1', cols: 8, rows: 7, tileWidth: 96 },
  ...{ number: 1, name: { pl: 'Pakowalnia', en: 'Packing Room' } },
};
export const START_TILES: Record<ElfId, Tile> = {
  strongman: { x: 4, y: 4 },
  handyman: { x: 6, y: 4 },
  tiny: { x: 5, y: 5 },
  uvTorch: { x: 1, y: 3 },
  runeReader: { x: 1, y: 1 },
  keenEar: { x: 6, y: 1 },
};

/** The objects of the room as the TV gets them. */
export const FURNITURE = [
  { id: 'tree', look: 'tree', tiles: [{ x: 0, y: 0 }], open: false },
  {
    ...{ id: 'conveyor', look: 'conveyor', decor: 'presents' },
    ...{ tiles: [1, 2, 3, 4].map((x) => ({ x, y: 0 })), open: false },
  },
  {
    id: 'table',
    look: 'table',
    decor: 'noteAndCandle',
    tiles: [5, 6].map((x) => ({ x, y: 2 })),
    open: false,
  },
  { id: 'runeBoard', look: 'runeBoard', tiles: [2, 3].map((y) => ({ x: 0, y })), open: false },
  { id: 'present', look: 'present', tiles: [{ x: 2, y: 4 }], open: false },
  { id: 'shaft', look: 'shaft', tiles: [{ x: 4, y: 5 }], open: false },
  { id: 'safe', look: 'safe', tiles: [{ x: 7, y: 0 }], open: false },
  { id: 'door', look: 'door', tiles: [5, 6].map((x) => ({ x, y: 0 })), open: false },
  { id: 'crate', look: 'crate', tiles: [{ x: 4, y: 5 }], open: false },
];

const isMap = (msg: ServerMessage): msg is MapMessage => msg.t === 'tvView' && msg.scene === 'map';

/** Skips messages until one of type `t` fits, and every map; fails after `timeoutMs`, or after 1 second. */
export async function receive<T extends ServerMessage['t']>(
  client: TestClient,
  t: T,
  fits: (msg: Message<T>) => boolean = () => true,
  timeoutMs?: number,
): Promise<Message<T>> {
  return (await client.until(
    (msg) => msg.t === t && !isMap(msg) && fits(msg as Message<T>),
    timeoutMs,
  )) as Message<T>;
}

/** Skips messages until the map of the factory comes; fails after 1 second. */
export async function receiveMap(client: TestClient): Promise<MapMessage> {
  return (await client.until(isMap)) as MapMessage;
}

interface Press {
  at: number;
  isAnswered: boolean;
}

/** When each phone pressed Action last, or when the server answered it: a busy server may read the press late. */
const lastPress = new WeakMap<TestClient, Press>();

function notePress(phone: TestClient): void {
  const isFirst = !lastPress.has(phone);
  lastPress.set(phone, { at: performance.now(), isAnswered: false });
  if (!isFirst) return;
  // One listener for all presses: an Action that changes no view gets no answer, so listeners of their own would add up.
  phone.socket.on('message', () => {
    if (lastPress.get(phone)?.isAnswered === false) {
      lastPress.set(phone, { at: performance.now(), isAnswered: true });
    }
  });
}

export function send(phone: TestClient, fields: object): void {
  if ('t' in fields && fields.t === 'action') notePress(phone);
  phone.socket.send(JSON.stringify({ v: 0, ...fields }));
}

/** Action after the pause of a deliberate press: the server ignores a second one of the same player that is too early. */
export async function pressAction(phone: TestClient): Promise<void> {
  const missing = (lastPress.get(phone)?.at ?? -Infinity) + DOUBLE_TAP_MS + 20 - performance.now();
  if (missing > 0) await new Promise((resolve) => setTimeout(resolve, missing));
  send(phone, { t: 'action' });
}

export const choose = (phone: TestClient, elf: string): void => send(phone, { t: 'chooseElf', elf });
export const ready = (phone: TestClient, value = true): void => send(phone, { t: 'ready', ready: value });
export const start = (phone: TestClient): void => send(phone, { t: 'start' });
export const joinRoom = (phone: TestClient, name: string): void =>
  send(phone, { t: 'join', room: 'MROZ', name });

export const openPhone = (server: GameServer): Promise<TestClient> => connect(server.port, '/ws?role=phone');
export const openTv = (server: GameServer): Promise<TestClient> => connect(server.port, '/ws?role=tv');

const tokens = new WeakMap<TestClient, string>();

export async function joined(server: GameServer, name: string): Promise<TestClient> {
  const phone = await openPhone(server);
  joinRoom(phone, name);
  const welcome = await phone.next();
  expect(welcome).toMatchObject({ t: 'welcome', name });
  if (welcome.t === 'welcome') tokens.set(phone, welcome.sessionToken);
  return phone;
}

/** The secret of a phone from `joined`, `readyPlayer` or `startedPair`. */
export function tokenOf(phone: TestClient): string {
  const token = tokens.get(phone);
  if (token === undefined) throw new Error('this phone has not joined');
  return token;
}

/** Asks for a seat like a page that was just loaded: with the token and without a name. */
export const joinWithToken = (phone: TestClient, sessionToken: unknown, room = 'MROZ'): void =>
  send(phone, { t: 'join', room, name: '', sessionToken });

/** A new connection that has asked for the seat of `lost`; its first message is not read yet. */
export async function returning(server: GameServer, lost: TestClient): Promise<TestClient> {
  const phone = await openPhone(server);
  joinWithToken(phone, tokenOf(lost));
  tokens.set(phone, tokenOf(lost));
  return phone;
}

/** Joined, with the elf, and ready. */
export async function readyPlayer(server: GameServer, name: string, elf: string): Promise<TestClient> {
  const phone = await joined(server, name);
  choose(phone, elf);
  ready(phone);
  await receive(phone, 'phoneView', (view) => view.screen === 'lobby');
  return phone;
}

const NAMES = ['Ola', 'Kuba', 'Zosia', 'Staś', 'Hania', 'Tomek'];

/** One player for every elf, in this order, after Start. */
export async function startedPlayers(server: GameServer, ...elves: ElfId[]): Promise<TestClient[]> {
  const phones: TestClient[] = [];
  for (const [i, elf] of elves.entries()) phones.push(await readyPlayer(server, NAMES[i] ?? elf, elf));
  const [host] = phones;
  if (!host) throw new Error('no players');
  start(host);
  for (const phone of phones) await receive(phone, 'phoneView', (view) => view.screen === 'pad');
  return phones;
}

export async function startedPair(server: GameServer): Promise<{ ola: TestClient; kuba: TestClient }> {
  const [ola, kuba] = await startedPlayers(server, 'strongman', 'tiny');
  if (!ola || !kuba) throw new Error('a player is missing');
  return { ola, kuba };
}

/** A TV that has already read what it gets on connect. */
export async function watchingTv(server: GameServer): Promise<TestClient> {
  const tv = await openTv(server);
  await tv.next();
  return tv;
}

/**
 * Everything this client gets from now on, as it came, except the time of the TV, which is always 0 here: its digits
 * could match a secret code by chance. Every test that searches frames for a secret must read them here.
 */
export function rawFrames(client: TestClient): string[] {
  const frames: string[] = [];
  client.socket.on('message', (data) =>
    frames.push(String(data).replace(/"elapsedMs":\d+/g, '"elapsedMs":0')),
  );
  return frames;
}

/** For views of different moments: checks that the time since the opening is a whole number from 0, and leaves it out. */
export function withoutTime<V extends object>(view: V): Omit<V, 'elapsedMs'> {
  const { elapsedMs, ...rest } = view as V & { elapsedMs?: unknown };
  if (elapsedMs !== undefined) expect(Number.isInteger(elapsedMs) && (elapsedMs as number) >= 0).toBe(true);
  return rest;
}
