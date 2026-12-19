import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerMessage } from '../../shared/protocol';
import { createConnection, type ConnectionStatus, type SocketLike } from './connection';

class FakeSocket implements SocketLike {
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor(readonly url: string) {}
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.serverClose();
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.();
  }
  serverClose(): void {
    this.readyState = 3;
    this.onclose?.();
  }
  receive(data: unknown): void {
    this.onmessage?.({ data });
  }
}

let sockets: FakeSocket[];
let statuses: ConnectionStatus[];
let messages: ServerMessage[];

function start() {
  return createConnection({
    url: 'ws://host/ws?role=phone',
    createSocket: (url) => {
      const socket = new FakeSocket(url);
      sockets.push(socket);
      return socket;
    },
    onStatus: (status) => statuses.push(status),
    onMessage: (msg) => messages.push(msg),
  });
}

const last = () => sockets[sockets.length - 1] as FakeSocket;

beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  statuses = [];
  messages = [];
});
afterEach(() => vi.useRealTimers());

describe('createConnection', () => {
  it('starts connecting and becomes connected on open', () => {
    start();
    expect(statuses).toEqual(['connecting']);
    expect(last().url).toBe('ws://host/ws?role=phone');
    last().open();
    expect(statuses).toEqual(['connecting', 'connected']);
  });

  it('reports disconnected at once and retries with backoff while staying disconnected', () => {
    start();
    last().open();
    last().serverClose();
    expect(statuses.at(-1)).toBe('disconnected');

    for (const delay of [500, 1000, 2000, 3000, 3000]) {
      const count = sockets.length;
      vi.advanceTimersByTime(delay - 1);
      expect(sockets).toHaveLength(count);
      vi.advanceTimersByTime(1);
      expect(sockets).toHaveLength(count + 1);
      last().serverClose();
    }
    expect(statuses).toEqual(['connecting', 'connected', 'disconnected']);
  });

  it('resets the backoff after a successful reconnect', () => {
    start();
    last().serverClose();
    vi.advanceTimersByTime(500);
    last().serverClose();
    vi.advanceTimersByTime(1000);
    last().open();
    expect(statuses.at(-1)).toBe('connected');
    last().serverClose();
    const count = sockets.length;
    vi.advanceTimersByTime(500);
    expect(sockets).toHaveLength(count + 1);
  });

  it('passes valid messages on and drops invalid ones', () => {
    start();
    last().open();
    last().receive('{"v":0,"t":"welcome","playerId":"p1","name":"Ola","sessionToken":"abc"}');
    last().receive('garbage');
    last().receive(new ArrayBuffer(2));
    expect(messages).toEqual([{ v: 0, t: 'welcome', playerId: 'p1', name: 'Ola', sessionToken: 'abc' }]);
  });

  it('sends only while connected', () => {
    const connection = start();
    const join = { v: 0, t: 'join', room: 'MROZ', name: 'Ola' } as const;
    expect(connection.send(join)).toBe(false);
    last().open();
    expect(connection.send(join)).toBe(true);
    expect(last().sent).toEqual(['{"v":0,"t":"join","room":"MROZ","name":"Ola"}']);
  });

  it('stops retrying after close()', () => {
    const connection = start();
    last().open();
    connection.close();
    const count = sockets.length;
    vi.advanceTimersByTime(10_000);
    expect(sockets).toHaveLength(count);
  });
});

const WELCOME = '{"v":0,"t":"welcome","playerId":"p1","name":"Ola","sessionToken":"abc"}';

describe('renew', () => {
  it('opens a new socket at once and goes through disconnected', () => {
    const connection = start();
    last().open();
    const old = last();
    connection.renew();
    expect(old.readyState).toBe(3);
    expect(sockets).toHaveLength(2);
    expect(statuses).toEqual(['connecting', 'connected', 'disconnected']);
    last().open();
    expect(statuses.at(-1)).toBe('connected');
    vi.advanceTimersByTime(10_000);
    expect(sockets).toHaveLength(2);
  });

  it('does not wait for the backoff and starts it from the beginning', () => {
    const connection = start();
    last().serverClose();
    vi.advanceTimersByTime(500);
    last().serverClose();
    connection.renew();
    expect(sockets).toHaveLength(3);
    vi.advanceTimersByTime(10_000);
    expect(sockets).toHaveLength(3);
    last().serverClose();
    vi.advanceTimersByTime(500);
    expect(sockets).toHaveLength(4);
  });

  it('ignores everything that comes late from the old socket', () => {
    const connection = start();
    const old = last();
    old.open();
    connection.renew();
    last().open();
    const before = [...statuses];
    old.receive(WELCOME);
    old.serverClose();
    old.open();
    vi.advanceTimersByTime(10_000);
    expect(messages).toEqual([]);
    expect(statuses).toEqual(before);
    expect(sockets).toHaveLength(2);
  });
});

describe('drop', () => {
  it('reports disconnected at once and tries again with the usual backoff', () => {
    const connection = start();
    const old = last();
    old.open();
    connection.drop();
    expect(statuses.at(-1)).toBe('disconnected');
    expect(connection.send({ v: 0, t: 'start' })).toBe(false);
    old.receive(WELCOME);
    expect(messages).toEqual([]);
    for (const delay of [500, 1000, 2000]) {
      const count = sockets.length;
      vi.advanceTimersByTime(delay - 1);
      expect(sockets).toHaveLength(count);
      vi.advanceTimersByTime(1);
      expect(sockets).toHaveLength(count + 1);
      last().serverClose();
    }
  });

  it('twice still leaves one attempt', () => {
    const connection = start();
    last().open();
    connection.drop();
    connection.drop();
    vi.advanceTimersByTime(500);
    expect(sockets).toHaveLength(2);
  });
});

it('drop and renew do nothing after close()', () => {
  const connection = start();
  last().open();
  connection.close();
  const before = [...statuses];
  connection.drop();
  connection.renew();
  vi.advanceTimersByTime(10_000);
  expect(sockets).toHaveLength(1);
  expect(statuses).toEqual(before);
});
