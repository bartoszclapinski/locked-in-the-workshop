import { describe, expect, it } from 'vitest';
import { firstMet } from './conditions';
import type { Rule } from './rules';

describe('firstMet', () => {
  const forTiny: Rule = {
    conditions: [{ type: 'skill', elf: 'tiny' }],
    effects: [{ type: 'setFlag', flag: 'a' }],
  };
  const forTinyInLight: Rule = {
    conditions: [
      { type: 'skill', elf: 'tiny' },
      { type: 'flag', flag: 'lampOn' },
    ],
    effects: [{ type: 'setFlag', flag: 'b' }],
  };
  const forAll: Rule = { conditions: [], effects: [{ type: 'setFlag', flag: 'c' }] };

  it('is the first one of several that are met', () => {
    const by = { elf: 'tiny', flags: ['lampOn'] } as const;
    expect(firstMet([forTiny, forTinyInLight, forAll], by)).toBe(forTiny);
    expect(firstMet([forTinyInLight, forTiny, forAll], by)).toBe(forTinyInLight);
  });

  it('needs all conditions of the rule', () => {
    const rules = [forTinyInLight, forAll];
    expect(firstMet(rules, { elf: 'tiny', flags: ['other'] })).toBe(forAll);
    expect(firstMet(rules, { elf: 'keenEar', flags: ['lampOn'] })).toBe(forAll);
  });

  it('is null when none is met', () => {
    expect(firstMet([forTiny], { elf: 'keenEar', flags: [] })).toBeNull();
    expect(firstMet([], { elf: 'tiny', flags: [] })).toBeNull();
  });
});
