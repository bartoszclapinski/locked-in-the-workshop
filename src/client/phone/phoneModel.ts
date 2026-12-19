import type { GameAction } from '../../shared/game/reduceGame';
import type { Direction } from '../../shared/grid/direction';
import type { ElfId } from '../../shared/lobby/elves';
import { normalizePlayerName } from '../../shared/lobby/playerName';
import type { LobbyAction } from '../../shared/lobby/reduceLobby';
import { normalizeRoomCode } from '../../shared/lobby/roomCode';
import type { PhoneView } from '../../shared/lobby/views';
import {
  PROTOCOL_VERSION,
  type ErrorCode,
  type PhoneMessage,
  type ServerMessage,
} from '../../shared/protocol';
import type { ConnectionStatus } from '../common/connection';

export interface PhoneModel {
  readonly status: ConnectionStatus;
  /** As typed, used again for the rejoin; the final name may have a number added. */
  readonly name: string;
  /** From the address or typed. */
  readonly code: string;
  readonly askCode: boolean;
  /** A `join` was sent; lasts until it is refused or the first `phoneView` comes. */
  readonly joining: boolean;
  /** The secret that gives the seat back; `null` = no seat. */
  readonly token: string | null;
  /** The final name; `null` = not joined. */
  readonly joinedName: string | null;
  /** The last one from the server; stays on screen while disconnected and joining again. */
  readonly view: PhoneView | null;
  readonly error: ErrorCode | null;
}

export interface PhoneStep {
  model: PhoneModel;
  send: PhoneMessage | null;
}

/** `search` is the query of the page address, e.g. `?room=MROZ` from the QR code. */
export function initialPhoneModel(search: string): PhoneModel {
  const code = new URLSearchParams(search).get('room')?.trim() ?? '';
  return {
    status: 'connecting',
    name: '',
    code,
    askCode: code === '',
    joining: false,
    token: null,
    joinedName: null,
    view: null,
    error: null,
  };
}

/** A phone that had joined joins again by itself when the connection comes back. */
export function applyStatus(model: PhoneModel, status: ConnectionStatus): PhoneStep {
  const next = { ...model, status, joining: false };
  return status === 'connected' && model.joinedName !== null ? join(next) : { model: next, send: null };
}

export function applyMessage(model: PhoneModel, msg: ServerMessage): PhoneModel {
  switch (msg.t) {
    case 'welcome':
      return { ...model, token: msg.sessionToken, joinedName: msg.name, error: null };
    case 'phoneView':
      return { ...model, joining: false, view: msg };
    case 'error': {
      if (!model.joining) {
        // The other codes answer a tap that came too late; the next `phoneView` explains the situation.
        return msg.code === 'elfTaken' ? { ...model, error: msg.code } : model;
      }
      const refused = {
        ...model,
        joining: false,
        token: null,
        joinedName: null,
        view: null,
        error: msg.code,
      };
      return msg.code === 'wrongRoom' ? { ...refused, askCode: true, code: '' } : refused;
    }
    default:
      return model;
  }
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
    model.joinedName === null &&
    normalizePlayerName(model.name) !== null &&
    normalizeRoomCode(model.code) !== ''
  );
}

export function submit(model: PhoneModel): PhoneStep {
  return canSubmit(model) ? join({ ...model, error: null }) : { model, send: null };
}

/** The form also covers the moment between `welcome` and the first `phoneView`. */
export function screenOf({ joinedName, view }: PhoneModel): 'form' | PhoneView['screen'] {
  return joinedName === null || view === null ? 'form' : view.screen;
}

/** Whether the buttons of a joined player work. */
export function canAct(model: PhoneModel): boolean {
  return model.status === 'connected' && !model.joining && screenOf(model) !== 'form';
}

export function chooseElf(model: PhoneModel, elf: ElfId): PhoneStep {
  return act(model, { t: 'chooseElf', elf });
}

export function setReady(model: PhoneModel, ready: boolean): PhoneStep {
  return act(model, { t: 'ready', ready });
}

export function start(model: PhoneModel): PhoneStep {
  return act(model, { t: 'start' });
}

/** Only on the pad. The result is seen on the TV, also when the way is blocked. */
export function move(model: PhoneModel, dir: Direction): PhoneStep {
  return screenOf(model) === 'pad' ? act(model, { t: 'move', dir }) : { model, send: null };
}

/** The phone does not guess the result: the next `phoneView` shows it. */
function act(model: PhoneModel, action: LobbyAction | GameAction): PhoneStep {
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
