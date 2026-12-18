import { describe, expect, it } from 'vitest';
import { applyMessage, applyStatus, initialTvModel } from './tvModel';
import { tvTexts } from './tvTexts';

describe('tvTexts', () => {
  it('shows connecting without a count or notice at first', () => {
    expect(tvTexts(initialTvModel, 0)).toEqual({ status: 'Łączenie z serwerem…', phones: '', notice: '' });
  });

  it('shows the count and the ping notice in Polish', () => {
    let model = applyStatus(initialTvModel, 'connected');
    model = applyMessage(model, { v: 0, t: 'status', phones: 2 }, 0);
    model = applyMessage(model, { v: 0, t: 'pinged', phoneNumber: 1 }, 0);
    expect(tvTexts(model, 100)).toEqual({
      status: 'Połączono z serwerem',
      phones: 'Połączone telefony: 2',
      notice: 'Telefon 1: ping!',
    });
  });

  it('says it is reconnecting while disconnected', () => {
    expect(tvTexts(applyStatus(initialTvModel, 'disconnected'), 0).status).toBe(
      'Brak połączenia z serwerem · Ponowne łączenie…',
    );
  });
});
