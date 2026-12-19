import type { LocalizedText } from '../i18n/localizedText';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import { viewForPlayer, type LobbyPhoneView } from '../lobby/views';
import type { CloseUpContent } from '../rooms/closeUps';
import type { ObjectLook } from '../rooms/objects';
import { objectToInspect, roomNow } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import type { GameState, Toast } from './gameState';
import { openCloseUp, type OpenCloseUp } from './openCloseUp';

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
  const { objects } = roomNow(room, game);
  const open = openCloseUp(game, { id, elf }, objects);
  return {
    ...view,
    toast: game.toasts[id] ?? null,
    nearby: tile === undefined ? null : (objectToInspect(objects, tile)?.name ?? null),
    closeUp: open === null ? null : viewOf(open),
  };
}

/** Picks the fields one by one, so that nothing secret from the room file gets to the phone. */
function viewOf({ object, closeUp }: OpenCloseUp): CloseUpView {
  const { title, lines, digit, helper } = closeUp;
  return { look: object.look, title, lines, digit, helper };
}
