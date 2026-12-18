import { describe, expect, it } from 'vitest';
import { applyMessage, applyStatus, initialTvModel } from './tvModel';

describe('tv model', () => {
  it('starts connecting with no phones', () => {
    expect(initialTvModel).toEqual({ status: 'connecting', phones: null });
  });

  it('shows the phone count from status', () => {
    expect(applyMessage(initialTvModel, { v: 0, t: 'status', phones: 3 }).phones).toBe(3);
  });

  it('hides the phone count while disconnected (it would be stale)', () => {
    const connected = applyMessage(applyStatus(initialTvModel, 'connected'), {
      v: 0,
      t: 'status',
      phones: 2,
    });
    expect(applyStatus(connected, 'disconnected')).toEqual({ status: 'disconnected', phones: null });
  });
});
