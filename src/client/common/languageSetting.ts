import { otherLanguage, parseLanguage, type Language } from '../../shared/i18n/language';
import type { Role } from './wsUrl';

/** The language of one screen; the server does not know it. */
export interface LanguageSetting {
  readonly current: Language;
  /** Changes `current` and remembers it in this browser, if the browser allows that. */
  toggle(): void;
}

/** `storage` is a function, because merely reading `window.localStorage` may throw. */
export function createLanguageSetting(
  screen: Role,
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): LanguageSetting {
  // Separate keys: the laptop may have both the TV page and a phone page open.
  const key = `language-${screen}`;

  const read = (): string | null => {
    try {
      return storage().getItem(key);
    } catch {
      return null;
    }
  };

  let current = parseLanguage(read());

  return {
    get current() {
      return current;
    },
    toggle() {
      current = otherLanguage(current);
      try {
        storage().setItem(key, current);
      } catch {
        // Blocked storage: the choice lasts until the page is closed.
      }
    },
  };
}
