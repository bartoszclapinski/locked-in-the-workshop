import type { CloseUpView } from '../../shared/game/phoneView';
import type { Language } from '../../shared/i18n/language';
import { localize } from '../../shared/i18n/localizedText';
import { createCloseButton, element, lineElement } from './card';
import { DIGIT_KEYS, isFilled, type KeypadEntry, type KeypadKey } from './keypad';
import { onPress, setEnabled } from './pressButton';
import { strings } from './strings';

/** As on a phone: 0 between C and OK. */
const KEYS: readonly KeypadKey[] = [...DIGIT_KEYS.slice(0, 9), 'clear', '0', 'ok'];

/**
 * Fills `root` with the keypad of an object and returns a function that updates it. The keys are at the bottom and the
 * place of the error is always there, so the keys never move.
 */
export function createKeypadScreen(
  root: HTMLElement,
  onKey: (key: KeypadKey) => void,
  onClose: () => void,
): (closeUp: CloseUpView | null, entry: KeypadEntry, language: Language, enabled: boolean) => void {
  const title = element('h1', 'card-title', 'keypad-title');
  const closeButton = createCloseButton('keypad-close', onClose);
  const top = element('div', 'keypad-top');
  top.append(title, closeButton);
  const lines = element('div', 'close-up-lines', 'keypad-lines');
  const slots = element('div', 'slots', 'slots');
  const error = element('p', 'wrong-code', 'wrong-code');
  error.role = 'status';
  const keys = element('div', 'keys');
  const buttons = KEYS.map((key) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'key';
    button.dataset.testid = `key-${key}`;
    onPress(button, () => onKey(key));
    keys.append(button);
    return { key, button };
  });
  root.append(top, lines, slots, error, keys);

  return (closeUp, entry, language, enabled) => {
    const keypad = closeUp?.keypad ?? null;
    if (closeUp === null || keypad === null) return;
    const t = strings[language];
    title.textContent = localize(closeUp.title, language);
    lines.replaceChildren(...closeUp.lines.map((line) => lineElement(line, language)));
    slots.toggleAttribute('data-wrong', entry.isWrong);
    slots.replaceChildren(...slotsOf(entry, keypad.length));
    error.textContent = entry.isWrong ? t.wrongCode : '';
    for (const { key, button } of buttons) {
      button.textContent = key === 'clear' ? t.clearKey : key === 'ok' ? t.okKey : key;
      setEnabled(button, enabled && (key !== 'ok' || isFilled(entry, keypad.length)));
    }
    closeButton.textContent = t.close;
    setEnabled(closeButton, enabled);
  };
}

function slotsOf({ digits }: KeypadEntry, length: number): HTMLElement[] {
  return Array.from({ length }, (_, i) => {
    const slot = element('span', 'slot', 'slot');
    slot.textContent = digits[i] ?? '';
    slot.toggleAttribute('data-next', i === digits.length);
    return slot;
  });
}
