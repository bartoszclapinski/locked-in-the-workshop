import { describe, expect, it } from 'vitest';
import { applyMessage, applyStatus, initialTvModel } from './tvModel';
import { tvTexts } from './tvTexts';

describe('tvTexts', () => {
  it('shows connecting without a count at first', () => {
    expect(tvTexts(initialTvModel)).toEqual({ status: 'Łączenie z serwerem…', phones: '' });
  });

  it('shows the count in Polish', () => {
    const model = applyMessage(applyStatus(initialTvModel, 'connected'), { v: 0, t: 'status', phones: 2 });
    expect(tvTexts(model)).toEqual({ status: 'Połączono z serwerem', phones: 'Połączone telefony: 2' });
  });

  it('says it is reconnecting while disconnected', () => {
    expect(tvTexts(applyStatus(initialTvModel, 'disconnected')).status).toBe(
      'Brak połączenia z serwerem – ponowne łączenie…',
    );
  });
});
