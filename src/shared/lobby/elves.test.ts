import { describe, expect, it } from 'vitest';
import { ELF_IDS, isElfId } from './elves';

describe('elves', () => {
  it('are six, in the order of the GDD', () => {
    expect(ELF_IDS).toEqual(['strongman', 'handyman', 'tiny', 'uvTorch', 'runeReader', 'keenEar']);
  });

  it.each(ELF_IDS)('%s is an elf', (id) => {
    expect(isElfId(id)).toBe(true);
  });

  it.each(['', 'Strongman', 'toString', null, undefined, 5, ['tiny']])('%j is not an elf', (value) => {
    expect(isElfId(value)).toBe(false);
  });
});
