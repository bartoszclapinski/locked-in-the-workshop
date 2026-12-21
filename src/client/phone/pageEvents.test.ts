import { describe, expect, it } from 'vitest';
import { watchLeaving } from './pageEvents';

class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
  become(state: DocumentVisibilityState): void {
    this.visibilityState = state;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

function watched() {
  const page = { window: new EventTarget(), document: new FakeDocument() };
  let left = 0;
  watchLeaving(page, () => (left += 1));
  return { ...page, left: () => left };
}

describe('watchLeaving', () => {
  it('reports a window that loses the focus', () => {
    const { window, left } = watched();
    window.dispatchEvent(new Event('blur'));
    expect(left()).toBe(1);
  });

  it('reports a page that is hidden', () => {
    const { document, left } = watched();
    document.become('hidden');
    expect(left()).toBe(1);
  });

  it('does not report a page that comes back or the network', () => {
    const { window, document, left } = watched();
    document.become('visible');
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('online'));
    expect(left()).toBe(0);
  });
});
