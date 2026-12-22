import type { LocalizedText } from '../i18n/localizedText';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import { viewForPlayer, type LobbyPhoneView } from '../lobby/views';
import type { CloseUpContent } from '../rooms/closeUps';
import type { ObjectLook } from '../rooms/objects';
import { objectToInspect, roomNow } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { actionNameOf, deedAt, type ActionName } from './deeds';
import { isWalking, type GameState, type Toast } from './gameState';
import { itemOf, itemOn } from './items';
import { isInLight } from './light';
import { openCloseUp, type OpenCloseUp } from './openCloseUp';
import { plateUnder, type PlateView } from './plates';

/** A keypad without its code. */
export interface KeypadView {
  /** The number of digits. */
  readonly length: number;
  /** Of this player since the close-up was opened; a new number = the code just sent was wrong. */
  readonly wrongCodes: number;
}

export interface CloseUpView extends CloseUpContent {
  /** Of the object; decides the colors and the drawing. */
  readonly look: ObjectLook;
  /** Whether the object is open. */
  readonly open: boolean;
  readonly keypad: KeypadView | null;
}

/** The item in the hands; only for the player who carries it. */
export interface CarriedItem {
  readonly name: LocalizedText;
  readonly label: LocalizedText | null;
}

/** Everything one phone shows after joining. */
export interface PhoneView extends Omit<LobbyPhoneView, 'screen'> {
  /** `done` = the room is completed, `onTheWay` = everybody walks to the next one. */
  readonly screen: LobbyPhoneView['screen'] | 'done' | 'onTheWay';
  /** The last message of this player; only this phone gets it. */
  readonly toast: Toast | null;
  /** The name of the object the Magnifier would show. */
  readonly nearby: LocalizedText | null;
  /** The open close-up; its content leaves the server only after `inspect`. */
  readonly closeUp: CloseUpView | null;
  /** The shining plate that the elf stands on. */
  readonly plate: PlateView | null;
  readonly carrying: CarriedItem | null;
  /** The name of the item that lies under the elf. */
  readonly itemHere: LocalizedText | null;
  /** What the big button will do. */
  readonly action: ActionName;
  /** Only on `done`: whether the host can go on; otherwise the host can play again. */
  readonly hasNextRoom: boolean;
  /** The elf stands in the dark, so nothing around it is named; left out = it does not. */
  readonly inDark?: true;
  /** Only on `done`: the TV shows a film for `FILM_MS` from now on; left out = there is none. */
  readonly film?: true;
}

/**
 * Throws for a player who is not in the lobby, and when nobody is connected. Without `hasNextRoom` this room is the last
 * one.
 */
export function viewForPhone(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId,
  room: Room,
  hasNextRoom = false,
): PhoneView {
  const view = viewForPlayer(lobby, id);
  const { elf } = view;
  const nothing = {
    ...{ toast: null, nearby: null, closeUp: null, plate: null, carrying: null, itemHere: null },
    action: 'use',
    hasNextRoom: false,
  } as const;
  if (game === null || elf === null) return { ...view, ...nothing };
  if (isWalking(game)) return { ...view, screen: 'onTheWay', ...nothing };
  if (game.completed !== null) {
    const film = !hasNextRoom && game.completed.ending ? { film: true as const } : {};
    return { ...view, screen: 'done', ...nothing, hasNextRoom, ...film };
  }
  const tile = game.tiles[elf];
  const { objects } = roomNow(room, game);
  const carried = itemOf(game, room, elf);
  // Nothing is named in the dark, or nobody would need the light. What is in the hands is known.
  const seen = tile !== undefined && isInLight(game, room, tile) ? tile : null;
  const open = openCloseUp(game, { id, elf }, objects);
  return {
    ...view,
    toast: game.toasts[id] ?? null,
    nearby: seen && (objectToInspect(objects, seen)?.name ?? null),
    closeUp: open === null ? null : viewOf(open, game.wrongCodes[id] ?? 0),
    plate: tile === undefined ? null : plateUnder(game, room, tile),
    carrying: carried && { name: carried.name, label: carried.label },
    itemHere: seen && (itemOn(game, room, seen)?.name ?? null),
    action: tile === undefined ? 'use' : actionNameOf(deedAt(game, room, elf, tile)),
    hasNextRoom: false,
    ...(tile !== undefined && seen === null ? { inDark: true } : {}),
  };
}

/** Picks the fields one by one, so that nothing secret from the room file gets to the phone. */
function viewOf({ object, closeUp }: OpenCloseUp, wrongCodes: number): CloseUpView {
  const { title, lines, digit, helper } = closeUp;
  const keypad = closeUp.keypad && { length: closeUp.keypad.code.length, wrongCodes };
  return { look: object.look, open: object.isOpen, title, lines, digit, helper, keypad };
}
