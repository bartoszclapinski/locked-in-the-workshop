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
    const by = { skills: ['tiny'], flags: ['lampOn'] } as const;
    expect(firstMet([forTiny, forTinyInLight, forAll], by)).toBe(forTiny);
    expect(firstMet([forTinyInLight, forTiny, forAll], by)).toBe(forTinyInLight);
  });

  it('needs all conditions of the rule', () => {
    const rules = [forTinyInLight, forAll];
    expect(firstMet(rules, { skills: ['tiny'], flags: ['other'] })).toBe(forAll);
    expect(firstMet(rules, { skills: ['keenEar'], flags: ['lampOn'] })).toBe(forAll);
  });

  it('takes any of several skills', () => {
    expect(firstMet([forTiny, forAll], { skills: ['keenEar', 'tiny'], flags: [] })).toBe(forTiny);
    expect(firstMet([forTiny, forAll], { skills: ['keenEar', 'uvTorch'], flags: [] })).toBe(forAll);
  });

  it('is null when none is met', () => {
    expect(firstMet([forTiny], { skills: ['keenEar'], flags: [] })).toBeNull();
    expect(firstMet([], { skills: ['tiny'], flags: [] })).toBeNull();
  });
});
