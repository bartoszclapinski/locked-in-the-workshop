import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Toast } from '../../shared/game/gameState';
import type { CloseUpView } from '../../shared/game/phoneView';
import type { ServerToPhoneMessage } from '../../shared/protocol';
import type { SocketLike } from '../common/connection';
import type { PhoneModel } from './phoneModel';
import { createPhoneSession, type PhoneSession } from './phoneSession';

class FakeSocket implements SocketLike {
  readyState = 0;
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(): void {
    this.readyState = 3;
    this.onclose?.();
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.();
  }
  receive(msg: ServerToPhoneMessage): void {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
}

let sockets: FakeSocket[];
let model: PhoneModel;
let session: PhoneSession;
const last = (): FakeSocket => sockets[sockets.length - 1] as FakeSocket;

const text = { pl: 'Zamknięte.', en: 'Locked.' };
/** The view of the pad with the last message as the server has it. */
const receiveView = (
  toast: Toast | null,
  closeUp: CloseUpView | null = null,
  screen: 'pad' | 'done' = 'pad',
  film = false,
): void =>
  last().receive({
    v: 0,
    t: 'phoneView',
    screen,
    elf: 'tiny',
    takenElves: [],
    isHost: true,
    hostName: 'Ola',
    canStart: false,
    waitingFor: [],
    level: 'normal',
    nearby: null,
    closeUp,
    plate: null,
    carrying: null,
    itemHere: null,
    action: 'use',
    hasNextRoom: screen === 'done' && !film,
    toast,
    ...(film ? { film } : {}),
  });
const welcome = (): void =>
  last().receive({ v: 0, t: 'welcome', playerId: 'p1', name: 'Ola', sessionToken: 'abc' });

beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  session = createPhoneSession({
    url: 'ws://host/ws?role=phone',
    createSocket: () => {
      sockets.push(new FakeSocket());
      return last();
    },
    search: '?room=MROZ',
    seats: { read: () => null, save: () => {}, isWithAnotherPage: () => false, forget: () => {} },
    onChange: (next) => {
      model = next;
    },
  });
  last().open();
  session.typeName('Ola');
  session.submit();
  welcome();
  receiveView(null);
});
afterEach(() => vi.useRealTimers());

