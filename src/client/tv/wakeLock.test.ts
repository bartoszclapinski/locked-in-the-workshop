import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepScreenOn } from './wakeLock';

class FakePage extends EventTarget {
  constructor(public visibilityState: DocumentVisibilityState) {
    super();
  }

  become(state: DocumentVisibilityState): void {
    this.visibilityState = state;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

const granted = () => ({ request: vi.fn(() => Promise.resolve({} as WakeLockSentinel)) });

describe('keepScreenOn', () => {
  it('asks once for a visible page, and again when it is seen again', () => {
    const page = new FakePage('visible');
    const wakeLock = granted();
    keepScreenOn(wakeLock, page);
    expect(wakeLock.request.mock.calls).toEqual([['screen']]);
    page.become('hidden');
    expect(wakeLock.request).toHaveBeenCalledTimes(1);
    page.become('visible');
    expect(wakeLock.request).toHaveBeenCalledTimes(2);
  });

  it('waits until a page that opens hidden is seen', () => {
    const page = new FakePage('hidden');
    const wakeLock = granted();
    keepScreenOn(wakeLock, page);
    expect(wakeLock.request).not.toHaveBeenCalled();
    page.become('visible');
    expect(wakeLock.request).toHaveBeenCalledTimes(1);
  });

  describe('changes nothing', () => {
    const unhandled = vi.fn();
    beforeEach(() => {
      unhandled.mockClear();
      process.on('unhandledRejection', unhandled);
    });
    afterEach(() => void process.off('unhandledRejection', unhandled));
    /** Node reports a rejection that nobody has caught after the microtasks. */
    const aMoment = () => new Promise((resolve) => setTimeout(resolve, 20));

    it('in a browser that cannot do it', () => {
      const page = new FakePage('visible');
      expect(() => {
        keepScreenOn(undefined, page);
        page.become('hidden');
        page.become('visible');
      }).not.toThrow();
    });

    it('in a browser that refuses every time', async () => {
      const page = new FakePage('visible');
      const request = vi.fn(() => Promise.reject(new DOMException('no', 'NotAllowedError')));
      keepScreenOn({ request }, page);
      page.become('hidden');
      page.become('visible');
      await aMoment();
      expect(request).toHaveBeenCalledTimes(2);
      expect(unhandled).not.toHaveBeenCalled();
    });
  });
});
