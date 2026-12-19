import { describe, expect, it } from 'vitest';
import { watchNetwork } from './networkEvents';

class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
  become(state: DocumentVisibilityState): void {
    this.visibilityState = state;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

function watched() {
  const page = { window: new EventTarget(), document: new FakeDocument() };
  const calls: string[] = [];
  watchNetwork(page, { gone: () => calls.push('gone'), back: () => calls.push('back') });
  return { ...page, calls };
}

describe('watchNetwork', () => {
  it('reports the network that is gone and back', () => {
    const { window, calls } = watched();
    expect(calls).toEqual([]);
    window.dispatchEvent(new Event('offline'));
    expect(calls).toEqual(['gone']);
    window.dispatchEvent(new Event('online'));
    expect(calls).toEqual(['gone', 'back']);
  });

  it('treats a page that is visible again as a new chance, and a hidden one as nothing', () => {
    const { document, calls } = watched();
    document.become('hidden');
    expect(calls).toEqual([]);
    document.become('visible');
    expect(calls).toEqual(['back']);
  });
});
