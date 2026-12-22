import { describe, expect, it } from 'vitest';
import { readRules } from './rules';

const text = { pl: 'Zamknięte.', en: 'Locked.' };
const message = { type: 'message', text };
const rule = { conditions: [], effects: [message] };

describe('readRules', () => {
  it('reads every type of conditions and effects in the order of the file', () => {
    const rules = [
      {
        conditions: [
          { type: 'skill', elf: 'tiny' },
          { type: 'flag', flag: 'lampOn' },
        ],
        effects: [
          { type: 'setFlag', flag: 'seen' },
          { type: 'push', blockedText: text },
          message,
          { type: 'showCloseUp' },
          { type: 'mistake' },
          { type: 'completeRoom', title: text },
        ],
      },
      rule,
    ];
    expect(readRules(rules, 'rules')).toEqual(rules);
  });

  const completes = (ending: unknown): unknown[] => [
    { conditions: [], effects: [{ type: 'completeRoom', title: text, ending }] },
  ];
  const long = 'x'.repeat(60);
  it.each([
    ['one sentence', [text]],
    ['three, with 60 characters', [text, { pl: long, en: long }, text]],
  ])('reads an ending of the story: %s', (_case, ending) => {
    expect(readRules(completes(ending), 'rules')).toEqual(completes(ending));
  });

  const ending = 'rules[0].effects[0].ending';
  it.each([
    ['no sentence', [], `${ending} must be a list that is not empty`],
    ['not a list', text, `${ending} must be a list that is not empty`],
    ['null', null, `${ending} must be a list that is not empty`],
    ['four', [text, text, text, text], `${ending} has 4 sentences, and the most is 3`],
    ['one language', [text, { pl: 'Koniec!' }], `${ending}[1]: "en" is missing`],
    [
      'a long one in Polish',
      [text, { pl: `${long}x`, en: 'x' }],
      `${ending}[1].pl has 61 characters, and the most is 60`,
    ],
    [
      'a long one in English',
      [{ pl: 'x', en: `${long}x` }],
      `${ending}[0].en has 61 characters, and the most is 60`,
    ],
  ])('refuses an ending: %s', (_case, value, problem) => {
    expect(() => readRules(completes(value), 'rules')).toThrow(new Error(problem));
  });

  const condition = (value: unknown): unknown[] => [rule, { ...rule, conditions: [value] }];
  const effect = (value: unknown): unknown[] => [{ ...rule, effects: [message, value] }];

  it.each([
    ['an object instead of the list', rule, 'rules must be a list that is not empty'],
    ['an empty list', [], 'rules must be a list that is not empty'],
    ['a text instead of a rule', ['rule'], 'rules[0] must be an object'],
    ['an unknown field of a rule', [{ ...rule, effect: [] }], 'rules[0].effect is not a known field'],
    ['no conditions', [{ effects: [message] }], 'rules[0].conditions must be a list'],
    ['no effects', [{ conditions: [] }], 'rules[0].effects must be a list that is not empty'],
    [
      'an empty list of effects',
      [{ ...rule, effects: [] }],
      'rules[0].effects must be a list that is not empty',
    ],

    ['a text instead of a condition', condition('tiny'), 'rules[1].conditions[0] must be an object'],
    [
      'a condition without a type',
      condition({ elf: 'tiny' }),
      'rules[1].conditions[0].type is not a known condition: undefined',
    ],
    [
      'an unknown condition',
      condition({ type: 'hasItem' }),
      'rules[1].conditions[0].type is not a known condition: "hasItem"',
    ],
    [
      'an effect as a condition',
      condition(message),
      'rules[1].conditions[0].type is not a known condition: "message"',
    ],
    [
      'a condition from the prototype',
      condition({ type: 'toString' }),
      'rules[1].conditions[0].type is not a known condition: "toString"',
    ],
    [
      'an unknown elf',
      condition({ type: 'skill', elf: 'santa' }),
      'rules[1].conditions[0].elf is not a known elf: "santa"',
    ],
    ['no elf', condition({ type: 'skill' }), 'rules[1].conditions[0].elf is not a known elf: undefined'],
    [
      'an unknown field of skill',
      condition({ type: 'skill', elf: 'tiny', not: true }),
      'rules[1].conditions[0].not is not a known field',
    ],
    [
      'an empty flag',
      condition({ type: 'flag', flag: '' }),
      'rules[1].conditions[0].flag must be a text that is not empty',
    ],
    [
      'an unknown field of flag',
      condition({ type: 'flag', flag: 'a', value: false }),
      'rules[1].conditions[0].value is not a known field',
    ],

    [
      'push without a text for a blocked way',
      effect({ type: 'push' }),
      'rules[0].effects[1].blockedText: must be an object with the texts "pl" and "en"',
    ],
    [
      'push with a text without English',
      effect({ type: 'push', blockedText: { pl: 'Nie.' } }),
      'rules[0].effects[1].blockedText: "en" is missing',
    ],
    [
      'push with a text without Polish',
      effect({ type: 'push', blockedText: { en: 'No.' } }),
      'rules[0].effects[1].blockedText: "pl" is missing',
    ],
    [
      'an unknown field of push',
      effect({ type: 'push', blockedText: text, dir: 'ne' }),
      'rules[0].effects[1].dir is not a known field',
    ],
    [
      'an unknown field of showCloseUp',
      effect({ type: 'showCloseUp', object: 'safe' }),
      'rules[0].effects[1].object is not a known field',
    ],
    [
      'mistake with a text',
      effect({ type: 'mistake', text }),
      'rules[0].effects[1].text is not a known field',
    ],
    [
      'completeRoom without a title',
      effect({ type: 'completeRoom' }),
      'rules[0].effects[1].title: must be an object with the texts "pl" and "en"',
    ],
    [
      'completeRoom with a title without English',
      effect({ type: 'completeRoom', title: { pl: 'Koniec!' } }),
      'rules[0].effects[1].title: "en" is missing',
    ],
    [
      'completeRoom with a title without Polish',
      effect({ type: 'completeRoom', title: { en: 'The end!' } }),
      'rules[0].effects[1].title: "pl" is missing',
    ],
    [
      'an unknown field of completeRoom',
      effect({ type: 'completeRoom', title: text, text }),
      'rules[0].effects[1].text is not a known field',
    ],
    ['a text instead of an effect', effect('message'), 'rules[0].effects[1] must be an object'],
    [
      'an unknown effect',
      effect({ type: 'giveItem' }),
      'rules[0].effects[1].type is not a known effect: "giveItem"',
    ],
    [
      'setFlag without a flag',
      effect({ type: 'setFlag' }),
      'rules[0].effects[1].flag must be a text that is not empty',
    ],
    [
      'an unknown field of setFlag',
      effect({ type: 'setFlag', flag: 'a', to: 1 }),
      'rules[0].effects[1].to is not a known field',
    ],
    [
      'an unknown field of message',
      effect({ ...message, forAll: true }),
      'rules[0].effects[1].forAll is not a known field',
    ],
    [
      'a text without English',
      effect({ type: 'message', text: { pl: 'Nie.' } }),
      'rules[0].effects[1].text: "en" is missing',
    ],
    [
      'a text without Polish',
      effect({ type: 'message', text: { en: 'No.' } }),
      'rules[0].effects[1].text: "pl" is missing',
    ],
    [
      'an empty text',
      effect({ type: 'message', text: { pl: 'Nie.', en: ' ' } }),
      'rules[0].effects[1].text: "en" is empty',
    ],
    [
      'a plain string',
      effect({ type: 'message', text: 'Nie.' }),
      'rules[0].effects[1].text: must be an object',
    ],
    [
      'a third language',
      effect({ type: 'message', text: { ...text, de: 'Zu.' } }),
      'rules[0].effects[1].text: "de" is not a language',
    ],
  ])('refuses %s', (_case, value, problem) => {
    expect(() => readRules(value, 'rules')).toThrow(problem);
  });
});
