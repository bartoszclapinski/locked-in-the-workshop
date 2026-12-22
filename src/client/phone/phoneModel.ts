import type { Toast } from '../../shared/game/gameState';
import type { KeypadView, PhoneView } from '../../shared/game/phoneView';
import type { GameAction } from '../../shared/game/reduceGame';
import type { Direction } from '../../shared/grid/direction';
import type { ElfId } from '../../shared/lobby/elves';
import type { Level } from '../../shared/lobby/level';
import { normalizePlayerName } from '../../shared/lobby/playerName';
import type { LobbyAction } from '../../shared/lobby/reduceLobby';
import { normalizeRoomCode } from '../../shared/lobby/roomCode';
import {
  PROTOCOL_VERSION,
  type ErrorCode,
  type PhoneMessage,
  type ServerMessage,
} from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';
import { EMPTY_ENTRY, entryAfter, pressKeypadKey, type KeypadEntry, type KeypadKey } from './keypad';
import type { Seat } from './seatStorage';

export interface PhoneModel {
  readonly status: ConnectionStatus;
  /**
   * As typed, used again for the rejoin; the final name may have a number added. Empty after a page load, so a `join`
   * with an empty name is always an automatic one.
   */
  readonly name: string;
  /** From the address or typed. */
  readonly code: string;
  readonly askCode: boolean;
  /** A `join` was sent; lasts until it is refused or the first `phoneView` comes. */
  readonly joining: boolean;
  /** The secret that gives the seat back; `null` = no seat. */
  readonly token: string | null;
  /**
   * Shown instead of the form: `returning` = this page has a seat and waits for its first view, `replaced` = a newer page
   * has taken the seat.
   */
  readonly cover: 'returning' | 'replaced' | null;
  /** The final name; `null` = not joined. */
  readonly joinedName: string | null;
  /** The last one from the server; stays on screen while disconnected and joining again. */
  readonly view: PhoneView | null;
  /** The message on the screen now; `view.toast` is the last one the server has, also when it is already hidden. */
  readonly toast: Toast | null;
  /** The digits typed on the open keypad. */
  readonly entry: KeypadEntry;
  /** The TV shows the ending film, so there is no button yet. */
  readonly filmPlaying: boolean;
  readonly error: ErrorCode | null;
}

export interface PhoneStep {
  model: PhoneModel;
  send: PhoneMessage | null;
}

/**
 * `search` is the query of the page address, e.g. `?room=MROZ` from the QR code. `seat` is what the browser remembers;
 * it is not used when the address has the code of another room.
 */
export function initialPhoneModel(search: string, seat: Seat | null): PhoneModel {
  const codeInAddress = new URLSearchParams(search).get('room')?.trim() ?? '';
  const fits = seat !== null && (codeInAddress === '' || isIn(codeInAddress, seat));
  return {
    status: 'connecting',
    name: '',
    code: codeInAddress === '' && fits ? seat.room : codeInAddress,
    askCode: codeInAddress === '',
    joining: false,
    token: fits ? seat.token : null,
    cover: fits ? 'returning' : null,
    joinedName: null,
    view: null,
    toast: null,
    entry: EMPTY_ENTRY,
    filmPlaying: false,
    error: null,
  };
}

function isIn(room: string, seat: Seat): boolean {
  return normalizeRoomCode(room) === normalizeRoomCode(seat.room);
}

/**
 * A phone that has a seat asks for it by itself when the connection comes, but not from a newer page. A page that was
 * offline when that page came has not got `replaced`, so it must be told: `withAnotherPage`.
 */
export function applyStatus(model: PhoneModel, status: ConnectionStatus, withAnotherPage = false): PhoneStep {
  const next = { ...model, status, joining: false, entry: EMPTY_ENTRY };
  const hasSeat = model.joinedName !== null || model.cover === 'returning';
  if (status !== 'connected' || !hasSeat) return { model: next, send: null };
  return withAnotherPage ? { model: stepBack(next), send: null } : join(next);
}

/** A newer page has the seat. The token stays for "play here". */
function stepBack(model: PhoneModel): PhoneModel {
  return {
    ...model,
    joining: false,
    cover: 'replaced',
    joinedName: null,
    view: null,
    toast: null,
    entry: EMPTY_ENTRY,
    filmPlaying: false,
    error: null,
  };
}

