import type { Adventure } from './adventure';
import type { Room } from './room';

/** An adventure for tests that do not look at the names: all rooms on one floor. */
export function onOneFloor(first: Room, ...others: Room[]): Adventure {
  const rooms = [first, ...others].map(({ id }) => ({ id, name: { pl: `Pokój ${id}`, en: `Room ${id}` } }));
  return { rooms: [first, ...others], floors: [{ name: { pl: 'Piętro', en: 'Floor' }, rooms }] };
}
