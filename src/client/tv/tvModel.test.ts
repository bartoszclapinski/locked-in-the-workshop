import { describe, expect, it } from 'vitest';
import { NOTICE_MS, applyMessage, applyStatus, initialTvModel, visibleNotice } from './tvModel';

describe('tv model', () => {
  it('starts connecting with no phones', () => {
    expect(initialTvModel).toEqual({ status: 'connecting', phones: null, notice: null });
  });

  it('shows the phone count from status', () => {
    expect(applyMessage(initialTvModel, { v: 0, t: 'status', phones: 3 }, 0).phones).toBe(3);
  });

  it('shows a ping notice for two seconds', () => {
    const model = applyMessage(initialTvModel, { v: 0, t: 'pinged', phoneNumber: 2 }, 1000);
    expect(visibleNotice(model, 1000)).toEqual({ phoneNumber: 2 });
    expect(visibleNotice(model, 1000 + NOTICE_MS - 1)).toEqual({ phoneNumber: 2 });
    expect(visibleNotice(model, 1000 + NOTICE_MS)).toBeNull();
    expect(NOTICE_MS).toBe(2000);
  });

  it('replaces the notice with the latest ping and restarts the timer', () => {
    const first = applyMessage(initialTvModel, { v: 0, t: 'pinged', phoneNumber: 2 }, 1000);
    const second = applyMessage(first, { v: 0, t: 'pinged', phoneNumber: 1 }, 2500);
    expect(visibleNotice(second, 4000)).toEqual({ phoneNumber: 1 });
    expect(visibleNotice(second, 4500)).toBeNull();
  });

  it('hides the phone count and notice while disconnected (they would be stale)', () => {
    const connected = applyMessage(
      applyStatus(initialTvModel, 'connected'),
      { v: 0, t: 'status', phones: 2 },
      0,
    );
    const pinged = applyMessage(connected, { v: 0, t: 'pinged', phoneNumber: 1 }, 0);
    const disconnected = applyStatus(pinged, 'disconnected');
    expect(disconnected).toEqual({ status: 'disconnected', phones: null, notice: null });
  });
});
