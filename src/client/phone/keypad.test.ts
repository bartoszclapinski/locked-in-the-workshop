import { describe, expect, it } from 'vitest';
import { EMPTY_ENTRY, entryAfter, isFilled, pressKeypadKey, type KeypadKey } from './keypad';

const keypad = { length: 4, wrongCodes: 0 };
const typed = (digits: string) => ({ digits, isWrong: false });
const RED = { digits: '', isWrong: true };

function press(entry: typeof EMPTY_ENTRY, ...keys: KeypadKey[]) {
  return keys.reduce((last, key) => pressKeypadKey(last.entry, keypad, key), { entry, code: null } as {
    entry: typeof EMPTY_ENTRY;
    code: string | null;
  });
}

describe('a key of the keypad', () => {
  it('adds digits from the left, also 0 at the start', () => {
    expect(press(EMPTY_ENTRY, '0', '7')).toEqual({ entry: typed('07'), code: null });
  });

  it('adds nothing when all slots are filled', () => {
    const full = typed('4719');
    expect(press(full, '5').entry).toBe(full);
  });

  it('C clears everything, also the red slots', () => {
    expect(press(typed('471'), 'clear')).toEqual({ entry: EMPTY_ENTRY, code: null });
    expect(press(RED, 'clear').entry).toEqual(EMPTY_ENTRY);
  });

  it('OK with fewer digits does nothing', () => {
    for (const entry of [EMPTY_ENTRY, typed('471'), RED]) {
      expect(press(entry, 'ok')).toEqual({ entry, code: null });
      expect(isFilled(entry, 4)).toBe(false);
    }
  });

  it('OK without the 0 at the start of the code sends nothing', () => {
    const typedWithout = press(EMPTY_ENTRY, '4', '7', '1', 'ok');
    expect(typedWithout).toEqual({ entry: typed('471'), code: null });
    expect(press(EMPTY_ENTRY, '0', '4', '7', '1', 'ok').code).toBe('0471');
  });

  it('OK with all digits gives the code once and empties the slots', () => {
    expect(isFilled(typed('4719'), 4)).toBe(true);
    const sent = press(typed('4719'), 'ok');
    expect(sent).toEqual({ entry: EMPTY_ENTRY, code: '4719' });
    expect(press(sent.entry, 'ok').code).toBeNull();
  });

  it('a digit after a wrong code is the first one and takes the red away', () => {
    expect(press(RED, '4').entry).toEqual(typed('4'));
  });
});

describe('a view from the server', () => {
  it('with the same number of wrong codes leaves the digits', () => {
    const entry = typed('47');
    expect(entryAfter(entry, keypad, { ...keypad })).toBe(entry);
    expect(entryAfter(RED, { ...keypad, wrongCodes: 2 }, { ...keypad, wrongCodes: 2 })).toBe(RED);
  });

  it('with one more wrong code empties the slots and makes them red, every time', () => {
    for (const wrongCodes of [0, 1, 7]) {
      const before = { ...keypad, wrongCodes };
      expect(entryAfter(typed('5'), before, { ...keypad, wrongCodes: wrongCodes + 1 })).toEqual(RED);
    }
  });

  it('that opens or closes the keypad leaves empty slots, not red ones', () => {
    for (const entry of [typed('47'), RED]) {
      expect(entryAfter(entry, keypad, null)).toEqual(EMPTY_ENTRY);
      expect(entryAfter(entry, null, { ...keypad, wrongCodes: 3 })).toEqual(EMPTY_ENTRY);
      expect(entryAfter(entry, { ...keypad, wrongCodes: 3 }, keypad)).toEqual(EMPTY_ENTRY);
    }
  });
});
