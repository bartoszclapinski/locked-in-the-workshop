type KeyPress = Pick<KeyboardEvent, 'key' | 'repeat' | 'ctrlKey' | 'altKey' | 'metaKey'>;

/** `L` alone switches the language: Ctrl+L is the address bar and AltGr+L types "ł". */
export function isLanguageKey(event: KeyPress): boolean {
  return (
    event.key.toLowerCase() === 'l' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey
  );
}
