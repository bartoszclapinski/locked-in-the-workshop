import type { Direction } from '../../shared/grid/direction';

type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey'>;

const DIRECTION_OF_KEY = new Map<string, Direction>([
  ['ArrowUp', 'ne'],
  ['ArrowRight', 'se'],
  ['ArrowDown', 'sw'],
  ['ArrowLeft', 'nw'],
]);

/** For playing on a computer. Arrows with a modifier belong to the browser: Alt+Left goes back. */
export function directionOfKey(event: KeyPress): Direction | null {
  return hasModifier(event) ? null : (DIRECTION_OF_KEY.get(event.key) ?? null);
}

/** Space, as in the GDD; not with a modifier, like the arrows. */
export function isActionKey(event: KeyPress): boolean {
  return event.key === ' ' && !hasModifier(event);
}

/** Enter, as in the GDD. */
export function isMagnifierKey(event: KeyPress): boolean {
  return event.key === 'Enter' && !hasModifier(event);
}

/** Closes a close-up. */
export function isCloseKey(event: KeyPress): boolean {
  return event.key === 'Escape' && !hasModifier(event);
}

function hasModifier({ ctrlKey, altKey, metaKey, shiftKey }: KeyPress): boolean {
  return ctrlKey || altKey || metaKey || shiftKey;
}
