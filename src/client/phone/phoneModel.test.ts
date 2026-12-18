import { describe, expect, it } from 'vitest';
import { applyMessage, applyStatus, initialPhoneModel, canPing, recordPing } from './phoneModel';

describe('phone model', () => {
  it('starts connecting, without a number, ping disabled', () => {
    expect(initialPhoneModel).toEqual({
      status: 'connecting',
      phoneNumber: null,
      pending: {},
      lastRttMs: null,
    });
    expect(canPing(initialPhoneModel)).toBe(false);
  });

  it('enables ping when connected and disables it when disconnected, keeping the last RTT', () => {
    const connected = applyStatus(initialPhoneModel, 'connected');
    expect(canPing(connected)).toBe(true);
    const withRtt = { ...connected, lastRttMs: 12 };
    const disconnected = applyStatus(withRtt, 'disconnected');
    expect(canPing(disconnected)).toBe(false);
    expect(disconnected.lastRttMs).toBe(12);
  });

  it('takes the phone number from welcome', () => {
    const model = applyMessage(initialPhoneModel, { v: 0, t: 'welcome', phoneNumber: 2 }, 0);
    expect(model.phoneNumber).toBe(2);
  });

  it('measures the round trip from ping to pong', () => {
    const sent = recordPing(applyStatus(initialPhoneModel, 'connected'), 5, 1000.2);
    expect(sent.pending).toEqual({ 5: 1000.2 });
    const answered = applyMessage(sent, { v: 0, t: 'pong', id: 5 }, 1023.6);
    expect(answered.lastRttMs).toBe(23);
    expect(answered.pending).toEqual({});
  });

  it('ignores a pong it did not send', () => {
    const model = applyMessage(initialPhoneModel, { v: 0, t: 'pong', id: 9 }, 50);
    expect(model).toEqual(initialPhoneModel);
  });

  it('forgets pending pings when the connection drops', () => {
    const sent = recordPing(applyStatus(initialPhoneModel, 'connected'), 1, 0);
    expect(applyStatus(sent, 'disconnected').pending).toEqual({});
  });
});