export function applyMessage(model: PhoneModel, msg: ServerMessage): PhoneModel {
  switch (msg.t) {
    case 'welcome':
      return { ...model, token: msg.sessionToken, joinedName: msg.name, error: null };
    case 'phoneView':
      return {
        ...model,
        joining: false,
        cover: null,
        view: msg,
        toast: toastAfter(model, msg.toast),
        entry: entryAfter(model.entry, openKeypad(model.view), openKeypad(msg)),
        filmPlaying: filmPlaying(model, msg),
      };
    case 'error': {
      if (msg.code === 'replaced') return stepBack(model);
      if (!model.joining) {
        // The other codes answer a tap that came too late; the next `phoneView` explains the situation.
        return msg.code === 'elfTaken' ? { ...model, error: msg.code } : model;
      }
      const refused = {
        ...model,
        joining: false,
        token: null,
        cover: null,
        joinedName: null,
        view: null,
        toast: null,
        entry: EMPTY_ENTRY,
        filmPlaying: false,
        error: isSilent(model, msg.code) ? null : msg.code,
      };
      return msg.code === 'wrongRoom' ? { ...refused, askCode: true, code: '' } : refused;
    }
    default:
      return model;
  }
}

/** A message that the phone already knows does not appear again and does not start its time again. */
function toastAfter({ view, toast }: PhoneModel, next: Toast | null): Toast | null {
  return next !== null && next.number === view?.toast?.number ? toast : next;
}

function openKeypad(view: PhoneView | null): KeypadView | null {
  return view?.closeUp?.keypad ?? null;
}

/** Only a page that has shown the game waits for the film; a new one, which has no view before, has its button at once. */
function filmPlaying(model: PhoneModel, { film }: PhoneView): boolean {
  if (film === undefined) return false;
  const before = model.view;
  const hasJustEnded = before !== null && before.elf !== null && before.film === undefined;
  return hasJustEnded || model.filmPlaying;
}

/** The TV shows the results now. */
export function endFilm(model: PhoneModel): PhoneModel {
  return { ...model, filmPlaying: false };
}

export function hideToast(model: PhoneModel): PhoneModel {
  return { ...model, toast: null };
}

/** After a page load the player has typed nothing wrong: the seat is simply gone. */
function isSilent({ name }: PhoneModel, code: ErrorCode): boolean {
  return name === '' && (code === 'badName' || code === 'wrongRoom');
}

export function typeName(model: PhoneModel, name: string): PhoneModel {
  return { ...model, name, error: null };
}

export function typeCode(model: PhoneModel, code: string): PhoneModel {
  return { ...model, code, error: null };
}

export function canSubmit(model: PhoneModel): boolean {
  return (
    model.status === 'connected' &&
    !model.joining &&
    model.cover === null &&
    model.joinedName === null &&
    normalizePlayerName(model.name) !== null &&
    normalizeRoomCode(model.code) !== ''
  );
}

export function submit(model: PhoneModel): PhoneStep {
  return canSubmit(model) ? join({ ...model, error: null }) : { model, send: null };
}

/**
 * An older page takes the seat back from the newer one; never without a tap. `seat` is what the browser remembers now:
 * the newer page may have got another seat after the old one ended.
 */
export function playHere(model: PhoneModel, seat: Seat | null): PhoneStep {
  if (model.cover !== 'replaced' || model.status !== 'connected') return { model, send: null };
  const token = seat !== null && isIn(model.code, seat) ? seat.token : model.token;
  return join({ ...model, token, cover: 'returning' });
}

/** The keypad takes the place of the whole pad, so it is a screen of the phone, not of the server. */
export type PhoneScreen = 'form' | 'returning' | 'replaced' | 'keypad' | PhoneView['screen'];

/** The form also covers the moment between `welcome` and the first `phoneView`. */
export function screenOf({ cover, joinedName, view }: PhoneModel): PhoneScreen {
  if (cover !== null) return cover;
  if (joinedName === null || view === null) return 'form';
  return view.screen === 'pad' && openKeypad(view) !== null ? 'keypad' : view.screen;
}

/** Whether the buttons of a joined player work. */
export function canAct(model: PhoneModel): boolean {
  const { status, joining, cover, joinedName, view } = model;
  return status === 'connected' && !joining && cover === null && joinedName !== null && view !== null;
}

