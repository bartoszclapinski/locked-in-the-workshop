import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from '../lobby/elves';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import { viewForPlayer, type LobbyPhoneView } from '../lobby/views';
import type { CloseUpContent } from '../rooms/closeUps';
import { firstMet } from '../rooms/conditions';
import type { ObjectLook } from '../rooms/objects';
import { objectToInspect, roomNow, type PlacedObject } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { finderOf } from './finder';
import type { GameState, Toast } from './gameState';

export interface CloseUpView extends CloseUpContent {
  /** Of the object; decides the colors and the drawing. */
  readonly look: ObjectLook;
}

/** Everything one phone shows after joining. */
export interface PhoneView extends LobbyPhoneView {
  /** The last message of this player; only this phone gets it. */
  readonly toast: Toast | null;
  /** The name of the object the Magnifier would show. */
  readonly nearby: LocalizedText | null;
  /** The open close-up; its content leaves the server only after `inspect`. */
  readonly closeUp: CloseUpView | null;
}

/** Throws for a player who is not in the lobby, and when nobody is connected. */
export function viewForPhone(game: GameState | null, lobby: LobbyState, id: PlayerId, room: Room): PhoneView {
  const view = viewForPlayer(lobby, id);
  const { elf } = view;
  if (game === null || elf === null) return { ...view, toast: null, nearby: null, closeUp: null };
  const tile = game.tiles[elf];
  const { objects } = roomNow(room, game.movedTiles);
  return {
    ...view,
    toast: game.toasts[id] ?? null,
    nearby: tile === undefined ? null : (objectToInspect(objects, tile)?.name ?? null),
    closeUp: openCloseUp(game, { id, elf }, objects),
  };
}

/** Chosen again for every view, so a changed flag or an elf that leaves the floor changes an open close-up. */
function openCloseUp(
  game: GameState,
  { id, elf }: { id: PlayerId; elf: ElfId },
  objects: readonly PlacedObject[],
): CloseUpView | null {
  const object = objects.find((other) => other.id === game.inspecting[id]);
  const closeUp = object ? firstMet(object.closeUps, finderOf(game, elf)) : null;
  if (!object || closeUp === null) return null;
  const { title, lines, digit, helper } = closeUp;
  return { look: object.look, title, lines, digit, helper };
}
