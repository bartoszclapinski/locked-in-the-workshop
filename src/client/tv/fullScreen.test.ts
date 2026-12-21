import { describe, expect, it } from 'vitest';
import { needsReminder, watchFullScreen } from './fullScreen';

describe('needsReminder', () => {
  it.each(['localhost', '127.0.0.1'])('on the laptop itself (%s) until full screen', (hostname) => {
    expect(needsReminder(hostname, false)).toBe(true);
    expect(needsReminder(hostname, true)).toBe(false);
  });

  it('never on another device, which has no F11 key', () => {
    expect(needsReminder('192.168.1.20', false)).toBe(false);
    expect(needsReminder('192.168.1.20', true)).toBe(false);
  });
});

describe('watchFullScreen', () => {
  /** The answer of a browser that the test can change. */
  class FakeQuery extends EventTarget {
    matches = false;

    change(matches: boolean): void {
      this.matches = matches;
      this.dispatchEvent(new Event('change'));
    }
  }

  it('tells at once and after every change', () => {
    const query = new FakeQuery();
    const told: boolean[] = [];
    watchFullScreen('localhost', query, (needed) => told.push(needed));
    expect(told).toEqual([true]);
    query.change(true);
    query.change(false);
    expect(told).toEqual([true, false, true]);
  });

  it('needs nothing in a page that opens in full screen', () => {
    const query = new FakeQuery();
    query.matches = true;
    const told: boolean[] = [];
    watchFullScreen('localhost', query, (needed) => told.push(needed));
    expect(told).toEqual([false]);
  });
});
