import { describe, expect, it } from 'vitest';
import { ELF_IDS } from '../../shared/lobby/elves';
import type { LobbyPhoneView } from '../../shared/lobby/views';
import { cardKind, elfRows, startBlocker } from './phoneScreens';

const view: LobbyPhoneView = {
  screen: 'chooseElf',
  elf: 'keenEar',
  takenElves: [
    { elf: 'runeReader', name: 'Kuba' },
    { elf: 'strongman', name: 'Babcia' },
  ],
  isHost: true,
  hostName: 'Ola',
  canStart: false,
  waitingFor: [],
  level: 'normal',
};

describe('elfRows', () => {
  it('shows all six elves in the order of the GDD', () => {
    expect(elfRows(view, 'pl')).toEqual([
      { elf: 'strongman', state: 'taken', owner: 'Babcia' },
      { elf: 'handyman', state: 'free', owner: 'wolny' },
      { elf: 'tiny', state: 'free', owner: 'wolny' },
      { elf: 'uvTorch', state: 'free', owner: 'wolny' },
      { elf: 'runeReader', state: 'taken', owner: 'Kuba' },
      { elf: 'keenEar', state: 'mine', owner: 'ty' },
    ]);
  });

  it('are free in English before anybody has chosen', () => {
    const rows = elfRows({ ...view, elf: null, takenElves: [] }, 'en');
    expect(rows).toEqual(ELF_IDS.map((elf) => ({ elf, state: 'free', owner: 'free' })));
  });

  it('say whose elf it is in English', () => {
    expect(elfRows(view, 'en').at(-1)?.owner).toBe('you');
  });
});

describe('startBlocker', () => {
  it('names everybody who is not ready', () => {
    const waiting = { ...view, waitingFor: ['Kuba', 'Babcia'] };
    expect(startBlocker(waiting, 'pl')).toBe('Czekamy na: Kuba, Babcia');
    expect(startBlocker(waiting, 'en')).toBe('Waiting for: Kuba, Babcia');
  });

  it('says that one player is not enough', () => {
    expect(startBlocker(view, 'pl')).toBe('Potrzebne są co najmniej 2 elfy');
    expect(startBlocker(view, 'en')).toBe('At least 2 elves are needed');
  });

  it('is empty when Start is possible', () => {
    expect(startBlocker({ ...view, canStart: true }, 'pl')).toBe('');
  });
});

describe('cardKind', () => {
  const name = { pl: 'Stół', en: 'Table' };
  const lines = [{ text: name, crossedOut: false }];
  const closeUp = {
    look: 'table',
    open: false,
    title: name,
    lines,
    digit: null,
    helper: null,
    keypad: null,
  } as const;
  const plate = { occupied: 1, needed: 2, goneOut: false };

  const nothing = { nearby: null, closeUp: null, plate: null, carrying: null, itemHere: null };
  const carrying = { name, label: null };

  it.each([
    ['empty', {}],
    ['plate', { plate }],
    ['nearby', { nearby: name }],
    ['nearby', { nearby: name, plate }],
    ['itemHere', { itemHere: name }],
    ['itemHere', { itemHere: name, nearby: name, plate }],
    ['carrying', { carrying }],
    ['carrying', { carrying, nearby: name, plate }],
    ['dark', { inDark: true }],
    ['carrying', { carrying, inDark: true }],
    ['closeUp', { closeUp, inDark: true }],
    ['closeUp', { closeUp, nearby: name }],
    ['closeUp', { closeUp, nearby: name, plate }],
    ['closeUp', { closeUp, nearby: name, carrying, plate }],
    ['closeUp', { closeUp, nearby: name, itemHere: name, plate }],
  ] as const)('is %s', (kind, shown) => {
    expect(cardKind({ ...nothing, ...shown })).toBe(kind);
  });
});
