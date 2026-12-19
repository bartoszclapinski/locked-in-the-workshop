import type { ElfId } from '../lobby/elves';
import type { PlayerId } from '../lobby/lobby';
import type { CloseUp } from '../rooms/closeUps';
import { firstMet } from '../rooms/conditions';
import type { PlacedObject } from '../rooms/placedRoom';
import { finderOf } from './finder';
import type { GameState } from './gameState';

export interface OpenCloseUp {
  readonly object: PlacedObject;
  readonly closeUp: CloseUp;
}

/**
 * What the player has open now. Chosen again every time, so a changed flag or an elf that leaves the floor changes an
 * open close-up.
 */
export function openCloseUp(
  game: GameState,
  { id, elf }: { id: PlayerId; elf: ElfId },
  objects: readonly PlacedObject[],
): OpenCloseUp | null {
  const object = objects.find((other) => other.id === game.inspecting[id]);
  const closeUp = object ? firstMet(object.closeUps, finderOf(game, elf)) : null;
  return object && closeUp ? { object, closeUp } : null;
}
