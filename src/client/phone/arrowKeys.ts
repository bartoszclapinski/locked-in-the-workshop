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
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return null;
  return DIRECTION_OF_KEY.get(event.key) ?? null;
}