describe('a message on the phone', () => {
  it('disappears after 4 seconds', () => {
    receiveView({ number: 1, text });
    vi.advanceTimersByTime(3999);
    expect(model.toast).toEqual({ number: 1, text });
    vi.advanceTimersByTime(1);
    expect(model.toast).toBeNull();
  });

  it('that comes again at 3 seconds has its own 4 seconds, also with the same text', () => {
    receiveView({ number: 1, text });
    vi.advanceTimersByTime(3000);
    receiveView({ number: 2, text });
    vi.advanceTimersByTime(3999);
    expect(model.toast).toEqual({ number: 2, text });
    vi.advanceTimersByTime(1);
    expect(model.toast).toBeNull();
  });

  it('does not stay longer and does not come back when the lobby changes', () => {
    receiveView({ number: 1, text });
    vi.advanceTimersByTime(3000);
    receiveView({ number: 1, text });
    expect(model.toast).not.toBeNull();
    vi.advanceTimersByTime(1000);
    expect(model.toast).toBeNull();
    vi.advanceTimersByTime(1000);
    receiveView({ number: 1, text });
    expect(model.toast).toBeNull();
  });

  it('of the next room has its whole 4 seconds, also with the number of the last one before it', () => {
    receiveView({ number: 1, text });
    vi.advanceTimersByTime(3000);
    receiveView(null, null, 'done');
    session.nextRoom();
    expect(last().sent.at(-1)).toEqual({ v: 0, t: 'nextRoom' });
    receiveView(null);
    receiveView({ number: 1, text });
    vi.advanceTimersByTime(3999);
    expect(model.toast).toEqual({ number: 1, text });
    vi.advanceTimersByTime(1);
    expect(model.toast).toBeNull();
  });

  it('leaves no timer after close', () => {
    receiveView({ number: 1, text });
    session.close();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the film after the last room', () => {
  /** The end of the last room, for the host. */
  const receiveEnd = (): void => receiveView(null, null, 'done', true);

  it('hides the button for 26 seconds', () => {
    receiveEnd();
    vi.advanceTimersByTime(25_999);
    expect(model.filmPlaying).toBe(true);
    vi.advanceTimersByTime(1);
    expect(model.filmPlaying).toBe(false);
    receiveEnd();
    expect(model.filmPlaying).toBe(false);
  });

  it('does not last longer when the view comes again or the connection is lost', () => {
    receiveEnd();
    vi.advanceTimersByTime(10_000);
    receiveEnd();
    last().close();
    vi.advanceTimersByTime(5000);
    last().open();
    welcome();
    receiveEnd();
    vi.advanceTimersByTime(10_999);
    expect(model.filmPlaying).toBe(true);
    vi.advanceTimersByTime(1);
    expect(model.filmPlaying).toBe(false);
  });

  it('ends with the lobby, without a timer, and the next one has its whole time', () => {
    receiveEnd();
    vi.advanceTimersByTime(10_000);
    receiveView(null);
    expect(model.filmPlaying).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    receiveEnd();
    vi.advanceTimersByTime(25_999);
    expect(model.filmPlaying).toBe(true);
  });

  it('leaves no timer after close', () => {
    receiveEnd();
    session.close();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('Action', () => {
  it('is sent once for every press', () => {
    const before = last().sent.length;
    session.pressAction();
    session.pressAction();
    expect(last().sent.slice(before)).toEqual([
      { v: 0, t: 'action' },
      { v: 0, t: 'action' },
    ]);
  });

  it('pressed without a connection is not sent after it returns', () => {
    last().close();
    session.pressAction();
    vi.advanceTimersByTime(10_000);
    expect(sockets.length).toBeGreaterThan(1);
    last().open();
    session.pressAction();
    welcome();
    receiveView(null);
    expect(sockets.flatMap(({ sent }) => sent)).not.toContainEqual({ v: 0, t: 'action' });
  });
});

describe('the Magnifier', () => {
  const closeUp = { look: 'safe', open: false, title: text, lines: [{ text, crossedOut: false }] } as const;
  const receiveCloseUp = (): void =>
    receiveView(null, { ...closeUp, digit: null, helper: null, keypad: null });

  it('opens and closes by what the server has shown', () => {
    const before = last().sent.length;
    session.closeCloseUp();
    session.pressMagnifier();
    receiveCloseUp();
    session.pressMagnifier();
    session.closeCloseUp();
    expect(last().sent.slice(before)).toEqual([
      { v: 0, t: 'inspect' },
      { v: 0, t: 'closePanel' },
      { v: 0, t: 'closePanel' },
    ]);
  });

  it('pressed without a connection is not sent after it returns', () => {
    receiveCloseUp();
    last().close();
    session.pressMagnifier();
    session.closeCloseUp();
    vi.advanceTimersByTime(10_000);
    expect(sockets.length).toBeGreaterThan(1);
    last().open();
    session.pressMagnifier();
    session.closeCloseUp();
    welcome();
    receiveView(null);
    const types = sockets.flatMap(({ sent }) => sent as { t: string }[]).map(({ t }) => t);
    expect(types).not.toContain('inspect');
    expect(types).not.toContain('closePanel');
  });
});

describe('the keypad', () => {
  const keypad = { length: 2, wrongCodes: 0 };
  const lines = [{ text, crossedOut: false }];
  const closeUp = { look: 'safe', open: false, title: text, lines, digit: null, helper: null } as const;
  const typeCode = (): void => {
    for (const key of ['0', '7', 'ok'] as const) session.pressKey(key);
  };
  const codes = (): unknown[] =>
    sockets.flatMap(({ sent }) => sent as { t: string }[]).filter(({ t }) => t === 'keypad');

  it('sends the digits with OK', () => {
    receiveView(null, { ...closeUp, keypad });
    typeCode();
    expect(codes()).toEqual([{ v: 0, t: 'keypad', digits: '07' }]);
  });

  it('used without a connection sends nothing after it returns', () => {
    receiveView(null, { ...closeUp, keypad });
    session.pressKey('0');
    session.pressKey('7');
    expect(model.entry.digits).toBe('07');
    last().close();
    session.pressKey('ok');
    typeCode();
    vi.advanceTimersByTime(10_000);
    expect(sockets.length).toBeGreaterThan(1);
    last().open();
    typeCode();
    welcome();
    receiveView(null);
    typeCode();
    expect(codes()).toEqual([]);
  });
});

describe('the choice of a game', () => {
  it('is sent at every tap, and not at all without a connection, also not later', () => {
    const choices = (): unknown[] => sockets.flatMap(({ sent }) => sent).filter(isChoice);
    const isChoice = (msg: unknown): boolean => (msg as { t: string }).t === 'chooseGame';
    session.chooseGame(false);
    session.chooseGame(false);
    expect(choices()).toEqual(Array(2).fill({ v: 0, t: 'chooseGame', playOn: false }));
    last().close();
    session.chooseGame(true);
    vi.advanceTimersByTime(10_000);
    last().open();
    expect(sockets.length).toBeGreaterThan(1);
    expect(choices()).toHaveLength(2);
  });
});

describe('a held arrow', () => {
  const moves = (): unknown[] =>
    sockets.flatMap(({ sent }) => sent as { t: string }[]).filter(({ t }) => t === 'move');
  const sentTypes = (): string[] => sockets.flatMap(({ sent }) => sent as { t: string }[]).map(({ t }) => t);
  const step = { v: 0, t: 'move', dir: 'ne' };
  /** A new socket, the seat again and the pad on the screen. */
  const comeBack = (): void => {
    vi.advanceTimersByTime(10_000);
    last().open();
    welcome();
    receiveView(null);
  };
  /** Nothing more is sent, also after the pad comes back. */
  const expectEnded = (count: number): void => {
    vi.advanceTimersByTime(5000);
    expect(moves()).toHaveLength(count);
  };

  it('sends a step at once, after 400 ms and every 250 ms, until its own release', () => {
    session.pressArrow('ne', 'pointer 1');
    expect(moves()).toEqual([step]);
    vi.advanceTimersByTime(650);
    expect(moves()).toEqual([step, step, step]);
    session.releaseArrow('pointer 2');
    vi.advanceTimersByTime(250);
    expect(moves()).toHaveLength(4);
    session.releaseArrow('pointer 1');
    expectEnded(4);
  });

  it('keeps trying when the server shows no change', () => {
    session.pressArrow('ne', 'pointer 1');
    vi.advanceTimersByTime(400);
    receiveView(null);
    vi.advanceTimersByTime(750);
    expect(moves()).toHaveLength(5);
  });

  it('ends when the socket closes', () => {
    session.pressArrow('ne', 'pointer 1');
    last().close();
    comeBack();
    expectEnded(1);
  });

  it('ends when the network is gone', () => {
    session.pressArrow('ne', 'pointer 1');
    session.networkGone();
    comeBack();
    expectEnded(1);
  });

  it('ends when the socket is renewed', () => {
    session.pressArrow('ne', 'pointer 1');
    session.networkBack();
    last().open();
    welcome();
    receiveView(null);
    expectEnded(1);
  });

  it('ends when the keypad opens', () => {
    const lines = [{ text, crossedOut: false }];
    const keypad = { length: 2, wrongCodes: 0 };
    session.pressArrow('ne', 'pointer 1');
    receiveView(null, { look: 'safe', open: false, title: text, lines, digit: null, helper: null, keypad });
    receiveView(null);
    expectEnded(1);
  });

  it('ends at the end of the room', () => {
    session.pressArrow('ne', 'pointer 1');
    receiveView(null, null, 'done');
    receiveView(null);
    expectEnded(1);
  });

  it('ends when another page takes the seat', () => {
    session.pressArrow('ne', 'pointer 1');
    last().receive({ v: 0, t: 'error', code: 'replaced', message: 'replaced' });
    session.playHere();
    welcome();
    receiveView(null);
    expectEnded(1);
  });

  it('ends when the page is left', () => {
    session.pressArrow('ne', 'pointer 1');
    session.stopWalk();
    expectEnded(1);
  });

  it('ends at Action, which is sent after the last step', () => {
    session.pressArrow('ne', 'pointer 1');
    vi.advanceTimersByTime(400);
    session.pressAction();
    expectEnded(2);
    expect(sentTypes().slice(-3)).toEqual(['move', 'move', 'action']);
  });

  it('ends at the Magnifier, which is sent after the last step', () => {
    session.pressArrow('ne', 'pointer 1');
    vi.advanceTimersByTime(400);
    session.pressMagnifier();
    expectEnded(2);
    expect(sentTypes().slice(-3)).toEqual(['move', 'move', 'inspect']);
  });

  it('ends at a single step, which is one step', () => {
    session.pressArrow('ne', 'pointer 1');
    session.move('sw');
    expectEnded(2);
    expect(moves().at(-1)).toEqual({ v: 0, t: 'move', dir: 'sw' });
  });

  it('ends when the session closes, without a timer', () => {
    session.pressArrow('ne', 'pointer 1');
    session.close();
    expect(vi.getTimerCount()).toBe(0);
    expect(moves()).toHaveLength(1);
  });
});

describe('the vibration', () => {
  const vibrate = vi.fn();
  /** A second page of the same phone, with a vibration this time. */
  function vibrating(withVibration = true): void {
    vibrate.mockClear();
    createPhoneSession({
      url: 'ws://host/ws?role=phone',
      createSocket: () => {
        sockets.push(new FakeSocket());
        return last();
      },
      search: '?room=MROZ',
      seats: { read: () => null, save: () => {}, isWithAnotherPage: () => false, forget: () => {} },
      onChange: (next) => {
        model = next;
      },
      ...(withVibration ? { vibrate } : {}),
    });
    last().open();
  }

  it('buzzes once for 50 ms when a new message comes, but not for the first view after welcome', () => {
    vibrating();
    welcome();
    receiveView({ number: 1, text });
    expect(vibrate).not.toHaveBeenCalled();
    receiveView({ number: 2, text });
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(50);
  });

  it('buzzes at most once in 300 ms', () => {
    vibrating();
    welcome();
    receiveView(null);
    receiveView({ number: 1, text });
    vi.advanceTimersByTime(299);
    receiveView({ number: 2, text });
    expect(vibrate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    receiveView({ number: 3, text });
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it('throws nothing without a vibration', () => {
    vibrating(false);
    welcome();
    receiveView(null);
    expect(() => receiveView({ number: 1, text })).not.toThrow();
    expect(model.toast).toEqual({ number: 1, text });
  });
});