/** Whether a held arrow may go on: the phone could take one more step now. */
export function canWalk(model: PhoneModel): boolean {
  return screenOf(model) === 'pad' && canAct(model);
}

export function chooseElf(model: PhoneModel, elf: ElfId): PhoneStep {
  return act(model, { t: 'chooseElf', elf });
}

export function setReady(model: PhoneModel, ready: boolean): PhoneStep {
  return act(model, { t: 'ready', ready });
}

/** Sent also for the level on the screen: a first tap may still be on its way, and the last one must win. */
export function chooseLevel(model: PhoneModel, level: Level): PhoneStep {
  return act(model, { t: 'chooseLevel', level });
}

/** Only for the host, when there is a saved game. Sent also for the marked one, as with the level. */
export function chooseGame(model: PhoneModel, playOn: boolean): PhoneStep {
  return act(model, { t: 'chooseGame', playOn });
}

export function start(model: PhoneModel): PhoneStep {
  return act(model, { t: 'start' });
}

/** Only for the host on the end screen of a room that is not the last one. */
export function nextRoom(model: PhoneModel): PhoneStep {
  return actAsHostAtEnd(model, true, { t: 'nextRoom' });
}

/** Only for the host on the end screen of the last room, after its film; everybody goes back to the choice. */
export function playAgain(model: PhoneModel): PhoneStep {
  if (model.filmPlaying) return { model, send: null };
  return actAsHostAtEnd(model, false, { t: 'playAgain' });
}

function actAsHostAtEnd(model: PhoneModel, hasNextRoom: boolean, action: EndAction): PhoneStep {
  const { view } = model;
  const isPossible = screenOf(model) === 'done' && view?.isHost === true && view.hasNextRoom === hasNextRoom;
  return isPossible ? act(model, action) : { model, send: null };
}

/** Only on the pad. The result is seen on the TV, also when the way is blocked. */
export function move(model: PhoneModel, dir: Direction): PhoneStep {
  return actOnPad(model, { t: 'move', dir });
}

/** Only on the pad. The server decides which object it concerns. */
export function pressAction(model: PhoneModel): PhoneStep {
  return actOnPad(model, { t: 'action' });
}

/**
 * Only on the pad. Closes the close-up on the screen, otherwise asks to open one. The phone does not guess that one is
 * already opening, so two quick presses leave it open.
 */
export function pressMagnifier(model: PhoneModel): PhoneStep {
  return actOnPad(model, { t: hasCloseUp(model) ? 'closePanel' : 'inspect' });
}

/** For the other ways to close, also the keypad; does nothing without a close-up. */
export function closeCloseUp(model: PhoneModel): PhoneStep {
  const canClose = screenOf(model) === 'keypad' || (screenOf(model) === 'pad' && hasCloseUp(model));
  return canClose ? act(model, { t: 'closePanel' }) : { model, send: null };
}

/** Only on the keypad. The digits stay on this phone until OK. */
export function pressKey(model: PhoneModel, key: KeypadKey): PhoneStep {
  const keypad = openKeypad(model.view);
  if (keypad === null || screenOf(model) !== 'keypad' || !canAct(model)) return { model, send: null };
  const { entry, code } = pressKeypadKey(model.entry, keypad, key);
  const next = { ...model, entry };
  return code === null ? { model: next, send: null } : act(next, { t: 'keypad', digits: code });
}

function hasCloseUp({ view }: PhoneModel): boolean {
  return view !== null && view.closeUp !== null;
}

function actOnPad(model: PhoneModel, action: GameAction): PhoneStep {
  return screenOf(model) === 'pad' ? act(model, action) : { model, send: null };
}

/** What the host can do after a room. */
type EndAction = { t: 'nextRoom' } | { t: 'playAgain' };

/** The phone does not guess the result: the next `phoneView` shows it. */
function act(model: PhoneModel, action: LobbyAction | GameAction | EndAction): PhoneStep {
  if (!canAct(model)) return { model, send: null };
  return { model: { ...model, error: null }, send: { v: PROTOCOL_VERSION, ...action } };
}

function join(model: PhoneModel): PhoneStep {
  return {
    model: { ...model, joining: true },
    send: {
      v: PROTOCOL_VERSION,
      t: 'join',
      room: model.code,
      name: model.name,
      ...(model.token === null ? {} : { sessionToken: model.token }),
    },
  };
}
