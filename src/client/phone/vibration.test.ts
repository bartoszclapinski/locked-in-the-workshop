import { describe, expect, it } from 'vitest';
import type { PhoneView } from '../../shared/game/phoneView';
import { initialPhoneModel, type PhoneModel } from './phoneModel';
import { isPrivateNews } from './vibration';

const text = (pl: string) => ({ pl, en: pl });
const PAD: PhoneView = {
  ...{ screen: 'pad', elf: 'tiny', takenElves: [], isHost: false, hostName: 'Ola', canStart: false },
  ...{ waitingFor: [], level: 'normal', nearby: null, closeUp: null, plate: null, carrying: null },
  ...{ itemHere: null, action: 'use', hasNextRoom: false, toast: null },
};
const START = initialPhoneModel('?room=MROZ', null);
const at = (view: Partial<PhoneView> | null, more: Partial<PhoneModel> = {}): PhoneModel => ({
  ...START,
  joining: false,
  view: view === null ? null : { ...PAD, ...view },
  ...more,
});
const closeUp = (look: 'safe' | 'door', title: string, wrongCodes = 0) => ({
  ...{ look, open: false, title: text(title), lines: [], digit: null, helper: null },
  keypad: { length: 4, wrongCodes },
});
const parcel = (label: string | null) => ({
  name: text('Paczka'),
  label: label === null ? null : text(label),
});

describe('isPrivateNews', () => {
  it.each<[string, Partial<PhoneView>, Partial<PhoneView>]>([
    ['a new message with a text', {}, { toast: { number: 1, text: text('Zamknięte.') } }],
    [
      'a new message with a code',
      { toast: { number: 1, text: 'tooDark' } },
      { toast: { number: 2, text: 'tooDark' } },
    ],
    ['a close-up that opens', {}, { closeUp: closeUp('safe', 'Sejf') }],
    [
      'the close-up of another look',
      { closeUp: closeUp('safe', 'Sejf') },
      { closeUp: closeUp('door', 'Sejf') },
    ],
    [
      'the close-up with another title',
      { closeUp: closeUp('safe', 'Sejf') },
      { closeUp: closeUp('safe', 'Szafa') },
    ],
    ['an item with a label in empty hands', {}, { carrying: parcel('Na stół') }],
  ])('is true for %s', (_case, before, after) => {
    expect(isPrivateNews(at(before), at(after))).toBe(true);
  });

  it.each<[string, PhoneModel, PhoneModel]>([
    ['the first view after joining', at(null), at({ toast: { number: 1, text: 'tooDark' } })],
    ['the first view after a return', at({}, { joining: true }), at({ closeUp: closeUp('safe', 'Sejf') })],
    [
      'a view off the pad: the elf choice',
      at({}),
      at({ screen: 'chooseElf', toast: { number: 1, text: 'tooDark' } }),
    ],
    ['the end of the room', at({}), at({ screen: 'done', toast: { number: 1, text: 'tooDark' } })],
    ['the way to the next room', at({}), at({ screen: 'onTheWay', carrying: parcel('Na stół') })],
    ['the lobby', at({ screen: 'lobby' }), at({ screen: 'lobby', closeUp: closeUp('safe', 'Sejf') })],
    ['a new "Next to you"', at({}), at({ nearby: text('Sejf') })],
    ['a new name of Action', at({}), at({ action: 'pickUp' })],
    ['a wrong code', at({ closeUp: closeUp('safe', 'Sejf') }), at({ closeUp: closeUp('safe', 'Sejf', 1) })],
    [
      'a typed digit',
      at({ closeUp: closeUp('safe', 'Sejf') }),
      at({ closeUp: closeUp('safe', 'Sejf') }, { entry: { digits: '1', isWrong: false } }),
    ],
    [
      'the same message again',
      at({ toast: { number: 3, text: 'tooDark' } }),
      at({ toast: { number: 3, text: 'tooDark' } }),
    ],
    ['an item without a label', at({}), at({ carrying: parcel(null) })],
    [
      'the message hidden by the phone',
      at({ toast: { number: 3, text: 'tooDark' } }, { toast: { number: 3, text: 'tooDark' } }),
      at({ toast: { number: 3, text: 'tooDark' } }, { toast: null }),
    ],
  ])('is false for %s', (_case, before, after) => {
    expect(isPrivateNews(before, after)).toBe(false);
  });
});
