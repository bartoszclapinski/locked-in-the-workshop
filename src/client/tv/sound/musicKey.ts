type KeyPress = Pick<KeyboardEvent, 'key' | 'repeat' | 'ctrlKey' | 'altKey' | 'metaKey'>;

/** `M` alone, as `L` for the language: muzyka, music. A held key counts once. */
export function isMusicKey(event: KeyPress): boolean {
  return (
    event.key.toLowerCase() === 'm' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey
  );
}
